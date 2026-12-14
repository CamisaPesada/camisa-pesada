// Carrega liga + clubes + jogadores e mantem tudo sincronizado em tempo real.
// Reconstroi o estado do zero a partir do banco (sobrevive ao F5 - Regra R3.1).
import { useCallback, useEffect, useState } from 'react'
import type { Clube, Jogador, LigaResumo } from '../tipos/dominio'
import { useJogo } from './JogoContexto'

export interface DadosLiga {
  liga: LigaResumo | null
  clubes: Clube[]
  jogadores: Jogador[]
  carregando: boolean
  erro: string | null
  recarregar: () => Promise<void>
}

export function useDadosLiga(ligaId: string): DadosLiga {
  const { repo } = useJogo()
  const [liga, setLiga] = useState<LigaResumo | null>(null)
  const [clubes, setClubes] = useState<Clube[]>([])
  const [jogadores, setJogadores] = useState<Jogador[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)

  const recarregar = useCallback(async () => {
    try {
      const [l, c, j] = await Promise.all([repo.carregarLiga(ligaId), repo.listarClubes(ligaId), repo.listarJogadores(ligaId)])
      setLiga(l)
      setClubes(c)
      setJogadores(j)
      setErro(l ? null : 'Liga não encontrada.')
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Erro ao carregar a liga.')
    } finally {
      setCarregando(false)
    }
  }, [repo, ligaId])

  // A tela que usa este hook e recriada (key) quando a liga muda, entao "carregando" ja nasce true
  useEffect(() => {
    void recarregar()
    const cancelar = repo.ouvirLiga(ligaId, () => void recarregar())
    return cancelar
  }, [repo, ligaId, recarregar])

  return { liga, clubes, jogadores, carregando, erro, recarregar }
}
