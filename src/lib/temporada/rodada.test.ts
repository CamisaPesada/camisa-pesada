import { describe, expect, it } from 'vitest'
import { PRANCHETA_PADRAO } from '../motor/amistoso'
import { timeDeTeste } from '../motor/paraTestes'
import type { JogadorPartida } from '../motor/tipos'
import type { Clube, Partida, Uniforme } from '../../tipos/dominio'
import { MORAL_RESULTADO, jogarIAxIA, jogarPelaPrancheta, moralDepoisDoJogo, proximoJogo, situacaoDaRodada, tipoDeJogo } from './rodada'

const kit = (c0: string, c1: string): Uniforme => ({ padrao: 'liso', cores: [c0, c1, '#1a1c2c'], gola: 'redonda', manga: 'curta', patrocinio: '', calcao: 0, meiao: 0 })
function clube(id: string, cor: string): Clube {
  return {
    id,
    nome: `Clube ${id}`,
    sigla: id,
    estado: 'SP',
    estadio: { arquibancada: 2, gramado: 3, ct: 1, iluminacao: 3 },
    moral: 70,
    entrosamento: 50,
    arquetipo: null,
    uniformeTitular: kit(cor, '#f4f4f4'),
    uniformeReserva: kit('#f4f4f4', cor),
  } as unknown as Clube
}
const elenco = (sigla: string, ovr: number): JogadorPartida[] => {
  const t = timeDeTeste(sigla, ovr)
  return [...t.titulares, ...t.reservas]
}
const casa = clube('CAS', '#b13e53')
const fora = clube('FOR', '#3b5dc9')

describe('moral depois do jogo', () => {
  it('vitoria sobe, empate mantem, derrota desce; o Paizao perde so a metade', () => {
    expect(moralDepoisDoJogo(70, 2, 0, null)).toBe(70 + MORAL_RESULTADO.vitoria)
    expect(moralDepoisDoJogo(70, 1, 1, null)).toBe(70)
    expect(moralDepoisDoJogo(70, 0, 1, null)).toBe(70 + MORAL_RESULTADO.derrota)
    expect(moralDepoisDoJogo(70, 0, 1, 'paizao')).toBe(70 + MORAL_RESULTADO.derrota / 2)
    expect(moralDepoisDoJogo(70, 3, 1, 'paizao')).toBe(70 + MORAL_RESULTADO.vitoria)
  })
  it('volta 15% do caminho para 70 antes do resultado (conta inteira, igual no banco)', () => {
    expect(moralDepoisDoJogo(100, 1, 0, null)).toBe(100 - 4 + 4)
    expect(moralDepoisDoJogo(30, 1, 1, null)).toBe(36)
    expect(moralDepoisDoJogo(0, 0, 5, null)).toBe(10 - 4)
    expect(moralDepoisDoJogo(71, 1, 1, null)).toBe(71)
  })
  it('a liga nao racha: numa sequencia longa quem ganha fica alto e quem perde fica no meio, nunca no zero', () => {
    let forte = 70
    let fraco = 70
    for (let i = 0; i < 200; i++) {
      // forte: V V V E D | fraco: D D D E V
      const r = i % 5
      forte = moralDepoisDoJogo(forte, r < 3 ? 1 : r === 3 ? 0 : 0, r < 3 ? 0 : r === 3 ? 0 : 1, null)
      fraco = moralDepoisDoJogo(fraco, r < 3 ? 0 : r === 3 ? 0 : 1, r < 3 ? 1 : r === 3 ? 0 : 0, null)
    }
    expect(forte).toBeGreaterThanOrEqual(76)
    expect(forte).toBeLessThanOrEqual(90)
    expect(fraco).toBeGreaterThanOrEqual(50)
    expect(fraco).toBeLessThanOrEqual(64)
  })
})

describe('IA x IA', () => {
  it('e deterministico pela seed, com um gol registrado para cada gol do placar', () => {
    const elencos = [elenco('CAS', 70), elenco('FOR', 66)] as const
    for (let seed = 1; seed <= 40; seed++) {
      const r = jogarIAxIA({ seed }, casa, fora, elencos)
      expect(jogarIAxIA({ seed }, casa, fora, elencos)).toEqual(r)
      expect(r.gols.filter((g) => g.time === 0)).toHaveLength(r.golsMandante)
      expect(r.gols.filter((g) => g.time === 1)).toHaveLength(r.golsVisitante)
      for (const g of r.gols) expect(g.nome.length).toBeGreaterThan(0)
      expect(r.automatico).toBe(true)
    }
  })

  it('elenco curto completa com a base (o jogo sempre acontece)', () => {
    const r = jogarIAxIA({ seed: 9 }, casa, fora, [elenco('CAS', 70).slice(0, 8), []])
    expect(r.golsMandante).toBeGreaterThanOrEqual(0)
  })

  it('jogo unico empatado tem prorrogacao (gols depois dos 90) e so os que seguem empatados vao aos penaltis', () => {
    const elencos = [elenco('CAS', 66), elenco('FOR', 66)] as const
    const decisao = { prorrogacao: true, penaltis: true, agregado: [0, 0] as [number, number] }
    let naProrrogacao = 0
    let penaltis = 0
    let empatesNoTempo = 0
    for (let seed = 1; seed <= 400; seed++) {
      const normal = jogarIAxIA({ seed }, casa, fora, elencos)
      const r = jogarIAxIA({ seed }, casa, fora, elencos, decisao)
      expect(r.gols.filter((g) => g.time === 0)).toHaveLength(r.golsMandante)
      expect(r.gols.filter((g) => g.time === 1)).toHaveLength(r.golsVisitante)
      if (normal.golsMandante !== normal.golsVisitante) {
        expect(r).toEqual(normal)
        continue
      }
      empatesNoTempo++
      const extras = r.gols.filter((g) => g.minuto > 90)
      for (const g of extras) expect(g.minuto).toBeLessThanOrEqual(120)
      if (extras.length) naProrrogacao++
      if (r.golsMandante === r.golsVisitante) {
        expect(r.penaltis).not.toBeNull()
        penaltis++
      } else expect(r.penaltis).toBeNull()
    }
    expect(naProrrogacao).toBeGreaterThan(0)
    expect(penaltis).toBeLessThan(empatesNoTempo)
  })

  it('o time bem mais forte ganha a maioria', () => {
    let vitorias = 0
    for (let seed = 1; seed <= 200; seed++) {
      const r = jogarIAxIA({ seed }, casa, fora, [elenco('CAS', 80), elenco('FOR', 55)])
      if (r.golsMandante > r.golsVisitante) vitorias++
    }
    expect(vitorias).toBeGreaterThan(120)
  })
})

describe('jogo pela Prancheta (amigos x amigos ou quem nao jogou)', () => {
  it('sem comandos o resultado e o mesmo em qualquer navegador', () => {
    const elencos = [elenco('CAS', 68), elenco('FOR', 68)] as const
    const r = jogarPelaPrancheta({ seed: 77 }, [casa, fora], elencos, [PRANCHETA_PADRAO, PRANCHETA_PADRAO])
    expect(jogarPelaPrancheta({ seed: 77 }, [casa, fora], elencos, [PRANCHETA_PADRAO, PRANCHETA_PADRAO])).toEqual(r)
    expect(r.gols.filter((g) => g.time === 0)).toHaveLength(r.golsMandante)
    expect(r.automatico).toBe(true)
    expect(r.comandos).toEqual([])
    expect(r.mvpNome).not.toBeNull()
  })
})

const partida = (id: string, rodada: number, m: string, v: string, status: Partida['status'] = 'agendada') =>
  ({ id, rodada, mandanteId: m, visitanteId: v, status }) as Partida

describe('situacao da rodada', () => {
  const humanos = new Set(['H1', 'H2'])
  const jogos = [partida('a', 1, 'H1', 'X'), partida('b', 1, 'H2', 'Y', 'encerrada'), partida('c', 1, 'Z', 'W'), partida('d', 2, 'H1', 'H2')]

  it('tipo de jogo pelos tecnicos', () => {
    expect(tipoDeJogo(jogos[0], humanos)).toBe('tecnico')
    expect(tipoDeJogo(jogos[2], humanos)).toBe('ia')
    expect(tipoDeJogo(jogos[3], humanos)).toBe('amigos')
  })

  it('so fecha quando todos os jogos com tecnico terminaram', () => {
    const s = situacaoDaRodada(jogos, 1, humanos)
    expect(s.faltamTecnicos.map((p) => p.id)).toEqual(['a'])
    expect(s.faltamIA.map((p) => p.id)).toEqual(['c'])
    expect(s.prontaParaFechar).toBe(false)
    const depois = situacaoDaRodada(jogos.map((p) => (p.id === 'a' ? { ...p, status: 'encerrada' as const } : p)), 1, humanos)
    expect(depois.prontaParaFechar).toBe(true)
    expect(situacaoDaRodada(jogos, 9, humanos).prontaParaFechar).toBe(false)
  })

  it('proximo jogo do clube', () => {
    expect(proximoJogo(jogos, 'H1')?.id).toBe('a')
    expect(proximoJogo(jogos, 'H2')?.id).toBe('d')
    expect(proximoJogo(jogos, 'ninguem')).toBeNull()
  })
})
