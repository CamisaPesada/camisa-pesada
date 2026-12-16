// Pecas comuns da vista C "Cartao-postal" (fachadas genericas e dos estadios especiais).
import { CENARIOS, type Regiao } from './cenario'
import { ALTURA_ESTADIO, LARGURA_ESTADIO } from './comum'
import { larguraLetreiro, textoParaLetreiro, type Tela } from './tela'

export const L = LARGURA_ESTADIO
export const A = ALTURA_ESTADIO
export const HORIZONTE = 98
/** Linha do chao da fachada (pe do muro). */
export const CHAO = 150
export const CENTRO = 128

export interface Fachada {
  x0: number
  x1: number
  topo: number
}

/** O campo visto pelo portao: cor do gramado conforme o nivel. */
export function vaoDoPortao(t: Tela, x: number, y: number, w: number, h: number, nivelGramado: number, regiao: Regiao) {
  const ruim = nivelGramado <= 2
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      const rel = (yy - y) / h
      if (rel < 0.35) {
        t.px(xx, yy, '#5a5e70') // arquibancada do outro lado, ao longe
        if ((xx + yy) % 3 === 0) t.px(xx, yy, '#8a8e9e')
        continue
      }
      const faixa = Math.floor((xx - x) / 4) % 2 === 0
      let cor = ruim ? (faixa ? '#6aa040' : '#5a8e36') : nivelGramado === 5 ? (faixa ? '#48c058' : '#36aa48') : faixa ? '#44ac4a' : '#389a40'
      if (ruim && (xx * 7 + yy * 5) % (nivelGramado === 1 ? 5 : 9) === 0) cor = CENARIOS[regiao].terra[0]
      t.px(xx, yy, cor)
    }
  }
  t.ret(x, y + Math.round(h * 0.35), w, 1, '#f4f4f4')
}

/** Nome do estadio cabendo na largura (corta com reticencias se precisar). */
export function nomeQueCabe(nome: string, larguraMax: number, escala: number): string {
  let t = textoParaLetreiro(nome)
  while (t.length > 1 && larguraLetreiro(t) * escala > larguraMax) t = t.slice(0, -1).trimEnd()
  return t
}

/**
 * Nome centralizado. Se nao couber na escala pedida, tenta a escala menor antes de cortar letras.
 * Com `fundo`, desenha uma placa do tamanho do texto. Devolve a largura usada.
 */
export function letreiroCentral(t: Tela, nome: string, cx: number, y: number, cor: string, larguraMax: number, escala: number, fundo?: string, sombra?: string): number {
  let k = escala
  while (k > 1 && larguraLetreiro(nome) * k > larguraMax) k--
  const texto = nomeQueCabe(nome, larguraMax, k)
  const w = larguraLetreiro(texto) * k
  const x = Math.round(cx - w / 2)
  const yy = y + (escala - k) * 2
  if (fundo) t.ret(x - 3, yy - 2, w + 6, 5 * k + 4, fundo)
  if (sombra) t.letreiro(texto, x + 1, yy + 1, sombra, k)
  t.letreiro(texto, x, yy, cor, k)
  return w
}

