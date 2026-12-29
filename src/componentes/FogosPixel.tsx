// Fogos de artificio em pixel art por cima da tela (Cerimonia de Fundacao). Nao bloqueia cliques,
// some sozinho quando o show acaba e nao aparece para quem prefere menos movimento no sistema.
import { useEffect, useRef, useState } from 'react'
import { avancarFogos, faiscaAcesa, fogosAcabaram, iniciarFogos } from '../lib/fogos'
import { ajustarCor, luminancia } from '../lib/paleta'
import { som } from '../lib/som'

/** Tamanho, em pixels da tela, de cada pixel dos fogos. */
const ESCALA = 3

/**
 * Cor de fogos de verdade (redesenho de 2026-12-29): camisa escura (preto, azul-marinho, grena) virava faisca
 * apagada; aqui toda cor do clube fica viva e clara, sem perder o tom.
 */
function corDeFogo(cor: string): string {
  const l = luminancia(cor)
  if (l >= 0.45) return cor
  // preto e cinza escuro viram prata
  return ajustarCor(cor, l < 0.08 ? 0.75 : 0.55)
}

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
    const viva = new Map<string, string>()
    const corViva = (cor: string) => {
      let c = viva.get(cor)
      if (!c) {
        c = corDeFogo(cor)
        viva.set(cor, c)
      }
      return c
    }
    const rastroDe = (cor: string) => tom(corViva(cor), -0.3)
    const clarear = (cor: string) => tom(corViva(cor), 0.45)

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
          // bola de luz em losango 5x5 com o miolo branco, que encolhe no fim
          const r = f.vida / f.vidaTotal > 0.5 ? 2 : 1
          ctx.fillStyle = '#f8d030'
          ctx.fillRect(x - r, y, r * 2 + 1, 1)
          ctx.fillRect(x, y - r, 1, r * 2 + 1)
          ctx.fillStyle = f.cor
          ctx.fillRect(x - 1, y - 1, 3, 3)
          continue
        }
        const resto = f.vida / f.vidaTotal
        if (f.foguete) {
          // foguete: cabeca branca 1x2 e brasa atras
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(x, y, 1, 2)
          ctx.fillStyle = '#f8a830'
          ctx.fillRect(x, y + 2, 1, 1)
          continue
        }
        const cor = f.cintila ? f.cor : corViva(f.cor)
        // rastro: 3 pixels atras, do mais forte ao mais fraco (some no fim da vida)
        if (resto > 0.25) {
          ctx.fillStyle = rastroDe(f.cor)
          ctx.fillRect(Math.round(f.x - f.vx * 0.16), Math.round(f.y - f.vy * 0.16), 1, 1)
        }
        ctx.fillStyle = cor
        ctx.fillRect(Math.round(f.x - f.vx * 0.1), Math.round(f.y - f.vy * 0.1), 1, 1)
        ctx.fillRect(Math.round(f.x - f.vx * 0.05), Math.round(f.y - f.vy * 0.05), 1, 1)
        // cabeca da faisca: 2x2 e mais clara enquanto ela e nova, 1x1 no fim
        ctx.fillStyle = resto > 0.55 ? clarear(f.cor) : cor
        if (resto > 0.55 && !f.cintila) ctx.fillRect(x, y, 2, 2)
        else ctx.fillRect(x, y, 1, 1)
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
