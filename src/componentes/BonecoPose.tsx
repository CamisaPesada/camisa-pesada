// Boneco de frente vestido com o uniforme (pedido do dono em 2026-12-28): parado, comemorando em loop
// (agacha, abre os bracos e pula com os bracos para cima) ou triste (cabeca baixa, olhos fechados).
// Quem prefere menos movimento no sistema ve a pose parada (bracos para cima na comemoracao).
import { useEffect, useMemo, useState } from 'react'
import { ALTURA_POSE, COMEMORACAO, LARGURA_POSE, poseParaRgba, type Aparencia, type PoseBoneco } from '../lib/boneco'
import type { Uniforme } from '../tipos/dominio'
import { CanvasPixel } from './CanvasPixel'

/** Espaco acima da cabeca para o pulo. */
const FOLGA_PULO = 8

export type JeitoDoBoneco = 'parado' | 'comemorando' | 'triste'

interface Props {
  uniforme: Uniforme
  aparencia: Aparencia
  jeito: JeitoDoBoneco
  escala?: number
  /** Atraso do primeiro pulo (ms), para varios bonecos nao pularem juntos. */
  atraso?: number
  titulo?: string
  className?: string
}

const prefereMenosMovimento = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Copia a pose para a tela com a folga do pulo (altura positiva = mais para cima). */
function comPulo(pose: Uint8ClampedArray<ArrayBuffer>, altura: number): Uint8ClampedArray<ArrayBuffer> {
  const saida = new Uint8ClampedArray(new ArrayBuffer(LARGURA_POSE * (ALTURA_POSE + FOLGA_PULO) * 4))
  const linha0 = FOLGA_PULO - Math.max(-FOLGA_PULO, Math.min(FOLGA_PULO, altura))
  for (let y = 0; y < ALTURA_POSE; y++) {
    const destino = y + linha0
    if (destino < 0 || destino >= ALTURA_POSE + FOLGA_PULO) continue
    saida.set(pose.subarray(y * LARGURA_POSE * 4, (y + 1) * LARGURA_POSE * 4), destino * LARGURA_POSE * 4)
  }
  return saida
}

export function BonecoPose({ uniforme, aparencia, jeito, escala = 3, atraso = 0, titulo, className }: Props) {
  const poses = useMemo(() => {
    const cache = new Map<PoseBoneco, Uint8ClampedArray<ArrayBuffer>>()
    const pose = (p: PoseBoneco) => {
      let px = cache.get(p)
      if (!px) {
        px = poseParaRgba(uniforme, aparencia, p)
        cache.set(p, px)
      }
      return px
    }
    return {
      parado: comPulo(pose('frente'), 0),
      triste: comPulo(pose('triste'), 0),
      comemoracao: COMEMORACAO.map(([p, altura]) => comPulo(pose(p), altura)),
      vibrando: comPulo(pose('vibra'), 0),
    }
  }, [uniforme, aparencia])
  const [parado] = useState(prefereMenosMovimento)
  const animar = jeito === 'comemorando' && !parado
  const [passo, setPasso] = useState(0)

  useEffect(() => {
    if (!animar) return
    let id = 0
    let atual = 0
    const proximo = () => {
      atual = (atual + 1) % COMEMORACAO.length
      setPasso(atual)
      id = window.setTimeout(proximo, COMEMORACAO[atual][2])
    }
    id = window.setTimeout(proximo, COMEMORACAO[0][2] + atraso)
    return () => window.clearTimeout(id)
  }, [animar, atraso])

  const pixels = jeito === 'triste' ? poses.triste : jeito === 'parado' ? poses.parado : animar ? poses.comemoracao[passo] : poses.vibrando
  return (
    <CanvasPixel
      largura={LARGURA_POSE}
      altura={ALTURA_POSE + FOLGA_PULO}
      pixels={pixels}
      escala={escala}
      titulo={titulo}
      className={className}
    />
  )
}
