// Roteador minimo por hash (#/...): a tela atual sobrevive ao F5 (Regra R3.1)
// e dispensa configuracao de rewrites na Vercel.
import { useEffect, useState } from 'react'

export type Rota =
  | { tela: 'entrada' }
  | { tela: 'lobby'; ligaId: string; aba: 'vagas' | 'jogadores' }
  | { tela: 'sede'; ligaId: string; aba: AbaSede }
  /** Forja do Clube: criar o clube numa vaga ou editar o proprio clube. */
  | { tela: 'forja'; ligaId: string; clubeId: string }
  /** Banco de Dados dos clubes e jogadores reais (clube e jogador escolhidos ficam na URL). */
  | { tela: 'banco'; clubeId: string | null; jogadorId: string | null }

export type AbaSede = 'time' | 'mercado' | 'liga' | 'estadio'
const ABAS_SEDE: readonly AbaSede[] = ['time', 'mercado', 'liga', 'estadio']

export function lerRota(hash: string): Rota {
  const partes = hash.replace(/^#\/?/, '').split('/').filter(Boolean)
  if (partes[0] === 'liga' && partes[1]) {
    return { tela: 'lobby', ligaId: partes[1], aba: partes[2] === 'jogadores' ? 'jogadores' : 'vagas' }
  }
  if (partes[0] === 'sede' && partes[1]) {
    const aba = ABAS_SEDE.includes(partes[2] as AbaSede) ? (partes[2] as AbaSede) : 'time'
    return { tela: 'sede', ligaId: partes[1], aba }
  }
  if (partes[0] === 'forja' && partes[1] && partes[2]) {
    return { tela: 'forja', ligaId: partes[1], clubeId: partes[2] }
  }
  if (partes[0] === 'banco') {
    return { tela: 'banco', clubeId: partes[1] ? decodeURIComponent(partes[1]) : null, jogadorId: partes[2] ? decodeURIComponent(partes[2]) : null }
  }
  return { tela: 'entrada' }
}

export function caminhoDaRota(rota: Rota): string {
  switch (rota.tela) {
    case 'entrada':
      return '#/'
    case 'lobby':
      return `#/liga/${rota.ligaId}${rota.aba === 'jogadores' ? '/jogadores' : ''}`
    case 'sede':
      return `#/sede/${rota.ligaId}/${rota.aba}`
    case 'forja':
      return `#/forja/${rota.ligaId}/${rota.clubeId}`
    case 'banco': {
      const partes = rota.clubeId ? [rota.clubeId, ...(rota.jogadorId ? [rota.jogadorId] : [])] : []
      return ['#/banco', ...partes.map(encodeURIComponent)].join('/')
    }
  }
}

export function navegar(rota: Rota): void {
  const destino = caminhoDaRota(rota)
  if (window.location.hash !== destino) window.location.hash = destino
}

export function useRota(): Rota {
  const [rota, setRota] = useState<Rota>(() => lerRota(window.location.hash))
  useEffect(() => {
    const aoMudar = () => setRota(lerRota(window.location.hash))
    window.addEventListener('hashchange', aoMudar)
    return () => window.removeEventListener('hashchange', aoMudar)
  }, [])
  return rota
}
