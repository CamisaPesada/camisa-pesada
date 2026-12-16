// Mercado ao vivo: estado do servidor + relogio corrigido pela hora do banco + avancar automatico.
// Arquivo .ts (Regra R5.6). Padrao da Regra R3.11: busca, e so aplica se a tela ainda esta aberta.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { EstadoMercado, StatusLiga } from '../tipos/dominio'
import { useJogo } from './useJogo'

/** Folga depois do prazo antes de pedir para o servidor avancar (o relogio dele manda). */
const FOLGA_MS = 400
/** Sem novidade por este tempo, pede de novo (rede caiu, aviso perdido). */
const REPETIR_MS = 4000

export interface DadosMercado {
  estado: EstadoMercado | null
  /** Hora do servidor agora (ms), atualizada 4 vezes por segundo enquanto o Mercado esta aberto. */
  agora: number
  erro: string | null
  recarregar: () => void
}

/** Prazo que o servidor precisa vencer agora: fim da selecao ou do leilao ativo (nada na Sala nem pausado). */
export function proximoPrazo(estado: EstadoMercado | null): string | null {
  if (!estado?.rodada || estado.rodada.pausadaEm) return null
  if (estado.rodada.status === 'selecao') return estado.rodada.terminaEm
  if (estado.rodada.status === 'leilao') return estado.leiloes.find((l) => l.status === 'ativo')?.terminaEm ?? null
  return null
}

export function useMercado(ligaId: string, status: StatusLiga): DadosMercado {
  const { repo } = useJogo()
  const [estado, setEstado] = useState<EstadoMercado | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [agora, setAgora] = useState(() => Date.now())
  const diferenca = useRef(0)
  const versao = useRef(0)
  const pedidoNoPrazo = useRef<string | null>(null)
  const aberto = status === 'mercado'

  const atualizar = useCallback(() => {
    const minha = ++versao.current
    repo.estadoMercado(ligaId).then(
      (e) => {
        if (minha !== versao.current) return
        diferenca.current = Date.parse(e.agora) - Date.now()
        setEstado(e)
        setErro(null)
        setAgora(Date.now() + diferenca.current)
      },
      (e: unknown) => {
        if (minha === versao.current) setErro(e instanceof Error ? e.message : 'Erro ao carregar o Mercado.')
      },
    )
  }, [repo, ligaId])

  // Carrega, ouve as mudancas e, ao abrir, pede ao servidor para pôr em dia o que venceu
  useEffect(() => {
    if (status === 'lobby') return
    let ativo = true
    const recarregar = () => {
      if (ativo) atualizar()
    }
    if (status === 'mercado') {
      repo.avancarMercado(ligaId).then(recarregar, recarregar)
    } else {
      recarregar()
    }
    const cancelar = repo.ouvirMercado(ligaId, recarregar)
    return () => {
      ativo = false
      cancelar()
    }
  }, [repo, ligaId, status, atualizar])

  // Relogio da tela e avancar automatico quando o prazo do servidor vence
  useEffect(() => {
    if (!aberto) return
    let ultimoPedido = 0
    const id = setInterval(() => {
      const agoraServidor = Date.now() + diferenca.current
      setAgora(agoraServidor)
      const prazo = proximoPrazo(estado)
      if (!prazo || agoraServidor < Date.parse(prazo) + FOLGA_MS) return
      const jaPediu = pedidoNoPrazo.current === prazo
      if (jaPediu && Date.now() - ultimoPedido < REPETIR_MS) return
      pedidoNoPrazo.current = prazo
      ultimoPedido = Date.now()
      repo.avancarMercado(ligaId).then(atualizar, atualizar)
    }, 250)
    return () => clearInterval(id)
  }, [aberto, estado, repo, ligaId, atualizar])

  return { estado, agora, erro, recarregar: atualizar }
}
