// Animacao do aperto de maos que sela o contrato do tecnico (pedido do dono em 2026-12-15):
// tela cheia, dois bracos entram pelos lados, as maos se encontram, se apertam e balancam.
// O braco da esquerda veste a manga do clube (cor principal do uniforme titular); o da direita,
// a roupa do tecnico do arquetipo escolhido. Desenho original por primitivas, 128x72 pixels,
// ampliado so em escala inteira (Regra R1.2). Funcao pura: o mesmo instante sai sempre igual.
import type { Arquetipo, Uniforme } from '../tipos/dominio'
import { ajustarCor } from './paleta'
import { CORES_TECNICO, PELES, type Pele, type Tecido } from './retratoArquetipo'

export const LARGURA_APERTO = 128
export const ALTURA_APERTO = 72
const L = LARGURA_APERTO
const A = ALTURA_APERTO

/** Linha do tempo, em segundos. */
export const TEMPOS_APERTO = {
  /** Os bracos chegam (as maos abertas se aproximam). */
  chegada: 0.55,
  /** As maos se fecham no aperto. */
  encontro: 0.7,
  /** Fim das balancadas (3 vaivens). */
  balanco: 1.8,
  /** Fim da animacao (a tela some depois disso). */
  total: 3.6,
} as const

export type FaseAperto = 'chegando' | 'apertando' | 'balancando' | 'assinado'

export interface CoresAperto {
  mangaClube: Tecido
  punhoClube: string
  peleClube: Pele
  mangaTecnico: Tecido
  peleTecnico: Pele
}

const CONTORNO = '#14121a'
const PUNHO = '#f4f4fa'
const PUNHO_SOMBRA = '#c8cad8'
const RAIO_A = '#2a2650'
const RAIO_B = '#342e64'

/** Onde os pulsos param e a altura do aperto. */
const PULSO_ESQ = 44
const PULSO_DIR = 84
const ALTURA_PULSO = 40
/** Os bracos descem dos lados ate o aperto. */
const INCLINACAO = 0.25
const MEIA_GROSSURA = 9

export function faseDoAperto(t: number): FaseAperto {
  if (t < TEMPOS_APERTO.chegada) return 'chegando'
  if (t < TEMPOS_APERTO.encontro) return 'apertando'
  if (t < TEMPOS_APERTO.balanco) return 'balancando'
  return 'assinado'
}

/** Deslocamento vertical das maos nas balancadas (3 vaivens que vao diminuindo). */
export function balancoDoAperto(t: number): number {
  if (t < TEMPOS_APERTO.encontro || t >= TEMPOS_APERTO.balanco) return 0
  const p = (t - TEMPOS_APERTO.encontro) / (TEMPOS_APERTO.balanco - TEMPOS_APERTO.encontro)
  return Math.round(Math.sin(p * Math.PI * 6) * 4 * (1 - p * 0.5))
}

/** Quantos pixels os pulsos ainda estao longe do ponto de encontro (0 = chegaram). */
function distanciaDaChegada(t: number): number {
  if (t >= TEMPOS_APERTO.chegada) return 0
  const p = Math.max(0, t) / TEMPOS_APERTO.chegada
  const suave = 1 - (1 - p) ** 3
  return Math.round((1 - suave) * 76)
}

type Grade = Array<string | null>

function criarGrade() {
  const grade: Grade = new Array(L * A).fill(null)
  const px = (x: number, y: number, cor: string) => {
    if (x >= 0 && y >= 0 && x < L && y < A) grade[y * L + x] = cor
  }
  const ret = (x0: number, y0: number, x1: number, y1: number, cor: string) => {
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) px(x, y, cor)
  }
  /** Retangulo de cantos arredondados com luz em cima e sombra embaixo. */
  const bloco = (x0: number, y0: number, x1: number, y1: number, pele: Pele) => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const canto = (x === x0 || x === x1) && (y === y0 || y === y1)
        if (canto) continue
        px(x, y, y <= y0 + 1 ? pele.luz : y >= y1 - 1 ? pele.sombra : pele.base)
      }
    }
  }
  return { grade, px, ret, bloco }
}

type Desenho = ReturnType<typeof criarGrade>

/** Manga de um braco: do lado da tela ate o pulso, descendo, com punho branco na ponta. */
function braco(d: Desenho, lado: 'esq' | 'dir', pulso: number, dy: number, manga: Tecido, faixa: string | null) {
  const inicio = lado === 'esq' ? -2 : L + 1
  const passo = lado === 'esq' ? 1 : -1
  for (let x = inicio; lado === 'esq' ? x <= pulso : x >= pulso; x += passo) {
    const longe = Math.abs(pulso - x)
    // o ombro fica parado fora da tela: o balanco so mexe perto da mao
    const desloca = Math.round(dy * Math.max(0, 1 - longe / 60))
    const cy = Math.round(ALTURA_PULSO - longe * INCLINACAO) + desloca
    for (let y = cy - MEIA_GROSSURA; y <= cy + MEIA_GROSSURA; y++) {
      const rel = y - cy
      let cor = rel <= -MEIA_GROSSURA + 1 ? manga.luz : rel >= MEIA_GROSSURA - 2 ? manga.sombra : manga.base
      if (longe <= 2) cor = rel >= MEIA_GROSSURA - 2 ? PUNHO_SOMBRA : PUNHO
      else if (faixa && longe >= 4 && longe <= 5) cor = faixa
      d.px(x, y, cor)
    }
  }
}

/** Mao aberta chegando para o aperto (polegar para cima, dedos esticados para o centro). */
function maoAberta(d: Desenho, lado: 'esq' | 'dir', pulso: number, dy: number, pele: Pele) {
  const s = lado === 'esq' ? 1 : -1
  const y = ALTURA_PULSO + dy
  const xa = pulso + s
  const xb = pulso + s * 17
  d.bloco(Math.min(xa, xb), y - 7, Math.max(xa, xb), y + 7, pele)
  // polegar para cima, um pouco inclinado para o centro
  d.ret(pulso + s * 4, y - 12, pulso + s * 9, y - 7, pele.base)
  d.ret(pulso + s * 5, y - 13, pulso + s * 9, y - 13, pele.base)
  d.ret(pulso + s * 4, y - 12, pulso + s * 4, y - 8, s > 0 ? pele.luz : pele.sombra)
  d.ret(pulso + s * 6, y - 13, pulso + s * 8, y - 13, '#f0d8c4') // unha
  // separacao dos 4 dedos
  for (const fy of [y - 3, y + 1, y + 5]) d.ret(pulso + s * 9, fy, pulso + s * 17, fy, pele.sombra)
  d.ret(pulso + s * 8, y - 6, pulso + s * 8, y + 6, pele.sombra) // dobra da palma
}

/** As duas maos fechadas no aperto: o polegar do clube por cima, os dedos do tecnico abracando. */
function maosApertadas(d: Desenho, dy: number, clube: Pele, tecnico: Pele) {
  const cy = ALTURA_PULSO + dy
  // corpo da mao do clube (vem da esquerda)
  d.bloco(PULSO_ESQ + 1, cy - 8, 70, cy + 6, clube)
  // costas da mao do tecnico (vem da direita), por tras do polegar do clube
  d.bloco(58, cy - 11, PULSO_DIR - 1, cy + 3, tecnico)
  d.ret(60, cy - 10, PULSO_DIR - 2, cy - 10, tecnico.luz)
  d.ret(76, cy - 6, 80, cy - 6, tecnico.sombra) // tendoes nas costas da mao
  d.ret(76, cy - 3, 80, cy - 3, tecnico.sombra)
  // polegar do clube deitado por cima da mao do tecnico
  d.ret(PULSO_ESQ + 3, cy - 13, 68, cy - 9, clube.base)
  d.ret(PULSO_ESQ + 3, cy - 13, 67, cy - 13, clube.luz)
  d.ret(PULSO_ESQ + 3, cy - 9, 68, cy - 9, clube.sombra)
  d.ret(69, cy - 12, 70, cy - 10, clube.base) // ponta arredondada
  d.ret(66, cy - 12, 68, cy - 12, '#f0d8c4') // unha
  // dedos do tecnico abracando a mao do clube por baixo: 4 dedos em escadinha
  for (let i = 0; i < 4; i++) {
    const fy = cy - 1 + i * 4
    const x1 = 78 - i * 2
    const x0 = 55 + i * 3
    d.ret(x0, fy, x1, fy + 3, tecnico.base)
    d.ret(x0, fy, x1, fy, tecnico.luz)
    d.ret(x0, fy + 3, x1, fy + 3, tecnico.funda)
    d.ret(x0 - 1, fy + 1, x0 - 1, fy + 2, tecnico.base) // ponta arredondada do dedo
    d.px(x0, fy + 1, '#f0d8c4') // unha
    d.px(x0, fy + 2, '#e0c0a8')
  }
  // pulsos: dobras da mao saindo do punho
  d.ret(PULSO_ESQ + 2, cy - 6, PULSO_ESQ + 2, cy + 7, clube.sombra)
  d.ret(PULSO_DIR - 2, cy - 9, PULSO_DIR - 2, cy + 1, tecnico.sombra)
}

function contornar(grade: Grade): Grade {
  const final = [...grade]
  for (let y = 0; y < A; y++) {
    for (let x = 0; x < L; x++) {
      if (grade[y * L + x]) continue
      const vizinho = [
        [x - 1, y],
        [x + 1, y],
        [x, y - 1],
        [x, y + 1],
      ].some(([vx, vy]) => vx >= 0 && vy >= 0 && vx < L && vy < A && grade[vy * L + vx])
      if (vizinho) final[y * L + x] = CONTORNO
    }
  }
  return final
}

/** Estrelinhas douradas piscando em volta do aperto depois de assinado. */
export function estrelasDoAperto(t: number): Array<{ x: number; y: number }> {
  if (t < TEMPOS_APERTO.balanco) return []
  const estrelas: Array<{ x: number; y: number }> = []
  for (let i = 0; i < 10; i++) {
    if ((Math.floor(t * 7) + i) % 3 === 0) continue
    const ang = (i / 10) * Math.PI * 2 + 0.3
    const raio = 1 + (i % 2) * 0.18
    estrelas.push({ x: Math.round(64 + Math.cos(ang) * 44 * raio), y: Math.round(ALTURA_PULSO - 4 + Math.sin(ang) * 22 * raio) })
  }
  return estrelas.filter((e) => e.x >= 2 && e.y >= 2 && e.x < L - 2 && e.y < A - 2)
}

function hexParaRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** RGBA 128x72 do instante t (segundos desde o inicio). */
export function quadroDoAperto(t: number, cores: CoresAperto): Uint8ClampedArray<ArrayBuffer> {
  const d = criarGrade()
  const fase = faseDoAperto(t)
  const dy = balancoDoAperto(t)
  const longe = distanciaDaChegada(t)
  const pulsoEsq = PULSO_ESQ - longe
  const pulsoDir = PULSO_DIR + longe

  braco(d, 'esq', pulsoEsq, dy, cores.mangaClube, cores.punhoClube)
  braco(d, 'dir', pulsoDir, dy, cores.mangaTecnico, null)
  if (fase === 'chegando') {
    maoAberta(d, 'esq', pulsoEsq, 0, cores.peleClube)
    maoAberta(d, 'dir', pulsoDir, 0, cores.peleTecnico)
  } else {
    maosApertadas(d, dy, cores.peleClube, cores.peleTecnico)
  }
  const objetos = contornar(d.grade)

  // efeitos por cima: clarao no encontro, risquinhos do balanco e estrelas no fim
  const efeitos: Array<{ x: number; y: number; cor: string }> = []
  if (fase === 'apertando') {
    for (const [ax, ay] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      for (let k = 22; k <= 27; k++) efeitos.push({ x: 64 + ax * k, y: ALTURA_PULSO - 2 + ay * Math.round(k * 0.6), cor: '#fff8d0' })
    }
  }
  if (fase === 'balancando' && dy !== 0) {
    const y = dy < 0 ? ALTURA_PULSO + 18 : ALTURA_PULSO - 20
    for (const x0 of [58, 67]) {
      efeitos.push({ x: x0, y, cor: PUNHO }, { x: x0 + 1, y: y - 1, cor: PUNHO }, { x: x0 + 2, y: y - 1, cor: PUNHO }, { x: x0 + 3, y, cor: PUNHO })
    }
  }
  for (const e of estrelasDoAperto(t)) {
    efeitos.push({ x: e.x, y: e.y, cor: '#fff8d0' })
    for (const [vx, vy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) efeitos.push({ x: e.x + vx, y: e.y + vy, cor: '#f8d030' })
  }

  const dados = new Uint8ClampedArray(new ArrayBuffer(L * A * 4))
  const giro = t * 0.35
  for (let y = 0; y < A; y++) {
    for (let x = 0; x < L; x++) {
      const i = y * L + x
      let cor = objetos[i]
      if (!cor) {
        // raios de sol girando devagar atras do aperto
        const ang = Math.atan2((y - ALTURA_PULSO) * 1.6, x - 64) + giro
        const fatia = Math.floor(((ang / (Math.PI * 2)) % 1 + 1) * 16) % 2
        cor = fatia ? RAIO_A : RAIO_B
      }
      const [r, g, b] = hexParaRgb(cor)
      dados.set([r, g, b, 255], i * 4)
    }
  }
  for (const e of efeitos) {
    if (e.x < 0 || e.y < 0 || e.x >= L || e.y >= A) continue
    const [r, g, b] = hexParaRgb(e.cor)
    dados.set([r, g, b, 255], (e.y * L + e.x) * 4)
  }
  return dados
}

/**
 * Cores do aperto: a manga do clube na cor principal do uniforme titular (punho na cor de
 * detalhes) e a roupa do tecnico escolhido. As peles sao sempre diferentes, para as duas maos
 * nao virarem uma mancha so.
 */
export function coresDoAperto(arquetipo: Arquetipo, uniforme: Pick<Uniforme, 'cores'>): CoresAperto {
  const tecnico = CORES_TECNICO[arquetipo]
  const principal = uniforme.cores[0]
  const detalhe = uniforme.cores[2] === principal ? uniforme.cores[1] : uniforme.cores[2]
  return {
    mangaClube: { base: principal, luz: ajustarCor(principal, 0.25), sombra: ajustarCor(principal, -0.3) },
    punhoClube: detalhe,
    peleClube: tecnico.pele === PELES.clara ? PELES.morena : PELES.clara,
    mangaTecnico: tecnico.roupa,
    peleTecnico: tecnico.pele,
  }
}
