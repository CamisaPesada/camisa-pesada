import { useMemo } from 'react'
import { ALTURA_LOGO, LARGURA_LOGO, desenharLogo } from '../lib/logo'
import { CanvasPixel } from './CanvasPixel'

/** Logo "Camisa Pesada" (124x130 nativo). escala 2 = 248px, 3 = 372px. Fundo transparente. */
export function LogoCamisaPesada({ escala = 2 }: { escala?: number }) {
  const pixels = useMemo(() => desenharLogo(), [])
  return <CanvasPixel largura={LARGURA_LOGO} altura={ALTURA_LOGO} pixels={pixels} escala={escala} titulo="Camisa Pesada" />
}
