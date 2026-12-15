// Estudio de Uniformes (decisao do dono em 2026-12-15): o uniforme completo aparece "de album" na
// tela (camisa 32x32 de uniforme.ts + calcao e meiao daqui), e o boneco correndo serve de ilustracao.
// Calcao e meiao usam uma das 3 cores do uniforme; frisos e barras usam a cor de apoio.
import type { Uniforme } from '../tipos/dominio'
import { indiceCalcao, indiceMeiao } from './boneco'
import { ajustarCor, hexParaRgb, PALETA_RETRO } from './paleta'

export const LARGURA_CALCAO = 32
export const ALTURA_CALCAO = 20
export const LARGURA_MEIAO = 32
export const ALTURA_MEIAO = 26

const mesmaCor = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

/** Cor dos frisos de uma peca: detalhes, depois secundaria, depois primaria (a primeira diferente da peca). */
export function corDeApoio(uniforme: Uniforme, indice: 0 | 1 | 2): string {
  const base = uniforme.cores[indice]
  for (const i of [2, 1, 0] as const) {
    if (i !== indice && !mesmaCor(uniforme.cores[i], base)) return uniforme.cores[i]
  }
  return mesmaCor(base, PALETA_RETRO[0]) ? PALETA_RETRO[1] : PALETA_RETRO[0]
}

/** Grade de cores -> RGBA com contorno escuro de 1px em volta de tudo (mesmo acabamento da camisa). */
function paraRgba(cores: Array<string | null>, largura: number, altura: number): Uint8ClampedArray<ArrayBuffer> {
  const contorno = PALETA_RETRO[0]
  const final = [...cores]
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      if (cores[y * largura + x]) continue
      const vizinho = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].some(
        ([vx, vy]) => vx >= 0 && vy >= 0 && vx < largura && vy < altura && cores[vy * largura + vx],
      )
      if (vizinho) final[y * largura + x] = contorno
    }
  }
  const dados = new Uint8ClampedArray(new ArrayBuffer(largura * altura * 4))
  final.forEach((cor, i) => {
    if (!cor) return
    const [r, g, b] = hexParaRgb(cor)
    dados[i * 4] = r
    dados[i * 4 + 1] = g
    dados[i * 4 + 2] = b
    dados[i * 4 + 3] = 255
  })
  return dados
}

/** Calcao de frente: cos com cordao, duas pernas abrindo, friso lateral e barra na cor de apoio. */
export function calcaoParaRgba(uniforme: Uniforme): Uint8ClampedArray<ArrayBuffer> {
  const L = LARGURA_CALCAO
  const A = ALTURA_CALCAO
  const indice = indiceCalcao(uniforme)
  const base = uniforme.cores[indice]
  const apoio = corDeApoio(uniforme, indice)
  const cores: Array<string | null> = new Array(L * A).fill(null)
  const cx = L / 2
  for (let y = 1; y <= 18; y++) {
    const abre = Math.floor((y - 1) / 6)
    const esq = 5 - abre
    const dir = L - 6 + abre
    for (let x = esq; x <= dir; x++) {
      // entre as pernas (gancho) a partir da linha 11
      const gancho = y >= 11 && Math.abs(x + 0.5 - cx) < 1 + (y - 11) * 0.35
      if (gancho) continue
      let cor = base
      let luz = 0
      if (y <= 3) {
        luz -= 0.14 // cos (elastico)
        if (y === 3 && (x === Math.floor(cx) - 1 || x === Math.floor(cx))) cor = apoio // cordao
      } else {
        if (x === esq + 1 || x === dir - 1) cor = apoio // friso lateral
        if (y >= 17) cor = apoio // barra
        if (x >= dir - 3) luz -= 0.18
        else if (x <= esq + 4 && x > esq + 1) luz += 0.12
        if (y >= 11 && Math.abs(x + 0.5 - cx) < 3 + (y - 11) * 0.35 && y < 17) luz -= 0.16 // sombra do gancho
      }
      cores[y * L + x] = luz === 0 ? cor : ajustarCor(cor, luz)
    }
  }
  return paraRgba(cores, L, A)
}

/** Par de meioes (o direito espelhado): dobra no alto na cor de apoio, faixa fina e o pe. */
export function meiaoParaRgba(uniforme: Uniforme): Uint8ClampedArray<ArrayBuffer> {
  const L = LARGURA_MEIAO
  const A = ALTURA_MEIAO
  const indice = indiceMeiao(uniforme)
  const base = uniforme.cores[indice]
  const apoio = corDeApoio(uniforme, indice)
  const cores: Array<string | null> = new Array(L * A).fill(null)
  // meiao esquerdo em coordenadas locais (0..13); o pe aponta para fora
  const local = (x: number, y: number): string | null => {
    const cano = y >= 1 && y <= 18 && x >= 6 && x <= 12
    const pe = y >= 17 && y <= 23 && x >= 1 && x <= 12 && !(y === 17 && x < 4) && !(y >= 22 && (x < 2 || x > 11))
    if (!cano && !pe) return null
    let cor = base
    let luz = 0
    if (y <= 4) cor = apoio // dobra
    else if (y === 7 || y === 8) cor = apoio // faixa
    if (y === 4) luz -= 0.22
    if (x >= 11) luz -= 0.16
    else if (x === 7 && y < 17) luz += 0.12
    if (y >= 22) luz -= 0.2 // sola
    if (pe && x <= 3 && y >= 19) cor = ajustarCor(base, -0.12) // biqueira
    return luz === 0 ? cor : ajustarCor(cor, luz)
  }
  for (let y = 0; y < A; y++) {
    for (let x = 0; x < 14; x++) {
      const cor = local(x, y)
      if (!cor) continue
      cores[y * L + x + 1] = cor
      // direito: espelhado, sem inverter a luz (a sombra fica sempre do lado de fora)
      cores[y * L + (L - 2 - x)] = cor
    }
  }
  return paraRgba(cores, L, A)
}
