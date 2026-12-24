// Arrastar e soltar jogadores (Prancheta): segura um jogador e solta em cima de outro. Funciona com
// mouse e com o dedo; um toque sem arrastar continua sendo um clique. Cada peca leva data-solta com o
// id para o alvo ser achado debaixo do dedo (elementFromPoint), mesmo de uma lista para o campinho.
import { useEffect, useRef, useState, type PointerEvent as EventoPonteiro } from 'react'

/** Distancia (px) que separa um clique de um arrasto. */
const ARRASTO_MINIMO = 6
/** Perto da borda de cima ou de baixo (px), a pagina rola sozinha: o banco fica longe do campinho. */
const BORDA_ROLAGEM = 60
const ROLAGEM_MAXIMA = 18

export interface Arrasto {
  id: string
  x: number
  y: number
}

export interface PropsPeca {
  'data-solta': string
  onPointerDown: (e: EventoPonteiro<HTMLElement>) => void
  onPointerMove: (e: EventoPonteiro<HTMLElement>) => void
  onPointerUp: (e: EventoPonteiro<HTMLElement>) => void
  onPointerCancel: () => void
  onClick: () => void
}

/**
 * `peca(id, aoClicar, toque)`: props de quem pode ser arrastado e receber um arrasto. Com `toque`
 * falso (listas que rolam), o dedo so arrasta pela alca (elemento com data-alca); o mouse, de qualquer ponto.
 */
export function useArrastar(aoSoltar: (de: string, para: string) => void) {
  const [estado, setEstado] = useState<{ id: string; x: number; y: number; x0: number; y0: number; ativo: boolean } | null>(null)
  const ignorarClique = useRef(false)
  const ponteiroY = useRef(0)
  const ativo = estado?.ativo ?? false

  // Rola a pagina enquanto o dedo/mouse fica parado perto da borda durante o arrasto
  useEffect(() => {
    if (!ativo) return
    let quadro = 0
    const passo = () => {
      const y = ponteiroY.current
      const alto = window.innerHeight
      const forca = y < BORDA_ROLAGEM ? -(BORDA_ROLAGEM - y) : y > alto - BORDA_ROLAGEM ? y - (alto - BORDA_ROLAGEM) : 0
      if (forca !== 0) window.scrollBy(0, Math.max(-ROLAGEM_MAXIMA, Math.min(ROLAGEM_MAXIMA, forca / 3)))
      quadro = requestAnimationFrame(passo)
    }
    quadro = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(quadro)
  }, [ativo])

  const peca = (id: string, aoClicar: (id: string) => void, toque = true): PropsPeca => ({
    'data-solta': id,
    onPointerDown: (e) => {
      if (e.button !== 0) return
      ignorarClique.current = false
      if (e.pointerType === 'touch' && !toque && !(e.target as HTMLElement).closest('[data-alca]')) return
      e.currentTarget.setPointerCapture?.(e.pointerId)
      ponteiroY.current = e.clientY
      setEstado({ id, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, ativo: false })
    },
    onPointerMove: (e) => {
      if (!estado) return
      ponteiroY.current = e.clientY
      const ativo = estado.ativo || Math.hypot(e.clientX - estado.x0, e.clientY - estado.y0) > ARRASTO_MINIMO
      setEstado({ ...estado, x: e.clientX, y: e.clientY, ativo })
    },
    onPointerUp: (e) => {
      if (!estado) return
      if (estado.ativo) {
        ignorarClique.current = true
        const para = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-solta]')?.dataset.solta
        if (para && para !== estado.id) aoSoltar(estado.id, para)
      }
      setEstado(null)
    },
    onPointerCancel: () => setEstado(null),
    onClick: () => {
      if (ignorarClique.current) {
        ignorarClique.current = false
        return
      }
      aoClicar(id)
    },
  })

  const arrasto: Arrasto | null = estado?.ativo ? { id: estado.id, x: estado.x, y: estado.y } : null
  return { peca, arrasto }
}
