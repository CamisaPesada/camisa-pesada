// Prancheta Tatica do clube guardada no navegador (os planos valem nos amistosos; o motor de rodadas
// do Marco 5 leva a prancheta para o banco, para a partida oficial usar a mesma).
import { useCallback, useState } from 'react'
import { chavePrancheta, lerPrancheta, type Prancheta } from '../lib/motor/amistoso'

function ler(clubeId: string): Prancheta {
  try {
    return lerPrancheta(JSON.parse(localStorage.getItem(chavePrancheta(clubeId)) ?? 'null'))
  } catch {
    return lerPrancheta(null)
  }
}

export function usePrancheta(clubeId: string): [Prancheta, (nova: Prancheta) => void] {
  const [prancheta, setPrancheta] = useState<Prancheta>(() => ler(clubeId))
  const salvar = useCallback(
    (nova: Prancheta) => {
      setPrancheta(nova)
      try {
        localStorage.setItem(chavePrancheta(clubeId), JSON.stringify(nova))
      } catch {
        // Navegador sem espaco/privado: a prancheta vale ate fechar a aba
      }
    },
    [clubeId],
  )
  return [prancheta, salvar]
}
