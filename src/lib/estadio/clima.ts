// Clima de cada partida (decisao do dono em 2026-12-15, Secao 3 item 4 do CLAUDE.md):
// NUNCA fixo. E sorteado a cada jogo com chances por regiao, a partir da seed da partida (Regra R2.3).
// Jogo a noite so com iluminacao nivel 2 ou mais.
import { criarRng, hashSeed } from '../prng'
import type { Regiao } from './cenario'

export type Tempo = 'sol' | 'nublado' | 'chuva' | 'chuvaPesada' | 'neblina'
export type Horario = 'dia' | 'entardecer' | 'noite'

export interface Clima {
  tempo: Tempo
  horario: Horario
}

export const TEMPOS: readonly Tempo[] = ['sol', 'nublado', 'chuva', 'chuvaPesada', 'neblina']
export const HORARIOS: readonly Horario[] = ['dia', 'entardecer', 'noite']

export const NOME_TEMPO: Record<Tempo, string> = {
  sol: 'Sol',
  nublado: 'Nublado',
  chuva: 'Chuva',
  chuvaPesada: 'Chuva pesada',
  neblina: 'Neblina',
}

export const NOME_HORARIO: Record<Horario, string> = { dia: 'Dia', entardecer: 'Entardecer', noite: 'Noite' }

/** Chances em % (somam 100), na ordem de TEMPOS: sol / nublado / chuva / chuva pesada / neblina. */
export const CHANCES_CLIMA: Record<Regiao, Record<Tempo, number>> = {
  Norte: { sol: 25, nublado: 20, chuva: 30, chuvaPesada: 20, neblina: 5 },
  Nordeste: { sol: 55, nublado: 20, chuva: 15, chuvaPesada: 5, neblina: 5 },
  'Centro-Oeste': { sol: 45, nublado: 25, chuva: 18, chuvaPesada: 7, neblina: 5 },
  Sudeste: { sol: 35, nublado: 30, chuva: 20, chuvaPesada: 8, neblina: 7 },
  Sul: { sol: 25, nublado: 30, chuva: 20, chuvaPesada: 8, neblina: 17 },
}

/** Horario do jogo em %: com refletores (iluminacao 2+) ha jogos a noite; sem eles, so de dia ou no entardecer. */
export const CHANCES_HORARIO = {
  comRefletores: { dia: 45, entardecer: 25, noite: 30 },
  semRefletores: { dia: 70, entardecer: 30, noite: 0 },
} as const satisfies Record<string, Record<Horario, number>>

export const ILUMINACAO_MINIMA_NOITE = 2

export function noitePermitida(nivelIluminacao: number): boolean {
  return nivelIluminacao >= ILUMINACAO_MINIMA_NOITE
}

function sortearPorPeso<T extends string>(sorteio: number, pesos: Record<T, number>, ordem: readonly T[]): T {
  const total = ordem.reduce((s, k) => s + pesos[k], 0)
  let alvo = sorteio * total
  for (const k of ordem) {
    alvo -= pesos[k]
    if (alvo < 0) return k
  }
  return ordem[ordem.length - 1]
}

/**
 * Clima de uma partida: mesma seed + mesma regiao + mesma iluminacao = mesmo clima em todos os navegadores.
 * Ordem do sorteio (contrato, Regra R2.4): primeiro o tempo, depois o horario.
 */
export function sortearClima(seedPartida: number, regiao: Regiao, nivelIluminacao: number): Clima {
  const rng = criarRng(hashSeed(seedPartida, 'clima'))
  const tempo = sortearPorPeso(rng.proximo(), CHANCES_CLIMA[regiao], TEMPOS)
  const chancesHorario = noitePermitida(nivelIluminacao) ? CHANCES_HORARIO.comRefletores : CHANCES_HORARIO.semRefletores
  const horario = sortearPorPeso(rng.proximo(), chancesHorario, HORARIOS)
  return { tempo, horario }
}

/** Clima forte: o time da casa esta acostumado e o visitante cansa mais (Fator Casa). */
export function climaForte(c: Clima): boolean {
  return c.tempo === 'chuvaPesada' || c.tempo === 'neblina'
}

/**
 * Fator Casa (decisao do dono em 2026-12-15): +2% na forca do mandante em todos os jogos; os efeitos
 * do estadio (Caldeirao, iluminacao, Pressao da Arquibancada) somam, mas o total nunca passa de +5%.
 * Nao existe meta de vitorias do mandante: o resultado depende dos elencos e das escolhas.
 */
export const FATOR_CASA = {
  base: 0.02,
  teto: 0.05,
  /** Desgaste extra do visitante em clima forte (fracao da energia por jogo). */
  desgasteVisitanteClimaForte: 0.03,
} as const

/**
 * Arquibancada cheia empurra o time da casa: +0,5% de forca por nivel acima do 1 (nivel 5 = +2%), dentro do
 * teto do mando. Revisao de 2026-12-25: antes a arquibancada so dava bilheteria e na Serie C nao se pagava.
 */
export const PRESSAO_POR_NIVEL_ARQUIBANCADA = 0.005
export function efeitoDaArquibancada(nivel: number): number {
  return Math.max(0, nivel - 1) * PRESSAO_POR_NIVEL_ARQUIBANCADA
}

/** Bonus de forca do mandante (fracao: 0,02 = +2%), somando os efeitos do estadio, com teto. */
export function bonusMandante(efeitosEstadio: readonly number[] = []): number {
  const soma = FATOR_CASA.base + efeitosEstadio.reduce((s, e) => s + Math.max(0, e), 0)
  return Math.min(FATOR_CASA.teto, soma)
}

/** Desgaste extra do visitante neste clima (0 fora do clima forte). */
export function desgasteExtraVisitante(c: Clima): number {
  return climaForte(c) ? FATOR_CASA.desgasteVisitanteClimaForte : 0
}
