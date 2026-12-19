// Trofeus da liga (Sala de Trofeus, Historico de Campeoes e o card de fim de temporada).
// Os trofeus nascem quando uma divisao termina a final: o hook busca de novo quando a rodada, a
// temporada ou a situacao da liga mudam.
import { useEffect, useState } from 'react'
import type { LigaResumo, Trofeu } from '../tipos/dominio'
import { useJogo } from './useJogo'

export function useTrofeus(liga: LigaResumo | null): Trofeu[] {
  const { repo } = useJogo()
  const [estado, setEstado] = useState<{ chave: string; trofeus: Trofeu[] }>({ chave: '', trofeus: [] })
  const chave = liga ? `${liga.id}:${liga.temporadaAtual}:${liga.rodadaAtual}:${liga.status}` : ''
  const ligaId = liga?.id ?? null

  useEffect(() => {
    if (!ligaId) return
    let ativo = true
    repo.listarTrofeus(ligaId).then(
      (trofeus) => {
        if (ativo) setEstado({ chave, trofeus })
      },
      () => {
        // Sem trofeus na tela nao quebra nada: tenta de novo na proxima mudanca da liga
        if (ativo) setEstado({ chave, trofeus: [] })
      },
    )
    return () => {
      ativo = false
    }
  }, [repo, ligaId, chave])

  return estado.trofeus
}
