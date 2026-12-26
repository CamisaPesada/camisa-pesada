// Duracao real da partida (pedido do dono em 2026-12-25, tarefa depois da auditoria final): o criador escolhe,
// ao criar a liga, quantos minutos de relogio dura o jogo oficial contra a IA (2 a 5) e o jogo entre amigos
// (4 a 7). So a transmissao anda mais rapido ou mais devagar: o motor, o resultado e tudo o mais nao mudam.
// No jogo oficial contra a IA ficam so a pausa e o ritmo da liga (decisao do dono: sem 1x, 2x, 4x e Turbo);
// entre amigos o ritmo e igual para os dois; o amistoso continua com as velocidades de sempre.
// Fica em ligas.config.duracao ({"bot": 2..5, "amigos": 4..7}); o banco confere em ligas_config_valida.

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
  }
}

/** Duracao de uma liga carregada (liga antiga no modo local, sem o campo: o padrao). */
export const duracaoDaLiga = (liga: Pick<Liga, 'duracao'> | null | undefined): DuracaoPartida => lerDuracao({ duracao: liga?.duracao })

/** Config gravado na liga nova (o banco confere os limites em ligas_config_valida). */
export const duracaoNoConfig = (d: DuracaoPartida): DuracaoPartida => lerDuracao({ duracao: d })

export const RITMO_DA_LIGA = {
  /** Minutos de jogo que a conta espera (90 + acrescimos medios). */
  minutosDoJogo: 94,
  /**
   * Segundos de tela por minuto de jogo no ritmo 1x antes de medir o proprio jogo. No ritmo antigo (1 lance
   * por minuto) o medido era 11 a 13 s; na Forma A (1 lance a cada 2 minutos) e ~7,7 s (coreografia.test.ts).
   */
  segundos1xPorMinuto: 8,
  /** A partir de quantos minutos jogados a media do proprio jogo substitui o valor medido. */
  minutosParaMedir: 5,
  /** Nunca mais lento que isto nem mais rapido (atrasado demais, o jogo acaba um pouco depois do alvo). */
  ritmoMinimo: 0.5,
  ritmoMaximo: 24,
  /** O replay do gol passa neste ritmo (o tempo dele entra na conta e o resto do jogo compensa). */
  ritmoDoReplay: 2,
} as const

export interface RelogioDaLiga {
  /** Duracao escolhida, em segundos de relogio. */
  alvo: number
  /** Segundos de relogio ja gastos com a bola rolando na tela (vestiario, penaltis e pausas nao contam). */
  decorrido: number
  /** Segundos de animacao no ritmo 1x ja passados no jogo de verdade (sem o replay). */
  animacao1x: number
}

/**
 * Ritmo da transmissao para o jogo terminar na duracao escolhida: o tempo que falta e dividido pelos minutos
 * que faltam, usando quanto um minuto deste jogo costuma durar no ritmo 1x. Recalculado a cada minuto, se
 * corrige sozinho quando algo atrasa (replay, uma janela aberta).
 */
export function ritmoDaLiga(relogio: RelogioDaLiga, minuto: number): number {
  const R = RITMO_DA_LIGA
  const jogados = Math.max(0, Math.min(minuto, R.minutosDoJogo))
  const porMinuto = jogados >= R.minutosParaMedir && relogio.animacao1x > 0 ? relogio.animacao1x / jogados : R.segundos1xPorMinuto
  const faltamMinutos = Math.max(1, R.minutosDoJogo - jogados)
  const faltamSegundos = relogio.alvo - relogio.decorrido
  const ritmo = faltamSegundos > 0 ? (porMinuto * faltamMinutos) / faltamSegundos : R.ritmoMaximo
  return Math.min(R.ritmoMaximo, Math.max(R.ritmoMinimo, ritmo))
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
