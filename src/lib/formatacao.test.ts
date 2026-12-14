import { describe, expect, it } from 'vitest'
import { formatarDinheiro, formatarDinheiroCompleto, semAcentos } from './formatacao'

describe('formatarDinheiro (bug catalogado em 2026-12-14)', () => {
  it('nunca corta zeros da parte inteira', () => {
    expect(formatarDinheiro(100_000_000)).toBe('$ 100M')
    expect(formatarDinheiro(10_000_000)).toBe('$ 10M')
    expect(formatarDinheiro(200_000_000)).toBe('$ 200M')
  })

  it('mostra decimais no padrao brasileiro', () => {
    expect(formatarDinheiro(1_500_000)).toBe('$ 1,5M')
    expect(formatarDinheiro(12_500_000)).toBe('$ 12,5M')
    expect(formatarDinheiro(1_550_000)).toBe('$ 1,55M')
  })

  it('valores menores que 1 milhao em mil', () => {
    expect(formatarDinheiro(900_000)).toBe('$ 900mil')
    expect(formatarDinheiro(500)).toBe('$ 500')
  })

  it('valores negativos', () => {
    expect(formatarDinheiro(-2_000_000)).toBe('-$ 2M')
    expect(formatarDinheiroCompleto(-1500)).toBe('-$ 1.500')
  })
})

describe('semAcentos', () => {
  it('remove acentos e cedilha', () => {
    expect(semAcentos('São Paulo Ação Pé')).toBe('Sao Paulo Acao Pe')
  })
})
