// Ilustracao pixel art do estadio (160x90 nativo, ampliado por CSS em escala inteira).
// Muda conforme os niveis dos 4 setores. Desenho 100% deterministico (sem Math.random).
import { useEffect, useRef } from 'react'
import { criarRng, hashSeed } from '../lib/prng'
import type { NivelEstadio, Uniforme } from '../tipos/dominio'

const L = 160
const A = 90

interface Props {
  niveis: NivelEstadio
  uniforme: Uniforme
  escala?: number
}

export function EstadioPixel({ niveis, uniforme, escala = 4 }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    ctx.imageSmoothingEnabled = false
    const ret = (x: number, y: number, w: number, h: number, cor: string) => {
      ctx.fillStyle = cor
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
    }
    const rng = criarRng(hashSeed('estadio', niveis.arquibancada, niveis.gramado, uniforme.cores.join()))

    // Ceu
    ret(0, 0, L, A, '#70b8f0')
    ret(0, 0, L, 6, '#5aa0e0')
    ret(18, 5, 14, 3, '#f4f4f4')
    ret(22, 3, 8, 2, '#f4f4f4')
    ret(118, 8, 18, 3, '#f4f4f4')

    // Arquibancada (cresce com o nivel)
    const nivelArq = niveis.arquibancada
    const alturaArq = 10 + nivelArq * 5
    const madeira = nivelArq === 1
    const larguraArq = nivelArq === 1 ? 70 : nivelArq === 2 ? 110 : L
    const xArq = (L - larguraArq) / 2
    for (let fila = 0; fila < alturaArq; fila += 3) {
      const y = 12 + (25 - alturaArq) + fila
      ret(xArq, y, larguraArq, 3, madeira ? (fila % 6 === 0 ? '#8a5a30' : '#6a4020') : fila % 6 === 0 ? '#a8a8b0' : '#88889a')
      // Torcida com as cores do clube
      for (let x = xArq + 1; x < xArq + larguraArq - 1; x += 2) {
        if (rng.chance(0.25 + nivelArq * 0.12)) ret(x, y, 1, 2, rng.chance(0.6) ? uniforme.cores[0] : uniforme.cores[1])
      }
    }
    if (nivelArq >= 4) ret(0, 12 + (25 - alturaArq) - 3, L, 3, '#3a3f5a') // cobertura
    if (nivelArq === 5) ret(0, 12 + (25 - alturaArq) - 5, L, 2, uniforme.cores[0])
    const yCampo = 38

    // Refletores (iluminacao)
    const torres = niveis.iluminacao <= 1 ? 0 : niveis.iluminacao === 2 ? 2 : 4
    const posTorres = torres === 2 ? [6, L - 10] : [6, 40, L - 44, L - 10]
    for (let t = 0; t < torres; t++) {
      const x = posTorres[t]
      ret(x + 1, 4, 2, yCampo - 4, '#5a5f80')
      ret(x - 2, 2, 8, 4, '#2a2d44')
      for (let l = 0; l < 3; l++) ret(x - 1 + l * 2, 3, 1, 2, '#f8d030')
    }

    // Gramado em faixas
    const gramadoRuim = niveis.gramado <= 2
    for (let y = yCampo; y < A; y += 4) {
      ret(0, y, L, 4, (y / 4) % 2 === 0 ? '#38b048' : '#2f9a3e')
    }
    if (gramadoRuim) {
      const buracos = niveis.gramado === 1 ? 26 : 12
      for (let i = 0; i < buracos; i++) {
        ret(rng.inteiro(8, L - 12), rng.inteiro(yCampo + 3, A - 6), rng.inteiro(2, 5), 2, '#8a6a30')
      }
    } else if (niveis.gramado === 5) {
      for (let y = yCampo; y < A; y += 8) ret(0, y, L, 1, '#58c860')
    }

    // Linhas do campo
    const branco = '#f4f4f4'
    ret(6, yCampo + 4, L - 12, 1, branco)
    ret(6, A - 4, L - 12, 1, branco)
    ret(6, yCampo + 4, 1, A - yCampo - 7, branco)
    ret(L - 7, yCampo + 4, 1, A - yCampo - 7, branco)
    ret(L / 2, yCampo + 4, 1, A - yCampo - 7, branco)
    const cy = (yCampo + 4 + A - 4) / 2
    for (let ang = 0; ang < 360; ang += 12) {
      const rad = (ang * Math.PI) / 180
      ret(L / 2 + Math.cos(rad) * 8, cy + Math.sin(rad) * 6, 1, 1, branco)
    }
    // Areas e traves
    ret(6, cy - 10, 14, 1, branco)
    ret(6, cy + 10, 14, 1, branco)
    ret(20, cy - 10, 1, 21, branco)
    ret(L - 21, cy - 10, 14, 1, branco)
    ret(L - 21, cy + 10, 14, 1, branco)
    ret(L - 21, cy - 10, 1, 21, branco)
    ret(3, cy - 4, 3, 9, '#c8c8d0')
    ret(L - 6, cy - 4, 3, 9, '#c8c8d0')
  }, [niveis, uniforme])

  const fator = Math.max(1, Math.round(escala))
  return (
    <canvas
      ref={ref}
      width={L}
      height={A}
      role="img"
      aria-label="Ilustração do estádio"
      className="max-w-full border-4 border-sombra"
      style={{ width: L * fator, imageRendering: 'pixelated', aspectRatio: `${L} / ${A}` }}
    />
  )
}
