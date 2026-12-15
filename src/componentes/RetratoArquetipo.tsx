// Retrato pixel art 48x48 de um dos 4 arquetipos do tecnico (lib/retratoArquetipo.ts).
import { useMemo } from 'react'
import { INFO_ARQUETIPO } from '../lib/arquetipos'
import { desenharRetratoArquetipo, TAMANHO_RETRATO_ARQUETIPO } from '../lib/retratoArquetipo'
import type { Arquetipo } from '../tipos/dominio'
import { CanvasPixel } from './CanvasPixel'

export function RetratoArquetipo({ arquetipo, escala, fluido = false }: { arquetipo: Arquetipo; escala: number; fluido?: boolean }) {
  const pixels = useMemo(() => desenharRetratoArquetipo(arquetipo), [arquetipo])
  return (
    <CanvasPixel
      largura={TAMANHO_RETRATO_ARQUETIPO}
      altura={TAMANHO_RETRATO_ARQUETIPO}
      pixels={pixels}
      escala={escala}
      titulo={`Retrato de ${INFO_ARQUETIPO[arquetipo].nome}`}
      fluido={fluido}
    />
  )
}
