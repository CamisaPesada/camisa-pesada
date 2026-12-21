// Leiloes da Divida da liga (Sede e Mercado Aberto). Le de novo a cada 10 s e quando `chave` muda
// (rodada, caixa ou elenco), porque o leilao abre e fecha junto com as contas da rodada.
import { useCallback, useEffect, useState } from 'react'
import type { LeilaoDividaInfo } from '../tipos/dominio'
import { useJogo } from './useJogo'

const INTERVALO_MS = 10_000

export function useLeiloesDivida(ligaId: string, chave: string): { leiloes: readonly LeilaoDividaInfo[]; recarregar: () => Promise<void> } {
  const { repo } = useJogo()
  const [leiloes, setLeiloes] = useState<readonly LeilaoDividaInfo[]>([])
  const recarregar = useCallback(async () => {
    try {
      setLeiloes(await repo.listarLeiloesDivida(ligaId))
    } catch {
      // sem rede: tenta de novo no proximo ciclo
    }
  }, [repo, ligaId])
  useEffect(() => {
    let vivo = true
    const tick = () => {
      if (!vivo) return
      repo.listarLeiloesDivida(ligaId).then(
        (l) => {
          if (vivo) setLeiloes(l)
        },
        () => undefined,
      )
    }
    tick()
    const id = window.setInterval(tick, INTERVALO_MS)
    return () => {
      vivo = false
      window.clearInterval(id)
    }
  }, [repo, ligaId, chave])
  return { leiloes, recarregar }
}
