// Contas da rodada de copa (Fases 3-5 do plano do mundo; proposta de Claude para o dono conferir, os
// numeros em DINHEIRO_DAS_COPAS de competicoes.ts). O banco faz a mesma conta em copas_financas_rodada.
//  * So quem joga recebe e paga: a cota da copa no lugar da cota da Serie, os salarios, a bilheteria em
//    casa pela divisao do proprio clube (classico em dobro; campo neutro nao tem) e a viagem e os rituais.
//  * Sem parcela do emprestimo, juros do vermelho nem obra andando (isso e das rodadas das Series).
//  * O clube da IA que joga fica com 25% da cota, ate o mesmo teto (para comprar no Mercado Aberto, como sobraDaIA).
import { campoNeutro, DINHEIRO_DAS_COPAS, NOME_COMPETICAO } from './competicoes'
import { FATOR_BILHETERIA_CLASSICO, bilheteria, type Lancamento } from './financas'
import type { ObraEmAndamento } from './estadio/obras'
import type { CompeticaoCopa, Divisao, FasePartida, NivelEstadio } from '../tipos/dominio'

/** "Cota da Copa do Brasil", "Cota do Mundial de Clubes" (o mesmo texto do extrato do banco). */
export const descricaoDaCotaDaCopa = (copa: CompeticaoCopa): string => `Cota ${copa === 'MUN' ? 'do' : 'da'} ${NOME_COMPETICAO[copa]}`

/** Cota da copa que fica no caixa do clube da IA que jogou. */
export const sobraDaIANaCopa = (copa: CompeticaoCopa): number => DINHEIRO_DAS_COPAS[copa].cota / 4

export interface JogoDeCopaDoClube {
  copa: CompeticaoCopa
  fase: FasePartida
  /** O clube e o mandante. */
  emCasa: boolean
  /** Divisao do proprio clube (o estrangeiro conta como Serie A). */
  divisao: Divisao
  niveis: NivelEstadio
  obra: ObraEmAndamento | null
  /** Folha da rodada ja com o bonus do Negociador. */
  folhaSalarial: number
  classico: boolean
  custosPreJogo: ReadonlyArray<{ tipo: 'viagem' | 'ritual'; descricao: string; valor: number }>
}

/** Lancamentos do clube de tecnico na rodada de copa em que ele joga. */
export function contasDaRodadaDeCopa(j: JogoDeCopaDoClube): Lancamento[] {
  const lancamentos: Lancamento[] = []
  const lancar = (l: Lancamento) => {
    if (l.valor !== 0) lancamentos.push(l)
  }
  lancar({ tipo: 'cota_tv', descricao: descricaoDaCotaDaCopa(j.copa), valor: DINHEIRO_DAS_COPAS[j.copa].cota })
  if (j.emCasa && !campoNeutro({ divisao: j.copa, fase: j.fase })) {
    lancar({
      tipo: 'bilheteria',
      descricao: j.classico ? 'Bilheteria (clássico)' : 'Bilheteria',
      valor: bilheteria(j.divisao, j.niveis.arquibancada, j.obra) * (j.classico ? FATOR_BILHETERIA_CLASSICO : 1),
    })
  }
  lancar({ tipo: 'salarios', descricao: 'Salários da rodada', valor: -j.folhaSalarial })
  for (const c of j.custosPreJogo) lancar({ tipo: c.tipo, descricao: c.descricao, valor: -c.valor })
  return lancamentos
}

/** Premio do fim da copa para o campeao, o vice e os semifinalistas (so o clube de tecnico recebe). */
export function premioDaCopa(copa: CompeticaoCopa, colocacao: 'campeao' | 'vice' | 'semifinal'): number {
  return DINHEIRO_DAS_COPAS[copa][colocacao]
}

/** "da Copa do Brasil", "do Mundial de Clubes" (trofeus e premios). */
export const daCompeticao = (copa: CompeticaoCopa): string => `${copa === 'MUN' ? 'do' : 'da'} ${NOME_COMPETICAO[copa]}`
