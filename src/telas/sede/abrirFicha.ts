// Quem esta dentro da aba Liga & Mapa abre a Ficha do clube por aqui (item 38); fora dela fica null
// e os nomes dos clubes aparecem sem botao.
import { createContext, useContext } from 'react'

/** Abre a ficha do clube; com `jogadorId`, ja na ficha daquele jogador. */
export type AbrirFicha = (clubeId: string, jogadorId?: string) => void

export const ContextoAbrirFicha = createContext<AbrirFicha | null>(null)

export function useAbrirFicha(): AbrirFicha | null {
  return useContext(ContextoAbrirFicha)
}
