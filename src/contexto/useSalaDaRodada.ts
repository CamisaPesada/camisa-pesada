// Sala da Rodada na tela ("Hora marcada para todos", decisao do dono em 2026-12-19): quem a rodada
// espera, quem ja esta pronto, a hora marcada e o relogio corrigido pela hora do banco (a contagem
// 3, 2, 1 e a mesma para todos). Arquivo .ts (Regra R5.6).
import { useCallback, useEffect, useRef, useState } from 'react'
import type { SalaDaRodada } from '../tipos/dominio'
import { useJogo } from './useJogo'

export interface SalaNaTela {
  /** null enquanto a primeira foto nao chegou. */
  sala: SalaDaRodada | null
  /** Hora do servidor agora (ms). */
  agora: number
  /** A rodada ja comecou (a hora marcada passou, ou rodada aberta antes da sala existir). */
  comecou: boolean
  ocupado: boolean
  erro: string | null
  /** "Estou pronto" (ou desfaz). Devolve false se o banco recusou. */
  marcarPronto: (pronto: boolean) => Promise<boolean>
  comecarSemQuemFalta: () => Promise<void>
}

/** `chave` muda quando a liga muda de rodada (forca uma foto nova). */
export function useSalaDaRodada(ligaId: string, ativo: boolean, chave: string): SalaNaTela {
  const { repo } = useJogo()
  const [sala, setSala] = useState<SalaDaRodada | null>(null)
  const [agora, setAgora] = useState(() => Date.now())
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const diferenca = useRef(0)

  const carregar = useCallback(() => {
    return repo.salaDaRodada(ligaId).then(
      (s) => {
        if (s) diferenca.current = Date.parse(s.agora) - Date.now()
        setSala(s)
        setAgora(Date.now() + diferenca.current)
      },
      (e: unknown) => setErro(e instanceof Error ? e.message : 'Não deu para abrir a Sala da Rodada.'),
    )
  }, [repo, ligaId])

  useEffect(() => {
    if (!ativo) return
    let aberto = true
    const atualizar = () => {
      if (aberto) void carregar()
    }
    atualizar()
    const cancelar = repo.ouvirSalaDaRodada(ligaId, atualizar)
    return () => {
      aberto = false
      cancelar()
    }
  }, [repo, ligaId, ativo, chave, carregar])

  const comecaEm = sala?.comecaEm ? Date.parse(sala.comecaEm) : null
  const comecou = !!sala && (sala.comecou || (comecaEm !== null && agora >= comecaEm))
  const esperando = ativo && !!sala && !comecou

  // Relogio da tela: 4 vezes por segundo enquanto a sala espera (contagem e "comecar sem quem falta")
  useEffect(() => {
    if (!esperando) return
    const id = window.setInterval(() => setAgora(Date.now() + diferenca.current), 250)
    return () => window.clearInterval(id)
  }, [esperando])

  const marcarPronto = useCallback(
    async (pronto: boolean) => {
      setOcupado(true)
      setErro(null)
      try {
        await repo.marcarProntoRodada(ligaId, pronto)
        await carregar()
        return true
      } catch (e) {
        setErro(e instanceof Error ? e.message : 'Não deu para avisar que você está pronto.')
        return false
      } finally {
        setOcupado(false)
      }
    },
    [repo, ligaId, carregar],
  )

  const comecarSemQuemFalta = useCallback(async () => {
    setOcupado(true)
    setErro(null)
    try {
      await repo.comecarRodadaSemQuemFalta(ligaId)
      await carregar()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para começar a rodada.')
    } finally {
      setOcupado(false)
    }
  }, [repo, ligaId, carregar])

  return { sala, agora, comecou, ocupado, erro, marcarPronto, comecarSemQuemFalta }
}
