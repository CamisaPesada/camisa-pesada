import { describe, expect, it } from 'vitest'
import { precoBasePorOvr } from '../economia'
import { jogadorDeTeste, timeDeTeste } from '../motor/paraTestes'
import { ovr } from '../atributos'
import { fichaEvoluida } from '../motor/jogador'
import { PENALTIS_RAPIDOS, penaltisDaIA } from './rodada'
import { BASE_DA_IA, REGRAS_VIRADA, castigoSerieD, evolucaoDoOvr, iaAposenta, jogadorDepoisDaVirada, jovensDaBaseIA, podeAposentar } from './virada'
import type { Posicao } from '../../tipos/dominio'

describe('evolucao do OVR na virada', () => {
  it('jovens crescem pela faixa da idade, sem passar do Potencial', () => {
    expect(evolucaoDoOvr(19, 60, 80, 0)).toBe(2)
    expect(evolucaoDoOvr(19, 60, 80, 0.99)).toBe(4)
    expect(evolucaoDoOvr(23, 60, 80, 0)).toBe(1)
    expect(evolucaoDoOvr(23, 60, 80, 0.99)).toBe(3)
    expect(evolucaoDoOvr(19, 79, 80, 0.99)).toBe(1)
    expect(evolucaoDoOvr(19, 80, 80, 0.99)).toBe(0)
    // Potencial abaixo do OVR (dado antigo) nunca faz cair
    expect(evolucaoDoOvr(19, 82, 80, 0.99)).toBe(0)
  })

  it('entre 25 e 34 fica estavel ou sobe 1', () => {
    for (const idade of [25, 28, 30, 34]) {
      expect(evolucaoDoOvr(idade, 70, 90, 0)).toBe(0)
      expect(evolucaoDoOvr(idade, 70, 90, 0.99)).toBe(1)
    }
  })

  it('a partir dos 35 cai, e cai mais quanto mais velho', () => {
    expect(evolucaoDoOvr(35, 70, 90, 0)).toBe(-1)
    expect(evolucaoDoOvr(35, 70, 90, 0.99)).toBe(-2)
    expect(evolucaoDoOvr(38, 70, 90, 0)).toBe(-4)
    expect(evolucaoDoOvr(38, 42, 90, 0.99)).toBe(-2)
  })

  it('o OVR fica nos limites do banco e o sorteio fora de [0, 1) nao quebra', () => {
    expect(evolucaoDoOvr(18, 98, 99, 5)).toBe(1)
    expect(evolucaoDoOvr(40, 41, 50, -1)).toBe(-1)
  })

  it('jogador depois da virada: +1 ano, OVR, Potencial e valores novos', () => {
    const j = jogadorDepoisDaVirada({ idade: 20, overall: 60, potencial: 75 }, 0)
    expect(j.idade).toBe(21)
    expect(j.overall).toBe(62)
    expect(j.potencial).toBe(75)
    expect(j.precoBase).toBe(precoBasePorOvr(62))
    expect(j.valorMercado).toBe(j.precoBase)
    expect(j.salario).toBeGreaterThan(0)
    expect(jogadorDepoisDaVirada({ idade: 45, overall: 50, potencial: 50 }, 0).idade).toBe(45)
  })
})

describe('aposentadoria e castigo', () => {
  it('o tecnico so pode aposentar 34+', () => {
    expect(podeAposentar(33)).toBe(false)
    expect(podeAposentar(34)).toBe(true)
  })

  it('a IA aposenta 37+ ou 34+ com OVR baixo', () => {
    expect(iaAposenta(36, 75)).toBe(false)
    expect(iaAposenta(37, 80)).toBe(true)
    expect(iaAposenta(34, REGRAS_VIRADA.iaAposentaOvrBaixo - 1)).toBe(true)
    expect(iaAposenta(33, 45)).toBe(false)
  })

  it('castigo da Serie D: 30% do caixa positivo', () => {
    expect(castigoSerieD(10_000_000)).toBe(3_000_000)
    expect(castigoSerieD(0)).toBe(0)
    expect(castigoSerieD(-5_000_000)).toBe(0)
  })
})

describe('penaltis da IA (sem tela)', () => {
  const t1 = timeDeTeste('AAA', 70).titulares
  const t2 = timeDeTeste('BBB', 70).titulares

  it('e deterministico e nunca termina empatado', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const p = penaltisDaIA(seed, [t1, t2])
      expect(penaltisDaIA(seed, [t1, t2])).toEqual(p)
      expect(p[0]).not.toBe(p[1])
      expect(Math.max(...p)).toBeLessThanOrEqual(PENALTIS_RAPIDOS.limite + 1)
    }
  })

  it('para antes quando quem esta atras nao alcanca mais', () => {
    let curtas = 0
    for (let seed = 1; seed <= 300; seed++) {
      const [a, b] = penaltisDaIA(seed, [t1, t2])
      if (Math.max(a, b) <= 5 && a + b < 8) curtas++
      // dentro das 5 cobrancas a diferenca nunca passa de 3
      if (Math.max(a, b) <= 5) expect(Math.abs(a - b)).toBeLessThanOrEqual(3)
    }
    expect(curtas).toBeGreaterThan(0)
  })

  it('bons batedores contra goleiro fraco ganham mais vezes', () => {
    const craques = t1.map((j) => ({ ...j, ficha: { ...j.ficha, cobrancaDePenalti: 95, defesaDePenalti: j.posicao === 'GOL' ? 90 : j.ficha.defesaDePenalti } }))
    const pernas = t2.map((j) => ({ ...j, ficha: { ...j.ficha, cobrancaDePenalti: 30, defesaDePenalti: j.posicao === 'GOL' ? 30 : j.ficha.defesaDePenalti } }))
    let vitorias = 0
    for (let seed = 1; seed <= 400; seed++) {
      const [a, b] = penaltisDaIA(seed, [craques, pernas])
      if (a > b) vitorias++
    }
    expect(vitorias).toBeGreaterThan(260)
  })
})

describe('ficha evoluida (jogador real com OVR da liga diferente do arquivo)', () => {
  it('sem diferenca devolve a mesma ficha', () => {
    const j = jogadorDeTeste('x', 'MEI', 70)
    const o = ovr(j.ficha, 'MEI')
    expect(fichaEvoluida(j.ficha, 'MEI', o)).toBe(j.ficha)
  })

  it('o OVR da ficha acompanha a evolucao e a queda', () => {
    const j = jogadorDeTeste('y', 'ATA', 70)
    const o = ovr(j.ficha, 'ATA')
    expect(Math.abs(ovr(fichaEvoluida(j.ficha, 'ATA', o + 4), 'ATA') - (o + 4))).toBeLessThanOrEqual(1)
    expect(Math.abs(ovr(fichaEvoluida(j.ficha, 'ATA', o - 5), 'ATA') - (o - 5))).toBeLessThanOrEqual(1)
    // atributos ocultos nao mudam
    expect(fichaEvoluida(j.ficha, 'ATA', o + 4).potencial).toBe(j.ficha.potencial)
  })
})

describe('base da IA', () => {
  it('sobe 2 garotos de 17-18 anos na posicao mais carente, com OVR pela divisao', () => {
    const elenco: Posicao[] = ['GOL', 'GOL', 'ZAG', 'ZAG', 'ZAG', 'LAT', 'LAT', 'VOL', 'VOL', 'MEI', 'MEI', 'ATA', 'ATA', 'ATA', 'MEI', 'VOL', 'LAT', 'ZAG']
    const jovens = jovensDaBaseIA(123, 1, 'clube-x', 'A', elenco)
    expect(jovens).toHaveLength(BASE_DA_IA.porTemporada)
    expect(jovens.map((j) => j.posicao)).toEqual(['GOL', 'LAT'])
    for (const j of jovens) {
      expect(j.idade).toBeGreaterThanOrEqual(17)
      expect(j.idade).toBeLessThanOrEqual(18)
      expect(j.overall).toBeGreaterThanOrEqual(BASE_DA_IA.ovr.A[0])
      expect(j.overall).toBeLessThanOrEqual(BASE_DA_IA.ovr.A[1])
      expect(j.potencial).toBeGreaterThan(j.overall)
    }
    expect(jovensDaBaseIA(123, 1, 'clube-x', 'A', elenco)).toEqual(jovens) // deterministico
    const serieC = jovensDaBaseIA(123, 1, 'clube-x', 'C', elenco)
    expect(Math.max(...serieC.map((j) => j.overall))).toBeLessThanOrEqual(BASE_DA_IA.ovr.C[1])
  })

  it('elenco cheio nao sobe ninguem', () => {
    expect(jovensDaBaseIA(1, 1, 'c', 'B', Array<Posicao>(BASE_DA_IA.maxElenco).fill('MEI'))).toEqual([])
    expect(jovensDaBaseIA(1, 1, 'c', 'B', Array<Posicao>(BASE_DA_IA.maxElenco - 1).fill('MEI'))).toHaveLength(1)
  })
})

describe('Evolucao dos jovens pelos jogos da temporada (clube de tecnico)', () => {
  it('10+ jogos crescem +1 a mais, menos de 3 crescem 1 a menos; a IA (null) so pela idade', () => {
    expect(evolucaoDoOvr(19, 60, 80, 0, null)).toBe(2)
    expect(evolucaoDoOvr(19, 60, 80, 0, 12)).toBe(3)
    expect(evolucaoDoOvr(19, 60, 80, 0, 1)).toBe(1)
    expect(evolucaoDoOvr(23, 60, 80, 0, 0)).toBe(0)
    expect(evolucaoDoOvr(19, 79, 80, 0.99, 15)).toBe(1)
    expect(evolucaoDoOvr(27, 60, 80, 0, 0)).toBe(0)
  })
})
