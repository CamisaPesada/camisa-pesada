import { describe, expect, it } from 'vitest'
import { PROPOSTAS_IA, pesoDaProposta, propostaDaRodada, responderContraproposta, tetoDaContraproposta, type CandidatoProposta, type CompradorProposta } from './propostasIA'
import type { Posicao } from '../tipos/dominio'

const POS: Posicao[] = ['GOL', 'GOL', 'GOL', 'ZAG', 'ZAG', 'ZAG', 'ZAG', 'LAT', 'LAT', 'LAT', 'VOL', 'VOL', 'VOL', 'MEI', 'MEI', 'MEI', 'ATA', 'ATA', 'ATA', 'ATA']
const elenco = (craque = false): CandidatoProposta[] =>
  POS.map((posicao, i) => ({ id: `j${String(i).padStart(2, '0')}`, posicao, overall: 60 + (i % 7), reputacao: craque && i === 19 ? 4 : 1, jogosTemporada: i % 10, precoBase: 2_000_000 + i * 100_000, lesionado: i === 5 }))
const compradores: CompradorProposta[] = [
  { id: 'iaA', divisao: 'A', caixa: 50_000_000, posicoes: ['ATA'] },
  { id: 'iaC', divisao: 'C', caixa: 50_000_000, posicoes: [] },
]

describe('propostas da IA', () => {
  it('chegam em cerca de 1 a cada 3 rodadas, entre 90% e 110% do Preco Base, nunca pelo lesionado', () => {
    let propostas = 0
    const rodadas = 900
    for (let r = 1; r <= rodadas; r++) {
      const p = propostaDaRodada(11, 1, r, { id: 'meu', divisao: 'C', elenco: elenco() }, compradores)
      if (!p) continue
      propostas++
      const j = elenco().find((x) => x.id === p.jogadorId)
      expect(j).toBeDefined()
      expect(j?.lesionado).toBe(false)
      if (!j) continue
      expect(p.valor).toBeGreaterThanOrEqual(Math.floor((j.precoBase * PROPOSTAS_IA.minimoPct) / 100 / 50_000) * 50_000)
      expect(p.valor).toBeLessThanOrEqual(Math.ceil((j.precoBase * PROPOSTAS_IA.maximoPct) / 100 / 50_000) * 50_000)
      // O clube de divisao mais alta compra primeiro
      expect(p.compradorId).toBe('iaA')
    }
    expect(propostas / rodadas).toBeGreaterThan(0.27)
    expect(propostas / rodadas).toBeLessThan(0.4)
  })

  it('o craque em clube pequeno pesa em dobro e e o alvo mais comum', () => {
    const craque = elenco(true)[19]
    expect(pesoDaProposta(craque, 'C')).toBeGreaterThan(pesoDaProposta({ ...craque, reputacao: 1 }, 'C') * 1.5)
    let noCraque = 0
    let total = 0
    for (let r = 1; r <= 900; r++) {
      const p = propostaDaRodada(5, 1, r, { id: 'meu', divisao: 'C', elenco: elenco(true) }, compradores)
      if (!p) continue
      total++
      if (p.jogadorId === craque.id) noCraque++
    }
    expect(noCraque / total).toBeGreaterThan(1 / 19)
  })

  it('elenco no minimo nao recebe proposta (ninguem pode sair) e sem caixa ninguem compra', () => {
    const curto = elenco().slice(0, 18).map((j) => ({ ...j, lesionado: false }))
    const minimo: CandidatoProposta[] = (['GOL', 'GOL', 'ZAG', 'ZAG', 'ZAG', 'LAT', 'LAT', 'VOL', 'VOL', 'MEI', 'MEI', 'ATA', 'ATA', 'MEI', 'ATA', 'ZAG', 'VOL', 'LAT'] as Posicao[]).map((posicao, i) => ({ ...curto[i], posicao }))
    for (let r = 1; r <= 60; r++) {
      expect(propostaDaRodada(3, 1, r, { id: 'meu', divisao: 'C', elenco: minimo }, compradores)).toBeNull()
      expect(propostaDaRodada(3, 1, r, { id: 'meu', divisao: 'C', elenco: elenco() }, compradores.map((c) => ({ ...c, caixa: 0 })))).toBeNull()
    }
  })

  it('no elenco minimo so o veterano de 33+ recebe proposta (o tecnico repoe com um garoto da base)', () => {
    const minimo: CandidatoProposta[] = (['GOL', 'GOL', 'ZAG', 'ZAG', 'ZAG', 'LAT', 'LAT', 'VOL', 'VOL', 'MEI', 'MEI', 'ATA', 'ATA', 'MEI', 'ATA', 'ZAG', 'VOL', 'LAT'] as Posicao[]).map((posicao, i) => ({ ...elenco()[i], lesionado: false, posicao, idade: i === 4 ? 34 : 25 }))
    const alvos = new Set<string>()
    for (let r = 1; r <= 90; r++) {
      const p = propostaDaRodada(3, 1, r, { id: 'meu', divisao: 'C', elenco: minimo }, compradores)
      if (p) alvos.add(p.jogadorId)
    }
    expect([...alvos]).toEqual([minimo[4].id])
  })

  it('contraproposta: aceita ate o teto escondido (105% a 125%) e com caixa', () => {
    for (let i = 0; i < 200; i++) {
      const teto = tetoDaContraproposta(9, `p${i}`, 10_000_000, 100_000_000)
      expect(teto).toBeGreaterThanOrEqual(10_500_000)
      expect(teto).toBeLessThanOrEqual(12_500_000)
      // Nunca acima de 110% do Preco Base (auditoria E1)
      expect(tetoDaContraproposta(9, `p${i}`, 10_000_000, 10_000_000)).toBeLessThanOrEqual(11_000_000)
    }
    expect(responderContraproposta(11_000_000, 11_500_000, 20_000_000)).toBe('aceita')
    expect(responderContraproposta(12_000_000, 11_500_000, 20_000_000)).toBe('desiste')
    expect(responderContraproposta(11_000_000, 11_500_000, 10_000_000)).toBe('desiste')
  })
})
