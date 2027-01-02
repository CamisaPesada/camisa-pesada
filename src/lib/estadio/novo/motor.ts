// Motor novo: peças genéricas dos estádios especiais (câmera, forma do anel, arquibancada, teto,
// fachada, campo). Cada estádio é uma receita (`Estrutura`) montada em especiais.ts.
import { PELES, clarear, corCamisa, escurecer, misturar, ru } from './arte'
import { Cena, normalizar, type Projecao, type V3 } from './mineiraoEstrutura'

// ---------- Câmera ----------
export interface Camera extends Projecao {
  pos: V3
  fr: V3
  dir: V3
  cima: V3
  F: number
  cy: number
}
const ponto = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const LUZ_DO_SOL = normalizar([-0.5, 0.8, 0.35])

/** Câmera em `pos` olhando para o rumo (graus, 0 = norte/+Z, 90 = leste/+X), inclinada `incl` graus para baixo. */
export function camera(pos: V3, rumo: number, incl: number, F: number, cy: number, luz: V3 | 'camera' = LUZ_DO_SOL): Camera {
  const r = (rumo * Math.PI) / 180
  const i = (incl * Math.PI) / 180
  const fr: V3 = [Math.sin(r) * Math.cos(i), -Math.sin(i), Math.cos(r) * Math.cos(i)]
  const dir = normalizar([fr[2], 0, -fr[0]])
  const cima: V3 = [fr[1] * dir[2] - fr[2] * dir[1], fr[2] * dir[0] - fr[0] * dir[2], fr[0] * dir[1] - fr[1] * dir[0]]
  // luz "da câmera": sol atrás do fotógrafo, um pouco à esquerda (fachada e arquibancada de frente bem iluminadas)
  const L = luz === 'camera' ? normalizar([-fr[0] * 0.55 - dir[0] * 0.35, 0.75, -fr[2] * 0.55 - dir[2] * 0.35]) : luz
  return {
    pos,
    fr,
    dir,
    cima,
    F,
    cy,
    luz: L,
    tela: (P) => {
      const d: V3 = [P[0] - pos[0], P[1] - pos[1], P[2] - pos[2]]
      const z = ponto(d, fr)
      return [240 + (F * ponto(d, dir)) / z, cy - (F * ponto(d, cima)) / z, z]
    },
    paraCamera: (P) => normalizar([pos[0] - P[0], pos[1] - P[1], pos[2] - P[2]]),
  }
}

/** Câmera em órbita: olha o `alvo` de `dist` metros. */
export function orbita(alvo: V3, rumo: number, incl: number, dist: number, F: number, cy: number, luz: V3 | 'camera' = LUZ_DO_SOL): Camera {
  const r = (rumo * Math.PI) / 180
  const i = (incl * Math.PI) / 180
  const pos: V3 = [alvo[0] - dist * Math.cos(i) * Math.sin(r), alvo[1] + dist * Math.sin(i), alvo[2] - dist * Math.cos(i) * Math.cos(r)]
  return camera(pos, rumo, incl, F, cy, luz)
}

/** Linha do horizonte na tela. */
export const horizonte = (c: Camera) => c.cy + (c.F * c.fr[1]) / c.cima[1]

/** Pinta o chão (y = 0) pixel a pixel: `cor` recebe o ponto do chão e a distância. */
export function pintarChao(cena: Cena, c: Camera, cor: (X: number, Z: number, t: number) => string | null) {
  const t = cena.t
  for (let y = Math.max(0, Math.floor(horizonte(c))); y < t.altura; y++) {
    for (let x = 0; x < t.largura; x++) {
      const px = (x + 0.5 - 240) / c.F
      const py = (y + 0.5 - c.cy) / c.F
      const dy = c.fr[1] + px * c.dir[1] - py * c.cima[1]
      if (dy > -1e-4) continue
      const k = -c.pos[1] / dy
      const X = c.pos[0] + k * (c.fr[0] + px * c.dir[0] - py * c.cima[0])
      const Z = c.pos[2] + k * (c.fr[2] + px * c.dir[2] - py * c.cima[2])
      const tinta = cor(X, Z, k)
      if (tinta !== null) cena.pintar(x, y, k + 3, tinta)
    }
  }
}

/** Ponto do mundo aparece na foto? */
export function naFoto(c: Camera, X: number, Z: number, margem = 30, Y = 0) {
  const [x, y, d] = c.tela([X, Y, Z])
  return d > 1 && x > -margem && x < 480 + margem && y > -margem * 2 && y < 270 + margem * 2
}

/** Segmento 3D fino (traves, mastros, cabos). */
export function linha3d(cena: Cena, A: V3, B: V3, cor: string) {
  const [x0, y0] = cena.proj.tela(A)
  const [x1, y1] = cena.proj.tela(B)
  const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2))
  for (let i = 0; i <= n; i++) {
    const f = i / n
    const P: V3 = [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f]
    const [x, y, d] = cena.proj.tela(P)
    if (d > 0) cena.pintar(x, y, d - 0.05, cor)
  }
}

// ---------- Forma do anel ----------
/** Contorno do anel: `u` (0..1, anti-horário a partir do leste) e `rho` (metros para fora da beira do campo). */
export interface Forma {
  ponto(u: number, rho: number): [number, number, number, number]
  dentro(X: number, Z: number, rho: number): boolean
  /** Distância (aproximada) para fora do contorno de dentro. */
  rho(X: number, Z: number): number
  perimetro: number
}

export function oval(a0: number, b0: number): Forma {
  const rho = (X: number, Z: number) => {
    // resolve (X/(a0+r))^2 + (Z/(b0+r))^2 = 1 por bissecção
    let lo = -Math.min(a0, b0)
    let hi = 2000
    for (let i = 0; i < 26; i++) {
      const m = (lo + hi) / 2
      if ((X / (a0 + m)) ** 2 + (Z / (b0 + m)) ** 2 > 1) lo = m
      else hi = m
    }
    return (lo + hi) / 2
  }
  return {
    perimetro: Math.PI * (3 * (a0 + b0 + 40) - Math.sqrt((3 * (a0 + 20) + b0 + 20) * (a0 + 20 + 3 * (b0 + 20)))),
    ponto: (u, r) => {
      const th = u * Math.PI * 2
      const c = Math.cos(th)
      const s = Math.sin(th)
      const a = a0 + r
      const b = b0 + r
      const n = Math.hypot(c / a, s / b) || 1
      return [a * c, b * s, c / a / n, s / b / n]
    },
    dentro: (X, Z, r) => (X / (a0 + r)) ** 2 + (Z / (b0 + r)) ** 2 <= 1,
    rho,
  }
}

/** Retângulo de cantos redondos (raio r0 na beira do campo); os raios do anel ficam sempre perpendiculares. */
export function retangulo(a0: number, b0: number, r0: number): Forma {
  const lx = a0 - r0
  const lz = b0 - r0
  const arco = (Math.PI / 2) * (r0 + 20)
  const L = [lz, arco, 2 * lx, arco, 2 * lz, arco, 2 * lx, arco, lz]
  const total = L.reduce((a, b) => a + b, 0)
  const acum: number[] = []
  L.reduce((a, b) => (acum.push(a / total), a + b), 0)
  acum.push(1)
  const canto = (cx: number, cz: number, a: number, r: number): [number, number, number, number] => [cx + (r0 + r) * Math.cos(a), cz + (r0 + r) * Math.sin(a), Math.cos(a), Math.sin(a)]
  const sdf = (X: number, Z: number) => {
    const qx = Math.abs(X) - lx
    const qz = Math.abs(Z) - lz
    return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r0
  }
  return {
    perimetro: total,
    ponto: (u0, r) => {
      const u = ((u0 % 1) + 1) % 1
      let i = 0
      while (i < 8 && u >= acum[i + 1]!) i++
      const t = (u - acum[i]!) / (acum[i + 1]! - acum[i]!)
      const h = Math.PI / 2
      switch (i) {
        case 0: return [a0 + r, t * lz, 1, 0]
        case 1: return canto(lx, lz, t * h, r)
        case 2: return [lx - t * 2 * lx, b0 + r, 0, 1]
        case 3: return canto(-lx, lz, h + t * h, r)
        case 4: return [-(a0 + r), lz - t * 2 * lz, -1, 0]
        case 5: return canto(-lx, -lz, 2 * h + t * h, r)
        case 6: return [-lx + t * 2 * lx, -(b0 + r), 0, -1]
        case 7: return canto(lx, -lz, 3 * h + t * h, r)
        default: return [a0 + r, -lz + t * lz, 1, 0]
      }
    },
    dentro: (X, Z, r) => sdf(X, Z) <= r,
    rho: sdf,
  }
}

// ---------- Receita do estádio ----------
/** Perfil da arquibancada: pontos [rho, y] da beira do campo até o alto (mesmo número de pontos nos 4 lados). */
export type Perfil = ReadonlyArray<readonly [number, number]>
export interface Lados<T> { norte: T; sul: T; leste: T; oeste: T }

export interface Fachada {
  /** Metros ao longo do contorno. */
  m: number
  u: number
  /** X do ponto do contorno (meio do lado = 0 nos lados compridos). */
  x: number
  y: number
  /** Altura total da fachada nesse ponto. */
  alt: number
  nx: number
  nz: number
  luz: number
}

export interface Teto {
  /** Rho da borda de dentro (metros depois da beira do campo). */
  dentro: number
  /** Altura acima do alto da arquibancada. */
  folga: number
  /** Lados cobertos (pela normal do contorno); sem = todos. */
  cobre?: (nx: number, nz: number) => boolean
  cor: string
  borda: string
  /** Metros entre as vigas. */
  vigas: number
  /** Faixa translúcida na borda de dentro. */
  translucido?: boolean
  /** Inclinação (metros que sobe da borda de fora para a de dentro). */
  sobe?: number
  /** Espessura do teto em metros (faixa de pé na borda de dentro e na de fora); sem = chapa fina dos especiais. */
  espessura?: number
}

export interface Estrutura {
  forma: Forma
  perfis: Lados<Perfil>
  /** Metros entre o alto da arquibancada e a fachada. */
  recuo: number
  teto: Teto | null
  fachada: (f: Fachada) => string
  /** Barriga da fachada para fora (Beira-Rio). */
  bojo?: number
  pista?: boolean
  entorno: string
  ocupacao: number
  cadeira: string
  /** Pintura das cadeiras (letreiros, escudos) pelo ponto do chão (X, Z) e pela altura na arquibancada (s de 0 a 1). */
  pintura?: (X: number, Z: number, s: number) => string | null
  /** Piso pronto de um trecho da arquibancada (sem fileiras nem torcida): geral de pé, setor em obra. */
  piso?: (X: number, Z: number, s: number) => string | null
  /** Nível do gramado (1 esburacado a 5 tapete em xadrez); sem = listras dos estádios especiais. */
  gramado?: number
  /** Cor das escadas (padrão: concreto). */
  escada?: string
  /** Refletores em postes finos (estádio pequeno) em vez de torres. */
  postes?: boolean
  vidro?: string
  placas?: readonly string[]
  pilares?: { n: number; sai: number; largura: number; cor: string }
  torres?: ReadonlyArray<readonly [number, number, number]>
  /** Enfeites; comFachada = false no panorama (a câmera fica no lado de fora de um dos lados). */
  extras?: (c: Cena, cores: readonly string[], comFachada: boolean) => void
}

function pesos(nx: number, nz: number): [number, number, number, number] {
  const k = 6
  const w = [Math.max(0, nz) ** k, Math.max(0, -nz) ** k, Math.max(0, nx) ** k, Math.max(0, -nx) ** k] as [number, number, number, number]
  const s = w[0] + w[1] + w[2] + w[3] || 1
  return [w[0] / s, w[1] / s, w[2] / s, w[3] / s]
}

/** Dados do anel num ponto do contorno (com cache: é chamado milhões de vezes). */
interface Corte { x: number; z: number; nx: number; nz: number; pf: Array<[number, number]>; topo: number; fundo: number; coberto: boolean }
const CORTES = 4096
function cortes(e: Estrutura): (u: number) => Corte {
  const cache: Array<Corte | undefined> = new Array(CORTES + 1)
  return (u0: number) => {
    const u = ((u0 % 1) + 1) % 1
    const i = Math.round(u * CORTES)
    const c = cache[i]
    if (c) return c
    const [x, z, nx, nz] = e.forma.ponto(i / CORTES, 0)
    const [wn, ws, wl, wo] = pesos(nx, nz)
    const { norte, sul, leste, oeste } = e.perfis
    const pf = norte.map((p, k) => [
      wn * p[0] + ws * sul[k]![0] + wl * leste[k]![0] + wo * oeste[k]![0],
      wn * p[1] + ws * sul[k]![1] + wl * leste[k]![1] + wo * oeste[k]![1],
    ] as [number, number])
    const topo = Math.max(...pf.map((p) => p[1]))
    const novo = { x, z, nx, nz, pf, topo, fundo: pf[pf.length - 1]![0], coberto: !!e.teto && (!e.teto.cobre || e.teto.cobre(nx, nz)) }
    cache[i] = novo
    return novo
  }
}

const avaliar = (pf: Array<[number, number]>, s: number) => {
  const m = pf.length - 1
  const k = Math.min(m - 1, Math.floor(s * m))
  const f = s * m - k
  const a = pf[k]!
  const b = pf[k + 1]!
  return { k, f, rho: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, a, b }
}

/** Maior alcance do estádio (metros do centro) em X e em Z. */
export function extensao(e: Estrutura): [number, number] {
  const corte = cortes(e)
  let ax = 0
  let az = 0
  for (let i = 0; i < 360; i++) {
    const c = corte(i / 360)
    const [x, z] = e.forma.ponto(i / 360, c.fundo + e.recuo + (e.bojo ?? 0) + (c.coberto ? 2 : 0))
    ax = Math.max(ax, Math.abs(x))
    az = Math.max(az, Math.abs(z))
  }
  return [ax, az]
}

/** Maior distância da fachada (ou do teto) até a beira do campo, em metros. */
export function alcanceExterno(e: Estrutura): number {
  const corte = cortes(e)
  let m = 0
  for (let i = 0; i < 128; i++) {
    const c = corte(i / 128)
    m = Math.max(m, c.fundo + e.recuo + (e.bojo ?? 0) + (c.coberto ? 2 : 0))
  }
  return m
}

/** Altura média do alto do estádio (com o teto). */
export function alturaDoEstadio(e: Estrutura): number {
  const corte = cortes(e)
  let s = 0
  for (let i = 0; i < 64; i++) {
    const c = corte(i / 64)
    s += c.topo + (c.coberto ? e.teto!.folga : 0)
  }
  return s / 64
}

// ---------- Campo ----------
/** Gramado pelo nível: 1 esburacado (carecas de terra nas áreas e no meio), 2 ralo, 3 listras leves, 4 listras, 5 xadrez. */
function gramadoDoNivel(n: number, X: number, Z: number): string {
  const faixa = Math.floor((X + 60) / 7.5) % 2 === 0
  if (n >= 5) return faixa !== (Math.floor((Z + 40) / 6.8) % 2 === 0) ? '#3a9638' : '#4bad46'
  if (n === 4) return faixa ? '#3f9a3a' : '#49a944'
  if (n === 3) return faixa ? '#4a9c3e' : '#50a343'
  const ax = Math.abs(X)
  const gasto = (ax > 41 && Math.abs(Z) < 11 ? 1 - (Math.abs(Z) / 11) * 0.6 : 0) + (Math.hypot(X, Z) < 9 ? 0.6 : 0) + (ax < 30 && Math.abs(Z) < 4 ? 0.3 : 0)
  const mancha = ru(Math.floor(X / 3), Math.floor(Z / 3), 31) * 0.5 + ru(Math.floor(X), Math.floor(Z), 32) * 0.5
  const limite = n === 1 ? 0.78 - gasto * 0.5 : 0.93 - gasto * 0.3
  if (mancha > limite) return mancha > limite + 0.08 ? '#a4865a' : '#8f9a4a'
  if (n === 1) return ru(Math.floor(X / 2), Math.floor(Z / 2), 33) < 0.5 ? '#6f9e3e' : '#78a646'
  return ru(Math.floor(X / 2), Math.floor(Z / 2), 33) < 0.5 ? '#559e3e' : '#5ca644'
}

const TRILHA = (X: number, Z: number) => {
  const ax = Math.abs(X)
  return (ax <= 42.195 ? Math.abs(Z) : Math.hypot(ax - 42.195, Z)) - 36.5
}

/** Cor do chão dentro do anel (campo, linhas, pista de atletismo), ou null fora dele. */
export function corDoCampo(e: Estrutura, X: number, Z: number): string | null {
  if (!e.forma.dentro(X, Z, 0)) return null
  const dentro = Math.abs(X) <= 52.5 && Math.abs(Z) <= 34
  if (dentro) {
    let cor = e.gramado ? gramadoDoNivel(e.gramado, X, Z) : Math.floor((X + 60) / 7.5) % 2 === 0 ? '#3f9a3a' : '#49a944'
    // campo ruim: a cal das linhas falha aqui e ali
    const falha = e.gramado !== undefined && e.gramado <= 2 && ru(Math.floor(X * 1.5), Math.floor(Z * 1.5), 23) < (e.gramado === 1 ? 0.3 : 0.12)
    const linha = (a: number, b: number) => !falha && Math.abs(a - b) < 0.5
    if (linha(Math.abs(X), 52.5) || linha(Math.abs(Z), 34) || linha(X, 0) || linha(Math.hypot(X, Z), 9.15)) cor = '#f2f6f0'
    if (Math.abs(Z) <= 20.2 && linha(Math.abs(X), 36) && Math.abs(X) > 30) cor = '#f2f6f0'
    if (Math.abs(X) > 36 && linha(Math.abs(Z), 20.16)) cor = '#f2f6f0'
    if (Math.abs(Z) <= 9.2 && linha(Math.abs(X), 47) && Math.abs(X) > 46) cor = '#f2f6f0'
    if (Math.abs(X) > 47 && linha(Math.abs(Z), 9.16)) cor = '#f2f6f0'
    return cor
  }
  if (e.pista) {
    const d = TRILHA(X, Z)
    if (d >= 0 && d <= 9.8) return d % 1.22 < 0.12 ? '#e9d6c8' : ru(Math.floor(X * 2), Math.floor(Z * 2), 9) < 0.1 ? '#b24a32' : '#bf5638'
    if (d > 9.8 && d < 11) return '#cfc8ba'
  }
  return e.entorno
}

// ---------- Estádio ----------
export interface OpcoesEstadio {
  /** Trecho do contorno a desenhar (0..1 a partir do leste; pode passar de 1). */
  de?: number
  ate?: number
  fachada?: boolean
  /** Enfeites do lado de fora (portão, placa do nome); padrão: junto com a fachada. */
  enfeitesDeFora?: boolean
}

export function desenharEstadio(c: Cena, e: Estrutura, cores: readonly string[], op: OpcoesEstadio = {}) {
  const de = op.de ?? 0
  const ate = op.ate ?? 1
  const U = (u: number) => de + u * (ate - de)
  const corte = cortes(e)
  const per = e.forma.perimetro
  const L = c.proj.luz
  const escuro = (cor: string, luz: number) => (luz > 0.6 ? cor : luz > 0.3 ? escurecer(cor, 0.1) : escurecer(cor, 0.22))

  // Muro da beira do campo com as placas
  const placas = e.placas ?? ['#10204a', '#c0282c', '#f2f2f2', '#1a7a3a', '#e8a020', '#1a3a9a']
  c.superficie((u, v) => {
    const k = corte(U(u))
    const [x, z] = e.forma.ponto(U(u), k.pf[0]![0] - 0.3)
    return [x, v * Math.max(1, k.pf[0]![1]), z]
  }, (u, v) => {
    const m = U(u) * per
    const p = Math.floor(m / 14)
    const fundo = placas[((p % placas.length) + placas.length) % placas.length]!
    return v > 0.35 && v < 0.75 && Math.floor(m * 1.5) % 5 < 3 && Math.floor(m / 2) % 7 > 1 ? (fundo === '#f2f2f2' ? '#2a2a2a' : '#ffffff') : fundo
  }, 1600, 6)

  // Arquibancada: fileiras, escadas, torcida, camarotes; sombra do teto
  c.superficie((u, s) => {
    const k = corte(U(u))
    const { rho, y } = avaliar(k.pf, s)
    const [x, z] = e.forma.ponto(U(u), rho)
    return [x, y, z]
  }, (u, s, luz) => {
    const uu = U(u)
    const k = corte(uu)
    const { k: seg, f, rho, y, a, b } = avaliar(k.pf, s)
    const m = uu * per
    const dr = b[0] - a[0]
    const dy = b[1] - a[1]
    let cor: string
    let pronto: string | null = null
    if (e.piso) {
      const [X, Z] = e.forma.ponto(uu, rho)
      pronto = e.piso(X, Z, s)
    }
    if (pronto) cor = pronto
    else if (dy > 1.3 * dr) {
      // camarotes: parapeito claro em cima, vidro com montantes
      const h = f * dy
      if (h > dy - 0.9) cor = '#d8d2c6'
      else if (h < 0.4) cor = '#5d6470'
      else cor = Math.floor(m / 1.6) % 6 === 0 ? '#59606a' : (Math.floor(m / 1.6) + Math.floor(h * 2)) % 9 < 2 ? '#8fc0e0' : (e.vidro ?? '#2f4f78')
    } else {
      const comp = Math.hypot(dr, dy)
      const fila = f * comp / 0.85
      const fileira = Math.floor(fila) + seg * 97
      const q = fila % 1
      const coluna = Math.floor(m / 0.55)
      let cadeira = e.cadeira
      if (e.pintura) {
        const [X, Z] = e.forma.ponto(uu, rho)
        cadeira = e.pintura(X, Z, s) ?? e.cadeira
      }
      if (m % 22 < 1.1) cor = e.escada ?? (fileira % 2 === 0 ? '#cbc5b9' : '#b2ac9f')
      else if (q < 0.28) cor = escurecer(cadeira, 0.35)
      else if (ru(coluna, fileira, 17) > e.ocupacao) cor = cadeira
      else {
        const mancha = ru(Math.floor(coluna / 7), Math.floor(fileira / 3), 5)
        cor = mancha < 0.5 ? (ru(coluna, fileira, 2) < 0.9 ? cores[0]! : cores[1]!) : corCamisa(cores, 0.2 + ru(coluna, fileira, 2) * 0.8)
        if (q < 0.5 && coluna % 2 === 0) cor = PELES[1 + Math.floor(ru(fileira, coluna, 9) * 3)]!
        else if (coluna % 2 === 1) cor = escurecer(cor, 0.15)
      }
    }
    if (k.coberto && e.teto) {
      const yt = k.topo + e.teto.folga
      const th = (yt - y) / L[1]
      const alcance = rho + (L[0] * k.nx + L[2] * k.nz) * th
      if (th > 0 && alcance >= e.teto.dentro && alcance <= k.fundo + e.recuo + 2) return misturar(cor, '#18202c', 0.5)
    }
    return luz < 0.4 ? escurecer(cor, 0.12) : cor
  }, 2400, 160)

  // Laje do alto (entre a última fileira e a fachada)
  if (e.recuo > 0.5) {
    c.superficie((u, w) => {
      const k = corte(U(u))
      const [x, z] = e.forma.ponto(U(u), k.fundo + w * e.recuo)
      return [x, k.topo + 0.9 * (w < 0.15 ? w / 0.15 : 1), z]
    }, (u, w, luz) => escuro(w < 0.15 ? '#d8d2c6' : Math.floor(U(u) * per / 6) % 2 ? '#a8a295' : '#b2ac9f', luz), 1600, 8)
  }

  // Teto
  const t = e.teto
  if (t) {
    c.superficie((u, w) => {
      const k = corte(U(u))
      const fora = k.fundo + e.recuo + (e.bojo ?? 0) * 0.3 + 2
      const rho = t.dentro + w * (fora - t.dentro)
      const [x, z] = e.forma.ponto(U(u), rho)
      return [x, k.topo + t.folga + (t.sobe ?? 0) * (1 - w), z]
    }, (u, w, luz) => {
      const uu = U(u)
      if (!corte(uu).coberto) return null
      const m = uu * per
      let cor: string
      if (w < 0.03) cor = t.borda
      else if (t.translucido && w < 0.3) cor = Math.floor(m / t.vigas) % 2 ? '#d7e2ea' : '#cdd9e2'
      else cor = (m / t.vigas) % 1 < 0.1 ? escurecer(t.cor, 0.14) : t.cor
      if (w > 0.97) cor = t.borda
      return luz > 0.6 ? cor : luz > 0.3 ? escurecer(cor, 0.06) : escurecer(cor, 0.2)
    }, 2600, 50)
    // borda externa de pé
    const esp = t.espessura ?? 2.4
    c.superficie((u, v) => {
      const k = corte(U(u))
      const [x, z] = e.forma.ponto(U(u), k.fundo + e.recuo + (e.bojo ?? 0) * 0.3 + 2)
      return [x, k.topo + t.folga - esp / 2 + v * esp, z]
    }, (u, _v, luz) => (corte(U(u)).coberto ? escuro(t.borda, luz) : null), 2400, 6)
    // teto com corpo: faixa de pé na borda de dentro, com a treliça por baixo
    if (t.espessura) {
      c.superficie((u, v) => {
        const k = corte(U(u))
        const [x, z] = e.forma.ponto(U(u), t.dentro)
        return [x, k.topo + t.folga + (t.sobe ?? 0) - t.espessura! * v, z]
      }, (u, v, luz) => {
        if (!corte(U(u)).coberto) return null
        const m = U(u) * per
        const trelica = v > 0.35 && Math.abs(((m + v * 3) % 3) - 1.5) < 0.35
        const cor = v < 0.3 ? t.borda : trelica ? escurecer(t.borda, 0.35) : escurecer(t.borda, 0.18)
        return escuro(cor, Math.max(luz, 0.45))
      }, 2600, 8)
    }
  }

  // Fachada (parede de fora)
  if (op.fachada !== false) {
    c.superficie((u, v) => {
      const k = corte(U(u))
      const alt = k.topo + (k.coberto && t ? t.folga - 1.2 : 0.9)
      const [x, z] = e.forma.ponto(U(u), k.fundo + e.recuo + (e.bojo ?? 0) * Math.sin(Math.PI * Math.min(1, v * 1.1)))
      return [x, v * alt, z]
    }, (u, v, luz) => {
      const uu = U(u)
      const k = corte(uu)
      const alt = k.topo + (k.coberto && t ? t.folga - 1.2 : 0.9)
      return e.fachada({ m: uu * per, u: uu, x: k.x, y: v * alt, alt, nx: k.nx, nz: k.nz, luz })
    }, 2600, 90)
    const p = e.pilares
    if (p) {
      for (let i = 0; i < p.n; i++) {
        const u = (i + 0.5) / p.n
        if (u < de || u > ate) continue
        const k = corte(u)
        const alt = k.topo + (k.coberto && t ? t.folga : 0.9)
        const base = k.fundo + e.recuo
        const tang: [number, number] = [-k.nz, k.nx]
        const em = (r: number, y: number, lado: number): V3 => {
          const [x, z] = e.forma.ponto(u, base + r)
          return [x + tang[0] * lado, y, z + tang[1] * lado]
        }
        for (const lado of [-1, 1]) c.superficie((a, v) => em(a * p.sai, v * alt, (lado * p.largura) / 2), (_a, _v, luz) => escuro(p.cor, luz), 8, 60)
        c.superficie((a, v) => em(p.sai, v * alt, (a - 0.5) * p.largura), (_a, _v, luz) => (luz > 0.6 ? clarear(p.cor, 0.06) : escuro(p.cor, luz)), 6, 60)
      }
    }
  }

  // Traves
  for (const s of [-1, 1]) {
    const g = 52.5 * s
    linha3d(c, [g, 0, -3.66], [g, 2.44, -3.66], '#ffffff')
    linha3d(c, [g, 0, 3.66], [g, 2.44, 3.66], '#ffffff')
    linha3d(c, [g, 2.44, -3.66], [g, 2.44, 3.66], '#ffffff')
    for (let z = -3.4; z <= 3.4; z += 0.8) linha3d(c, [g, 2.3, z], [g + 1.8 * s, 0.1, z], '#d8dde0')
  }

  // Torres de luz
  const g = e.postes ? 0.6 : 1
  for (const [X, Z, h] of e.torres ?? []) {
    c.caixa(X - 0.6 * g, Z - 0.6 * g, 1.2 * g, 1.2 * g, h, '#8a8f96', '#6a6f76')
    c.caixa(X - 3 * g, Z - 0.5, 6 * g, 1, 3 * g, '#5a5f66', '#b8bcc0', false, 0, h)
    const face = Z - 0.6 * Math.sign(Z || 1)
    c.superficie((a, v) => [X - 3 * g + a * 6 * g, h + v * 3 * g, face], (a, v) => ((Math.floor(a * 6) + Math.floor(v * 3)) % 2 ? '#fffbe0' : '#f0e8b0'), 14, 8)
  }
  e.extras?.(c, cores, op.enfeitesDeFora ?? op.fachada !== false)
}

/** Fachada de concreto com faixas de andar, vidro no térreo e janelinhas. */
export function fachadaConcreto(base: string, faixa: string, vidro = '#3a5a7a') {
  return (f: Fachada) => {
    let cor = Math.floor(f.y / 3.2) % 2 === 0 ? base : faixa
    if (f.y < 3.2) cor = f.m % 4 < 2.6 ? vidro : '#5d87a8'
    else if (f.y % 3.2 > 1.2 && f.y % 3.2 < 2.2 && f.m % 5 < 2) cor = escurecer(base, 0.35)
    if (f.y > f.alt - 0.8) cor = clarear(base, 0.08)
    return f.luz > 0.6 ? clarear(cor, 0.05) : f.luz < 0.3 ? escurecer(cor, 0.18) : cor
  }
}

export const sombrear = (cor: string, luz: number) => (luz > 0.6 ? clarear(cor, 0.05) : luz < 0.3 ? escurecer(cor, 0.2) : cor)
