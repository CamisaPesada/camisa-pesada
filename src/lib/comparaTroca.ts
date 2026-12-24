// Comparacao da troca de um titular por um reserva na Prancheta: quanto cada um rende NA VAGA.
// Natural: o numero da vaga e o OVR dele. Fora da posicao: o OVR normal, a forca na funcao da vaga
// (antes do desconto) e o desconto da familiaridade (Competente 95%, Improvisado 85%...).
import { FUNCOES, NOME_ATRIBUTO, atributosPrincipais, melhorFuncao } from './atributos'
import { FATOR_FAMILIARIDADE, familiaridade, type Familiaridade } from './motor/jogador'
import { forcaNaVaga } from './motor/partida'
import type { JogadorPartida } from './motor/tipos'
import type { Posicao } from '../tipos/dominio'

export interface RendimentoNaVaga {
  /** OVR na posicao natural. */
  normal: number
  /** Forca na melhor funcao da vaga, antes do desconto da familiaridade. */
  semDesconto: number
  /** Forca de verdade na vaga (o numero do campinho). */
  naVaga: number
  familiaridade: Familiaridade
  /** 1 = 100%, 0.85 = 85%... */
  fator: number
  /** naVaga - normal (0 quando natural; negativo quando perde jogando ali). */
  diferenca: number
}

export function rendimentoNaVaga(j: JogadorPartida, vaga: Posicao): RendimentoNaVaga {
  const fam = familiaridade(j.posicao, vaga, j.ficha)
  const normal = Math.round(forcaNaVaga(j, j.posicao))
  const naVaga = Math.round(forcaNaVaga(j, vaga))
  return { normal, semDesconto: Math.round(forcaNaVaga(j, vaga) / FATOR_FAMILIARIDADE[fam]), naVaga, familiaridade: fam, fator: FATOR_FAMILIARIDADE[fam], diferenca: naVaga - normal }
}

export interface LinhaComparacao {
  nome: string
  sai: number
  entra: number
}

export interface ComparacaoTroca {
  vaga: Posicao
  /** Funcao da vaga (a de quem esta nela hoje) que define os 6 atributos comparados. */
  nomeFuncao: string
  sai: RendimentoNaVaga
  entra: RendimentoNaVaga
  /** entra.naVaga - sai.naVaga. */
  saldo: number
  atributos: LinhaComparacao[]
}

export function compararTroca(sai: JogadorPartida, entra: JogadorPartida, vaga: Posicao): ComparacaoTroca {
  const { funcao } = melhorFuncao(sai.ficha, vaga)
  const rSai = rendimentoNaVaga(sai, vaga)
  const rEntra = rendimentoNaVaga(entra, vaga)
  return {
    vaga,
    nomeFuncao: FUNCOES[funcao].nome,
    sai: rSai,
    entra: rEntra,
    saldo: rEntra.naVaga - rSai.naVaga,
    atributos: atributosPrincipais(funcao).map((a) => ({ nome: NOME_ATRIBUTO[a], sai: Math.round(sai.ficha[a]), entra: Math.round(entra.ficha[a]) })),
  }
}
