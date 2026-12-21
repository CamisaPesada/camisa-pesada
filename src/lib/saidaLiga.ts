// Sair da liga e apagar a liga (decisao de 2026-12-15). Mesmas regras e mensagens das funcoes
// sair_da_liga e apagar_liga do supabase_schema.sql (secao 11c).
//  * O amigo que entrou (nao o criador) sai enquanto a liga esta no lobby: a vaga volta para a IA.
//  * O criador apaga a liga digitando o codigo: no lobby sempre; depois (ou com a Copa encerrada), so se ele for o unico
//    tecnico humano (nunca apaga o jogo dos amigos).
import type { Clube, Liga } from '../tipos/dominio'

export interface SaidaDaLiga {
  acao: 'sair' | 'apagar'
  /** null = pode; texto = por que nao pode agora. */
  bloqueio: string | null
}

export const MSG_CRIADOR_NAO_SAI = 'Você criou esta liga: para sair, apague a liga.'
export const MSG_SEM_CLUBE = 'Você não comanda nenhum clube nesta liga.'
export const MSG_JA_COMECOU = 'A liga já começou: não dá mais para sair dela.'
export const MSG_SO_CRIADOR = 'Só quem criou a liga pode apagá-la.'
export const MSG_CODIGO = 'Digite o código da liga para confirmar.'
export const MSG_AMIGOS_JOGANDO = 'Outros técnicos já estão jogando nesta liga: ela não pode mais ser apagada.'

type LigaMinima = Pick<Liga, 'criadorId' | 'status' | 'codigo'>
type ClubeMinimo = Pick<Clube, 'donoId'>

/** O que o perfil pode fazer para deixar a liga (null = ele nao participa dela). */
export function saidaDaLiga(liga: LigaMinima, clubes: readonly ClubeMinimo[], perfilId: string): SaidaDaLiga | null {
  if (liga.criadorId === perfilId) {
    const amigos = clubes.some((c) => c.donoId !== null && c.donoId !== perfilId)
    return { acao: 'apagar', bloqueio: liga.status !== 'lobby' && liga.status !== 'encerrada' && amigos ? MSG_AMIGOS_JOGANDO : null }
  }
  if (!clubes.some((c) => c.donoId === perfilId)) return null
  return { acao: 'sair', bloqueio: liga.status !== 'lobby' ? MSG_JA_COMECOU : null }
}

/** Confere o codigo digitado para apagar (sem diferenca de maiusculas e espacos nas pontas). */
export function codigoConfere(liga: Pick<Liga, 'codigo'>, digitado: string): boolean {
  return digitado.trim().toUpperCase() === liga.codigo
}
