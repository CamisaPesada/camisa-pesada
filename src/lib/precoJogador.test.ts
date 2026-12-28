import { describe, expect, it } from 'vitest'
import base from '../dados/baseReal.json'
import atributos from '../dados/atributosReais.json'
import { montarBanco, type ArquivoAtributos } from './bancoDeDados'
import type { BaseReal } from './baseReal'
import { precoBasePorOvr, salarioPorRodada } from './economia'
import { ligaRealParaCriar } from './ligaPrecificada'
import {
  fatorIdade,
  fatorReputacao,
  fatorTotal,
  fatorVitrine,
  momentoDoJogador,
  precificarGaroto,
  precificarNaTemporada,
  precoDoJogador,
  REGRAS_PRECO,
  reputacaoInicial,
  reputacaoNaVirada,
  reputacaoPeloOvr,
  salarioDoJogador,
} from './precoJogador'
import type { Posicao } from '../tipos/dominio'

const neutro = { idade: 25, reputacao: 1, vitrine: 100, momento: 100 }

describe('fatores do preco', () => {
  it('reputacao, idade e vitrine nas faixas aprovadas', () => {
    expect([1, 2, 3, 4, 5].map(fatorReputacao)).toEqual([100, 115, 140, 180, 220])
    expect([0, 9].map(fatorReputacao)).toEqual([100, 220])
    expect([17, 21, 22, 23, 24, 28, 29, 30, 31, 32, 33, 34, 35, 40].map(fatorIdade)).toEqual([115, 115, 107, 107, 100, 100, 96, 96, 90, 90, 84, 84, 78, 78])
    expect([fatorVitrine('A'), fatorVitrine('B'), fatorVitrine('C'), fatorVitrine(null)]).toEqual([110, 100, 95, 90])
  })

  it('preco: curva x fatores x calibragem, em multiplos de $ 50 mil e com os fatores entre 70% e 260%', () => {
    expect(fatorTotal(neutro)).toBe(REGRAS_PRECO.calibragem)
    expect(precoDoJogador({ overall: 70, ...neutro })).toBe(6_900_000) // 6M x 115%
    expect(fatorTotal({ idade: 40, reputacao: 1, vitrine: 90, momento: 90 })).toBe(73)
    expect(fatorTotal({ idade: 40, reputacao: 1, vitrine: 80, momento: 80 })).toBe(REGRAS_PRECO.total.min)
    expect(fatorTotal({ idade: 20, reputacao: 5, vitrine: 110, momento: 112 })).toBe(REGRAS_PRECO.total.max)
    for (let o = 40; o <= 99; o++) {
      for (const idade of [18, 26, 33]) {
        const p = precoDoJogador({ overall: o, idade, reputacao: 3, vitrine: 95, momento: 93 })
        expect(p % 50_000).toBe(0)
        expect(p).toBeGreaterThanOrEqual(50_000)
      }
    }
  })

  it('salario pelo OVR, pela idade e pela reputacao: garoto ganha menos, veterano e craque famoso mais', () => {
    expect(salarioDoJogador(70, 26, 1)).toBe(salarioPorRodada(precoBasePorOvr(70)))
    expect(salarioDoJogador(70, 20, 1)).toBe(63_000)
    expect(salarioDoJogador(70, 34, 1)).toBe(104_000) // 31+ 115% (auditoria E2; era 135%)
    expect(salarioDoJogador(70, 26, 5)).toBe(180_000)
    expect(salarioDoJogador(45, 20, 1)).toBe(REGRAS_PRECO.salarioMinimo)
  })

  it('momento: 90 a 112 pela seed, igual para todos e neutro na media', () => {
    expect(momentoDoJogador(7, 1, 'x')).toBe(momentoDoJogador(7, 1, 'x'))
    const lista = Array.from({ length: 4000 }, (_, i) => momentoDoJogador(123, 1 + (i % 5), `j${i}`))
    expect(Math.min(...lista)).toBe(REGRAS_PRECO.momento.min)
    expect(Math.max(...lista)).toBe(REGRAS_PRECO.momento.max)
    const media = lista.reduce((s, c) => s + c, 0) / lista.length
    expect(Math.abs(media - (REGRAS_PRECO.momento.min + REGRAS_PRECO.momento.max) / 2)).toBeLessThan(0.5)
  })

  it('garoto da base: 1 estrela e vitrine do clube; na virada sem clube vale a vitrine de livre', () => {
    expect(precificarGaroto(55, 18, 'C')).toMatchObject({ reputacao: 1, vitrine: 95, momento: 100 })
    const j = { id: 'j1', overall: 70, idade: 26, reputacao: null }
    expect(precificarNaTemporada(1, 2, j, null)).toMatchObject({ vitrine: REGRAS_PRECO.vitrine.livre, reputacao: 1 })
    expect(precificarNaTemporada(1, 2, { ...j, reputacao: 4 }, 'A').reputacao).toBe(4)
  })
})

describe('reputacao', () => {
  it('pelo OVR (fora da lista de craques) e da lista quando o jogador esta nela', () => {
    expect([60, 71, 72, 79, 80, 84, 85, 87, 88, 95].map(reputacaoPeloOvr)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 5])
    expect(reputacaoInicial(undefined, 81)).toBe(3)
    expect(reputacaoInicial({ reputacao: 5 }, 81)).toBe(5)
  })

  it('na virada anda 1 estrela: sobe so quem jogou; a fama acima do OVR cai com a idade ou sem jogar', () => {
    expect(reputacaoNaVirada({ reputacao: 2, overall: 86, idade: 24, jogos: 20 })).toBe(3)
    expect(reputacaoNaVirada({ reputacao: 2, overall: 86, idade: 24, jogos: 4 })).toBe(2)
    expect(reputacaoNaVirada({ reputacao: 5, overall: 78, idade: 35, jogos: 30 })).toBe(4)
    expect(reputacaoNaVirada({ reputacao: 5, overall: 78, idade: 27, jogos: 30 })).toBe(5)
    expect(reputacaoNaVirada({ reputacao: 5, overall: 78, idade: 27, jogos: 2 })).toBe(4)
    expect(reputacaoNaVirada({ reputacao: 1, overall: 60, idade: 36, jogos: 0 })).toBe(1)
  })
})

describe('equilibrio na base real (Forca v2 e Preco v2, 2026-12-27)', () => {
  const banco = montarBanco(base as unknown as BaseReal, atributos as unknown as ArquivoAtributos)
  const XI: Record<Posicao, number> = { GOL: 1, ZAG: 2, LAT: 2, VOL: 2, MEI: 2, ATA: 2 }
  /** Time mais barato com 11 titulares de OVR >= minimo (4-4-2) + 7 reservas (2 GOL e ZAG + 5 quaisquer). */
  const custoDoTime = (lista: ReadonlyArray<{ id: string; posicao: Posicao; overall: number; preco: number }>, minimo: number) => {
    const usados = new Set<string>()
    let custo = 0
    const pegar = (filtro: (j: (typeof lista)[number]) => boolean, n: number) => {
      const escolhidos = lista.filter((j) => !usados.has(j.id) && filtro(j)).sort((a, b) => a.preco - b.preco).slice(0, n)
      for (const j of escolhidos) {
        usados.add(j.id)
        custo += j.preco
      }
    }
    for (const [pos, n] of Object.entries(XI)) pegar((j) => j.posicao === pos && j.overall >= minimo, n)
    pegar((j) => j.posicao === 'GOL', 1)
    pegar((j) => j.posicao === 'ZAG', 1)
    pegar(() => true, 5)
    return custo
  }
  const ligas = Array.from({ length: 12 }, (_, i) => 7919 * (i + 1)).map((seed) => ligaRealParaCriar(banco, seed, null))
  const lista = (l: (typeof ligas)[number]) => l.jogadores.map((j) => ({ id: j.realId, posicao: j.posicao, overall: j.overall, preco: j.precoBase }))

  // Medido em 2026-12-27: o time mais barato com titulares de OVR 67 custava $ 56,4M (base de antes, preco so
  // pelo OVR) e agora ~$ 53,5M; o de OVR 69 $ 66,3M e agora ~$ 66,8M. Com os $ 63M do orcamento o tecnico monta
  // o mesmo time de antes (a media da Serie C continua ~57).
  it('o time mais barato de OVR 67 custa o mesmo que antes da Forca v2 (de 5% a menos ate 5% a mais)', () => {
    const custos = ligas.map((l) => custoDoTime(lista(l), 67))
    for (const c of custos) {
      expect(c).toBeGreaterThan(48_000_000)
      expect(c).toBeLessThan(60_000_000)
    }
    expect(Math.max(...custos) / Math.min(...custos)).toBeLessThan(1.15)
  })

  it('o elenco medio da Serie C continua cabendo no orcamento com folga', () => {
    const real = ligas[0]
    const elencos = real.clubes
      .filter((c) => c.divisao === 'C')
      .map((c) => real.jogadores.filter((j) => j.clubeReal === c.realId).sort((a, b) => b.overall - a.overall).slice(0, 18).reduce((s, j) => s + j.precoBase, 0))
    const media = elencos.reduce((s, v) => s + v, 0) / elencos.length
    expect(media).toBeGreaterThan(36_000_000)
    expect(media).toBeLessThan(50_000_000)
  })

  it('o mesmo OVR tem precos diferentes e a fama pesa: Neymar vale bem mais que Garro', () => {
    const de65 = ligas[0].jogadores.filter((j) => j.overall === 65).map((j) => j.precoBase)
    expect(new Set(de65).size).toBeGreaterThan(8)
    expect(Math.max(...de65) / Math.min(...de65)).toBeGreaterThan(1.6)
    const preco = (nome: string) => ligas[0].jogadores.find((j) => j.nome === nome)?.precoBase ?? 0
    expect(preco('Neymar Jr')).toBeGreaterThan(50_000_000)
    expect(preco('Neymar Jr')).toBeLessThan(80_000_000)
    expect(preco('Neymar Jr') / preco('Rodrigo Garro')).toBeGreaterThan(1.25)
  })
})
