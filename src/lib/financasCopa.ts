// Contas da rodada de copa (Fases 3-5 do plano do mundo; proposta de Claude para o dono conferir, os
// numeros em DINHEIRO_DAS_COPAS de competicoes.ts). O banco faz a mesma conta em copas_financas_rodada.
//  * So quem joga recebe e paga: a cota da copa no lugar da cota da Serie, os salarios, a bilheteria em
//    casa pela divisao do proprio clube (classico em dobro; campo neutro nao tem) e a viagem e os rituais.
//  * Sem parcela do emprestimo, juros do vermelho nem obra andando (isso e das rodadas das Series).
//  * O clube da IA que joga fica com 25% da cota, ate o mesmo teto (para comprar no Mercado Aberto, como sobraDaIA).
//  * Economia 2 (ligas novas, Grupo 3 do teste dos amigos): premio por chegar a fase (PREMIO_DE_FASE_V2) e, na
//    Copa do Brasil, a bilheteria dividida 70% para o mandante e 30% para o visitante (a organizacao tambem paga
//    o voo comercial do visitante: custosDoPreJogo com viagemPaga).
import { campoNeutro, DINHEIRO_DAS_COPAS, NOME_COMPETICAO, NOME_DA_FASE_PREMIADA, PREMIO_DE_FASE_V2 } from './competicoes'
import { FATOR_BILHETERIA_CLASSICO, bilheteria, type IngressoDoJogo, type Lancamento } from './financas'
import type { ObraEmAndamento } from './estadio/obras'
import type { CompeticaoCopa, Divisao, FasePartida, NivelEstadio, VersaoEconomia } from '../tipos/dominio'

/** Copa do Brasil na economia 2: parte da bilheteria do mandante que vai para o mandante (o resto, ao visitante). */
export const PARTE_DO_MANDANTE_NA_CB = 0.7

/** A organizacao paga o voo comercial do visitante (so a Copa do Brasil, so na economia 2). */
export const organizacaoPagaAViagem = (copa: CompeticaoCopa, economia: VersaoEconomia = 1): boolean => economia === 2 && copa === 'CB'

/** Premio por chegar a fase nesta copa (0 = nao tem; so na economia 2). */
export function premioDeFase(copa: CompeticaoCopa, fase: FasePartida, economia: VersaoEconomia = 1): number {
  return economia === 2 ? (PREMIO_DE_FASE_V2[copa]?.[fase] ?? 0) : 0
}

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
  economia?: VersaoEconomia
  /** Ingresso e moral do proprio clube (a bilheteria em casa). */
  ingresso?: IngressoDoJogo
  /** Estadio do mandante: na Copa do Brasil da economia 2 o visitante recebe 30% da bilheteria dele. */
  estadioDoMandante?: { divisao: Divisao; niveis: NivelEstadio; obra: ObraEmAndamento | null; ingresso?: IngressoDoJogo }
}

/** Lancamentos do clube de tecnico na rodada de copa em que ele joga. */
export function contasDaRodadaDeCopa(j: JogoDeCopaDoClube): Lancamento[] {
  const lancamentos: Lancamento[] = []
  const lancar = (l: Lancamento) => {
    if (l.valor !== 0) lancamentos.push(l)
  }
  lancar({ tipo: 'cota_tv', descricao: descricaoDaCotaDaCopa(j.copa), valor: DINHEIRO_DAS_COPAS[j.copa].cota })
  const fase = premioDeFase(j.copa, j.fase, j.economia)
  if (fase > 0) lancar({ tipo: 'premiacao', descricao: `Premiação: chegou ${NOME_DA_FASE_PREMIADA[j.fase] ?? 'à fase'} ${daCompeticao(j.copa)}`, valor: fase })
  if (!campoNeutro({ divisao: j.copa, fase: j.fase })) {
    const fator = j.classico ? FATOR_BILHETERIA_CLASSICO : 1
    const descricao = j.classico ? 'Bilheteria (clássico)' : 'Bilheteria'
    if (j.economia === 2 && j.copa === 'CB') {
      // Renda do jogo pelo estadio do mandante; 70% para ele e 30% para o visitante
      const m = j.estadioDoMandante ?? (j.emCasa ? { divisao: j.divisao, niveis: j.niveis, obra: j.obra, ingresso: j.ingresso } : null)
      if (m) {
        const renda = bilheteria(m.divisao, m.niveis.arquibancada, m.obra, m.ingresso) * fator
        const doMandante = Math.round((renda * PARTE_DO_MANDANTE_NA_CB) / 1_000) * 1_000
        if (j.emCasa) lancar({ tipo: 'bilheteria', descricao: `${descricao} (70%)`, valor: doMandante })
        else lancar({ tipo: 'bilheteria', descricao: `${descricao} do mandante (30%)`, valor: renda - doMandante })
      }
    } else if (j.emCasa) {
      lancar({ tipo: 'bilheteria', descricao, valor: bilheteria(j.divisao, j.niveis.arquibancada, j.obra, j.ingresso) * fator })
    }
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
