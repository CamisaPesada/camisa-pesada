// Vai e vem da IA (Marco 6, pedido do dono em 2026-12-19; numeros propostos por Claude para o dono
// conferir): depois de cada rodada fechada, os clubes da IA fazem negocios ENTRE SI, como no
// Brasfoot. O banco faz a mesma conta em `mercado_ia_rodada` (supabase_schema.sql, secao 11m) e o
// modo local repete em src/dados/temporadaLocal.ts.
//  * Ate 3 negocios por rodada na liga inteira; cada clube entra em no maximo 1 negocio por rodada.
//  * Os compradores sao sorteados pela seed da liga, temporada e rodada; so compra quem tem caixa
//    (o dinheiro que a IA ganhou vendendo para os tecnicos) e menos de 30 jogadores.
//  * O comprador reforca a posicao mais fraca (a do pior titular): procura nos outros clubes da IA
//    da mesma divisao ou de divisao abaixo um jogador de ate 33 anos com pelo menos 3 de OVR a mais
//    que o titular dele, que caiba no caixa (Preco Base) e que o vendedor possa liberar (continua com
//    18 e os minimos por posicao). Leva o de maior OVR (empate: o mais barato, depois o id).
//  * Os clubes dos tecnicos nunca entram: com eles a IA negocia so pelo Mercado Aberto.
import { arredondarDinheiro } from './economia'
import { MINIMO_POSICAO } from './mercado'
import { hashSeed } from './prng'
import { POSICOES, type Divisao, type Posicao } from '../tipos/dominio'

export const REGRAS_MERCADO_IA = {
  negociosPorRodada: 3,
  elencoMaximo: 30,
  elencoMinimo: 18,
  ganhoMinimoOvr: 3,
  idadeMaxima: 33,
} as const

const ORDEM_DIVISAO: Readonly<Record<Divisao, number>> = { A: 0, B: 1, C: 2 }

export interface JogadorNoMercadoIA {
  id: string
  nome: string
  posicao: Posicao
  overall: number
  idade: number
  precoBase: number
}

export interface ClubeNoMercadoIA {
  id: string
  divisao: Divisao
  caixa: number
  jogadores: readonly JogadorNoMercadoIA[]
}

export interface NegocioIA {
  jogadorId: string
  jogadorNome: string
  posicao: Posicao
  overall: number
  deId: string
  paraId: string
  valor: number
}

/** Preco do negocio entre clubes da IA: o Preco Base (em multiplos de $ 50 mil). */
export function precoNegocioIA(precoBase: number): number {
  return arredondarDinheiro(precoBase)
}

/** A posicao mais fraca do elenco: a do pior titular (melhor OVR da posicao); empate pela ordem GOL..ATA. */
export function posicaoMaisFraca(jogadores: readonly JogadorNoMercadoIA[]): { posicao: Posicao; titular: number } {
  let pior: { posicao: Posicao; titular: number } | null = null
  for (const p of POSICOES) {
    const titular = jogadores.filter((j) => j.posicao === p).reduce((m, j) => Math.max(m, j.overall), 0)
    if (!pior || titular < pior.titular) pior = { posicao: p, titular }
  }
  return pior ?? { posicao: 'GOL', titular: 0 }
}

/** O vendedor continua com 18 e os minimos da posicao depois de liberar um jogador dela. */
function podeLiberar(c: ClubeNoMercadoIA, posicao: Posicao): boolean {
  return c.jogadores.length > REGRAS_MERCADO_IA.elencoMinimo && c.jogadores.filter((j) => j.posicao === posicao).length > MINIMO_POSICAO[posicao]
}

/**
 * Os negocios desta rodada entre os clubes da IA (lista vazia = ninguem precisou ou ninguem pode).
 * Nao altera a entrada: quem aplica e o banco (ou o modo local).
 */
export function negociosDaIA(seedLiga: number, temporada: number, rodada: number, clubesIA: readonly ClubeNoMercadoIA[]): NegocioIA[] {
  const ordem = [...clubesIA].sort((a, b) => {
    const ka = hashSeed(seedLiga, 'mercado_ia', temporada, rodada, a.id)
    const kb = hashSeed(seedLiga, 'mercado_ia', temporada, rodada, b.id)
    return ka - kb || (a.id < b.id ? -1 : 1)
  })
  const ocupados = new Set<string>()
  const negocios: NegocioIA[] = []
  for (const comprador of ordem) {
    if (negocios.length >= REGRAS_MERCADO_IA.negociosPorRodada) break
    if (ocupados.has(comprador.id) || comprador.caixa <= 0 || comprador.jogadores.length >= REGRAS_MERCADO_IA.elencoMaximo) continue
    const { posicao, titular } = posicaoMaisFraca(comprador.jogadores)
    let melhor: { j: JogadorNoMercadoIA; vendedor: ClubeNoMercadoIA; preco: number } | null = null
    for (const vendedor of clubesIA) {
      if (vendedor.id === comprador.id || ocupados.has(vendedor.id)) continue
      if (ORDEM_DIVISAO[vendedor.divisao] < ORDEM_DIVISAO[comprador.divisao]) continue
      if (!podeLiberar(vendedor, posicao)) continue
      for (const j of vendedor.jogadores) {
        if (j.posicao !== posicao || j.idade > REGRAS_MERCADO_IA.idadeMaxima) continue
        if (j.overall < titular + REGRAS_MERCADO_IA.ganhoMinimoOvr) continue
        const preco = precoNegocioIA(j.precoBase)
        if (preco > comprador.caixa) continue
        if (!melhor || j.overall > melhor.j.overall || (j.overall === melhor.j.overall && (preco < melhor.preco || (preco === melhor.preco && j.id < melhor.j.id)))) {
          melhor = { j, vendedor, preco }
        }
      }
    }
    if (!melhor) continue
    ocupados.add(comprador.id)
    ocupados.add(melhor.vendedor.id)
    negocios.push({
      jogadorId: melhor.j.id,
      jogadorNome: melhor.j.nome,
      posicao,
      overall: melhor.j.overall,
      deId: melhor.vendedor.id,
      paraId: comprador.id,
      valor: melhor.preco,
    })
  }
  return negocios
}
