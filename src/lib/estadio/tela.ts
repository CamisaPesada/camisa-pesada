// Folha de desenho em pixels para as ilustracoes do estadio (320x180 nativo, Regra R1.8).
// Desenho 100% deterministico: nada aqui usa Math.random (Regra R2.1).
import { hexParaRgb } from '../paleta'

export type Ponto = readonly [number, number]

/** Fonte 3x5 para letreiros pequenos (fachada, placas). So maiusculas sem acento, numeros e alguns sinais. */
export const FONTE_3X5: Record<string, readonly string[]> = {
  A: ['###', '#.#', '###', '#.#', '#.#'],
  B: ['##.', '#.#', '##.', '#.#', '##.'],
  C: ['###', '#..', '#..', '#..', '###'],
  D: ['##.', '#.#', '#.#', '#.#', '##.'],
  E: ['###', '#..', '##.', '#..', '###'],
  F: ['###', '#..', '##.', '#..', '#..'],
  G: ['###', '#..', '#.#', '#.#', '###'],
  H: ['#.#', '#.#', '###', '#.#', '#.#'],
  I: ['###', '.#.', '.#.', '.#.', '###'],
  J: ['..#', '..#', '..#', '#.#', '###'],
  K: ['#.#', '#.#', '##.', '#.#', '#.#'],
  L: ['#..', '#..', '#..', '#..', '###'],
  M: ['#.#', '###', '###', '#.#', '#.#'],
  N: ['##.', '#.#', '#.#', '#.#', '#.#'],
  O: ['###', '#.#', '#.#', '#.#', '###'],
  P: ['###', '#.#', '###', '#..', '#..'],
  Q: ['###', '#.#', '#.#', '###', '..#'],
  R: ['##.', '#.#', '##.', '#.#', '#.#'],
  S: ['###', '#..', '###', '..#', '###'],
  T: ['###', '.#.', '.#.', '.#.', '.#.'],
  U: ['#.#', '#.#', '#.#', '#.#', '###'],
  V: ['#.#', '#.#', '#.#', '#.#', '.#.'],
  W: ['#.#', '#.#', '###', '###', '#.#'],
  X: ['#.#', '#.#', '.#.', '#.#', '#.#'],
  Y: ['#.#', '#.#', '.#.', '.#.', '.#.'],
  Z: ['###', '..#', '.#.', '#..', '###'],
  '0': ['###', '#.#', '#.#', '#.#', '###'],
  '1': ['.#.', '##.', '.#.', '.#.', '###'],
  '2': ['###', '..#', '###', '#..', '###'],
  '3': ['###', '..#', '.##', '..#', '###'],
  '4': ['#.#', '#.#', '###', '..#', '..#'],
  '5': ['###', '#..', '###', '..#', '###'],
  '6': ['###', '#..', '###', '#.#', '###'],
  '7': ['###', '..#', '..#', '.#.', '.#.'],
  '8': ['###', '#.#', '###', '#.#', '###'],
  '9': ['###', '#.#', '###', '..#', '###'],
  '-': ['...', '...', '###', '...', '...'],
  '.': ['...', '...', '...', '...', '.#.'],
  "'": ['.#.', '.#.', '...', '...', '...'],
  ' ': ['...', '...', '...', '...', '...'],
}

/** Tira acentos e deixa so o que a fonte 3x5 sabe desenhar (o resto vira espaco). */
export function textoParaLetreiro(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .split('')
    .map((c) => (FONTE_3X5[c] ? c : ' '))
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Largura em pixels de um texto na fonte 3x5 (3 de letra + 1 de espaco, sem o espaco final). */
export function larguraLetreiro(texto: string): number {
  const t = textoParaLetreiro(texto)
  return t.length === 0 ? 0 : t.length * 4 - 1
}

export class Tela {
  readonly dados: Uint8ClampedArray<ArrayBuffer>
  private readonly cache = new Map<string, readonly [number, number, number]>()
  readonly largura: number
  readonly altura: number

  constructor(largura: number, altura: number) {
    this.largura = largura
    this.altura = altura
    this.dados = new Uint8ClampedArray(new ArrayBuffer(largura * altura * 4))
  }

  private rgb(cor: string): readonly [number, number, number] {
    let c = this.cache.get(cor)
    if (!c) {
      c = hexParaRgb(cor)
      this.cache.set(cor, c)
    }
    return c
  }

  px(x: number, y: number, cor: string) {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    if (xi < 0 || yi < 0 || xi >= this.largura || yi >= this.altura) return
    const [r, g, b] = this.rgb(cor)
    const i = (yi * this.largura + xi) * 4
    this.dados[i] = r
    this.dados[i + 1] = g
    this.dados[i + 2] = b
    this.dados[i + 3] = 255
  }

  /** Mistura a cor por cima do que ja esta desenhado (0 = nada, 1 = cobre). Usado no clima. */
  tingir(x: number, y: number, cor: string, forca: number) {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    if (xi < 0 || yi < 0 || xi >= this.largura || yi >= this.altura) return
    const [r, g, b] = this.rgb(cor)
    const i = (yi * this.largura + xi) * 4
    this.dados[i] = Math.round(this.dados[i] + (r - this.dados[i]) * forca)
    this.dados[i + 1] = Math.round(this.dados[i + 1] + (g - this.dados[i + 1]) * forca)
    this.dados[i + 2] = Math.round(this.dados[i + 2] + (b - this.dados[i + 2]) * forca)
    this.dados[i + 3] = 255
  }

  ret(x: number, y: number, w: number, h: number, cor: string) {
    const x0 = Math.round(x)
    const y0 = Math.round(y)
    const x1 = x0 + Math.round(w)
    const y1 = y0 + Math.round(h)
    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) this.px(xx, yy, cor)
  }

  /** Retangulo pontilhado (dithering) entre duas cores. */
  pontilhado(x: number, y: number, w: number, h: number, a: string, b: string) {
    const x0 = Math.round(x)
    const y0 = Math.round(y)
    for (let yy = y0; yy < y0 + Math.round(h); yy++) {
      for (let xx = x0; xx < x0 + Math.round(w); xx++) this.px(xx, yy, (xx + yy) % 2 === 0 ? a : b)
    }
  }

  /** Linha de 1 pixel (Bresenham). */
  linha(x0: number, y0: number, x1: number, y1: number, cor: string) {
    let x = Math.round(x0)
    let y = Math.round(y0)
    const xf = Math.round(x1)
    const yf = Math.round(y1)
    const dx = Math.abs(xf - x)
    const dy = -Math.abs(yf - y)
    const sx = x < xf ? 1 : -1
    const sy = y < yf ? 1 : -1
    let erro = dx + dy
    for (;;) {
      this.px(x, y, cor)
      if (x === xf && y === yf) return
      const e2 = 2 * erro
      if (e2 >= dy) {
        erro += dy
        x += sx
      }
      if (e2 <= dx) {
        erro += dx
        y += sy
      }
    }
  }

  /**
   * Poligono convexo ou concavo preenchido por varredura (regra par-impar no centro de cada pixel).
   * `cor` pode ser uma funcao para texturas (listras do gramado, pontilhado).
   */
  poligono(pontos: readonly Ponto[], cor: string | ((x: number, y: number) => string | null)) {
    if (pontos.length < 3) return
    let yMin = Infinity
    let yMax = -Infinity
    for (const [, y] of pontos) {
      yMin = Math.min(yMin, y)
      yMax = Math.max(yMax, y)
    }
    const yIni = Math.max(0, Math.ceil(yMin - 0.5))
    const yFim = Math.min(this.altura - 1, Math.floor(yMax - 0.5))
    for (let y = yIni; y <= yFim; y++) {
      const cy = y + 0.5
      const cortes: number[] = []
      for (let i = 0; i < pontos.length; i++) {
        const [xa, ya] = pontos[i]
        const [xb, yb] = pontos[(i + 1) % pontos.length]
        if ((ya <= cy && yb > cy) || (yb <= cy && ya > cy)) cortes.push(xa + ((cy - ya) / (yb - ya)) * (xb - xa))
      }
      cortes.sort((a, b) => a - b)
      for (let k = 0; k + 1 < cortes.length; k += 2) {
        const xIni = Math.max(0, Math.ceil(cortes[k] - 0.5))
        const xFim = Math.min(this.largura - 1, Math.floor(cortes[k + 1] - 0.5))
        for (let x = xIni; x <= xFim; x++) {
          const c = typeof cor === 'string' ? cor : cor(x, y)
          if (c) this.px(x, y, c)
        }
      }
    }
  }

  /** Contorno de um poligono (linhas entre os vertices). */
  contorno(pontos: readonly Ponto[], cor: string) {
    for (let i = 0; i < pontos.length; i++) {
      const [xa, ya] = pontos[i]
      const [xb, yb] = pontos[(i + 1) % pontos.length]
      this.linha(xa, ya, xb, yb, cor)
    }
  }

  elipse(cx: number, cy: number, rx: number, ry: number, cor: string) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x + 0.5 - cx) / rx
        const ny = (y + 0.5 - cy) / ry
        if (nx * nx + ny * ny <= 1) this.px(x, y, cor)
      }
    }
  }

  /** Texto na fonte 3x5 (ampliada por `escala` inteira) a partir do canto superior esquerdo. Devolve a largura. */
  letreiro(texto: string, x: number, y: number, cor: string, escala = 1): number {
    const t = textoParaLetreiro(texto)
    const k = Math.max(1, Math.round(escala))
    let cx = Math.round(x)
    for (const c of t) {
      const glifo = FONTE_3X5[c]
      glifo.forEach((linha, dy) => {
        for (let dx = 0; dx < 3; dx++) if (linha[dx] === '#') this.ret(cx + dx * k, y + dy * k, k, k, cor)
      })
      cx += 4 * k
    }
    return larguraLetreiro(t) * k
  }
}
