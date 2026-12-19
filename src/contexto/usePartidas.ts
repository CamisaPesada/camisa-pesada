// Jogos da temporada (calendario e resultados), sincronizados em tempo real (Regra R3.11).
import { useEffect, useState } from 'react'
import type { Partida } from '../tipos/dominio'
import { useJogo } from './useJogo'

export interface PartidasDaLiga {
  partidas: Partida[]
  carregando: boolean
  erro: string | null
}

/** `temporada` null = a liga ainda nao carregou (nada e buscado). */
export function usePartidas(ligaId: string, temporada: number | null): PartidasDaLiga {
  const { repo } = useJogo()
  const [estado, setEstado] = useState<PartidasDaLiga & { chave: string }>({ partidas: [], carregando: true, erro: null, chave: '' })
  const chave = `${ligaId}:${temporada ?? ''}`

  useEffect(() => {
    if (temporada === null) return
    let ativo = true
    const atualizar = () => {
      repo.listarPartidas(ligaId, temporada).then(
        (partidas) => {
          if (ativo) setEstado({ partidas, carregando: false, erro: null, chave })
        },
        (e: unknown) => {
          if (ativo) setEstado((a) => ({ ...a, carregando: false, erro: e instanceof Error ? e.message : 'Erro ao carregar os jogos.', chave }))
        },
      )
    }
    atualizar()
    const cancelar = repo.ouvirPartidas(ligaId, atualizar)
    return () => {
      ativo = false
      cancelar()
    }
  }, [repo, ligaId, temporada, chave])

  // Resposta de outra liga/temporada (troca de tela) nao vale
  if (estado.chave !== chave) return { partidas: [], carregando: true, erro: null }
  return { partidas: estado.partidas, carregando: estado.carregando, erro: estado.erro }
}
