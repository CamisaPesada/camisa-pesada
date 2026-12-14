import { describe, expect, it } from 'vitest'
import type { Uniforme } from '../tipos/dominio'
import { ALTURA_LOGO, LARGURA_LOGO, desenharIconeCamisa, desenharLogo } from './logo'
import { NOME_CORES, PALETA_RETRO, SOMBRA_LUZ, ajustarCor, hexParaRgb } from './paleta'
import { LISTA_GOLAS, LISTA_MANGAS, LISTA_PADROES, TAMANHO_CAMISA, camisaParaRgba } from './uniforme'

describe('Paleta retro (nunca reordenar: Regra R1.7)', () => {
  it('24 cores, cada uma com nome e par sombra/luz valido', () => {
    expect(PALETA_RETRO).toHaveLength(24)
    expect(NOME_CORES).toHaveLength(24)
    expect(SOMBRA_LUZ).toHaveLength(24)
    for (const [s, l] of SOMBRA_LUZ) {
      expect(s).toBeGreaterThanOrEqual(0)
      expect(s).toBeLessThan(24)
      expect(l).toBeGreaterThanOrEqual(0)
      expect(l).toBeLessThan(24)
    }
  })

  it('primeiras cores fixas (indices gravados nos escudos salvos)', () => {
    expect(PALETA_RETRO[0]).toBe('#101018')
    expect(PALETA_RETRO[1]).toBe('#f4f4f4')
    expect(PALETA_RETRO[4]).toBe('#b01818')
  })

  it('hexParaRgb e ajustarCor', () => {
    expect(hexParaRgb('#ff8000')).toEqual([255, 128, 0])
    expect(hexParaRgb('#fff')).toEqual([255, 255, 255])
    expect(ajustarCor('#808080', -1)).toBe('#000000')
    expect(ajustarCor('#808080', 1)).toBe('#ffffff')
  })
})

describe('Camisa 32x32', () => {
  it('todas as combinacoes desenham sem erro e com pixels visiveis', () => {
    for (const padrao of LISTA_PADROES) {
      for (const gola of LISTA_GOLAS) {
        for (const manga of LISTA_MANGAS) {
          const u: Uniforme = { padrao, gola, manga, cores: ['#b01818', '#f4f4f4', '#101848'], patrocinio: 'Padaria Pão Quente' }
          const rgba = camisaParaRgba(u)
          expect(rgba).toHaveLength(TAMANHO_CAMISA * TAMANHO_CAMISA * 4)
          let opacos = 0
          for (let i = 3; i < rgba.length; i += 4) if (rgba[i] === 255) opacos++
          expect(opacos).toBeGreaterThan(300)
        }
      }
    }
  })
})

describe('Logo Camisa Pesada', () => {
  it('tamanho nativo e fundo transparente nos cantos', () => {
    const rgba = desenharLogo()
    expect(rgba).toHaveLength(LARGURA_LOGO * ALTURA_LOGO * 4)
    expect(rgba[3]).toBe(0)
    expect(rgba[(LARGURA_LOGO * ALTURA_LOGO - 1) * 4 + 3]).toBe(0)
  })

  it('e deterministico', () => {
    expect(desenharLogo()).toEqual(desenharLogo())
  })

  it('icone recortado tem a camisa inteira', () => {
    const { grade, largura, altura } = desenharIconeCamisa()
    expect(grade).toHaveLength(largura * altura)
    expect(largura).toBeGreaterThan(50)
    expect(altura).toBeGreaterThan(50)
  })
})
