// Boneco do Estudio de Uniformes e (depois) dos jogadores em campo: sprite "Futebol LPC" (CC-BY-SA 3.0,
// creditos em ferramentas/boneco/LEIAME.md) separado em materiais por ferramentas/montarBoneco.ts.
// Aqui cada material ganha a cor na hora (Palette Swap): camisa com o padrao do uniforme, calcao e
// meiao numa das 3 cores, tom de pele, estilo e cor de cabelo, cor dos olhos.
import dados from '../dados/boneco.json'
import type { PadraoUniforme, Uniforme } from '../tipos/dominio'
import { ajustarCor, hexParaRgb, luminancia } from './paleta'
import type { Rng } from './prng'
import { corDoPadrao, corNaCamisa, TRONCO_CAMISA } from './uniforme'

export const LARGURA_BONECO: number = dados.largura
export const ALTURA_BONECO: number = dados.altura
/** Quadro 0 = parado; 1..8 = passada completa (em loop vira a corrida). */
export const QUADRO_PARADO = 0
export const QUADROS_PASSADA: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8]
export const TOTAL_QUADROS: number = dados.quadros.length

export type EstiloCabelo =
  | 'careca' | 'raspado' | 'curto' | 'topete' | 'coque' | 'tigela' | 'cacheado' | 'black' | 'moicano' | 'longo'

export const ESTILOS_CABELO: readonly EstiloCabelo[] = [
  'curto', 'raspado', 'topete', 'tigela', 'cacheado', 'black', 'moicano', 'coque', 'longo', 'careca',
]
export const NOME_CABELO: Record<EstiloCabelo, string> = {
  careca: 'Careca', raspado: 'Raspado', curto: 'Curto', topete: 'Topete', coque: 'Coque',
  tigela: 'Tigelinha', cacheado: 'Cacheado', black: 'Black Power', moicano: 'Moicano', longo: 'Comprido',
}

/** Tons de pele: rampa de 5 tons (sombra funda -> brilho). */
export const TONS_PELE: ReadonlyArray<{ nome: string; rampa: readonly [string, string, string, string, string] }> = [
  { nome: 'Muito clara', rampa: ['#a85a48', '#d9988a', '#ebb59e', '#fbd9c4', '#fff0e4'] },
  { nome: 'Clara', rampa: ['#9e3c27', '#d28560', '#ea9f54', '#fdd082', '#fbe7a4'] },
  { nome: 'Morena clara', rampa: ['#7e3920', '#b46c3e', '#c98650', '#dfa46a', '#eec18c'] },
  { nome: 'Morena', rampa: ['#5e2817', '#8a4c2a', '#a16138', '#b97b4c', '#cf9766'] },
  { nome: 'Negra', rampa: ['#3a1a10', '#5b321f', '#714129', '#875535', '#a06c48'] },
  { nome: 'Negra retinta', rampa: ['#2c140c', '#432517', '#54311f', '#673f28', '#7f5438'] },
]

/** Cores de cabelo: rampa de 4 tons (a escuro -> d claro), mesma ordem das letras da arte. */
export const CORES_CABELO: ReadonlyArray<{ nome: string; rampa: readonly [string, string, string, string] }> = [
  { nome: 'Preto', rampa: ['#1a1315', '#2b2226', '#40363a', '#5a4e52'] },
  { nome: 'Castanho escuro', rampa: ['#2e1a12', '#4a2c1c', '#66412a', '#85593a'] },
  { nome: 'Castanho', rampa: ['#4a2f21', '#6e4816', '#966922', '#be9342'] },
  { nome: 'Loiro', rampa: ['#8a6424', '#b88c38', '#dcb758', '#f4dc8c'] },
  { nome: 'Ruivo', rampa: ['#6e2410', '#a23c18', '#cc5a24', '#ea8040'] },
  { nome: 'Grisalho', rampa: ['#5c5a5e', '#86848a', '#adabb0', '#d6d4d8'] },
  { nome: 'Descolorido', rampa: ['#a49a7c', '#cfc6a6', '#e8e2c8', '#fbf8ea'] },
]

/** Olhos: [iris, iris escura]. */
export const CORES_OLHOS: ReadonlyArray<{ nome: string; iris: readonly [string, string] }> = [
  { nome: 'Castanhos', iris: ['#8a5a32', '#4e3220'] },
  { nome: 'Azuis', iris: ['#50d4ec', '#5187b3'] },
  { nome: 'Verdes', iris: ['#6cbf52', '#3d7a3a'] },
]

export interface Aparencia {
  pele: number
  cabelo: EstiloCabelo
  corCabelo: number
  olhos: number
}

export const APARENCIA_PADRAO: Aparencia = { pele: 2, cabelo: 'curto', corCabelo: 1, olhos: 0 }

/** Aparencia sorteada (o Estudio mostra varios jogadores; na partida cada atleta tera a sua). */
export function sortearAparencia(rng: Rng): Aparencia {
  const pele = rng.inteiro(0, TONS_PELE.length - 1)
  // cabelos claros sao mais raros, e mais raros ainda em pele escura
  const sorteioCor = rng.proximo()
  const corCabelo = pele >= 3
    ? (sorteioCor < 0.75 ? 0 : sorteioCor < 0.92 ? 1 : 6)
    : (sorteioCor < 0.3 ? 0 : sorteioCor < 0.6 ? 1 : sorteioCor < 0.8 ? 2 : sorteioCor < 0.9 ? 3 : sorteioCor < 0.96 ? 4 : 5)
  const olhos = pele >= 3 ? 0 : rng.chance(0.7) ? 0 : rng.inteiro(1, CORES_OLHOS.length - 1)
  return { pele, cabelo: rng.escolher(ESTILOS_CABELO), corCabelo, olhos }
}

/** Aparencia vinda de fora (banco, rascunho): valores invalidos voltam ao padrao. */
export function lerAparencia(bruto: unknown): Aparencia {
  const a = (bruto ?? {}) as Partial<Record<keyof Aparencia, unknown>>
  const indice = (v: unknown, total: number, padrao: number) =>
    typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < total ? v : padrao
  return {
    pele: indice(a.pele, TONS_PELE.length, APARENCIA_PADRAO.pele),
    cabelo: ESTILOS_CABELO.includes(a.cabelo as EstiloCabelo) ? (a.cabelo as EstiloCabelo) : APARENCIA_PADRAO.cabelo,
    corCabelo: indice(a.corCabelo, CORES_CABELO.length, APARENCIA_PADRAO.corCabelo),
    olhos: indice(a.olhos, CORES_OLHOS.length, APARENCIA_PADRAO.olhos),
  }
}

/** Indices das cores do calcao e do meiao (uniformes antigos nao tem o campo). */
export const indiceCalcao = (u: Uniforme): 0 | 1 | 2 => u.calcao ?? 1
export const indiceMeiao = (u: Uniforme): 0 | 1 | 2 => u.meiao ?? 0

// ------------------------------------------------------------------ cores fixas e sombreado
const CONTORNO = '#281716'
const CONTORNO_PRETO = '#000000'
const CHUTEIRA = { g: '#333333', G: '#666666' } as const

type Tom = 0 | 1 | 2
/** Tecido: 0 claro, 1 medio, 2 escuro (mesma luz do sprite original). */
function tecido(cor: string, tom: Tom): string {
  if (tom === 0) return ajustarCor(cor, 0.24)
  if (tom === 2) return ajustarCor(cor, -0.34)
  return luminancia(cor) > 0.88 ? ajustarCor(cor, -0.07) : cor
}

const TOM_CAMISA: Record<string, Tom> = { A: 0, B: 1, C: 2, D: 0, E: 1, F: 2 }
const TOM_CALCAO: Record<string, Tom> = { l: 0, m: 1, n: 2 }
const TOM_MEIAO: Record<string, Tom> = { o: 0, p: 1, q: 2 }
/** Pele do braco coberta pela manga longa: tom da pele -> tom do tecido. */
const TOM_DA_PELE: readonly Tom[] = [2, 2, 1, 0, 0]

interface QuadroDados {
  linhas: string[]
  dy: number
  tronco: number[]
}
const QUADROS = dados.quadros as QuadroDados[]
const CABECA = dados.cabeca

/**
 * Padroes que se repetem (listras, xadrez, bolinhas) sao pintados pixel a pixel no boneco (passo 2).
 * Os de posicao fixa (faixa no peito, cruz, V, dividido, degrade...) usam a MESMA conta da camisa
 * grande (corNaCamisa), esticada sobre o peito visivel do boneco: assim o desenho cai no peito do
 * jogador no mesmo lugar da camisa do Estudio. A faixa diagonal tem conta propria (ver corDoTecido).
 */
const PADROES_REPETIDOS: ReadonlySet<PadraoUniforme> = new Set<PadraoUniforme>([
  'liso', 'listras_verticais', 'listras_finas', 'listras_horizontais', 'listras_diagonais', 'tricolor', 'quadriculado', 'bolinhas',
])

/** Meia largura da faixa diagonal do boneco, em fracao do peito (cerca de 2 pixels de faixa). */
const LARGURA_FAIXA_DIAGONAL = 0.11

/**
 * Peito visivel de cada quadro: da linha dos ombros (primeira linha larga de camisa; acima dela e
 * so a gola) ate a barra, e do primeiro pixel de camisa abaixo dos ombros (o ombro de tras fica
 * escondido atras da manga) ate a frente.
 */
const PEITOS = QUADROS.map(({ linhas, tronco: [tx, ty, tl, ta] }) => {
  const ehTronco = (y: number, x: number) => 'ABC'.includes(linhas[y][x])
  let y0 = ty
  while (y0 < ty + ta - 1 && linhas[y0].split('').filter((m) => 'ABC'.includes(m)).length < tl / 2) y0++
  let x0 = tx + tl - 1
  for (let y = y0 + 1; y < ty + ta; y++) {
    for (let x = tx; x < tx + tl; x++) {
      if (ehTronco(y, x)) {
        x0 = Math.min(x0, x)
        break
      }
    }
  }
  return { x0, y0, largura: tx + tl - x0, altura: ty + ta - y0 }
})
const CABELOS = dados.cabelos as Record<string, string[]>

const ehPele = (m: string) => m >= '0' && m <= '4'
const ehBraco = (m: string) => m >= '5' && m <= '9'
const ehCamisa = (m: string) => m in TOM_CAMISA

/**
 * Desenha o boneco vestido e retorna RGBA (LARGURA_BONECO x ALTURA_BONECO) para putImageData.
 * quadro: 0 parado, 1..8 passada (QUADROS_PASSADA).
 */
export function bonecoParaRgba(uniforme: Uniforme, aparencia: Aparencia, quadro: number): Uint8ClampedArray<ArrayBuffer> {
  const L = LARGURA_BONECO
  const A = ALTURA_BONECO
  const q = QUADROS[Math.max(0, Math.min(QUADROS.length - 1, Math.floor(quadro)))]
  const pele = TONS_PELE[aparencia.pele]?.rampa ?? TONS_PELE[APARENCIA_PADRAO.pele].rampa
  const cabelo = CORES_CABELO[aparencia.corCabelo]?.rampa ?? CORES_CABELO[APARENCIA_PADRAO.corCabelo].rampa
  const olhos = CORES_OLHOS[aparencia.olhos]?.iris ?? CORES_OLHOS[0].iris
  const [, , detalhe] = uniforme.cores
  const corCalcao = uniforme.cores[indiceCalcao(uniforme)]
  const corMeiao = uniforme.cores[indiceMeiao(uniforme)]
  const longa = uniforme.manga === 'longa'
  const [tx, ty, tl, ta] = q.tronco
  const mat = (x: number, y: number) => (y >= 0 && y < A && x >= 0 && x < L ? q.linhas[y][x] : '.')

  const cores: Array<string | null> = new Array(L * A).fill(null)
  const peito = PEITOS[QUADROS.indexOf(q)]
  const corDoTecido = (x: number, y: number, manga: boolean): string => {
    if (PADROES_REPETIDOS.has(uniforme.padrao)) return corDoPadrao(uniforme, x - tx, y - ty, tl, 2, ta, manga)
    if (uniforme.padrao === 'faixa_diagonal') {
      // De lado, o peito do boneco e curto e largo: a faixa inclinada da camisa ficaria deitada no
      // ombro. Aqui ela vai de canto a canto do peito visivel (ombro da frente -> quadril do outro
      // lado), como uma faixa de verdade vista de lado. As mangas ficam lisas.
      const e = (x - peito.x0 + 0.5) / peito.largura + (y - peito.y0 + 0.5) / peito.altura - 1
      return !manga && Math.abs(e) <= LARGURA_FAIXA_DIAGONAL ? uniforme.cores[1] : uniforme.cores[0]
    }
    // posicoes inteiras: o degrade usa a grade de pontilhado da camisa
    return corNaCamisa(
      uniforme,
      Math.floor(((x - peito.x0 + 0.5) / peito.largura) * TRONCO_CAMISA.largura),
      Math.floor(((y - peito.y0 + 0.5) / peito.altura) * TRONCO_CAMISA.altura),
      manga,
    )
  }

  // ---- corpo
  for (let y = 0; y < A; y++) {
    for (let x = 0; x < L; x++) {
      const m = q.linhas[y][x]
      let cor: string | null = null
      if (m === '.') cor = null
      else if (m === 'k') cor = CONTORNO
      else if (m === 'K') cor = CONTORNO_PRETO
      else if (ehPele(m)) cor = pele[Number(m)]
      else if (ehBraco(m)) {
        const t = Number(m) - 5
        if (!longa) cor = pele[t]
        else {
          // punho: ultima linha do braco antes da mao
          const punho = ehPele(mat(x, y + 1))
          cor = tecido(punho ? detalhe : corDoTecido(x, y, true), TOM_DA_PELE[t])
        }
      } else if (ehCamisa(m)) {
        const manga = m === 'D' || m === 'E' || m === 'F'
        let base = corDoTecido(x, y, manga)
        // punho da manga curta: manga logo acima do braco (direto ou atras de 1 pixel de contorno)
        const abaixo = mat(x, y + 1)
        if (manga && !longa && (ehBraco(abaixo) || (abaixo === 'k' && ehBraco(mat(x, y + 2))))) base = detalhe
        cor = tecido(base, TOM_CAMISA[m])
      } else if (m in TOM_CALCAO) cor = tecido(corCalcao, TOM_CALCAO[m])
      else if (m in TOM_MEIAO) cor = tecido(corMeiao, TOM_MEIAO[m])
      else if (m === 'g' || m === 'G') cor = CHUTEIRA[m]
      cores[y * L + x] = cor
    }
  }

  // ---- gola: camisa do tronco encostada no pescoco (pele logo acima ou do lado) ganha a cor de detalhes;
  // polo = gola dupla (mais uma linha abaixo); V = um bico de pele no meio da frente da gola
  const gola: Array<[number, number]> = []
  for (let y = ty; y < ty + 4; y++) {
    for (let x = 0; x < L; x++) {
      const m = mat(x, y)
      if (m === 'A' || m === 'B' || m === 'C') {
        if (ehPele(mat(x, y - 1)) || ehPele(mat(x - 1, y)) || ehPele(mat(x + 1, y))) gola.push([x, y])
      }
    }
  }
  const pintarGola = (x: number, y: number) => {
    const m = mat(x, y)
    if (m === 'A' || m === 'B' || m === 'C') cores[y * L + x] = tecido(detalhe, TOM_CAMISA[m])
  }
  for (const [x, y] of gola) {
    pintarGola(x, y)
    if (uniforme.gola === 'polo') pintarGola(x, y + 1)
  }
  if (uniforme.gola === 'v' && gola.length) {
    const fundo = Math.max(...gola.map(([, y]) => y))
    const frente = gola.filter(([, y]) => y === fundo).map(([x]) => x)
    const meio = Math.round((Math.min(...frente) + Math.max(...frente)) / 2)
    cores[fundo * L + meio] = pele[1]
    pintarGola(meio, fundo + 1)
  }

  // ---- cabeca careca + cabelo por cima
  const cx = CABECA.x
  const cy = CABECA.y + q.dy
  const pintar = (x: number, y: number, cor: string | null) => {
    if (x >= 0 && y >= 0 && x < L && y < A) cores[y * L + x] = cor
  }
  CABECA.linhas.forEach((linha, yy) => {
    for (let xx = 0; xx < linha.length; xx++) {
      const m = linha[xx]
      if (m === '.') continue
      const cor = m === 'k' ? CONTORNO
        : ehPele(m) ? pele[Number(m)]
        : m === 'i' ? olhos[0] : m === 'j' ? olhos[1] : m === 'w' ? '#f6f0d1' : m === 'v' ? '#293d4b' : CONTORNO
      pintar(cx + xx, cy + yy, cor)
    }
  })
  const arte = CABELOS[aparencia.cabelo]
  if (arte) {
    arte.forEach((linha, yy) => {
      for (let xx = 0; xx < linha.length; xx++) {
        const m = linha[xx]
        if (m === '.') continue
        if (m === '-') pintar(cx + xx, cy + yy, null)
        else if (m === 'k') pintar(cx + xx, cy + yy, CONTORNO)
        else if (m >= 'a' && m <= 'd') pintar(cx + xx, cy + yy, cabelo[m.charCodeAt(0) - 97])
      }
    })
  }

  const rgba = new Uint8ClampedArray(L * A * 4)
  cores.forEach((cor, i) => {
    if (!cor) return
    const [r, g, b] = hexParaRgb(cor)
    rgba[i * 4] = r
    rgba[i * 4 + 1] = g
    rgba[i * 4 + 2] = b
    rgba[i * 4 + 3] = 255
  })
  return rgba
}

// ------------------------------------------------------------------ poses de frente
// Pedido do dono em 2026-12-28: o boneco de frente no pos-jogo (comemorando na vitoria, triste na
// derrota) e no vestiario, em vez de sempre o boneco correndo de lado. Mesma pintura por material; o
// cabelo de frente e curto para todos os estilos (careca nao tem, raspado so a sombra).

export type PoseBoneco = 'frente' | 'abraco' | 'vibra' | 'triste'
export const LARGURA_POSE: number = dados.pose.largura
export const ALTURA_POSE: number = dados.pose.altura

interface PoseDados {
  linhas: string[]
  cabelo: string[]
  tronco: number[]
}
const POSES = dados.poses as Record<PoseBoneco, PoseDados>

/** Desenha o boneco de frente vestido; RGBA LARGURA_POSE x ALTURA_POSE para putImageData. */
export function poseParaRgba(uniforme: Uniforme, aparencia: Aparencia, pose: PoseBoneco): Uint8ClampedArray<ArrayBuffer> {
  const L = LARGURA_POSE
  const A = ALTURA_POSE
  const p = POSES[pose]
  const pele = TONS_PELE[aparencia.pele]?.rampa ?? TONS_PELE[APARENCIA_PADRAO.pele].rampa
  const cabelo = CORES_CABELO[aparencia.corCabelo]?.rampa ?? CORES_CABELO[APARENCIA_PADRAO.corCabelo].rampa
  const olhos = CORES_OLHOS[aparencia.olhos]?.iris ?? CORES_OLHOS[0].iris
  const [, , detalhe] = uniforme.cores
  const corCalcao = uniforme.cores[indiceCalcao(uniforme)]
  const corMeiao = uniforme.cores[indiceMeiao(uniforme)]
  const longa = uniforme.manga === 'longa'
  const [tx, ty, tl, ta] = p.tronco
  const mat = (x: number, y: number) => (y >= 0 && y < A && x >= 0 && x < L ? p.linhas[y][x] : '.')
  const corDoTecido = (x: number, y: number, manga: boolean): string => {
    if (PADROES_REPETIDOS.has(uniforme.padrao)) return corDoPadrao(uniforme, x - tx, y - ty, tl, 2, ta, manga)
    if (uniforme.padrao === 'faixa_diagonal') {
      // de frente: do ombro esquerdo ao quadril direito; mangas lisas
      const e = (x - tx + 0.5) / tl - (y - ty + 0.5) / ta
      return !manga && Math.abs(e) <= LARGURA_FAIXA_DIAGONAL ? uniforme.cores[1] : uniforme.cores[0]
    }
    return corNaCamisa(
      uniforme,
      Math.min(TRONCO_CAMISA.largura - 1, Math.max(0, Math.floor(((x - tx + 0.5) / tl) * TRONCO_CAMISA.largura))),
      Math.min(TRONCO_CAMISA.altura - 1, Math.max(0, Math.floor(((y - ty + 0.5) / ta) * TRONCO_CAMISA.altura))),
      manga,
    )
  }
  const cores: Array<string | null> = new Array(L * A).fill(null)
  for (let y = 0; y < A; y++) {
    for (let x = 0; x < L; x++) {
      const m = p.linhas[y][x]
      let cor: string | null = null
      if (m === 'k') cor = CONTORNO
      else if (ehPele(m)) cor = pele[Number(m)]
      else if (ehBraco(m)) {
        const t = Number(m) - 5
        if (!longa) cor = pele[t]
        else {
          // punho: braco encostado na mao
          const punho = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => ehPele(mat(x + dx, y + dy)))
          cor = tecido(punho ? detalhe : corDoTecido(x, y, true), TOM_DA_PELE[t])
        }
      } else if (ehCamisa(m)) {
        const manga = m === 'D' || m === 'E' || m === 'F'
        // punho da manga curta: manga encostada no braco
        const punho = manga && !longa && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => ehBraco(mat(x + dx, y + dy)))
        cor = tecido(punho ? detalhe : corDoTecido(x, y, manga), TOM_CAMISA[m])
      } else if (m in TOM_CALCAO) cor = tecido(corCalcao, TOM_CALCAO[m])
      else if (m in TOM_MEIAO) cor = tecido(corMeiao, TOM_MEIAO[m])
      else if (m === 'g' || m === 'G') cor = CHUTEIRA[m]
      else if (m === 'j') cor = olhos[0]
      else if (m === 'i') cor = olhos[1]
      else if (m === 'w') cor = '#f6f0d1'
      else if (m === 'v') cor = '#293d4b'
      cores[y * L + x] = cor
    }
  }
  // gola: camisa do tronco logo abaixo do pescoco (polo: mais uma linha)
  for (let y = ty; y < ty + 4; y++) {
    for (let x = tx; x < tx + tl; x++) {
      const m = mat(x, y)
      if ((m === 'A' || m === 'B' || m === 'C') && ehPele(mat(x, y - 1))) {
        cores[y * L + x] = tecido(detalhe, TOM_CAMISA[m])
        const abaixo = mat(x, y + 1)
        if (uniforme.gola === 'polo' && (abaixo === 'A' || abaixo === 'B' || abaixo === 'C')) cores[(y + 1) * L + x] = tecido(detalhe, TOM_CAMISA[abaixo])
      }
    }
  }
  // cabelo curto por cima da cabeca
  if (aparencia.cabelo !== 'careca') {
    const raspado = aparencia.cabelo === 'raspado'
    p.cabelo.forEach((linha, y) => {
      for (let x = 0; x < L; x++) {
        const m = linha[x]
        if (m === '.') continue
        const tom = m.charCodeAt(0) - 97
        if (raspado) {
          // so a sombra do cabelo, em xadrez, sem franja
          if (tom > 0 && (x + y) % 2 === 0) cores[y * L + x] = cabelo[Math.min(1, tom - 1)]
        } else cores[y * L + x] = cabelo[tom]
      }
    })
  }
  const rgba = new Uint8ClampedArray(L * A * 4)
  cores.forEach((cor, i) => {
    if (!cor) return
    const [r, g, b] = hexParaRgb(cor)
    rgba[i * 4] = r
    rgba[i * 4 + 1] = g
    rgba[i * 4 + 2] = b
    rgba[i * 4 + 3] = 255
  })
  return rgba
}

/** Comemoracao em loop: agacha, abre os bracos, pula com os bracos para cima e cai. [pose, altura do pulo, ms]. */
export const COMEMORACAO: ReadonlyArray<readonly [PoseBoneco, number, number]> = [
  ['frente', 0, 320],
  ['frente', -1, 90],
  ['abraco', 1, 90],
  ['vibra', 4, 90],
  ['vibra', 7, 120],
  ['vibra', 4, 90],
  ['vibra', 0, 90],
  ['vibra', 0, 500],
]
