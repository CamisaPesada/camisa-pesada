// Plano para sair do vermelho (item 28 do teste dos amigos, 2026-12-29): no vermelho a Sede mostra quanto
// falta, quando o banco leva um jogador a leilao e os caminhos (vender, socorro, ingresso); fora do vermelho
// avisa antes, quando a proxima rodada fora de casa ja deixaria o caixa negativo. So informa: as regras do
// vermelho (juros, venda forcada) nao mudaram.
import {
  INGRESSO,
  INGRESSOS,
  PLANO,
  bilheteria,
  ingressoDoClube,
  limiteEmprestimo,
  limiteSocorro,
  noVermelho,
  previsaoDaRodada,
  rodadasAteVendaForcada,
  simularEmprestimo,
} from './financas'
import { REGRAS_MERCADO_ABERTO } from './mercadoAberto'
import type { ObraEmAndamento } from './estadio/obras'
import type { Divisao, EmprestimoClube, NivelEstadio, PrecoIngresso, VersaoEconomia } from '../tipos/dominio'

export interface SituacaoDoCaixa {
  caixa: number
  rodadasNoVermelho: number
  divisao: Divisao
  niveis: NivelEstadio
  obra: ObraEmAndamento | null
  /** Folha salarial da rodada (folhaSalarial). */
  folha: number
  emprestimo: EmprestimoClube | null
  economia: VersaoEconomia
  ingresso?: PrecoIngresso
  moral: number
}

export type CaminhoDoVermelho =
  | { tipo: 'vender'; precoBaseQueCobre: number }
  | { tipo: 'socorro'; valor: number; parcela: number; parcelas: number }
  | { tipo: 'emprestimo'; limite: number }
  | { tipo: 'ingresso'; ingresso: PrecoIngresso; renda: number; rendaHoje: number }

export interface PlanoDoVermelho {
  /** 'vermelho': o caixa ja esta negativo; 'alerta': a proxima rodada fora de casa deixa negativo. */
  nivel: 'vermelho' | 'alerta'
  /** Quanto falta para o caixa voltar a zero (no alerta: o buraco depois da rodada fora). */
  falta: number
  /** Rodadas ate o banco levar um jogador ao Leilao da Divida (so no vermelho). */
  rodadasAteVenda: number
  /** Saldo previsto de uma rodada em casa e fora (com o ingresso de hoje). */
  saldoEmCasa: number
  saldoFora: number
  caminhos: CaminhoDoVermelho[]
}

/** O plano, ou null quando o caixa esta bem (nem no vermelho nem a uma rodada fora dele). */
export function planoDoVermelho(s: SituacaoDoCaixa): PlanoDoVermelho | null {
  const ingressoHoje = ingressoDoClube(s.ingresso)
  const previsao = previsaoDaRodada(s.divisao, s.niveis, s.obra, s.folha, s.emprestimo, s.economia, { ingresso: ingressoHoje, moral: s.moral })
  const vermelho = noVermelho(s.caixa)
  const depoisFora = s.caixa + previsao.saldoFora
  if (!vermelho && depoisFora >= 0) return null
  const falta = vermelho ? -s.caixa : -depoisFora
  const caminhos: CaminhoDoVermelho[] = [{ tipo: 'vender', precoBaseQueCobre: Math.ceil(falta / REGRAS_MERCADO_ABERTO.fatorVendaIA / 50_000) * 50_000 }]
  if (!s.emprestimo) {
    if (vermelho && s.economia === 2) {
      const valor = limiteSocorro(s.caixa)
      const e = simularEmprestimo(valor, 'socorro')
      caminhos.push({ tipo: 'socorro', valor, parcela: e.parcela, parcelas: PLANO.socorro.parcelas })
    } else if (!vermelho) {
      caminhos.push({ tipo: 'emprestimo', limite: limiteEmprestimo(s.divisao, s.economia) })
    }
  }
  // O ingresso que mais rende em casa com o estadio e a moral de hoje
  const rendaHoje = previsao.bilheteria
  let melhor: { ingresso: PrecoIngresso; renda: number } = { ingresso: ingressoHoje, renda: rendaHoje }
  for (const i of INGRESSOS) {
    const renda = bilheteria(s.divisao, s.niveis.arquibancada, s.obra, { ingresso: i, moral: s.moral })
    if (renda > melhor.renda) melhor = { ingresso: i, renda }
  }
  if (melhor.ingresso !== ingressoHoje) caminhos.push({ tipo: 'ingresso', ingresso: melhor.ingresso, renda: melhor.renda, rendaHoje })
  return {
    nivel: vermelho ? 'vermelho' : 'alerta',
    falta,
    rodadasAteVenda: vermelho ? rodadasAteVendaForcada(s.rodadasNoVermelho) || 3 : 0,
    saldoEmCasa: previsao.saldoEmCasa,
    saldoFora: previsao.saldoFora,
    caminhos,
  }
}

/** Nome curto do ingresso para os textos ("ingresso Popular"). */
export const nomeDoIngresso = (i: PrecoIngresso): string => INGRESSO[i].nome
