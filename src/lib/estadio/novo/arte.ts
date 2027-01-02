// Motor novo dos estadios (3D em pixel art, 480x270): pecas comuns das 3 vistas.
import { ajustarCor, hexParaRgb } from '../../paleta'
import type { Tela } from '../tela'

export const W = 480
/** Tamanho nativo dos desenhos do motor novo. */
export const LARGURA_NOVO = W
export const H = 270
export const ALTURA_NOVO = H

/** Ruído determinístico 0..1 por coordenadas inteiras. */
export function ru(a: number, b: number, c = 0): number {
  let n = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1274126177)) | 0
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

export function misturar(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexParaRgb(a)
  const [r2, g2, b2] = hexParaRgb(b)
  const f = (x: number, y: number) => Math.round(x + (y - x) * Math.max(0, Math.min(1, t))).toString(16).padStart(2, '0')
  return `#${f(r1, r2)}${f(g1, g2)}${f(b1, b2)}`
}

export const escurecer = (c: string, f: number) => ajustarCor(c, -f)
export const clarear = (c: string, f: number) => ajustarCor(c, f)

/** Céu em faixas com pontilhado de 2 linhas entre elas (sem gradiente liso: pixel art). */
export function ceu(t: Tela, yFim: number, faixas: readonly string[]) {
  const h = yFim / faixas.length
  for (let y = 0; y < yFim; y++) {
    const k = Math.min(faixas.length - 1, Math.floor(y / h))
    const dentro = y - k * h
    for (let x = 0; x < t.largura; x++) {
      let c = faixas[k]!
      if (k + 1 < faixas.length && dentro > h - 2 && (x + y) % 2 === 0) c = faixas[k + 1]!
      t.px(x, y, c)
    }
  }
}

/** Nuvem cúmulo: bolhas com topo claro e base sombreada. */
export function nuvem(t: Tela, cx: number, cy: number, larg: number) {
  const bolhas: Array<[number, number, number]> = []
  const n = Math.max(3, Math.round(larg / 9))
  for (let i = 0; i < n; i++) {
    const fx = i / (n - 1)
    const r = larg * (0.16 + 0.12 * Math.sin(fx * Math.PI)) * (0.85 + ru(cx, i) * 0.3)
    bolhas.push([cx - larg / 2 + fx * larg, cy - r * 0.35, r])
  }
  for (const [x, y, r] of bolhas) t.elipse(x, y + 1.5, r, r * 0.62, '#c6d6e6')
  for (const [x, y, r] of bolhas) t.elipse(x, y, r, r * 0.6, '#f4f8fb')
  for (const [x, y, r] of bolhas) t.elipse(x - r * 0.25, y - r * 0.2, r * 0.55, r * 0.32, '#ffffff')
  t.ret(cx - larg / 2 - 2, cy, larg + 4, 2, '#dbe6f0')
}

/** Serra do Curral: crista longa com as cicatrizes da mineração em degraus. */
export function serraDoCurral(t: Tela, base: number, topo: number, x0 = 0, x1 = W, cavas = true) {
  const cristaLonge = (x: number) => topo + 5 + 4 * Math.sin(x * 0.011 + 0.7) + 2.2 * Math.sin(x * 0.037 + 2) + Math.sin(x * 0.13)
  const crista = (x: number) => topo + 11 + 5 * Math.sin(x * 0.009 + 2.4) + 2.5 * Math.sin(x * 0.029 + 0.3) + 1.2 * Math.sin(x * 0.09 + 1)
  for (let x = x0; x < x1; x++) {
    const yl = Math.round(cristaLonge(x))
    for (let y = yl; y < base; y++) t.px(x, y, y === yl ? '#b3c2d2' : (x + y) % 7 === 0 ? '#93a7bb' : '#9fb1c4')
  }
  for (let x = x0; x < x1; x++) {
    const yc = Math.round(crista(x))
    for (let y = yc; y < base; y++) {
      let c = (y - yc) < 2 ? '#8aa593' : '#7a977f'
      if ((x * 3 + y * 5) % 11 === 0) c = '#6f8c75'
      // Cava da mineração: mancha ferrugem irregular em degraus, descendo da crista
      if (cavas) for (const [cx, larg] of [[x0 + (x1 - x0) * 0.24, (x1 - x0) * 0.05], [x0 + (x1 - x0) * 0.7, (x1 - x0) * 0.03]] as const) {
        const dx = Math.abs(x - cx) / larg
        const fundo = yc + 3 + (base - yc) * 0.55 * Math.max(0, 1 - dx * dx) + 2 * Math.sin(x * 0.7)
        if (dx < 1 && y > yc + 4 + dx * 4 && y < fundo) c = (y - yc) % 3 === 0 ? '#8f7a5e' : (x + y) % 5 === 0 ? '#b49c78' : '#a38b69'
      }
      t.px(x, y, c)
    }
  }
}

/** Prédios baixos de BH no horizonte (tons claros, janelas em pontos). */
export function skyline(t: Tela, base: number, x0: number, x1: number, alt: number, semente: number) {
  let x = x0
  let i = 0
  while (x < x1) {
    const w = 5 + Math.floor(ru(semente, i) * 8)
    const h = Math.round(alt * (0.3 + ru(semente, i, 1) * 0.7))
    const cor = ['#d9dee4', '#c9d0d8', '#e3ddd2', '#cfd6cf'][Math.floor(ru(semente, i, 2) * 4)]!
    t.ret(x, base - h, w, h, cor)
    t.ret(x + w - 1, base - h, 1, h, escurecer(cor, 0.18))
    for (let yy = base - h + 2; yy < base - 1; yy += 2) for (let xx = x + 1; xx < x + w - 2; xx += 2) t.px(xx, yy, escurecer(cor, 0.22))
    x += w + (ru(semente, i, 3) < 0.3 ? 2 : 0)
    i++
  }
}

/** Árvore de copa redonda (vista de lado ou de cima), com luz no alto à esquerda. */
export function arvore(t: Tela, x: number, y: number, r: number, cor: string, tronco = true) {
  if (tronco) t.ret(x - 0.5, y, 2, Math.max(2, r * 0.8), '#6b4a2e')
  t.elipse(x + 1, y - r * 0.55 + 1, r, r * 0.85, escurecer(cor, 0.28))
  t.elipse(x, y - r * 0.6, r, r * 0.82, cor)
  t.elipse(x - r * 0.3, y - r * 0.85, r * 0.5, r * 0.4, clarear(cor, 0.18))
  for (let i = 0; i < r * 2; i++) {
    const a = ru(x, y, i) * Math.PI * 2
    const d = ru(y, x, i) * r * 0.8
    t.px(x + Math.cos(a) * d, y - r * 0.6 + Math.sin(a) * d * 0.8, escurecer(cor, 0.15))
  }
}

/** Ipê amarelo florido (marca de BH no inverno). */
export function ipe(t: Tela, x: number, y: number, r: number) {
  t.ret(x, y - 1, 1, r + 1, '#6b4a2e')
  t.linha(x, y - 1, x - r * 0.6, y - r * 0.6, '#6b4a2e')
  t.linha(x, y - 1, x + r * 0.6, y - r * 0.7, '#6b4a2e')
  t.elipse(x + 1, y - r * 0.9 + 1, r, r * 0.7, '#c99a10')
  t.elipse(x, y - r * 0.95, r, r * 0.68, '#f2c42a')
  t.elipse(x - r * 0.3, y - r * 1.15, r * 0.5, r * 0.32, '#ffe27a')
}

export const PELES = ['#f0d0a8', '#d8a878', '#b07a50', '#80502e', '#5a3820']

/** Torcedor de 1 pixel de cabeça e 1-2 de camisa: cor da camisa pela cor do clube. */
export function corCamisa(cores: readonly string[], v: number): string {
  if (v < 0.6) return cores[0]!
  if (v < 0.85) return cores[1]!
  return cores[2]!
}
