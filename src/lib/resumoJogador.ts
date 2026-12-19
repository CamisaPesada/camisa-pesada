// Resumo do jogador para as listas taticas (Prancheta e Prancheta ao vivo): a melhor funcao na
// posicao natural, os atributos que mais pesam nela (a mesma lista para todo jogador da funcao, para
// comparar lado a lado) e a forca em cada posicao. So mostra atributos visiveis (os ocultos sao do Olheiro).
import { FUNCOES, NOME_ATRIBUTO, atributosPrincipais, melhorFuncao, type AtributoVisivel, type FichaAtributos, type Funcao } from './atributos'
import type { Posicao } from '../tipos/dominio'

/** Siglas de ate 4 letras para caber ao lado do nome numa lista. */
export const SIGLA_ATRIBUTO: Readonly<Record<AtributoVisivel, string>> = {
  reflexos: 'Ref', colocacao: 'Col', saidaDoGol: 'Saí', defesaDePenalti: 'DPên', jogoAereo: 'Aér', encaixe: 'Enc',
  reposicaoComAsMaos: 'Rep', jogoComOsPes: 'Pés', passeCurto: 'Pas', passeLongo: 'Lanç', cruzamento: 'Cruz',
  finalizacao: 'Fin', chuteDeLonge: 'Lon', cabeceio: 'Cab', drible: 'Dri', dominio: 'Dom', tecnica: 'Téc',
  desarme: 'Des', marcacao: 'Mar', cobrancaDeFalta: 'Fal', cobrancaDePenalti: 'Pên', escanteio: 'Esc',
  velocidade: 'Vel', aceleracao: 'Ace', resistencia: 'Res', forcaFisica: 'For', impulsao: 'Imp', agilidade: 'Agi',
  equilibrio: 'Equ', visaoDeJogo: 'Vis', posicionamento: 'Pos', compostura: 'Fri', decisaoTatica: 'Dec',
  antecipacao: 'Ant', concentracao: 'Conc', agressividade: 'Agr', trabalhoEmEquipe: 'Time', raca: 'Raça', lideranca: 'Líd',
}

/** Quantos atributos aparecem ao lado do nome na lista. */
export const ATRIBUTOS_NA_LISTA = 3

export interface ValorAtributo {
  atributo: AtributoVisivel
  nome: string
  sigla: string
  valor: number
}

export interface ResumoJogador {
  funcao: Funcao
  nomeFuncao: string
  ovr: number
  /** Os 6 que mais pesam na funcao (ficha). */
  principais: ValorAtributo[]
  /** Os 3 primeiros (lista). */
  naLista: ValorAtributo[]
}

export function resumoDoJogador(ficha: FichaAtributos, posicao: Posicao): ResumoJogador {
  const { funcao, forca } = melhorFuncao(ficha, posicao)
  const principais = atributosPrincipais(funcao).map((a) => ({ atributo: a, nome: NOME_ATRIBUTO[a], sigla: SIGLA_ATRIBUTO[a], valor: Math.round(ficha[a]) }))
  return { funcao, nomeFuncao: FUNCOES[funcao].nome, ovr: forca, principais, naLista: principais.slice(0, ATRIBUTOS_NA_LISTA) }
}

/** Atributos de bola parada e lideranca (para escolher capitao e batedores). */
export function atributosDeBolaParada(ficha: FichaAtributos): ValorAtributo[] {
  const lista: AtributoVisivel[] = ['cobrancaDePenalti', 'cobrancaDeFalta', 'escanteio', 'lideranca']
  return lista.map((a) => ({ atributo: a, nome: NOME_ATRIBUTO[a], sigla: SIGLA_ATRIBUTO[a], valor: Math.round(ficha[a]) }))
}
