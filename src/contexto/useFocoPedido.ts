// Foco pedido pelo sininho (teste dos amigos em 2026-12-29: "notificacao nao esta direcionando para o que
// esta sendo notificado"). O toque no aviso guarda na aba o que precisa ser visto; a parte da tela com aquela
// chave rola ate o meio da tela, brilha por uns segundos e, se for o caso, abre sozinha (a Gazeta, o leilao).
// Vale uma vez: quem le apaga o pedido.

import { useEffect, useRef, type RefObject } from 'react'
import type { FocoPedido } from '../lib/notificacoes'

const CHAVE = 'camisa:foco-pedido'
const EVENTO = 'camisa:foco-pedido'
/** Tempo do brilho em volta do que foi pedido. */
export const MS_BRILHO_DO_FOCO = 2600

export function pedirFoco(foco: FocoPedido): void {
  try {
    sessionStorage.setItem(CHAVE, foco)
  } catch {
    return
  }
  // Espera a aba nova desenhar antes de avisar (o componente pode nem existir ainda)
  window.setTimeout(() => window.dispatchEvent(new Event(EVENTO)), 60)
}

function pegarSeFor(foco: FocoPedido): boolean {
  try {
    if (sessionStorage.getItem(CHAVE) !== foco) return false
    sessionStorage.removeItem(CHAVE)
    return true
  } catch {
    return false
  }
}

/**
 * Liga um pedaco da tela a uma chave de foco. `ativo` false (lista vazia, carregando) deixa o pedido guardado
 * para quando o pedaco aparecer.
 */
export function useFocoPedido<T extends HTMLElement>(foco: FocoPedido, aoFocar?: () => void, ativo = true): RefObject<T | null> {
  const ref = useRef<T | null>(null)
  const aoFocarRef = useRef(aoFocar)
  useEffect(() => {
    aoFocarRef.current = aoFocar
  })
  useEffect(() => {
    if (!ativo) return
    let brilho = 0
    const tentar = () => {
      const el = ref.current
      if (!el || !pegarSeFor(foco)) return
      const calmo = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
      el.scrollIntoView({ behavior: calmo ? 'auto' : 'smooth', block: 'center' })
      el.classList.remove('foco-pedido')
      // Reinicia a animacao se o mesmo aviso for tocado de novo
      void el.offsetWidth
      el.classList.add('foco-pedido')
      window.clearTimeout(brilho)
      brilho = window.setTimeout(() => el.classList.remove('foco-pedido'), MS_BRILHO_DO_FOCO)
      aoFocarRef.current?.()
    }
    const primeira = window.setTimeout(tentar, 80)
    window.addEventListener(EVENTO, tentar)
    return () => {
      window.clearTimeout(primeira)
      window.clearTimeout(brilho)
      window.removeEventListener(EVENTO, tentar)
    }
  }, [foco, ativo])
  return ref
}
