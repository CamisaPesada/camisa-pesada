// Vaga automatica no Lobby (pedido do dono em 2027-01-02: "a substituicao do time e automatica"; a lista
// de vagas poluia o Lobby e dois amigos podiam escolher o mesmo clube). Quem funda o clube entra no lugar
// do clube mais fraco da divisao de entrada ainda gerido pela IA (Serie C na Carreira; na Copa Relampago,
// qualquer vaga da copa). Empate na forca: a vaga de numero menor. Clube ficticio (sem forca real) conta
// como forca 0. O banco repete a mesma ordem em `assumir_vaga_automatica` (order by coalesce(forca_real,
// 0), vaga), com `for update skip locked`, entao dois amigos clicando juntos nunca pegam o mesmo clube.
import type { Clube, ModoLiga } from '../tipos/dominio'
import { divisaoDeEntrada } from './copa'

type ClubeDaVaga = Pick<Clube, 'donoId' | 'divisao' | 'vaga' | 'forcaReal'>

/** Clubes que ainda podem ser substituidos, na ordem em que o jogo entrega as vagas. */
export function vagasLivres<T extends ClubeDaVaga>(clubes: readonly T[], modo: ModoLiga): T[] {
  const divisao = divisaoDeEntrada(modo)
  return clubes
    .filter((c) => c.donoId === null && c.divisao === divisao)
    .sort((a, b) => (a.forcaReal ?? 0) - (b.forcaReal ?? 0) || a.vaga - b.vaga)
}

/** O clube que sai para o proximo tecnico que fundar o clube (null: nao sobrou vaga). */
export function vagaAutomatica<T extends ClubeDaVaga>(clubes: readonly T[], modo: ModoLiga): T | null {
  return vagasLivres(clubes, modo)[0] ?? null
}

/** Rota da Forja de quem ainda nao tem clube: #/forja/<liga>/nova. */
export const VAGA_NOVA = 'nova'
