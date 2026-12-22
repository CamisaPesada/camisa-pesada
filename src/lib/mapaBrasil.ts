// Mapa do Brasil em pixel art (Secao 6, "Mapa Vivo"): contorno simplificado desenhado por codigo
// (coordenadas aproximadas da fronteira e do litoral, sem imagem externa), a rota pontilhada da
// viagem e o veiculo no meio do caminho. Usado na escolha do transporte do pre-jogo.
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

export const MAPA_LARGURA = 84
export const MAPA_ALTURA = 84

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
  const x = Math.round(((lng - LNG_MIN) / (LNG_MAX - LNG_MIN)) * (MAPA_LARGURA - 1))
  const y = Math.round(((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * (MAPA_ALTURA - 1))
  return [Math.max(0, Math.min(MAPA_LARGURA - 1, x)), Math.max(0, Math.min(MAPA_ALTURA - 1, y))]
}

const COR = {
  mar: '#3870e0',
  marClaro: '#70b8f0',
  terra: '#38b048',
  terraEscura: '#186c30',
  rota: '#f8d030',
  rotaSombra: '#101018',
  origem: '#f4f4f4',
  destino: '#e83838',
  veiculo: '#f4f4f4',
}

export type VeiculoNoMapa = 'onibus' | 'aviao'

/** Mar, ondinhas e o contorno do Brasil; devolve os pixels e o pincel. */
function baseDoMapa() {
  const px = new Uint8ClampedArray(MAPA_LARGURA * MAPA_ALTURA * 4)
  const pintar = (x: number, y: number, hex: string) => {
    if (x < 0 || y < 0 || x >= MAPA_LARGURA || y >= MAPA_ALTURA) return
    const [r, g, b] = hexParaRgb(hex)
    const i = (y * MAPA_LARGURA + x) * 4
    px[i] = r
    px[i + 1] = g
    px[i + 2] = b
    px[i + 3] = 255
  }
  const terra: boolean[] = []
  for (let y = 0; y < MAPA_ALTURA; y++) {
    for (let x = 0; x < MAPA_LARGURA; x++) {
      const lng = LNG_MIN + ((x + 0.5) / MAPA_LARGURA) * (LNG_MAX - LNG_MIN)
      const lat = LAT_MAX - ((y + 0.5) / MAPA_ALTURA) * (LAT_MAX - LAT_MIN)
      terra[y * MAPA_LARGURA + x] = dentroDoBrasil(lng, lat)
    }
  }
  const ehTerra = (x: number, y: number) => x >= 0 && y >= 0 && x < MAPA_LARGURA && y < MAPA_ALTURA && terra[y * MAPA_LARGURA + x]
  for (let y = 0; y < MAPA_ALTURA; y++) {
    for (let x = 0; x < MAPA_LARGURA; x++) {
      if (ehTerra(x, y)) {
        const borda = !ehTerra(x - 1, y) || !ehTerra(x + 1, y) || !ehTerra(x, y - 1) || !ehTerra(x, y + 1)
        pintar(x, y, borda ? COR.terraEscura : COR.terra)
      } else {
        // Ondinhas no mar, em diagonal
        pintar(x, y, (x + y * 3) % 11 === 0 ? COR.marClaro : COR.mar)
      }
    }
  }
  return { px, pintar }
}

/** Desenha o mapa com a rota de `de` ate `para` (o visitante viaja ate a casa do mandante). */
export function desenharMapaViagem(de: { lat: number; lng: number }, para: { lat: number; lng: number }, veiculo: VeiculoNoMapa): Uint8ClampedArray<ArrayBuffer> {
  const { px, pintar } = baseDoMapa()
  // Rota pontilhada (Bresenham), com sombra para aparecer sobre o verde
  const [x0, y0] = pixelDoMapa(de.lat, de.lng)
  const [x1, y1] = pixelDoMapa(para.lat, para.lng)
  const passos = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1)
  for (let i = 0; i <= passos; i++) {
    if (i % 3 === 2) continue
    const x = Math.round(x0 + ((x1 - x0) * i) / passos)
    const y = Math.round(y0 + ((y1 - y0) * i) / passos)
    pintar(x + 1, y + 1, COR.rotaSombra)
    pintar(x, y, COR.rota)
  }
  const marcador = (x: number, y: number, cor: string) => {
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) pintar(x + dx, y + dy, Math.abs(dx) === 2 || Math.abs(dy) === 2 ? COR.rotaSombra : cor)
  }
  marcador(x0, y0, COR.origem)
  marcador(x1, y1, COR.destino)
  // Veiculo no meio da rota
  const mx = Math.round((x0 + x1) / 2)
  const my = Math.round((y0 + y1) / 2)
  const forma =
    veiculo === 'aviao'
      ? ['..#..', '.###.', '#####', '..#..', '.###.']
      : ['#####', '#.#.#', '#####', '.#.#.']
  forma.forEach((linha, dy) =>
    [...linha].forEach((c, dx) => {
      if (c === '#') pintar(mx - 2 + dx, my - 2 + dy, COR.veiculo)
      else pintar(mx - 2 + dx, my - 2 + dy, COR.rotaSombra)
    }),
  )
  return px
}

export interface SedeNoMapa {
  id: string
  lat: number
  lng: number
  /** Cor principal da camisa (hex). */
  cor: string
  /** Clube de tecnico (marcador maior com borda branca) ou o do proprio tecnico (borda amarela). */
  destaque: 'meu' | 'amigo' | null
}

/**
 * Mapa Vivo da liga: as sedes de cada clube (marcador na cor da camisa) e os classicos ligados por
 * uma linha vermelha tracejada. Os clubes de tecnico ficam por cima dos da IA.
 */
export function desenharMapaDaLiga(sedes: readonly SedeNoMapa[], classicos: ReadonlyArray<readonly [string, string]>): Uint8ClampedArray<ArrayBuffer> {
  const { px, pintar } = baseDoMapa()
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
      pintar(x + 1, y + 1, COR.rotaSombra)
      pintar(x, y, COR.destino)
    }
  }
  const ordem = [...sedes].sort((a, b) => (a.destaque ? 1 : 0) - (b.destaque ? 1 : 0) || (a.destaque === 'meu' ? 1 : 0) - (b.destaque === 'meu' ? 1 : 0))
  for (const c of ordem) {
    const [x, y] = pos.get(c.id)!
    if (!c.destaque) {
      // Clube da IA: quadradinho 2x2 na cor da camisa com sombra, para a cor aparecer inteira
      for (let d = 0; d <= 2; d++) {
        pintar(x + 2, y + d, COR.rotaSombra)
        pintar(x + d, y + 2, COR.rotaSombra)
      }
      for (let dy = 0; dy <= 1; dy++) for (let dx = 0; dx <= 1; dx++) pintar(x + dx, y + dy, c.cor)
      continue
    }
    const r = 2
    const borda = c.destaque === 'meu' ? COR.rota : c.destaque === 'amigo' ? COR.origem : COR.rotaSombra
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) pintar(x + dx, y + dy, Math.abs(dx) === r || Math.abs(dy) === r ? borda : c.cor)
  }
  return px
}
