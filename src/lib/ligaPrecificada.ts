// Liga real pronta para criar (Carreira ou Copa) com o preco dos jogadores (lib/precoJogador): a vitrine
// e a divisao REAL do clube de origem (na Copa todos viram "Serie A" so na tabela) e o momento da
// temporada 1 sai da seed da liga. A reputacao ja vem de montarLigaReal (lista de craques ou OVR).

import type { ConfigCopa, Divisao } from '../tipos/dominio'
import type { BancoMontado } from './bancoDeDados'
import { montarCopaReal } from './copa'
import { montarLigaReal, type LigaRealMontada } from './ligaReal'
import { fatorVitrine, momentoDoJogador, precificar, reputacaoPeloOvr } from './precoJogador'

export const TEMPORADA_INICIAL = 1

export function precificarLigaReal(real: LigaRealMontada, divisaoReal: ReadonlyMap<string, Divisao>, seed: number): LigaRealMontada {
  return {
    clubes: real.clubes,
    jogadores: real.jogadores.map((j) => ({
      ...j,
      ...precificar({
        overall: j.overall,
        idade: j.idade,
        reputacao: j.reputacao ?? reputacaoPeloOvr(j.overall),
        vitrine: fatorVitrine(divisaoReal.get(j.clubeReal) ?? null),
        momento: momentoDoJogador(seed, TEMPORADA_INICIAL, j.realId),
      }),
    })),
  }
}

export function ligaRealParaCriar(banco: BancoMontado, seed: number, copa: ConfigCopa | null): LigaRealMontada {
  const base = montarLigaReal(banco)
  const divisaoReal = new Map(base.clubes.map((c) => [c.realId, c.divisao]))
  return precificarLigaReal(copa ? montarCopaReal(base, copa, seed) : base, divisaoReal, seed)
}
