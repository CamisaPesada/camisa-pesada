import { describe, expect, it } from 'vitest'
import { luminancia, razaoContraste } from './contraste'

describe('contraste WCAG', () => {
  it('preto no branco = 21 e cor igual = 1', () => {
    expect(razaoContraste('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(razaoContraste('#ffffff', '#000000')).toBeCloseTo(21, 5)
    expect(razaoContraste('#7a4f00', '#7a4f00')).toBeCloseTo(1, 5)
  })
  it('valor de referencia: cinza #767676 no branco passa raspando em 4,5', () => {
    expect(razaoContraste('#767676', '#ffffff')).toBeGreaterThanOrEqual(4.5)
    expect(razaoContraste('#777777', '#ffffff')).toBeLessThan(4.5)
  })
  it('recusa cor fora do formato #rrggbb', () => {
    expect(() => luminancia('vermelho')).toThrow(/Cor invalida/)
    expect(() => luminancia('#fff')).toThrow(/Cor invalida/)
  })
})
