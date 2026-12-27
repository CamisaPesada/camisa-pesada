import { useMemo } from 'react'
import { escudoParaRgba, TAMANHO_ESCUDO } from '../lib/escudo'
import type { Escudo } from '../tipos/dominio'
import { CanvasPixel } from './CanvasPixel'

/** Escudo 32x32. escala 1 = 32px, 2 = 64px, 3 = 96px... */
export function EscudoPixel({ escudo, escala = 2, titulo }: { escudo: Escudo; escala?: number; titulo?: string }) {
  const pixels = useMemo(() => escudoParaRgba(escudo), [escudo])
  return <CanvasPixel largura={TAMANHO_ESCUDO} altura={TAMANHO_ESCUDO} pixels={pixels} escala={escala} titulo={titulo} />
}
