// "Forca do time titular" (teste dos amigos em 2026-12-29: "o overall do titular nao aparece"): a media da
// forca NA VAGA dos 11 (o numero que o campinho da Prancheta mostra em cada vaga), para comparar com o
// proximo rival antes do jogo. So informa: nada aqui mexe no motor.
import { FORMACOES, type Formacao } from '../prancheta'
import { completarComABase, PRANCHETA_PADRAO, titularesDaPrancheta, type Prancheta } from './amistoso'
import { escalarNaFormacao, melhorFormacao, type JogadorDisponivel } from './escalacao'
import { forcaNaVaga } from './partida'
import { fatorDoLado } from './jogador'
import type { JogadorPartida } from './tipos'

/** Media da forca na vaga dos titulares, na ordem das vagas da formacao (vaga vazia conta 0). */
export function forcaDoTitular(titulares: readonly JogadorPartida[], formacao: Formacao): number {
  const vagas = FORMACOES[formacao]
  const soma = vagas.reduce((s, v, i) => s + (titulares[i] ? forcaNaVaga(titulares[i], v.posicao) * fatorDoLado(titulares[i], v) : 0), 0)
  return Math.round(soma / vagas.length)
}

/** A forca do meu time titular pela Prancheta (com os Garotos da Base se faltar gente, como no jogo). */
export function forcaDaMinhaPrancheta(clubeId: string, elenco: readonly JogadorDisponivel[], prancheta: Prancheta): number {
  const completo = completarComABase(clubeId, elenco)
  return forcaDoTitular(titularesDaPrancheta(completo, prancheta).titulares, prancheta.planos[0].formacao)
}

/**
 * A do rival e uma estimativa: a Prancheta dele e segredo ate o apito, entao vale o melhor 11 automatico
 * na formacao que mais rende para o elenco dele (o mesmo que a IA escala).
 */
export function forcaEstimadaDoRival(clubeId: string, elenco: readonly JogadorDisponivel[]): number {
  const completo = completarComABase(clubeId, elenco)
  const formacao = completo.length >= 11 ? melhorFormacao(completo) : PRANCHETA_PADRAO.planos[0].formacao
  return forcaDoTitular(escalarNaFormacao(completo, formacao).titulares, formacao)
}
