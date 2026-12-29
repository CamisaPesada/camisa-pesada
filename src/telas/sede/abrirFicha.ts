// Quem esta dentro da aba Liga & Mapa abre a Ficha do clube por aqui (item 38); fora dela fica null
// e os nomes dos clubes aparecem sem botao.
import { createContext, useContext } from 'react'

export const ContextoAbrirFicha = createContext<((clubeId: string) => void) | null>(null)

export function useAbrirFicha(): ((clubeId: string) => void) | null {
  return useContext(ContextoAbrirFicha)
}
