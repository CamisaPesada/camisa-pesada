import { describe, expect, it } from 'vitest'
import { CLUBES_POR_DIVISAO, DIVISOES, rodadasPrimeiraFase } from '../divisoes'
import type { Divisao, FormatoLiga } from '../../tipos/dominio'
import { calendarioDaDivisao, calendarioDaTemporada, chaveDoSorteio, rodadasDaTemporada, turnoDeIda, type ClubeNoCalendario, type JogoAgendado } from './calendario'

const clubes: ClubeNoCalendario[] = DIVISOES.flatMap((d) => Array.from({ length: CLUBES_POR_DIVISAO[d] }, (_, i) => ({ id: `${d}${i + 1}`, divisao: d, vaga: i + 1 })))

/** Sequencia de mandos de cada clube (C = casa, F = fora) na ordem das rodadas. */
function mandos(jogos: readonly JogoAgendado[]): Map<string, string> {
  const m = new Map<string, string>()
  for (const j of [...jogos].sort((a, b) => a.rodada - b.rodada)) {
    m.set(j.mandanteId, (m.get(j.mandanteId) ?? '') + 'C')
    m.set(j.visitanteId, (m.get(j.visitanteId) ?? '') + 'F')
  }
  return m
}

describe('calendario da temporada', () => {
  it('turno de ida: cada clube joga uma vez por rodada e enfrenta todos os outros uma vez', () => {
    const ids = Array.from({ length: 20 }, (_, i) => `t${i}`)
    const rodadas = turnoDeIda(ids)
    expect(rodadas).toHaveLength(19)
    const pares = new Set<string>()
    for (const r of rodadas) {
      expect(new Set(r.flat()).size).toBe(20)
      for (const [a, b] of r) pares.add([a, b].sort().join('-'))
    }
    expect(pares.size).toBe((20 * 19) / 2)
  })

  it('recusa numero impar de clubes', () => {
    expect(() => turnoDeIda(['a', 'b', 'c'])).toThrow()
  })

  for (const formato of ['turno_unico', 'turno_returno'] as FormatoLiga[]) {
    for (const d of DIVISOES as Divisao[]) {
      it(`Serie ${d} (${formato}): numero de rodadas, todos contra todos e mando equilibrado`, () => {
        const jogos = calendarioDaDivisao(clubes, d, 123456789, formato)
        const total = rodadasPrimeiraFase(d, formato)
        const n = CLUBES_POR_DIVISAO[d]
        expect(Math.max(...jogos.map((j) => j.rodada))).toBe(total)
        expect(jogos).toHaveLength((total * n) / 2)
        for (let r = 1; r <= total; r++) {
          const daRodada = jogos.filter((j) => j.rodada === r)
          expect(new Set(daRodada.flatMap((j) => [j.mandanteId, j.visitanteId])).size).toBe(n)
        }
        // Cada confronto com mando: uma vez em cada casa no returno, uma vez so no turno unico
        const vezes = new Map<string, number>()
        for (const j of jogos) vezes.set(`${j.mandanteId}>${j.visitanteId}`, (vezes.get(`${j.mandanteId}>${j.visitanteId}`) ?? 0) + 1)
        expect(Math.max(...vezes.values())).toBe(1)
        for (const seq of mandos(jogos).values()) {
          const casa = [...seq].filter((x) => x === 'C').length
          expect(Math.abs(casa - (seq.length - casa)), seq).toBeLessThanOrEqual(1)
          // Nunca 3 em casa (ou 3 fora) seguidos dentro do turno; na virada do returno no maximo 3
          expect(seq, seq).not.toMatch(/CCCC|FFFF/)
          expect(seq.slice(0, n - 1), seq).not.toMatch(/CCC|FFF/)
        }
      })
    }
  }

  it('a ordem muda de liga para liga (seed) e e sempre a mesma para a mesma seed', () => {
    const a = calendarioDaTemporada(clubes, 1, 'turno_unico')
    expect(calendarioDaTemporada(clubes, 1, 'turno_unico')).toEqual(a)
    expect(calendarioDaTemporada(clubes, 2, 'turno_unico')).not.toEqual(a)
    expect(a.filter((j) => j.rodada === 1)).toHaveLength(32)
  })

  it('sorteio: vagas diferentes sempre dao chaves diferentes (conta igual a do banco)', () => {
    for (const seed of [0, 1, 4294967295, 99991]) {
      const chaves = Array.from({ length: 24 }, (_, i) => chaveDoSorteio(i + 1, seed))
      expect(new Set(chaves).size).toBe(24)
    }
    // Valores conferidos tambem no teste do banco (mesma conta em SQL)
    expect(chaveDoSorteio(1, 0)).toBe(7920)
    expect(chaveDoSorteio(2, 100002)).toBe(7921)
    expect(chaveDoSorteio(1, 1)).toBe((48272 + 7919) % 100003)
    expect(chaveDoSorteio(24, 4294967295)).toBe((24 * (1 + (((4294967295 % 100002) * 48271) % 100002)) + 7919) % 100003)
  })

  it('rodadas da temporada: a maior entre as divisoes', () => {
    expect(rodadasDaTemporada('turno_unico')).toBe(23)
    expect(rodadasDaTemporada('turno_returno')).toBe(38)
  })

  it('divisao incompleta (liga de teste) fica sem jogos, sem travar o resto', () => {
    expect(calendarioDaDivisao(clubes.slice(1), 'A', 1, 'turno_unico')).toEqual([])
    expect(calendarioDaTemporada(clubes.slice(1), 1, 'turno_unico').filter((j) => j.divisao === 'B')).toHaveLength(190)
  })
})
