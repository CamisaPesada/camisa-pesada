// Virada de temporada (Secao 2 do CLAUDE.md; numeros propostos por Claude em 2026-12-19 para o dono
// conferir). O banco repete as contas em `temporada_virar` (supabase_schema.sql).
//  * Todo jogador faz +1 ano. O OVR evolui pela idade da temporada que acabou: jovens crescem ate o
//    Potencial, entre 29 e 34 o jogador fica estavel (ou sobe 1), a partir dos 35 cai (Secao 9).
//  * Preco Base, salario e valor de mercado acompanham o OVR novo.
//  * Aposentadoria: no clube do tecnico ele marca quem pendura as chuteiras (34+); na IA, quem tem 37+
//    ou 34+ com OVR baixo.
//  * Serie D (decisao do dono em 2026-12-19): os 2 ultimos da 1a fase da Serie C ficam na Serie C;
//    o clube de tecnico paga o castigo (30% do caixa positivo e a moral cai para 30).
import { arredondarDinheiro, precoBasePorOvr, salarioPorRodada } from '../economia'
import { LIMITES_JOGADOR_NO_BANCO } from '../ligaReal'

/** Idade a partir da qual o tecnico pode aposentar um jogador do proprio elenco. */
export const IDADE_APOSENTADORIA = 34

export const REGRAS_VIRADA = {
  /** Faixas de evolucao do OVR pela idade na temporada que acabou: [ate a idade, minimo, maximo]. */
  evolucao: [
    [21, 2, 4],
    [24, 1, 3],
    [28, 0, 1],
    [34, 0, 1],
  ] as ReadonlyArray<readonly [number, number, number]>,
  /** A partir dos 35, cai (idade - 34) e mais 0 ou 1. */
  inicioDoDeclinio: 35,
  /** IA aposenta: 37 anos ou mais, ou 34+ com OVR abaixo deste. */
  iaAposentaIdade: 37,
  iaAposentaOvrBaixo: 60,
  /** Castigo da Serie D para o clube de tecnico. */
  castigoCaixa: 0.3,
  castigoMoral: 30,
} as const

/**
 * Variacao do OVR na virada. `sorteio` em [0, 1) (seed da liga + jogador + temporada, Regra R2).
 * Crescimento nunca passa do Potencial; o OVR fica entre os limites do banco.
 */
export function evolucaoDoOvr(idade: number, overall: number, potencial: number, sorteio: number): number {
  const s = Math.min(Math.max(sorteio, 0), 0.999999)
  let delta: number
  if (idade >= REGRAS_VIRADA.inicioDoDeclinio) {
    delta = -(idade - (REGRAS_VIRADA.inicioDoDeclinio - 1)) - Math.floor(s * 2)
  } else {
    const faixa = REGRAS_VIRADA.evolucao.find(([ate]) => idade <= ate) ?? REGRAS_VIRADA.evolucao[REGRAS_VIRADA.evolucao.length - 1]
    const [, min, max] = faixa
    delta = min + Math.floor(s * (max - min + 1))
    delta = Math.max(0, Math.min(delta, potencial - overall))
  }
  const { overallMin, overallMax } = LIMITES_JOGADOR_NO_BANCO
  return Math.max(overallMin, Math.min(overallMax, overall + delta)) - overall
}

/** A IA pendura as chuteiras de quem? (idade e OVR da temporada que acabou) */
export function iaAposenta(idade: number, overall: number): boolean {
  return idade >= REGRAS_VIRADA.iaAposentaIdade || (idade >= IDADE_APOSENTADORIA && overall < REGRAS_VIRADA.iaAposentaOvrBaixo)
}

/** O tecnico pode marcar este jogador para se aposentar? */
export function podeAposentar(idade: number): boolean {
  return idade >= IDADE_APOSENTADORIA
}

export interface JogadorNaVirada {
  idade: number
  overall: number
  potencial: number
}

/** Jogador depois da virada: +1 ano, OVR novo e valores novos. */
export function jogadorDepoisDaVirada(j: JogadorNaVirada, sorteio: number) {
  const overall = j.overall + evolucaoDoOvr(j.idade, j.overall, j.potencial, sorteio)
  const precoBase = precoBasePorOvr(overall)
  return {
    idade: Math.min(LIMITES_JOGADOR_NO_BANCO.idadeMax, j.idade + 1),
    overall,
    potencial: Math.max(j.potencial, overall),
    precoBase,
    salario: salarioPorRodada(precoBase),
    valorMercado: precoBase,
  }
}

/** Castigo da Serie D: quanto sai do caixa (so do caixa positivo). */
export function castigoSerieD(caixa: number): number {
  return caixa > 0 ? arredondarDinheiro(caixa * REGRAS_VIRADA.castigoCaixa) : 0
}
