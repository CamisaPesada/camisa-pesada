// Campo ao vivo: anima jogadores e bola entre um minuto e o seguinte (interpolacao no ritmo do relogio).
import { useEffect, useRef, type ReactNode } from 'react'
import { ALTURA_CAMPO_TELA, LARGURA_CAMPO_TELA, desenharPartida, type CenarioPartida, type JogadorNaTela } from '../../lib/desenhoPartida'
import type { Ponto } from '../../lib/motor/tipos'

interface Props {
  cenario: CenarioPartida
  jogadores: readonly JogadorNaTela[]
  bola: Ponto
  /** Duracao da animacao ate a proxima posicao (o tique do relogio). */
  ms: number
  rotulo: string
  children?: ReactNode
}

interface Quadro {
  jogadores: Map<string, JogadorNaTela>
  bola: Ponto
}

const mistura = (a: number, b: number, t: number) => a + (b - a) * t

export function CampoPartida({ cenario, jogadores, bola, ms, rotulo, children }: Props) {
  const tela = useRef<HTMLCanvasElement>(null)
  const de = useRef<Quadro | null>(null)
  const para = useRef<Quadro>({ jogadores: new Map(), bola })
  const inicio = useRef(0)
  const duracao = useRef(ms)

  // Nova posicao: a animacao parte de onde o desenho esta agora
  useEffect(() => {
    const agora = performance.now()
    const atual = para.current
    const t = Math.min(1, (agora - inicio.current) / Math.max(1, duracao.current))
    if (de.current) {
      const meio = new Map<string, JogadorNaTela>()
      for (const [id, j] of atual.jogadores) {
        const a = de.current.jogadores.get(id) ?? j
        meio.set(id, { ...j, x: mistura(a.x, j.x, t), y: mistura(a.y, j.y, t) })
      }
      de.current = { jogadores: meio, bola: { x: mistura(de.current.bola.x, atual.bola.x, t), y: mistura(de.current.bola.y, atual.bola.y, t) } }
    } else {
      de.current = { jogadores: new Map(jogadores.map((j) => [j.id, j])), bola }
    }
    para.current = { jogadores: new Map(jogadores.map((j) => [j.id, j])), bola }
    inicio.current = agora
    duracao.current = ms * 0.9
  }, [jogadores, bola, ms])

  useEffect(() => {
    const c = tela.current?.getContext('2d')
    if (!c) return
    let id = 0
    const quadro = (agora: number) => {
      const t = Math.min(1, (agora - inicio.current) / Math.max(1, duracao.current))
      const suave = t * t * (3 - 2 * t)
      const origem = de.current ?? para.current
      const destino = para.current
      const lista: JogadorNaTela[] = []
      for (const [idJ, j] of destino.jogadores) {
        const a = origem.jogadores.get(idJ) ?? j
        lista.push({ ...j, x: mistura(a.x, j.x, suave), y: mistura(a.y, j.y, suave) })
      }
      const b = { x: mistura(origem.bola.x, destino.bola.x, suave), y: mistura(origem.bola.y, destino.bola.y, suave) }
      // A bola sobe no meio do caminho quando anda muito (lancamento, cruzamento, chute)
      const distancia = Math.hypot(destino.bola.x - origem.bola.x, destino.bola.y - origem.bola.y)
      const altura = distancia > 18 ? Math.sin(Math.PI * suave) * Math.min(7, distancia / 8) : 0
      desenharPartida(c, cenario, lista, b, Math.round(altura), agora)
      id = requestAnimationFrame(quadro)
    }
    id = requestAnimationFrame(quadro)
    return () => cancelAnimationFrame(id)
  }, [cenario])

  return (
    <div className="relative w-full border-4 border-sombra bg-sombra">
      <canvas
        ref={tela}
        width={LARGURA_CAMPO_TELA}
        height={ALTURA_CAMPO_TELA}
        className="block h-auto w-full"
        style={{ imageRendering: 'pixelated' }}
        role="img"
        aria-label={rotulo}
      />
      {children}
    </div>
  )
}
