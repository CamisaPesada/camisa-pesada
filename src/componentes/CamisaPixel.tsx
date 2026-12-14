import { useMemo } from 'react'
import { camisaParaRgba } from '../lib/uniforme'
import type { Uniforme } from '../tipos/dominio'
import { CanvasPixel } from './CanvasPixel'

/** Camisa 16x16 vestida com o padrao e as 3 cores do uniforme. */
export function CamisaPixel({ uniforme, escala = 2, titulo }: { uniforme: Uniforme; escala?: number; titulo?: string }) {
  const pixels = useMemo(() => camisaParaRgba(uniforme), [uniforme])
  return <CanvasPixel largura={16} altura={16} pixels={pixels} escala={escala} titulo={titulo} />
}
