// Mapa do Brasil em pixel art (Secao 6, "Mapa Vivo"): contorno simplificado desenhado por codigo
// (coordenadas aproximadas da fronteira e do litoral, sem imagem externa). Estilo de mapa de fases de
// jogo 16-bit (pedido do dono em 2026-12-25, com referencia): mar com ondinhas, nuvens e pedras, a terra
// com barranco listrado no litoral, cada regiao com a sua vegetacao (floresta, mandacaru, ipe, morros,
// araucaria), Brasilia de marco, a rota de estrada (onibus) ou de voo (aviao) e o veiculo andando.
import { hexParaRgb } from './paleta'

/** Contorno aproximado do Brasil (longitude, latitude), no sentido horario a partir do Acre. */
export const CONTORNO_BRASIL: ReadonlyArray<readonly [number, number]> = [
  [-74.0, -7.5], [-72.9, -9.4], [-70.5, -11.0], [-69.0, -11.0], [-65.4, -9.8], [-64.5, -12.5], [-61.0, -13.5],
  [-60.1, -16.3], [-58.2, -16.3], [-58.1, -20.2], [-55.0, -22.3], [-54.6, -25.5], [-53.8, -27.1], [-55.8, -28.2],
  [-57.6, -30.2], [-56.0, -30.9], [-53.4, -33.7], [-50.7, -30.4], [-48.6, -28.0], [-48.5, -25.5], [-46.5, -24.0],
  [-44.0, -23.0], [-41.9, -22.9], [-40.9, -21.5], [-39.7, -19.5], [-39.0, -17.5], [-38.9, -13.5], [-37.5, -11.5],
  [-35.3, -9.0], [-34.8, -7.2], [-35.2, -5.4], [-37.2, -4.7], [-38.5, -3.7], [-41.5, -2.9], [-44.3, -2.5],
  [-46.5, -1.0], [-48.5, -0.8], [-50.0, 0.0], [-50.4, 1.8], [-51.6, 4.4], [-54.0, 2.3], [-56.5, 1.9], [-58.9, 1.3],
  [-60.0, 4.5], [-60.7, 5.2], [-63.3, 3.9], [-64.8, 1.6], [-66.8, 1.2], [-69.6, -1.1], [-69.9, -4.2], [-73.0, -5.0],
]

const LNG_MIN = -75
const LNG_MAX = -33.5
const LAT_MAX = 6.5
const LAT_MIN = -35

/** Lado do quadrado onde o Brasil e desenhado. */
const AREA = 144
/** Faixa de mar no alto (letreiro "RUMO A ..." e o nome da serie ficam ali). */
export const MAPA_TOPO = 24
export const MAPA_LARGURA = AREA
export const MAPA_ALTURA = MAPA_TOPO + AREA + 6

/** Ponto (lng, lat) dentro do contorno (par-impar). */
export function dentroDoBrasil(lng: number, lat: number): boolean {
  let dentro = false
  for (let i = 0, j = CONTORNO_BRASIL.length - 1; i < CONTORNO_BRASIL.length; j = i++) {
    const [xi, yi] = CONTORNO_BRASIL[i]
    const [xj, yj] = CONTORNO_BRASIL[j]
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) dentro = !dentro
  }
  return dentro
}

/** Pixel do mapa para uma coordenada (inteiro, dentro da tela). */
export function pixelDoMapa(lat: number, lng: number): [number, number] {
  const x = Math.round(((lng - LNG_MIN) / (LNG_MAX - LNG_MIN)) * (AREA - 1))
  const y = MAPA_TOPO + Math.round(((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * (AREA - 1))
  return [Math.max(0, Math.min(MAPA_LARGURA - 1, x)), Math.max(0, Math.min(MAPA_ALTURA - 1, y))]
}

const COR = {
  mar: '#4a98e0',
  onda: '#b4e0fc',
  contorno: '#16301e',
  barranco: '#f0a060',
  barrancoListra: '#c86a32',
  barrancoFundo: '#94461e',
  beira: '#b4ec6c',
  nuvem: '#fafafa',
  nuvemSombra: '#bcd4ec',
  pedra: '#7a7a8a',
  pedraClara: '#a8a8b8',
  estrada: '#f2d48c',
  estradaSombra: '#8a5a28',
  parada: '#f8d030',
  voo: '#ffffff',
  vooSombra: '#2c64a8',
  escuro: '#101018',
  branco: '#f4f4f4',
  classico: '#e83838',
  amarelo: '#f8d030',
}

type Regiao = 'norte' | 'nordeste' | 'centro' | 'sudeste' | 'sul'

/** Regiao aproximada pelo ponto (so para o desenho: vegetacao e cor do chao). */
function regiaoDoPonto(lng: number, lat: number): Regiao {
  if (lat < -24 || (lat < -22.5 && lng < -50)) return 'sul'
  if ((lat > -15 && lng > -46) || (lat > -10 && lng > -48.5) || (lat > -18.3 && lng > -41.5)) return 'nordeste'
  if (lat > -9 || (lng < -60 && lat > -13.5) || (lng > -50.5 && lng < -45.5 && lat > -13)) return 'norte'
  if (lng < -47 && lat > -24) return 'centro'
  return 'sudeste'
}

const CHAO: Readonly<Record<Regiao, readonly [string, string]>> = {
  norte: ['#2e9a3e', '#268434'],
  nordeste: ['#c4c460', '#b0ae4e'],
  centro: ['#9cc44c', '#8ab040'],
  sudeste: ['#5cc04c', '#4eac42'],
  sul: ['#76c862', '#66b454'],
}

/** Vegetacao de cada regiao (3 a 4 px; '.' e transparente). */
const ENFEITES: Readonly<Record<Regiao, { forma: readonly string[]; cores: Readonly<Record<string, string>> }>> = {
  norte: { forma: ['.aa.', 'aAAa', '.tt.'], cores: { a: '#1c6a2a', A: '#3cae46', t: '#6a3a1a' } },
  nordeste: { forma: ['c.c', 'ccc', '.c.'], cores: { c: '#2e7a34' } },
  centro: { forma: ['.y.', 'yYy', '.t.'], cores: { y: '#f0c030', Y: '#f8e070', t: '#6a3a1a' } },
  sudeste: { forma: ['.m..', 'mMm.', 'mmmm'], cores: { m: '#3a8e3a', M: '#9ade78' } },
  sul: { forma: ['aaa', '.a.', '.t.'], cores: { a: '#24603a', t: '#6a3a1a' } },
}

const hash = (x: number, y: number): number => (Math.imul(x + 1, 73856093) ^ Math.imul(y + 1, 19349663)) >>> 0

type Pixels = Uint8ClampedArray<ArrayBuffer>

function pincel(px: Pixels) {
  const pintar = (x: number, y: number, hex: string) => {
    if (x < 0 || y < 0 || x >= MAPA_LARGURA || y >= MAPA_ALTURA) return
    const [r, g, b] = hexParaRgb(hex)
    const i = (y * MAPA_LARGURA + x) * 4
    px[i] = r
    px[i + 1] = g
    px[i + 2] = b
    px[i + 3] = 255
  }
  /** Sombra: escurece o que ja esta pintado. */
  const escurecer = (x: number, y: number, f = 0.62) => {
    if (x < 0 || y < 0 || x >= MAPA_LARGURA || y >= MAPA_ALTURA) return
    const i = (y * MAPA_LARGURA + x) * 4
    px[i] = px[i] * f
    px[i + 1] = px[i + 1] * f
    px[i + 2] = px[i + 2] * f
  }
  /** Desenho de texto ('.' ou ' ' transparente), espelhado se pedido. */
  const carimbo = (forma: readonly string[], cores: Readonly<Record<string, string>>, x0: number, y0: number, espelho = false) => {
    const largura = Math.max(...forma.map((l) => l.length))
    forma.forEach((linha, dy) =>
      [...linha].forEach((c, dx) => {
        const cor = cores[c]
        if (cor) pintar(x0 + (espelho ? largura - 1 - dx : dx), y0 + dy, cor)
      }),
    )
  }
  return { pintar, escurecer, carimbo }
}

let mascaraGuardada: Uint8Array | null = null
/** 1 = terra, 0 = mar (calculado uma vez). */
function mascara(): Uint8Array {
  if (mascaraGuardada) return mascaraGuardada
  const m = new Uint8Array(MAPA_LARGURA * MAPA_ALTURA)
  for (let y = MAPA_TOPO; y < MAPA_TOPO + AREA; y++) {
    for (let x = 0; x < MAPA_LARGURA; x++) {
      const lng = LNG_MIN + ((x + 0.5) / AREA) * (LNG_MAX - LNG_MIN)
      const lat = LAT_MAX - ((y - MAPA_TOPO + 0.5) / AREA) * (LAT_MAX - LAT_MIN)
      if (dentroDoBrasil(lng, lat)) m[y * MAPA_LARGURA + x] = 1
    }
  }
  mascaraGuardada = m
  return m
}

/** Cursos aproximados (lng, lat), da nascente para a foz. */
const RIOS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [[-73.5, -4.3], [-70, -3.7], [-67, -3.3], [-64, -3.7], [-60, -3.2], [-57, -2.6], [-54.5, -2.2], [-52, -1.6], [-50.2, -0.6]],
  [[-45.2, -20.4], [-44.9, -17.2], [-43.6, -14.2], [-42.3, -11], [-40.5, -9.4], [-38.4, -9.7], [-36.6, -10.6]],
]
const NUVENS: ReadonlyArray<readonly [number, number]> = [[6, 5], [104, 3], [118, 150], [10, 154], [62, 162], [122, 96]]
const PEDRAS: ReadonlyArray<readonly [number, number]> = [[30, 160], [96, 158], [132, 140], [8, 110], [140, 70]]
const FORMA_NUVEM = ['..wwww....', '.wwwwwww..', 'wwwwwwwwww', '.ssssssss.']
const FORMA_PEDRA = ['.pp.', 'pPPp']
/** Congresso Nacional (Brasilia): as duas torres e as cupulas. */
const FORMA_CONGRESSO = ['...kk...', '..kwwk..', 'k.kwwk.k', 'kwkwwkwk', 'kkkkkkkk']

let baseGuardada: Pixels | null = null
/** Mar, terra, barrancos, vegetacao, nuvens e Brasilia (desenhado uma vez; cada mapa copia). */
function base(): Pixels {
  if (baseGuardada) return baseGuardada
  const m = mascara()
  const px = new Uint8ClampedArray(MAPA_LARGURA * MAPA_ALTURA * 4)
  const { pintar, carimbo } = pincel(px)
  const terra = (x: number, y: number) => x >= 0 && y >= 0 && x < MAPA_LARGURA && y < MAPA_ALTURA && m[y * MAPA_LARGURA + x] === 1
  // Divisa entre regioes sem linha reta: um empurraozinho de ate 1 grau, em blocos de 2 px
  const regiao = (x: number, y: number) => {
    const h = hash(x >> 1, y >> 1)
    const lng = LNG_MIN + ((x + 0.5) / AREA) * (LNG_MAX - LNG_MIN) + ((h % 5) - 2) * 0.45
    const lat = LAT_MAX - ((y - MAPA_TOPO + 0.5) / AREA) * (LAT_MAX - LAT_MIN) + (((h >> 5) % 5) - 2) * 0.45
    return regiaoDoPonto(lng, lat)
  }
  // Mar
  for (let y = 0; y < MAPA_ALTURA; y++) for (let x = 0; x < MAPA_LARGURA; x++) pintar(x, y, COR.mar)
  // Barranco: ate 3 px abaixo de toda terra que tem mar embaixo
  const barranco = new Uint8Array(MAPA_LARGURA * MAPA_ALTURA)
  for (let y = 0; y < MAPA_ALTURA; y++) {
    for (let x = 0; x < MAPA_LARGURA; x++) {
      if (!terra(x, y) || terra(x, y + 1)) continue
      for (let d = 1; d <= 3; d++) {
        if (terra(x, y + d)) break
        barranco[(y + d) * MAPA_LARGURA + x] = d
      }
    }
  }
  const ehBarranco = (x: number, y: number) => x >= 0 && y >= 0 && x < MAPA_LARGURA && y < MAPA_ALTURA && barranco[y * MAPA_LARGURA + x] > 0
  for (let y = 0; y < MAPA_ALTURA; y++) {
    for (let x = 0; x < MAPA_LARGURA; x++) {
      const d = barranco[y * MAPA_LARGURA + x]
      if (!d) continue
      const fundo = !ehBarranco(x, y + 1)
      pintar(x, y, fundo ? COR.barrancoFundo : x % 3 === 0 ? COR.barrancoListra : COR.barranco)
    }
  }
  // Terra: chao da regiao com textura e a beirada clara
  for (let y = 0; y < MAPA_ALTURA; y++) {
    for (let x = 0; x < MAPA_LARGURA; x++) {
      if (!terra(x, y)) continue
      const beira = !terra(x - 1, y) || !terra(x + 1, y) || !terra(x, y - 1) || !terra(x, y + 1)
      const [cor, textura] = CHAO[regiao(x, y)]
      pintar(x, y, beira ? COR.beira : hash(x, y) % 7 === 0 ? textura : cor)
    }
  }
  // Contorno escuro em volta da terra e do barranco
  const solido = (x: number, y: number) => terra(x, y) || ehBarranco(x, y)
  for (let y = 0; y < MAPA_ALTURA; y++) {
    for (let x = 0; x < MAPA_LARGURA; x++) {
      if (solido(x, y)) continue
      if (solido(x - 1, y) || solido(x + 1, y) || solido(x, y - 1) || solido(x, y + 1)) pintar(x, y, COR.contorno)
    }
  }
  // Rios (Amazonas e Sao Francisco): agua com a margem clara
  const rio = new Uint8Array(MAPA_LARGURA * MAPA_ALTURA)
  for (const curso of RIOS) {
    for (let k = 1; k < curso.length; k++) {
      const [xa, ya] = pixelDoMapa(curso[k - 1][1], curso[k - 1][0])
      const [xb, yb] = pixelDoMapa(curso[k][1], curso[k][0])
      const passos = Math.max(Math.abs(xb - xa), Math.abs(yb - ya), 1)
      for (let i = 0; i <= passos; i++) {
        const x = Math.round(xa + ((xb - xa) * i) / passos)
        const y = Math.round(ya + ((yb - ya) * i) / passos)
        if (terra(x, y)) rio[y * MAPA_LARGURA + x] = 1
      }
    }
  }
  for (let y = 0; y < MAPA_ALTURA; y++) {
    for (let x = 0; x < MAPA_LARGURA; x++) {
      if (!rio[y * MAPA_LARGURA + x]) continue
      pintar(x, y, COR.mar)
      if (terra(x, y - 1) && !rio[(y - 1) * MAPA_LARGURA + x]) pintar(x, y - 1, COR.beira)
    }
  }
  const semRio = (x: number, y: number) => terra(x, y) && !rio[y * MAPA_LARGURA + x] && !rio[(y + 1) * MAPA_LARGURA + x]
  const marLivre = (x: number, y: number, r: number) => {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (solido(x + dx, y + dy)) return false
    return true
  }
  // Ondinhas no mar
  for (let gy = 2; gy < MAPA_ALTURA; gy += 8) {
    for (let gx = (gy / 8) % 2 === 0 ? 1 : 6; gx < MAPA_LARGURA; gx += 10) {
      const x = gx + (hash(gx, gy) % 3)
      const y = gy + (hash(gy, gx) % 3)
      if (!marLivre(x + 1, y, 2)) continue
      pintar(x, y + 1, COR.onda)
      pintar(x + 1, y, COR.onda)
      pintar(x + 2, y + 1, COR.onda)
    }
  }
  // Nuvens e pedras (so onde e mar aberto)
  for (const [x, y] of PEDRAS) if (marLivre(x + 1, y, 2)) carimbo(FORMA_PEDRA, { p: COR.pedra, P: COR.pedraClara }, x, y)
  for (const [x, y] of NUVENS) if (marLivre(x + 4, y + 1, 4)) carimbo(FORMA_NUVEM, { w: COR.nuvem, s: COR.nuvemSombra }, x, y)
  // Vegetacao: um enfeite por quadradinho de 7 px, longe da beirada
  const [bx, by] = pixelDoMapa(-15.79, -47.88)
  for (let gy = MAPA_TOPO; gy < MAPA_TOPO + AREA; gy += 7) {
    for (let gx = 0; gx < MAPA_LARGURA; gx += 7) {
      const h = hash(gx, gy)
      if (h % 5 === 0) continue
      const x = gx + (h % 4)
      const y = gy + ((h >> 3) % 4)
      if (Math.abs(x - bx) < 7 && Math.abs(y - by) < 6) continue
      const r = regiao(x + 1, y + 1)
      const e = ENFEITES[r]
      let cabe = true
      for (let dy = -1; dy <= e.forma.length && cabe; dy++) for (let dx = -1; dx <= 4 && cabe; dx++) if (!semRio(x + dx, y + dy) || !terra(x + dx - 1, y + dy) || !terra(x + dx + 1, y + dy)) cabe = false
      if (cabe) carimbo(e.forma, e.cores, x, y)
    }
  }
  // Brasilia: o Congresso de marco
  carimbo(FORMA_CONGRESSO, { k: COR.escuro, w: '#e8e8f0' }, bx - 4, by - 4)
  baseGuardada = px
  return px
}

/** Copia da base para desenhar por cima. */
function quadro(): { px: Pixels } & ReturnType<typeof pincel> {
  const px = new Uint8ClampedArray(base())
  return { px, ...pincel(px) }
}

export type VeiculoNoMapa = 'onibus' | 'aviao' | 'jatinho'

/** Pontos da rota (de 1 em 1 px): estrada pouco curva no onibus, arco alto no aviao. */
export function rotaDaViagem(de: { lat: number; lng: number }, para: { lat: number; lng: number }, veiculo: VeiculoNoMapa): Array<readonly [number, number]> {
  const [x0, y0] = pixelDoMapa(de.lat, de.lng)
  const [x1, y1] = pixelDoMapa(para.lat, para.lng)
  const dx = x1 - x0
  const dy = y1 - y0
  const comprimento = Math.max(1, Math.hypot(dx, dy))
  // Ponto de controle: para o lado de cima da reta (normal com y negativo)
  let nx = -dy / comprimento
  let ny = dx / comprimento
  if (ny > 0) {
    nx = -nx
    ny = -ny
  }
  const curva = comprimento * (veiculo === 'onibus' ? 0.12 : 0.3)
  const cx = (x0 + x1) / 2 + nx * curva
  const cy = (y0 + y1) / 2 + ny * curva
  const passos = Math.ceil(comprimento * 2) + 2
  const pontos: Array<readonly [number, number]> = []
  for (let i = 0; i <= passos; i++) {
    const t = i / passos
    const x = Math.round((1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1)
    const y = Math.round((1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1)
    const ultimo = pontos[pontos.length - 1]
    if (!ultimo || ultimo[0] !== x || ultimo[1] !== y) pontos.push([x, Math.max(1, y)])
  }
  return pontos
}

const FORMA_ONIBUS = ['.kkkkkkkkk.', 'krrrrrrrrrk', 'krwwrwwrwwk', 'krrrrrrrrrk', 'kRRRRRRRRyk', '.kgk...kgk.']
const FORMA_AVIAO = ['kk...........', 'kbk...kkk....', 'kbbkkkkwkkkk.', 'kwwwwwwwwwwwk', 'kbbbbbbbbbwwk', '.kkkkkwwkkkk.', '......kk.....']
const CORES_VEICULO: Readonly<Record<VeiculoNoMapa, Readonly<Record<string, string>>>> = {
  onibus: { k: COR.escuro, r: '#e04030', R: '#a02818', w: '#a8e0f8', y: '#f8e070', g: '#505060' },
  aviao: { k: COR.escuro, w: '#f8f8f8', b: '#2f6fd8' },
  jatinho: { k: COR.escuro, w: '#34344a', b: '#f8c838' },
}

/** O veiculo centrado em (x, y), virado para onde vai; o aviao deixa a sombra no chao. */
function desenharVeiculo(p: ReturnType<typeof pincel>, veiculo: VeiculoNoMapa, x: number, y: number, paraEsquerda: boolean) {
  const forma = veiculo === 'onibus' ? FORMA_ONIBUS : FORMA_AVIAO
  const largura = forma[0].length
  const x0 = x - Math.floor(largura / 2)
  const y0 = y - Math.floor(forma.length / 2) - (veiculo === 'onibus' ? 1 : 3)
  if (veiculo !== 'onibus') for (let d = -4; d <= 4; d++) p.escurecer(x + d, y + 4 - (Math.abs(d) === 4 ? 0 : 0), 0.7)
  p.carimbo(forma, CORES_VEICULO[veiculo], x0, y0, paraEsquerda)
}

/** Onde esta o veiculo no momento t (0 saindo, 1 chegando). */
export function pontoDaRota(rota: ReadonlyArray<readonly [number, number]>, t: number): { x: number; y: number; paraEsquerda: boolean } {
  const i = Math.max(0, Math.min(rota.length - 1, Math.round(t * (rota.length - 1))))
  const [x, y] = rota[i]
  const [xa] = rota[Math.max(0, i - 2)]
  const [xb] = rota[Math.min(rota.length - 1, i + 2)]
  return { x, y, paraEsquerda: xb < xa }
}

const FORMA_ESTADIO = ['.kkkkkkk.', 'kwgggggwk', 'kwwwwwwwk', 'kwkwkwkwk', '.kkkkkkk.']
const FORMA_BANDEIRA = ['kkkkk', 'kcccck', 'kcccck', 'kkkkk', 'k....', 'k....', 'k....']

/**
 * Mapa da viagem: rota de `de` (sede do visitante, com a bandeira na cor do clube) ate o estadio de
 * `para`, e o veiculo no ponto t da rota (0 a 1; o padrao e o meio do caminho).
 */
export function desenharMapaViagem(
  de: { lat: number; lng: number },
  para: { lat: number; lng: number },
  veiculo: VeiculoNoMapa,
  t = 0.5,
  corDoClube = '#f4f4f4',
): Pixels {
  const p = quadro()
  const rota = rotaDaViagem(de, para, veiculo)
  if (veiculo === 'onibus') {
    // Estrada de terra com as paradas amarelas, como num mapa de fases
    for (const [x, y] of rota) p.pintar(x, y + 1, COR.estradaSombra)
    for (const [x, y] of rota) p.pintar(x, y, COR.estrada)
    const cada = Math.max(8, Math.floor(rota.length / 5))
    for (let i = cada; i < rota.length - cada / 2; i += cada) {
      const [x, y] = rota[i]
      p.carimbo(['.k.', 'kyk', '.k.'], { k: COR.escuro, y: COR.parada }, x - 1, y - 1)
    }
  } else {
    // Rota de voo: pontilhado branco com sombra
    rota.forEach(([x, y], i) => {
      if (i % 4 > 1) return
      p.pintar(x + 1, y + 1, COR.vooSombra)
      p.pintar(x, y, COR.voo)
    })
  }
  const [xa, ya] = rota[0]
  const [xb, yb] = rota[rota.length - 1]
  p.carimbo(FORMA_ESTADIO, { k: COR.escuro, w: '#e8e8e8', g: '#58c848' }, xb - 4, yb - 2)
  p.carimbo(FORMA_BANDEIRA, { k: COR.escuro, c: corDoClube }, xa, ya - 6)
  const onde = pontoDaRota(rota, t)
  desenharVeiculo(p, veiculo, onde.x, onde.y, onde.paraEsquerda)
  return p.px
}

export interface SedeNoMapa {
  id: string
  lat: number
  lng: number
  /** Cor principal da camisa (hex). */
  cor: string
  /** Clube de tecnico (marcador maior com borda branca) ou o do proprio tecnico (bandeira com borda amarela). */
  destaque: 'meu' | 'amigo' | null
}

/**
 * Mapa Vivo da liga: as sedes de cada clube (marcador na cor da camisa) e os classicos ligados por
 * uma linha vermelha tracejada. Os clubes de tecnico ficam por cima dos da IA; o do tecnico ganha a bandeira.
 */
export function desenharMapaDaLiga(sedes: readonly SedeNoMapa[], classicos: ReadonlyArray<readonly [string, string]>): Pixels {
  const p = quadro()
  const pos = new Map(sedes.map((c) => [c.id, pixelDoMapa(c.lat, c.lng)]))
  for (const [a, b] of classicos) {
    const pa = pos.get(a)
    const pb = pos.get(b)
    if (!pa || !pb) continue
    const passos = Math.max(Math.abs(pb[0] - pa[0]), Math.abs(pb[1] - pa[1]), 1)
    for (let i = 0; i <= passos; i++) {
      if (i % 3 === 2) continue
      const x = Math.round(pa[0] + ((pb[0] - pa[0]) * i) / passos)
      const y = Math.round(pa[1] + ((pb[1] - pa[1]) * i) / passos)
      p.pintar(x + 1, y + 1, COR.escuro)
      p.pintar(x, y, COR.classico)
    }
  }
  const ordem = [...sedes].sort((a, b) => (a.destaque ? 1 : 0) - (b.destaque ? 1 : 0) || (a.destaque === 'meu' ? 1 : 0) - (b.destaque === 'meu' ? 1 : 0))
  for (const c of ordem) {
    const [x, y] = pos.get(c.id)!
    if (c.destaque === 'meu') {
      p.carimbo(['kkkkk', 'kcccck', 'kcccck', 'kkkkk', 'y....', 'y....', 'y....'], { k: COR.amarelo, c: c.cor, y: COR.escuro }, x, y - 6)
      continue
    }
    const borda = c.destaque === 'amigo' ? COR.branco : COR.escuro
    p.carimbo(['bbbb', 'bccb', 'bccb', 'bbbb'], { b: borda, c: c.cor }, x - 1, y - 1)
    if (c.destaque === 'amigo') for (let d = 0; d < 4; d++) p.escurecer(x - 1 + d, y + 3, 0.6)
  }
  return p.px
}
