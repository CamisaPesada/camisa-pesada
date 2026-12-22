// Tracos RPG sorteados automaticamente na importacao (Secao 4 do CLAUDE.md).
import type { TracoRPG } from '../tipos/dominio'
import type { Rng } from './prng'

export interface InfoTraco {
  nome: string
  efeito: string
  /** Classe Tailwind de cor de texto do tema (ex.: 'text-ouro'). */
  classeCor: string
}

export const INFO_TRACOS: Record<TracoRPG, InfoTraco> = {
  copero: {
    nome: 'Copeiro / Decisivo',
    efeito: '+3 em tudo no mata-mata e nos clássicos; -2 contra time da zona de rebaixamento.',
    classeCor: 'text-ouro',
  },
  lider: {
    nome: 'Líder de Vestiário',
    efeito: 'Em campo, quando o time sofre gol, a moral cai só a metade.',
    classeCor: 'text-celeste',
  },
  irregular: {
    nome: 'Irregular / Boêmio',
    efeito: 'A forma do dia oscila quase o dobro: um dia joga muito, no outro some.',
    classeCor: 'text-rosa',
  },
  canela_vidro: {
    nome: 'Canela de Vidro',
    efeito: 'Risco de lesão dobrado em gramado nível 1 ou 2.',
    classeCor: 'text-perigo',
  },
}

/** Probabilidade de cada traco (independentes, no maximo 2 por atleta). */
const CHANCE_TRACO: ReadonlyArray<readonly [TracoRPG, number]> = [
  ['copero', 0.1],
  ['lider', 0.08],
  ['irregular', 0.12],
  ['canela_vidro', 0.1],
]

export function sortearTracos(rng: Rng, idade: number): TracoRPG[] {
  const tracos: TracoRPG[] = []
  for (const [traco, chanceBase] of CHANCE_TRACO) {
    let chance = chanceBase
    // Veteranos tendem a ser lideres; jovens tendem a ser irregulares
    if (traco === 'lider' && idade >= 29) chance += 0.08
    if (traco === 'irregular' && idade <= 21) chance += 0.06
    if (rng.chance(chance)) tracos.push(traco)
    if (tracos.length === 2) break
  }
  return tracos
}

// ---------------------------------------------------------------- quem ve os tracos (Secao 3, item 3)

/** Jogos oficiais pelo clube (entrando em campo) para o tecnico descobrir os tracos do proprio jogador. */
export const JOGOS_PARA_REVELAR_TRACOS = 3

/** Jogos pelo clube atual (no banco um gatilho zera ao trocar de clube; no modo local, `clubeDosJogos`). */
export function jogosNoClubeAtual(j: { clubeId: string | null; jogosNoClube?: number; clubeDosJogos?: string }): number {
  if (j.clubeDosJogos !== undefined && j.clubeDosJogos !== j.clubeId) return 0
  return j.jogosNoClube ?? 0
}

/** O que o tecnico ve dos tracos de um jogador: revelados, ou quantos jogos faltam (null = escondido). */
export type VisaoTracos = { revelado: true } | { revelado: false; faltam: number | null }

/**
 * O Olheiro ve todos na hora. Os outros so veem os do proprio elenco, depois de 3 jogos pelo clube;
 * jogador de outro clube (mercado, rivais) fica escondido.
 */
export function visaoDosTracos(olheiro: boolean, doMeuClube: boolean, jogosNoClube: number): VisaoTracos {
  if (olheiro) return { revelado: true }
  if (!doMeuClube) return { revelado: false, faltam: null }
  if (jogosNoClube >= JOGOS_PARA_REVELAR_TRACOS) return { revelado: true }
  return { revelado: false, faltam: JOGOS_PARA_REVELAR_TRACOS - Math.max(0, jogosNoClube) }
}

/** Frase do Eurico quando o traco aparece no pos-jogo. */
export const FALA_TRACO_REVELADO: Record<TracoRPG, string> = {
  copero: 'Esse aí cresce em jogo grande. Guarda ele pros clássicos e pro mata-mata!',
  lider: 'Esse segura o vestiário. Com ele em campo, gol sofrido dói menos.',
  irregular: 'Esse é de lua: um dia joga muito, no outro some. Fica de olho na forma.',
  canela_vidro: 'Cuidado com esse em gramado ruim: machuca fácil no campo esburacado.',
}

/** Abreviacao curta para o selo da lista. */
export const SIGLA_TRACO: Record<TracoRPG, string> = {
  copero: 'Copeiro',
  lider: 'Líder',
  irregular: 'Irregular',
  canela_vidro: 'Canela',
}

/**
 * Quem do meu time descobriu os tracos NESTE jogo oficial: entrou em campo e completou agora os
 * 3 jogos pelo clube (o Olheiro ja via tudo; jogador sem traco nao vira noticia).
 */
export function tracosReveladosNoJogo(
  desempenhos: ReadonlyArray<{ id: string; time: number; minutos: number }>,
  meuLado: number,
  meus: ReadonlyArray<{ id: string; nome: string; tracos: readonly TracoRPG[]; jogosNoClube?: number }>,
  olheiro: boolean,
): Array<{ id: string; nome: string; tracos: readonly TracoRPG[] }> {
  if (olheiro) return []
  const entraram = new Set(desempenhos.filter((d) => d.time === meuLado && d.minutos > 0).map((d) => d.id))
  return meus
    .filter((j) => entraram.has(j.id) && j.jogosNoClube === JOGOS_PARA_REVELAR_TRACOS - 1 && j.tracos.length > 0)
    .map((j) => ({ id: j.id, nome: j.nome, tracos: j.tracos }))
}
