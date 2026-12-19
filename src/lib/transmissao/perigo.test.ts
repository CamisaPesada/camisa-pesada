import { describe, expect, it } from 'vitest'
import { perigoDoQuadro } from './perigo'
import type { QuadroTransmissao } from './coreografia'

const quadro = (x: number, z: number, comemora = false): QuadroTransmissao => ({
  jogadores: [{ id: 'a', time: 0, x, z, dir: 1, anim: comemora ? 'comemora' : 'corre', passada: 0, goleiro: false, energia: 100, amarelos: 0, lesionado: false, emAlta: false }],
  bola: { x, z, y: 0.11 },
  arbitro: { x: 50, z: 30, dir: 1, passada: 0 },
  portador: null,
  balao: null,
  cartao: null,
  grito: null,
  placa: null,
  foco: { x, z },
})

describe('perigo do lance (som da torcida)', () => {
  it('meio-campo e quieto, a pequena area e o maximo, a lateral perto do gol e menos que o meio da area', () => {
    expect(perigoDoQuadro(quadro(52.5, 34))).toBe(0)
    expect(perigoDoQuadro(quadro(100, 34))).toBeGreaterThan(0.9)
    expect(perigoDoQuadro(quadro(3, 34))).toBeGreaterThan(0.9)
    expect(perigoDoQuadro(quadro(95, 2))).toBeLessThan(perigoDoQuadro(quadro(95, 34)))
    expect(perigoDoQuadro(quadro(52.5, 34, true))).toBe(1)
  })
})
