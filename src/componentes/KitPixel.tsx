// Calcao e meiao "de album" do Estudio de Uniformes (desenhos em lib/kit.ts).
import { useMemo } from 'react'
import { ALTURA_CALCAO, ALTURA_MEIAO, LARGURA_CALCAO, LARGURA_MEIAO, calcaoParaRgba, meiaoParaRgba } from '../lib/kit'
import type { Uniforme } from '../tipos/dominio'
import { CanvasPixel } from './CanvasPixel'

export function CalcaoPixel({ uniforme, escala = 3, titulo }: { uniforme: Uniforme; escala?: number; titulo?: string }) {
  const pixels = useMemo(() => calcaoParaRgba(uniforme), [uniforme])
  return <CanvasPixel largura={LARGURA_CALCAO} altura={ALTURA_CALCAO} pixels={pixels} escala={escala} titulo={titulo} />
}

export function MeiaoPixel({ uniforme, escala = 3, titulo }: { uniforme: Uniforme; escala?: number; titulo?: string }) {
  const pixels = useMemo(() => meiaoParaRgba(uniforme), [uniforme])
  return <CanvasPixel largura={LARGURA_MEIAO} altura={ALTURA_MEIAO} pixels={pixels} escala={escala} titulo={titulo} />
}
