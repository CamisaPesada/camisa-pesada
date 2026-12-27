// Canvas de pixel art na resolucao nativa, ampliado so por CSS em escala inteira (Regra R1.2).
import { useEffect, useRef } from 'react'

interface Props {
  largura: number
  altura: number
  /** RGBA com largura*altura*4 bytes */
  pixels: Uint8ClampedArray<ArrayBuffer>
  escala: number
  titulo?: string
  className?: string
  /** Encolhe proporcionalmente se nao couber na largura disponivel (telas de celular). */
  fluido?: boolean
}

export function CanvasPixel({ largura, altura, pixels, escala, titulo, className, fluido = false }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const fator = Math.max(1, Math.round(escala))

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    ctx.imageSmoothingEnabled = false
    ctx.clearRect(0, 0, largura, altura)
    ctx.putImageData(new ImageData(pixels, largura, altura), 0, 0)
  }, [pixels, largura, altura])

  return (
    <canvas
      ref={ref}
      width={largura}
      height={altura}
      role="img"
      aria-label={titulo}
      title={titulo}
      className={className}
      style={
        fluido
          ? { width: largura * fator, maxWidth: '100%', height: 'auto', aspectRatio: `${largura} / ${altura}`, imageRendering: 'pixelated' }
          : { width: largura * fator, height: altura * fator, imageRendering: 'pixelated', flexShrink: 0 }
      }
    />
  )
}
