// Linha do tempo da rolagem do d100 da mesa (Fase A, redesenho pedido pelo dono em 2026-12-25:
// "melhore o design e a animacao da rolagem"). Conta pura: dado o tempo desde o arremesso, diz onde o
// dado esta, quanto gira, se esta amassado no quique, o tamanho da sombra e qual numero de passagem
// aparece. O numero final e sempre o da rolagem de verdade (nada muda no jogo).

/** Quando o dado encosta na mesa (ms): cai, quica 2 vezes e para. */
export const TOQUES_MS = [380, 660, 860] as const
/** Fim do movimento: dali em diante o dado mostra o resultado. */
export const PARADA_MS = 900
/** Tempo das faiscas (ou do balanco de "nao saiu") depois da parada. */
export const RESULTADO_MS = 520
/** Fim de tudo: o componente para de contar quadros. */
export const FIM_MS = PARADA_MS + RESULTADO_MS

/** Trocas do numero de passagem: rapidas no ar, cada vez mais lentas ate parar. */
const TROCAS_MS = [0, 45, 90, 140, 195, 255, 320, 395, 480, 575, 680, 790]

export interface QuadroDoDado {
  /** Altura acima da mesa, em fracao do tamanho do dado (0 = na mesa). */
  altura: number
  /** Deslocamento para o lado (fracao do tamanho; o dado vem da esquerda). */
  lado: number
  /** Giro em graus, em degraus de 15 (pixel art nao gira liso). */
  giro: number
  /** Amassado do quique (1 = normal). */
  escalaX: number
  escalaY: number
  /** Face desenhada: o triangulo do meio virado para cima (0) ou para baixo (1), para parecer que tomba. */
  face: 0 | 1
  /** Indice do numero de passagem (-1 = o resultado). */
  passagem: number
  /** Largura da sombra na mesa (fracao do tamanho). */
  sombra: number
  fase: 'ar' | 'resultado' | 'fim'
  /** 0 a 1 dentro da fase de resultado (faiscas e balanco). */
  progressoResultado: number
}

const arredondar = (v: number, passo: number) => Math.round(v / passo) * passo

/** Altura no instante t: parabolas entre os toques (queda, quique alto, quique baixo). */
function alturaEm(t: number): number {
  const [t1, t2, t3] = TOQUES_MS
  if (t <= t1) {
    const f = t / t1
    return 0.6 * (1 - f * f)
  }
  if (t <= t2) {
    const f = (t - t1) / (t2 - t1)
    return 0.34 * 4 * f * (1 - f)
  }
  if (t <= t3) {
    const f = (t - t2) / (t3 - t2)
    return 0.12 * 4 * f * (1 - f)
  }
  return 0
}

export function quadroDoDado(ms: number): QuadroDoDado {
  const t = Math.max(0, ms)
  if (t >= PARADA_MS) {
    const p = Math.min(1, (t - PARADA_MS) / RESULTADO_MS)
    return { altura: 0, lado: 0, giro: 0, escalaX: 1, escalaY: 1, face: 0, passagem: -1, sombra: 0.86, fase: t >= FIM_MS ? 'fim' : 'resultado', progressoResultado: p }
  }
  const altura = alturaEm(t)
  // Gira rapido no ar e freia ate parar reto (sempre no sentido do arremesso)
  const resto = 1 - t / TOQUES_MS[2]
  const giro = t >= TOQUES_MS[2] ? 0 : arredondar(-540 * Math.max(0, resto) ** 2, 15)
  const lado = -0.5 * Math.max(0, 1 - t / TOQUES_MS[1])
  // Amassa por 2 quadros em cada toque (mais forte no primeiro)
  const toque = TOQUES_MS.findIndex((tt) => t >= tt && t < tt + 60)
  const forca = toque === -1 ? 0 : [0.2, 0.12, 0.06][toque]
  const ultimaTroca = TROCAS_MS.reduce((n, tt, i) => (t >= tt ? i : n), 0)
  return {
    altura: arredondar(altura, 0.02),
    lado: arredondar(lado, 0.02),
    giro,
    escalaX: 1 + forca * 0.6,
    escalaY: 1 - forca,
    face: Math.floor(t / 90) % 2 === 0 || t >= TOQUES_MS[2] ? 0 : 1,
    passagem: ultimaTroca,
    sombra: arredondar(0.86 * (1 - altura * 0.6), 0.02),
    fase: 'ar',
    progressoResultado: 0,
  }
}

/** Numero de passagem enquanto rola: so desenho, fixo pelo resultado (nunca repete o vizinho). */
export function numeroDePassagem(valor: number, passagem: number): number {
  if (passagem < 0) return valor
  return ((valor * 37 + (passagem + 1) * 53) % 100) + 1
}
