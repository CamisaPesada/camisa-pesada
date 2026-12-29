// Estrutura da liga: Serie A (20 clubes), Serie B (20) e Serie C (24, formato real de 2027).
// Os amigos sempre comecam na Serie C e sobem ate a A ("trajetoria do heroi").
// Fonte unica dessas regras: telas, manual e testes leem daqui (Secao 2 do CLAUDE.md).
import type { Divisao } from '../tipos/dominio'

export const DIVISOES: readonly Divisao[] = ['A', 'B', 'C']

/** Clubes em cada divisao. A Serie C segue o formato real de 2027 (decisao do dono em 2026-12-14). */
export const CLUBES_POR_DIVISAO: Readonly<Record<Divisao, number>> = { A: 20, B: 20, C: 24 }
export const TOTAL_CLUBES = DIVISOES.reduce((soma, d) => soma + CLUBES_POR_DIVISAO[d], 0)
/** Divisao onde os tecnicos humanos assumem as vagas. */
export const DIVISAO_DE_ENTRADA: Divisao = 'C'
export const VAGAS_HUMANAS = CLUBES_POR_DIVISAO[DIVISAO_DE_ENTRADA]
/** Quantos sobem e quantos caem entre a A e a B, e entre a B e a C. */
export const SOBEM_E_CAEM = 4

/** Serie C real: 1a fase em turno unico, 8 melhores para a 2a fase, 2 ultimos caem para a Serie D. */
export const SERIE_C = {
  classificadosSegundaFase: 8,
  /** Grupos da 2a fase pela posicao na 1a fase (formato da CBF): 1o, 4o, 5o e 8o x 2o, 3o, 6o e 7o. */
  gruposSegundaFase: [
    [1, 4, 5, 8],
    [2, 3, 6, 7],
  ] as const,
  /** Os 2 primeiros de cada grupo sobem; os lideres decidem o titulo na final (ida e volta). */
  sobemPorGrupo: 2,
  rebaixadosSerieD: 2,
} as const

/** Formato de disputa: A e B em pontos corridos + Mata-Mata do G4; C no formato real. */
export type FormatoDivisao = 'pontos_corridos_g4' | 'serie_c_real'

export function formatoDivisao(d: Divisao): FormatoDivisao {
  return d === 'C' ? 'serie_c_real' : 'pontos_corridos_g4'
}

export function divisaoAcima(d: Divisao): Divisao | null {
  const i = DIVISOES.indexOf(d)
  return i > 0 ? DIVISOES[i - 1] : null
}

export function divisaoAbaixo(d: Divisao): Divisao | null {
  const i = DIVISOES.indexOf(d)
  return i < DIVISOES.length - 1 ? DIVISOES[i + 1] : null
}

/** Rodadas da fase de pontos corridos. A Serie C e sempre turno unico (23 rodadas). */
export function rodadasPrimeiraFase(d: Divisao, formatoLiga: 'turno_unico' | 'turno_returno'): number {
  const jogosPorTurno = CLUBES_POR_DIVISAO[d] - 1
  if (formatoDivisao(d) === 'serie_c_real') return jogosPorTurno
  return formatoLiga === 'turno_unico' ? jogosPorTurno : jogosPorTurno * 2
}

/** Quantas posicoes do topo da tabela ficam na faixa verde. */
export function faixaVerde(d: Divisao): number {
  return formatoDivisao(d) === 'serie_c_real' ? SERIE_C.classificadosSegundaFase : 4
}

/** Quantas posicoes do fim da tabela ficam na faixa vermelha. */
export function faixaVermelha(d: Divisao): number {
  return formatoDivisao(d) === 'serie_c_real' ? SERIE_C.rebaixadosSerieD : SOBEM_E_CAEM
}

/** Texto da faixa verde na tabela. */
export function legendaFaixaVerde(d: Divisao, mataMata = true): string {
  if (formatoDivisao(d) === 'serie_c_real') return `2ª fase em grupos, valendo o acesso à Série ${divisaoAcima(d)}`
  // Pontos corridos puros (item 43): o 1o e campeao e os 4 primeiros fazem o podio
  if (!mataMata) return divisaoAcima(d) ? `acesso à Série ${divisaoAcima(d)} (o 1º é campeão)` : 'pódio (o 1º é campeão)'
  return divisaoAcima(d) ? `Mata-Mata + acesso à Série ${divisaoAcima(d)}` : 'Mata-Mata do título'
}

/** Texto da faixa vermelha na tabela. */
export function legendaFaixaVermelha(d: Divisao): string {
  if (formatoDivisao(d) === 'serie_c_real') return 'rebaixamento para a Série D'
  return `rebaixamento para a Série ${divisaoAbaixo(d)}`
}

/** Resumo de acesso e rebaixamento de toda a liga. */
export function regraAcessoRebaixamento(): string {
  return (
    `Os ${SOBEM_E_CAEM} últimos da Série A caem para a B e os ${SOBEM_E_CAEM} primeiros da B sobem. ` +
    `Os ${SOBEM_E_CAEM} últimos da B caem para a C. Na Série C, os ${SERIE_C.classificadosSegundaFase} melhores da 1ª fase ` +
    `formam 2 grupos de 4 e os ${SERIE_C.sobemPorGrupo} primeiros de cada grupo sobem para a B; ` +
    `os ${SERIE_C.rebaixadosSerieD} últimos da 1ª fase caem para a Série D.`
  )
}

/** Dica curta da barra superior para quem disputa a divisao. */
export function dicaDaDivisao(d: Divisao): string {
  if (formatoDivisao(d) === 'serie_c_real') {
    return `Você disputa a Série C. Termine entre os ${SERIE_C.classificadosSegundaFase} primeiros e fique entre os ${SERIE_C.sobemPorGrupo} melhores do seu grupo na 2ª fase para subir à Série B.`
  }
  const acima = divisaoAcima(d)
  return acima
    ? `Você disputa a Série ${d}. Os ${SOBEM_E_CAEM} primeiros sobem para a Série ${acima}.`
    : 'Você disputa a Série A. Elite do futebol: maior cota de TV.'
}

/** Classes de cor do titulo e do selo de cada divisao. */
export const COR_TITULO_DIVISAO: Record<Divisao, string> = {
  A: 'text-ouro',
  B: 'text-celeste',
  C: 'text-gramado',
}
export const COR_SELO_DIVISAO: Record<Divisao, string> = {
  A: '!bg-ouro !text-sombra',
  B: '!bg-celeste !text-sombra',
  C: '!bg-gramado !text-sombra',
}
