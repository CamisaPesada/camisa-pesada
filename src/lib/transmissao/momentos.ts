// TRANSMISSAO POR MOMENTOS (pedido do dono em 2026-12-28: "diminuir a velocidade da simulacao sem aumentar
// o tempo do jogo"; aprovado com "precisa ser bonito e agradavel pro usuario").
//
// O motor e o resultado nao mudam: so a TELA escolhe como mostrar cada passo do motor (2 minutos de jogo).
// - Passo QUENTE (gol, chute no gol, trave, penalti, expulsao, show do caramelo/apagao/festa): camera de TV com os bonecos, no ritmo de
//   gente (1x; ate 1,6x na liga de 3 min; na de 2 min mais, porque senao o jogo nao cabe).
// - O RESTO (troca de passes, laterais, cruzamentos sem chute no gol): adiantado na Visao Tatica com as
//   bolinhas, que se leem bem mesmo rapido.
// A conta divide o tempo que falta entre os dois e se corrige a cada passo, para o jogo terminar na duracao
// da liga. Medido em 40 jogos na Forma A (coreografia.ts): 7 a 8 passos quentes por jogo (de 4 a 13), ~20 s
// cada no ritmo 1x (~1,6 s por minuto de jogo); o resto ~6,4 s por minuto de jogo.

import type { Acao } from '../motor/tipos'

export type Momento = 'quente' | 'resto'

/**
 * Show de evento especial no passo (cachorro caramelo, apagao, festa): pedido do dono em 2026-12-28, "ele e
 * um dos destaques... que a gente veja a animacao, que seja um momento ali no jogo". Passa no 1x sempre,
 * tambem no amistoso nas velocidades 2x e 4x (o Turbo continua Turbo).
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
  /** Ritmo dos lances quentes: o de gente; so passa de 1x quando o tempo nao fecha. */
  quenteIdeal: 1,
  /** Ate aqui o quente acelera para as bolinhas ficarem legiveis; passa disso so se a liga nao cabe (2 min). */
  quenteMaximo: 1.6,
  /** Ritmo do resto (nas bolinhas): nunca mais lento que isto nem mais rapido. */
  restoMinimo: 1.5,
  /** Acima disto as bolinhas ficam dificeis de seguir: antes de passar daqui, o quente acelera um pouco. */
  restoConfortavel: 12,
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
 * Ritmos para o tempo que falta: o quente no ritmo de gente e o resto pagando a conta. Se o resto precisaria
 * passar do confortavel, o quente acelera um pouco (ate 1,6x); se mesmo assim nao fecha, o resto vai ate 24x.
 * Sobrando tempo, o resto desacelera (ate 1,5x) e o quente fica em 1x.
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
  let quente: number = M.quenteIdeal
  const sobraParaResto = tempo - q / quente
  let resto = sobraParaResto > 0 ? s / sobraParaResto : Infinity
  if (resto > M.restoConfortavel) {
    // O quente acelera so o necessario para o resto ficar no confortavel
    const paraQuente = tempo - s / M.restoConfortavel
    quente = paraQuente > 0 ? entre(q / paraQuente, M.quenteIdeal, M.quenteMaximo) : M.quenteMaximo
    const sobra = tempo - q / quente
    resto = sobra > 0 ? s / sobra : Infinity
    if (resto > M.restoMaximo) {
      // Liga curta demais (2 min) ou muito atrasada: o resto no maximo e o quente acelera o que faltar
      resto = M.restoMaximo
      const paraQuenteNoLimite = tempo - s / M.restoMaximo
      quente = paraQuenteNoLimite > 0 ? entre(q / paraQuenteNoLimite, M.quenteMaximo, M.restoMaximo) : M.restoMaximo
    }
  }
  return { quente, resto: entre(resto, M.restoMinimo, M.restoMaximo) }
}

/** Aproxima o ritmo da tela do alvo aos poucos (troca de momento sem tranco). `dt` em segundos de relogio. */
export function suavizarRitmo(atual: number, alvo: number, dt: number): number {
  if (atual <= 0) return alvo
  const k = 1 - Math.exp(-dt / (MOMENTOS.suavidade / 3))
  return atual + (alvo - atual) * k
}
