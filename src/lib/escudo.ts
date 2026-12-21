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
/** Formas desenhadas; cada uma com faixa ganha tambem a versao sem faixa (`<forma>_limpo`). */
export type FormaEscudo =
  | 'classico'
  | 'redondo'
  | 'frances'
  | 'ogiva'
  | 'portugues'
  | 'normando'
  | 'samnita'
  | 'renascenca'
  | 'ameado'
  | 'flamula'
  | 'triangulo'
  | 'losango'
  | 'hexagono'
  | 'oval'
  | 'medalha'
  | 'quadrado'
  | 'coroado'
  | 'ingles'
  | 'distintivo'
  | 'cartela'
  | 'octogono'
  | 'torneio'
  | 'coracao'
  | 'gota'
/** Formas estreitas demais para a faixa da sigla: so existem sem ela. */
type FormaSemFaixa = 'triangulo' | 'losango' | 'coracao' | 'gota'
export type MolduraId = FormaEscudo | `${Exclude<FormaEscudo, FormaSemFaixa>}_limpo`
const CX = 15.5

/** Ponta convexa que fecha o escudo de `inicio` ate `fim` (cosseno: lados cheios e ponta fina). */
function ponta(y: number, inicio: number, fim: number, largura: number, curva: number): number {
  if (y <= inicio) return largura
  const t = (y - inicio) / (fim - inicio)
  return t >= 1 ? -1 : largura * Math.pow(Math.cos((t * Math.PI) / 2), curva)
}

const FORMAS: Record<FormaEscudo, { nome: string; dentro: (x: number, y: number) => boolean }> = {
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
  // Topo arqueado para dentro com as quinas erguidas e base em ponta cheia (estilo Vasco/Vila Nova)
  portugues: {
    nome: 'Português',
    dentro: (x, y) => {
      const d = Math.abs(x - CX)
      if (d > 14.2 || y > 31) return false
      const topo = 0.6 + 2.6 * (1 - (d / 14.2) ** 2)
      return y >= topo && d <= ponta(y, 15, 31.6, 14.2, 0.75)
    },
  },
  // Escudo de cavaleiro: lados curtos e ponta longa
  normando: {
    nome: 'Normando',
    dentro: (x, y) => y >= 1 && Math.abs(x - CX) <= ponta(y, 11, 31.8, 14, 1.05),
  },
  // Base arredondada com um biquinho no meio
  samnita: {
    nome: 'Samnita',
    dentro: (x, y) => {
      const d = Math.abs(x - CX)
      if (y < 1 || d > 14) return false
      if (y <= 20) return true
      const raio = Math.sqrt(Math.max(0, 1 - ((y - 20) / 10.6) ** 2)) * 14
      return d <= raio || (d <= 1 && y <= 31)
    },
  },
  // Orelhas erguidas no topo e cintura fina, como os brasoes antigos
  renascenca: {
    nome: 'Renascença',
    dentro: (x, y) => {
      const d = Math.abs(x - CX)
      if (d > 14.6) return false
      const topo = 1.9 - 1.5 * (d / 14.6) ** 3
      const cintura = y < 16 ? 14.6 - 2.2 * Math.sin((Math.PI * Math.max(0, y - 4)) / 12) : 14.6
      return y >= topo && d <= Math.min(cintura, ponta(y, 21, 31.8, 14.6, 0.7))
    },
  },
  // Topo de castelo: tres ameias largas
  ameado: {
    nome: 'Ameado',
    dentro: (x, y) => {
      const d = Math.abs(x - CX)
      if (d > 14 || y > 31) return false
      const vao = (d >= 3 && d < 6.5) || (d >= 10 && d < 12)
      if (y < (vao ? 5 : 0.5)) return false
      return d <= ponta(y, 21, 31.6, 14, 0.8)
    },
  },
  // Flamula de duas pontas
  flamula: {
    nome: 'Flâmula',
    dentro: (x, y) => {
      const d = Math.abs(x - CX)
      if (y < 1 || y > 31 || d > 12.5) return false
      return !(y > 22 && d < (y - 22) * 1.35)
    },
  },
  triangulo: {
    nome: 'Triângulo',
    dentro: (x, y) => y >= 1 && y <= 31 && Math.abs(x - CX) <= 15 * (1 - (y - 1) / 31) + 0.6,
  },
  losango: {
    nome: 'Losango',
    dentro: (x, y) => Math.abs(x - CX) / 15.4 + Math.abs(y - CX) / 15.9 <= 1,
  },
  hexagono: {
    nome: 'Hexágono',
    dentro: (x, y) => {
      const d = Math.abs(x - CX)
      const borda = Math.min(y, 31 - y)
      return borda >= -0.4 && d <= 13.6 && d <= 4 + borda * 1.75
    },
  },
  oval: {
    nome: 'Oval',
    dentro: (x, y) => ((x - CX) / 12.6) ** 2 + ((y - CX) / 15.6) ** 2 <= 1,
  },
  // Circulo de borda serrilhada, como uma medalha
  medalha: {
    nome: 'Medalha',
    dentro: (x, y) => {
      const r = Math.hypot(x - CX, y - CX)
      const angulo = Math.atan2(y - CX, x - CX)
      return r <= 14.4 + 1.1 * Math.cos(angulo * 16)
    },
  },
  quadrado: {
    nome: 'Quadrado',
    dentro: (x, y) => {
      const dx = Math.max(0, Math.abs(x - CX) - 9.5)
      const dy = Math.max(0, Math.abs(y - CX) - 9.5)
      return dx * dx + dy * dy <= 5.2 ** 2
    },
  },
  // Classico com uma coroa de 3 pontas no topo
  coroado: {
    nome: 'Coroado',
    dentro: (x, y) => {
      const d = Math.abs(x - CX)
      if (d > 14 || y > 31) return false
      // 3 pontas (meio e lados) com vales em degrau
      const pico = Math.min(d, Math.abs(d - 10))
      const topo = y < 6 ? 0.5 + pico * 1.2 : 0
      if (y < topo) return false
      const meio = y <= 18 ? 14 : 14 * (1 - Math.pow((y - 18) / 13.5, 1.6))
      return d <= meio
    },
  },
  // Topo com pico no meio e quinas erguidas, ponta embaixo
  ingles: {
    nome: 'Inglês',
    dentro: (x, y) => {
      const d = Math.abs(x - CX)
      if (d > 14 || y > 31.8) return false
      const topo = 1 + 2.4 * Math.sin((Math.PI * d) / 14)
      return y >= topo && d <= ponta(y, 17, 31.8, 14, 0.9)
    },
  },
  // Retangulo com base em V, como um distintivo de camisa
  distintivo: {
    nome: 'Distintivo',
    dentro: (x, y) => {
      const d = Math.abs(x - CX)
      if (y < 1 || y > 31 || d > 13.5) return false
      return y <= 19 || d <= 13.5 * (31 - y) / 12
    },
  },
  // Retangulo com as quinas recortadas para dentro
  cartela: {
    nome: 'Cartela',
    dentro: (x, y) => {
      const dx = Math.abs(x - CX)
      const dy = Math.abs(y - CX)
      if (dx > 14 || dy > 15) return false
      return (dx - 14) ** 2 + (dy - 15) ** 2 >= 4.6 ** 2
    },
  },
  octogono: {
    nome: 'Octógono',
    dentro: (x, y) => {
      const dx = Math.abs(x - CX)
      const dy = Math.abs(y - CX)
      return dx <= 14.5 && dy <= 15 && dx + dy <= 24
    },
  },
  // Escudo de torneio: recorte redondo no alto, a direita (onde a lanca apoiava)
  torneio: {
    nome: 'Torneio',
    dentro: (x, y) => {
      const d = Math.abs(x - CX)
      if (y < 1 || d > 14 || y > 31.8) return false
      if ((x - 30) ** 2 + (y - 6) ** 2 < 3.2 ** 2) return false
      return d <= ponta(y, 16, 31.8, 14, 0.85)
    },
  },
  coracao: {
    nome: 'Coração',
    dentro: (x, y) => {
      const u = ((x - CX) / 14.6) * 1.14
      const v = (17.5 - y) / 12.9
      return (u * u + v * v - 1) ** 3 - u * u * v * v * v <= 0
    },
  },
  // Gota de cabeca para baixo: ponta no alto, cheia embaixo
  gota: {
    nome: 'Gota',
    dentro: (x, y) => {
      const d = Math.abs(x - CX)
      if (y < 0.5 || y > 31.5) return false
      if (y >= 17) return d ** 2 + (y - 17) ** 2 <= 14.4 ** 2
      return d <= 14.4 * Math.sin((Math.PI / 2) * ((y - 0.5) / 16.5)) ** 1.3
    },
  },
}

// ---------------------------------------------------------------------
// Simbolos pixelados 15x15 ('#' = cor do simbolo, 'o' = contorno)
// A metade direita ganha sombra automatica (faceta 16-bit).
// ---------------------------------------------------------------------
export type SimboloId =
  | 'estrela' | 'bola' | 'coroa' | 'ancora' | 'aguia' | 'lobo'
  | 'cruzpatea' | 'sol' | 'engrenagem' | 'galo' | 'pata' | 'tubarao'
  | 'cavalo' | 'touro' | 'raposa' | 'coruja' | 'tucano' | 'peixe'
  | 'tridente' | 'martelo' | 'raio' | 'torre' | 'lua' | 'chave'
  | 'ferradura' | 'louros' | 'araucaria' | 'montanha' | 'taca' | 'bandeira'
  | 'espadas' | 'chama' | 'flordelis' | 'trevo' | 'mandacaru' | 'caravela'
  | 'coracao' | 'diamante' | 'coqueiro' | 'bigorna' | 'capivara' | 'asas'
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
  cruzpatea: {
    nome: 'Cruz Pátea',
    linhas: [
      '..###########..',
      '...#########...',
      '....#######....',
      '#....#####....#',
      '##....###....##',
      '###...###...###',
      '###############',
      '###############',
      '###############',
      '###...###...###',
      '##....###....##',
      '#....#####....#',
      '....#######....',
      '...#########...',
      '..###########..',
    ],
  },
  sol: {
    nome: 'Sol',
    linhas: [
      '.......#.......',
      '.......#.......',
      '..#.........#..',
      '...#.#####.#...',
      '....#######....',
      '...#########...',
      '...#########...',
      '##.#########.##',
      '...#########...',
      '...#########...',
      '....#######....',
      '...#.#####.#...',
      '..#.........#..',
      '.......#.......',
      '.......#.......',
    ],
  },
  engrenagem: {
    nome: 'Engrenagem',
    linhas: [
      '......###......',
      '.......#.......',
      '..##.#####.##..',
      '..###########..',
      '...###ooo###...',
      '..###oo.oo###..',
      '#.##oo...oo##.#',
      '####o.....o####',
      '#.##oo...oo##.#',
      '..###oo.oo###..',
      '...###ooo###...',
      '..###########..',
      '..##.#####.##..',
      '.......#.......',
      '......###......',
    ],
  },
  galo: {
    nome: 'Galo',
    linhas: [
      '..#.#..........',
      '..####......#..',
      '..#o##.....###.',
      '#####.....####.',
      '..###....##.###',
      '..###...##..##.',
      '..####.###.##..',
      '..##########...',
      '..##########...',
      '...########....',
      '....######.....',
      '.....#..#......',
      '.....#..#......',
      '....##..##.....',
      '...............',
    ],
  },
  pata: {
    nome: 'Pata de Onça',
    linhas: [
      '...............',
      '...##.....##...',
      '..####...####..',
      '..####...####..',
      '...##.....##...',
      '.##.........##.',
      '####.......####',
      '####..###..####',
      '.##..#####..##.',
      '....#######....',
      '...#########...',
      '...#########...',
      '...#########...',
      '....###.###....',
      '...............',
    ],
  },
  tubarao: {
    nome: 'Tubarão',
    linhas: [
      '...............',
      '...............',
      '.......#.......',
      '......##.......',
      '.....###.......',
      '....####....##.',
      '..#########.##.',
      '.##o#########..',
      '###############',
      '.oo##########..',
      '..o#o#o####.##.',
      '....######..##.',
      '......##.......',
      '...............',
      '...............',
    ],
  },
  cavalo: {
    nome: 'Cavalo',
    linhas: [
      '.......##......',
      '......####.....',
      '.....######....',
      '....##o#####...',
      '...##########..',
      '..###########..',
      '.####..#######.',
      '.##....#######.',
      '.......#######.',
      '......#######..',
      '.....#######...',
      '....########...',
      '...##########..',
      '..############.',
      '..############.',
    ],
  },
  touro: {
    nome: 'Touro',
    linhas: [
      '#.............#',
      '##...........##',
      '.##.........##.',
      '..###.....###..',
      '...#########...',
      '..###########..',
      '.##o#######o##.',
      '..#oo#####oo#..',
      '...#########...',
      '...#########...',
      '....#######....',
      '....#o###o#....',
      '....##ooo##....',
      '.....#####.....',
      '...............',
    ],
  },
  raposa: {
    nome: 'Raposa',
    linhas: [
      '.#...........#.',
      '.##.........##.',
      '.###.......###.',
      '.#o##.....##o#.',
      '.#oo#######oo#.',
      '.#############.',
      '###oo#####oo###',
      '.#############.',
      '..###########..',
      '...#########...',
      '....###o###....',
      '.....##o##.....',
      '......#o#......',
      '.......#.......',
      '...............',
    ],
  },
  coruja: {
    nome: 'Coruja',
    linhas: [
      '.#...........#.',
      '.##.........##.',
      '.#############.',
      '##ooo#####ooo##',
      '#o###o###o###o#',
      '#o#o#o###o#o#o#',
      '#o###o###o###o#',
      '##ooo##o##ooo##',
      '.#####ooo#####.',
      '.######o######.',
      '..#####o#####..',
      '..####o#o####..',
      '...##o###o##...',
      '....#######....',
      '...#.#...#.#...',
    ],
  },
  tucano: {
    nome: 'Tucano',
    linhas: [
      '...............',
      '..........###..',
      '.........#####.',
      '....#####o####.',
      '.###########o#.',
      '#########o####.',
      '.######..######',
      '.........######',
      '.........######',
      '........#######',
      '........######.',
      '.........####..',
      '..........###..',
      '..........#.#..',
      '.........##.##.',
    ],
  },
  peixe: {
    nome: 'Peixe',
    linhas: [
      '...............',
      '...............',
      '...............',
      '.....####......',
      '...#######...#.',
      '..#########.##.',
      '.#o###o#######.',
      '############...',
      '.#####o#######.',
      '..#########.##.',
      '...#######...#.',
      '.....####......',
      '...............',
      '...............',
      '...............',
    ],
  },
  tridente: {
    nome: 'Tridente',
    linhas: [
      '..#....#....#..',
      '.###..###..###.',
      '..#....#....#..',
      '..#....#....#..',
      '..#....#....#..',
      '..##...#...##..',
      '...#########...',
      '....#######....',
      '.......#.......',
      '......###......',
      '......###......',
      '......###......',
      '......###......',
      '......###......',
      '.......#.......',
    ],
  },
  martelo: {
    nome: 'Martelo',
    linhas: [
      '...............',
      '..###########..',
      '.#############.',
      '.#############.',
      '..###########..',
      '......###......',
      '......###......',
      '......###......',
      '......###......',
      '......###......',
      '......###......',
      '......###......',
      '.....#####.....',
      '.....#####.....',
      '...............',
    ],
  },
  raio: {
    nome: 'Raio',
    linhas: [
      '........####...',
      '.......####....',
      '......####.....',
      '.....####......',
      '....####.......',
      '...##########..',
      '..##########...',
      '.......####....',
      '......####.....',
      '.....####......',
      '....###........',
      '...###.........',
      '..##...........',
      '.#.............',
      '...............',
    ],
  },
  torre: {
    nome: 'Torre',
    linhas: [
      '..##.##.##.##..',
      '..###########..',
      '..###########..',
      '...#########...',
      '...####o####...',
      '...####o####...',
      '...#########...',
      '...#########...',
      '...#########...',
      '...#########...',
      '..###########..',
      '..####ooo####..',
      '.####ooooo####.',
      '.####ooooo####.',
      '.#############.',
    ],
  },
  lua: {
    nome: 'Lua e Estrela',
    linhas: [
      '.....#####.....',
      '...#####.......',
      '..####.........',
      '.####......#...',
      '.###......###..',
      '####.......#...',
      '####...........',
      '####...........',
      '####...........',
      '.###...........',
      '.####..........',
      '..####.........',
      '...#####.......',
      '.....#####.....',
      '...............',
    ],
  },
  chave: {
    nome: 'Chave',
    linhas: [
      '.....#####.....',
      '....##ooo##....',
      '....#o...o#....',
      '....##ooo##....',
      '.....#####.....',
      '......###......',
      '......###......',
      '......###......',
      '......#####....',
      '......###......',
      '......####.....',
      '......###......',
      '......#####....',
      '......###......',
      '...............',
    ],
  },
  ferradura: {
    nome: 'Ferradura',
    linhas: [
      '....#######....',
      '..###########..',
      '.####.....####.',
      '.###.......###.',
      '####.......####',
      '#o##.......##o#',
      '###.........###',
      '#o#.........#o#',
      '###.........###',
      '###.........###',
      '#o#.........#o#',
      '###.........###',
      '####.......####',
      '####.......####',
      '...............',
    ],
  },
  louros: {
    nome: 'Ramo de Louros',
    linhas: [
      '...............',
      '.#...........#.',
      '##...........##',
      '.##.........##.',
      '###.........###',
      '.##.........##.',
      '###.........###',
      '.###.......###.',
      '..###.....###..',
      '...####.####...',
      '.....##.##.....',
      '......#.#......',
      '.....##.##.....',
      '...............',
      '...............',
    ],
  },
  araucaria: {
    nome: 'Araucária',
    linhas: [
      '#.............#',
      '##..#.....#..##',
      '###.##...##.###',
      '###.###.###.###',
      '###############',
      '.#############.',
      '..###########..',
      '....#######....',
      '......###......',
      '......###......',
      '......###......',
      '......###......',
      '.....#####.....',
      '...............',
      '...............',
    ],
  },
  montanha: {
    nome: 'Montanha',
    linhas: [
      '...............',
      '.......#.......',
      '......###......',
      '.....#####.....',
      '....oo#o#oo....',
      '...#########...',
      '..###########..',
      '.#############.',
      '#####.#########',
      '###############',
      '###############',
      '...............',
      '...............',
      '...............',
      '...............',
    ],
  },
  taca: {
    nome: 'Taça',
    linhas: [
      '...#########...',
      '.#.#########.#.',
      '#..#########..#',
      '#..#########..#',
      '.#..#######..#.',
      '..#.#######.#..',
      '....#######....',
      '.....#####.....',
      '......###......',
      '......###......',
      '.....#####.....',
      '....#######....',
      '...#########...',
      '...#########...',
      '...............',
    ],
  },
  bandeira: {
    nome: 'Bandeira',
    linhas: [
      '.#.............',
      '.#.####.....###',
      '.#.############',
      '.#.############',
      '.#.############',
      '.#.############',
      '.#.############',
      '.#.############',
      '.#.....#####...',
      '.#.............',
      '.#.............',
      '###............',
      '...............',
      '...............',
      '...............',
    ],
  },
  espadas: {
    nome: 'Espadas Cruzadas',
    linhas: [
      '#.............#',
      '##...........##',
      '.##.........##.',
      '..##.......##..',
      '...##.....##...',
      '....##...##....',
      '.....##.##.....',
      '......###......',
      '.....##.##.....',
      '..#.##...##.#..',
      '..###.....###..',
      '...#.......#...',
      '..###.....###..',
      '.##.........##.',
      '##...........##',
    ],
  },
  chama: {
    nome: 'Chama',
    linhas: [
      '......#........',
      '......##.......',
      '.....###.......',
      '.....####......',
      '....#####...#..',
      '..#.######..##.',
      '..########.###.',
      '.###########.#.',
      '.#####o#######.',
      '.####ooo######.',
      '.###ooooo#####.',
      '.###oooooo###..',
      '..###oooo####..',
      '...#########...',
      '.....#####.....',
    ],
  },
  flordelis: {
    nome: 'Flor-de-lis',
    linhas: [
      '.......#.......',
      '......###......',
      '.....#####.....',
      '.##..#####..##.',
      '####.#####.####',
      '#..#.#####.#..#',
      '....#######....',
      '.....#####.....',
      '###############',
      '###############',
      '.....#####.....',
      '....##.#.##....',
      '...##..#..##...',
      '..##...#...##..',
      '.......#.......',
    ],
  },
  trevo: {
    nome: 'Trevo',
    linhas: [
      '...####.####...',
      '..#####o#####..',
      '..#####o#####..',
      '..#####o#####..',
      '...####o####...',
      '...ooooooooo...',
      '...####o####...',
      '..#####o#####..',
      '..#####o#####..',
      '..#####o#####..',
      '...####.####...',
      '.......##......',
      '........##.....',
      '.........##....',
      '..........#....',
    ],
  },
  mandacaru: {
    nome: 'Mandacaru',
    linhas: [
      '......###......',
      '......###......',
      '.###..###......',
      '.###..###..###.',
      '.###..###..###.',
      '.###..###..###.',
      '.#########.###.',
      '..########.###.',
      '......########.',
      '......#######..',
      '......###......',
      '......###......',
      '......###......',
      '......###......',
      '...#########...',
    ],
  },
  caravela: {
    nome: 'Caravela',
    linhas: [
      '.......#.......',
      '.......####....',
      '..####.#####...',
      '.#####.######..',
      '.#####.######..',
      '.#####.#######.',
      '..####.######..',
      '.......#.......',
      '###############',
      '.#############.',
      '..###########..',
      '...#########...',
      '...............',
      '.###...###...##',
      '#...###...###..',
    ],
  },
  coracao: {
    nome: 'Coração',
    linhas: [
      '...............',
      '..####...####..',
      '.######.######.',
      '###############',
      '###############',
      '###############',
      '###############',
      '.#############.',
      '..###########..',
      '...#########...',
      '....#######....',
      '.....#####.....',
      '......###......',
      '.......#.......',
      '...............',
    ],
  },
  diamante: {
    nome: 'Diamante',
    linhas: [
      '...............',
      '...............',
      '...#########...',
      '..###o###o###..',
      '.###o#####o###.',
      '###############',
      'ooooooooooooooo',
      '.###o#####o###.',
      '..###o###o###..',
      '...###o#o###...',
      '....###o###....',
      '.....##o##.....',
      '......#o#......',
      '.......#.......',
      '...............',
    ],
  },
  coqueiro: {
    nome: 'Coqueiro',
    linhas: [
      '....###.###....',
      '..#####.#####..',
      '.###..###..###.',
      '##...#####...##',
      '#...##.#.##...#',
      '...##..#..##...',
      '.......#.......',
      '.......##......',
      '.......##......',
      '......##.......',
      '......##.......',
      '......##.......',
      '.......##......',
      '.......##......',
      '...#########...',
    ],
  },
  bigorna: {
    nome: 'Bigorna',
    linhas: [
      '...............',
      '...............',
      '...............',
      '##############.',
      '.#############.',
      '...###########.',
      '.......######..',
      '.......#####...',
      '.......#####...',
      '......#######..',
      '.....#########.',
      '.....#########.',
      '...............',
      '...............',
      '...............',
    ],
  },
  capivara: {
    nome: 'Capivara',
    linhas: [
      '...............',
      '...............',
      '..........##...',
      '.....#########.',
      '...######o#####',
      '..#############',
      '.##############',
      '.#############.',
      '.############..',
      '.###########...',
      '..##.##...##.#.',
      '..##.##...##.#.',
      '...............',
      '...............',
      '...............',
    ],
  },
  asas: {
    nome: 'Asas',
    linhas: [
      '...............',
      '#.............#',
      '##...........##',
      '###.........###',
      '####..###..####',
      '.####.###.####.',
      '.#####ooo#####.',
      '..####ooo####..',
      '..###.###.###..',
      '...##.###.##...',
      '...#..###..#...',
      '......###......',
      '.....#####.....',
      '...............',
      '...............',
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
export type PadraoEscudo =
  | 'liso' | 'listras' | 'metade' | 'diagonal' | 'faixa' | 'xadrez' | 'vertical'
  | 'horizontais' | 'cortado' | 'esquartelado' | 'cruz' | 'aspa' | 'divisa' | 'bordadura' | 'bolinhas'

/** Nomes do fundo do escudo no editor (primaria = fundo, secundaria = faixa ou listra). */
export const NOMES_PADROES_ESCUDO: Record<PadraoEscudo, string> = {
  liso: 'Liso',
  diagonal: 'Faixa diagonal',
  vertical: 'Faixa vertical',
  faixa: 'Faixa horizontal',
  listras: 'Listras',
  metade: 'Metade',
  xadrez: 'Xadrez',
  horizontais: 'Listras horizontais',
  cortado: 'Cortado',
  esquartelado: 'Esquartelado',
  cruz: 'Cruz',
  aspa: 'Aspa (X)',
  divisa: 'Divisa (V)',
  bordadura: 'Bordadura',
  bolinhas: 'Bolinhas',
}

export interface OpcoesEscudo {
  moldura: MolduraId
  padrao: PadraoEscudo
  primaria: number
  secundaria: number
  detalhe: number
  /** Cor da moldura (qualquer cor da PALETA_RETRO; o sorteio usa dourado, amarelo, branco ou prata). */
  anel: number
  /** null = sem simbolo (fundo liso ou faixa a mostra). */
  simbolo: SimboloId | null
  sigla: string
}

// Altura da faixa da sigla (null = sem faixa: forma estreita demais) e do simbolo em cada moldura
// (nas versoes `_limpo` a faixa sai e o simbolo vai para o meio do campo)
const LAYOUT: Record<FormaEscudo, { faixaY: number | null; simboloY: number }> = {
  classico: { faixaY: 4, simboloY: 14 },
  redondo: { faixaY: 4, simboloY: 14 },
  frances: { faixaY: 4, simboloY: 14 },
  ogiva: { faixaY: 6, simboloY: 15 },
  portugues: { faixaY: 5, simboloY: 15 },
  normando: { faixaY: 3, simboloY: 13 },
  samnita: { faixaY: 4, simboloY: 14 },
  renascenca: { faixaY: 5, simboloY: 15 },
  ameado: { faixaY: 7, simboloY: 17 },
  flamula: { faixaY: 3, simboloY: 13 },
  triangulo: { faixaY: null, simboloY: 4 },
  losango: { faixaY: null, simboloY: 8 },
  hexagono: { faixaY: 5, simboloY: 15 },
  oval: { faixaY: 5, simboloY: 15 },
  medalha: { faixaY: 5, simboloY: 15 },
  quadrado: { faixaY: 4, simboloY: 14 },
  coroado: { faixaY: 8, simboloY: 18 },
  ingles: { faixaY: 5, simboloY: 15 },
  distintivo: { faixaY: 4, simboloY: 14 },
  cartela: { faixaY: 5, simboloY: 15 },
  octogono: { faixaY: 5, simboloY: 15 },
  torneio: { faixaY: 4, simboloY: 14 },
  coracao: { faixaY: null, simboloY: 8 },
  gota: { faixaY: null, simboloY: 13 },
}

/** n = distancia ate a borda (4 = bisel, 5 e 6 = primeiros aneis do campo, 99 = miolo). */
function corDoPadraoEscudo(padrao: PadraoEscudo, x: number, y: number, p: number, s: number, n: number): number {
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
    case 'vertical':
      return Math.abs(x - 15.5) <= 3 ? s : p
    case 'xadrez':
      return (Math.floor(x / 5) + Math.floor(y / 5)) % 2 === 0 ? p : s
    case 'horizontais':
      return Math.floor((y - 2) / 4) % 2 === 0 ? p : s
    case 'cortado':
      return y < 16 ? p : s
    case 'esquartelado':
      return x < 16 === y < 16 ? p : s
    case 'cruz':
      return Math.abs(x - 15.5) <= 2.5 || Math.abs(y - 15.5) <= 2.5 ? s : p
    case 'aspa':
      return Math.abs(x - y) <= 2 || Math.abs(x + y - 31) <= 2 ? s : p
    case 'divisa': {
      const v = y - Math.abs(x - 15.5) * 0.9
      return v >= 12 && v < 18 ? s : p
    }
    case 'bordadura':
      return n <= 6 ? s : p
    case 'bolinhas': {
      const linha = Math.floor(y / 5)
      const dx = (x + (linha % 2) * 3) % 6
      return dx >= 1 && dx <= 2 && y % 5 >= 1 && y % 5 <= 2 ? s : p
    }
  }
}

export function gerarEscudo(op: OpcoesEscudo): Escudo {
  const N = TAMANHO_ESCUDO
  const grade = new Array<number>(N * N).fill(TRANSPARENTE)
  const { forma, limpo } = partesDaMoldura(op.moldura)
  const mascara = FORMAS[forma].dentro
  const dentro = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N && mascara(x, y)

  // Distancia (em aneis) ate a borda: 1 contorno, 2-3 aro metalico, 4 bisel, 5-6 beirada do campo (bordadura), 99 miolo
  const nivel = new Array<number>(N * N).fill(0)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (dentro(x, y)) nivel[y * N + x] = 99
  for (let anel = 1; anel <= 6; anel++) {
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
        const base = corDoPadraoEscudo(op.padrao, x, y, op.primaria, op.secundaria, n)
        grade[i] = n === 4 ? (iluminado(x, y) ? luzDe(base) : sombraDe(base)) : base
      }
    }
  }

  const campo = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N && nivel[y * N + x] >= 4
  const layout = LAYOUT[forma]
  const faixaY = limpo ? null : layout.faixaY
  const simboloY = limpo ? simboloNoMeio(campo) : layout.simboloY
  const pintar = (x: number, y: number, cor: number) => {
    if (campo(x, y)) grade[y * N + x] = cor
  }

  // Faixa com a sigla: fita escura com bordas no tom do aro
  if (faixaY !== null) {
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
  }

  // Simbolo com contorno automatico e faceta de sombra na metade direita
  const linhas = op.simbolo === null ? [] : SIMBOLOS[op.simbolo].linhas
  const ox = Math.floor((N - TAMANHO_SIMBOLO) / 2)
  const meio = Math.floor(TAMANHO_SIMBOLO / 2)
  const celula = (sx: number, sy: number) => linhas[sy]?.[sx] ?? '.'
  for (let sy = -1; sy <= TAMANHO_SIMBOLO; sy++) {
    for (let sx = -1; sx <= TAMANHO_SIMBOLO; sx++) {
      const c = celula(sx, sy)
      const x = ox + sx
      const y = simboloY + sy
      if (faixaY !== null && y <= faixaY + 9) continue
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

/** Linha do alto do simbolo 15x15 centrado na altura do campo (molduras sem a faixa da sigla). */
function simboloNoMeio(campo: (x: number, y: number) => boolean): number {
  let cima = TAMANHO_ESCUDO
  let baixo = 0
  for (let y = 0; y < TAMANHO_ESCUDO; y++) {
    if (campo(Math.floor(CX), y) || campo(Math.ceil(CX), y)) {
      cima = Math.min(cima, y)
      baixo = Math.max(baixo, y)
    }
  }
  return Math.round((cima + baixo) / 2 - (TAMANHO_SIMBOLO - 1) / 2)
}

function partesDaMoldura(id: MolduraId): { forma: FormaEscudo; limpo: boolean } {
  return id.endsWith('_limpo') ? { forma: id.slice(0, -'_limpo'.length) as FormaEscudo, limpo: true } : { forma: id as FormaEscudo, limpo: false }
}

/**
 * Todas as molduras do editor (pedido do dono em 2026-12-21): as 24 formas e, depois, a versao sem a
 * faixa da sigla de cada forma que tem faixa (o simbolo desce para o meio do escudo).
 */
export const MOLDURAS = Object.fromEntries([
  ...Object.entries(FORMAS),
  ...(Object.keys(FORMAS) as FormaEscudo[])
    .filter((f) => LAYOUT[f].faixaY !== null)
    .map((f) => [`${f}_limpo`, { nome: `${FORMAS[f].nome} sem faixa`, dentro: FORMAS[f].dentro }]),
]) as Record<MolduraId, { nome: string; dentro: (x: number, y: number) => boolean }>

export const LISTA_MOLDURAS = Object.keys(MOLDURAS) as MolduraId[]
/** Sorteio dos escudos provisorios: so as 4 molduras originais, para os clubes ja gerados nao mudarem (Regra R2). */
const MOLDURAS_DO_SORTEIO: readonly MolduraId[] = ['classico', 'redondo', 'frances', 'ogiva']
export const LISTA_SIMBOLOS = Object.keys(SIMBOLOS) as SimboloId[]
/** Sorteio dos escudos provisorios: so os 6 simbolos originais, para os clubes ja gerados nao mudarem (Regra R2). */
const SIMBOLOS_DO_SORTEIO: readonly SimboloId[] = ['estrela', 'bola', 'coroa', 'ancora', 'aguia', 'lobo']
/** Ordem do editor: os 4 fundos principais primeiro. */
export const LISTA_PADROES_ESCUDO: readonly PadraoEscudo[] = [
  'liso', 'diagonal', 'vertical', 'faixa', 'listras', 'metade', 'xadrez',
  'horizontais', 'cortado', 'esquartelado', 'cruz', 'aspa', 'divisa', 'bordadura', 'bolinhas',
]
/** Sorteio dos escudos provisorios: so os 6 fundos originais, na ordem original (Regra R2). */
const PADROES_DO_SORTEIO: readonly PadraoEscudo[] = ['liso', 'listras', 'metade', 'diagonal', 'faixa', 'xadrez']

/** Cores claras que funcionam como "detalhe" sobre a faixa escura. */
export const CORES_DETALHE_CLARAS: readonly number[] = [1, 8, 9, 3, 15, 21, 23]

/** Sorteia as escolhas de um escudo (forma, fundo, moldura, simbolo) a partir das cores do clube. */
export function sortearOpcoesEscudo(rng: Rng, primaria: number, secundaria: number, detalhe: number, sigla: string): OpcoesEscudo {
  return {
    moldura: rng.escolher(MOLDURAS_DO_SORTEIO),
    padrao: rng.escolher(PADROES_DO_SORTEIO),
    primaria,
    secundaria,
    detalhe,
    anel: rng.escolher([9, 9, 8, 1, 3]),
    simbolo: rng.escolher(SIMBOLOS_DO_SORTEIO),
    sigla,
  }
}

/** Sorteia um escudo completo a partir das cores (indices da paleta) do clube. */
export function sortearEscudo(rng: Rng, primaria: number, secundaria: number, detalhe: number, sigla: string): Escudo {
  return gerarEscudo(sortearOpcoesEscudo(rng, primaria, secundaria, detalhe, sigla))
}
