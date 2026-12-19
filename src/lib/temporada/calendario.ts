// Calendario da temporada: todos contra todos em cada divisao (metodo do circulo, "tabela de Berger").
// Serie A e B: turno unico (19 rodadas) ou turno e returno (38); Serie C: 1a fase em turno unico (23).
// Regra pura e deterministica (Regra R2): a ordem dos clubes sai da vaga e da seed da liga com conta
// inteira simples, a MESMA que o banco faz em `temporada_gerar_calendario` (supabase_schema.sql).
import { DIVISOES, formatoDivisao, rodadasPrimeiraFase } from '../divisoes'
import type { Divisao, FormatoLiga } from '../../tipos/dominio'

export interface ClubeNoCalendario {
  id: string
  divisao: Divisao
  vaga: number
}

export interface JogoAgendado {
  /** Rodada da temporada (1 = primeira). Todas as divisoes jogam a rodada N no mesmo dia. */
  rodada: number
  divisao: Divisao
  mandanteId: string
  visitanteId: string
}

/** Conta do embaralhamento (primo, espalhador e deslocamento): iguais aos do banco. */
export const PRIMO_CALENDARIO = 100003
export const ESPALHADOR_CALENDARIO = 48271
export const DESLOCAMENTO_CALENDARIO = 7919

/**
 * Posicao do clube no sorteio da tabela: (vaga x multiplicador + 7919) mod primo, com o multiplicador
 * espalhado pela seed (seeds vizinhas dao ordens bem diferentes). Com o multiplicador entre 1 e
 * primo-1, vagas diferentes nunca empatam.
 * So conta inteira pequena (cabe com folga no `bigint` do banco), sem Math.random (Regra R2).
 */
export function chaveDoSorteio(vaga: number, seedLiga: number): number {
  const multiplicador = 1 + (((Math.abs(Math.trunc(seedLiga)) % (PRIMO_CALENDARIO - 1)) * ESPALHADOR_CALENDARIO) % (PRIMO_CALENDARIO - 1))
  return (vaga * multiplicador + DESLOCAMENTO_CALENDARIO) % PRIMO_CALENDARIO
}

/**
 * Turno de ida pelo metodo do circulo: o 1o fica parado e os outros giram. Mando: o parado joga em
 * casa nas rodadas pares (0, 2, ...) e, nos outros pares, quem esta na posicao par de cima. Assim
 * ninguem passa de 2 jogos seguidos em casa ou fora e cada um tem metade dos jogos em casa.
 */
export function turnoDeIda(ids: readonly string[]): Array<Array<[string, string]>> {
  const n = ids.length
  if (n < 2 || n % 2 !== 0) throw new Error('O calendário precisa de um número par de clubes.')
  let roda = [...ids]
  const rodadas: Array<Array<[string, string]>> = []
  for (let r = 0; r < n - 1; r++) {
    const jogos: Array<[string, string]> = []
    for (let i = 0; i < n / 2; i++) {
      const a = roda[i]
      const b = roda[n - 1 - i]
      const aEmCasa = i === 0 ? r % 2 === 0 : i % 2 === 0
      jogos.push(aEmCasa ? [a, b] : [b, a])
    }
    rodadas.push(jogos)
    roda = [roda[0], roda[n - 1], ...roda.slice(1, n - 1)]
  }
  return rodadas
}

/**
 * Jogos de uma divisao na temporada (o returno repete o turno com o mando trocado). A liga de
 * verdade tem 20, 20 e 24 clubes; uma divisao incompleta (liga de teste) fica sem jogos, como no banco.
 */
export function calendarioDaDivisao(clubes: readonly ClubeNoCalendario[], divisao: Divisao, seedLiga: number, formato: FormatoLiga): JogoAgendado[] {
  const daDivisao = clubes
    .filter((c) => c.divisao === divisao)
    .sort((a, b) => chaveDoSorteio(a.vaga, seedLiga) - chaveDoSorteio(b.vaga, seedLiga) || a.vaga - b.vaga)
  if (daDivisao.length < 2 || daDivisao.length % 2 !== 0) return []
  const ida = turnoDeIda(daDivisao.map((c) => c.id))
  const returno = formatoDivisao(divisao) !== 'serie_c_real' && formato === 'turno_returno'
  const total = ida.length * (returno ? 2 : 1)
  const jogos: JogoAgendado[] = []
  for (let r = 0; r < total; r++) {
    const returno = r >= ida.length
    for (const [m, v] of ida[r % ida.length]) {
      jogos.push({ rodada: r + 1, divisao, mandanteId: returno ? v : m, visitanteId: returno ? m : v })
    }
  }
  return jogos
}

/** Todos os jogos da fase de pontos corridos das 3 divisoes. */
export function calendarioDaTemporada(clubes: readonly ClubeNoCalendario[], seedLiga: number, formato: FormatoLiga): JogoAgendado[] {
  return DIVISOES.flatMap((d) => calendarioDaDivisao(clubes, d, seedLiga, formato))
}

/** Ultima rodada de pontos corridos da temporada (a maior entre as divisoes). */
export function rodadasDaTemporada(formato: FormatoLiga): number {
  return Math.max(...DIVISOES.map((d) => rodadasPrimeiraFase(d, formato)))
}
