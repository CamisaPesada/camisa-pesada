// Virada de temporada (Secao 2 do CLAUDE.md; numeros propostos por Claude em 2026-12-19 para o dono
// conferir). O banco repete as contas em `temporada_virar` (supabase_schema.sql).
//  * Todo jogador faz +1 ano. O OVR evolui pela idade da temporada que acabou: jovens crescem ate o
//    Potencial, entre 29 e 34 o jogador fica estavel (ou sobe 1), a partir dos 35 cai (Secao 9).
//  * Preco Base, salario e valor de mercado acompanham o OVR novo.
//  * Aposentadoria: no clube do tecnico ele marca quem pendura as chuteiras (34+); na IA, quem tem 37+
//    ou 34+ com OVR baixo.
//  * Serie D (decisao do dono em 2026-12-19): os 2 ultimos da 1a fase da Serie C ficam na Serie C;
//    o clube de tecnico paga o castigo (30% do caixa positivo e a moral cai para 30).
import type { Divisao, Posicao } from '../../tipos/dominio'
import { arredondarDinheiro, precoBasePorOvr, salarioPorRodada } from '../economia'
import { gerarNome } from '../jogadores'
import { criarRng, hashSeed } from '../prng'
import { sortearTracos } from '../tracos'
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
  /**
   * Minutos dos jovens (ate esta idade) no clube de tecnico: quem jogou bastante na temporada cresce
   * +1 a mais; quem quase nao jogou cresce 1 a menos (nunca negativo, nunca acima do Potencial).
   * Nos clubes da IA vale so a idade.
   */
  jovemAte: 24,
  jogosParaCrescerMais: 10,
  jogosDePoucoUso: 3,
} as const

/** Ajuste da evolucao pelos jogos da temporada (null = clube da IA, sem ajuste). */
export function bonusDeMinutos(idade: number, jogos: number | null): number {
  if (jogos === null || idade > REGRAS_VIRADA.jovemAte) return 0
  return jogos >= REGRAS_VIRADA.jogosParaCrescerMais ? 1 : jogos < REGRAS_VIRADA.jogosDePoucoUso ? -1 : 0
}

/**
 * Variacao do OVR na virada. `sorteio` em [0, 1) (seed da liga + jogador + temporada, Regra R2).
 * Crescimento nunca passa do Potencial; o OVR fica entre os limites do banco.
 */
export function evolucaoDoOvr(idade: number, overall: number, potencial: number, sorteio: number, jogos: number | null = null): number {
  const s = Math.min(Math.max(sorteio, 0), 0.999999)
  let delta: number
  if (idade >= REGRAS_VIRADA.inicioDoDeclinio) {
    delta = -(idade - (REGRAS_VIRADA.inicioDoDeclinio - 1)) - Math.floor(s * 2)
  } else {
    const faixa = REGRAS_VIRADA.evolucao.find(([ate]) => idade <= ate) ?? REGRAS_VIRADA.evolucao[REGRAS_VIRADA.evolucao.length - 1]
    const [, min, max] = faixa
    delta = min + Math.floor(s * (max - min + 1)) + bonusDeMinutos(idade, jogos)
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
export function jogadorDepoisDaVirada(j: JogadorNaVirada, sorteio: number, jogos: number | null = null) {
  const overall = j.overall + evolucaoDoOvr(j.idade, j.overall, j.potencial, sorteio, jogos)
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

/**
 * Base da IA (pedido do dono em 2026-12-20: "a IA nao sobe jogadores da base"): na virada, cada clube da
 * IA sobe `porTemporada` garotos de 17-18 anos, na posicao mais longe do elenco ideal (3 GOL, 5 ZAG e 4 nas outras), com OVR pela divisao
 * (o clube da Serie A tem base melhor) e Potencial para crescer. Clube com `maxElenco` ou mais nao sobe.
 * O banco faz a mesma regra em `virar_temporada` (sorteio pelo hashtext da seed).
 */
export const BASE_DA_IA = {
  porTemporada: 2,
  maxElenco: 28,
  ovr: { C: [48, 56], B: [52, 60], A: [56, 64] } as Readonly<Record<Divisao, readonly [number, number]>>,
  crescimento: [12, 22] as const,
  idade: [17, 18] as const,
  potencialMax: 92,
}
const ORDEM_POSICOES: readonly Posicao[] = ['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'ATA']
/** Elenco ideal de 24 por posicao: o garoto sobe onde o clube esta mais longe dele. */
const ELENCO_IDEAL: Readonly<Record<Posicao, number>> = { GOL: 3, ZAG: 5, LAT: 4, VOL: 4, MEI: 4, ATA: 4 }

export interface JovemDaBase {
  nome: string
  posicao: Posicao
  idade: number
  overall: number
  potencial: number
  tracos: ReturnType<typeof sortearTracos>
}

/** Garotos que o clube da IA sobe nesta virada (posicoes = as do elenco atual). */
export function jovensDaBaseIA(seed: number, temporada: number, clubeId: string, divisao: Divisao, posicoes: readonly Posicao[]): JovemDaBase[] {
  const B = BASE_DA_IA
  const elenco = [...posicoes]
  const jovens: JovemDaBase[] = []
  for (let i = 0; i < B.porTemporada && elenco.length < B.maxElenco; i++) {
    const rng = criarRng(hashSeed(seed, 'base_ia', temporada, clubeId, i))
    const conta = (p: Posicao) => elenco.filter((x) => x === p).length / ELENCO_IDEAL[p]
    const posicao = ORDEM_POSICOES.reduce((m, p) => (conta(p) < conta(m) ? p : m), ORDEM_POSICOES[0])
    const [min, max] = B.ovr[divisao]
    const overall = rng.inteiro(min, max)
    const idade = rng.inteiro(B.idade[0], B.idade[1])
    jovens.push({ nome: gerarNome(rng), posicao, idade, overall, potencial: Math.min(B.potencialMax, overall + rng.inteiro(B.crescimento[0], B.crescimento[1])), tracos: sortearTracos(rng, idade) })
    elenco.push(posicao)
  }
  return jovens
}

