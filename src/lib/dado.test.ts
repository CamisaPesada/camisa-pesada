import { describe, expect, it } from 'vitest'
import { FIM_MS, numeroDePassagem, PARADA_MS, quadroDoDado, TOQUES_MS } from './dado'

describe('rolagem do d100 (so desenho)', () => {
  it('sai do alto, toca a mesa 3 vezes amassando e para reto no resultado', () => {
    expect(quadroDoDado(0).altura).toBeGreaterThan(0.5)
    for (const t of TOQUES_MS) {
      const q = quadroDoDado(t + 10)
      expect(q.altura).toBeLessThan(0.05)
      expect(q.escalaY).toBeLessThan(1)
      expect(q.escalaX).toBeGreaterThan(1)
    }
    // Cada quique e mais baixo que o anterior
    const pico = (a: number, b: number) => Math.max(...Array.from({ length: b - a }, (_, i) => quadroDoDado(a + i).altura))
    expect(pico(TOQUES_MS[0] + 1, TOQUES_MS[1])).toBeGreaterThan(pico(TOQUES_MS[1] + 1, TOQUES_MS[2]))
    const parado = quadroDoDado(PARADA_MS)
    expect(parado).toMatchObject({ altura: 0, lado: 0, giro: 0, escalaX: 1, escalaY: 1, face: 0, passagem: -1, fase: 'resultado' })
    expect(quadroDoDado(FIM_MS).fase).toBe('fim')
  })

  it('gira em degraus de 15 graus e os numeros desaceleram', () => {
    for (let t = 0; t < PARADA_MS; t += 33) expect(Math.abs(quadroDoDado(t).giro) % 15).toBe(0)
    const trocasNoComeco = new Set(Array.from({ length: 10 }, (_, i) => quadroDoDado(i * 20).passagem)).size
    const trocasNoFim = new Set(Array.from({ length: 10 }, (_, i) => quadroDoDado(700 + i * 20).passagem)).size
    expect(trocasNoComeco).toBeGreaterThan(trocasNoFim)
  })

  it('o numero final e sempre o da rolagem e os de passagem ficam entre 1 e 100', () => {
    for (const valor of [1, 35, 100]) {
      expect(numeroDePassagem(valor, -1)).toBe(valor)
      for (let i = 0; i < 12; i++) {
        const n = numeroDePassagem(valor, i)
        expect(n).toBeGreaterThanOrEqual(1)
        expect(n).toBeLessThanOrEqual(100)
        expect(n).not.toBe(numeroDePassagem(valor, i + 1))
      }
    }
  })
})
