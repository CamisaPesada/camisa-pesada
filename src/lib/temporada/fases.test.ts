import { describe, expect, it } from 'vitest'
import { hashSeed } from '../prng'
import type { Divisao, FormatoLiga, Partida } from '../../tipos/dominio'
import { calendarioDaTemporada } from './calendario'
import {
  confrontos,
  decisaoDoJogo,
  divisaoConcluida,
  gruposSegundaFase,
  jogoDeIda,
  jogosDaProximaFase,
  penaltisDoRegistro,
  resultadoDaDivisao,
  rotuloDoJogo,
  tabelaDoGrupo,
  tabelaPontosCorridos,
  trocasDaVirada,
  vencedorDoConfronto,
  type JogoDeFase,
  zonaDeRebaixamento,
  misticaDoClube,
  situacaoAntesDoJogo,
} from './fases'

const TAMANHO: Record<Divisao, number> = { A: 20, B: 20, C: 24 }
const clubes = (['A', 'B', 'C'] as const).flatMap((d) => Array.from({ length: TAMANHO[d] }, (_, i) => ({ id: `${d}${String(i + 1).padStart(2, '0')}`, divisao: d, vaga: i + 1 })))
const ids = (d: Divisao) => clubes.filter((c) => c.divisao === d).map((c) => c.id)
const nome = (id: string) => id

function partida(j: JogoDeFase, n: number): Partida {
  return {
    id: `p${n}`,
    ligaId: 'L',
    temporada: 1,
    rodada: j.rodada,
    divisao: j.divisao,
    fase: j.fase,
    grupo: j.grupo,
    mandanteId: j.mandanteId,
    visitanteId: j.visitanteId,
    seed: n,
    status: 'agendada',
    golsMandante: 0,
    golsVisitante: 0,
    penaltis: null,
    gols: [],
    noturno: false,
    automatico: false,
    mvpNome: null,
    mvpNota: null,
  }
}

/** Placar inventado (deterministico): a vaga menor tende a ganhar; volta empatada no somado vai aos penaltis. */
function jogar(p: Partida, todas: readonly Partida[]): void {
  const forca = (id: string) => 40 - Number(id.slice(1))
  const h = hashSeed('placar', p.id)
  p.golsMandante = Math.max(0, Math.round((forca(p.mandanteId) - forca(p.visitanteId)) / 12 + (h % 4) - 1))
  p.golsVisitante = Math.max(0, Math.round((forca(p.visitanteId) - forca(p.mandanteId)) / 12 + ((h >>> 4) % 4) - 1))
  p.status = 'encerrada'
  const d = decisaoDoJogo(p, todas)
  if (d && p.golsMandante + d.agregado[0] === p.golsVisitante + d.agregado[1]) p.penaltis = h % 2 ? [5, 4] : [3, 4]
}

/** Temporada inteira: joga rodada a rodada e abre as fases como o banco faz ao fechar cada rodada. */
function temporadaInteira(formato: FormatoLiga, mataMata = true): Partida[] {
  let n = 0
  const partidas = calendarioDaTemporada(clubes, 77, formato).map((j) => partida({ ...j, fase: 'pontos_corridos', grupo: null }, n++))
  for (let rodada = 1; rodada < 200; rodada++) {
    const daRodada = partidas.filter((p) => p.rodada === rodada)
    if (daRodada.length === 0) break
    for (const p of daRodada) jogar(p, partidas)
    for (const d of ['A', 'B', 'C'] as const) for (const j of jogosDaProximaFase(d, ids(d), partidas, nome, undefined, mataMata)) partidas.push(partida(j, n++))
  }
  return partidas
}

describe('temporada inteira com as fases finais', () => {
  for (const formato of ['turno_unico', 'turno_returno'] as const) {
    it(`${formato}: A e B tem semifinal e final em ida e volta; a C tem 2a fase em grupos e final`, () => {
      const partidas = temporadaInteira(formato)
      const pc = formato === 'turno_unico' ? 19 : 38
      for (const d of ['A', 'B'] as const) {
        const semis = partidas.filter((p) => p.divisao === d && p.fase === 'semifinal')
        expect(semis.map((p) => p.rodada).sort()).toEqual([pc + 1, pc + 1, pc + 2, pc + 2])
        const finais = partidas.filter((p) => p.divisao === d && p.fase === 'final')
        expect(finais.map((p) => p.rodada).sort()).toEqual([pc + 3, pc + 4])
        expect(divisaoConcluida(d, partidas)).toBe(true)
      }
      const grupos = partidas.filter((p) => p.divisao === 'C' && p.fase === 'segunda_fase')
      expect(grupos).toHaveLength(24)
      expect(Math.min(...grupos.map((p) => p.rodada))).toBe(24)
      expect(Math.max(...grupos.map((p) => p.rodada))).toBe(29)
      expect(partidas.filter((p) => p.divisao === 'C' && p.fase === 'final').map((p) => p.rodada).sort()).toEqual([30, 31])
      expect(partidas.every((p) => p.status === 'encerrada')).toBe(true)
    })
  }

  it('semifinal: 1o x 4o e 2o x 3o, ida na casa da pior campanha e volta na da melhor', () => {
    const partidas = temporadaInteira('turno_unico')
    const tabela = tabelaPontosCorridos(ids('A'), partidas, nome).map((l) => l.clubeId)
    const semis = confrontos(partidas, 'A', 'semifinal')
    expect(semis).toHaveLength(2)
    const pares = semis.map(({ ida, volta }) => [volta?.mandanteId, ida.mandanteId])
    expect(pares).toContainEqual([tabela[0], tabela[3]])
    expect(pares).toContainEqual([tabela[1], tabela[2]])
  })

  it('2a fase da C: grupos 1-4-5-8 e 2-3-6-7, cada um joga 3 em casa e 3 fora', () => {
    const partidas = temporadaInteira('turno_unico')
    const tabela = tabelaPontosCorridos(ids('C'), partidas, nome)
    const grupos = gruposSegundaFase(tabela)
    const pos = (i: number) => tabela[i - 1].clubeId
    expect(grupos[0]).toEqual([pos(1), pos(4), pos(5), pos(8)])
    expect(grupos[1]).toEqual([pos(2), pos(3), pos(6), pos(7)])
    for (const [g, membros] of grupos.entries()) {
      const jogos = partidas.filter((p) => p.fase === 'segunda_fase' && p.grupo === g + 1)
      for (const id of membros) {
        expect(jogos.filter((p) => p.mandanteId === id)).toHaveLength(3)
        expect(jogos.filter((p) => p.visitanteId === id)).toHaveLength(3)
      }
    }
  })

  it('podio, acesso e rebaixamento', () => {
    const partidas = temporadaInteira('turno_returno')
    const resultados = (['A', 'B', 'C'] as const).map((d) => resultadoDaDivisao(d, ids(d), partidas, nome))
    const [a, b, c] = resultados
    for (const r of resultados) expect(new Set(r.podio).size).toBe(4)
    const tabelaA = tabelaPontosCorridos(ids('A'), partidas, nome).map((l) => l.clubeId)
    const tabelaB = tabelaPontosCorridos(ids('B'), partidas, nome).map((l) => l.clubeId)
    expect(a.sobem).toEqual([])
    expect(a.caem).toEqual(tabelaA.slice(-4))
    expect(b.sobem).toEqual(tabelaB.slice(0, 4))
    expect(b.caem).toEqual(tabelaB.slice(-4))
    // C: os 2 primeiros de cada grupo sobem; o campeao e o vice da final estao entre eles
    const lideres = [1, 2].map((g) => tabelaDoGrupo(g, partidas, new Map(tabelaPontosCorridos(ids('C'), partidas, nome).map((l, i) => [l.clubeId, i + 1]))))
    expect(c.sobem).toEqual(lideres.flatMap((t) => t.slice(0, 2).map((l) => l.clubeId)))
    expect(c.sobem).toEqual(expect.arrayContaining(c.podio))
    expect(c.caem).toEqual([])
    expect(c.serieD).toEqual(tabelaPontosCorridos(ids('C'), partidas, nome).slice(-2).map((l) => l.clubeId))
    const trocas = trocasDaVirada(resultados)
    expect(trocas).toHaveLength(8)
    expect(trocas.filter((t) => t.de === 'A').map((t) => t.desce)).toEqual(a.caem)
    expect(trocas.filter((t) => t.de === 'B').map((t) => t.sobe)).toEqual(c.sobem)
  })

  it('Series A e B em pontos corridos puros (item 43): sem semifinal, podio pela tabela; a Serie C nao muda', () => {
    const partidas = temporadaInteira('turno_unico', false)
    expect(partidas.some((p) => (p.divisao === 'A' || p.divisao === 'B') && p.fase !== 'pontos_corridos')).toBe(false)
    expect(partidas.some((p) => p.divisao === 'C' && p.fase === 'final')).toBe(true)
    for (const d of ['A', 'B'] as const) {
      expect(divisaoConcluida(d, partidas, false)).toBe(true)
      expect(divisaoConcluida(d, partidas)).toBe(false)
      const tabela = tabelaPontosCorridos(ids(d), partidas, nome).map((l) => l.clubeId)
      const r = resultadoDaDivisao(d, ids(d), partidas, nome, false)
      expect(r.podio).toEqual(tabela.slice(0, 4))
      expect(r.caem).toEqual(tabela.slice(-4))
      expect(r.sobem).toEqual(d === 'B' ? tabela.slice(0, 4) : [])
    }
    expect(resultadoDaDivisao('C', ids('C'), partidas, nome, false)).toEqual(resultadoDaDivisao('C', ids('C'), partidas, nome))
    expect(resultadoDaDivisao('C', ids('C'), partidas, nome).podio).toHaveLength(4)
    // Com jogo aberto a divisao ainda nao terminou
    const aberta = partidas.map((p) => (p.divisao === 'A' && p.rodada === 3 ? { ...p, status: 'agendada' as const } : p))
    expect(divisaoConcluida('A', aberta, false)).toBe(false)
  })

  it('divisao sem jogos (liga de teste incompleta) conta como concluida e nao gera nada', () => {
    expect(jogosDaProximaFase('A', [], [], nome)).toEqual([])
    expect(divisaoConcluida('A', [])).toBe(true)
    expect(resultadoDaDivisao('A', [], [], nome).podio).toEqual([])
  })

  it('nao gera a fase seguinte enquanto a divisao tem jogo aberto (nem duas vezes)', () => {
    const partidas = temporadaInteira('turno_unico')
    expect(jogosDaProximaFase('A', ids('A'), partidas, nome)).toEqual([])
    const abertas = partidas.map((p) => (p.divisao === 'B' && p.rodada === 5 ? { ...p, status: 'agendada' as const } : p))
    expect(jogosDaProximaFase('B', ids('B'), abertas, nome)).toEqual([])
  })
})

describe('confronto de ida e volta', () => {
  const ida = { rodada: 20, divisao: 'A' as const, fase: 'semifinal' as const, grupo: null, mandanteId: 'X', visitanteId: 'Y', status: 'encerrada' as const, golsMandante: 2, golsVisitante: 1, penaltis: null }
  const volta = { ...ida, rodada: 21, mandanteId: 'Y', visitanteId: 'X', golsMandante: 1, golsVisitante: 0 }

  it('acha o jogo de ida e soma o placar do ponto de vista do mandante da volta', () => {
    expect(jogoDeIda(volta, [ida, volta])).toBe(ida)
    expect(jogoDeIda(ida, [ida, volta])).toBeNull()
    expect(decisaoDoJogo(volta, [ida, volta])).toEqual({ prorrogacao: false, penaltis: true, agregado: [1, 2] })
    expect(decisaoDoJogo(ida, [ida, volta])).toBeNull()
  })

  it('mata-mata em jogo unico tem prorrogacao antes dos penaltis; ida e volta nao', () => {
    for (const fase of ['trinta_e_dois_avos', 'oitavas', 'quartas', 'semifinal_unica', 'final_unica'] as const) {
      expect(decisaoDoJogo({ ...ida, fase, status: 'agendada' as const }, [])).toEqual({ prorrogacao: true, penaltis: true, agregado: [0, 0] })
    }
    expect(decisaoDoJogo(volta, [ida, volta])?.prorrogacao).toBe(false)
  })

  it('placar somado decide; empatado, os penaltis; sem penaltis, a melhor campanha (mandante da volta)', () => {
    expect(vencedorDoConfronto(ida, { ...volta, golsMandante: 2, golsVisitante: 0 })).toBe('Y')
    expect(vencedorDoConfronto(ida, { ...volta, golsMandante: 0, golsVisitante: 0 })).toBe('X')
    expect(vencedorDoConfronto(ida, { ...volta, penaltis: [3, 5] })).toBe('X')
    expect(vencedorDoConfronto(ida, { ...volta, penaltis: [4, 2] })).toBe('Y')
    expect(vencedorDoConfronto(ida, volta)).toBe('Y')
  })

  it('penaltis no registro: obrigatorios na volta empatada no somado, ignorados no resto', () => {
    expect(penaltisDoRegistro(volta, [ida, volta], [1, 0], null)).toEqual({ ok: false })
    expect(penaltisDoRegistro(volta, [ida, volta], [1, 0], [4, 4])).toEqual({ ok: false })
    expect(penaltisDoRegistro(volta, [ida, volta], [1, 0], [5, 3])).toEqual({ ok: true, penaltis: [5, 3] })
    expect(penaltisDoRegistro(volta, [ida, volta], [2, 0], [5, 3])).toEqual({ ok: true, penaltis: null })
    expect(penaltisDoRegistro(ida, [ida, volta], [1, 1], [5, 3])).toEqual({ ok: true, penaltis: null })
  })

  it('rotulo do jogo no placar de TV', () => {
    expect(rotuloDoJogo({ ...ida, fase: 'pontos_corridos', rodada: 7 }, [])).toBe('Série A • Rodada 7')
    expect(rotuloDoJogo(ida, [ida, volta])).toBe('Série A • Semifinal (ida)')
    expect(rotuloDoJogo(volta, [ida, volta])).toBe('Série A • Semifinal (volta)')
    expect(rotuloDoJogo({ ...ida, divisao: 'C', fase: 'segunda_fase', grupo: 2 }, [])).toBe('Série C • 2ª fase, Grupo 2')
  })
})

describe('destino do clube na virada', () => {
  it('sobe, cai, Serie D ou fica', async () => {
    const { destinoNaVirada } = await import('./fases')
    const resultados = [
      { divisao: 'A' as const, podio: [], sobem: [], caem: ['a17', 'a18'], serieD: [] },
      { divisao: 'B' as const, podio: [], sobem: ['b1', 'b2'], caem: ['b19'], serieD: [] },
      { divisao: 'C' as const, podio: [], sobem: ['c1', 'c2'], caem: [], serieD: ['c23', 'c24'] },
    ]
    expect(destinoNaVirada('b1', 'B', resultados)).toEqual({ tipo: 'sobe', para: 'A' })
    expect(destinoNaVirada('a18', 'A', resultados)).toEqual({ tipo: 'cai', para: 'B' })
    expect(destinoNaVirada('b19', 'B', resultados)).toEqual({ tipo: 'cai', para: 'C' })
    expect(destinoNaVirada('c1', 'C', resultados)).toEqual({ tipo: 'sobe', para: 'B' })
    // c2 nao tem par (so 1 cai da B): fica
    expect(destinoNaVirada('c2', 'C', resultados)).toEqual({ tipo: 'fica' })
    expect(destinoNaVirada('c24', 'C', resultados)).toEqual({ tipo: 'serie_d' })
    expect(destinoNaVirada('a1', 'A', resultados)).toEqual({ tipo: 'fica' })
  })
})

describe('zona de rebaixamento antes do jogo (o -2 do Copeiro)', () => {
  const jogo = (rodada: number, m: string, v: string, gm: number, gv: number, status: 'encerrada' | 'agendada' = 'encerrada') =>
    ({ rodada, divisao: 'C' as const, fase: 'pontos_corridos' as const, grupo: null, mandanteId: m, visitanteId: v, status, golsMandante: gm, golsVisitante: gv, penaltis: null })
  const partidas = [jogo(1, 'a', 'b', 3, 0), jogo(1, 'c', 'd', 2, 0), jogo(2, 'a', 'c', 0, 0, 'agendada'), jogo(2, 'b', 'd', 0, 0, 'agendada')]

  it('na Serie C, os 2 ultimos pela tabela das rodadas anteriores', () => {
    expect(zonaDeRebaixamento(partidas[3], partidas)).toEqual([true, true])
    expect(zonaDeRebaixamento(partidas[2], partidas)).toEqual([false, false])
  })

  it('ninguem na 1a rodada nem fora dos pontos corridos', () => {
    expect(zonaDeRebaixamento(partidas[0], partidas)).toEqual([false, false])
    expect(zonaDeRebaixamento({ ...partidas[3], fase: 'semifinal' }, partidas)).toEqual([false, false])
  })
})

describe('Manto Sagrado e Pressao da Arquibancada', () => {
  const jogo = (rodada: number, m: string, v: string, gm: number, gv: number) =>
    ({ rodada, divisao: 'C' as const, fase: 'pontos_corridos' as const, grupo: null, mandanteId: m, visitanteId: v, status: 'encerrada' as const, golsMandante: gm, golsVisitante: gv, penaltis: null })

  it('4 vitorias seguidas fora dao o Manto; empate fora nao tira, derrota fora tira', () => {
    const quatro = [jogo(1, 'b', 'x', 0, 1), jogo(2, 'x', 'c', 3, 0), jogo(3, 'd', 'x', 1, 2), jogo(4, 'e', 'x', 0, 2), jogo(5, 'f', 'x', 0, 1)]
    expect(misticaDoClube('x', 5, quatro).manto).toBe(false)
    expect(misticaDoClube('x', 6, quatro).manto).toBe(true)
    expect(misticaDoClube('x', 7, [...quatro, jogo(6, 'g', 'x', 1, 1)]).manto).toBe(true)
    expect(misticaDoClube('x', 7, [...quatro, jogo(6, 'g', 'x', 2, 1)]).manto).toBe(false)
  })

  it('3 derrotas seguidas em casa ligam a Pressao ate vencer em casa', () => {
    const tres = [jogo(1, 'x', 'a', 0, 1), jogo(2, 'x', 'b', 1, 1), jogo(3, 'x', 'c', 0, 2), jogo(4, 'x', 'd', 1, 3)]
    expect(misticaDoClube('x', 4, tres).pressao).toBe(false)
    expect(misticaDoClube('x', 5, tres).pressao).toBe(true)
    expect(misticaDoClube('x', 6, [...tres, jogo(5, 'x', 'e', 2, 0)]).pressao).toBe(false)
    expect(situacaoAntesDoJogo({ rodada: 5, divisao: 'C', fase: 'pontos_corridos', mandanteId: 'x', visitanteId: 'y' }, tres).pressao).toEqual([true, false])
  })

  it('na Copa Relampago nao ha mistica (torneio curto)', () => {
    const tres = [jogo(1, 'x', 'a', 0, 1), jogo(2, 'x', 'b', 0, 1), jogo(3, 'x', 'c', 0, 2)]
    for (const fase of ['grupos', 'quartas', 'final_unica'] as const) {
      expect(situacaoAntesDoJogo({ rodada: 4, divisao: 'A', fase, mandanteId: 'x', visitanteId: 'y' }, tres).pressao).toEqual([false, false])
    }
  })
})
