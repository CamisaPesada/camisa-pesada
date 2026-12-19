import { describe, expect, it } from 'vitest'
import { criarRng } from '../prng'
import { jogadorDeTeste } from './paraTestes'
import {
  CONTEXTO_NORMAL,
  dossie,
  escolhaBatedorIA,
  escolhaGoleiroIA,
  novaDisputa,
  ordemAutomatica,
  pressaoEfetiva,
  probabilidades,
  proximoBatedor,
  registrarCobranca,
  resolverCobranca,
  usarMindGame,
  vezDe,
  type Cobrador,
  type Disputa,
  type ResultadoCobranca,
} from './penaltis'

const cobrador = (id: string, ovr: number, ajuste = {}, energia = 90): Cobrador => {
  const j = jogadorDeTeste(id, id.startsWith('G') ? 'GOL' : 'ATA', ovr, ajuste)
  return { id, nome: j.nome, ficha: j.ficha, energia }
}

const batedor = cobrador('ATA1', 70)
const goleiro = cobrador('GOL1', 70)

describe('duelo de uma cobranca', () => {
  it('probabilidades somam 1 e ficam entre 0 e 1', () => {
    const p = probabilidades(batedor, goleiro, { zona: 'esq_baixa', execucao: 'colocada' }, { zona: 'dir_baixa', postura: 'antecipar' }, CONTEXTO_NORMAL)
    expect(p.erro + p.defesa + p.gol).toBeCloseTo(1, 9)
    for (const v of Object.values(p)) {
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThanOrEqual(1)
    }
  })

  it('goleiro que pula para o lado errado quase nao defende; no canto certo defende muito mais', () => {
    const errado = probabilidades(batedor, goleiro, { zona: 'esq_baixa', execucao: 'colocada' }, { zona: 'dir_baixa', postura: 'antecipar' }, CONTEXTO_NORMAL)
    const certo = probabilidades(batedor, goleiro, { zona: 'esq_baixa', execucao: 'colocada' }, { zona: 'esq_baixa', postura: 'antecipar' }, CONTEXTO_NORMAL)
    expect(errado.defesa).toBeLessThan(0.02)
    expect(certo.defesa).toBeGreaterThan(0.4)
  })

  it('Bomba no canto adivinhado defende menos que a Colocada, mas erra mais', () => {
    const g = { zona: 'esq_baixa' as const, postura: 'antecipar' as const }
    const bomba = probabilidades(batedor, goleiro, { zona: 'esq_baixa', execucao: 'bomba' }, g, CONTEXTO_NORMAL)
    const colocada = probabilidades(batedor, goleiro, { zona: 'esq_baixa', execucao: 'colocada' }, g, CONTEXTO_NORMAL)
    expect(bomba.gol).toBeGreaterThan(colocada.gol)
    expect(bomba.erro).toBeGreaterThan(colocada.erro)
  })

  it('Cavadinha: humilha quem pulou, e castigada por quem ficou no centro', () => {
    const cav = { zona: 'centro' as const, execucao: 'cavadinha' as const }
    const pulou = probabilidades(batedor, goleiro, cav, { zona: 'dir_baixa', postura: 'antecipar' }, CONTEXTO_NORMAL)
    const ficou = probabilidades(batedor, goleiro, cav, { zona: 'centro', postura: 'esperar' }, CONTEXTO_NORMAL)
    expect(pulou.gol).toBeGreaterThan(0.85)
    expect(ficou.gol).toBeLessThan(0.15)
  })

  it('canto alto: mais dificil de defender, mais facil de errar', () => {
    const g = { zona: 'esq_alta' as const, postura: 'antecipar' as const }
    const alta = probabilidades(batedor, goleiro, { zona: 'esq_alta', execucao: 'colocada' }, g, CONTEXTO_NORMAL)
    const baixa = probabilidades(batedor, goleiro, { zona: 'esq_baixa', execucao: 'colocada' }, { zona: 'esq_baixa', postura: 'antecipar' }, CONTEXTO_NORMAL)
    expect(alta.erro).toBeGreaterThan(baixa.erro)
    expect(alta.defesa).toBeLessThan(baixa.defesa)
  })

  it('piso de atributo: batedor fraco erra bem mais que o especialista', () => {
    const fraco = cobrador('ZAGF', 55, { cobrancaDePenalti: 35, compostura: 40 })
    const craque = cobrador('ATAC', 75, { cobrancaDePenalti: 90, compostura: 85 })
    const e = { zona: 'esq_alta' as const, execucao: 'colocada' as const }
    const g = { zona: 'dir_baixa' as const, postura: 'esperar' as const }
    expect(probabilidades(fraco, goleiro, e, g, CONTEXTO_NORMAL).erro).toBeGreaterThan(probabilidades(craque, goleiro, e, g, CONTEXTO_NORMAL).erro * 2)
  })

  it('cansaco, pressao, provocacao e pedir calma mexem no erro', () => {
    const e = { zona: 'dir_baixa' as const, execucao: 'colocada' as const }
    const g = { zona: 'esq_baixa' as const, postura: 'esperar' as const }
    const base = probabilidades(batedor, goleiro, e, g, CONTEXTO_NORMAL).erro
    expect(probabilidades({ ...batedor, energia: 40 }, goleiro, e, g, CONTEXTO_NORMAL).erro).toBeGreaterThan(base)
    expect(probabilidades(batedor, goleiro, e, g, { ...CONTEXTO_NORMAL, pressao: 1.4 }).erro).toBeGreaterThan(base)
    const nervoso = cobrador('NERV', 70, { compostura: 45 })
    const frio = cobrador('FRIO', 70, { compostura: 85 })
    expect(pressaoEfetiva(nervoso, { ...CONTEXTO_NORMAL, provocado: true })).toBeGreaterThan(pressaoEfetiva(nervoso, CONTEXTO_NORMAL))
    // Provocar um jogador frio sai pela culatra
    expect(pressaoEfetiva(frio, { ...CONTEXTO_NORMAL, provocado: true, pressao: 1.3 })).toBeLessThan(pressaoEfetiva(frio, { ...CONTEXTO_NORMAL, pressao: 1.3 }))
    expect(pressaoEfetiva(batedor, { ...CONTEXTO_NORMAL, pressao: 1.3, calma: true })).toBeLessThan(pressaoEfetiva(batedor, { ...CONTEXTO_NORMAL, pressao: 1.3 }))
  })

  it('IA x IA: conversao entre 68% e 85%, como no futebol de verdade', () => {
    const rng = criarRng(99)
    let gols = 0
    const N = 4000
    for (let i = 0; i < N; i++) {
      const b = cobrador(`ATA${i % 40}`, 62 + (i % 15))
      const g = cobrador(`GOL${i % 7}`, 62 + (i % 13))
      const r = resolverCobranca(b, g, escolhaBatedorIA(b, rng), escolhaGoleiroIA(g, undefined, rng), CONTEXTO_NORMAL, rng)
      if (r.resultado === 'gol') gols++
    }
    expect(gols / N).toBeGreaterThan(0.68)
    expect(gols / N).toBeLessThan(0.85)
  })

  it('resultado e deterministico e erro pode ser trave/travessao/fora', () => {
    const resultados = new Set<ResultadoCobranca>()
    for (let s = 0; s < 400; s++) {
      const r1 = resolverCobranca(batedor, goleiro, { zona: 'esq_alta', execucao: 'bomba' }, { zona: 'dir_baixa', postura: 'antecipar' }, CONTEXTO_NORMAL, criarRng(s))
      const r2 = resolverCobranca(batedor, goleiro, { zona: 'esq_alta', execucao: 'bomba' }, { zona: 'dir_baixa', postura: 'antecipar' }, CONTEXTO_NORMAL, criarRng(s))
      expect(r2.resultado).toBe(r1.resultado)
      resultados.add(r1.resultado)
    }
    expect(resultados.has('gol')).toBe(true)
    expect(resultados.has('fora') || resultados.has('travessao')).toBe(true)
  })
})

describe('dossie e IA', () => {
  it('dossie mostra a tendencia do batedor', () => {
    const d = dossie({ zonas: ['esq_baixa', 'esq_alta', 'esq_baixa', 'dir_baixa'], convertidos: 3, cobrados: 4 })
    expect(d.esquerda).toBeCloseTo(0.75)
    expect(d.resumo).toContain('à esquerda')
    expect(dossie(undefined).resumo).toBe('Sem pênaltis registrados.')
  })

  it('goleiro da IA le o dossie: vai mais para o lado preferido do batedor', () => {
    const rng = criarRng(5)
    const hist = { zonas: Array.from({ length: 8 }, () => 'dir_baixa' as const), convertidos: 7, cobrados: 8 }
    let dir = 0
    for (let i = 0; i < 500; i++) if (escolhaGoleiroIA(goleiro, hist, rng).zona.startsWith('dir')) dir++
    expect(dir / 500).toBeGreaterThan(0.75)
  })

  it('IA so tenta Cavadinha com frieza e tecnica', () => {
    const rng = criarRng(6)
    const comum = cobrador('ATAX', 65, { compostura: 60, tecnica: 60 })
    for (let i = 0; i < 500; i++) expect(escolhaBatedorIA(comum, rng).execucao).not.toBe('cavadinha')
  })
})

describe('disputa por penaltis', () => {
  const ordem: [string[], string[]] = [['a1', 'a2', 'a3', 'a4', 'a5', 'a6'], ['b1', 'b2', 'b3', 'b4', 'b5', 'b6']]
  const bater = (d: Disputa, resultado: ResultadoCobranca): Disputa => {
    const time = vezDe(d)
    if (time === null) throw new Error('disputa acabou')
    return registrarCobranca(d, {
      time, batedorId: proximoBatedor(d, time), batedorNome: 'x', goleiroId: 'g',
      escolhaBatedor: { zona: 'centro', execucao: 'colocada' }, escolhaGoleiro: { zona: 'centro', postura: 'esperar' }, resultado,
    })
  }

  it('alterna os times e segue a ordem entregue', () => {
    let d = novaDisputa(1, ordem)
    const primeiro = d.primeiro
    expect(vezDe(d)).toBe(primeiro)
    d = bater(d, 'gol')
    expect(vezDe(d)).toBe(1 - primeiro)
    d = bater(d, 'gol')
    expect(proximoBatedor(d, 0)).toBe('a2')
  })

  it('acaba antes das 5 quando nao da mais para alcancar', () => {
    let d = novaDisputa(2, ordem)
    // primeiro converte 3, o outro erra 3: 3 x 0 com 2 cobrancas restantes para cada
    for (let i = 0; i < 3; i++) {
      d = bater(d, 'gol')
      d = bater(d, 'defesa')
    }
    expect(d.vencedor).toBe(d.primeiro)
    expect(d.cobrancas).toHaveLength(6)
    expect(vezDe(d)).toBeNull()
  })

  it('empate nas 5 vai para as alternadas, que decidem no par de cobrancas', () => {
    let d = novaDisputa(3, ordem)
    for (let i = 0; i < 10; i++) d = bater(d, 'gol')
    expect(d.vencedor).toBeNull()
    d = bater(d, 'gol')
    expect(d.vencedor).toBeNull() // o outro ainda bate
    d = bater(d, 'fora')
    expect(d.vencedor).toBe(d.primeiro)
  })

  it('mind game: 1 por rodada por time, vale so para a proxima cobranca', () => {
    let d = novaDisputa(4, ordem)
    d = usarMindGame(d, 0, 'provocar')
    expect(d.mindGames[0]).toBe('provocar')
    const igual = usarMindGame(d, 0, 'pedir_calma')
    expect(igual).toBe(d)
    d = bater(d, 'gol')
    d = bater(d, 'gol')
    expect(d.mindGames[0]).toBeNull()
    expect(usarMindGame(d, 0, 'pedir_calma').mindGames[0]).toBe('pedir_calma')
  })

  it('ordem automatica: melhores batedores primeiro e o goleiro por ultimo', () => {
    const lista = [
      { ...cobrador('GOLX', 70), goleiro: true },
      { ...cobrador('RUIM', 60, { cobrancaDePenalti: 30 }), goleiro: false },
      { ...cobrador('BOM', 70, { cobrancaDePenalti: 95 }), goleiro: false },
    ]
    expect(ordemAutomatica(lista)).toEqual(['BOM', 'RUIM', 'GOLX'])
  })
})
