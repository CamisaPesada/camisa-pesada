// Pulso de "proximo passo" so na primeira vez do tecnico na liga (regras em src/lib/pulso.ts).
import { useCallback, useState } from 'react'
import { chavePulsos, lerPulsosUsados, marcarPulsoUsado } from '../lib/pulso'

function lerNavegador(chave: string): string | null {
  try {
    return localStorage.getItem(chave)
  } catch {
    return null
  }
}

/**
 * `classe` = "pulso-pixel" enquanto a acao nunca foi usada nesta liga; `usar` marca como usada
 * (chame no clique do botao). Sem liga, nunca pulsa.
 */
export function usePulso(ligaId: string | null | undefined, acao: string): { classe: string; usar: () => void } {
  const chave = ligaId ? chavePulsos(ligaId) : null
  const [salvo, setSalvo] = useState(() => (chave ? lerNavegador(chave) : null))
  const usar = useCallback(() => {
    if (!chave) return
    const novo = marcarPulsoUsado(lerNavegador(chave), acao)
    setSalvo(novo)
    try {
      localStorage.setItem(chave, novo)
    } catch {
      // navegador sem armazenamento: o pulso para so nesta tela
    }
  }, [chave, acao])
  const pulsa = chave !== null && !lerPulsosUsados(salvo).has(acao)
  return { classe: pulsa ? 'pulso-pixel' : '', usar }
}
