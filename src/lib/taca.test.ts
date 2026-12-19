import { describe, expect, it } from 'vitest'
import { ALTURA_TACA, DESENHO_TACA, LARGURA_TACA, tacaParaRgba } from './taca'

describe('taca em pixel art', () => {
  it('desenho com todas as linhas do mesmo tamanho e so letras conhecidas', () => {
    expect(DESENHO_TACA).toHaveLength(ALTURA_TACA)
    for (const linha of DESENHO_TACA) {
      expect(linha).toHaveLength(LARGURA_TACA)
      expect(linha).toMatch(/^[.oabcpq]+$/)
    }
  })

  it('campeao e ouro, vice e prata, e o fundo fica transparente', () => {
    const ouro = tacaParaRgba('campeao')
    const prata = tacaParaRgba('vice')
    const meio = (5 * LARGURA_TACA + 7) * 4
    expect([ouro[meio], ouro[meio + 1], ouro[meio + 2]]).toEqual([242, 194, 58])
    expect([prata[meio], prata[meio + 1], prata[meio + 2]]).toEqual([200, 207, 216])
    expect(ouro[3]).toBe(0)
  })
})
