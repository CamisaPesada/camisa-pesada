// Cena do Vestiario em pixel art (Fase B da Tela 6). Refeita a pedido do dono em 2026-12-28 ("o
// vestiario e uma imagem feita de forma preguicosa"; prototipo aprovado no chat): uma sala em
// perspectiva de um ponto, com armarios de madeira e as camisas do jogo penduradas, banco, maca,
// quadro-negro com a formacao a giz, luminarias no teto, sombras e o tunel com a luz do campo no fundo.
// Sem bonequinhos (pedido do dono): so a sala, pintada com as cores e o padrao do uniforme usado no jogo.
// Como e desenhada: cada pixel lanca um raio numa sala 3D feita de caixas; o material atingido e a luz
// das 3 luminarias (com sombra) escolhem o tom numa rampa de 6 cores, sem degrade suave (pixel art).
// So desenho: nada muda no jogo. Resolucao nativa ampliada por CSS (Regra R1.2).
import type { Uniforme } from '../tipos/dominio'
import { hexParaRgb, luminancia } from './paleta'
import { corNaCamisa, TRONCO_CAMISA } from './uniforme'

export const LARGURA_VESTIARIO = 256
export const ALTURA_VESTIARIO = 144

export interface OpcoesVestiario {
  /** Uniforme do time no jogo: parede, faixas, escudo, flamulas e camisas penduradas. */
  uniforme: Uniforme
  /** Linhas da formacao do quadro, de tras para frente (4-4-2 = [4, 4, 2]). */
  linhas: readonly number[]
  /** Placar do time e do rival: muda o rabisco do quadro (seta de ataque perdendo, muralha ganhando). */
  placar: readonly [number, number]
}

type Cor = readonly [number, number, number]
type Vetor = readonly [number, number, number]

// ------------------------------------------------------------------ camera e sala (metros)
const CX = 128
const CY = 58
const FOCO = 78
const CAMERA: Vetor = [0, 1.55, 0]
const SALA = { x: 3.4, y: 3.0, z: 7.0 }
/** Armarios: de Z0 a Z1, um a cada PASSO metros, nas duas paredes. */
const PASSO = 1.0
const Z0 = 1.3
const Z1 = 5.3
const LUZES: readonly Vetor[] = [
  [0, 2.92, 1.8],
  [0, 2.92, 3.6],
  [0, 2.92, 5.4],
]

type Material =
  | 'chao' | 'teto' | 'fundo' | 'parede_e' | 'parede_d'
  | 'madeira' | 'rodape' | 'banco' | 'metal' | 'moldura' | 'quadro' | 'maca' | 'toalha'
  | 'caixa_bolas' | 'garrafa' | 'bolsa' | 'toalha_clube'

interface Caixa {
  min: Vetor
  max: Vetor
  material: Material
}

function montarSala(): Caixa[] {
  const caixas: Caixa[] = []
  const caixa = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, material: Material) =>
    caixas.push({ min: [x0, y0, z0], max: [x1, y1, z1], material })
  for (const lado of [-1, 1]) {
    const parede = lado * SALA.x
    const frente = parede - lado * 0.38
    const [a, b] = parede < frente ? [parede, frente] : [frente, parede]
    for (let z = Z0; z <= Z1 + 0.01; z += PASSO) caixa(a, 0, z - 0.04, b, 2.45, z + 0.04, 'madeira') // divisorias
    caixa(a, 2.45, Z0 - 0.04, b, 2.58, Z1 + 0.04, 'madeira') // prateleira de cima
    caixa(a, 0, Z0 - 0.04, b, 0.12, Z1 + 0.04, 'rodape')
    const banco = frente - lado * 0.42
    const [b0, b1] = frente < banco ? [frente, banco] : [banco, frente]
    caixa(b0, 0.4, Z0 + 0.1, b1, 0.48, Z1 - 0.1, 'banco')
    for (const z of [Z0 + 0.3, (Z0 + Z1) / 2, Z1 - 0.3]) caixa(b0 + 0.04, 0, z - 0.04, b1 - 0.04, 0.4, z + 0.04, 'metal')
  }
  const zf = SALA.z
  // moldura do tunel
  caixa(-0.85, 0, zf - 0.12, -0.72, 2.25, zf, 'moldura')
  caixa(0.72, 0, zf - 0.12, 0.85, 2.25, zf, 'moldura')
  caixa(-0.85, 2.25, zf - 0.12, 0.85, 2.38, zf, 'moldura')
  // quadro-negro com a calha do giz
  caixa(-2.75, 0.95, zf - 0.06, -1.05, 2.15, zf, 'quadro')
  caixa(-2.82, 0.88, zf - 0.09, -0.98, 0.95, zf, 'moldura')
  // maca do massagista com a toalha dobrada
  caixa(-1.6, 0.62, 5.6, -0.4, 0.74, 6.2, 'maca')
  for (const x of [-1.55, -0.5]) for (const z of [5.65, 6.1]) caixa(x, 0, z, x + 0.06, 0.62, z + 0.06, 'metal')
  caixa(-1.55, 0.74, 5.65, -1.1, 0.8, 6.15, 'toalha')
  // banco do meio da sala com a toalha do clube dobrada em cima
  caixa(-0.35, 0.4, 2.1, 0.35, 0.48, 3.5, 'banco')
  for (const z of [2.2, 3.35]) caixa(-0.3, 0, z, 0.3, 0.4, z + 0.06, 'metal')
  caixa(-0.25, 0.48, 2.5, 0.2, 0.55, 2.85, 'toalha_clube')
  // cesto de bolas, bolsas e garrafinhas
  caixa(1.3, 0, 5.7, 1.9, 0.42, 6.3, 'caixa_bolas')
  caixa(-2.75, 0, 2.0, -2.35, 0.22, 2.6, 'bolsa')
  caixa(2.4, 0, 3.4, 2.8, 0.22, 4.0, 'bolsa')
  caixa(1.0, 0.48, 2.2, 1.08, 0.72, 2.28, 'garrafa')
  caixa(1.15, 0.48, 2.3, 1.23, 0.72, 2.38, 'garrafa')
  caixa(-1.3, 0, 2.6, -1.22, 0.24, 2.68, 'garrafa')
  return caixas
}

const CAIXAS = montarSala()

// ------------------------------------------------------------------ raios
const dot = (a: Vetor, b: Vetor) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const sub = (a: Vetor, b: Vetor): Vetor => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
function normalizar(v: Vetor): Vetor {
  const l = Math.sqrt(dot(v, v))
  return [v[0] / l, v[1] / l, v[2] / l]
}

/** Distancia e normal do raio ate a caixa (null se nao acerta). */
function raioNaCaixa(o: Vetor, d: Vetor, c: Caixa): { t: number; n: Vetor } | null {
  let tmin = -1e9
  let tmax = 1e9
  let n: Vetor = [0, 0, 0]
  for (let i = 0; i < 3; i++) {
    const a = c.min[i]
    const b = c.max[i]
    if (Math.abs(d[i]) < 1e-9) {
      if (o[i] < a || o[i] > b) return null
      continue
    }
    let t1 = (a - o[i]) / d[i]
    let t2 = (b - o[i]) / d[i]
    const sinal = t1 < t2 ? -1 : 1
    if (t1 > t2) [t1, t2] = [t2, t1]
    if (t1 > tmin) {
      tmin = t1
      n = [i === 0 ? sinal : 0, i === 1 ? sinal : 0, i === 2 ? sinal : 0]
    }
    if (t2 < tmax) tmax = t2
    if (tmin > tmax) return null
  }
  if (tmax < 1e-4) return null
  return { t: tmin > 1e-4 ? tmin : tmax, n }
}

interface Acerto {
  t: number
  n: Vetor
  material: Material
  objeto: number
}

const PAREDES: ReadonlyArray<{ eixo: number; valor: number; n: Vetor; material: Material }> = [
  { eixo: 0, valor: -SALA.x, n: [1, 0, 0], material: 'parede_e' },
  { eixo: 0, valor: SALA.x, n: [-1, 0, 0], material: 'parede_d' },
  { eixo: 1, valor: 0, n: [0, 1, 0], material: 'chao' },
  { eixo: 1, valor: SALA.y, n: [0, -1, 0], material: 'teto' },
  { eixo: 2, valor: SALA.z, n: [0, 0, -1], material: 'fundo' },
]

function acertar(o: Vetor, d: Vetor): Acerto {
  let melhor: Acerto = { t: 1e9, n: [0, 0, -1], material: 'fundo', objeto: -1 }
  for (const p of PAREDES) {
    if (Math.abs(d[p.eixo]) < 1e-9) continue
    const t = (p.valor - o[p.eixo]) / d[p.eixo]
    if (t > 1e-4 && t < melhor.t) melhor = { t, n: p.n, material: p.material, objeto: -1 }
  }
  CAIXAS.forEach((c, i) => {
    const r = raioNaCaixa(o, d, c)
    if (r && r.t < melhor.t) melhor = { t: r.t, n: r.n, material: c.material, objeto: i }
  })
  return melhor
}

function naSombra(p: Vetor, luz: Vetor): boolean {
  const dl = sub(luz, p)
  const dist = Math.sqrt(dot(dl, dl))
  const d = normalizar(dl)
  const o: Vetor = [p[0] + d[0] * 0.002, p[1] + d[1] * 0.002, p[2] + d[2] * 0.002]
  return CAIXAS.some((c) => {
    const r = raioNaCaixa(o, d, c)
    return r !== null && r.t < dist - 0.05
  })
}

// ------------------------------------------------------------------ texturas
/** Numeros 3x5 das camisas penduradas. */
const FONTE: Record<string, string> = {
  '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001',
  '5': '111100111001111', '6': '111100111101111', '7': '111001001001001', '8': '111101111101111', '9': '111101111001111',
}
const NUMEROS = [1, 4, 3, 10, 7, 9, 5, 8, 2, 11]

const BASE = {
  piso: [176, 170, 160], piso2: [150, 146, 140], rejunte: [96, 92, 90], teto: [176, 178, 184], teto_fio: [150, 150, 150],
  lampada: [255, 250, 225], azulejo: [216, 226, 228], tunel: [40, 36, 44], madeira: [170, 112, 62], parede_madeira: [128, 84, 50],
  fundo_armario: [120, 82, 52], rodape: [70, 50, 36], banco: [196, 140, 80], metal: [150, 156, 166], moldura: [110, 74, 44],
  quadro: [44, 78, 62], giz: [236, 240, 230], giz_cor: [250, 210, 60], maca: [60, 120, 170], toalha: [240, 240, 236],
  caixa_bolas: [60, 60, 70], garrafa: [70, 170, 220], chuteira: [30, 30, 34], placa: [210, 190, 120], luz_campo: [255, 244, 200],
  gramado_luz: [120, 200, 90], escudo_borda: [240, 200, 60], bolsa: [40, 46, 70], bola: [240, 240, 236], bola_preta: [40, 40, 44],
} as const satisfies Record<string, Cor>
type ChaveBase = keyof typeof BASE

/** O que o raio ve: um tom fixo (chave de BASE), uma cor do uniforme ou a luz do tunel. */
type Tom =
  | { tipo: 'fixo'; chave: ChaveBase }
  | { tipo: 'cor'; cor: Cor }
  | { tipo: 'tunel'; luz: number; chave: ChaveBase }

/** Materiais que brilham sozinhos (a luz da sala nao muda). */
const BRILHO: Partial<Record<ChaveBase, number>> = {
  lampada: 1.35, giz: 0.35, giz_cor: 0.3, escudo_borda: 0.6, luz_campo: 1.2, gramado_luz: 0.6,
}

const escurecer = (c: Cor, f: number): Cor => [c[0] * f, c[1] * f, c[2] * f]

/** Rampa de 6 tons: sombra puxada para o roxo, luz puxada para o amarelo. */
function rampa(base: Cor): Cor[] {
  const [r, g, b] = base
  const tons: Cor[] = []
  for (let i = 0; i < 6; i++) {
    const t = i / 5
    const k = 0.3 + t
    const luz = Math.max(0, t - 0.6)
    const limitar = (v: number) => Math.max(0, Math.min(255, Math.round(v)))
    tons.push([
      limitar(r * k * (1 - 0.25 * (1 - t)) + 16 * (1 - t) + 30 * luz),
      limitar(g * k * (1 - 0.3 * (1 - t)) + 6 * (1 - t) + 22 * luz),
      limitar(b * k * (1 - 0.05 * (1 - t)) + 28 * (1 - t)),
    ])
  }
  return tons
}

interface Cores {
  parede: Cor
  faixa: Cor
  flamula: Cor
  escudo: readonly [Cor, Cor]
  gola: Cor
  numero: Cor
  toalha: Cor
}

function coresDoUniforme(u: Uniforme): Cores {
  const [p, s, d] = u.cores
  const primaria = hexParaRgb(p)
  // numero: na camisa lisa, a cor (secundaria ou detalhes) que mais aparece sobre a principal; nas
  // outras, a de detalhes (a secundaria se mistura com as listras)
  const contraste = (h: string) => Math.abs(luminancia(h) - luminancia(p))
  const numero = u.padrao === 'liso' ? (contraste(s) >= contraste(d) ? s : d) : d
  return {
    parede: escurecer(primaria, 0.85),
    faixa: hexParaRgb(s),
    flamula: escurecer(primaria, 0.55),
    escudo: [primaria, hexParaRgb(s)],
    gola: hexParaRgb(d),
    numero: hexParaRgb(numero),
    toalha: hexParaRgb(s),
  }
}

function texturaDaCamisa(o: OpcoesVestiario, cores: Cores, k: number, u: number, y: number): Tom | null {
  const cu = (u - 0.5) / 0.36
  const cv = (y - 1.62) / 0.5
  const ac = Math.abs(cu)
  const corpo = ac < 0.62 && cv > -1 && cv < 0.72
  const manga = ac >= 0.62 && ac < 1 && cv > 0.2 && cv < 0.72 - (ac - 0.62) * 0.6
  if (!corpo && !manga) return null
  if (corpo && ac < 0.2 && cv > 0.6) return { tipo: 'cor', cor: cores.gola }
  if (corpo) {
    const num = String(NUMEROS[k % NUMEROS.length])
    const largura = 4 * num.length - 1
    const gx = Math.floor(((cu + 0.42) / 0.84) * largura)
    const gy = Math.floor(((0.45 - cv) / 0.9) * 5)
    if (gy >= 0 && gy < 5 && gx >= 0 && gx < largura && gx % 4 !== 3 && FONTE[num[Math.floor(gx / 4)]][gy * 3 + (gx % 4)] === '1') {
      return { tipo: 'cor', cor: cores.numero }
    }
  }
  // padrao do uniforme na grade da camisa grande (a mesma conta do boneco)
  const px = Math.min(TRONCO_CAMISA.largura - 1, Math.max(0, Math.floor(((cu + 0.62) / 1.24) * TRONCO_CAMISA.largura)))
  const py = Math.min(TRONCO_CAMISA.altura - 1, Math.max(0, Math.floor(((0.72 - cv) / 1.72) * TRONCO_CAMISA.altura)))
  return { tipo: 'cor', cor: hexParaRgb(corNaCamisa(o.uniforme, px, py, manga)) }
}

function texturaDoQuadro(o: OpcoesVestiario, u: number, v: number): Tom {
  if (u <= 0.04 || u >= 0.96 || v <= 0.06 || v >= 0.94) return { tipo: 'fixo', chave: 'moldura' }
  const giz: Tom = { tipo: 'fixo', chave: 'giz' }
  if (Math.abs(u - 0.5) < 0.012 || Math.abs(v - 0.09) < 0.02 || Math.abs(v - 0.91) < 0.02) return giz
  const elipse = (u - 0.5) ** 2 / 0.012 + (v - 0.5) ** 2 / 0.03
  if (elipse < 1 && elipse > 0.7) return giz
  // goleiro e as linhas da formacao (atacando para a direita)
  const pontos: Array<[number, number]> = [[0.1, 0.5]]
  const linhas = o.linhas.length > 0 ? o.linhas : [4, 4, 2]
  linhas.forEach((qtd, li) => {
    const x = 0.24 + (li * 0.62) / Math.max(1, linhas.length - 1)
    for (let k = 0; k < qtd; k++) pontos.push([x, 0.15 + ((k + 0.5) * 0.7) / qtd])
  })
  for (const [x, y] of pontos) if (Math.abs(u - x) < 0.03 && Math.abs(v - y) < 0.045) return giz
  const [nos, eles] = o.placar
  const cor: Tom = { tipo: 'fixo', chave: 'giz_cor' }
  if (nos < eles && u > 0.62 && u < 0.9 && Math.abs(v - 0.78 + (u - 0.62) * 1.6) < 0.03) return cor // seta: ir para cima
  if (nos > eles && Math.abs(u - 0.18) < 0.015 && Math.floor(v * 12) % 2 === 0 && v > 0.2 && v < 0.8) return cor // muralha
  return { tipo: 'fixo', chave: 'quadro' }
}

const frac = (v: number) => v - Math.floor(v)

function textura(o: OpcoesVestiario, cores: Cores, a: Acerto, p: Vetor): Tom {
  const [x, y, z] = p
  const fixo = (chave: ChaveBase): Tom => ({ tipo: 'fixo', chave })
  switch (a.material) {
    case 'chao': {
      const u = x / 0.45
      const v = z / 0.45
      if (frac(u) < 0.07 || frac(v) < 0.07) return fixo('rejunte')
      return fixo((Math.floor(u) + Math.floor(v)) % 2 === 0 ? 'piso' : 'piso2')
    }
    case 'teto':
      if (Math.abs(x) < 0.22 && LUZES.some((l) => Math.abs(z - l[2]) < 0.7)) return fixo('lampada')
      if (frac(x / 0.6) < 0.05 || frac(z / 0.6) < 0.05) return fixo('teto_fio')
      return fixo('teto')
    case 'fundo': {
      if (Math.abs(x) < 0.72 && y < 2.25) {
        // fim do tunel: a luz do campo e a grama
        if (Math.abs(x) < 0.34 && y > 0.25 && y < 1.75) return { tipo: 'tunel', luz: y > 1 ? 1.3 : 1.0, chave: y > 0.55 ? 'luz_campo' : 'gramado_luz' }
        return { tipo: 'tunel', luz: 0.15 + 0.5 * Math.max(0, 1 - Math.abs(Math.abs(x) - 0.34) / 0.4), chave: 'tunel' }
      }
      if (y < 0.12) return fixo('rodape')
      if (y < 1.3) {
        if (frac(x / 0.15) < 0.1 || frac(y / 0.15) < 0.1) return fixo('rejunte')
        return fixo('azulejo')
      }
      if (y < 1.38) return { tipo: 'cor', cor: cores.faixa }
      if (y > 2.42 && y < 2.95 && Math.abs(x) < 0.36) {
        // escudo do clube na parede: bico embaixo, listras nas cores do uniforme
        const u = x / 0.36
        const v = (y - 2.42) / 0.53
        const bico = Math.max(0, 0.35 - v) * 1.6
        if (Math.abs(u) < 1 - bico) {
          if (Math.abs(u) > 0.82 - bico || v > 0.9) return fixo('escudo_borda')
          return { tipo: 'cor', cor: cores.escudo[Math.floor((u + 1) * 3) % 2] }
        }
      }
      if (y > 2.5 && y < 2.86 && Math.abs(x) > 0.5 && Math.abs(x) < 1.6) return { tipo: 'cor', cor: cores.flamula }
      return { tipo: 'cor', cor: cores.parede }
    }
    case 'parede_e':
    case 'parede_d': {
      if (z > Z0 && z < Z1 && y < 2.45) {
        const k = Math.floor((z - Z0) / PASSO) + (a.material === 'parede_d' ? 5 : 0)
        const u = frac((z - Z0) / PASSO)
        if (y > 1.95 && y < 2.02 && Math.abs(u - 0.5) < 0.18) return fixo('metal') // cabide
        if (y >= 2.02 && y < 2.12 && Math.abs(u - 0.5) < 0.03) return fixo('metal')
        const camisa = texturaDaCamisa(o, cores, k, u, y)
        if (camisa) return camisa
        if (y > 0.18 && y < 0.3 && u > 0.2 && u < 0.8 && Math.abs(u - 0.5) > 0.05) return fixo('chuteira')
        if (y > 2.25 && y < 2.38 && u > 0.3 && u < 0.7) return fixo('placa')
        return fixo('fundo_armario')
      }
      if (y > 2.58) return { tipo: 'cor', cor: cores.parede }
      return fixo('parede_madeira')
    }
    case 'quadro':
      if (a.n[2] !== -1) return fixo('moldura')
      return texturaDoQuadro(o, (x + 2.75) / 1.7, (y - 0.95) / 1.2)
    case 'caixa_bolas':
      if (a.n[1] === 1) {
        const cu = frac(((x - 1.3) / 0.6) * 3) - 0.5
        const cv = frac(((z - 5.7) / 0.6) * 3) - 0.5
        const r = cu * cu + cv * cv
        if (r < 0.2) return fixo(r < 0.03 ? 'bola_preta' : 'bola')
      }
      return fixo('caixa_bolas')
    case 'toalha_clube':
      // faixa da cor principal no meio da toalha
      return { tipo: 'cor', cor: Math.abs(z - 2.675) < 0.05 ? cores.escudo[0] : cores.toalha }
    default:
      return fixo(a.material)
  }
}

// ------------------------------------------------------------------ desenho
const RAMPAS_FIXAS = Object.fromEntries(Object.entries(BASE).map(([k, c]) => [k, rampa(c)])) as Record<ChaveBase, Cor[]>
const SUPERFICIES: ReadonlySet<Material> = new Set<Material>(['chao', 'teto', 'fundo', 'parede_e', 'parede_d'])

/** Luz que chega no ponto: ambiente + 3 luminarias com sombra, cantos do chao mais escuros. */
function luzNoPonto(a: Acerto, p: Vetor): number {
  let luz = 0.22
  for (const l of LUZES) {
    const dl = sub(l, p)
    const dist2 = dot(dl, dl)
    const nd = Math.max(0, dot(a.n, normalizar(dl)))
    if (nd <= 0) continue
    const sombra = dist2 < 30 && naSombra(p, l) ? 0.35 : 1
    luz += (1.15 * nd * sombra) / (1 + 0.16 * dist2)
  }
  if (a.material === 'chao') {
    const canto = Math.min(SALA.x - Math.abs(p[0]) - 0.55, SALA.z - p[2])
    if (canto < 0.5) luz *= 0.65 + 0.7 * Math.max(0, canto)
    // reflexo das luminarias no piso encerado
    for (const l of LUZES) if (Math.abs(p[0]) < 0.5 && Math.abs(p[2] - l[2] * 1.15) < 0.35) luz += 0.25
  }
  return luz
}

export function desenharVestiario(o: OpcoesVestiario): Uint8ClampedArray<ArrayBuffer> {
  const L = LARGURA_VESTIARIO
  const A = ALTURA_VESTIARIO
  const cores = coresDoUniforme(o.uniforme)
  const px = new Uint8ClampedArray(new ArrayBuffer(L * A * 4))
  const objeto = new Int16Array(L * A)
  const rampasDaCor = new Map<string, Cor[]>()
  const rampaDaCor = (c: Cor) => {
    const chave = c.join(',')
    let r = rampasDaCor.get(chave)
    if (!r) {
      r = rampa(c)
      rampasDaCor.set(chave, r)
    }
    return r
  }
  for (let sy = 0; sy < A; sy++) {
    for (let sx = 0; sx < L; sx++) {
      const d = normalizar([(sx + 0.5 - CX) / FOCO, -(sy + 0.5 - CY) / FOCO, 1])
      const a = acertar(CAMERA, d)
      const p: Vetor = [CAMERA[0] + d[0] * a.t, CAMERA[1] + d[1] * a.t, CAMERA[2] + d[2] * a.t]
      const tom = textura(o, cores, a, p)
      let luz: number
      let tons: Cor[]
      if (tom.tipo === 'tunel') {
        luz = tom.luz
        tons = RAMPAS_FIXAS[tom.chave]
      } else if (tom.tipo === 'fixo' && BRILHO[tom.chave] !== undefined) {
        luz = (BRILHO[tom.chave] ?? 0) + 0.2
        tons = RAMPAS_FIXAS[tom.chave]
      } else {
        luz = luzNoPonto(a, p) * (1 - Math.min(0.35, a.t / 26)) // o fundo da sala um pouco mais escuro
        tons = tom.tipo === 'fixo' ? RAMPAS_FIXAS[tom.chave] : rampaDaCor(tom.cor)
      }
      // tom da rampa sem degrade: sobe de degrau a partir de 30% do caminho
      const v = Math.max(0, Math.min(0.999, luz / 1.4)) * (tons.length - 1)
      const c = tons[Math.min(tons.length - 1, Math.floor(v + 0.7))]
      const i = (sy * L + sx) * 4
      px[i] = c[0]
      px[i + 1] = c[1]
      px[i + 2] = c[2]
      px[i + 3] = 255
      objeto[sy * L + sx] = SUPERFICIES.has(a.material) ? -1 : a.objeto
    }
  }
  // contorno escuro dos moveis contra as paredes e o chao (leitura de pixel art)
  const original = px.slice()
  for (let sy = 1; sy < A - 1; sy++) {
    for (let sx = 1; sx < L - 1; sx++) {
      const k = sy * L + sx
      if (objeto[k] < 0) continue
      if (objeto[k + 1] === -1 || objeto[k - 1] === -1 || objeto[k + L] === -1 || objeto[k - L] === -1) {
        px[k * 4] = original[k * 4] * 0.55
        px[k * 4 + 1] = original[k * 4 + 1] * 0.5
        px[k * 4 + 2] = original[k * 4 + 2] * 0.6
      }
    }
  }
  return px
}

/** Linhas da formacao a partir do nome "4-4-2" (goleiro fora). */
export function linhasDaFormacao(nome: string): number[] {
  const partes = nome.split('-').map((p) => Number(p))
  return partes.every((n) => Number.isInteger(n) && n > 0) ? partes : [4, 4, 2]
}
