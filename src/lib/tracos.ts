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
    efeito: '+3 OVR em Mata-Mata e Clássicos; -2 OVR contra times da zona de rebaixamento.',
    classeCor: 'text-ouro',
  },
  lider: {
    nome: 'Líder de Vestiário',
    efeito: 'Protege o moral coletivo apos derrotas.',
    classeCor: 'text-celeste',
  },
  irregular: {
    nome: 'Irregular / Boêmio',
    efeito: 'Alta oscilação de forma entre rodadas.',
    classeCor: 'text-rosa',
  },
  canela_vidro: {
    nome: 'Canela de Vidro',
    efeito: 'Risco dobrado de lesão em gramados Nível 1 ou 2.',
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
