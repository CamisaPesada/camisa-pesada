// Preco dos jogadores (pedido do dono em 2026-12-26: "o unico definidor do preco e o overall... deixa o jogo
// chato"; proposta aprovada na mesma data). Preco Base = curva do OVR x fatores, todos em porcentagem inteira:
//   idade, vitrine (divisao do clube), fama (status no clube real + pontos fortes), cotacao da temporada
//   (sorteio pela seed da liga) e a noticia da janela (sorteada a cada Mercado Inicial e virada).
// Os atributos ocultos (Potencial, Regularidade, Jogos Grandes, Propensao a Lesao) e os tracos NAO entram:
// o mercado so "acha", e o Olheiro ve o real (as pechinchas e as furadas).
// O salario sai do OVR e da idade (veterano barato para comprar, caro para manter; garoto o contrario).
// O banco repete as contas em preco_do_jogador, salario_do_jogador, cotacao_do_jogador e noticia_fator.

import type { Caracteristica } from './baseReal'
import { arredondarDinheiro, PERCENTUAL_SALARIO, precoBasePorOvr } from './economia'
import { hashSeed } from './prng'
import type { Divisao, NoticiaMercado, Posicao, TipoNoticia } from '../tipos/dominio'

export const REGRAS_PRECO = {
  /** Idade -> % do preco (ate a idade, inclusive). */
  idade: [
    [21, 125],
    [23, 110],
    [28, 100],
    [30, 96],
    [32, 90],
    [34, 84],
    [99, 78],
  ] as ReadonlyArray<readonly [number, number]>,
  /** Divisao do clube -> %; sem clube (livre) vale `livre`. */
  vitrine: { A: 110, B: 100, C: 97, livre: 92 } as const,
  /** Status no clube real (fama). */
  fama: { estrela: 120, titular: 108, reserva: 98 } as const,
  /** Pontos fortes mais procurados: +4% cada, ate +8%. */
  pontosFortesValiosos: ['finalizacao', 'velocidade', 'drible', 'cabeceio', 'defesa-penalti'] as readonly Caracteristica[],
  pontoForte: 4,
  pontosFortesMaximo: 8,
  /** Cotacao da temporada: de -12% a +15%. */
  cotacao: { min: 90, max: 112 },
  /** Os fatores juntos nunca saem desta faixa. */
  total: { min: 75, max: 180 },
  /**
   * Ajuste geral (medido na base real em 2026-12-26): com 112% o time mais barato de OVR 67-68 custa 5% a 8%
   * menos que antes (as pechinchas existem, mas sem super-time na Serie C) e o preco medio sobe ~8%
   * (o elenco medio da Serie C vai de ~$ 40M para ~$ 46M; o orcamento de $ 63M continua folgado).
   */
  calibragem: 112,
  /** Salario: % pela idade sobre 1,5% da curva do OVR. */
  salarioIdade: [
    [23, 70],
    [28, 100],
    [30, 110],
    [32, 120],
    [99, 135],
  ] as ReadonlyArray<readonly [number, number]>,
  salarioMinimo: 10_000,
} as const

const porFaixa = (tabela: ReadonlyArray<readonly [number, number]>, idade: number): number => {
  for (const [ate, pct] of tabela) if (idade <= ate) return pct
  return tabela[tabela.length - 1][1]
}

export const fatorIdade = (idade: number): number => porFaixa(REGRAS_PRECO.idade, idade)
export const fatorVitrine = (divisao: Divisao | null): number => (divisao ? REGRAS_PRECO.vitrine[divisao] : REGRAS_PRECO.vitrine.livre)

/** Fama do jogador real (fica gravada: o status no clube real e os pontos fortes nao mudam com o tempo). */
export function famaDoJogador(real: { estrela: boolean; destaque: boolean; caracteristicas: readonly Caracteristica[] }): number {
  const status = real.estrela ? REGRAS_PRECO.fama.estrela : real.destaque ? REGRAS_PRECO.fama.titular : REGRAS_PRECO.fama.reserva
  const fortes = real.caracteristicas.filter((c) => REGRAS_PRECO.pontosFortesValiosos.includes(c)).length
  return status + Math.min(REGRAS_PRECO.pontosFortesMaximo, fortes * REGRAS_PRECO.pontoForte)
}

/** Fama de quem nao veio da base real (garotos da base, peneira, fictícios): neutra. */
export const FAMA_NEUTRA = 100

/** Cotacao da temporada (88 a 115), igual para todos os amigos da liga (Regra R2). */
export function cotacaoDoJogador(seedLiga: number, temporada: number, chave: string): number {
  const { min, max } = REGRAS_PRECO.cotacao
  return min + (hashSeed(seedLiga, 'cotacao', temporada, chave) % (max - min + 1))
}

// ---------------------------------------------------------------------
// Noticia da janela
// ---------------------------------------------------------------------

export type { NoticiaMercado, TipoNoticia }

/** Faixas do d100 de cada noticia (fim inclusivo) e o efeito. */
export const NOTICIAS: ReadonlyArray<{ tipo: TipoNoticia; ate: number; pct: number; titulo: string; texto: string }> = [
  { tipo: 'calmo', ate: 30, pct: 100, titulo: 'Mercado calmo', texto: 'Nenhuma novidade nos bastidores: os preços seguem o valor justo.' },
  { tipo: 'febre_ata', ate: 48, pct: 115, titulo: 'Febre por camisa 9', texto: 'Todo clube quer um goleador: atacantes custam 15% a mais nesta temporada.' },
  { tipo: 'crise_clube', ate: 66, pct: 80, titulo: 'Crise no clube', texto: 'salários atrasados: o clube vende tudo com 20% de desconto.' },
  { tipo: 'exterior', ate: 83, pct: 110, titulo: 'Proposta do exterior', texto: 'Os gringos estão de olho: craques de OVR 80 ou mais custam 10% a mais.' },
  { tipo: 'feirao', ate: 100, pct: 85, titulo: 'Feirão de veteranos', texto: 'Os clubes querem rejuvenescer: quem tem 31 anos ou mais sai com 15% de desconto.' },
]

export const infoNoticia = (tipo: TipoNoticia) => NOTICIAS.find((n) => n.tipo === tipo) ?? NOTICIAS[0]

/** d100 da noticia da temporada. */
export const dadoDaNoticia = (seedLiga: number, temporada: number): number => 1 + (hashSeed(seedLiga, 'noticia', temporada) % 100)

/**
 * Sorteia a noticia da temporada. `clubesDaIA` (id da base real; em qualquer ordem: a lista e ordenada
 * pelo id) so e usado na crise; sem clube possivel, o mercado fica calmo.
 */
export function sortearNoticia(seedLiga: number, temporada: number, clubesDaIA: ReadonlyArray<{ realId: string; nome: string }>): NoticiaMercado {
  const dado = dadoDaNoticia(seedLiga, temporada)
  const tipo = (NOTICIAS.find((n) => dado <= n.ate) ?? NOTICIAS[0]).tipo
  if (tipo !== 'crise_clube') return { tipo, temporada, dado }
  const ordem = [...clubesDaIA].sort((a, b) => (a.realId < b.realId ? -1 : a.realId > b.realId ? 1 : 0))
  if (ordem.length === 0) return { tipo: 'calmo', temporada, dado }
  const c = ordem[hashSeed(seedLiga, 'noticia_clube', temporada) % ordem.length]
  return { tipo, temporada, dado, clubeRealId: c.realId, clubeNome: c.nome }
}

/** Le a noticia gravada na liga (qualquer coisa estranha vira null). */
export function lerNoticia(v: unknown): NoticiaMercado | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  if (!NOTICIAS.some((n) => n.tipo === o.tipo) || typeof o.temporada !== 'number' || typeof o.dado !== 'number') return null
  return {
    tipo: o.tipo as TipoNoticia,
    temporada: o.temporada,
    dado: o.dado,
    ...(typeof o.clubeRealId === 'string' ? { clubeRealId: o.clubeRealId } : {}),
    ...(typeof o.clubeNome === 'string' ? { clubeNome: o.clubeNome } : {}),
  }
}

export interface AlvoDaNoticia {
  posicao: Posicao
  overall: number
  idade: number
  /** Clube de onde o jogador sai (id na base real; null = sem clube ou clube de tecnico). */
  clubeRealId: string | null
}

/** % da noticia para este jogador (100 = nada). */
export function fatorNoticia(n: NoticiaMercado | null, j: AlvoDaNoticia): number {
  if (!n) return 100
  const pct = infoNoticia(n.tipo).pct
  switch (n.tipo) {
    case 'febre_ata':
      return j.posicao === 'ATA' ? pct : 100
    case 'crise_clube':
      return j.clubeRealId !== null && j.clubeRealId === n.clubeRealId ? pct : 100
    case 'exterior':
      return j.overall >= 80 ? pct : 100
    case 'feirao':
      return j.idade >= 31 ? pct : 100
    default:
      return 100
  }
}

// ---------------------------------------------------------------------
// Preco e salario
// ---------------------------------------------------------------------

export interface EntradaPreco {
  overall: number
  idade: number
  /** % da vitrine (fatorVitrine da divisao do clube). */
  vitrine: number
  fama: number
  cotacao: number
  noticia: number
}

/** Os fatores juntos, em % inteira (com a calibragem e dentro de 75..180). Conta inteira, igual no banco. */
export function fatorTotal(e: Omit<EntradaPreco, 'overall'>): number {
  const produto = fatorIdade(e.idade) * e.vitrine * e.fama * e.cotacao * e.noticia * REGRAS_PRECO.calibragem
  const pct = Math.round(produto / 1e10)
  return Math.min(REGRAS_PRECO.total.max, Math.max(REGRAS_PRECO.total.min, pct))
}

/** Preco Base do jogador (multiplo de $ 50 mil). */
export function precoDoJogador(e: EntradaPreco): number {
  return Math.max(50_000, arredondarDinheiro((precoBasePorOvr(e.overall) * fatorTotal(e)) / 100))
}

/** Salario por rodada: 1,5% da curva do OVR, pela idade (minimo $ 10 mil, multiplo de $ 1 mil; conta inteira). */
export function salarioDoJogador(overall: number, idade: number): number {
  const milesimos = precoBasePorOvr(overall) * Math.round(PERCENTUAL_SALARIO * 1000) * porFaixa(REGRAS_PRECO.salarioIdade, idade)
  return Math.max(REGRAS_PRECO.salarioMinimo, Math.round(milesimos / 100_000_000) * 1_000)
}

/** Fatores e valores de um jogador precificado (o que vai para o banco). */
export interface Precificado {
  precoBase: number
  salario: number
  valorMercado: number
  fama: number
  cotacao: number
  vitrine: number
  noticia: number
}

/** Precifica um jogador: o mesmo Preco Base vira valor de mercado (multa e venda partem dele). */
export function precificar(j: { overall: number; idade: number; fama: number; cotacao: number; vitrine: number; noticia: number }): Precificado {
  const precoBase = precoDoJogador(j)
  return { precoBase, salario: salarioDoJogador(j.overall, j.idade), valorMercado: precoBase, fama: j.fama, cotacao: j.cotacao, vitrine: j.vitrine, noticia: j.noticia }
}

/** Garoto que sobe da base (Peneira e base da IA): fama neutra, sem cotacao e sem noticia. */
export function precificarGaroto(overall: number, idade: number, divisao: Divisao | null): Precificado {
  return precificar({ overall, idade, fama: FAMA_NEUTRA, cotacao: 100, vitrine: fatorVitrine(divisao), noticia: 100 })
}

// ---------------------------------------------------------------------
// Selos do card ("por que esse preco")
// ---------------------------------------------------------------------

export interface MotivoDoPreco {
  rotulo: string
  /** Diferenca em pontos percentuais (+25 = +25%). */
  pct: number
}

/** Os motivos que mexem no preco (so os diferentes de zero), do maior para o menor. */
export function motivosDoPreco(e: Omit<EntradaPreco, 'overall'>, noticia: NoticiaMercado | null): MotivoDoPreco[] {
  const idade = fatorIdade(e.idade) - 100
  const v = REGRAS_PRECO.vitrine
  const rotuloVitrine = e.vitrine === v.A ? 'Vitrine da Série A' : e.vitrine === v.C ? 'Vitrine da Série C' : e.vitrine === v.livre ? 'Sem clube' : 'Vitrine'
  const lista: MotivoDoPreco[] = [
    { rotulo: idade > 0 ? 'Jovem' : 'Veterano', pct: idade },
    { rotulo: rotuloVitrine, pct: e.vitrine - 100 },
    { rotulo: e.fama >= REGRAS_PRECO.fama.estrela ? 'Estrela' : e.fama >= REGRAS_PRECO.fama.titular ? 'Titular' : 'Fama', pct: e.fama - 100 },
    { rotulo: e.cotacao >= 100 ? 'Em alta' : 'Em baixa', pct: e.cotacao - 100 },
    { rotulo: noticia ? infoNoticia(noticia.tipo).titulo : 'Notícia', pct: e.noticia - 100 },
  ]
  return lista.filter((m) => m.pct !== 0).sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct))
}

// ---------------------------------------------------------------------
// Virada de temporada (o banco faz a mesma regra no fim de virar_temporada)
// ---------------------------------------------------------------------

export interface ClubeNoPreco {
  divisao: Divisao
  /** Clube real (da IA); null no clube de tecnico. */
  realId: string | null
  donoId: string | null
}

/**
 * Preco da temporada nova: OVR e idade novos, vitrine do clube em que o jogador esta (livre = sem clube),
 * cotacao nova (chave = id do jogador na liga) e a noticia da temporada. A crise so pega jogador de clube da IA.
 */
export function precificarNaTemporada(
  seedLiga: number,
  temporada: number,
  noticia: NoticiaMercado | null,
  j: { id: string; posicao: Posicao; overall: number; idade: number; fama?: number },
  clube: ClubeNoPreco | null,
): Precificado {
  return precificar({
    overall: j.overall,
    idade: j.idade,
    fama: j.fama ?? FAMA_NEUTRA,
    vitrine: fatorVitrine(clube ? clube.divisao : null),
    cotacao: cotacaoDoJogador(seedLiga, temporada, j.id),
    noticia: fatorNoticia(noticia, { posicao: j.posicao, overall: j.overall, idade: j.idade, clubeRealId: clube && !clube.donoId ? clube.realId : null }),
  })
}
