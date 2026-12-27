// Hooks do Banco de Dados (arquivo .ts: so componentes ficam em .tsx, Regra R5.6).
import { useEffect, useState } from 'react'
import { carregarBancoComMundo } from '../dados/bancoReal'
import type { BancoMontado } from '../lib/bancoDeDados'

/** Banco carregado (ou erro). Padrao da Regra R3.11: busca e so aplica se a tela ainda esta aberta. */
export function useBanco(tentativa: number): { banco: BancoMontado | null; erro: string | null } {
  const [estado, setEstado] = useState<{ banco: BancoMontado | null; erro: string | null }>({ banco: null, erro: null })
  useEffect(() => {
    let ativo = true
    carregarBancoComMundo().then(
      (banco) => {
        if (ativo) setEstado({ banco, erro: null })
      },
      () => {
        if (ativo) setEstado({ banco: null, erro: 'Não foi possível carregar o Banco de Dados. Confira a internet e tente de novo.' })
      },
    )
    return () => {
      ativo = false
    }
  }, [tentativa])
  return estado
}

/** Verdadeiro quando a tela tem a largura de computador (ficha ao lado da tabela, nao em janela). */
export function useTelaLarga(minimo = 1024): boolean {
  const consulta = `(min-width: ${minimo}px)`
  const [larga, setLarga] = useState(() => typeof window !== 'undefined' && window.matchMedia?.(consulta).matches === true)
  useEffect(() => {
    const mq = window.matchMedia?.(consulta)
    if (!mq) return
    const aoMudar = () => setLarga(mq.matches)
    mq.addEventListener('change', aoMudar)
    return () => mq.removeEventListener('change', aoMudar)
  }, [consulta])
  return larga
}
