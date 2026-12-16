// Quem esta com o jogo aberto na liga agora (Supabase Realtime Presence; no modo local, as abas).
// Arquivo .ts (Regra R5.6). Usado na Sede enquanto o Mercado esta aberto: a Sala do Mercado mostra
// a bolinha verde e todos veem "Fulano desconectou".
import { useEffect, useState } from 'react'
import { useJogo } from './useJogo'

/** Ids dos perfis online; null enquanto a primeira lista nao chegou (nao confundir com "ninguem"). */
export function usePresenca(ligaId: string, ativo: boolean): ReadonlySet<string> | null {
  const { repo, perfil } = useJogo()
  const [online, setOnline] = useState<ReadonlySet<string> | null>(null)
  const perfilId = perfil?.id ?? null

  useEffect(() => {
    if (!ativo || !perfilId) return
    let aberto = true
    const sair = repo.ouvirPresenca(ligaId, perfilId, (ids) => {
      if (aberto) setOnline(new Set(ids))
    })
    return () => {
      aberto = false
      sair()
      setOnline(null)
    }
  }, [repo, ligaId, perfilId, ativo])

  return ativo ? online : null
}
