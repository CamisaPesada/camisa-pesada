// Retrato pixel art 64x64 de um dos 4 arquetipos do tecnico (lib/retratoArquetipo.ts).
import { useMemo } from 'react'
import { INFO_ARQUETIPO } from '../lib/arquetipos'
import { desenharRetratoArquetipo, desenharRetratoDirigente, TAMANHO_RETRATO_ARQUETIPO, type HumorDirigente } from '../lib/retratoArquetipo'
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

/** Dirigente do clube da IA na Mesa de negociacao: rosto pela semente, terno nas cores do clube. */
export function RetratoDirigente({ semente, cores, humor, escala, titulo }: { semente: number; cores: readonly [string, string]; humor: HumorDirigente; escala: number; titulo: string }) {
  const pixels = useMemo(() => desenharRetratoDirigente(semente, cores[0], cores[1], humor), [semente, cores, humor])
  return <CanvasPixel largura={TAMANHO_RETRATO_ARQUETIPO} altura={TAMANHO_RETRATO_ARQUETIPO} pixels={pixels} escala={escala} titulo={titulo} />
}
