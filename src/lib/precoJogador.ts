// Preco dos jogadores, versao 2 (Fase 2 do plano do mundo, aprovada pelo dono em 2026-12-27 depois de
// "Neymar com mesmo preco de Garro e um absurdo"; a primeira versao, de 2026-12-26, ainda saia quase so
// pelo OVR). Preco Base = curva do OVR x fatores, todos em porcentagem inteira:
//   reputacao (1 a 5 estrelas: a fama, que a lista de craques da base real define e que anda com o
//   desempenho na virada), idade, vitrine (divisao do clube em que ele esta) e momento (sorteio da
//   temporada pela seed da liga, igual para todos os amigos), com a calibragem geral.
// Potencial, tracos e atributos ocultos NAO entram: o mercado so "acha", e o Olheiro ve o real.
// O salario sai do OVR, da idade e da reputacao (craque famoso custa caro para manter).
// O banco repete as contas em preco_do_jogador, salario_do_jogador, reputacao_pelo_ovr e
// reputacao_na_virada (teste de igualdade em testes/banco/teste_fim_temporada.sql).

import { arredondarDinheiro, PERCENTUAL_SALARIO, precoBasePorOvr } from './economia'
import { hashSeed } from './prng'
import type { Divisao } from '../tipos/dominio'

export const REGRAS_PRECO = {
  /** Reputacao (indice = estrelas, 1 a 5) -> % do preco. */
  reputacao: [0, 100, 115, 140, 180, 220] as readonly number[],
  /** Idade -> % do preco (ate a idade, inclusive). */
  idade: [
    [21, 115],
    [23, 107],
    [28, 100],
    [30, 96],
    [32, 90],
    [34, 84],
    [99, 78],
  ] as ReadonlyArray<readonly [number, number]>,
  /** Divisao do clube -> %; sem clube (livre) vale `livre`. */
  vitrine: { A: 110, B: 100, C: 95, livre: 90 } as const,
  /** Momento da temporada: de -10% a +12%. */
  momento: { min: 90, max: 112 },
  /** Os fatores juntos nunca saem desta faixa. */
  total: { min: 70, max: 260 },
  /**
   * Ajuste geral (medido na base do mega patch com a Forca v2 em 2026-12-27): com 115% o elenco medio de
   * 18 da Serie C custa ~$ 42M (era ~$ 39M), os 18 mais baratos com OVR 65+ ~$ 62M (o orcamento de $ 63M
   * continua justo), Neymar ~$ 63M, Garro ~$ 43M e De Arrascaeta ~$ 67M.
   */
  calibragem: 115,
  /** Reputacao de quem nao esta na lista de craques (e alvo da virada), pelo OVR: [OVR minimo, estrelas]. */
  reputacaoPeloOvr: [
    [88, 5],
    [85, 4],
    [80, 3],
    [72, 2],
  ] as ReadonlyArray<readonly [number, number]>,
  /** Virada: sobe 1 estrela com esse numero de jogos na temporada (e o OVR pedindo). */
  jogosParaSubir: 10,
  /** Virada: acima do que o OVR pede, cai 1 estrela a partir dessa idade ou com menos jogos que jogosParaSubir. */
  idadeParaCair: 31,
  /** Salario: % pela idade sobre 1,5% da curva do OVR. */
  salarioIdade: [
    [23, 70],
    [28, 100],
    [30, 110],
    // 31+ 115% (auditoria E2, 2026-12-28: antes 31-32 120% e 33+ 135%, e o time de veteranos quebrava o caixa)
    [99, 115],
  ] as ReadonlyArray<readonly [number, number]>,
  /** Salario: % pela reputacao (indice = estrelas). */
  salarioReputacao: [0, 100, 105, 125, 160, 200] as readonly number[],
  salarioMinimo: 10_000,
} as const

const porFaixa = (tabela: ReadonlyArray<readonly [number, number]>, idade: number): number => {
  for (const [ate, pct] of tabela) if (idade <= ate) return pct
  return tabela[tabela.length - 1][1]
}

/** Estrelas validas (1 a 5). */
export const limitarReputacao = (r: number): number => Math.min(5, Math.max(1, Math.round(r)))

export const fatorIdade = (idade: number): number => porFaixa(REGRAS_PRECO.idade, idade)
export const fatorVitrine = (divisao: Divisao | null): number => (divisao ? REGRAS_PRECO.vitrine[divisao] : REGRAS_PRECO.vitrine.livre)
export const fatorReputacao = (r: number): number => REGRAS_PRECO.reputacao[limitarReputacao(r)]

/** Reputacao pelo OVR: de quem nao esta na lista de craques e o alvo da virada. */
export function reputacaoPeloOvr(overall: number): number {
  for (const [minimo, estrelas] of REGRAS_PRECO.reputacaoPeloOvr) if (overall >= minimo) return estrelas
  return 1
}

/** Reputacao do jogador real na criacao da liga: a da lista de craques, senao pelo OVR. */
export const reputacaoInicial = (craque: { reputacao: number } | undefined, overall: number): number =>
  craque ? limitarReputacao(craque.reputacao) : reputacaoPeloOvr(overall)

/**
 * Reputacao na virada (desempenho): anda no maximo 1 estrela por temporada na direcao do que o OVR novo
 * pede. Sobe so quem jogou (jogosParaSubir); a fama acima do OVR so cai com a idade ou sem jogar.
 */
export function reputacaoNaVirada(r: { reputacao: number; overall: number; idade: number; jogos: number }): number {
  const atual = limitarReputacao(r.reputacao)
  const alvo = reputacaoPeloOvr(r.overall)
  if (alvo > atual) return r.jogos >= REGRAS_PRECO.jogosParaSubir ? atual + 1 : atual
  if (alvo < atual && (r.idade >= REGRAS_PRECO.idadeParaCair || r.jogos < REGRAS_PRECO.jogosParaSubir)) return atual - 1
  return atual
}

/** Momento da temporada (90 a 112), igual para todos os amigos da liga (Regra R2). */
export function momentoDoJogador(seedLiga: number, temporada: number, chave: string): number {
  const { min, max } = REGRAS_PRECO.momento
  return min + (hashSeed(seedLiga, 'momento', temporada, chave) % (max - min + 1))
}

// ---------------------------------------------------------------------
// Preco e salario
// ---------------------------------------------------------------------

export interface EntradaPreco {
  overall: number
  idade: number
  /** Estrelas (1 a 5). */
  reputacao: number
  /** % da vitrine (fatorVitrine da divisao do clube). */
  vitrine: number
  momento: number
}

/** Os fatores juntos, em % inteira (com a calibragem e dentro de 70..260). Conta inteira, igual no banco. */
export function fatorTotal(e: Omit<EntradaPreco, 'overall'>): number {
  const produto = fatorReputacao(e.reputacao) * fatorIdade(e.idade) * e.vitrine * e.momento * REGRAS_PRECO.calibragem
  const pct = Math.round(produto / 1e8)
  return Math.min(REGRAS_PRECO.total.max, Math.max(REGRAS_PRECO.total.min, pct))
}

/** Preco Base do jogador (multiplo de $ 50 mil). */
export function precoDoJogador(e: EntradaPreco): number {
  return Math.max(50_000, arredondarDinheiro((precoBasePorOvr(e.overall) * fatorTotal(e)) / 100))
}

/**
 * Salario por rodada: 1,5% da curva do OVR, pela idade e pela reputacao (minimo $ 10 mil, multiplo de
 * $ 1 mil; conta inteira, igual no banco).
 */
export function salarioDoJogador(overall: number, idade: number, reputacao: number): number {
  const conta =
    precoBasePorOvr(overall) * Math.round(PERCENTUAL_SALARIO * 1000) * porFaixa(REGRAS_PRECO.salarioIdade, idade) * REGRAS_PRECO.salarioReputacao[limitarReputacao(reputacao)]
  return Math.max(REGRAS_PRECO.salarioMinimo, Math.round(conta / 10_000_000_000) * 1_000)
}

/** Fatores e valores de um jogador precificado (o que vai para o banco). */
export interface Precificado {
  precoBase: number
  salario: number
  valorMercado: number
  reputacao: number
  vitrine: number
  momento: number
}

/** Precifica um jogador: o mesmo Preco Base vira valor de mercado (multa e venda partem dele). */
export function precificar(j: EntradaPreco): Precificado {
  const reputacao = limitarReputacao(j.reputacao)
  const precoBase = precoDoJogador({ ...j, reputacao })
  return { precoBase, salario: salarioDoJogador(j.overall, j.idade, reputacao), valorMercado: precoBase, reputacao, vitrine: j.vitrine, momento: j.momento }
}

/** Garoto que sobe da base (Peneira e base da IA): 1 estrela, momento neutro, vitrine do clube. */
export function precificarGaroto(overall: number, idade: number, divisao: Divisao | null): Precificado {
  return precificar({ overall, idade, reputacao: 1, vitrine: fatorVitrine(divisao), momento: 100 })
}

// ---------------------------------------------------------------------
// Virada de temporada (o banco faz a mesma regra no fim de virar_temporada)
// ---------------------------------------------------------------------

/**
 * Preco da temporada nova: OVR, idade e reputacao novos, vitrine do clube em que o jogador esta (livre =
 * sem clube) e momento novo (chave = id do jogador na liga). Sem reputacao gravada (liga antiga), vale a do OVR.
 */
export function precificarNaTemporada(
  seedLiga: number,
  temporada: number,
  j: { id: string; overall: number; idade: number; reputacao?: number | null },
  divisao: Divisao | null,
): Precificado {
  return precificar({
    overall: j.overall,
    idade: j.idade,
    reputacao: j.reputacao ?? reputacaoPeloOvr(j.overall),
    vitrine: fatorVitrine(divisao),
    momento: momentoDoJogador(seedLiga, temporada, j.id),
  })
}
