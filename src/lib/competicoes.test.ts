import { describe, expect, it } from 'vitest'
import type { Divisao, Partida } from '../tipos/dominio'
import {
  brasileirosNasCopas,
  convidadosDoMundial,
  copaDaRodada,
  cotasAjustadas,
  estrangeirosDasCopas,
  FASES_DA_COPA,
  jogoDaRecopa,
  jogosDaPrimeiraFaseCB,
  jogosDaProximaEtapa,
  jogosDasQuartasDoMundial,
  jogosDosGruposContinentais,
  podioDaCompeticao,
  proximaRodadaDaLiga,
  rodadaDaCopa,
  rodadaDaLiga,
  rodadasDaLigaAte,
  rodadasDasSeries,
  rodadasDoAno,
  slotsDeCopa,
  sortearGruposContinentais,
  type ClubeDaCopaDoBrasil,
  type ClubeDeFora,
  type FaixaDeCopa,
} from './competicoes'

describe('calendario com as rodadas de copa', () => {
  for (const formato of ['turno_unico', 'turno_returno'] as const) {
    it(`${formato}: cada rodada do ano e de uma Serie ou de uma copa, sem buraco nem repeticao`, () => {
      const total = rodadasDoAno(formato, true)
      const daLiga = Array.from({ length: rodadasDasSeries(formato) }, (_, k) => rodadaDaLiga(k + 1, formato, true))
      const daCopa = slotsDeCopa(formato).map((s) => rodadaDaCopa(s.faixa, s.etapa, formato))
      const todas = [...daLiga, ...daCopa].sort((a, b) => a - b)
      expect(todas).toEqual(Array.from({ length: total }, (_, i) => i + 1))
      // Nenhuma rodada de copa cai em rodada das Series
      for (const r of daLiga) expect(copaDaRodada(r, formato, true)).toBeNull()
      for (const s of slotsDeCopa(formato)) expect(copaDaRodada(rodadaDaCopa(s.faixa, s.etapa, formato), formato, true)).toEqual({ faixa: s.faixa, etapa: s.etapa })
    })

    it(`${formato}: a etapa seguinte de cada copa vem depois da anterior e o Mundial depois de tudo`, () => {
      const faixas: Array<[FaixaDeCopa, number]> = [
        ['CB', 6],
        ['CONT', 10],
        ['REC', 1],
        ['MUN', 3],
      ]
      for (const [f, n] of faixas) {
        for (let e = 2; e <= n; e++) expect(rodadaDaCopa(f, e, formato)).toBeGreaterThan(rodadaDaCopa(f, e - 1, formato))
      }
      expect(rodadaDaCopa('MUN', 1, formato)).toBeGreaterThan(rodadaDaLiga(rodadasDasSeries(formato), formato, true))
      expect(rodadaDaCopa('MUN', 1, formato)).toBeGreaterThan(rodadaDaCopa('CONT', 10, formato))
      // Nunca duas rodadas de copa seguidas antes do Mundial (o time descansa entre elas)
      const antes = slotsDeCopa(formato).filter((s) => s.faixa !== 'MUN').map((s) => rodadaDaCopa(s.faixa, s.etapa, formato))
      for (let i = 1; i < antes.length; i++) expect(antes[i] - antes[i - 1]).toBeGreaterThan(1)
    })

    it(`${formato}: a proxima rodada das Series pula as rodadas de copa`, () => {
      for (let k = 1; k < rodadasDasSeries(formato); k++) {
        const r = rodadaDaLiga(k, formato, true)
        expect(rodadasDaLigaAte(r, formato, true)).toBe(k)
        expect(proximaRodadaDaLiga(r, formato, true)).toBe(rodadaDaLiga(k + 1, formato, true))
      }
    })
  }

  it('sem copas o calendario e o de sempre', () => {
    expect(rodadaDaLiga(7, 'turno_returno', false)).toBe(7)
    expect(proximaRodadaDaLiga(7, 'turno_returno', false)).toBe(8)
    expect(copaDaRodada(3, 'turno_returno', false)).toBeNull()
    expect(rodadasDoAno('turno_returno', false)).toBe(42)
  })

  it('o ano tem 62 rodadas em turno e returno e 51 em turno unico', () => {
    expect(rodadasDoAno('turno_returno', true)).toBe(62)
    expect(rodadasDoAno('turno_unico', true)).toBe(51)
  })
})

const clubesDaLiga = (): ClubeDaCopaDoBrasil[] => {
  const c: ClubeDaCopaDoBrasil[] = []
  const conta: Record<Divisao, number> = { A: 20, B: 20, C: 24 }
  for (const d of ['A', 'B', 'C'] as const) for (let v = 1; v <= conta[d]; v++) c.push({ id: `${d}${v}`, divisao: d, vaga: v })
  return c
}

const encerrar = <P extends { mandanteId: string; visitanteId: string }>(jogos: readonly P[], venceMandante = true) =>
  jogos.map((j) => ({ ...j, status: 'encerrada' as const, golsMandante: venceMandante ? 1 : 0, golsVisitante: venceMandante ? 0 : 1, penaltis: null }))

describe('Copa do Brasil', () => {
  it('64 clubes, 32 jogos, todos uma vez e o da divisao de baixo em casa', () => {
    const clubes = clubesDaLiga()
    const jogos = jogosDaPrimeiraFaseCB(clubes, 7919, 1, 3)
    expect(jogos).toHaveLength(32)
    const ids = jogos.flatMap((j) => [j.mandanteId, j.visitanteId])
    expect(new Set(ids).size).toBe(64)
    const div = new Map(clubes.map((c) => [c.id, c.divisao]))
    for (const j of jogos) expect(['A', 'B', 'C'].indexOf(div.get(j.mandanteId)!)).toBeGreaterThanOrEqual(['A', 'B', 'C'].indexOf(div.get(j.visitanteId)!))
    // Os 20 da Serie A pegam clubes da B ou da C
    for (const j of jogos) expect(div.get(j.mandanteId) === 'A' && div.get(j.visitanteId) === 'A').toBe(false)
    // Outra seed, outro sorteio; a mesma seed, o mesmo
    expect(jogosDaPrimeiraFaseCB(clubes, 7919, 1, 3)).toEqual(jogos)
    expect(jogosDaPrimeiraFaseCB(clubes, 7919, 2, 3)).not.toEqual(jogos)
  })

  it('sem 64 clubes nao tem Copa do Brasil', () => {
    expect(jogosDaPrimeiraFaseCB(clubesDaLiga().slice(0, 40), 1, 1, 3)).toEqual([])
  })

  it('chega a final em 6 fases, com o campeao e o vice', () => {
    const clubes = clubesDaLiga()
    const porId = new Map(clubes.map((c) => [c.id, c]))
    let todas: Partida[] = encerrar(jogosDaPrimeiraFaseCB(clubes, 31, 1, 3)) as Partida[]
    for (let etapa = 2; etapa <= 6; etapa++) {
      const prox = jogosDaProximaEtapa('CB', todas, (e) => 100 + e, (id) => id, (id) => porId.get(id))
      expect(prox[0].fase).toBe(FASES_DA_COPA.CB[etapa - 1])
      expect(prox).toHaveLength(2 ** (6 - etapa))
      expect(prox[0].rodada).toBe(100 + etapa)
      todas = [...todas, ...(encerrar(prox) as Partida[])]
    }
    expect(jogosDaProximaEtapa('CB', todas, (e) => e, (id) => id, (id) => porId.get(id))).toEqual([])
    const podio = podioDaCompeticao('CB', todas)!
    expect(podio.campeao).not.toBe(podio.vice)
    expect(podio.semifinalistas).toHaveLength(2)
  })

  it('nao avanca com jogo pendente', () => {
    const clubes = clubesDaLiga()
    const jogos = encerrar(jogosDaPrimeiraFaseCB(clubes, 31, 1, 3)) as Partida[]
    jogos[5] = { ...jogos[5], status: 'agendada' }
    expect(jogosDaProximaEtapa('CB', jogos, (e) => e, (id) => id, () => undefined)).toEqual([])
  })

  it('empate vai aos penaltis: passa quem venceu a disputa', () => {
    const clubes = clubesDaLiga()
    const porId = new Map(clubes.map((c) => [c.id, c]))
    const jogos = encerrar(jogosDaPrimeiraFaseCB(clubes, 31, 1, 3)).map((j) => ({ ...j, golsMandante: 1, golsVisitante: 1, penaltis: [3, 4] as [number, number] })) as Partida[]
    const prox = jogosDaProximaEtapa('CB', jogos, (e) => e, (id) => id, (id) => porId.get(id))
    const visitantes = new Set(jogos.map((j) => j.visitanteId))
    for (const j of prox) {
      expect(visitantes.has(j.mandanteId)).toBe(true)
      expect(visitantes.has(j.visitanteId)).toBe(true)
    }
  })
})

const continentais = (n = 32) =>
  Array.from({ length: n }, (_, i) => ({ id: `c${String(i).padStart(2, '0')}`, pais: i < 7 ? 'BRA' : ['ARG', 'URU', 'PAR', 'ECU', 'COL', 'CHI', 'PER', 'BOL', 'VEN'][i % 9], forca: 800 - i * 5 }))

describe('Libertadores e Sul-Americana', () => {
  it('8 grupos de 4, um de cada pote, sem dois do mesmo pais quando da', () => {
    const grupos = sortearGruposContinentais(continentais(), 7919, 1, 'LIB')
    expect(grupos).toHaveLength(8)
    for (const g of grupos) expect(g).toHaveLength(4)
    expect(new Set(grupos.flat()).size).toBe(32)
    const pais = new Map(continentais().map((c) => [c.id, c.pais]))
    const ordem = continentais().map((c) => c.id)
    for (const g of grupos) {
      // 1 de cada pote
      expect(g.map((id) => Math.floor(ordem.indexOf(id) / 8)).sort()).toEqual([0, 1, 2, 3])
      // os 7 brasileiros em grupos diferentes
      expect(g.filter((id) => pais.get(id) === 'BRA').length).toBeLessThanOrEqual(1)
    }
  })

  it('fase de grupos em ida e volta e o mata-mata ate a final', () => {
    const grupos = sortearGruposContinentais(continentais(), 11, 1, 'SUL')
    const jogos = jogosDosGruposContinentais(grupos, 'SUL', (e) => e * 3)
    expect(jogos).toHaveLength(8 * 12)
    // cada par se enfrenta uma vez em cada casa
    const pares = new Set(jogos.map((j) => `${j.mandanteId}-${j.visitanteId}`))
    expect(pares.size).toBe(96)
    let todas = encerrar(jogos) as Partida[]
    const fases = ['oitavas', 'quartas', 'semifinal_unica', 'final_unica']
    for (const [i, fase] of fases.entries()) {
      const prox = jogosDaProximaEtapa('SUL', todas, (e) => e * 3, (id) => id, () => undefined)
      expect(prox[0].fase).toBe(fase)
      expect(prox[0].rodada).toBe((7 + i) * 3)
      todas = [...todas, ...(encerrar(prox) as Partida[])]
    }
    expect(podioDaCompeticao('SUL', todas)).not.toBeNull()
    // a Libertadores nao enxerga os jogos da Sul-Americana
    expect(podioDaCompeticao('LIB', todas)).toBeNull()
  })

  it('vagas dos brasileiros: G6 + campeao da Copa do Brasil e os 6 seguintes', () => {
    const tabela = Array.from({ length: 20 }, (_, i) => `a${i + 1}`)
    expect(brasileirosNasCopas(tabela, 'b3')).toEqual({ LIB: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'b3'], SUL: ['a7', 'a8', 'a9', 'a10', 'a11', 'a12'] })
    expect(brasileirosNasCopas(tabela, 'a2')).toEqual({ LIB: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7'], SUL: ['a8', 'a9', 'a10', 'a11', 'a12', 'a13'] })
    expect(brasileirosNasCopas(tabela, 'a9')).toEqual({ LIB: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a9'], SUL: ['a7', 'a8', 'a10', 'a11', 'a12', 'a13'] })
  })

  it('cotas fecham o total pedido', () => {
    for (const total of [22, 24, 25, 26, 28]) expect(Object.values(cotasAjustadas({ ARG: 5, URU: 3, PAR: 3, ECU: 3, COL: 3, CHI: 2, PER: 2, BOL: 2, VEN: 2 }, total)).reduce((a, b) => a + b)).toBe(total)
  })

  const deFora = (): ClubeDeFora[] => {
    const lista: ClubeDeFora[] = []
    const n: Record<string, number> = { ARG: 13, URU: 8, PAR: 8, ECU: 8, COL: 6, CHI: 6, PER: 8, BOL: 8, VEN: 8 }
    let ordem = 1
    for (const [pais, q] of Object.entries(n))
      for (let i = 0; i < q; i++) lista.push({ id: `${pais}-${i}`, pais, forca: 760 - i * 20, ordem: ordem++, copas: i >= q - 2 ? ['libertadores'] : [] })
    return lista
  }

  it('estrangeiros: 25 na Libertadores e 26 na Sul-Americana, sem repetir clube', () => {
    const r = estrangeirosDasCopas(deFora(), 7, 6, 7919, 2)
    expect(r.LIB).toHaveLength(25)
    expect(r.SUL).toHaveLength(26)
    expect(new Set([...r.LIB, ...r.SUL]).size).toBe(51)
    expect(r.LIB.filter((id) => id.startsWith('ARG'))).toHaveLength(5)
    // Na temporada 2 vale o ranking: o mais forte de cada pais esta na Libertadores
    expect(r.LIB).toContain('ARG-0')
    expect(r.LIB).toContain('BOL-0')
  })

  it('na 1a temporada os clubes da copa real tem a preferencia', () => {
    const r = estrangeirosDasCopas(deFora(), 8, 6, 7919, 1)
    expect(r.LIB).toHaveLength(24)
    expect(r.LIB).toContain('ARG-12')
    expect(r.LIB).toContain('ARG-11')
  })
})

describe('Recopa e Mundial', () => {
  it('Recopa: campeao da Libertadores contra o da Sul-Americana', () => {
    expect(jogoDaRecopa('a', 'b', 4)).toEqual([{ rodada: 4, divisao: 'REC', fase: 'final_unica', grupo: 1, mandanteId: 'a', visitanteId: 'b' }])
    expect(jogoDaRecopa('a', 'a', 4)).toEqual([])
    expect(jogoDaRecopa(null, 'b', 4)).toEqual([])
  })

  it('Mundial: 3 europeus, Mexico, Asia e Africa pelo ranking; o campeao europeu so cruza com o da Libertadores na final', () => {
    const lista: ClubeDeFora[] = ['ENG', 'ESP', 'ITA', 'GER', 'POR', 'MEX', 'KSA', 'JPN', 'EGY', 'MAR', 'FRA'].flatMap((pais, p) =>
      Array.from({ length: 3 }, (_, i) => ({ id: `${pais}-${i}`, pais, forca: 880 - p * 10 - i * 40, ordem: p * 3 + i + 1, copas: [] })),
    )
    const c = convidadosDoMundial(lista, 7919, 1)!
    expect(c.europa).toHaveLength(3)
    for (const id of c.europa) expect(['ENG', 'ESP', 'ITA', 'GER', 'POR']).toContain(id.slice(0, 3))
    expect(c.mexico.startsWith('MEX')).toBe(true)
    expect(['KSA', 'JPN']).toContain(c.asia.slice(0, 3))
    expect(['EGY', 'MAR']).toContain(c.africa.slice(0, 3))
    const quartas = jogosDasQuartasDoMundial('lib1', 'lib2', c, 60)
    expect(quartas).toHaveLength(4)
    let todas = encerrar(quartas) as Partida[]
    for (const fase of ['semifinal_unica', 'final_unica']) {
      const prox = jogosDaProximaEtapa('MUN', todas, (e) => 59 + e, (id) => id, () => undefined)
      expect(prox[0].fase).toBe(fase)
      todas = [...todas, ...(encerrar(prox) as Partida[])]
    }
    const final = todas.find((p) => p.fase === 'final_unica')!
    expect([final.mandanteId, final.visitanteId]).toEqual(['lib1', c.europa[0]])
  })
})
