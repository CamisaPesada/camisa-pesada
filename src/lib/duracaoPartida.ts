// Duracao real da partida (pedido do dono em 2026-12-25, tarefa depois da auditoria final): o criador escolhe,
// ao criar a liga, quantos minutos de relogio dura o jogo oficial contra a IA (2 a 5) e o jogo entre amigos
// (4 a 7). So a transmissao anda mais rapido ou mais devagar: o motor, o resultado e tudo o mais nao mudam.
// No jogo oficial contra a IA ficam so a pausa e o ritmo da liga (decisao do dono: sem 1x, 2x, 4x e Turbo);
// entre amigos o ritmo e igual para os dois; o amistoso continua com as velocidades de sempre.
// Fica em ligas.config.duracao ({"bot": 2..5, "amigos": 4..7, "livreIA": true opcional}); o banco confere em ligas_config_valida.
// Ritmo livre contra a IA (item 19 do teste dos amigos, 2026-12-29): opcao da criacao; o jogo contra a IA volta a ter
// 1x, 2x, 4x, 6x e Turbo (quem acelera termina antes; a rodada so fecha quando todos terminam). Amigo x amigo nao muda.

import type { DuracaoPartida, Liga } from '../tipos/dominio'

export type { DuracaoPartida }

export const LIMITES_DURACAO = {
  bot: { min: 2, max: 5 },
  amigos: { min: 4, max: 7 },
} as const

/** Padrao das ligas novas e das que ja existiam (antes o jogo entre amigos corria fixo em 2x, ~9 min). */
export const DURACAO_PADRAO: DuracaoPartida = { bot: 3, amigos: 5 }

const inteiroEntre = (v: unknown, min: number, max: number, padrao: number): number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : padrao

/** Le a duracao de ligas.config (qualquer coisa fora dos limites vira o padrao). */
export function lerDuracao(config: unknown): DuracaoPartida {
  const o = (config && typeof config === 'object' ? (config as Record<string, unknown>).duracao : null) as Record<string, unknown> | null
  const d = o && typeof o === 'object' ? o : {}
  return {
    bot: inteiroEntre(d.bot, LIMITES_DURACAO.bot.min, LIMITES_DURACAO.bot.max, DURACAO_PADRAO.bot),
    amigos: inteiroEntre(d.amigos, LIMITES_DURACAO.amigos.min, LIMITES_DURACAO.amigos.max, DURACAO_PADRAO.amigos),
    // Ritmo livre contra a IA (item 19): so grava quando ligado, para as ligas de antes continuarem iguais
    ...(d.livreIA === true ? { livreIA: true } : {}),
  }
}

/** Duracao de uma liga carregada (liga antiga no modo local, sem o campo: o padrao). */
export const duracaoDaLiga = (liga: Pick<Liga, 'duracao'> | null | undefined): DuracaoPartida => lerDuracao({ duracao: liga?.duracao })

/** Config gravado na liga nova (o banco confere os limites em ligas_config_valida). */
export const duracaoNoConfig = (d: DuracaoPartida): DuracaoPartida => lerDuracao({ duracao: d })

/**
 * Relogio da duracao da liga. O ritmo de cada passo na tela sai de `ritmosDosMomentos`
 * (src/lib/transmissao/momentos.ts): lance quente no ritmo de gente, o resto adiantado nas bolinhas.
 */
export interface RelogioDaLiga {
  /** Duracao escolhida, em segundos de relogio. */
  alvo: number
  /** Segundos de relogio ja gastos com a bola rolando na tela (vestiario, penaltis e pausas nao contam). */
  decorrido: number
}

/** Texto curto para a tela ("3 min"). */
export const rotuloDuracao = (minutos: number): string => `${minutos} min`

/**
 * Minutos por passo do motor de um jogo ao vivo gravado no navegador (F5). Jogo que ja andou e foi gravado
 * antes da Forma A (gravacao sem o ritmo) termina no ritmo antigo, 1 minuto por passo, para o F5 refazer o
 * mesmo jogo; o resto usa o ritmo pedido (Laboratorio) ou a Forma A, 2 minutos por passo.
 */
export function minutosPorPassoDoJogo(gravado: { passo: number; passoMinutos?: 1 | 2 }, pedido?: 1 | 2): 1 | 2 {
  if (gravado.passo > 0) return gravado.passoMinutos ?? 1
  return pedido ?? 2
}
