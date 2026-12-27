import { describe, expect, it } from 'vitest'
import base from '../dados/baseReal.json'
import atributos from '../dados/atributosReais.json'
import { montarBanco, type ArquivoAtributos } from './bancoDeDados'
import type { BaseReal } from './baseReal'
import { precoBasePorOvr, salarioPorRodada } from './economia'
import { ligaRealParaCriar } from './ligaPrecificada'
import {
  cotacaoDoJogador,
  famaDoJogador,
  fatorIdade,
  fatorNoticia,
  fatorTotal,
  fatorVitrine,
  lerNoticia,
  NOTICIAS,
  precificarNaTemporada,
  precoDoJogador,
  REGRAS_PRECO,
  salarioDoJogador,
  sortearNoticia,
} from './precoJogador'
import type { NoticiaMercado, Posicao } from '../tipos/dominio'

const neutro = { idade: 25, vitrine: 100, fama: 100, cotacao: 100, noticia: 100 }

describe('fatores do preco', () => {
  it('idade, vitrine e fama nas faixas aprovadas', () => {
    expect([17, 21, 22, 23, 24, 28, 29, 30, 31, 32, 33, 34, 35, 40].map(fatorIdade)).toEqual([125, 125, 110, 110, 100, 100, 96, 96, 90, 90, 84, 84, 78, 78])
    expect([fatorVitrine('A'), fatorVitrine('B'), fatorVitrine('C'), fatorVitrine(null)]).toEqual([110, 100, 97, 92])
    expect(famaDoJogador({ estrela: true, destaque: true, caracteristicas: ['finalizacao', 'velocidade', 'drible'] })).toBe(128)
    expect(famaDoJogador({ estrela: false, destaque: true, caracteristicas: ['passe'] })).toBe(108)
    expect(famaDoJogador({ estrela: false, destaque: false, caracteristicas: ['cabeceio', 'marcacao'] })).toBe(102)
  })

  it('preco: curva x fatores x calibragem, em multiplos de $ 50 mil e com os fatores entre 75% e 180%', () => {
    expect(fatorTotal(neutro)).toBe(REGRAS_PRECO.calibragem)
    expect(precoDoJogador({ overall: 70, ...neutro })).toBe(6_700_000) // 6M x 112%
    expect(fatorTotal({ idade: 40, vitrine: 92, fama: 98, cotacao: 90, noticia: 80 })).toBe(REGRAS_PRECO.total.min)
    expect(fatorTotal({ idade: 18, vitrine: 110, fama: 128, cotacao: 112, noticia: 115 })).toBe(REGRAS_PRECO.total.max)
    for (let o = 40; o <= 99; o++) {
      for (const idade of [18, 26, 33]) {
        const p = precoDoJogador({ overall: o, idade, vitrine: 97, fama: 108, cotacao: 93, noticia: 100 })
        expect(p % 50_000).toBe(0)
        expect(p).toBeGreaterThanOrEqual(50_000)
      }
    }
  })

  it('salario pelo OVR e pela idade: garoto ganha menos, veterano mais', () => {
    expect(salarioDoJogador(70, 26)).toBe(salarioPorRodada(precoBasePorOvr(70)))
    expect(salarioDoJogador(70, 20)).toBe(63_000)
    expect(salarioDoJogador(70, 34)).toBe(122_000)
    expect(salarioDoJogador(45, 20)).toBe(REGRAS_PRECO.salarioMinimo)
  })

  it('cotacao: 90 a 112 pela seed, igual para todos e neutra na media', () => {
    expect(cotacaoDoJogador(7, 1, 'x')).toBe(cotacaoDoJogador(7, 1, 'x'))
    const lista = Array.from({ length: 4000 }, (_, i) => cotacaoDoJogador(123, 1 + (i % 5), `j${i}`))
    expect(Math.min(...lista)).toBe(REGRAS_PRECO.cotacao.min)
    expect(Math.max(...lista)).toBe(REGRAS_PRECO.cotacao.max)
    const media = lista.reduce((s, c) => s + c, 0) / lista.length
    expect(Math.abs(media - (REGRAS_PRECO.cotacao.min + REGRAS_PRECO.cotacao.max) / 2)).toBeLessThan(0.5)
  })
})

describe('noticia da janela', () => {
  const clubes = [
    { realId: 'b', nome: 'Beta' },
    { realId: 'a', nome: 'Alfa' },
    { realId: 'c', nome: 'Gama' },
  ]
  it('sorteio pela seed: mesma seed, mesma noticia; a ordem da lista nao importa; as faixas do d100 batem', () => {
    expect(sortearNoticia(9, 2, clubes)).toEqual(sortearNoticia(9, 2, [...clubes].reverse()))
    const conta = new Map<string, number>()
    for (let t = 1; t <= 3000; t++) {
      const n = sortearNoticia(77, t, clubes)
      expect(n.dado).toBeGreaterThanOrEqual(1)
      expect(n.dado).toBeLessThanOrEqual(100)
      expect(n.tipo).toBe(NOTICIAS.find((x) => n.dado <= x.ate)?.tipo)
      if (n.tipo === 'crise_clube') expect(clubes.map((c) => c.realId)).toContain(n.clubeRealId)
      conta.set(n.tipo, (conta.get(n.tipo) ?? 0) + 1)
    }
    expect((conta.get('calmo') ?? 0) / 3000).toBeGreaterThan(0.25)
    expect((conta.get('calmo') ?? 0) / 3000).toBeLessThan(0.35)
    expect(conta.size).toBe(5)
  })

  it('sem clube da IA a crise vira mercado calmo', () => {
    for (let t = 1; t <= 200; t++) expect(sortearNoticia(5, t, []).tipo).not.toBe('crise_clube')
  })

  it('efeito so em quem a noticia atinge', () => {
    const j = (posicao: Posicao, overall: number, idade: number, clubeRealId: string | null = null) => ({ posicao, overall, idade, clubeRealId })
    const n = (tipo: NoticiaMercado['tipo']): NoticiaMercado => ({ tipo, temporada: 1, dado: 50, clubeRealId: 'x' })
    expect([fatorNoticia(n('febre_ata'), j('ATA', 60, 25)), fatorNoticia(n('febre_ata'), j('MEI', 60, 25))]).toEqual([115, 100])
    expect([fatorNoticia(n('crise_clube'), j('GOL', 60, 25, 'x')), fatorNoticia(n('crise_clube'), j('GOL', 60, 25, 'y'))]).toEqual([80, 100])
    expect([fatorNoticia(n('exterior'), j('GOL', 80, 25)), fatorNoticia(n('exterior'), j('GOL', 79, 25))]).toEqual([110, 100])
    expect([fatorNoticia(n('feirao'), j('GOL', 60, 31)), fatorNoticia(n('feirao'), j('GOL', 60, 30))]).toEqual([92, 100])
    expect([fatorNoticia(n('calmo'), j('ATA', 90, 35, 'x')), fatorNoticia(null, j('ATA', 90, 35, 'x'))]).toEqual([100, 100])
  })

  it('le a noticia gravada e recusa lixo', () => {
    expect(lerNoticia({ tipo: 'feirao', temporada: 2, dado: 90 })).toEqual({ tipo: 'feirao', temporada: 2, dado: 90 })
    expect(lerNoticia({ tipo: 'outra', temporada: 2, dado: 90 })).toBeNull()
    expect(lerNoticia(null)).toBeNull()
    expect(lerNoticia('feirao')).toBeNull()
  })

  it('na virada a crise so pega jogador de clube da IA', () => {
    const crise: NoticiaMercado = { tipo: 'crise_clube', temporada: 2, dado: 50, clubeRealId: 'x' }
    const j = { id: 'j1', posicao: 'ATA' as const, overall: 70, idade: 26 }
    const daIA = precificarNaTemporada(1, 2, crise, j, { divisao: 'B', realId: 'x', donoId: null })
    const doTecnico = precificarNaTemporada(1, 2, crise, j, { divisao: 'B', realId: 'x', donoId: 'u1' })
    expect(daIA.noticia).toBe(80)
    expect(doTecnico.noticia).toBe(100)
    expect(precificarNaTemporada(1, 2, null, j, null).vitrine).toBe(REGRAS_PRECO.vitrine.livre)
  })
})

describe('equilibrio na base real (trava aprovada pelo dono em 2026-12-26)', () => {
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
  const ligas = Array.from({ length: 24 }, (_, i) => 7919 * (i + 1)).map((seed) => ligaRealParaCriar(banco, seed, null))

  // Medido em 2026-12-26 em 40 ligas: mercado calmo 0,93 a 0,97 do custo antigo; Feirao de veteranos (o mais
  // barato para quem caca pechincha) 0,88 a 0,89, ~+1 de OVR so naquela temporada e igual para todos os amigos.
  it('o time mais barato de OVR 67 custa no maximo ~12% menos que antes, mesmo com a noticia que mais barateia', () => {
    const antes = custoDoTime(ligas[0].real.jogadores.map((j) => ({ id: j.realId, posicao: j.posicao, overall: j.overall, preco: precoBasePorOvr(j.overall) })), 67)
    const agora = ligas.map((l) => custoDoTime(l.real.jogadores.map((j) => ({ id: j.realId, posicao: j.posicao, overall: j.overall, preco: j.precoBase })), 67))
    for (const c of agora) expect(c / antes).toBeGreaterThan(0.87)
    expect(Math.max(...agora) / Math.min(...agora)).toBeLessThan(1.18)
    const calmas = ligas.filter((l) => l.noticia.tipo === 'calmo').map((l) => custoDoTime(l.real.jogadores.map((j) => ({ id: j.realId, posicao: j.posicao, overall: j.overall, preco: j.precoBase })), 67))
    for (const c of calmas) expect(c / antes).toBeGreaterThan(0.9)
  })

  it('o elenco medio da Serie C continua cabendo no orcamento com folga', () => {
    const { real } = ligas[0]
    const elencos = real.clubes
      .filter((c) => c.divisao === 'C')
      .map((c) => real.jogadores.filter((j) => j.clubeReal === c.realId).sort((a, b) => b.overall - a.overall).slice(0, 18).reduce((s, j) => s + j.precoBase, 0))
    const media = elencos.reduce((s, v) => s + v, 0) / elencos.length
    expect(media).toBeGreaterThan(38_000_000)
    expect(media).toBeLessThan(52_000_000)
  })

  it('o mesmo OVR tem precos diferentes (o preco nao e mais so o OVR)', () => {
    const de65 = ligas[0].real.jogadores.filter((j) => j.overall === 65).map((j) => j.precoBase)
    expect(new Set(de65).size).toBeGreaterThan(8)
    expect(Math.max(...de65) / Math.min(...de65)).toBeGreaterThan(1.6)
  })
})
