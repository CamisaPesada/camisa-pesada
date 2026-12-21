import { describe, expect, it } from 'vitest'
import type { Partida } from '../tipos/dominio'
import {
  clubesDaCopa,
  cruzamentosDosGrupos,
  jogosAteAFinal,
  jogosDaProximaFaseCopa,
  jogosDosGrupos,
  lerConfigCopa,
  lerModoDaLiga,
  opcoesDeOrcamentoCopa,
  orcamentoRecomendadoCopa,
  podioDaCopa,
  primeiraFaseMataMata,
  sortearGrupos,
  vencedorJogoUnico,
  type ClubeCandidato,
} from './copa'
import type { JogoDeFase } from './temporada/fases'

const nome = (id: string) => id

/** Partida encerrada a partir do jogo agendado; placar pela funcao (mandante, visitante). */
function jogar(j: JogoDeFase, placar: (m: string, v: string) => [number, number], penaltis: [number, number] | null = null): Partida {
  const [gm, gv] = placar(j.mandanteId, j.visitanteId)
  return {
    id: `${j.fase}-${j.rodada}-${j.mandanteId}`,
    ligaId: 'l',
    temporada: 1,
    rodada: j.rodada,
    divisao: 'A',
    fase: j.fase,
    grupo: j.grupo,
    mandanteId: j.mandanteId,
    visitanteId: j.visitanteId,
    status: 'encerrada',
    golsMandante: gm,
    golsVisitante: gv,
    penaltis: gm === gv && j.fase !== 'grupos' ? (penaltis ?? [5, 4]) : null,
  } as Partida
}

/** Clube de numero menor sempre vence (c01 > c02 > ...). */
const favoritoVence = (m: string, v: string): [number, number] => (m < v ? [2, 0] : [0, 2])

function copaCompleta(n: 8 | 16 | 32): Partida[] {
  const clubes = Array.from({ length: n }, (_, i) => ({ id: `c${String(i + 1).padStart(2, '0')}`, vaga: i + 1, humano: i < 3, forca: 80 - i }))
  const partidas: Partida[] = jogosDosGrupos(sortearGrupos(clubes, 42)).map((j) => jogar(j, favoritoVence))
  for (let guarda = 0; guarda < 10; guarda++) {
    const novos = jogosDaProximaFaseCopa(partidas, nome)
    if (novos.length === 0) break
    partidas.push(...novos.map((j) => jogar(j, favoritoVence)))
  }
  return partidas
}

describe('Copa Relampago: formato', () => {
  it('tamanho define a primeira fase do mata-mata e os jogos ate a final', () => {
    expect(primeiraFaseMataMata(8)).toBe('semifinal_unica')
    expect(primeiraFaseMataMata(16)).toBe('quartas')
    expect(primeiraFaseMataMata(32)).toBe('oitavas')
    expect([8, 16, 32].map((t) => jogosAteAFinal(t as 8 | 16 | 32))).toEqual([5, 6, 7])
  })

  it('config invalida volta para o padrao; modo da liga le o jsonb', () => {
    expect(lerConfigCopa({ tamanho: 12, vagasIA: 'x', estadioFinal: 'wembley' })).toEqual({ tamanho: 16, vagasIA: 'serie_a', estadioFinal: 'maracana' })
    expect(lerModoDaLiga({})).toEqual({ modo: 'carreira', copa: null })
    expect(lerModoDaLiga(null)).toEqual({ modo: 'carreira', copa: null })
    expect(lerModoDaLiga({ modo: 'copa', copa: { tamanho: 8, vagasIA: 'mistura', estadioFinal: 'mineirao' } })).toEqual({
      modo: 'copa',
      copa: { tamanho: 8, vagasIA: 'mistura', estadioFinal: 'mineirao' },
    })
  })
})

describe('Copa Relampago: clubes e orcamento', () => {
  const candidatos: ClubeCandidato[] = [
    ...Array.from({ length: 20 }, (_, i) => ({ id: `a${i}`, divisao: 'A' as const, forca: 80 - i * 0.5 })),
    ...Array.from({ length: 20 }, (_, i) => ({ id: `b${i}`, divisao: 'B' as const, forca: 70 - i * 0.5 })),
    ...Array.from({ length: 24 }, (_, i) => ({ id: `c${i}`, divisao: 'C' as const, forca: 62 - i * 0.5 })),
  ]

  it('Serie A pega os mais fortes (32 completa com a B) e vem do mais forte ao mais fraco', () => {
    const c16 = clubesDaCopa(candidatos, { tamanho: 16, vagasIA: 'serie_a' }, 1)
    expect(c16.every((c) => c.divisao === 'A')).toBe(true)
    expect(c16.map((c) => c.id).slice(0, 2)).toEqual(['a0', 'a1'])
    const c32 = clubesDaCopa(candidatos, { tamanho: 32, vagasIA: 'serie_a' }, 1)
    expect(c32.filter((c) => c.divisao === 'B')).toHaveLength(12)
    for (let i = 1; i < c32.length; i++) expect(c32[i - 1].forca).toBeGreaterThanOrEqual(c32[i].forca)
  })

  it('mistura tem um terco de cada Serie; sorteio muda com a seed; sem repetidos', () => {
    const m = clubesDaCopa(candidatos, { tamanho: 16, vagasIA: 'mistura' }, 9)
    expect(['A', 'B', 'C'].map((d) => m.filter((c) => c.divisao === d).length)).toEqual([6, 5, 5])
    const s1 = clubesDaCopa(candidatos, { tamanho: 32, vagasIA: 'sorteio' }, 1).map((c) => c.id)
    const s2 = clubesDaCopa(candidatos, { tamanho: 32, vagasIA: 'sorteio' }, 2).map((c) => c.id)
    expect(new Set(s1).size).toBe(32)
    expect(s1).not.toEqual(s2)
    expect(() => clubesDaCopa(candidatos.slice(0, 10), { tamanho: 16, vagasIA: 'sorteio' }, 1)).toThrow()
  })

  it('orcamento recomendado cresce com a forca da copa e fica em multiplos de $ 5M', () => {
    const fraca = orcamentoRecomendadoCopa([60, 62, 64])
    const forte = orcamentoRecomendadoCopa([76, 78, 80])
    expect(forte).toBeGreaterThan(fraca * 2)
    expect(fraca % 5_000_000).toBe(0)
    const [a, b, c] = opcoesDeOrcamentoCopa(forte)
    expect(a).toBeLessThan(b)
    expect(c).toBeGreaterThan(b)
  })
})

describe('Copa Relampago: grupos', () => {
  const clubes = Array.from({ length: 16 }, (_, i) => ({ id: `c${i + 1}`, vaga: i + 1, humano: [3, 7, 11, 15].includes(i + 1), forca: 80 - i }))

  it('grupos de 4 sem repetir clube e com no maximo 1 tecnico por grupo', () => {
    const grupos = sortearGrupos(clubes, 7)
    expect(grupos).toHaveLength(4)
    expect(grupos.every((g) => g.length === 4)).toBe(true)
    expect(new Set(grupos.flat()).size).toBe(16)
    const humanos = new Set(['c3', 'c7', 'c11', 'c15'])
    expect(grupos.map((g) => g.filter((id) => humanos.has(id)).length)).toEqual([1, 1, 1, 1])
    // Pote da IA mais forte: c1, c2, c4, c5 ficam em grupos diferentes
    expect(grupos.map((g) => g.filter((id) => ['c1', 'c2', 'c4', 'c5'].includes(id)).length)).toEqual([1, 1, 1, 1])
    expect(sortearGrupos(clubes, 7)).toEqual(grupos)
  })

  it('turno unico: 3 rodadas, cada clube joga 3 vezes contra os 3 do grupo', () => {
    const jogos = jogosDosGrupos(sortearGrupos(clubes, 7))
    expect(jogos).toHaveLength(24)
    expect(Math.max(...jogos.map((j) => j.rodada))).toBe(3)
    for (const c of clubes) expect(jogos.filter((j) => j.mandanteId === c.id || j.visitanteId === c.id)).toHaveLength(3)
  })

  it('grupo incompleto e recusado', () => {
    expect(() => sortearGrupos(clubes.slice(0, 10), 1)).toThrow()
  })
})

describe('Copa Relampago: mata-mata', () => {
  it('cruzamentos: 1A x 2B, 1C x 2D, 1B x 2A, 1D x 2C (lideres dos grupos 1 e 2 so na final)', () => {
    expect(cruzamentosDosGrupos([['1A', '2A'], ['1B', '2B'], ['1C', '2C'], ['1D', '2D']])).toEqual([
      ['1A', '2B'],
      ['1C', '2D'],
      ['1B', '2A'],
      ['1D', '2C'],
    ])
  })

  it('jogo unico empatado vai aos penaltis', () => {
    const base = { mandanteId: 'm', visitanteId: 'v', golsMandante: 1, golsVisitante: 1 }
    expect(vencedorJogoUnico({ ...base, penaltis: [3, 4] })).toBe('v')
    expect(vencedorJogoUnico({ ...base, golsMandante: 2, penaltis: null })).toBe('m')
  })

  it.each([8, 16, 32] as const)('copa de %i chega a um campeao, com o numero certo de jogos', (n) => {
    const partidas = copaCompleta(n)
    const jogosDoCampeao = partidas.filter((p) => p.mandanteId === 'c01' || p.visitanteId === 'c01').length
    expect(jogosDoCampeao).toBe(jogosAteAFinal(n))
    expect(podioDaCopa(partidas)?.campeao).toBe('c01')
    expect(jogosDaProximaFaseCopa(partidas, nome)).toEqual([])
    // Rodadas seguidas, sem buracos
    const rodadas = [...new Set(partidas.map((p) => p.rodada))].sort((a, b) => a - b)
    expect(rodadas).toEqual(rodadas.map((_, i) => i + 1))
  })

  it('nada da proxima fase enquanto tem jogo aberto; sem final nao ha podio', () => {
    const partidas = copaCompleta(8).filter((p) => p.fase === 'grupos')
    partidas[0] = { ...partidas[0], status: 'agendada' }
    expect(jogosDaProximaFaseCopa(partidas, nome)).toEqual([])
    expect(podioDaCopa(partidas)).toBeNull()
  })
})
