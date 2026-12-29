import { describe, expect, it } from 'vitest'
import { planoDoVermelho, type SituacaoDoCaixa } from './planoDoVermelho'

const NIVEL_1 = { arquibancada: 1, gramado: 1, ct: 1, iluminacao: 1 }
const base: SituacaoDoCaixa = {
  caixa: 5_000_000,
  rodadasNoVermelho: 0,
  divisao: 'C',
  niveis: NIVEL_1,
  obra: null,
  folha: 500_000,
  emprestimo: null,
  economia: 2,
  moral: 70,
}

describe('plano para sair do vermelho', () => {
  it('caixa bem: sem plano', () => {
    expect(planoDoVermelho(base)).toBeNull()
  })

  it('no vermelho (economia 2): quanto falta, quando o banco vende e os caminhos', () => {
    const p = planoDoVermelho({ ...base, caixa: -3_000_000, rodadasNoVermelho: 1 })
    expect(p?.nivel).toBe('vermelho')
    expect(p?.falta).toBe(3_000_000)
    expect(p?.rodadasAteVenda).toBe(2)
    // Vender: a IA paga 80%, entao um jogador de $ 3,75M cobre $ 3M
    expect(p?.caminhos[0]).toEqual({ tipo: 'vender', precoBaseQueCobre: 3_750_000 })
    expect(p?.caminhos).toContainEqual({ tipo: 'socorro', valor: 5_000_000, parcela: 600_000, parcelas: 10 })
    // Na Serie C com estadio 1 o ingresso Caro rende mais que o Normal ($ 76 mil x $ 72 mil)
    expect(p?.caminhos).toContainEqual({ tipo: 'ingresso', ingresso: 'caro', renda: 76_000, rendaHoje: 72_000 })
  })

  it('na fase ruim o ingresso caro deixa de compensar; na economia 1 nao ha socorro', () => {
    const p = planoDoVermelho({ ...base, caixa: -1_000_000, moral: 40, ingresso: 'caro', economia: 1 })
    expect(p?.caminhos.some((c) => c.tipo === 'socorro')).toBe(false)
    expect(p?.caminhos).toContainEqual({ tipo: 'ingresso', ingresso: 'normal', renda: 72_000, rendaHoje: 50_000 })
  })

  it('alerta antes do vermelho: a proxima rodada fora deixaria o caixa negativo', () => {
    // 300 mil + 1,3M de cota - 500 mil de salarios - 1,5M de parcela = -400 mil
    const emprestimo = { plano: 'curto' as const, valor: 7_000_000, total: 7_500_000, parcela: 1_500_000, saldo: 6_000_000, parcelasRestantes: 4 }
    const p = planoDoVermelho({ ...base, caixa: 300_000, emprestimo })
    expect(p?.nivel).toBe('alerta')
    expect(p?.falta).toBe(400_000)
    expect(p?.rodadasAteVenda).toBe(0)
    // Com emprestimo aberto nao ha outro
    expect(p?.caminhos.some((c) => c.tipo === 'emprestimo' || c.tipo === 'socorro')).toBe(false)
  })
})
