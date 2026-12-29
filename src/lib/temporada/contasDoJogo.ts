// Contas de um jogo oficial para o Pos-jogo e o placar (publico e renda): as mesmas regras de
// processar_financas_rodada e pre_jogo_custos. Parcela do emprestimo e juros do vermelho sao da
// rodada (nao do jogo) e aparecem no extrato da aba Estadio & Caixa.
import { campoNeutro, ehCompeticaoCopa, serieDoClube } from '../competicoes'
import { contasDaRodadaDeCopa, organizacaoPagaAViagem } from '../financasCopa'
import { FATOR_BILHETERIA_CLASSICO, bilheteria, cotaTv, folhaSalarial, publicoPagante, type Lancamento } from '../financas'
import type { Clube, Partida, VersaoEconomia } from '../../tipos/dominio'
import { custosDoPreJogo, distanciaKm, saoRivais, type ExtrasDoPreJogo } from './preJogo'

/** Publico pagante e renda do mandante (classico dobra a renda; o preco do ingresso e a moral mudam o publico). */
export function publicoDoJogo(mandante: Pick<Clube, 'divisao' | 'estadio' | 'obra' | 'ingresso' | 'moral'>, classico: boolean): { publico: number; renda: number } {
  const obra = mandante.obra ?? null
  const ingresso = { ingresso: mandante.ingresso, moral: mandante.moral }
  return {
    publico: publicoPagante(serieDoClube(mandante.divisao), mandante.estadio.arquibancada, obra, ingresso),
    renda: bilheteria(serieDoClube(mandante.divisao), mandante.estadio.arquibancada, obra, ingresso) * (classico ? FATOR_BILHETERIA_CLASSICO : 1),
  }
}

export function ehClassico(clubes: readonly [Pick<Clube, 'id'>, Pick<Clube, 'id'>], extras: ExtrasDoPreJogo): boolean {
  return saoRivais(extras.rivalidades, clubes[0].id, clubes[1].id)
}

/** Lancamentos deste jogo para o clube `lado` (0 = mandante). */
export function contasDoJogo(o: {
  clubes: readonly [Clube, Clube]
  lado: 0 | 1
  salarios: readonly number[]
  noturno: boolean
  extras: ExtrasDoPreJogo
  /** Jogo de copa da Carreira: as contas da rodada de copa (contasDaRodadaDeCopa). */
  jogo?: Pick<Partida, 'divisao' | 'fase'>
  /** Economia da liga (Liga.economia): 2 nas ligas novas. */
  economia?: VersaoEconomia
}): { lancamentos: Lancamento[]; saldo: number } {
  const meu = o.clubes[o.lado]
  if (o.jogo && ehCompeticaoCopa(o.jogo.divisao)) {
    const divisao = serieDoClube(meu.divisao)
    const preparo = o.lado === 0 ? (o.extras.preparos?.mandante ?? null) : (o.extras.preparos?.visitante ?? null)
    const lancamentos = contasDaRodadaDeCopa({
      copa: o.jogo.divisao,
      fase: o.jogo.fase,
      emCasa: o.lado === 0,
      divisao,
      niveis: meu.estadio,
      obra: meu.obra ?? null,
      folhaSalarial: folhaSalarial(o.salarios, meu.arquetipo),
      classico: ehClassico(o.clubes, o.extras),
      economia: o.economia,
      ingresso: { ingresso: meu.ingresso, moral: meu.moral },
      estadioDoMandante: {
        divisao: serieDoClube(o.clubes[0].divisao),
        niveis: o.clubes[0].estadio,
        obra: o.clubes[0].obra ?? null,
        ingresso: { ingresso: o.clubes[0].ingresso, moral: o.clubes[0].moral },
      },
      custosPreJogo: custosDoPreJogo({
        visitante: o.lado === 1,
        km: campoNeutro(o.jogo) ? 0 : distanciaKm(o.clubes[0], o.clubes[1]),
        divisao,
        preparo,
        viagemPaga: organizacaoPagaAViagem(o.jogo.divisao, o.economia),
      }),
    })
    return { lancamentos, saldo: lancamentos.reduce((a, l) => a + l.valor, 0) }
  }
  const lancamentos: Lancamento[] = []
  const lancar = (l: Lancamento) => {
    if (l.valor !== 0) lancamentos.push(l)
  }
  lancar({ tipo: 'cota_tv', descricao: o.noturno ? 'Cota de TV (jogo noturno)' : 'Cota de TV', valor: cotaTv(serieDoClube(meu.divisao), o.noturno, meu.estadio.iluminacao, o.economia) })
  if (o.lado === 0) {
    const classico = ehClassico(o.clubes, o.extras)
    lancar({ tipo: 'bilheteria', descricao: classico ? 'Bilheteria (clássico)' : 'Bilheteria', valor: publicoDoJogo(meu, classico).renda })
  }
  lancar({ tipo: 'salarios', descricao: 'Salários da rodada', valor: -folhaSalarial(o.salarios, meu.arquetipo) })
  const preparo = o.lado === 0 ? (o.extras.preparos?.mandante ?? null) : (o.extras.preparos?.visitante ?? null)
  for (const c of custosDoPreJogo({ visitante: o.lado === 1, km: distanciaKm(o.clubes[0], o.clubes[1]), divisao: serieDoClube(meu.divisao), preparo })) {
    lancar({ tipo: c.tipo, descricao: c.descricao, valor: -c.valor })
  }
  return { lancamentos, saldo: lancamentos.reduce((a, l) => a + l.valor, 0) }
}
