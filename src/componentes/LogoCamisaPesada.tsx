import { useMemo } from 'react'
import { ALTURA_LOGO, LARGURA_LOGO, desenharLogo, desenharLogoDeitado } from '../lib/logo'
import { CanvasPixel } from './CanvasPixel'

/** Logo "Camisa Pesada" (124x130 nativo). escala 2 = 248px, 3 = 372px. Fundo transparente. */
export function LogoCamisaPesada({ escala = 2 }: { escala?: number }) {
  const pixels = useMemo(() => desenharLogo(), [])
  return <CanvasPixel largura={LARGURA_LOGO} altura={ALTURA_LOGO} pixels={pixels} escala={escala} titulo="Camisa Pesada" />
}

/** Logo deitado (decisao do dono em 2026-12-16): "CAMISA PESADA" numa linha e a camisa com barro a direita. */
export function LogoDeitado({ escala = 2 }: { escala?: number }) {
  const { pixels, largura, altura } = useMemo(() => desenharLogoDeitado('linha'), [])
  return <CanvasPixel largura={largura} altura={altura} pixels={pixels} escala={escala} titulo="Camisa Pesada" />
}
