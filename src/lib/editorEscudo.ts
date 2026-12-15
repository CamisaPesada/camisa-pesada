// Logica pura da Bancada do Artista (passo Retoques da Forja do Clube).
// O escudo final = escudo montado nos passos (moldura, fundo, cores, simbolo, sigla) + RETOQUES
// pintados a mao por cima. Os retoques ficam numa camada separada: trocar a moldura ou o simbolo
// depois de pintar mantem o que foi desenhado, e "Apagar meus retoques" volta ao escudo montado.
import type { Escudo } from '../tipos/dominio'
import { codificarEscudo, decodificarEscudo, TAMANHO_ESCUDO } from './escudo'
import { COR_CONTORNO, hexParaRgb, PALETA_RETRO } from './paleta'

const N = TAMANHO_ESCUDO
const TOTAL = N * N
const CARACTERES = 'abcdefghijklmnopqrstuvwx'
/** Pixel sem retoque (vale o escudo montado). */
const SEM_RETOQUE = '-'
/** Pixel apagado pela borracha (fica transparente). */
const APAGADO = '.'

/** Camada de retoques: 1024 caracteres ('-' = sem retoque, '.' = apagado, 'a'..'x' = cor 0..23). */
export type Retoques = string

export const RETOQUES_VAZIOS: Retoques = SEM_RETOQUE.repeat(TOTAL)

/** Cor do pincel: indice da PALETA_RETRO, ou null para a borracha. */
export type CorPincel = number | null

export function retoquesValidos(texto: unknown): texto is Retoques {
  return typeof texto === 'string' && texto.length === TOTAL && /^[-.a-x]+$/.test(texto)
}

export function temRetoques(retoques: Retoques): boolean {
  return retoques !== RETOQUES_VAZIOS
}

/** Junta o escudo montado com os retoques. */
export function comporEscudo(base: Escudo, retoques: Retoques): Escudo {
  if (!temRetoques(retoques)) return base
  const grade = decodificarEscudo(base)
  for (let i = 0; i < TOTAL; i++) {
    const r = retoques[i]
    if (r === SEM_RETOQUE) continue
    grade[i] = r === APAGADO ? -1 : CARACTERES.indexOf(r)
  }
  return codificarEscudo(grade)
}

const caractereDaCor = (cor: CorPincel) => (cor === null ? APAGADO : CARACTERES[cor])

function dentro(x: number, y: number): boolean {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < N && y < N
}

/** Pontos atingidos por um toque: o proprio e, com o Espelho ligado, o reflexo no eixo vertical. */
function pontosDoToque(x: number, y: number, espelho: boolean): Array<[number, number]> {
  if (!dentro(x, y)) return []
  const espelhoX = N - 1 - x
  return espelho && espelhoX !== x ? [[x, y], [espelhoX, y]] : [[x, y]]
}

/** Pincel (cor) ou borracha (null) em um pixel. */
export function pintarPixel(retoques: Retoques, x: number, y: number, cor: CorPincel, espelho: boolean): Retoques {
  const pontos = pontosDoToque(x, y, espelho)
  if (pontos.length === 0) return retoques
  const lista = retoques.split('')
  for (const [px, py] of pontos) lista[py * N + px] = caractereDaCor(cor)
  return lista.join('')
}

/** Pinta a linha entre dois pontos (arrastar rapido o dedo/mouse nao deixa buracos). */
export function pintarLinha(
  retoques: Retoques,
  de: [number, number],
  ate: [number, number],
  cor: CorPincel,
  espelho: boolean,
): Retoques {
  const passos = Math.max(Math.abs(ate[0] - de[0]), Math.abs(ate[1] - de[1]), 1)
  let atual = retoques
  for (let i = 0; i <= passos; i++) {
    const x = Math.round(de[0] + ((ate[0] - de[0]) * i) / passos)
    const y = Math.round(de[1] + ((ate[1] - de[1]) * i) / passos)
    atual = pintarPixel(atual, x, y, cor, espelho)
  }
  return atual
}

/** Balde de tinta: preenche a area da mesma cor (vizinhos de cima, baixo e lados) no escudo final. */
export function baldeDeTinta(base: Escudo, retoques: Retoques, x: number, y: number, cor: CorPincel, espelho: boolean): Retoques {
  const lista = retoques.split('')
  for (const [px, py] of pontosDoToque(x, y, espelho)) {
    const grade = decodificarEscudo(comporEscudo(base, lista.join('')))
    const alvo = grade[py * N + px]
    const nova = cor ?? -1
    if (alvo === nova) continue
    const pilha: number[] = [py * N + px]
    const visto = new Uint8Array(TOTAL)
    while (pilha.length > 0) {
      const i = pilha.pop() as number
      if (visto[i] || grade[i] !== alvo) continue
      visto[i] = 1
      lista[i] = caractereDaCor(cor)
      const cx = i % N
      if (cx > 0) pilha.push(i - 1)
      if (cx < N - 1) pilha.push(i + 1)
      if (i >= N) pilha.push(i - N)
      if (i < TOTAL - N) pilha.push(i + N)
    }
  }
  return lista.join('')
}

/** Conta-gotas: a cor do pixel no escudo final (null = transparente). */
export function contaGotas(escudo: Escudo, x: number, y: number): CorPincel {
  if (!dentro(x, y)) return null
  const v = decodificarEscudo(escudo)[y * N + x]
  return v >= 0 ? v : null
}

// ---------------------------------------------------------------------
// Desfazer / refazer
// ---------------------------------------------------------------------
export const LIMITE_HISTORICO = 60

export interface Historico {
  atual: Retoques
  passado: readonly Retoques[]
  futuro: readonly Retoques[]
}

export function iniciarHistorico(retoques: Retoques): Historico {
  return { atual: retoques, passado: [], futuro: [] }
}

/** Registra um novo estado (um traco inteiro do pincel = 1 passo de desfazer). */
export function registrar(h: Historico, novo: Retoques): Historico {
  if (novo === h.atual) return h
  return { atual: novo, passado: [...h.passado, h.atual].slice(-LIMITE_HISTORICO), futuro: [] }
}

export function desfazer(h: Historico): Historico {
  if (h.passado.length === 0) return h
  return { atual: h.passado[h.passado.length - 1], passado: h.passado.slice(0, -1), futuro: [h.atual, ...h.futuro] }
}

export function refazer(h: Historico): Historico {
  if (h.futuro.length === 0) return h
  return { atual: h.futuro[0], passado: [...h.passado, h.atual], futuro: h.futuro.slice(1) }
}

// ---------------------------------------------------------------------
// Legibilidade da sigla (cor de detalhe sobre a faixa escura)
// ---------------------------------------------------------------------
function luminanciaRelativa(hex: string): number {
  const canal = (c: number) => {
    const v = c / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  const [r, g, b] = hexParaRgb(hex).map(canal)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Contraste (WCAG) entre duas cores da paleta. */
export function contrasteEntre(a: number, b: number): number {
  const la = luminanciaRelativa(PALETA_RETRO[a])
  const lb = luminanciaRelativa(PALETA_RETRO[b])
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

/** Letras de 7 pixels sobre a faixa preta: abaixo de 3:1 a sigla some de longe. */
export const CONTRASTE_MINIMO_SIGLA = 3

export function siglaLegivel(corDetalhe: number): boolean {
  return contrasteEntre(corDetalhe, COR_CONTORNO) >= CONTRASTE_MINIMO_SIGLA
}
