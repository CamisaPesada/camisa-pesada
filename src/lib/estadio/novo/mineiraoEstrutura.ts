// Motor novo: base 3D das vistas do Mineirão (superfícies amostradas com profundidade por pixel)
// e a estrutura do estádio (arquibancada, teto, parede, 88 pilares) e do Mineirinho.
import { Tela } from '../tela'
import { H, W, clarear, corCamisa, escurecer, misturar, ru } from './arte'

export type V3 = [number, number, number]

export function normalizar(v: V3): V3 {
  const n = Math.hypot(...v) || 1
  return [v[0] / n, v[1] / n, v[2] / n]
}

export interface Projecao {
  /** Ponto do mundo -> [x, y, profundidade] na tela. */
  tela(P: V3): [number, number, number]
  /** Direção do ponto para a câmera (para saber o lado da face que aparece). */
  paraCamera(P: V3): V3
  luz: V3
}

export class Cena {
  readonly proj: Projecao
  constructor(proj: Projecao) {
    this.proj = proj
  }
  readonly t = new Tela(W, H)
  readonly z = new Float32Array(W * H).fill(Infinity)
  pintar(x: number, y: number, d: number, cor: string) {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    if (xi < 0 || yi < 0 || xi >= W || yi >= H) return
    const i = yi * W + xi
    if (d > this.z[i]!) return
    this.z[i] = d
    this.t.px(xi, yi, cor)
  }
  /** Superfície paramétrica amostrada densa, com luz por normal (4 degraus, sem degradê liso). */
  superficie(p: (u: number, v: number) => V3, cor: (u: number, v: number, luz: number) => string | null, nu0: number, nv0: number) {
    // superfície pequena na tela (casa, carro): poucas amostras bastam para medir
    const cantos = [p(0, 0), p(1, 0), p(0, 1), p(1, 1), p(0.5, 0.5)].map((q) => this.proj.tela(q))
    const xs = cantos.map((q) => q[0])
    const ys = cantos.map((q) => q[1])
    const pequena = cantos.every((q) => q[2] > 0) && Math.max(...xs) - Math.min(...xs) < 20 && Math.max(...ys) - Math.min(...ys) < 20
    const G = pequena ? 3 : 24
    // Amostragem adaptativa por faixa de u: no máximo ~0,6 pixel entre amostras vizinhas na tela;
    // faixa fora da foto (ou atrás da câmera) não é desenhada
    const faixaU = new Array<number>(G).fill(0)
    const faixaV = new Array<number>(G).fill(0)
    const fora = (x: number, y: number) => x < -60 || x > W + 60 || y < -60 || y > H + 60
    for (let i = 0; i < G; i++) {
      for (let j = 0; j < G; j++) {
        const [x0, y0, d0] = this.proj.tela(p(i / G, j / G))
        const [x1, y1, d1] = this.proj.tela(p((i + 1) / G, j / G))
        const [x2, y2, d2] = this.proj.tela(p(i / G, (j + 1) / G))
        if (d0 <= 0 || d1 <= 0 || d2 <= 0) continue
        if (fora(x0, y0) && fora(x1, y1) && fora(x2, y2)) continue
        faixaU[i] = Math.max(faixaU[i]!, Math.hypot(x1 - x0, y1 - y0), 1e-6)
        faixaV[i] = Math.max(faixaV[i]!, Math.hypot(x2 - x0, y2 - y0), 1e-6)
      }
    }
    const L = this.proj.luz
    for (let i = 0; i < G; i++) {
      if (faixaU[i] === 0) continue
      // na pequena, a densidade vem só da tela (o mínimo pedido serve para as grandes)
      const nu = Math.min(500, Math.max(pequena ? 1 : Math.ceil(nu0 / G), Math.ceil(faixaU[i]! / 0.6)))
      const nv = Math.min(1200, Math.max(pequena ? 2 : nv0, Math.ceil((faixaV[i]! * G) / 0.6)))
      const ultima = i === G - 1 || faixaU[i + 1] === 0
      // uma linha de pontos por vez: o vizinho em u vem da linha seguinte e o vizinho em v do próximo da linha
      const linha = (k: number) => {
        const u = Math.min(1, (i + k / nu) / G)
        const l: V3[] = new Array(nv + 1)
        for (let j = 0; j <= nv; j++) l[j] = p(u, j / nv)
        return l
      }
      let atual = linha(0)
      for (let k = 0; k <= (ultima ? nu : nu - 1); k++) {
        const u = Math.min(1, (i + k / nu) / G)
        const prox = u < 1 ? linha(k + 1) : atual
        for (let j = 0; j <= nv; j++) {
          const v = j / nv
          const P = atual[j]!
          const du = prox[j]!
          const dv = atual[Math.min(nv, j + 1)]!
          const a: V3 = [du[0] - P[0], du[1] - P[1], du[2] - P[2]]
          const b: V3 = [dv[0] - P[0], dv[1] - P[1], dv[2] - P[2]]
          let n = normalizar([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]])
          const cam = this.proj.paraCamera(P)
          if (n[0] * cam[0] + n[1] * cam[1] + n[2] * cam[2] < 0) n = [-n[0], -n[1], -n[2]]
          const l = Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2])
          const luz = Math.round(l * 3) / 3
          const [x, y, d] = this.proj.tela(P)
          if (d <= 0) continue
          const c = cor(u, v, luz)
          if (c) this.pintar(x, y, d, c)
        }
        atual = prox
      }
    }
  }
  /** Caixa (casa ou prédio) com as 4 paredes iluminadas pela luz da cena e telhado de 4 águas ou laje; `giro` (radianos) gira em volta do canto (x0, z0). */
  caixa(x0: number, z0: number, w: number, d: number, h: number, parede: string, telhado: string, quatroAguas = false, giro = 0, base = 0) {
    const cg = Math.cos(giro)
    const sg = Math.sin(giro)
    const em = (lx: number, y: number, lz: number): V3 => (giro === 0 ? [x0 + lx, y + base, z0 + lz] : [x0 + lx * cg - lz * sg, y + base, z0 + lx * sg + lz * cg])
    const lados: Array<(u: number, v: number) => V3> = [
      (u, v) => em(u * w, v * h, 0),
      (u, v) => em(u * w, v * h, d),
      (u, v) => em(0, v * h, u * d),
      (u, v) => em(w, v * h, u * d),
    ]
    lados.forEach((f, i) => {
      const larg = i < 2 ? w : d
      this.superficie(f, (u, v, luz) => {
        const andar = v * h
        const janela = h > 5 && Math.floor(andar) % 3 === 1 && Math.floor(u * larg) % 3 !== 0
        const porta = h <= 5 && andar < 2.2 && Math.abs(u * larg - larg * 0.3) < 0.6
        let c = janela ? '#4d5866' : porta ? '#6a4a32' : parede
        if (!janela && h <= 5 && andar > 1.2 && andar < 2.4 && Math.abs(u * larg - larg * 0.68) < 0.8) c = '#6d7f91'
        if (andar < 0.5 && h > 5) c = escurecer(parede, 0.25)
        return luz > 0.6 ? clarear(c, 0.06) : luz > 0.3 ? escurecer(c, 0.12) : escurecer(c, 0.3)
      }, Math.ceil(larg * 1.6), Math.ceil(h * 1.6))
    })
    if (quatroAguas) {
      const cume = Math.min(w, d) * 0.35
      this.superficie((u, v) => {
        const dist = Math.min(u * w, (1 - u) * w, v * d, (1 - v) * d)
        return em(u * w, h + Math.min(cume, dist * 0.7), v * d)
      }, (_u, v, l) => {
        const c = l > 0.6 ? clarear(telhado, 0.12) : l < 0.35 ? escurecer(telhado, 0.25) : telhado
        return Math.floor(v * d * 1.5) % 2 === 0 ? c : escurecer(c, 0.06)
      }, Math.ceil(w * 2), Math.ceil(d * 2))
    } else {
      this.superficie((u, v) => em(u * w, h, v * d), (u, v) => {
        const borda = u * w < 0.6 || (1 - u) * w < 0.6 || v * d < 0.6 || (1 - v) * d < 0.6
        const caixaDagua = Math.abs(u - 0.5) * w < 1.5 && Math.abs(v - 0.5) * d < 1.5
        return borda ? clarear(telhado, 0.12) : caixaDagua ? escurecer(telhado, 0.3) : telhado
      }, Math.ceil(w * 1.6), Math.ceil(d * 1.6))
    }
  }
  /** Árvore: copa em bolha com sombra no chão do lado contrário da luz (r em metros). */
  arvore(X: number, Z: number, r: number, cor: string) {
    const alt = r * 1.5
    const [cx, cy, d0] = this.proj.tela([X, alt, Z])
    if (d0 <= 0) return
    const [ax, ay] = this.proj.tela([X + 1, alt, Z])
    const [bx, by] = this.proj.tela([X, alt, Z + 1])
    const esc = Math.max(Math.hypot(ax - cx, ay - cy), Math.hypot(bx - cx, by - cy))
    const rp = Math.max(1, Math.round(r * esc))
    const L = this.proj.luz
    const [sx, sy, ds] = this.proj.tela([X - (L[0] / L[1]) * alt, 0, Z - (L[2] / L[1]) * alt])
    for (let dy = -rp; dy <= rp; dy++) for (let dx = -rp; dx <= rp; dx++) if (dx * dx + dy * dy * 2 <= rp * rp) this.pintar(sx + dx, sy + dy * 0.7, ds - 0.2, '#4a7a3c')
    const d = d0 - r
    for (let dy = -rp; dy <= rp; dy++) {
      for (let dx = -rp; dx <= rp; dx++) {
        const q = (dx * dx + dy * dy) / (rp * rp)
        if (q > 1.05) continue
        let c = cor
        if (dx + dy > rp * 0.35) c = escurecer(cor, 0.25)
        else if (dx + dy < -rp * 0.6) c = clarear(cor, 0.15)
        if (ru(Math.floor(X * 3 + dx), Math.floor(Z * 3 + dy), 4) < 0.18) c = escurecer(c, 0.1)
        this.pintar(cx + dx, cy + dy, d + dy * 0.01, c)
      }
    }
  }
}

// ---------- Estádio ----------

const ALT_TETO = 39
export function estadio(c: Cena, cores: readonly string[]) {
  // Campo e o gramado em volta (dentro do anel)
  c.superficie((u, v) => [-58 + u * 116, 0.2, -40 + v * 80], (u, v) => {
    const X = -58 + u * 116
    const Z = -40 + v * 80
    const dentro = Math.abs(X) <= 52.5 && Math.abs(Z) <= 34
    let cor = Math.floor((X + 60) / 7.5) % 2 === 0 ? '#3f9a3a' : '#49a944'
    if (!dentro) cor = '#3a8c36'
    const linha = (a: number, b: number) => Math.abs(a - b) < 0.55
    if (dentro && (linha(Math.abs(X), 52.5) || linha(Math.abs(Z), 34) || linha(X, 0) || linha(Math.hypot(X, Z), 9.15))) cor = '#f2f6f0'
    if (Math.abs(Z) <= 20.2 && linha(Math.abs(X), 36) && Math.abs(X) > 30) cor = '#f2f6f0'
    if (Math.abs(X) > 36 && Math.abs(X) <= 52.5 && linha(Math.abs(Z), 20.16)) cor = '#f2f6f0'
    return cor
  }, 240, 170)

  // Arquibancada (anel inteiro): fileiras, escadas e a torcida; parte de cima na sombra do teto
  c.superficie((u, v) => {
    const th = u * Math.PI * 2
    const r = v
    return [(60 + 56 * r) * Math.cos(th), 0.8 + 30 * r ** 1.1, (44 + 52 * r) * Math.sin(th)]
  }, (u, v, luz) => {
    const th = u * Math.PI * 2
    const coluna = Math.floor(u * 900)
    const fileira = Math.floor(v * 22)
    const escada = (u * 64) % 1 < 0.06
    let cor: string
    if (v > 0.47 && v < 0.53) cor = (coluna % 5 === 0 ? '#5d6470' : '#35557e')
    else if (escada) cor = fileira % 2 === 0 ? '#cbc5b9' : '#b2ac9f'
    else if ((v * 22) % 1 < 0.3) cor = '#7a746a'
    else {
      const mancha = ru(Math.floor(coluna / 7), Math.floor(fileira / 3), 5)
      cor = ru(coluna, fileira) > 0.96 ? '#7d8794' : mancha < 0.5 ? (ru(coluna, fileira, 2) < 0.9 ? cores[0]! : cores[1]!) : corCamisa(cores, 0.2 + ru(coluna, fileira, 2) * 0.8)
      if (coluna % 2 === 1) cor = escurecer(cor, 0.15)
    }
    // sombra do teto na parte de cima do lado norte e oeste
    const sombra = v > 0.62 - 0.25 * Math.max(0, Math.sin(th)) - 0.1 * Math.max(0, -Math.cos(th))
    if (sombra) cor = misturar(cor, '#18202c', 0.5)
    else if (luz < 0.4) cor = escurecer(cor, 0.12)
    return cor
  }, 2200, 140)

  // Teto: membrana branca por dentro, anel de concreto por fora, emendas radiais
  c.superficie((u, v) => {
    const th = u * Math.PI * 2
    const rho = v
    return [(94 + 34 * rho) * Math.cos(th), ALT_TETO + 2.4 * rho, (76 + 32 * rho) * Math.sin(th)]
  }, (u, v, luz) => {
    const viga = (u * 88) % 1 < 0.09
    let cor: string
    if (v < 0.05) cor = '#8a8f94' // calha da borda de dentro
    else if (v < 0.66) cor = viga ? '#c9ced2' : (u * 176) % 1 < 0.08 ? '#dfe3e6' : '#eef1f2'
    else cor = viga ? '#8d887e' : '#b3ada2'
    if (v > 0.66 && v < 0.7) cor = '#9c968b'
    if (luz < 0.4) cor = escurecer(cor, 0.06)
    return cor
  }, 2600, 60)

  // Borda externa do teto (faixa de concreto de pé)
  c.superficie((u, v) => {
    const th = u * Math.PI * 2
    return [128 * Math.cos(th), ALT_TETO - 1.2 + v * 3.6, 108 * Math.sin(th)]
  }, (u, _v, luz) => {
    const viga = (u * 88) % 1 < 0.1
    const cor = viga ? '#c4bdb0' : '#aea89c'
    return luz > 0.6 ? clarear(cor, 0.1) : luz < 0.3 ? escurecer(cor, 0.2) : cor
  }, 2600, 8)
  // Parede de trás das arquibancadas (entre os pilares): concreto escuro com as rampas
  c.superficie((u, v) => {
    const th = u * Math.PI * 2
    return [118 * Math.cos(th), v * ALT_TETO, 98 * Math.sin(th)]
  }, (u, v, luz) => {
    const faixa = Math.floor(v * 9) % 3 === 0
    let cor = faixa ? '#6c675e' : '#4d4942'
    if (v < 0.12) cor = (u * 300) % 1 < 0.5 ? '#2f4f6e' : '#5d87a8' // vidro do térreo
    if (v > 0.86) cor = escurecer(cor, 0.35) // sombra do beiral
    return luz > 0.6 ? clarear(cor, 0.1) : luz < 0.3 ? escurecer(cor, 0.15) : cor
  }, 2600, 60)

  // Os 88 pilares: lâminas de concreto que alargam para fora lá em cima
  for (let i = 0; i < 88; i++) {
    const th = (i / 88) * Math.PI * 2
    const cs = Math.cos(th)
    const sn = Math.sin(th)
    const tang = normalizar([-sn * 98, 0, cs * 118])
    for (const lado of [-1, 1]) {
      c.superficie((u, v) => {
        const y = v * (ALT_TETO + 1.5)
        const sai = 1 + 10 * v ** 1.6 * u
        const X = (118 + sai) * cs + tang[0] * lado * 1.1
        const Z = (98 + sai * 0.83) * sn + tang[2] * lado * 1.1
        return [X, y, Z]
      }, (_u, _v, luz) => (luz > 0.6 ? '#ece6da' : luz > 0.3 ? '#cfc8ba' : '#a49d90'), 14, 70)
    }
    c.superficie((u, v) => {
      const y = v * (ALT_TETO + 1.5)
      const sai = 1 + 10 * v ** 1.6
      const X = (118 + sai) * cs + tang[0] * (u * 2.2 - 1.1)
      const Z = (98 + sai * 0.83) * sn + tang[2] * (u * 2.2 - 1.1)
      return [X, y, Z]
    }, (_u, _v, luz) => (luz > 0.6 ? '#f2ede2' : luz > 0.3 ? '#ddd6c8' : '#b7b0a2'), 6, 70)
  }
}

// Mineirinho (arena redonda a leste)
export function mineirinho(c: Cena, X0 = 222, Z0 = 60) {
  const R = 46
  c.superficie((u, v) => {
    const a = u * Math.PI * 2
    return [X0 + R * Math.cos(a), v * 14, Z0 + R * 0.92 * Math.sin(a)]
  }, (u, _v, luz) => {
    const nervura = (u * 60) % 1 < 0.3
    const cor = nervura ? '#d8d2c6' : '#aaa397'
    return luz > 0.6 ? clarear(cor, 0.08) : luz < 0.3 ? escurecer(cor, 0.18) : cor
  }, 700, 30)
  c.superficie((u, v) => {
    const a = u * Math.PI * 2
    const r = v * R
    return [X0 + r * Math.cos(a), 14 + 8 * (1 - (r / R) ** 2), Z0 + r * 0.92 * Math.sin(a)]
  }, (u, v, luz) => {
    const gomo = (u * 48) % 1 < 0.08 && v > 0.25
    const cor = v > 0.93 ? '#b9bdbf' : gomo ? '#d3d7da' : v < 0.2 ? '#f4f6f7' : '#e6e9eb'
    return luz < 0.4 ? escurecer(cor, 0.1) : cor
  }, 700, 80)
}

