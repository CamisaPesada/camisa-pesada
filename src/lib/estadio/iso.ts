// Projecao isometrica 2:1 da vista B "Maquete" (mundo -> tela) e caixas com 3 faces visiveis.
import { ajustarCor } from '../paleta'
import type { Ponto, Tela } from './tela'

// Campo no mundo: wx = comprimento (0..CX), wy = largura (0..CY), wz = altura.
export const CX = 100
export const CY = 64
export const OX = 146
export const OY = 62
/** Faixa entre o campo e a arquibancada (pista / beira do campo). */
export const PISTA = 5

export const proj = (wx: number, wy: number, wz = 0): Ponto => [OX + (wx - wy), OY + (wx + wy) / 2 - wz]

/** Ponto da tela (no chao, z = 0) de volta para o mundo. */
export const mundo = (x: number, y: number): [number, number] => {
  const a = x + 0.5 - OX
  const b = 2 * (y + 0.5 - OY)
  return [(a + b) / 2, (b - a) / 2]
}

export interface CoresCaixa {
  topo: string
  esq: string
  dir: string
}

/** Caixa isometrica: desenha so as 3 faces que quem olha enxerga (topo, frente-esquerda, frente-direita). */
export function caixa(t: Tela, wx: number, wy: number, wz: number, dx: number, dy: number, dz: number, c: CoresCaixa) {
  const x1 = wx + dx
  const y1 = wy + dy
  const z1 = wz + dz
  t.poligono([proj(wx, y1, wz), proj(x1, y1, wz), proj(x1, y1, z1), proj(wx, y1, z1)], c.esq)
  t.poligono([proj(x1, wy, wz), proj(x1, y1, wz), proj(x1, y1, z1), proj(x1, wy, z1)], c.dir)
  t.poligono([proj(wx, wy, z1), proj(x1, wy, z1), proj(x1, y1, z1), proj(wx, y1, z1)], c.topo)
}

export const coresDe = (base: string): CoresCaixa => ({ topo: ajustarCor(base, 0.18), esq: base, dir: ajustarCor(base, -0.28) })

