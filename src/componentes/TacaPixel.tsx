// Taca da Sala de Trofeus (pixel art 16x18 pintada pela cor do trofeu).
import { useMemo } from 'react'
import { ALTURA_TACA, LARGURA_TACA, tacaParaRgba } from '../lib/taca'
import type { TipoTrofeu } from '../tipos/dominio'
import { CanvasPixel } from './CanvasPixel'

export function TacaPixel({ tipo, escala = 3, titulo }: { tipo: TipoTrofeu; escala?: number; titulo?: string }) {
  const pixels = useMemo(() => tacaParaRgba(tipo), [tipo])
  return <CanvasPixel largura={LARGURA_TACA} altura={ALTURA_TACA} pixels={pixels} escala={escala} titulo={titulo} />
}
