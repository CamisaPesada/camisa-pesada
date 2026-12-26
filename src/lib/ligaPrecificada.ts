// Liga real pronta para criar (Carreira ou Copa) com o preco novo dos jogadores (lib/precoJogador):
// a vitrine e a divisao REAL do clube de origem (na Copa todos viram "Serie A" so na tabela), a cotacao
// da temporada 1 sai da seed da liga e a noticia da janela e sorteada aqui. Na Carreira a crise so cai
// num clube da Serie A ou B (os da Serie C podem virar clube de tecnico no Lobby).

import type { ConfigCopa, Divisao, NoticiaMercado } from '../tipos/dominio'
import type { BancoMontado } from './bancoDeDados'
import { montarCopaReal } from './copa'
import { montarLigaReal, type LigaRealMontada } from './ligaReal'
import { cotacaoDoJogador, FAMA_NEUTRA, fatorNoticia, fatorVitrine, precificar, sortearNoticia } from './precoJogador'

export const TEMPORADA_INICIAL = 1

export function precificarLigaReal(real: LigaRealMontada, divisaoReal: ReadonlyMap<string, Divisao>, seed: number, noticia: NoticiaMercado): LigaRealMontada {
  return {
    clubes: real.clubes,
    jogadores: real.jogadores.map((j) => ({
      ...j,
      ...precificar({
        overall: j.overall,
        idade: j.idade,
        fama: j.fama ?? FAMA_NEUTRA,
        vitrine: fatorVitrine(divisaoReal.get(j.clubeReal) ?? null),
        cotacao: cotacaoDoJogador(seed, TEMPORADA_INICIAL, j.realId),
        noticia: fatorNoticia(noticia, { posicao: j.posicao, overall: j.overall, idade: j.idade, clubeRealId: j.clubeReal }),
      }),
    })),
  }
}

export function ligaRealParaCriar(banco: BancoMontado, seed: number, copa: ConfigCopa | null): { real: LigaRealMontada; noticia: NoticiaMercado } {
  const base = montarLigaReal(banco)
  const divisaoReal = new Map(base.clubes.map((c) => [c.realId, c.divisao]))
  const real = copa ? montarCopaReal(base, copa, seed) : base
  const candidatos = real.clubes.filter((c) => copa || c.divisao !== 'C').map((c) => ({ realId: c.realId, nome: c.nome }))
  const noticia = sortearNoticia(seed, TEMPORADA_INICIAL, candidatos)
  return { real: precificarLigaReal(real, divisaoReal, seed, noticia), noticia }
}
