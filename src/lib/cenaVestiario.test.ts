import { describe, expect, it } from 'vitest'
import { ALTURA_VESTIARIO, desenharVestiario, LARGURA_VESTIARIO, linhasDaFormacao } from './cenaVestiario'
import { dicasDaEspera } from './dicasDeEspera'
import { desenharRetratoDirigente, TAMANHO_RETRATO_ARQUETIPO } from './retratoArquetipo'

describe('cena do vestiario', () => {
  it('pinta a tela inteira, sem buraco transparente', () => {
    const px = desenharVestiario({ cores: ['#b8302a', '#f0e8d8', '#1f1f2e'], linhas: [4, 4, 2], placar: [0, 1] })
    expect(px.length).toBe(LARGURA_VESTIARIO * ALTURA_VESTIARIO * 4)
    for (let i = 3; i < px.length; i += 4) expect(px[i]).toBe(255)
  })

  it('os armarios mudam com as cores do clube e o quadro com o placar', () => {
    const a = desenharVestiario({ cores: ['#b8302a', '#f0e8d8', '#1f1f2e'], linhas: [4, 4, 2], placar: [0, 1] })
    const b = desenharVestiario({ cores: ['#2050c0', '#f0e8d8', '#1f1f2e'], linhas: [4, 4, 2], placar: [0, 1] })
    const c = desenharVestiario({ cores: ['#b8302a', '#f0e8d8', '#1f1f2e'], linhas: [4, 4, 2], placar: [2, 0] })
    expect(a).not.toEqual(b)
    expect(a).not.toEqual(c)
  })

  it('le a formacao do nome', () => {
    expect(linhasDaFormacao('4-2-3-1')).toEqual([4, 2, 3, 1])
    expect(linhasDaFormacao('qualquer')).toEqual([4, 4, 2])
  })
})

describe('dirigente e dicas', () => {
  it('o rosto do dirigente muda com o humor e com o clube', () => {
    const n = desenharRetratoDirigente(7, '#202060', '#c02828', 'neutro')
    expect(n.length).toBe(TAMANHO_RETRATO_ARQUETIPO ** 2 * 4)
    expect(n).not.toEqual(desenharRetratoDirigente(7, '#202060', '#c02828', 'bravo'))
    expect(n).not.toEqual(desenharRetratoDirigente(7, '#202060', '#c02828', 'sorriso'))
    expect(n).not.toEqual(desenharRetratoDirigente(8, '#202060', '#c02828', 'neutro'))
  })

  it('cada sala tem as suas dicas e as comuns, sem repetir', () => {
    for (const lugar of ['mercado', 'rodada'] as const) {
      const d = dicasDaEspera(lugar)
      expect(d.length).toBeGreaterThan(10)
      expect(new Set(d).size).toBe(d.length)
    }
  })
})
