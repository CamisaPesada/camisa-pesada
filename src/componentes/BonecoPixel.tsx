// Boneco pixelado vestido com o uniforme (Palette Swap). Correndo: repete a passada em loop;
// quem prefere menos movimento no sistema ve o boneco parado.
import { useEffect, useMemo, useState } from 'react'
import { ALTURA_BONECO, LARGURA_BONECO, QUADROS_PASSADA, QUADRO_PARADO, bonecoParaRgba, type Aparencia } from '../lib/boneco'
import type { Uniforme } from '../tipos/dominio'
import { CanvasPixel } from './CanvasPixel'

interface Props {
  uniforme: Uniforme
  aparencia: Aparencia
  correndo?: boolean
  escala?: number
  /** Quadros por segundo da corrida. */
  ritmo?: number
  titulo?: string
  className?: string
}

const prefereMenosMovimento = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function BonecoPixel({ uniforme, aparencia, correndo = true, escala = 3, ritmo = 11, titulo, className }: Props) {
  const quadros = useMemo(
    () => [QUADRO_PARADO, ...QUADROS_PASSADA].map((q) => bonecoParaRgba(uniforme, aparencia, q)),
    [uniforme, aparencia],
  )
  const [passo, setPasso] = useState(0)
  const [parado] = useState(prefereMenosMovimento)
  const animar = correndo && !parado

  useEffect(() => {
    if (!animar) return
    const id = window.setInterval(() => setPasso((p) => (p + 1) % QUADROS_PASSADA.length), 1000 / ritmo)
    return () => window.clearInterval(id)
  }, [animar, ritmo])

  const pixels = animar ? quadros[1 + passo] : quadros[0]
  return (
    <CanvasPixel
      largura={LARGURA_BONECO}
      altura={ALTURA_BONECO}
      pixels={pixels}
      escala={escala}
      titulo={titulo}
      className={className}
    />
  )
}
