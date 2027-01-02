// Motor novo: Mineirão, vista A (Panorama), 480x270. Anel oval em 3D de verdade (projeção de câmera),
// teto de membrana com a borda contra o céu e a Serra do Curral ao fundo.
import { Tela } from '../tela'
import { H, PELES, W, ceu, clarear, corCamisa, escurecer, misturar, nuvem, ru, serraDoCurral, skyline } from './arte'

const F = 394
const CAM_H = 20
const YH = 100
const ZC = 75.5 // centro do campo (distância da câmera)

function proj(X: number, Y: number, Z: number): [number, number] {
  return [240 + (F * X) / Z, YH + (F * (CAM_H - Y)) / Z]
}

// Anel de arquibancada: r = 0 na beira do campo, r = 1 no alto
const A0 = 62
const B0 = 44
const eixoA = (r: number) => A0 + 34 * r
const eixoB = (r: number) => B0 + 32 * r
const altura = (r: number) => 1.4 + 27 * r

export function desenharPanoramaMineirao(cores: readonly string[]): Uint8ClampedArray<ArrayBuffer> {
  const t = new Tela(W, H)
  ceu(t, 100, ['#3b74c4', '#4a82cb', '#5b90d2', '#6d9fd8', '#82afde', '#98bfe4', '#b0d0ea'])
  nuvem(t, 92, 18, 46)
  nuvem(t, 400, 12, 34)
  nuvem(t, 300, 28, 22)
  serraDoCurral(t, 100, 30, 0, W, false)
  skyline(t, 100, 130, 350, 16, 7)

  // Gramado com listras em perspectiva
  for (let y = 120; y < H; y++) {
    const faixa = Math.floor(1900 / (y - YH + 0.01))
    for (let x = 0; x < W; x++) {
      let c = faixa % 2 === 0 ? '#3f9a3a' : '#48a843'
      if (ru(x, y, 3) < 0.05) c = escurecer(c, 0.08)
      if (ru(x, y, 4) < 0.02) c = clarear(c, 0.1)
      t.px(x, y, c)
    }
  }
  linhasDoCampo(t)

  // Arquibancada: anéis de fora para dentro (o de dentro fica na frente), metade do fundo
  const sombraR = (th: number) => 0.6 + 0.25 * (th / Math.PI)
  const topo: Array<[number, number, number]> = []
  for (let r = 1; r >= -0.07; r -= 0.0025) {
    const rr = Math.max(0, r)
    for (let th = -0.62; th <= Math.PI + 0.62; th += 0.0016) {
      const X = eixoA(rr) * Math.cos(th)
      const Z = ZC + eixoB(rr) * Math.sin(th)
      const Y = r < 0 ? 1.4 + r * 20 : altura(r)
      const [x, y] = proj(X, Y, Z)
      const [, y2] = proj(X, Y - 0.35, Z - 0.3)
      const c = corDaArquibancada(r, th, cores, r > sombraR(th))
      for (let yy = Math.floor(y); yy <= Math.max(Math.floor(y), Math.floor(y2)); yy++) t.px(x, yy, c)
      if (r >= 0.9975) topo.push([x, y, Z])
    }
  }
  telhado(t, topo)
  bancos(t, cores)
  traves(t)
  return t.dados
}

function corDaArquibancada(r: number, th: number, cores: readonly string[], naSombra: boolean): string {
  const coluna = Math.floor(th * 105)
  const meio = (th * 105) % 1 < 0.5
  if (r < 0) {
    // Placas de LED na beira do campo
    const placa = Math.floor(th * 9)
    const coluna2 = Math.floor(th * 210)
    const fundo = ['#10204a', '#c0282c', '#f2f2f2', '#1a7a3a', '#e8a020', '#1a3a9a'][placa % 6]!
    const letra = placa % 6 === 2 ? '#202020' : '#ffffff'
    return r > -0.035 && coluna2 % 5 < 3 && coluna2 % 17 > 2 ? letra : fundo
  }
  let c: string
  const escada = (th * 15.5) % 1 < 0.05
  if (r > 0.455 && r < 0.545) {
    // Anel dos camarotes: parapeito claro em cima, vidro embaixo
    if (r > 0.515) c = '#d8d2c6'
    else if (coluna % 6 === 0) c = '#5d6470'
    else c = (coluna * 2 + Math.floor(r * 300)) % 9 < 2 ? '#8fc0e0' : '#2f4f78'
  } else if (escada) {
    c = Math.floor(r * 60) % 2 === 0 ? '#c9c3b7' : '#aca699'
  } else {
    const fileira = Math.floor(r * 27)
    const q = (r * 27) % 1
    const vomitorio = r > 0.18 && r < 0.27 && (th * 15.5) % 1 > 0.42 && (th * 15.5) % 1 < 0.56
    if (vomitorio) c = q < 0.2 ? '#8a857b' : '#22242a'
    else if (q < 0.27) c = '#6e685e' // degrau
    else {
      const v = ru(coluna, fileira)
      // torcida em manchas: a organizada (atras do gol e no meio) quase toda na cor principal
      const mancha = ru(Math.floor(coluna / 5), Math.floor(fileira / 3), 5)
      const camisa = mancha < 0.5 ? (ru(coluna, fileira, 2) < 0.9 ? cores[0]! : cores[1]!) : corCamisa(cores, 0.2 + ru(coluna, fileira, 2) * 0.8)
      if (v > 0.97) c = '#7d8794' // cadeira vazia
      else if (q < 0.5) c = meio ? PELES[1 + Math.floor(ru(fileira, coluna, 9) * 3)]! : escurecer(camisa, 0.45)
      else c = meio ? camisa : escurecer(camisa, 0.15)
      // Bandeirão listrado na parte de baixo do meio, com borda branca
      if (r > 0.05 && r < 0.2 && th > 1.36 && th < 1.78) {
        const borda = r < 0.065 || r > 0.185 || th < 1.375 || th > 1.765
        c = borda ? '#f4f4f4' : Math.floor(th * 40) % 2 === 0 ? cores[0]! : cores[1]!
      }
    }
  }
  if (naSombra) c = misturar(c, '#17202e', 0.5)
  return c
}

/** Telhado: borda de dentro contra o céu, refletores, membrana vista de baixo e o fundo escuro. */
function telhado(t: Tela, topo: Array<[number, number, number]>) {
  const porX = new Map<number, [number, number]>()
  for (const [x, y, Z] of topo) {
    const xi = Math.floor(x)
    const atual = porX.get(xi)
    if (!atual || y < atual[0]) porX.set(xi, [y, Z])
  }
  for (const [x, [yTopo, Z]] of porX) {
    const perto = ZC / Z
    const fundo = Math.round(4 + 10 * perto)
    const membrana = Math.round(6 + 28 * perto * perto)
    const yBorda = Math.floor(yTopo) - fundo - membrana
    for (let y = Math.floor(yTopo) - fundo; y < Math.floor(yTopo); y++) {
      const viga = Math.floor((x - 240) * (Z / ZC) * 0.5) % 13 === 0
      t.px(x, y, viga ? '#59606a' : (x + y) % 2 === 0 ? '#2d3139' : '#33373f')
    }
    for (let y = yBorda + 2; y < Math.floor(yTopo) - fundo; y++) {
      const f = (y - yBorda) / membrana
      const xr = (x - 240) * (1 + 0.6 * f)
      const viga = Math.abs(((xr % 22) + 22) % 22) < 1.2
      const c = misturar('#dfe3e6', '#8b9198', f)
      t.px(x, y, viga ? escurecer(c, 0.2) : c)
    }
    t.px(x, yBorda, '#f6f6f2')
    t.px(x, yBorda + 1, '#b9bcb8')
    if (x % 14 === 0) {
      t.px(x, yBorda + 2, '#fff8d0')
      t.px(x + 1, yBorda + 2, '#fff8d0')
      t.px(x, yBorda + 3, '#e0d8a8')
    }
  }
}

function linhasDoCampo(t: Tela) {
  const branco = '#f2f6f0'
  const seg = (a: [number, number], b: [number, number]) => {
    const [x0, y0] = proj(a[0], 0, a[1])
    const [x1, y1] = proj(b[0], 0, b[1])
    t.linha(x0, y0, x1, y1, branco)
  }
  const zF = ZC + 34
  const zN = ZC - 34
  seg([-52.5, zF], [52.5, zF])
  seg([-52.5, zN], [52.5, zN])
  seg([-52.5, zF], [-52.5, zN])
  seg([52.5, zF], [52.5, zN])
  seg([0, zF], [0, zN])
  for (const s of [-1, 1]) {
    const g = 52.5 * s
    seg([g, ZC - 20.16], [g - 16.5 * s, ZC - 20.16])
    seg([g - 16.5 * s, ZC - 20.16], [g - 16.5 * s, ZC + 20.16])
    seg([g - 16.5 * s, ZC + 20.16], [g, ZC + 20.16])
    seg([g, ZC - 9.16], [g - 5.5 * s, ZC - 9.16])
    seg([g - 5.5 * s, ZC - 9.16], [g - 5.5 * s, ZC + 9.16])
    seg([g - 5.5 * s, ZC + 9.16], [g, ZC + 9.16])
  }
  let ant: [number, number] | null = null
  for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.05) {
    const p = proj(9.15 * Math.cos(a), 0, ZC + 9.15 * Math.sin(a))
    if (ant) t.linha(ant[0], ant[1], p[0], p[1], branco)
    ant = p
  }
  const [cx, cy] = proj(0, 0, ZC)
  t.px(cx, cy, branco)
}

function traves(t: Tela) {
  for (const s of [-1, 1]) {
    const g = 52.5 * s
    const [xa, ya] = proj(g, 0, ZC + 3.66)
    const [xb, yb] = proj(g, 0, ZC - 3.66)
    const [, yat] = proj(g, 2.44, ZC + 3.66)
    const [, ybt] = proj(g, 2.44, ZC - 3.66)
    const [xr, yr] = proj(g + 2 * s, 0, ZC + 3.66)
    // rede
    for (let y = Math.round(yat); y <= Math.round(yb); y++) {
      for (let x = Math.round(Math.min(xa, xb, xr)); x <= Math.round(Math.max(xa, xb, xr)); x++) {
        const dentro = s < 0 ? x < Math.min(xa, xb) + 1 : x > Math.max(xa, xb) - 1
        if (dentro && (x + y) % 2 === 0 && y >= yat && y <= yb) t.tingir(x, y, '#ffffff', 0.55)
      }
    }
    void yr
    t.linha(xa, ya, xa, yat, '#ffffff')
    t.linha(xb, yb, xb, ybt, '#ffffff')
    t.linha(xa, yat, xb, ybt, '#ffffff')
  }
}

/** Bancos de reservas do lado de lá, entre a lateral e a arquibancada, com a área técnica. */
function bancos(t: Tela, cores: readonly string[]) {
  const z = ZC + 37.5
  for (const [x0, x1, cor] of [[-21, -8, cores[0]!], [8, 21, '#c0282c']] as const) {
    const [a, yb] = proj(x0, 0, z)
    const [b] = proj(x1, 0, z)
    const [, yt] = proj(x0, 2.1, z)
    const w = b - a
    t.ret(a, yt, w, yb - yt, '#2a2e36')
    t.ret(a, yt, w, 1, '#e8eef2')
    t.ret(a + 1, yt + 1, w - 2, 2, '#9fc4dc')
    for (let x = a + 2; x < b - 1; x += 3) t.px(x, yb - 2, cor)
    const [ta] = proj(x0 - 1, 0, z - 2.5)
    const [tb, ty] = proj(x1 + 1, 0, z - 2.5)
    t.linha(ta, ty, tb, ty, '#e6ece4')
  }
}
