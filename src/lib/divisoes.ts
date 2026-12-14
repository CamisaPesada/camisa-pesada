// Estrutura da liga: Serie A, B e C (20 clubes cada). Os amigos sempre comecam na
// Serie C e sobem ate a A ("trajetoria do heroi"). As Series A e B sao so da IA no inicio.
// Fonte unica dessas regras: telas, manual e testes leem daqui (Secao 2 do CLAUDE.md).
import type { Divisao } from '../tipos/dominio'

export const DIVISOES: readonly Divisao[] = ['A', 'B', 'C']
export const CLUBES_POR_DIVISAO = 20
export const TOTAL_CLUBES = DIVISOES.length * CLUBES_POR_DIVISAO
/** Divisao onde os tecnicos humanos assumem as vagas. */
export const DIVISAO_DE_ENTRADA: Divisao = 'C'
export const VAGAS_HUMANAS = CLUBES_POR_DIVISAO
/** Quantos sobem e quantos caem entre divisoes vizinhas. */
export const SOBEM_E_CAEM = 4

export function divisaoAcima(d: Divisao): Divisao | null {
  const i = DIVISOES.indexOf(d)
  return i > 0 ? DIVISOES[i - 1] : null
}

export function divisaoAbaixo(d: Divisao): Divisao | null {
  const i = DIVISOES.indexOf(d)
  return i < DIVISOES.length - 1 ? DIVISOES[i + 1] : null
}

/** Texto da faixa verde (G4) na tabela. */
export function legendaG4(d: Divisao): string {
  return divisaoAcima(d) ? `Mata-Mata + acesso à Série ${divisaoAcima(d)}` : 'Mata-Mata do título'
}

/** Texto da faixa vermelha (Z4) na tabela. */
export function legendaZ4(d: Divisao): string {
  return divisaoAbaixo(d) ? `rebaixamento para a Série ${divisaoAbaixo(d)}` : 'fim da tabela'
}

/** Resumo de acesso e rebaixamento de toda a liga. */
export function regraAcessoRebaixamento(): string {
  return `Os ${SOBEM_E_CAEM} últimos da Série A caem para a B e os ${SOBEM_E_CAEM} primeiros da B sobem. Entre a B e a C vale a mesma regra.`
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
