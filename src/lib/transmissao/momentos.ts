// TRANSMISSAO POR MOMENTOS (pedido do dono em 2026-12-28: "diminuir a velocidade da simulacao sem aumentar
// o tempo do jogo"; aprovado com "precisa ser bonito e agradavel pro usuario").
//
// O motor e o resultado nao mudam: so a TELA escolhe como mostrar cada passo do motor (2 minutos de jogo).
// - Passo QUENTE (gol, chute no gol, trave, penalti, expulsao, show do caramelo/apagao/festa): camera de TV com os bonecos, mais
//   devagar que o resto (nunca abaixo de 1x).
// - O RESTO (troca de passes, laterais, cruzamentos sem chute no gol): adiantado na Visao Tatica com as
//   bolinhas, no maximo ao dobro do ritmo do quente (a troca nao fica brusca).
// A conta divide o tempo que falta entre os dois e se corrige a cada passo, para o jogo terminar na duracao
// da liga. Medido em 40 jogos na Forma A (coreografia.ts): 7 a 8 passos quentes por jogo (de 4 a 13), ~20 s
// cada no ritmo 1x (~1,6 s por minuto de jogo); o resto ~6,4 s por minuto de jogo.

import type { Acao } from '../motor/tipos'

export type Momento = 'quente' | 'resto'

/**
 * Show de evento especial no passo (cachorro caramelo, apagao, festa): pedido do dono em 2026-12-28, "ele e
 * um dos destaques... que a gente veja a animacao, que seja um momento ali no jogo". Passa no 1x sempre:
 * na liga (o tempo do show conta no relogio e o resto do jogo compensa; correcao de 2026-12-28) e no amistoso
 * nas velocidades 2x e 4x (o Turbo continua Turbo).
 */
export const temShowEspecial = (roteiro: readonly Acao[]): boolean => roteiro.some((a) => a.a === 'pausa')

/** O passo merece a camera de TV no ritmo de gente? */
export function momentoDoRoteiro(roteiro: readonly Acao[]): Momento {
  if (temShowEspecial(roteiro)) return 'quente'
  for (const a of roteiro) {
    if (a.a === 'gol') return 'quente'
    if (a.a === 'chute' && a.resultado !== 'bloqueio' && a.resultado !== 'fora') return 'quente'
    if (a.a === 'apito' && a.motivo === 'penalti') return 'quente'
    if (a.a === 'cartao' && a.cor === 'vermelho') return 'quente'
  }
  return 'resto'
}

export const MOMENTOS = {
  /** Minutos de jogo que a conta espera (90 + acrescimos medios), o mesmo da duracao da liga. */
  minutosDoJogo: 94,
  /** Segundos de animacao no ritmo 1x por minuto de jogo, antes de medir o proprio jogo (medido na Forma A). */
  quentePorMinuto: 1.6,
  restoPorMinuto: 6.4,
  /** A partir de quantos minutos jogados a media do proprio jogo substitui o valor medido. */
  minutosParaMedir: 10,
  /** O lance quente nunca passa mais devagar que o ritmo de gente. */
  quenteMinimo: 1,
  /**
   * O resto vai no maximo a este multiplo do ritmo do lance quente (ajuste do dono em 2026-12-28, depois de
   * testar a previa numa liga de 3 min: "o 1x e muito lento e o resto fica muito rapido"; antes era 1,2x x 12x).
   * Numa liga de 3 min fica ~2,5x x ~5x; de 4 min ~1,9x x ~3,8x; de 5 min ~1,5x x ~3x.
   */
  proporcao: 2,
  /** O resto nunca anda mais devagar que isto (liga longa com tempo sobrando). */
  restoMinimo: 1,
  restoMaximo: 24,
  /** O replay do gol passa neste ritmo (o tempo dele entra na conta e o resto do jogo compensa). */
  ritmoDoReplay: 1.25,
  /** Quanto tempo (s de relogio) o ritmo leva para trocar de um momento para o outro, sem tranco. */
  suavidade: 0.45,
} as const

export interface RelogioDosMomentos {
  /** Duracao escolhida, em segundos de relogio. */
  alvo: number
  /** Segundos de relogio ja gastos com a bola rolando na tela (vestiario, penaltis e pausas nao contam). */
  decorrido: number
  /** Segundos de animacao no ritmo 1x ja passados em passos quentes e no resto (sem o replay). */
  quente1x: number
  resto1x: number
}

export interface RitmosDosMomentos {
  quente: number
  resto: number
}

const entre = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

/**
 * Ritmos para o tempo que falta: o resto anda `proporcao` vezes o ritmo do lance quente e os dois juntos
 * fecham a duracao da liga. Sobrando tempo (liga longa), o quente fica no 1x e o resto desacelera (ate 1x).
 */
export function ritmosDosMomentos(r: RelogioDosMomentos, minuto: number): RitmosDosMomentos {
  const M = MOMENTOS
  const jogados = entre(minuto, 0, M.minutosDoJogo)
  const medido = jogados >= M.minutosParaMedir && r.quente1x + r.resto1x > 0
  const qMin = medido ? r.quente1x / jogados : M.quentePorMinuto
  const rMin = medido ? r.resto1x / jogados : M.restoPorMinuto
  const faltam = Math.max(1, M.minutosDoJogo - jogados)
  const q = qMin * faltam
  const s = rMin * faltam
  const tempo = r.alvo - r.decorrido
  if (tempo <= 0) return { quente: M.restoMaximo, resto: M.restoMaximo }
  const tetoQuente = M.restoMaximo / M.proporcao
  // q / x + s / (proporcao * x) = tempo
  const quente = (q + s / M.proporcao) / tempo
  if (quente >= M.quenteMinimo) {
    const qx = Math.min(quente, tetoQuente)
    return { quente: qx, resto: Math.min(qx * M.proporcao, M.restoMaximo) }
  }
  // Tempo sobrando: quente no 1x e o resto so o necessario (entre 1x e a proporcao)
  const sobra = tempo - q / M.quenteMinimo
  const resto = sobra > 0 ? s / sobra : M.proporcao
  return { quente: M.quenteMinimo, resto: entre(resto, M.restoMinimo, M.quenteMinimo * M.proporcao) }
}

/** Aproxima o ritmo da tela do alvo aos poucos (troca de momento sem tranco). `dt` em segundos de relogio. */
export function suavizarRitmo(atual: number, alvo: number, dt: number): number {
  if (atual <= 0) return alvo
  const k = 1 - Math.exp(-dt / (MOMENTOS.suavidade / 3))
  return atual + (alvo - atual) * k
}
