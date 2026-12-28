// Contratos com prazo (decisao do dono em 2026-12-28, "Assim, como no Brasfoot"): cada jogador de clube
// de tecnico tem contrato de 1 a 4 temporadas, sorteado pela seed da liga quando chega ao clube. No ultimo
// ano aparece o selo "Ultimo ano" e o sininho avisa. Renovar: o jogador pede salario (de -12% a +15%,
// pelo momento) e luvas; o craque recusa clube pequeno demais. Contrato que acaba na virada: o jogador sai
// de graca (fica livre), a menos que o elenco fique abaixo de 18 ou dos minimos (ai ele fica mais 1 ano,
// com o mesmo salario). Clube da IA renova sozinho (sem prazo). O banco faz as mesmas regras
// (supabase_schema.sql, secao 11s), com o sorteio pelo hashtext do Postgres.
import { reputacaoDoClube, REGRAS_NEGOCIACAO } from './negociacao'
import { elencoContinuaCompleto } from './mercadoAberto'
import { hashSeed } from './prng'
import type { Divisao, Posicao } from '../tipos/dominio'

export const CONTRATOS = {
  /** Duracao do contrato na chegada, em temporadas (a temporada da chegada conta). */
  minimo: 1,
  maximo: 4,
  /** Veterano (33+) assina no maximo 2 temporadas. */
  idadeVeterano: 33,
  maximoVeterano: 2,
  /** Renovar estende o contrato por 2 temporadas a partir da atual. */
  renovaPor: 2,
  /** Luvas da renovacao em % do valor de mercado; dobram quando o clube e pequeno para o craque. */
  luvas: 0.2,
  luvasDobradas: 0.4,
} as const

/** Quantas temporadas dura o contrato de quem chega (1 a 4; veterano ate 2). */
export function duracaoDoContrato(seed: number, jogadorId: string, idade: number, temporada: number): number {
  const maximo = idade >= CONTRATOS.idadeVeterano ? CONTRATOS.maximoVeterano : CONTRATOS.maximo
  return CONTRATOS.minimo + (hashSeed(seed, 'contrato', temporada, jogadorId) % (maximo - CONTRATOS.minimo + 1))
}

/** Temporada em que o contrato de quem chega agora termina (inclusive). */
export function contratoAteNaChegada(seed: number, jogadorId: string, idade: number, temporada: number): number {
  return temporada + duracaoDoContrato(seed, jogadorId, idade, temporada) - 1
}

/** Ultimo ano de contrato: acaba no fim desta temporada (sem prazo = clube da IA ou liga antiga). */
export function ehUltimoAno(contratoAte: number | null | undefined, temporada: number): boolean {
  return contratoAte != null && contratoAte <= temporada
}

/** Temporadas que faltam (contando a atual); null sem prazo. */
export function temporadasRestantes(contratoAte: number | null | undefined, temporada: number): number | null {
  return contratoAte == null ? null : Math.max(1, contratoAte - temporada + 1)
}

export type RespostaDaRenovacao = 'aceita' | 'luvasDobradas' | 'recusa'

/** O jogador olha o tamanho do clube: a reputacao dele contra a da divisao (C 1, B 2, A 3 estrelas). */
export function respostaDaRenovacao(reputacao: number, divisao: Divisao): RespostaDaRenovacao {
  const diferenca = reputacao - reputacaoDoClube(divisao)
  if (diferenca >= REGRAS_NEGOCIACAO.recusaCom) return 'recusa'
  if (diferenca >= REGRAS_NEGOCIACAO.salarioDobradoCom) return 'luvasDobradas'
  return 'aceita'
}

/** Luvas pedidas para renovar, em multiplos de $ 50 mil. */
export function luvasDoContrato(valorMercado: number, resposta: RespostaDaRenovacao): number {
  const pct = resposta === 'luvasDobradas' ? CONTRATOS.luvasDobradas : CONTRATOS.luvas
  return Math.round((valorMercado * pct) / 50_000) * 50_000
}

/** Novo fim do contrato depois de renovar. */
export function contratoDepoisDaRenovacao(temporada: number): number {
  return temporada + CONTRATOS.renovaPor
}

export interface ContratoNaVirada {
  id: string
  posicao: Posicao
  overall: number
  contratoAte?: number | null
}

/**
 * Na virada, quem tem contrato acabando sai de graca. Sai primeiro o de menor OVR; quem deixaria o elenco
 * abaixo de 18 ou dos minimos fica mais 1 temporada (com o mesmo salario).
 */
export function contratosNaVirada(elenco: readonly ContratoNaVirada[], temporada: number): { saem: string[]; ficamMaisUm: string[] } {
  const vencendo = elenco
    .filter((j) => ehUltimoAno(j.contratoAte, temporada))
    .sort((a, b) => a.overall - b.overall || (a.id < b.id ? -1 : 1))
  const posicoes = elenco.map((j) => j.posicao)
  const saem: string[] = []
  const ficamMaisUm: string[] = []
  const saindo: Posicao[] = []
  for (const j of vencendo) {
    if (elencoContinuaCompleto(posicoes, [...saindo, j.posicao])) {
      saindo.push(j.posicao)
      saem.push(j.id)
    } else ficamMaisUm.push(j.id)
  }
  return { saem, ficamMaisUm }
}
