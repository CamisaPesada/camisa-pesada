import { describe, expect, it } from 'vitest'
import type { Uniforme } from '../tipos/dominio'
import { ALTURA_CALCAO, ALTURA_MEIAO, LARGURA_CALCAO, LARGURA_MEIAO, calcaoParaRgba, corDeApoio, meiaoParaRgba } from './kit'
import { LISTA_PADROES, MAX_PATROCINIO, lerUniforme, uniformesParecidos } from './uniforme'

const base: Uniforme = {
  padrao: 'liso',
  cores: ['#b13e53', '#f4f4f4', '#1a1c2c'],
  gola: 'redonda',
  manga: 'curta',
  patrocinio: 'Padaria Pão Quente',
}

describe('lerUniforme', () => {
  it('aceita todos os padroes da lista e devolve uma copia', () => {
    for (const padrao of LISTA_PADROES) {
      const lido = lerUniforme({ ...base, padrao })
      expect(lido).toEqual({ ...base, padrao })
      expect(lido?.cores).not.toBe(base.cores)
    }
  })

  it('guarda calcao e meiao so quando vieram', () => {
    expect(lerUniforme(base)).not.toHaveProperty('calcao')
    expect(lerUniforme({ ...base, calcao: 2, meiao: 0 })).toMatchObject({ calcao: 2, meiao: 0 })
  })

  it('descarta chaves desconhecidas', () => {
    expect(lerUniforme({ ...base, lixo: 'x' })).toEqual(base)
  })

  it('recusa o que o banco tambem recusa', () => {
    const invalidos: unknown[] = [
      null,
      'liso',
      {},
      { ...base, padrao: 'pijama' },
      { ...base, cores: ['#ffffff', '#000000'] },
      { ...base, cores: ['#ffffff', '#000000', 'red'] },
      { ...base, gola: 'role' },
      { ...base, manga: 'regata' },
      { ...base, patrocinio: 'x'.repeat(MAX_PATROCINIO + 1) },
      { ...base, patrocinio: 7 },
      { ...base, calcao: 3 },
      { ...base, meiao: '1' },
    ]
    for (const x of invalidos) expect(lerUniforme(x)).toBeNull()
  })
})

describe('uniformesParecidos', () => {
  it('avisa quando a cor principal e quase a mesma', () => {
    expect(uniformesParecidos(base, { ...base, cores: ['#b84058', '#000000', '#ffffff'] })).toBe(true)
  })

  it('camisa lisa com as cores trocadas e um bom reserva', () => {
    const [p, s, d] = base.cores
    expect(uniformesParecidos(base, { ...base, cores: [s, p, d] })).toBe(false)
  })

  it('listras ou metade com as cores trocadas confundem de longe', () => {
    const [p, s, d] = base.cores
    for (const padrao of ['listras_verticais', 'dividido'] as const) {
      expect(uniformesParecidos({ ...base, padrao }, { ...base, padrao, cores: [s, p, d] })).toBe(true)
    }
  })

  it('cores bem diferentes nunca avisam', () => {
    expect(uniformesParecidos(base, { ...base, padrao: 'listras_verticais', cores: ['#29366f', '#ffcd75', '#1a1c2c'] })).toBe(false)
  })
})

describe('calcao e meiao do kit', () => {
  const pixels = (dados: Uint8ClampedArray) => {
    const cores = new Set<string>()
    for (let i = 0; i < dados.length; i += 4) if (dados[i + 3]) cores.add(`${dados[i]},${dados[i + 1]},${dados[i + 2]}`)
    return cores
  }

  it('tem o tamanho certo e usa a cor escolhida', () => {
    const calcao = calcaoParaRgba({ ...base, calcao: 2 })
    expect(calcao.length).toBe(LARGURA_CALCAO * ALTURA_CALCAO * 4)
    expect(pixels(calcao).has('26,28,44')).toBe(true)
    const meiao = meiaoParaRgba({ ...base, meiao: 1 })
    expect(meiao.length).toBe(LARGURA_MEIAO * ALTURA_MEIAO * 4)
    expect(pixels(meiao).has('244,244,244')).toBe(true)
  })

  it('trocar a cor da peca muda o desenho', () => {
    expect(calcaoParaRgba({ ...base, calcao: 0 })).not.toEqual(calcaoParaRgba({ ...base, calcao: 1 }))
    expect(meiaoParaRgba({ ...base, meiao: 0 })).not.toEqual(meiaoParaRgba({ ...base, meiao: 2 }))
  })

  it('frisos usam uma cor diferente da peca, mesmo com cores repetidas', () => {
    expect(corDeApoio(base, 2)).toBe('#f4f4f4')
    expect(corDeApoio(base, 0)).toBe('#1a1c2c')
    const igual: Uniforme = { ...base, cores: ['#ffffff', '#ffffff', '#ffffff'] }
    expect(corDeApoio(igual, 0).toLowerCase()).not.toBe('#ffffff')
  })
})
