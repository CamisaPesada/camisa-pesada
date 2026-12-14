// Escudos Pixel Art 32x32 (padrao "16-bit caprichado"): codificacao JSON leve, molduras,
// simbolos 15x15, fonte 5x7 para a sigla e gerador com bisel 3D usando so a PALETA_RETRO.
// Base compartilhada com o Editor de Escudo da Forja (Marco 2).
import type { Escudo } from '../tipos/dominio'
import { COR_CONTORNO, PALETA_RETRO, hexParaRgb, luzDe, sombraDe } from './paleta'
import type { Rng } from './prng'

export const TAMANHO_ESCUDO = 32
const TOTAL_PIXELS = TAMANHO_ESCUDO * TAMANHO_ESCUDO
const TAMANHO_LEGADO = 24
const TRANSPARENTE = -1
const CARACTERES = 'abcdefghijklmnopqrstuvwx' // indices 0..23

// ---------------------------------------------------------------------
// Codificacao: matriz de indices <-> string (1024 caracteres na versao 2)
// ---------------------------------------------------------------------
export function codificarEscudo(grade: readonly number[]): Escudo {
  let pixels = ''
  for (let i = 0; i < TOTAL_PIXELS; i++) {
    const v = grade[i] ?? TRANSPARENTE
    pixels += v >= 0 && v < CARACTERES.length ? CARACTERES[v] : '.'
  }
  return { versao: 2, pixels }
}

/** Le qualquer versao e devolve sempre a grade 32x32 (versao 1 = 24x24 e ampliada). */
export function decodificarEscudo(escudo: Escudo | null | undefined): number[] {
  const texto = escudo?.pixels ?? ''
  const origem = escudo?.versao === 1 ? TAMANHO_LEGADO : TAMANHO_ESCUDO
  const grade = new Array<number>(TOTAL_PIXELS).fill(TRANSPARENTE)
  for (let y = 0; y < TAMANHO_ESCUDO; y++) {
    for (let x = 0; x < TAMANHO_ESCUDO; x++) {
      const ox = Math.floor((x * origem) / TAMANHO_ESCUDO)
      const oy = Math.floor((y * origem) / TAMANHO_ESCUDO)
      grade[y * TAMANHO_ESCUDO + x] = CARACTERES.indexOf(texto[oy * origem + ox] ?? '.')
    }
  }
  return grade
}

/** Converte o escudo em RGBA (32x32) pronto para putImageData. */
export function escudoParaRgba(escudo: Escudo): Uint8ClampedArray<ArrayBuffer> {
  const grade = decodificarEscudo(escudo)
  const dados = new Uint8ClampedArray(new ArrayBuffer(TOTAL_PIXELS * 4))
  for (let i = 0; i < TOTAL_PIXELS; i++) {
    const v = grade[i]
    if (v < 0) continue
    const [r, g, b] = hexParaRgb(PALETA_RETRO[v])
    dados[i * 4] = r
    dados[i * 4 + 1] = g
    dados[i * 4 + 2] = b
    dados[i * 4 + 3] = 255
  }
  return dados
}

// ---------------------------------------------------------------------
// Molduras de brasao (mascaras 32x32)
// ---------------------------------------------------------------------
export type MolduraId = 'classico' | 'redondo' | 'frances' | 'ogiva'
const CX = 15.5

export const MOLDURAS: Record<MolduraId, { nome: string; dentro: (x: number, y: number) => boolean }> = {
  classico: {
    nome: 'Clássico',
    dentro: (x, y) => {
      if (y < 1 || y > 31) return false
      const meio = y <= 18 ? 14 : 14 * (1 - Math.pow((y - 18) / 13.5, 1.6))
      return Math.abs(x - CX) <= meio
    },
  },
  redondo: {
    nome: 'Redondo',
    dentro: (x, y) => (x - CX) ** 2 + (y - CX) ** 2 <= 15.4 ** 2,
  },
  frances: {
    nome: 'Francês',
    dentro: (x, y) => {
      if (y < 1 || y > 31) return false
      if (y <= 2 && Math.abs(x - CX) < 4) return false // entalhe no topo
      const meio = y <= 20 ? 14 : Math.sqrt(Math.max(0, 14 ** 2 - ((y - 20) * 1.3) ** 2))
      return Math.abs(x - CX) <= meio
    },
  },
  ogiva: {
    nome: 'Ogiva',
    dentro: (x, y) => Math.abs(x - CX) <= Math.min(14, 3 + y * 2.2, 3 + (31 - y) * 1.45),
  },
}

// ---------------------------------------------------------------------
// Simbolos pixelados 15x15 ('#' = cor do simbolo, 'o' = contorno)
// A metade direita ganha sombra automatica (faceta 16-bit).
// ---------------------------------------------------------------------
export type SimboloId = 'estrela' | 'bola' | 'coroa' | 'ancora' | 'aguia' | 'lobo'
export const TAMANHO_SIMBOLO = 15

export const SIMBOLOS: Record<SimboloId, { nome: string; linhas: readonly string[] }> = {
  estrela: {
    nome: 'Estrela',
    linhas: [
      '.......#.......',
      '.......#.......',
      '......###......',
      '......###......',
      '.....#####.....',
      '###############',
      '.#############.',
      '..###########..',
      '...#########...',
      '...#########...',
      '..#####.#####..',
      '..####...####..',
      '.####.....####.',
      '.###.......###.',
      '.#...........#.',
    ],
  },
  bola: {
    nome: 'Bola Clássica',
    linhas: [
      '.....#####.....',
      '...#########...',
      '..####ooo####..',
      '.####ooooo####.',
      '.o###ooooo###o.',
      'ooo###ooo###ooo',
      'oo###########oo',
      'o#############o',
      '###############',
      '##ooo#####ooo##',
      '.#oooo###oooo#.',
      '.##ooo###ooo##.',
      '..###########..',
      '...####o####...',
      '.....#ooo#.....',
    ],
  },
  coroa: {
    nome: 'Coroa',
    linhas: [
      '...............',
      '.#.....#.....#.',
      '###...###...###',
      '###...###...###',
      '.##..#####..##.',
      '.###.#####.###.',
      '.#############.',
      '.#############.',
      '..###########..',
      '..#o##o#o##o#..',
      '..###########..',
      '..###########..',
      '.#############.',
      '.#############.',
      '...............',
    ],
  },
  ancora: {
    nome: 'Âncora',
    linhas: [
      '......###......',
      '.....#...#.....',
      '......###......',
      '..###########..',
      '......###......',
      '......###......',
      '......###......',
      '......###......',
      '#.....###.....#',
      '##....###....##',
      '###...###...###',
      '.##...###...##.',
      '..##..###..##..',
      '...#########...',
      '.....#####.....',
    ],
  },
  aguia: {
    nome: 'Águia',
    linhas: [
      '......###......',
      '.....##o##.....',
      '......####.....',
      '#.....###.....#',
      '##....###....##',
      '###..#####..###',
      '####.#####.####',
      '.#############.',
      '..###########..',
      '...#########...',
      '.....#####.....',
      '......###......',
      '.....#.#.#.....',
      '....#..#..#....',
      '...............',
    ],
  },
  lobo: {
    nome: 'Lobo',
    linhas: [
      '.##.........##.',
      '.###.......###.',
      '.####.....####.',
      '.#####...#####.',
      '.#############.',
      '###############',
      '##oo#######oo##',
      '###o#######o###',
      '###############',
      '.#####ooo#####.',
      '..#####o#####..',
      '...####o####...',
      '....#o###o#....',
      '.....#####.....',
      '......###......',
    ],
  },
}

// ---------------------------------------------------------------------
// Fonte bitmap 5x7 para a sigla no escudo
// ---------------------------------------------------------------------
const FONTE_5X7: Record<string, readonly string[]> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.####'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '#.#.#', '.#.#.'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
}

// ---------------------------------------------------------------------
// Gerador procedural de escudos (clubes IA e escudo provisorio do humano)
// ---------------------------------------------------------------------
export type PadraoEscudo = 'liso' | 'listras' | 'metade' | 'diagonal' | 'faixa' | 'xadrez'

export interface OpcoesEscudo {
  moldura: MolduraId
  padrao: PadraoEscudo
  primaria: number
  secundaria: number
  detalhe: number
  anel: number
  simbolo: SimboloId
  sigla: string
}

const LAYOUT: Record<MolduraId, { faixaY: number; simboloY: number }> = {
  classico: { faixaY: 4, simboloY: 14 },
  redondo: { faixaY: 4, simboloY: 14 },
  frances: { faixaY: 4, simboloY: 14 },
  ogiva: { faixaY: 6, simboloY: 15 },
}

function corDoPadraoEscudo(padrao: PadraoEscudo, x: number, y: number, p: number, s: number): number {
  switch (padrao) {
    case 'liso':
      return p
    case 'listras':
      return Math.floor((x - 2) / 4) % 2 === 0 ? p : s
    case 'metade':
      return x < 16 ? p : s
    case 'diagonal':
      return Math.abs(x - y) <= 3 ? s : p
    case 'faixa':
      return y >= 20 && y <= 24 ? s : p
    case 'xadrez':
      return (Math.floor(x / 5) + Math.floor(y / 5)) % 2 === 0 ? p : s
  }
}

export function gerarEscudo(op: OpcoesEscudo): Escudo {
  const N = TAMANHO_ESCUDO
  const grade = new Array<number>(N * N).fill(TRANSPARENTE)
  const mascara = MOLDURAS[op.moldura].dentro
  const dentro = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N && mascara(x, y)

  // Distancia (em aneis) ate a borda: 1 contorno, 2-3 aro metalico, 4 bisel, 5+ campo
  const nivel = new Array<number>(N * N).fill(0)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (dentro(x, y)) nivel[y * N + x] = 99
  for (let anel = 1; anel <= 4; anel++) {
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const i = y * N + x
        if (nivel[i] !== 99) continue
        const borda = [
          [x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1],
        ].some(([vx, vy]) => {
          if (vx < 0 || vy < 0 || vx >= N || vy >= N) return true
          const v = nivel[vy * N + vx]
          return v !== 99 && v < anel
        })
        if (borda) nivel[i] = anel
      }
    }
  }

  // Luz vinda do canto superior esquerdo
  const iluminado = (x: number, y: number) => x - CX + (y - 14) * 0.8 < 0

  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x
      const n = nivel[i]
      if (n === 0) continue
      if (n === 1) grade[i] = COR_CONTORNO
      else if (n === 2) grade[i] = iluminado(x, y) ? luzDe(op.anel) : op.anel
      else if (n === 3) grade[i] = sombraDe(op.anel)
      else {
        const base = corDoPadraoEscudo(op.padrao, x, y, op.primaria, op.secundaria)
        grade[i] = n === 4 ? (iluminado(x, y) ? luzDe(base) : sombraDe(base)) : base
      }
    }
  }

  const { faixaY, simboloY } = LAYOUT[op.moldura]
  const campo = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N && nivel[y * N + x] >= 4
  const pintar = (x: number, y: number, cor: number) => {
    if (campo(x, y)) grade[y * N + x] = cor
  }

  // Faixa com a sigla: fita escura com bordas no tom do aro
  for (let x = 0; x < N; x++) {
    pintar(x, faixaY, op.anel)
    for (let y = faixaY + 1; y < faixaY + 9; y++) pintar(x, y, COR_CONTORNO)
    pintar(x, faixaY + 9, sombraDe(op.anel))
  }
  const sigla = op.sigla.toUpperCase().slice(0, 3)
  const larguraTexto = sigla.length * 6 - 1
  const xTexto = Math.round(CX - larguraTexto / 2 + 0.5)
  for (let l = 0; l < sigla.length; l++) {
    const glifo = FONTE_5X7[sigla[l]]
    if (!glifo) continue
    for (let gy = 0; gy < 7; gy++) {
      for (let gx = 0; gx < 5; gx++) {
        if (glifo[gy][gx] === '#') pintar(xTexto + l * 6 + gx, faixaY + 1 + gy, gy >= 5 ? sombraDe(op.detalhe) : op.detalhe)
      }
    }
  }

  // Simbolo com contorno automatico e faceta de sombra na metade direita
  const linhas = SIMBOLOS[op.simbolo].linhas
  const ox = Math.floor((N - TAMANHO_SIMBOLO) / 2)
  const meio = Math.floor(TAMANHO_SIMBOLO / 2)
  const celula = (sx: number, sy: number) => linhas[sy]?.[sx] ?? '.'
  for (let sy = -1; sy <= TAMANHO_SIMBOLO; sy++) {
    for (let sx = -1; sx <= TAMANHO_SIMBOLO; sx++) {
      const c = celula(sx, sy)
      const x = ox + sx
      const y = simboloY + sy
      if (y <= faixaY + 9) continue
      if (c === '#') pintar(x, y, sx > meio ? sombraDe(op.detalhe) : op.detalhe)
      else if (c === 'o') pintar(x, y, COR_CONTORNO)
      else {
        const vizinhoCheio = [
          [sx - 1, sy], [sx + 1, sy], [sx, sy - 1], [sx, sy + 1],
        ].some(([vx, vy]) => celula(vx, vy) === '#')
        if (vizinhoCheio) pintar(x, y, COR_CONTORNO)
      }
    }
  }

  return codificarEscudo(grade)
}

export const LISTA_MOLDURAS = Object.keys(MOLDURAS) as MolduraId[]
export const LISTA_SIMBOLOS = Object.keys(SIMBOLOS) as SimboloId[]
export const LISTA_PADROES_ESCUDO: readonly PadraoEscudo[] = ['liso', 'listras', 'metade', 'diagonal', 'faixa', 'xadrez']

/** Cores claras que funcionam como "detalhe" sobre a faixa escura. */
export const CORES_DETALHE_CLARAS: readonly number[] = [1, 8, 9, 3, 15, 21, 23]

/** Sorteia um escudo completo a partir das cores (indices da paleta) do clube. */
export function sortearEscudo(rng: Rng, primaria: number, secundaria: number, detalhe: number, sigla: string): Escudo {
  return gerarEscudo({
    moldura: rng.escolher(LISTA_MOLDURAS),
    padrao: rng.escolher(LISTA_PADROES_ESCUDO),
    primaria,
    secundaria,
    detalhe,
    anel: rng.escolher([9, 9, 8, 1, 3]),
    simbolo: rng.escolher(LISTA_SIMBOLOS),
    sigla,
  })
}
