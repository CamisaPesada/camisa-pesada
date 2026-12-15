// Fogos de artificio em pixel art por cima da tela (Cerimonia de Fundacao). Nao bloqueia cliques,
// some sozinho quando o show acaba e nao aparece para quem prefere menos movimento no sistema.
import { useEffect, useRef, useState } from 'react'
import { avancarFogos, faiscaAcesa, fogosAcabaram, iniciarFogos } from '../lib/fogos'
import { ajustarCor } from '../lib/paleta'
import { som } from '../lib/som'

/** Tamanho, em pixels da tela, de cada pixel dos fogos. */
const ESCALA = 4

const prefereMenosMovimento = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function FogosPixel({ cores, semente }: { cores: readonly string[]; semente: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [ativo, setAtivo] = useState(() => !prefereMenosMovimento())

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!ativo || !canvas || !ctx) return
    const largura = Math.ceil(window.innerWidth / ESCALA)
    const altura = Math.ceil(window.innerHeight / ESCALA)
    canvas.width = largura
    canvas.height = altura
    const estado = iniciarFogos(semente, largura, altura, cores)
    // rastro e contorno de cada cor calculados uma vez so
    const sombra = new Map<string, string>()
    const tom = (cor: string, quanto: number) => {
      const chave = cor + quanto
      let s = sombra.get(chave)
      if (!s) {
        s = ajustarCor(cor, quanto)
        sombra.set(chave, s)
      }
      return s
    }
    const rastroDe = (cor: string) => tom(cor, -0.35)
    const clarear = (cor: string) => tom(cor, 0.35)

    let quadro = 0
    let anterior = performance.now()
    const desenhar = (agora: number) => {
      const { lancados, estouros } = avancarFogos(estado, (agora - anterior) / 1000)
      anterior = agora
      if (lancados) som.foguete()
      if (estouros) som.estouro()
      ctx.clearRect(0, 0, largura, altura)
      for (const f of estado.faiscas) {
        if (!faiscaAcesa(f, estado.tempo)) continue
        const x = Math.round(f.x)
        const y = Math.round(f.y)
        if (f.clarao) {
          // bola de luz 3x3 sem os cantos
          ctx.fillStyle = f.cor
          ctx.fillRect(x - 1, y, 3, 1)
          ctx.fillRect(x, y - 1, 1, 3)
          continue
        }
        // rastro: 2 pixels atras (1 no comeco do estouro), cor normal e depois escurecida
        ctx.fillStyle = rastroDe(f.cor)
        ctx.fillRect(Math.round(f.x - f.vx * 0.12), Math.round(f.y - f.vy * 0.12), 1, 1)
        ctx.fillStyle = f.cor
        ctx.fillRect(Math.round(f.x - f.vx * 0.06), Math.round(f.y - f.vy * 0.06), 1, 1)
        // cabeca da faisca: mais clara enquanto ela e nova
        ctx.fillStyle = f.foguete || f.vida / f.vidaTotal > 0.6 ? clarear(f.cor) : f.cor
        ctx.fillRect(x, y, 1, 1)
      }
      if (fogosAcabaram(estado)) {
        setAtivo(false)
        return
      }
      quadro = requestAnimationFrame(desenhar)
    }
    quadro = requestAnimationFrame(desenhar)
    return () => cancelAnimationFrame(quadro)
  }, [ativo, cores, semente])

  if (!ativo) return null
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-30 h-full w-full" />
}
