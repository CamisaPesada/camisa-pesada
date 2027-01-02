// Carrega liga + clubes + jogadores e mantem tudo sincronizado em tempo real.
// Reconstroi o estado do zero a partir do banco (sobrevive ao F5 - Regra R3.1).
import { useCallback, useEffect, useState } from 'react'
import type { Clube, Jogador, LigaResumo } from '../tipos/dominio'
import { useJogo } from './useJogo'
import { usarBase } from '../lib/atributos'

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

  // Busca sem mexer no estado; quem chama decide se a resposta ainda vale
  // (evita resposta atrasada sobrescrever outra mais nova - Regra R3.11).
  const buscar = useCallback(async (): Promise<Pick<DadosLiga, 'liga' | 'clubes' | 'jogadores' | 'erro'>> => {
    try {
      const [l, c, j] = await Promise.all([repo.carregarLiga(ligaId), repo.listarClubes(ligaId), repo.listarJogadores(ligaId)])
      return { liga: l, clubes: c, jogadores: j, erro: l ? null : 'Liga não encontrada.' }
    } catch (e) {
      return { liga: null, clubes: [], jogadores: [], erro: e instanceof Error ? e.message : 'Erro ao carregar a liga.' }
    }
  }, [repo, ligaId])

  const aplicar = useCallback((r: Pick<DadosLiga, 'liga' | 'clubes' | 'jogadores' | 'erro'>) => {
    // Em caso de erro mantem o que ja estava na tela e so mostra a mensagem
    if (r.liga) {
      // Pesos da base da liga (banco v2 so nas ligas novas) antes de qualquer conta de forca na tela
      usarBase(r.liga.base ?? 1)
      setLiga(r.liga)
      setClubes(r.clubes)
      setJogadores(r.jogadores)
    }
    setErro(r.erro)
    setCarregando(false)
  }, [])

  // A tela que usa este hook e recriada (key) quando a liga muda, entao "carregando" ja nasce true
  useEffect(() => {
    let ativo = true
    // Uma busca por vez (teste de carga de 2026-12-28): com 6 tecnicos cada compra ou martelo avisa todas as
    // telas; o aviso que chega com a busca andando so marca "busque de novo" e vale uma busca no fim dela.
    let buscando = false
    let deNovo = false
    const atualizar = () => {
      if (buscando) {
        deNovo = true
        return
      }
      buscando = true
      void buscar().then((r) => {
        buscando = false
        if (!ativo) return
        aplicar(r)
        if (deNovo) {
          deNovo = false
          atualizar()
        }
      })
    }
    atualizar()
    const cancelar = repo.ouvirLiga(ligaId, atualizar)
    return () => {
      ativo = false
      cancelar()
    }
  }, [repo, ligaId, buscar, aplicar])

  const recarregar = useCallback(async () => {
    aplicar(await buscar())
  }, [buscar, aplicar])

  return { liga, clubes, jogadores, carregando, erro, recarregar }
}
