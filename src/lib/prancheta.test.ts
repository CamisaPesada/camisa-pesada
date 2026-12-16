import { describe, expect, it } from 'vitest'
import type { Posicao } from '../tipos/dominio'
import {
  FORMACOES,
  LISTA_FORMACOES,
  comparacaoComTitular,
  escalar,
  lerFormacao,
  lerObservados,
  textoComparacao,
  type JogadorPrancheta,
} from './prancheta'

const j = (id: string, posicao: Posicao, overall: number): JogadorPrancheta => ({ id, nome: id, posicao, overall })

describe('formacoes', () => {
  it('todas tem 11 vagas, 1 goleiro e lugares dentro do campinho', () => {
    for (const f of LISTA_FORMACOES) {
      const vagas = FORMACOES[f]
      expect(vagas).toHaveLength(11)
      expect(vagas.filter((v) => v.posicao === 'GOL')).toHaveLength(1)
      for (const v of vagas) {
        expect(v.x).toBeGreaterThanOrEqual(0)
        expect(v.x).toBeLessThanOrEqual(100)
        expect(v.y).toBeGreaterThanOrEqual(0)
        expect(v.y).toBeLessThanOrEqual(100)
      }
      // o nome bate com as linhas (sem o goleiro): 4-4-2 = 10 de linha
      expect(f.split('-').map(Number).reduce((a, b) => a + b, 0)).toBe(10)
    }
  })
})

describe('escalar', () => {
  const elenco = [j('g1', 'GOL', 60), j('g2', 'GOL', 70), j('z1', 'ZAG', 65), j('a1', 'ATA', 72), j('a2', 'ATA', 68), j('a3', 'ATA', 75)]

  it('o melhor OVR de cada posicao e titular e o resto vai para o banco', () => {
    const e = escalar(elenco, '4-4-2')
    expect(e.vagas.find((v) => v.posicao === 'GOL')?.jogador?.id).toBe('g2')
    expect(e.vagas.filter((v) => v.posicao === 'ATA').map((v) => v.jogador?.id)).toEqual(['a3', 'a1'])
    expect(e.banco.map((b) => b.jogador.id)).toEqual(['a2', 'g1'])
    // vagas sem ninguem ficam vazias
    expect(e.vagas.filter((v) => v.jogador === null)).toHaveLength(7)
  })

  it('no 4-3-3 cabem os 3 atacantes', () => {
    const e = escalar(elenco, '4-3-3')
    expect(e.vagas.filter((v) => v.posicao === 'ATA').map((v) => v.jogador?.id)).toEqual(['a3', 'a1', 'a2'])
  })

  it('alvos marcados ocupam so as vagas vazias (pontilhados); os outros alvos vao para o fim do banco', () => {
    const alvos = [j('z9', 'ZAG', 80), j('z8', 'ZAG', 70), j('z7', 'ZAG', 60), j('a9', 'ATA', 90)]
    const e = escalar(elenco, '4-4-2', alvos)
    const zagueiros = e.vagas.filter((v) => v.posicao === 'ZAG')
    // o zagueiro do elenco e titular; o melhor alvo fica na vaga que sobrou
    expect(zagueiros.map((v) => [v.jogador?.id, v.alvo])).toEqual([
      ['z1', false],
      ['z9', true],
    ])
    expect(e.banco.filter((b) => b.alvo).map((b) => b.jogador.id)).toEqual(['a9', 'z8', 'z7'])
    // alvo que ja e do elenco nao aparece duas vezes
    expect(escalar(elenco, '4-4-2', [elenco[0]]).banco.filter((b) => b.alvo)).toEqual([])
  })
})

describe('comparacao com o titular', () => {
  const elenco = [j('g1', 'GOL', 60), j('a1', 'ATA', 70), j('a2', 'ATA', 66)]
  const e = escalar(elenco, '4-4-2', [j('z9', 'ZAG', 80)])

  it('vaga aberta, melhora ou reserva', () => {
    // alvo pontilhado nao conta como titular
    expect(comparacaoComTitular({ posicao: 'ZAG', overall: 50 }, e)).toEqual({ tipo: 'vaga' })
    expect(comparacaoComTitular({ posicao: 'ATA', overall: 71 }, e)).toEqual({ tipo: 'melhora', diferenca: 5 })
    expect(comparacaoComTitular({ posicao: 'GOL', overall: 58 }, e)).toEqual({ tipo: 'reserva', diferenca: -2 })
  })

  it('textos curtos para o card', () => {
    expect(textoComparacao({ tipo: 'melhora', diferenca: 5 })).toBe('+5 OVR sobre o seu titular')
    expect(textoComparacao({ tipo: 'vaga' })).toBe('Vaga aberta no seu time')
    expect(textoComparacao({ tipo: 'reserva', diferenca: 0 })).toBe('Mesmo OVR do seu titular')
    expect(textoComparacao({ tipo: 'reserva', diferenca: -3 })).toBe('Reserva (-3 OVR do titular)')
    expect(textoComparacao({ tipo: 'fora' })).toBeNull()
  })
})

describe('guardado no navegador', () => {
  it('formacao invalida volta para 4-4-2', () => {
    expect(lerFormacao('3-5-2')).toBe('3-5-2')
    expect(lerFormacao('2-8')).toBe('4-4-2')
    expect(lerFormacao(null)).toBe('4-4-2')
  })

  it('lista de observacao aceita so ids e ignora lixo', () => {
    expect(lerObservados('["a","b","a",3,""]')).toEqual(['a', 'b'])
    expect(lerObservados('{"a":1}')).toEqual([])
    expect(lerObservados('nao e json')).toEqual([])
    expect(lerObservados(null)).toEqual([])
  })
})
