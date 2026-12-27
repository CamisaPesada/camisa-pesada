import { describe, expect, it } from 'vitest'
import { QUADROS_FUMACA, TAMANHO_RETRATO, desenharEurico, pixelsDaFumaca } from './retratoTutor'

const PIXELS = TAMANHO_RETRATO * TAMANHO_RETRATO

/** Indices dos pixels totalmente opacos (o desenho em si, sem a fumaca). */
function opacos(dados: Uint8ClampedArray): Set<number> {
  const s = new Set<number>()
  for (let i = 0; i < PIXELS; i++) if (dados[i * 4 + 3] === 255) s.add(i)
  return s
}

describe('Retrato do tutor Eurico Melamba', () => {
  it('tem a resolucao nativa 48x48 (Regra R1.8)', () => {
    expect(desenharEurico(false, 0)).toHaveLength(PIXELS * 4)
  })

  it('e deterministico: o mesmo quadro sai sempre igual', () => {
    expect(desenharEurico(false, 2)).toEqual(desenharEurico(false, 2))
  })

  it('pisca: olhos fechados mudam o desenho', () => {
    expect(desenharEurico(true, 0)).not.toEqual(desenharEurico(false, 0))
  })

  it('a fumaca anda entre os quadros e o ciclo se repete', () => {
    const quadros = Array.from({ length: QUADROS_FUMACA }, (_, q) => desenharEurico(false, q))
    for (let q = 1; q < QUADROS_FUMACA; q++) expect(quadros[q]).not.toEqual(quadros[q - 1])
    expect(desenharEurico(false, QUADROS_FUMACA)).toEqual(quadros[0])
  })

  it('a fumaca nunca cobre o desenho e fica dentro do quadro', () => {
    const corpo = opacos(desenharEurico(false, 0))
    for (let q = 0; q < QUADROS_FUMACA; q++) {
      expect(opacos(desenharEurico(false, q))).toEqual(corpo)
      for (const p of pixelsDaFumaca(q)) {
        expect(p.x).toBeGreaterThanOrEqual(0)
        expect(p.x).toBeLessThan(TAMANHO_RETRATO)
        expect(p.y).toBeGreaterThanOrEqual(0)
        expect(p.alfa).toBeLessThan(255)
      }
    }
  })

  it('a fumaca aparece de verdade (pixels semitransparentes visiveis)', () => {
    const dados = desenharEurico(false, 0)
    let fumaca = 0
    for (let i = 0; i < PIXELS; i++) {
      const a = dados[i * 4 + 3]
      if (a > 0 && a < 255) fumaca++
    }
    expect(fumaca).toBeGreaterThan(10)
  })
})
