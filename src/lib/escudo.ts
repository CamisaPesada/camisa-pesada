// Escudos Pixel Art 24x24: codificacao JSON leve, molduras, simbolos e gerador.
// Base compartilhada com o Editor de Escudo da Forja (Marco 2).
import type { Escudo } from '../tipos/dominio'
import { COR_CONTORNO, PALETA_RETRO, hexParaRgb } from './paleta'
import type { Rng } from './prng'

export const TAMANHO_ESCUDO = 24
const TOTAL_PIXELS = TAMANHO_ESCUDO * TAMANHO_ESCUDO
const TRANSPARENTE = -1
const CARACTERES = 'abcdefghijklmnopqrstuvwx' // indices 0..23

// ---------------------------------------------------------------------
// Codificacao: matriz de indices <-> string de 576 caracteres
// ---------------------------------------------------------------------
export function codificarEscudo(grade: readonly number[]): Escudo {
  let pixels = ''
  for (let i = 0; i < TOTAL_PIXELS; i++) {
    const v = grade[i] ?? TRANSPARENTE
    pixels += v >= 0 && v < CARACTERES.length ? CARACTERES[v] : '.'
  }
  return { versao: 1, pixels }
}

export function decodificarEscudo(escudo: Escudo | null | undefined): number[] {
  const grade = new Array<number>(TOTAL_PIXELS).fill(TRANSPARENTE)
  const texto = escudo?.pixels ?? ''
  for (let i = 0; i < Math.min(texto.length, TOTAL_PIXELS); i++) {
    const idx = CARACTERES.indexOf(texto[i])
    grade[i] = idx
  }
  return grade
}

/** Converte o escudo em RGBA (24x24) pronto para putImageData. */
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
// Molduras de brasao (mascaras 24x24)
// ---------------------------------------------------------------------
export type MolduraId = 'classico' | 'redondo' | 'frances' | 'ogiva'

export const MOLDURAS: Record<MolduraId, { nome: string; dentro: (x: number, y: number) => boolean }> = {
  classico: {
    nome: 'Classico',
    dentro: (x, y) => {
      if (y < 1 || y > 23) return false
      const meio = y <= 14 ? 10.5 : 10.5 * (1 - Math.pow((y - 14) / 9.5, 1.6))
      return Math.abs(x - 11.5) <= meio
    },
  },
  redondo: {
    nome: 'Redondo',
    dentro: (x, y) => (x - 11.5) ** 2 + (y - 11.5) ** 2 <= 11.6 ** 2,
  },
  frances: {
    nome: 'Frances',
    dentro: (x, y) => {
      if (y < 1 || y > 23) return false
      if (y === 1 && Math.abs(x - 11.5) < 3) return false // entalhe no topo
      const meio = y <= 15 ? 10.5 : Math.sqrt(Math.max(0, 10.5 ** 2 - ((y - 15) * 1.3) ** 2))
      return Math.abs(x - 11.5) <= meio
    },
  },
  ogiva: {
    nome: 'Ogiva',
    dentro: (x, y) => {
      const meio = Math.min(10.5, 2.5 + y * 1.8, 2.5 + (23 - y) * 1.15)
      return Math.abs(x - 11.5) <= meio
    },
  },
}

// ---------------------------------------------------------------------
// Simbolos pixelados 11x11 ('#' = cor do simbolo, 'o' = contorno)
// ---------------------------------------------------------------------
export type SimboloId = 'estrela' | 'bola' | 'coroa' | 'ancora' | 'aguia' | 'lobo'

export const SIMBOLOS: Record<SimboloId, { nome: string; linhas: readonly string[] }> = {
  estrela: {
    nome: 'Estrela',
    linhas: [
      '.....#.....',
      '.....#.....',
      '....###....',
      '....###....',
      '###########',
      '.#########.',
      '..#######..',
      '...#####...',
      '..###.###..',
      '..##...##..',
      '.#.......#.',
    ],
  },
  bola: {
    nome: 'Bola Classica',
    linhas: [
      '...#####...',
      '..##ooo##..',
      '.###ooo###.',
      '#o##ooo##o#',
      '#oo#####oo#',
      '#o#######o#',
      '###########',
      '##o#####o##',
      '.#ooo#ooo#.',
      '..#o###o#..',
      '...#####...',
    ],
  },
  coroa: {
    nome: 'Coroa',
    linhas: [
      '.....#.....',
      '#...###...#',
      '##..###..##',
      '###.###.###',
      '###########',
      '###########',
      '#o##o#o##o#',
      '###########',
      '###########',
      '...........',
      '...........',
    ],
  },
  ancora: {
    nome: 'Ancora',
    linhas: [
      '....###....',
      '....#o#....',
      '....###....',
      '.#########.',
      '.....#.....',
      '.....#.....',
      '.....#.....',
      '#....#....#',
      '##...#...##',
      '.##..#..##.',
      '..#######..',
    ],
  },
  aguia: {
    nome: 'Aguia',
    linhas: [
      '....###....',
      '...##o##...',
      '#...####..#',
      '##...##..##',
      '###.###.###',
      '.#########.',
      '..#######..',
      '...#####...',
      '....###....',
      '...#.#.#...',
      '..#..#..#..',
    ],
  },
  lobo: {
    nome: 'Lobo',
    linhas: [
      '.#.......#.',
      '.##.....##.',
      '.###...###.',
      '.#########.',
      '##o#####o##',
      '###########',
      '.#########.',
      '..###o###..',
      '...#ooo#...',
      '....###....',
      '.....#.....',
    ],
  },
}

// ---------------------------------------------------------------------
// Fonte bitmap 3x5 para a sigla no escudo
// ---------------------------------------------------------------------
const FONTE_3X5: Record<string, readonly string[]> = {
  A: ['.#.', '#.#', '###', '#.#', '#.#'],
  B: ['##.', '#.#', '##.', '#.#', '##.'],
  C: ['.##', '#..', '#..', '#..', '.##'],
  D: ['##.', '#.#', '#.#', '#.#', '##.'],
  E: ['###', '#..', '##.', '#..', '###'],
  F: ['###', '#..', '##.', '#..', '#..'],
  G: ['.##', '#..', '#.#', '#.#', '.##'],
  H: ['#.#', '#.#', '###', '#.#', '#.#'],
  I: ['###', '.#.', '.#.', '.#.', '###'],
  J: ['..#', '..#', '..#', '#.#', '.#.'],
  K: ['#.#', '#.#', '##.', '#.#', '#.#'],
  L: ['#..', '#..', '#..', '#..', '###'],
  M: ['#.#', '###', '###', '#.#', '#.#'],
  N: ['##.', '#.#', '#.#', '#.#', '#.#'],
  O: ['.#.', '#.#', '#.#', '#.#', '.#.'],
  P: ['##.', '#.#', '##.', '#..', '#..'],
  Q: ['.#.', '#.#', '#.#', '##.', '.##'],
  R: ['##.', '#.#', '##.', '#.#', '#.#'],
  S: ['.##', '#..', '.#.', '..#', '##.'],
  T: ['###', '.#.', '.#.', '.#.', '.#.'],
  U: ['#.#', '#.#', '#.#', '#.#', '###'],
  V: ['#.#', '#.#', '#.#', '#.#', '.#.'],
  W: ['#.#', '#.#', '###', '###', '#.#'],
  X: ['#.#', '#.#', '.#.', '#.#', '#.#'],
  Y: ['#.#', '#.#', '.#.', '.#.', '.#.'],
  Z: ['###', '..#', '.#.', '#..', '###'],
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
  classico: { faixaY: 3, simboloY: 10 },
  redondo: { faixaY: 3, simboloY: 10 },
  frances: { faixaY: 3, simboloY: 10 },
  ogiva: { faixaY: 5, simboloY: 12 },
}

function corDoPadraoEscudo(padrao: PadraoEscudo, x: number, y: number, p: number, s: number): number {
  switch (padrao) {
    case 'liso':
      return p
    case 'listras':
      return Math.floor((x - 1) / 3) % 2 === 0 ? p : s
    case 'metade':
      return x < 12 ? p : s
    case 'diagonal':
      return Math.abs(x - y) <= 2 ? s : p
    case 'faixa':
      return y >= 15 && y <= 17 ? s : p
    case 'xadrez':
      return (Math.floor(x / 4) + Math.floor(y / 4)) % 2 === 0 ? p : s
  }
}

export function gerarEscudo(op: OpcoesEscudo): Escudo {
  const N = TAMANHO_ESCUDO
  const grade = new Array<number>(N * N).fill(TRANSPARENTE)
  const mascara = MOLDURAS[op.moldura].dentro
  const dentro = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N && mascara(x, y)

  // Distancia ate a borda (1 = contorno, 2 = anel, 3+ = interior)
  const nivel = new Array<number>(N * N).fill(0)
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if (!dentro(x, y)) continue
      const bordaExterna = !dentro(x - 1, y) || !dentro(x + 1, y) || !dentro(x, y - 1) || !dentro(x, y + 1)
      nivel[y * N + x] = bordaExterna ? 1 : 3
    }
  }
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x
      if (nivel[i] !== 3) continue
      const vizinhoContorno = [
        [x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1],
      ].some(([vx, vy]) => vx >= 0 && vy >= 0 && vx < N && vy < N && nivel[vy * N + vx] === 1)
      if (vizinhoContorno) nivel[i] = 2
    }
  }

  // Preenchimento + padrao
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x
      if (nivel[i] === 1) grade[i] = COR_CONTORNO
      else if (nivel[i] === 2) grade[i] = op.anel
      else if (nivel[i] === 3) grade[i] = corDoPadraoEscudo(op.padrao, x, y, op.primaria, op.secundaria)
    }
  }

  const { faixaY, simboloY } = LAYOUT[op.moldura]
  const pintar = (x: number, y: number, cor: number) => {
    if (x < 0 || y < 0 || x >= N || y >= N) return
    if (nivel[y * N + x] === 3) grade[y * N + x] = cor
  }

  // Faixa escura com a sigla em fonte 3x5
  for (let y = faixaY; y < faixaY + 7; y++) for (let x = 0; x < N; x++) pintar(x, y, COR_CONTORNO)
  const sigla = op.sigla.toUpperCase().slice(0, 3)
  for (let l = 0; l < sigla.length; l++) {
    const glifo = FONTE_3X5[sigla[l]]
    if (!glifo) continue
    for (let gy = 0; gy < 5; gy++) {
      for (let gx = 0; gx < 3; gx++) {
        if (glifo[gy][gx] === '#') pintar(6 + l * 4 + gx, faixaY + 1 + gy, op.detalhe)
      }
    }
  }

  // Simbolo com contorno automatico para leitura sobre qualquer padrao
  const linhas = SIMBOLOS[op.simbolo].linhas
  const ox = 6
  const celula = (sx: number, sy: number) => linhas[sy]?.[sx] ?? '.'
  for (let sy = -1; sy <= 11; sy++) {
    for (let sx = -1; sx <= 11; sx++) {
      const c = celula(sx, sy)
      const x = ox + sx
      const y = simboloY + sy
      if (c === '#') pintar(x, y, op.detalhe)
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
    anel: rng.escolher([detalhe, secundaria, 9, 1]),
    simbolo: rng.escolher(LISTA_SIMBOLOS),
    sigla,
  })
}
