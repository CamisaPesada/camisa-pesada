import { describe, expect, it } from 'vitest'
import { MSG_LEILAO_DIVIDA } from '../lib/financas'
import type { Clube, Jogador, Liga } from '../tipos/dominio'
import { abrirLeilaoDividaLocal, darLanceDividaLocal, emLeilaoDivida, fecharLeiloesDividaLocal, type BaseLeilaoDividaLocal } from './leilaoDividaLocal'

const M = 1_000_000

function base(status: Liga['status'] = 'temporada'): BaseLeilaoDividaLocal {
  const liga = { id: 'L', status, temporadaAtual: 1, rodadaAtual: 5 } as unknown as Liga
  const clube = (id: string, dono: string | null, caixa: number) => ({ id, ligaId: 'L', donoId: dono, caixa, arquetipo: null }) as unknown as Clube
  return {
    ligas: [liga],
    clubes: [clube('eva', 'u1', -2 * M), clube('edu', 'u2', 30 * M), clube('ivo', 'u3', 30 * M)],
    jogadores: [{ id: 'craque', ligaId: 'L', clubeId: null, nome: 'Craque', precoBase: 20 * M }] as unknown as Jogador[],
  }
}

describe('Leilao da Divida no modo local (igual ao banco)', () => {
  it('abre com 75%, aceita lances pela regra e o maior leva na rodada seguinte', () => {
    const b = base()
    const liga = b.ligas[0]
    abrirLeilaoDividaLocal(b, liga, 5, b.jogadores[0], 'eva')
    const l = b.leiloesDivida![0]
    expect(l.precoMinimo).toBe(15 * M)
    expect(emLeilaoDivida(b, 'craque')).toBe(true)
    expect(() => darLanceDividaLocal(b, l.id, 'eva', 15 * M, 'u1')).toThrow(MSG_LEILAO_DIVIDA.vendedor)
    expect(() => darLanceDividaLocal(b, l.id, 'edu', 15 * M, 'u3')).toThrow(MSG_LEILAO_DIVIDA.soTecnico)
    expect(() => darLanceDividaLocal(b, l.id, 'edu', 14_950_000, 'u2')).toThrow(MSG_LEILAO_DIVIDA.abaixoDoMinimo)
    darLanceDividaLocal(b, l.id, 'edu', 15 * M, 'u2')
    expect(() => darLanceDividaLocal(b, l.id, 'ivo', 15_250_000, 'u3')).toThrow(MSG_LEILAO_DIVIDA.abaixoDoMinimo)
    darLanceDividaLocal(b, l.id, 'ivo', 15_500_000, 'u3')
    darLanceDividaLocal(b, l.id, 'edu', 16 * M, 'u2')
    // Na mesma rodada nada fecha; na seguinte, o Edu leva e a Eva recebe o que passou dos 75%
    fecharLeiloesDividaLocal(b, liga, 5)
    expect(l.status).toBe('aberto')
    fecharLeiloesDividaLocal(b, liga, 6)
    expect(l.status).toBe('vendido')
    expect(b.jogadores[0].clubeId).toBe('edu')
    expect(b.clubes.find((c) => c.id === 'edu')?.caixa).toBe(14 * M)
    expect(b.clubes.find((c) => c.id === 'eva')?.caixa).toBe(-1 * M)
    expect(() => darLanceDividaLocal(b, l.id, 'ivo', 20 * M, 'u3')).toThrow(MSG_LEILAO_DIVIDA.encerrado)
  })

  it('sem lances fica livre; entre temporadas aceita lance e a virada fecha tudo', () => {
    const b = base('entre_temporadas')
    abrirLeilaoDividaLocal(b, b.ligas[0], 5, b.jogadores[0], 'eva')
    fecharLeiloesDividaLocal(b, b.ligas[0], null)
    expect(b.leiloesDivida![0].status).toBe('sem_lances')
    expect(b.jogadores[0].clubeId).toBeNull()
    abrirLeilaoDividaLocal(b, b.ligas[0], 5, b.jogadores[0], 'eva')
    darLanceDividaLocal(b, b.leiloesDivida![1].id, 'ivo', 15 * M, 'u3')
    fecharLeiloesDividaLocal(b, b.ligas[0], null)
    expect(b.jogadores[0].clubeId).toBe('ivo')
  })
})
