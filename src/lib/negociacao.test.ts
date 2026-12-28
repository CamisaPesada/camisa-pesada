import { describe, expect, it } from 'vitest'
import {
  descontoEncalhado,
  descontoLesao,
  exigenciaDaEstrela,
  fatorDoPedido,
  minimoAceito,
  pedidoDaIA,
  pedidoDeRenovacao,
  precoDoLivre,
  responderOferta,
  resultadoDaPechincha,
  salarioDaRenovacao,
  situacaoNaIA,
  vendaParaIA,
} from './negociacao'
import type { Posicao } from '../tipos/dominio'

const j = (id: string, posicao: Posicao, overall: number, idade = 26) => ({ id, posicao, overall, idade })

describe('negociacao no Mercado Aberto', () => {
  it('a carencia do elenco da IA decide a faixa do pedido', () => {
    // 3 zagueiros (minimo 3): vender qualquer um deixa no minimo ou abaixo
    const poucos = [j('a', 'ZAG', 70), j('b', 'ZAG', 65), j('c', 'ZAG', 60)]
    expect(situacaoNaIA(poucos[2], poucos)).toBe('carenciaForte')
    // 6 zagueiros (ideal 5): o melhor e carencia, o reserva sobra, o veterano tambem
    const muitos = [j('a', 'ZAG', 75), j('b', 'ZAG', 70), j('c', 'ZAG', 68), j('d', 'ZAG', 66, 33), j('e', 'ZAG', 64), j('f', 'ZAG', 60)]
    expect(situacaoNaIA(muitos[0], muitos)).toBe('carencia')
    expect(situacaoNaIA(muitos[5], muitos)).toBe('sobra')
    expect(situacaoNaIA(muitos[3], muitos)).toBe('sobra')
    // 5 zagueiros (ideal 5): o 2o titular e peca normal
    const cinco = muitos.slice(0, 5).map((x) => ({ ...x, idade: 26 }))
    expect(situacaoNaIA(cinco[1], cinco)).toBe('normal')
  })

  it('o momento decide onde na faixa: de 80% (sobra, momento ruim) a 250% (ultimo da posicao, boa fase)', () => {
    expect(fatorDoPedido('sobra', 90)).toBe(80)
    expect(fatorDoPedido('sobra', 112)).toBe(98)
    expect(fatorDoPedido('normal', 101)).toBe(135)
    expect(fatorDoPedido('carenciaForte', 112)).toBe(250)
    expect(fatorDoPedido('carencia', 90)).toBe(150)
  })

  it('pedido com lesao, pechincha e Negociador', () => {
    const base = { precoBase: 10_000_000, situacao: 'normal' as const, momento: 101, lesaoRodadas: 0, pechincha: null, arquetipo: null }
    expect(pedidoDaIA(base)).toBe(13_500_000)
    expect(pedidoDaIA({ ...base, lesaoRodadas: 2 })).toBe(10_800_000) // -20%
    // A pechincha de mestre (-12%) para no piso escondido: o minimo do pedido sem ela (13,5M - 7%; auditoria E1)
    expect(pedidoDaIA({ ...base, pechincha: 88 })).toBe(12_550_000)
    expect(pedidoDaIA({ ...base, pechincha: 95 })).toBe(12_850_000)
    expect(pedidoDaIA({ ...base, arquetipo: 'negociador' })).toBe(12_850_000)
    expect(pedidoDaIA({ ...base, precoBase: 50_000, situacao: 'sobra', momento: 90 })).toBe(50_000)
  })

  it('descontos de lesionado e encalhado, venda para a IA', () => {
    expect([0, 1, 3, 6, 20].map(descontoLesao)).toEqual([0, 15, 25, 40, 40])
    expect([0, 2, 3, 5, 20].map(descontoEncalhado)).toEqual([0, 0, 4, 12, 30])
    expect(precoDoLivre({ precoBase: 5_000_000, lesaoRodadas: 0, rodadasLivre: 0, arquetipo: null })).toBe(5_000_000)
    expect(precoDoLivre({ precoBase: 5_000_000, lesaoRodadas: 1, rodadasLivre: 5, arquetipo: null })).toBe(3_750_000)
    expect(vendaParaIA(10_000_000, 0)).toBe(8_000_000)
    expect(vendaParaIA(10_000_000, 2)).toBe(6_400_000)
  })

  it('proposta: aceita no minimo, contraproposta perto do pedido, recusa longe, fecha depois de 3', () => {
    const pedido = 10_000_000
    const minimo = minimoAceito(pedido, 100) // margem 4 + 100 % 7 = 6%
    expect(minimo).toBe(9_400_000)
    const caixa = 50_000_000
    expect(responderOferta({ pedido, minimo, oferta: 9_400_000, caixa, tentativas: 0 })).toEqual({ resultado: 'aceita', valor: 9_400_000 })
    const contra = responderOferta({ pedido, minimo, oferta: 8_500_000, caixa, tentativas: 1 })
    expect(contra).toEqual({ resultado: 'contraproposta', valor: 9_400_000 })
    // Oferecer a contraproposta fecha
    expect(responderOferta({ pedido, minimo, oferta: 9_400_000, caixa, tentativas: 2 }).resultado).toBe('aceita')
    expect(responderOferta({ pedido, minimo, oferta: 7_000_000, caixa, tentativas: 0 }).resultado).toBe('recusa')
    // Sem caixa para o minimo, nao ha contraproposta
    expect(responderOferta({ pedido, minimo, oferta: 8_500_000, caixa: 9_000_000, tentativas: 0 }).resultado).toBe('recusa')
    expect(responderOferta({ pedido, minimo, oferta: 20_000_000, caixa, tentativas: 3 }).resultado).toBe('fechada')
    // Contraproposta entre a oferta e o pedido quando o minimo fica abaixo da media
    expect(responderOferta({ pedido, minimo: 8_600_000, oferta: 8_000_000, caixa, tentativas: 0 })).toEqual({ resultado: 'contraproposta', valor: 9_000_000 })
  })

  it('o minimo escondido fica de 4% a 10% abaixo do pedido', () => {
    for (let m = 90; m <= 112; m++) {
      const min = minimoAceito(10_000_000, m)
      expect(min).toBeGreaterThanOrEqual(9_000_000)
      expect(min).toBeLessThanOrEqual(9_600_000)
    }
  })

  it('d100 da pechincha', () => {
    expect([1, 15, 16, 60, 61, 90, 91, 100].map((d) => resultadoDaPechincha(d).fator)).toEqual([110, 110, 100, 100, 95, 95, 88, 88])
  })

  it('o craque da Serie A olha a divisao de quem compra', () => {
    expect(exigenciaDaEstrela(5, 'A', 'C')).toBe('recusa')
    expect(exigenciaDaEstrela(5, 'A', 'B')).toBe('recusa')
    expect(exigenciaDaEstrela(5, 'A', 'A')).toBe('salarioDobrado')
    expect(exigenciaDaEstrela(4, 'A', 'B')).toBe('salarioDobrado')
    expect(exigenciaDaEstrela(4, 'A', 'A')).toBe('normal')
    expect(exigenciaDaEstrela(3, 'A', 'C')).toBe('salarioDobrado')
    expect(exigenciaDaEstrela(5, 'B', 'C')).toBe('normal')
    expect(exigenciaDaEstrela(5, null, 'C')).toBe('normal')
  })

  it('renovacao pede de -12% a +15%', () => {
    expect(pedidoDeRenovacao(90)).toBe(-12)
    expect(pedidoDeRenovacao(112)).toBe(15)
    expect(salarioDaRenovacao(100_000, 112)).toBe(115_000)
    expect(salarioDaRenovacao(100_000, 90)).toBe(88_000)
    expect(salarioDaRenovacao(10_000, 90)).toBe(10_000)
  })
})
