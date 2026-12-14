// Ilustracao pixel art do estadio (320x180 nativo, ampliado por CSS em escala inteira).
// Muda conforme os niveis dos 4 setores. Desenho 100% deterministico (sem Math.random).
import { useMemo } from 'react'
import { ajustarCor, hexParaRgb } from '../lib/paleta'
import { criarRng, hashSeed, type Rng } from '../lib/prng'
import type { NivelEstadio, Uniforme } from '../tipos/dominio'
import { CanvasPixel } from './CanvasPixel'

const L = 320
const A = 180
const HORIZONTE = 44
const BASE_ARQ = 92 // linha onde a arquibancada encosta nas placas
const CAMPO_TOPO = 98
const CAMPO_BASE = 176

/** Buffer RGBA simples com cache de cores para desenhar pixel a pixel. */
class Tela {
  readonly dados = new Uint8ClampedArray(new ArrayBuffer(L * A * 4))
  private cache = new Map<string, [number, number, number]>()

  px(x: number, y: number, cor: string) {
    x = Math.round(x)
    y = Math.round(y)
    if (x < 0 || y < 0 || x >= L || y >= A) return
    let rgb = this.cache.get(cor)
    if (!rgb) {
      rgb = hexParaRgb(cor)
      this.cache.set(cor, rgb)
    }
    const i = (y * L + x) * 4
    this.dados[i] = rgb[0]
    this.dados[i + 1] = rgb[1]
    this.dados[i + 2] = rgb[2]
    this.dados[i + 3] = 255
  }

  ret(x: number, y: number, w: number, h: number, cor: string) {
    const x0 = Math.round(x)
    const y0 = Math.round(y)
    for (let yy = y0; yy < y0 + Math.round(h); yy++) for (let xx = x0; xx < x0 + Math.round(w); xx++) this.px(xx, yy, cor)
  }

  /** Retangulo com pontilhado (dithering) entre duas cores. */
  pontilhado(x: number, y: number, w: number, h: number, a: string, b: string) {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.px(xx, yy, (xx + yy) % 2 === 0 ? a : b)
  }
}

// Perspectiva do campo: (u = comprimento 0..1, v = profundidade 0..1) -> pixel
const projetar = (u: number, v: number): [number, number] => {
  const y = CAMPO_TOPO + 2 + (CAMPO_BASE - CAMPO_TOPO - 6) * v
  const esq = 42 - 34 * v
  const dir = 278 + 34 * v
  return [esq + (dir - esq) * u, y]
}

function linhaCampo(t: Tela, u0: number, v0: number, u1: number, v1: number, cor: string) {
  const [x0, y0] = projetar(u0, v0)
  const [x1, y1] = projetar(u1, v1)
  const passos = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) + 1
  for (let i = 0; i <= passos; i++) {
    const k = i / passos
    const [x, y] = projetar(u0 + (u1 - u0) * k, v0 + (v1 - v0) * k)
    t.px(Math.floor(x), Math.floor(y), cor)
  }
}

function desenharCeu(t: Tela, rng: Rng) {
  const faixas = ['#3a78d0', '#4a8ad8', '#5aa0e0', '#70b8f0', '#98d0f8']
  const altura = Math.ceil(HORIZONTE / faixas.length)
  faixas.forEach((cor, i) => {
    t.ret(0, i * altura, L, altura, cor)
    if (i > 0) t.pontilhado(0, i * altura, L, 2, cor, faixas[i - 1])
  })
  // Nuvens com sombra embaixo
  for (const [cx, cy, w] of [[46, 10, 30], [196, 6, 22], [270, 16, 36], [120, 20, 18]] as const) {
    t.ret(cx, cy + 2, w, 4, '#f4f4f4')
    t.ret(cx + 4, cy, w - 10, 2, '#f4f4f4')
    t.ret(cx + 8, cy - 2, w / 3, 2, '#f4f4f4')
    t.ret(cx + 2, cy + 6, w - 4, 1, '#c8d8e8')
  }
  // Sol
  t.ret(292, 4, 10, 10, '#f8e070')
  t.ret(290, 6, 14, 6, '#f8e070')
  t.ret(294, 5, 4, 3, '#fff8c0')
  rng.proximo()
}

function desenharFundo(t: Tela, rng: Rng) {
  // Morros distantes
  for (let x = 0; x < L; x++) {
    const h1 = Math.round(8 + Math.sin(x / 23) * 4 + Math.sin(x / 9) * 2)
    for (let y = HORIZONTE - h1; y < HORIZONTE; y++) t.px(x, y, y === HORIZONTE - h1 ? '#7ab09a' : '#5a9a7a')
  }
  // Terreno entre o horizonte e o estadio
  t.ret(0, HORIZONTE, L, BASE_ARQ - HORIZONTE, '#4a8a44')
  t.pontilhado(0, HORIZONTE, L, 2, '#4a8a44', '#5a9a7a')
  for (let y = HORIZONTE + 6; y < BASE_ARQ; y += 7) t.ret(0, y, L, 1, '#3f7a3a')
  // Arvores
  for (let i = 0; i < 26; i++) {
    const x = rng.inteiro(0, L - 8)
    const y = rng.inteiro(HORIZONTE + 2, BASE_ARQ - 12)
    t.ret(x + 3, y + 6, 2, 4, '#6a4020')
    t.ret(x, y + 2, 8, 5, '#2a6a30')
    t.ret(x + 1, y, 6, 2, '#2a6a30')
    t.ret(x + 1, y + 1, 3, 2, '#3f8a40')
    t.ret(x + 5, y + 4, 3, 3, '#1f5226')
  }
}

function desenharCT(t: Tela, nivel: number, uniforme: Uniforme) {
  const base = HORIZONTE + 1
  const larg = [0, 14, 22, 30, 38, 46][nivel]
  const alt = [0, 7, 10, 13, 16, 20][nivel]
  const x = 10
  const parede = nivel <= 2 ? '#c8a878' : '#d8d8e0'
  t.ret(x, base - alt, larg, alt, parede)
  t.ret(x + larg - 4, base - alt, 4, alt, ajustarCor(parede, -0.2))
  // Telhado
  if (nivel <= 2) {
    for (let i = 0; i < 3; i++) t.ret(x - 1 + i, base - alt - 3 + i, larg + 2 - i * 2, 1, '#8a3a20')
  } else {
    t.ret(x - 1, base - alt - 2, larg + 2, 2, '#3a3f5a')
    t.ret(x, base - alt + 2, larg, 2, uniforme.cores[0])
  }
  // Janelas
  for (let wy = base - alt + (nivel <= 2 ? 2 : 5); wy < base - 3; wy += 4) {
    for (let wx = x + 2; wx < x + larg - 4; wx += 4) t.ret(wx, wy, 2, 2, nivel >= 4 ? '#98d0f8' : '#3a3f5a')
  }
  t.ret(x + 3, base - 4, 3, 4, '#6a4020') // porta
  if (nivel >= 3) {
    // mastro com bandeira do clube
    t.ret(x + larg + 3, base - alt - 10, 1, alt + 10, '#c8c8d0')
    t.ret(x + larg + 4, base - alt - 10, 6, 2, uniforme.cores[0])
    t.ret(x + larg + 4, base - alt - 8, 6, 2, uniforme.cores[1])
  }
  if (nivel >= 4) {
    // campo de treino ao lado
    t.ret(x + larg + 12, base - 5, 26, 5, '#38b048')
    t.ret(x + larg + 12, base - 5, 26, 1, '#f4f4f4')
    t.ret(x + larg + 24, base - 5, 1, 5, '#f4f4f4')
  }
}

const PELES = ['#e8c898', '#c89070', '#a06a48', '#6a4020', '#f0d8b0']

function fileira(
  t: Tela,
  rng: Rng,
  y: number,
  x0: number,
  x1: number,
  madeira: boolean,
  densidade: number,
  uniforme: Uniforme,
) {
  const assento = madeira ? '#9a6a38' : '#b8b8c4'
  const degrau = madeira ? '#6a4020' : '#8a8a9a'
  const sombra = madeira ? '#4a2a14' : '#6a6a7a'
  t.ret(x0, y, x1 - x0, 1, assento)
  t.ret(x0, y + 1, x1 - x0, 1, degrau)
  t.ret(x0, y + 2, x1 - x0, 1, sombra)
  for (let x = x0 + 1; x < x1 - 1; x += 3) {
    if ((x - x0) % 40 < 3) {
      t.ret(x, y, 2, 3, madeira ? '#b07a44' : '#d0d0d8') // escadaria
      continue
    }
    if (!rng.chance(densidade)) continue
    const corpo = rng.chance(0.65) ? uniforme.cores[0] : rng.chance(0.7) ? uniforme.cores[1] : uniforme.cores[2]
    t.px(x, y - 1, rng.escolher(PELES))
    t.ret(x, y, 2, 2, corpo)
    if (rng.chance(0.12)) t.px(x + 1, y - 2, corpo) // braco levantado
  }
}

function desenharArquibancada(t: Tela, rng: Rng, nivel: number, uniforme: Uniforme): { topo: number; x0: number; x1: number } {
  const madeira = nivel === 1
  const [x0, x1] = nivel === 1 ? [96, 224] : nivel === 2 ? [48, 272] : [0, L]
  const fileirasBaixo = [0, 5, 7, 10, 9, 9][nivel]
  const densidade = [0, 0.35, 0.5, 0.65, 0.8, 0.93][nivel]
  if (nivel <= 2) {
    // campo municipal: muro de alvenaria com alambrado em volta
    for (let x = 0; x < L; x += 2) {
      for (let yy = BASE_ARQ - 16; yy < BASE_ARQ - 6; yy++) if ((x + yy) % 4 === 0) t.px(x + ((yy >> 1) % 2), yy, '#9aa0b0')
    }
    for (let x = 0; x < L; x += 16) t.ret(x, BASE_ARQ - 17, 1, 11, '#5a5f80')
    t.ret(0, BASE_ARQ - 17, L, 1, '#5a5f80')
    t.ret(0, BASE_ARQ - 6, L, 6, '#b8b0a0')
    t.ret(0, BASE_ARQ - 6, L, 1, '#d8d0c0')
    for (let i = 0; i < 18; i++) t.ret(rng.inteiro(0, L - 6), rng.inteiro(BASE_ARQ - 5, BASE_ARQ - 2), rng.inteiro(2, 6), 1, '#8a8a7a')
  }
  let y = BASE_ARQ
  for (let f = 0; f < fileirasBaixo; f++) {
    y -= 3
    fileira(t, rng, y, x0, x1, madeira, densidade, uniforme)
  }
  if (madeira) {
    // estrutura de madeira aparente nas laterais
    for (let yy = y; yy < BASE_ARQ; yy += 2) {
      t.px(x0 - 1, yy, '#4a2a14')
      t.px(x1, yy, '#4a2a14')
    }
  }
  if (nivel === 3) {
    // muro do fundo
    t.ret(x0, y - 3, x1 - x0, 3, '#7a7a8a')
    y -= 3
  }
  if (nivel >= 4) {
    // camarotes envidracados
    y -= 4
    t.ret(x0, y, x1 - x0, 4, '#2a2d44')
    for (let x = 4; x < L - 4; x += 8) t.ret(x, y + 1, 5, 2, x % 16 === 4 ? '#98d0f8' : '#70b8f0')
    // anel superior
    for (let f = 0; f < 6; f++) {
      y -= 3
      fileira(t, rng, y, x0, x1, false, densidade, uniforme)
    }
    // cobertura com vigas
    y -= 5
    t.ret(x0, y, x1 - x0, 3, '#4a4f6a')
    t.ret(x0, y + 3, x1 - x0, 2, '#2a2d44')
    for (let x = 10; x < L; x += 40) t.ret(x, y + 5, 2, 4, '#2a2d44')
    if (nivel === 5) {
      t.ret(x0, y - 1, x1 - x0, 1, uniforme.cores[0])
      t.ret(x0, y + 2, x1 - x0, 1, uniforme.cores[1])
    }
  }
  return { topo: y, x0, x1 }
}

function desenharTelao(t: Tela, topo: number, uniforme: Uniforme) {
  const x = 134
  const y = topo - 22
  t.ret(x + 24, y + 18, 4, 4, '#2a2d44') // suporte
  t.ret(x - 2, y - 2, 56, 22, '#2a2d44')
  t.ret(x, y, 52, 18, '#101018')
  t.ret(x + 2, y + 2, 48, 4, uniforme.cores[0])
  // placar pixelado "2 x 0"
  const branco = '#f4f4f4'
  const amarelo = '#f8d030'
  for (const [dx, dy] of [[0, 0], [1, 0], [2, 0], [2, 1], [1, 2], [0, 3], [0, 4], [1, 4], [2, 4]] as const) t.px(x + 14 + dx, y + 8 + dy, amarelo)
  t.px(x + 24, y + 9, branco)
  t.px(x + 26, y + 9, branco)
  t.px(x + 25, y + 10, branco)
  t.px(x + 24, y + 11, branco)
  t.px(x + 26, y + 11, branco)
  for (const [dx, dy] of [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2], [0, 3], [2, 3], [0, 4], [1, 4], [2, 4]] as const) t.px(x + 34 + dx, y + 8 + dy, amarelo)
  // bandeirinhas no teto
  for (let fx = 8; fx < L; fx += 32) {
    t.ret(fx, topo - 6, 1, 6, '#c8c8d0')
    t.ret(fx + 1, topo - 6, 4, 2, fx % 64 === 8 ? uniforme.cores[0] : uniforme.cores[1])
  }
}

function desenharRefletores(t: Tela, nivel: number, alturaChao: (x: number) => number) {
  if (nivel <= 1) return
  const posicoes = nivel <= 3 ? [12, 300] : [12, 300, 76, 236]
  const topoLuz = nivel === 2 ? 50 : nivel === 3 ? 30 : nivel === 4 ? 22 : 14
  for (const x of posicoes) {
    const chao = alturaChao(x)
    t.ret(x + 3, topoLuz + 6, 2, chao - topoLuz - 6, '#5a5f80')
    t.ret(x + 5, topoLuz + 6, 1, chao - topoLuz - 6, '#3a3f5a')
    if (nivel === 5) {
      // halo de luz pontilhado
      for (let yy = topoLuz - 4; yy < topoLuz + 11; yy++) {
        for (let xx = x - 5; xx < x + 13; xx++) if ((xx + yy) % 2 === 0) t.px(xx, yy, '#fff4b0')
      }
    }
    t.ret(x - 2, topoLuz, 12, 7, '#2a2d44')
    for (let ly = 0; ly < 2; ly++) {
      for (let lx = 0; lx < 3; lx++) t.ret(x - 1 + lx * 4, topoLuz + 1 + ly * 3, 2, 2, nivel >= 4 ? '#fff8c0' : '#f8d030')
    }
  }
}

function desenharPlacas(t: Tela, uniforme: Uniforme) {
  const cores = [uniforme.cores[0], '#101848', '#b01818', uniforme.cores[1], '#186c30', '#f08020']
  for (let i = 0; i * 34 < L; i++) {
    const x = i * 34
    const fundo = cores[i % cores.length]
    t.ret(x, BASE_ARQ, 34, 6, fundo)
    t.ret(x, BASE_ARQ, 34, 1, ajustarCor(fundo, 0.3))
    t.ret(x, BASE_ARQ + 5, 34, 1, ajustarCor(fundo, -0.4))
    const letra = ajustarCor(fundo, 0).toLowerCase() === '#f4f4f4' ? '#101018' : '#f4f4f4'
    for (let lx = x + 5; lx < x + 29; lx += 4) {
      t.ret(lx, BASE_ARQ + 2, 3, 1, letra)
      if ((lx + i) % 3 !== 0) t.ret(lx, BASE_ARQ + 3, 2, 1, letra)
    }
  }
}

function desenharGramado(t: Tela, rng: Rng, nivel: number) {
  const ruim = nivel <= 2
  const claro = ruim ? '#5a9a3a' : '#40ac4a'
  const escuro = ruim ? '#4a8a34' : '#33963e'
  for (let y = CAMPO_TOPO; y < A; y++) {
    const v = (y - CAMPO_TOPO - 2) / (CAMPO_BASE - CAMPO_TOPO - 6)
    const esq = 42 - 34 * v
    const dir = 278 + 34 * v
    for (let x = 0; x < L; x++) {
      const u = (x + 0.5 - esq) / (dir - esq)
      const faixa = Math.floor(u * 14 + 100) % 2 === 0
      let cor = faixa ? claro : escuro
      if (nivel === 5 && Math.floor(v * 8 + 100) % 2 === 0) cor = faixa ? '#4ab854' : '#3aa446' // xadrez de tapete
      t.px(x, y, cor)
    }
  }
  if (ruim) {
    // terrao: manchas de terra e falhas
    const manchas = nivel === 1 ? 34 : 14
    for (let i = 0; i < manchas; i++) {
      const x = rng.inteiro(10, L - 20)
      const y = rng.inteiro(CAMPO_TOPO + 4, A - 6)
      const w = rng.inteiro(3, 9)
      t.ret(x, y, w, 2, '#8a6a30')
      t.ret(x + 1, y + 2, w - 2, 1, '#6a4a20')
      t.ret(x + 1, y - 1, Math.max(1, w - 3), 1, '#a8844a')
    }
    // area do goleiro carecada
    t.ret(30, 130, 18, 8, '#8a6a30')
    t.ret(274, 130, 18, 8, '#8a6a30')
  } else if (nivel >= 4) {
    // brilho do gramado bem cuidado
    for (let i = 0; i < 40; i++) t.px(rng.inteiro(0, L - 1), rng.inteiro(CAMPO_TOPO + 2, A - 1), '#6ad070')
  }
}

function desenharLinhas(t: Tela) {
  const b = '#f4f4f4'
  linhaCampo(t, 0, 0, 1, 0, b)
  linhaCampo(t, 0, 1, 1, 1, b)
  linhaCampo(t, 0, 0, 0, 1, b)
  linhaCampo(t, 1, 0, 1, 1, b)
  linhaCampo(t, 0.5, 0, 0.5, 1, b)
  // circulo central (campo 105 x 68 m, raio 9,15 m)
  for (let a = 0; a < 360; a += 3) {
    const r = (a * Math.PI) / 180
    const [x, y] = projetar(0.5 + (Math.cos(r) * 9.15) / 105, 0.5 + (Math.sin(r) * 9.15) / 68)
    t.px(Math.floor(x), Math.floor(y), b)
  }
  const [cx, cy] = projetar(0.5, 0.5)
  t.ret(Math.floor(cx) - 1, Math.floor(cy), 2, 1, b)
  // grandes areas e pequenas areas
  const ga = 16.5 / 105
  const gv0 = (34 - 20.16) / 68
  const gv1 = (34 + 20.16) / 68
  const pa = 5.5 / 105
  const pv0 = (34 - 9.16) / 68
  const pv1 = (34 + 9.16) / 68
  for (const [lado, s] of [[0, 1], [1, -1]] as const) {
    linhaCampo(t, lado, gv0, lado + s * ga, gv0, b)
    linhaCampo(t, lado, gv1, lado + s * ga, gv1, b)
    linhaCampo(t, lado + s * ga, gv0, lado + s * ga, gv1, b)
    linhaCampo(t, lado, pv0, lado + s * pa, pv0, b)
    linhaCampo(t, lado, pv1, lado + s * pa, pv1, b)
    linhaCampo(t, lado + s * pa, pv0, lado + s * pa, pv1, b)
    const [px, py] = projetar(lado + (s * 11) / 105, 0.5)
    t.px(Math.floor(px), Math.floor(py), b)
  }
}

function desenharTraves(t: Tela) {
  const v0 = (34 - 3.66) / 68
  const v1 = (34 + 3.66) / 68
  for (const [lado, s] of [[0, -1], [1, 1]] as const) {
    const [xa, ya] = projetar(lado, v0)
    const [xb, yb] = projetar(lado, v1)
    const alt = 7
    // rede pontilhada atras do gol
    for (let y = Math.floor(ya) - alt; y <= Math.floor(yb); y++) {
      const k = (y - (ya - alt)) / (yb - ya + alt)
      const xBase = xa + (xb - xa) * Math.max(0, Math.min(1, k))
      for (let d = 1; d <= 6; d++) {
        const x = Math.floor(xBase + s * d)
        if ((x + y) % 2 === 0) t.px(x, y, '#d8d8e0')
      }
    }
    // postes e travessao
    for (let y = 0; y <= alt; y++) {
      t.px(Math.floor(xa), Math.floor(ya) - y, '#f4f4f4')
      t.px(Math.floor(xb), Math.floor(yb) - y, '#f4f4f4')
    }
    const passos = Math.ceil(Math.hypot(xb - xa, yb - ya))
    for (let i = 0; i <= passos; i++) {
      const k = i / passos
      t.px(Math.floor(xa + (xb - xa) * k), Math.floor(ya + (yb - ya) * k) - alt, '#f4f4f4')
    }
    t.px(Math.floor(xb) + s, Math.floor(yb) - alt + 1, '#7f7f8a') // sombra
  }
}

function desenharBancos(t: Tela, uniforme: Uniforme) {
  // banco de reservas coberto na beira do campo (primeiro plano)
  for (const x of [112, 178]) {
    t.ret(x, 166, 30, 2, '#98d0f8')
    t.ret(x, 168, 30, 8, '#c8d8e8')
    t.ret(x, 174, 30, 6, '#3a3f5a')
    for (let i = 3; i < 28; i += 4) {
      t.px(x + i, 172, '#e8c898')
      t.ret(x + i, 173, 2, 2, x === 112 ? uniforme.cores[0] : '#b01818')
    }
    t.ret(x - 1, 166, 1, 14, '#101018')
    t.ret(x + 30, 166, 1, 14, '#101018')
  }
}

function desenharEstadio(niveis: NivelEstadio, uniforme: Uniforme): Uint8ClampedArray<ArrayBuffer> {
  const t = new Tela()
  const rng = criarRng(
    hashSeed('estadio', niveis.arquibancada, niveis.gramado, niveis.ct, niveis.iluminacao, uniforme.cores.join()),
  )
  desenharCeu(t, rng)
  desenharFundo(t, rng)
  desenharCT(t, Math.max(1, Math.min(5, niveis.ct)), uniforme)
  const nivelArq = Math.max(1, Math.min(5, niveis.arquibancada))
  const arq = desenharArquibancada(t, rng, nivelArq, uniforme)
  if (nivelArq === 5) desenharTelao(t, arq.topo, uniforme)
  desenharRefletores(t, Math.max(1, Math.min(5, niveis.iluminacao)), (x) =>
    x >= arq.x0 && x < arq.x1 ? arq.topo : BASE_ARQ,
  )
  desenharPlacas(t, uniforme)
  desenharGramado(t, rng, Math.max(1, Math.min(5, niveis.gramado)))
  desenharLinhas(t)
  desenharTraves(t)
  desenharBancos(t, uniforme)
  return t.dados
}

interface Props {
  niveis: NivelEstadio
  uniforme: Uniforme
  escala?: number
}

export function EstadioPixel({ niveis, uniforme, escala = 2 }: Props) {
  const pixels = useMemo(() => desenharEstadio(niveis, uniforme), [niveis, uniforme])
  return (
    <CanvasPixel
      largura={L}
      altura={A}
      pixels={pixels}
      escala={escala}
      fluido
      titulo="Ilustração do estádio"
      className="block border-4 border-sombra"
    />
  )
}
