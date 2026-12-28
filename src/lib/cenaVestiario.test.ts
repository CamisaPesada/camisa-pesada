import { describe, expect, it } from 'vitest'
import type { Uniforme } from '../tipos/dominio'
import { ALTURA_VESTIARIO, desenharVestiario, LARGURA_VESTIARIO, linhasDaFormacao } from './cenaVestiario'
import { dicasDaEspera } from './dicasDeEspera'
import { desenharRetratoDirigente, TAMANHO_RETRATO_ARQUETIPO } from './retratoArquetipo'

const VERMELHO: Uniforme = { padrao: 'liso', cores: ['#b8302a', '#f0e8d8', '#1f1f2e'], gola: 'redonda', manga: 'curta', patrocinio: '' }

/** Quantos pixels mudam entre duas cenas. */
function diferencas(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  let n = 0
  for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++
  return n
}

describe('cena do vestiario', () => {
  const base = desenharVestiario({ uniforme: VERMELHO, linhas: [4, 4, 2], placar: [0, 1] })

  it('pinta a tela inteira, sem buraco transparente', () => {
    expect(base.length).toBe(LARGURA_VESTIARIO * ALTURA_VESTIARIO * 4)
    for (let i = 3; i < base.length; i += 4) expect(base[i]).toBe(255)
  })

  it('a sala muda com as cores do uniforme, as camisas com o padrao e o quadro com o placar e a formacao', () => {
    const azul = desenharVestiario({ uniforme: { ...VERMELHO, cores: ['#2050c0', '#f0e8d8', '#1f1f2e'] }, linhas: [4, 4, 2], placar: [0, 1] })
    const listrado = desenharVestiario({ uniforme: { ...VERMELHO, padrao: 'listras_verticais' }, linhas: [4, 4, 2], placar: [0, 1] })
    const ganhando = desenharVestiario({ uniforme: VERMELHO, linhas: [4, 4, 2], placar: [2, 0] })
    const outraFormacao = desenharVestiario({ uniforme: VERMELHO, linhas: [3, 5, 2], placar: [0, 1] })
    // parede, faixas, escudo e camisas: boa parte da tela
    expect(diferencas(base, azul)).toBeGreaterThan(2000)
    // so as camisas penduradas trocam
    expect(diferencas(base, listrado)).toBeGreaterThan(30)
    expect(diferencas(base, listrado)).toBeLessThan(diferencas(base, azul))
    expect(diferencas(base, ganhando)).toBeGreaterThan(0)
    expect(diferencas(base, outraFormacao)).toBeGreaterThan(0)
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
