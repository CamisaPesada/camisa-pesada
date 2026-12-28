// Cartas de grito com cara de carta de taro em pixel art (pedido do dono em 2026-12-28: "cartas de
// taro, em pixel art bem feito... As cartas precisam ser bonitas"). Desenho 100% por codigo, 48x80
// nativo ampliado por CSS (Regra R1.2), sem Math.random (Regra R2.1). So desenho: nada muda no jogo.
// Cada carta: moldura dourada chanfrada, fundo com trama, plaquinha com o numeral romano, janela em
// arco com a ilustracao (I O Raio, II A Ampulheta, III A Tempestade, IV A Corrente) e a faixa do nome
// (o nome e escrito por cima na fonte do jogo).
import type { CartaTatica } from './motor/tipos'

export const LARGURA_CARTA = 48
export const ALTURA_CARTA = 80
/** Onde fica a faixa do nome (em pixels da carta), para a tela escrever o nome por cima. */
export const FAIXA_DO_NOME = { x: 7, y: 63, largura: 34, altura: 9 } as const

type Rgb = readonly [number, number, number]

function rgb(hex: string): Rgb {
  const n = Number.parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

class Folha {
  readonly dados: Uint8ClampedArray<ArrayBuffer> = new Uint8ClampedArray(LARGURA_CARTA * ALTURA_CARTA * 4)
  private readonly cache = new Map<string, Rgb>()

  private cor(hex: string): Rgb {
    let c = this.cache.get(hex)
    if (!c) {
      c = rgb(hex)
      this.cache.set(hex, c)
    }
    return c
  }

  px(x: number, y: number, hex: string) {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    if (xi < 0 || yi < 0 || xi >= LARGURA_CARTA || yi >= ALTURA_CARTA) return
    const [r, g, b] = this.cor(hex)
    const i = (yi * LARGURA_CARTA + xi) * 4
    this.dados[i] = r
    this.dados[i + 1] = g
    this.dados[i + 2] = b
    this.dados[i + 3] = 255
  }

  /** Mistura por cima (brilho, sombra). */
  tingir(x: number, y: number, hex: string, forca: number) {
    if (x < 0 || y < 0 || x >= LARGURA_CARTA || y >= ALTURA_CARTA) return
    const [r, g, b] = this.cor(hex)
    const i = (y * LARGURA_CARTA + x) * 4
    if (this.dados[i + 3] === 0) return
    this.dados[i] = Math.round(this.dados[i] + (r - this.dados[i]) * forca)
    this.dados[i + 1] = Math.round(this.dados[i + 1] + (g - this.dados[i + 1]) * forca)
    this.dados[i + 2] = Math.round(this.dados[i + 2] + (b - this.dados[i + 2]) * forca)
  }

  ret(x: number, y: number, w: number, h: number, hex: string) {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.px(xx, yy, hex)
  }

  linha(x0: number, y0: number, x1: number, y1: number, hex: string) {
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
      this.px(x, y, hex)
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

  /** Elipse cheia; `cor` pode variar por pixel (sombreado). */
  elipse(cx: number, cy: number, rx: number, ry: number, cor: string | ((nx: number, ny: number) => string | null)) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x + 0.5 - cx) / rx
        const ny = (y + 0.5 - cy) / ry
        if (nx * nx + ny * ny > 1) continue
        const c = typeof cor === 'string' ? cor : cor(nx, ny)
        if (c) this.px(x, y, c)
      }
    }
  }

  /** Poligono preenchido por varredura (par-impar no centro do pixel). */
  poligono(pontos: ReadonlyArray<readonly [number, number]>, cor: string | ((x: number, y: number) => string | null)) {
    let yMin = Infinity
    let yMax = -Infinity
    for (const [, y] of pontos) {
      yMin = Math.min(yMin, y)
      yMax = Math.max(yMax, y)
    }
    for (let y = Math.max(0, Math.ceil(yMin - 0.5)); y <= Math.min(ALTURA_CARTA - 1, Math.floor(yMax - 0.5)); y++) {
      const cy = y + 0.5
      const cortes: number[] = []
      for (let i = 0; i < pontos.length; i++) {
        const [xa, ya] = pontos[i]
        const [xb, yb] = pontos[(i + 1) % pontos.length]
        if ((ya <= cy && yb > cy) || (yb <= cy && ya > cy)) cortes.push(xa + ((cy - ya) / (yb - ya)) * (xb - xa))
      }
      cortes.sort((a, b) => a - b)
      for (let k = 0; k + 1 < cortes.length; k += 2) {
        for (let x = Math.max(0, Math.ceil(cortes[k] - 0.5)); x <= Math.min(LARGURA_CARTA - 1, Math.floor(cortes[k + 1] - 0.5)); x++) {
          const c = typeof cor === 'string' ? cor : cor(x, y)
          if (c) this.px(x, y, c)
        }
      }
    }
  }
}

// ------------------------------------------------------------------ paleta comum
const K = '#140c06'
const OURO = ['#3a2408', '#7a5418', '#b8862f', '#e9c55e', '#fff1b0'] as const
const PAPEL = ['#8a6a3a', '#c9a96a', '#e8d29c', '#f7ebc6'] as const

interface Tema {
  numeral: string
  /** Fundo da carta (fora do arco): escuro e a trama. */
  fundo: readonly [string, string]
  /** Ceu do arco, de cima para baixo. */
  ceu: readonly [string, string, string, string]
  arte: (f: Folha) => void
}

// ------------------------------------------------------------------ janela em arco
const ARCO = { x0: 10, x1: 37, topo: 17, base: 58, cx: 24, cy: 31, r: 14 }

function dentroDoArco(x: number, y: number): boolean {
  if (x < ARCO.x0 || x > ARCO.x1 || y < ARCO.topo || y > ARCO.base) return false
  if (y >= ARCO.cy) return true
  const dx = x + 0.5 - ARCO.cx
  const dy = y + 0.5 - ARCO.cy
  return dx * dx + dy * dy <= ARCO.r * ARCO.r
}

/** Ceu em 4 faixas com pontilhado de 2 linhas nas emendas (sem degrade suave). */
function ceu(f: Folha, t: Tema) {
  const cortes = [25, 34, 44]
  for (let y = ARCO.topo; y <= ARCO.base; y++) {
    for (let x = ARCO.x0; x <= ARCO.x1; x++) {
      if (!dentroDoArco(x, y)) continue
      let i = cortes.filter((c) => y >= c).length
      const perto = cortes.findIndex((c) => y === c - 1 || y === c)
      if (perto >= 0 && (x + y) % 2 === 0) i = y === cortes[perto] - 1 ? perto + 1 : perto
      f.px(x, y, t.ceu[Math.min(3, i)])
    }
  }
}

/** Estrelinhas fixas no alto do ceu. */
function estrelas(f: Folha, pontos: ReadonlyArray<readonly [number, number]>, cor = '#ffffff') {
  for (const [x, y] of pontos) if (dentroDoArco(x, y)) f.px(x, y, cor)
}

/** Brilho de 4 pontas (cruzinha) em ouro. */
function brilho(f: Folha, x: number, y: number, grande = false) {
  f.px(x, y, OURO[4])
  f.px(x - 1, y, OURO[3])
  f.px(x + 1, y, OURO[3])
  f.px(x, y - 1, OURO[3])
  f.px(x, y + 1, OURO[3])
  if (grande) {
    f.px(x - 2, y, OURO[2])
    f.px(x + 2, y, OURO[2])
    f.px(x, y - 2, OURO[2])
    f.px(x, y + 2, OURO[2])
  }
}

// ------------------------------------------------------------------ numerais 3x5
const ROMANOS: Readonly<Record<string, readonly string[]>> = {
  I: ['###', '.#.', '.#.', '.#.', '###'],
  V: ['#.#', '#.#', '#.#', '#.#', '.#.'],
}

function numeral(f: Folha, texto: string, cx: number, y: number, cor: string) {
  const largura = texto.length * 4 - 1
  let x = Math.round(cx - largura / 2)
  for (const c of texto) {
    ROMANOS[c].forEach((linha, dy) => {
      for (let dx = 0; dx < 3; dx++) if (linha[dx] === '#') f.px(x + dx, y + dy, cor)
    })
    x += 4
  }
}

// ------------------------------------------------------------------ moldura e partes fixas
function moldura(f: Folha, t: Tema) {
  const W = LARGURA_CARTA
  const H = ALTURA_CARTA
  // Fundo da carta com trama de losangos
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const trama = (x + y) % 6 === 0 || (x - y + 120) % 6 === 0
      f.px(x, y, trama && (x + y) % 2 === 0 ? t.fundo[1] : t.fundo[0])
    }
  }
  // Contorno escuro com cantos arredondados
  for (let x = 2; x < W - 2; x++) {
    f.px(x, 0, K)
    f.px(x, H - 1, K)
  }
  for (let y = 2; y < H - 2; y++) {
    f.px(0, y, K)
    f.px(W - 1, y, K)
  }
  f.px(1, 1, K)
  f.px(W - 2, 1, K)
  f.px(1, H - 2, K)
  f.px(W - 2, H - 2, K)
  // Moldura dourada chanfrada (3 pixels): luz em cima/esquerda, sombra embaixo/direita
  for (let k = 0; k < 3; k++) {
    const a = 1 + k
    const b = W - 2 - k
    const c = H - 2 - k
    const claro = k === 0 ? OURO[3] : k === 1 ? OURO[2] : OURO[1]
    const escuro = k === 0 ? OURO[1] : k === 1 ? OURO[2] : OURO[0]
    for (let x = a + (k === 0 ? 1 : 0); x <= b - (k === 0 ? 1 : 0); x++) {
      f.px(x, a, claro)
      f.px(x, c, escuro)
    }
    for (let y = a + (k === 0 ? 1 : 0); y <= c - (k === 0 ? 1 : 0); y++) {
      f.px(a, y, claro)
      f.px(b, y, escuro)
    }
  }
  // Brilho no alto da moldura
  f.px(6, 1, OURO[4])
  f.px(7, 1, OURO[4])
  f.px(1, 6, OURO[4])
  f.px(1, 7, OURO[4])
  // Filete interno com cantoneiras
  for (let x = 6; x <= W - 7; x++) {
    f.px(x, 6, OURO[1])
    f.px(x, H - 7, OURO[1])
  }
  for (let y = 6; y <= H - 7; y++) {
    f.px(6, y, OURO[1])
    f.px(W - 7, y, OURO[1])
  }
  for (const [x, y] of [
    [6, 6],
    [W - 7, 6],
    [6, H - 7],
    [W - 7, H - 7],
  ] as const) {
    f.px(x, y, OURO[3])
    f.px(x - 1, y, OURO[2])
    f.px(x + 1, y, OURO[2])
    f.px(x, y - 1, OURO[2])
    f.px(x, y + 1, OURO[2])
  }
  // Brilhos dos lados do arco
  brilho(f, 8, 40)
  brilho(f, W - 9, 40)
  f.px(8, 28, OURO[2])
  f.px(W - 9, 28, OURO[2])
  f.px(8, 52, OURO[2])
  f.px(W - 9, 52, OURO[2])
}

/** Plaquinha de papel com o numeral romano, com volutas douradas dos lados. */
function plaquinha(f: Folha, texto: string) {
  const x0 = 17
  const x1 = 30
  const y0 = 8
  const y1 = 14
  f.ret(x0, y0, x1 - x0 + 1, y1 - y0 + 1, PAPEL[2])
  for (let x = x0; x <= x1; x++) {
    f.px(x, y0, PAPEL[3])
    f.px(x, y1, PAPEL[1])
  }
  for (let x = x0 - 1; x <= x1 + 1; x++) {
    f.px(x, y0 - 1, K)
    f.px(x, y1 + 1, K)
  }
  for (let y = y0; y <= y1; y++) {
    f.px(x0 - 1, y, K)
    f.px(x1 + 1, y, K)
  }
  numeral(f, texto, 24, y0 + 1, K)
  // Volutas
  for (const lado of [-1, 1] as const) {
    const bx = lado < 0 ? x0 - 2 : x1 + 2
    f.px(bx, 11, OURO[3])
    f.px(bx + lado, 11, OURO[2])
    f.px(bx + 2 * lado, 10, OURO[2])
    f.px(bx + 2 * lado, 12, OURO[2])
    f.px(bx + 3 * lado, 11, OURO[1])
  }
}

/** Moldura do arco: filete claro em cima e a esquerda, escuro do outro lado, contorno preto por fora. */
function molduraDoArco(f: Folha) {
  for (let y = ARCO.topo - 3; y <= ARCO.base + 3; y++) {
    for (let x = ARCO.x0 - 3; x <= ARCO.x1 + 3; x++) {
      if (dentroDoArco(x, y)) continue
      let d = 9
      for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) if (dentroDoArco(x + ox, y + oy)) d = Math.min(d, Math.max(Math.abs(ox), Math.abs(oy)))
      if (d === 1) f.px(x, y, x < ARCO.cx && y < ARCO.base ? OURO[3] : OURO[1])
      else if (d === 2) f.px(x, y, K)
    }
  }
  // Pedra de chave no topo do arco
  f.px(24, ARCO.topo - 2, OURO[4])
  f.px(23, ARCO.topo - 2, OURO[3])
  f.px(24, ARCO.topo - 3, OURO[3])
}

/** Faixa do nome: pergaminho com as pontas dobradas (o nome vai por cima, na fonte do jogo). */
function faixa(f: Folha) {
  const { x, y, largura, altura } = FAIXA_DO_NOME
  const x1 = x + largura - 1
  const y1 = y + altura - 1
  // Pontas dobradas atras
  for (const lado of [-1, 1] as const) {
    const bx = lado < 0 ? x - 1 : x1 + 1
    for (let k = 0; k < 3; k++) {
      const cx = bx + lado * k
      for (let yy = y + 2 + (k === 2 ? 1 : 0); yy <= y1 + 1 - (k === 2 ? 1 : 0); yy++) f.px(cx, yy, k === 2 ? K : PAPEL[0])
    }
    f.px(bx, y + 1, K)
    f.px(bx + lado, y + 1, K)
  }
  f.ret(x, y, largura, altura, PAPEL[2])
  for (let xx = x; xx <= x1; xx++) {
    f.px(xx, y, PAPEL[3])
    f.px(xx, y1, PAPEL[1])
    f.px(xx, y - 1, K)
    f.px(xx, y1 + 1, K)
  }
  for (let yy = y - 1; yy <= y1 + 1; yy++) {
    f.px(x - 1, yy, K)
    f.px(x1 + 1, yy, K)
  }
}

// ------------------------------------------------------------------ ilustracoes
function bola(f: Folha, cx: number, cy: number, r: number) {
  f.elipse(cx, cy, r + 0.6, r + 0.6, K)
  f.elipse(cx, cy, r, r, (nx, ny) => (nx + ny > 0.7 ? '#a9a9a2' : nx + ny < -0.9 ? '#ffffff' : '#ecece6'))
  f.px(Math.floor(cx), Math.floor(cy), K)
  f.px(Math.floor(cx) - 1, Math.floor(cy), '#3a3a3a')
  f.px(Math.floor(cx), Math.floor(cy) - 1, '#3a3a3a')
}

/** I. O Raio (Blitz / Pressao Alta): raio dourado caindo na bola, faiscas e linhas de velocidade. */
function arteRaio(f: Folha) {
  // Chao
  for (let y = 52; y <= ARCO.base; y++) for (let x = ARCO.x0; x <= ARCO.x1; x++) f.px(x, y, y === 52 ? '#6fb043' : (x + y) % 5 === 0 ? '#2f5d1f' : '#3e7a2a')
  // Nuvens escuras no alto
  f.elipse(16, 21, 6, 2.2, '#3a0d17')
  f.elipse(31, 23, 7, 2.4, '#3a0d17')
  f.elipse(30, 22, 4, 1.4, '#4c1420')
  // Halo do raio
  const raio: ReadonlyArray<readonly [number, number]> = [
    [29, 17],
    [34, 17],
    [27, 31],
    [32, 31],
    [20, 49],
    [23, 35],
    [18, 35],
    [24, 17],
  ]
  for (let y = ARCO.topo; y <= 50; y++) {
    for (let x = ARCO.x0; x <= ARCO.x1; x++) {
      if (!dentroDoArco(x, y)) continue
      const d = Math.abs(x - (31 - (y - 17) * 0.32))
      if (d < 7) f.tingir(x, y, '#ff8a3c', 0.32 * (1 - d / 7))
    }
  }
  f.poligono(raio, (x, y) => (x + y < 52 ? OURO[4] : OURO[3]))
  // Contorno do raio
  for (let i = 0; i < raio.length; i++) {
    const [xa, ya] = raio[i]
    const [xb, yb] = raio[(i + 1) % raio.length]
    if (ya < 18 && yb < 18) continue
    f.linha(xa, ya, xb, yb, OURO[2])
  }
  // Bola atingida com faiscas
  bola(f, 20, 50, 3.4)
  for (const [dx, dy, c] of [
    [-6, -3, OURO[4]],
    [-7, 0, OURO[3]],
    [6, -4, OURO[4]],
    [7, -1, OURO[3]],
    [-4, -6, OURO[3]],
    [4, -6, OURO[2]],
  ] as const) {
    f.px(20 + dx, 50 + dy, c)
    f.px(20 + dx * 0.7, 50 + dy * 0.7, OURO[2])
  }
  // Linhas de velocidade (time partindo para cima)
  for (const [x, y, w] of [
    [12, 40, 5],
    [13, 44, 4],
    [29, 42, 6],
    [30, 46, 4],
  ] as const) {
    f.linha(x, y, x + w, y, '#ffd08a')
    f.px(x + w, y, '#ffffff')
  }
  estrelas(f, [
    [13, 27],
    [19, 19],
    [35, 30],
  ])
}

/** II. A Ampulheta (Cera / Esfriar): lua crescente e a areia escorrendo devagar. */
function arteAmpulheta(f: Folha) {
  estrelas(f, [
    [13, 33],
    [21, 19],
    [30, 21],
    [35, 29],
    [12, 45],
    [36, 47],
    [27, 25],
  ])
  // Lua crescente
  f.elipse(15.5, 25.5, 4.5, 4.5, '#f3e7b5')
  for (let y = 21; y <= 30; y++) {
    for (let x = 10; x <= 21; x++) {
      const a = (x + 0.5 - 15.5) ** 2 + (y + 0.5 - 25.5) ** 2 <= 4.5 ** 2
      const b = (x + 0.5 - 17.8) ** 2 + (y + 0.5 - 24.4) ** 2 <= 4.2 ** 2
      if (a && b) f.px(x, y, '#24346e')
      else if (a && dentroDoArco(x, y)) f.px(x, y, x < 13 ? '#c9b97f' : '#f3e7b5')
    }
  }
  // Sombra no chao
  f.elipse(24, 56, 10, 1.6, '#0b0f26')
  // Tampas de madeira
  const madeira = (y: number) => (y % 3 === 0 ? '#b0773a' : y % 3 === 1 ? '#8a5428' : '#5a3418')
  for (const y0 of [27, 52] as const) {
    f.ret(14, y0, 20, 3, '#8a5428')
    for (let x = 14; x <= 33; x++) {
      f.px(x, y0, '#b0773a')
      f.px(x, y0 + 2, '#5a3418')
    }
    f.px(13, y0 + 1, K)
    f.px(34, y0 + 1, K)
    for (let x = 14; x <= 33; x++) {
      f.px(x, y0 - 1, K)
      f.px(x, y0 + 3, K)
    }
  }
  // Colunas
  for (const x of [16, 31] as const) for (let y = 30; y <= 51; y++) f.px(x, y, madeira(y))
  // Vidro: dois bulbos que se encontram no gargalo (y 40-41)
  const meia = (y: number) => {
    if (y <= 40) return Math.max(0.6, 6.5 * Math.sqrt(Math.max(0, 1 - ((y - 33) / 8.2) ** 2)))
    return Math.max(0.6, 6.5 * Math.sqrt(Math.max(0, 1 - ((y - 48) / 8.2) ** 2)))
  }
  for (let y = 30; y <= 51; y++) {
    const m = meia(y)
    for (let x = 17; x <= 30; x++) {
      const dx = Math.abs(x + 0.5 - 24)
      if (dx > m) continue
      const borda = dx > m - 1
      f.px(x, y, borda ? '#d8f0f7' : x < 22 ? '#7fb6cc' : '#5f93ad')
    }
  }
  // Areia: em cima (o que falta escorrer), o fio e o monte embaixo
  for (let y = 35; y <= 40; y++) {
    const m = meia(y) - 1
    for (let x = 17; x <= 30; x++) if (Math.abs(x + 0.5 - 24) <= m) f.px(x, y, y === 35 ? '#f2d57a' : '#e0b04a')
  }
  for (let y = 41; y <= 49; y++) f.px(24, y, y % 2 === 0 ? '#f2d57a' : '#e0b04a')
  for (let y = 47; y <= 51; y++) {
    const m = (y - 46) * 1.6
    for (let x = 17; x <= 30; x++) if (Math.abs(x + 0.5 - 24) <= Math.min(m, meia(y) - 1)) f.px(x, y, y === 47 ? '#f2d57a' : '#c99a3a')
  }
  // Reflexo no vidro
  f.px(20, 31, '#ffffff')
  f.px(20, 32, '#ffffff')
  f.px(20, 44, '#ffffff')
}

/** III. A Tempestade (Chuveirinho): nuvem carregada despejando bolas na area. */
function arteTempestade(f: Folha) {
  // Chuva
  for (let i = 0; i < 26; i++) {
    const x = 11 + ((i * 7) % 27)
    const y = 27 + ((i * 11) % 22)
    if (dentroDoArco(x, y) && dentroDoArco(x - 1, y + 2)) {
      f.px(x, y, '#7fc7d9')
      f.px(x - 1, y + 1, '#5aa3b8')
    }
  }
  // Nuvem
  const nuvem = (nx: number, ny: number) => (ny > 0.35 ? '#7d8f96' : ny < -0.4 && nx < 0.2 ? '#f2f6f7' : '#c9d3d6')
  f.elipse(17, 24, 6, 4, K)
  f.elipse(26, 21.5, 7, 5, K)
  f.elipse(32, 25, 5, 3.6, K)
  f.elipse(17, 24, 5.2, 3.3, nuvem)
  f.elipse(26, 21.5, 6.2, 4.3, nuvem)
  f.elipse(32, 25, 4.3, 2.9, nuvem)
  f.ret(13, 26, 22, 2, '#7d8f96')
  // Relampago pequeno
  f.linha(29, 28, 27, 31, OURO[4])
  f.linha(27, 31, 29, 31, OURO[4])
  f.linha(29, 31, 27, 35, OURO[3])
  // Gramado e gol
  for (let y = 55; y <= ARCO.base; y++) for (let x = ARCO.x0; x <= ARCO.x1; x++) f.px(x, y, y === 55 ? '#6fb043' : '#3e7a2a')
  for (let y = 48; y <= 55; y++) {
    for (let x = 13; x <= 34; x++) if ((x + y) % 2 === 0) f.tingir(x, y, '#e8eeee', 0.45)
  }
  f.ret(12, 47, 24, 1, '#f4f4ee')
  f.ret(12, 48, 24, 1, '#9aa0a0')
  for (let y = 47; y <= 55; y++) {
    f.px(12, y, '#f4f4ee')
    f.px(35, y, '#c8cccc')
  }
  // Bolas caindo com o rastro
  for (const [cx, cy] of [
    [16, 36],
    [29, 39],
    [22, 44],
  ] as const) {
    for (let k = 1; k <= 4; k++) f.tingir(cx + k * 0.6, cy - 2 - k, '#ffffff', 0.5 - k * 0.1)
    bola(f, cx, cy, 2.3)
  }
}

/** IV. A Corrente (Anular Craque): a estrela do craque presa por duas correntes e um cadeado. */
function arteCorrente(f: Folha) {
  estrelas(f, [
    [13, 30],
    [20, 20],
    [29, 19],
    [35, 33],
    [12, 50],
    [36, 52],
    [16, 23],
  ])
  // Aura atras da estrela
  for (let y = ARCO.topo; y <= ARCO.base; y++) {
    for (let x = ARCO.x0; x <= ARCO.x1; x++) {
      const d = Math.hypot(x + 0.5 - 24, y + 0.5 - 35)
      if (dentroDoArco(x, y) && d < 15) f.tingir(x, y, '#b07ad6', 0.28 * (1 - d / 15))
    }
  }
  // Estrela de 5 pontas, grande
  const pontos: Array<readonly [number, number]> = []
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const r = i % 2 === 0 ? 13 : 5.4
    pontos.push([24 + Math.cos(a) * r, 35 + Math.sin(a) * r])
  }
  f.poligono(
    pontos.map(([x, y]) => [24 + (x - 24) * 1.1, 35 + (y - 35) * 1.1] as const),
    OURO[0],
  )
  f.poligono(pontos, (x, y) => (x < 24 && y < 35 ? OURO[4] : x >= 24 && y >= 34 ? OURO[2] : OURO[3]))
  // Correntes: elo de frente (argola) e elo de lado (barrinha), um depois do outro
  const corrente = (xa: number, ya: number, xb: number, yb: number) => {
    const comp = Math.hypot(xb - xa, yb - ya)
    const ux = (xb - xa) / comp
    const uy = (yb - ya) / comp
    const n = Math.floor(comp / 3.4)
    for (let i = 0; i <= n; i++) {
      const cx = xa + ux * i * 3.4
      const cy = ya + uy * i * 3.4
      if (i % 2 === 0) {
        for (let y = Math.floor(cy - 3); y <= Math.ceil(cy + 3); y++) {
          for (let x = Math.floor(cx - 3); x <= Math.ceil(cx + 3); x++) {
            const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy)
            if (d > 2.4) continue
            if (d > 1.9) f.px(x, y, K)
            else if (d > 0.9) f.px(x, y, x + 0.5 < cx && y + 0.5 < cy ? '#eef1f3' : x + 0.5 > cx && y + 0.5 > cy ? '#6b727a' : '#a9b0b7')
          }
        }
      } else {
        f.linha(cx - ux * 1.6 + uy, cy - uy * 1.6 - ux, cx + ux * 1.6 + uy, cy + uy * 1.6 - ux, K)
        f.linha(cx - ux * 1.6, cy - uy * 1.6, cx + ux * 1.6, cy + uy * 1.6, '#d6dbe0')
        f.linha(cx - ux * 1.6 - uy, cy - uy * 1.6 + ux, cx + ux * 1.6 - uy, cy + uy * 1.6 + ux, '#6b727a')
      }
    }
  }
  corrente(11, 22, 37, 52)
  corrente(37, 22, 11, 52)
  // Cadeado pendurado no cruzamento
  for (let y = 40; y <= 43; y++) {
    f.px(22, y, '#d6dbe0')
    f.px(26, y, '#6b727a')
  }
  for (let x = 22; x <= 26; x++) f.px(x, 39, x < 24 ? '#eef1f3' : '#a9b0b7')
  f.ret(20, 44, 9, 7, '#8a5428')
  f.ret(20, 44, 9, 1, '#e0a050')
  f.ret(20, 45, 1, 6, '#b0773a')
  f.ret(21, 50, 8, 1, '#5a3418')
  for (let x = 19; x <= 29; x++) {
    f.px(x, 43, K)
    f.px(x, 51, K)
  }
  for (let y = 43; y <= 51; y++) {
    f.px(19, y, K)
    f.px(29, y, K)
  }
  f.px(24, 46, K)
  f.px(24, 47, K)
  f.px(24, 48, K)
  f.px(23, 46, K)
  f.px(25, 46, K)
}

const TEMAS: Readonly<Record<CartaTatica, Tema>> = {
  blitz: { numeral: 'I', fundo: ['#2a0b10', '#4a1620'], ceu: ['#2a0a14', '#5c1220', '#a32a22', '#e8642a'], arte: arteRaio },
  cera: { numeral: 'II', fundo: ['#0c1024', '#1c2648'], ceu: ['#0b0f26', '#16204a', '#24346e', '#3b4f94'], arte: arteAmpulheta },
  chuveirinho: { numeral: 'III', fundo: ['#0b1d20', '#18383c'], ceu: ['#0c1f24', '#16363d', '#24545c', '#3a7a7f'], arte: arteTempestade },
  anular_craque: { numeral: 'IV', fundo: ['#170b26', '#2e1748'], ceu: ['#160a26', '#2a1446', '#45226e', '#6b3a9a'], arte: arteCorrente },
}

/** Titulo de taro de cada carta (aparece pequeno embaixo do nome). */
export const ARCANO_DA_CARTA: Readonly<Record<CartaTatica, string>> = {
  blitz: 'O Raio',
  cera: 'A Ampulheta',
  chuveirinho: 'A Tempestade',
  anular_craque: 'A Corrente',
}

/** Pixels RGBA (48x80) da carta. Fundo transparente so nos cantinhos arredondados. */
export function desenharCartaTaro(carta: CartaTatica): Uint8ClampedArray<ArrayBuffer> {
  const t = TEMAS[carta]
  const f = new Folha()
  moldura(f, t)
  ceu(f, t)
  t.arte(f)
  molduraDoArco(f)
  plaquinha(f, t.numeral)
  faixa(f)
  return f.dados
}
