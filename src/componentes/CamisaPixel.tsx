import { useMemo } from 'react'
import { TAMANHO_CAMISA, camisaParaRgba } from '../lib/uniforme'
import type { Uniforme } from '../tipos/dominio'
import { CanvasPixel } from './CanvasPixel'

/** Camisa 32x32 vestida com o padrao e as 3 cores do uniforme. */
export function CamisaPixel({ uniforme, escala = 2, titulo }: { uniforme: Uniforme; escala?: number; titulo?: string }) {
  const pixels = useMemo(() => camisaParaRgba(uniforme), [uniforme])
  return <CanvasPixel largura={TAMANHO_CAMISA} altura={TAMANHO_CAMISA} pixels={pixels} escala={escala} titulo={titulo} />
}
