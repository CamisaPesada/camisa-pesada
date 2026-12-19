// Transmissao ao vivo: a cena 2.5D (Three.js, carregada so quando a partida abre) desenha cada quadro
// da coreografia. Sem WebGL (ou se o contexto cair), o mesmo quadro aparece no campo 2D de reserva.
import { useEffect, useRef, useState, type MutableRefObject, type ReactNode } from 'react'
import { ALTURA_CAMPO_TELA, LARGURA_CAMPO_TELA, desenharPartida, quadroNoCampo2D, type CenarioPartida } from '../../lib/desenhoPartida'
import type { ModoCamera } from '../../lib/transmissao/cameras'
import type { ConfigCena } from '../../lib/transmissao/cena'
import type { QuadroTransmissao } from '../../lib/transmissao/coreografia'
import { webglDisponivel } from '../../lib/transmissao/webgl'

interface Props {
  config: ConfigCena
  cenario2D: CenarioPartida
  camera: ModoCamera
  desenhoRef: MutableRefObject<((q: QuadroTransmissao, dt: number) => void) | null>
  rotulo: string
  children?: ReactNode
}

export function TransmissaoAoVivo({ config, cenario2D, camera, desenhoRef, rotulo, children }: Props) {
  const caixa = useRef<HTMLDivElement>(null)
  const gl = useRef<HTMLCanvasElement>(null)
  const sobre = useRef<HTMLCanvasElement>(null)
  const plano = useRef<HTMLCanvasElement>(null)
  const [modo2D, setModo2D] = useState(() => !webglDisponivel())
  const cameraAtual = useRef(camera)
  useEffect(() => {
    cameraAtual.current = camera
  })

  // Cena 3D
  useEffect(() => {
    if (modo2D) return
    let ativo = true
    let obs: ResizeObserver | null = null
    let destruir: (() => void) | null = null
    const perdeu = (e: Event) => {
      e.preventDefault()
      setModo2D(true)
    }
    const canvas = gl.current
    canvas?.addEventListener('webglcontextlost', perdeu)
    import('../../lib/transmissao/cena')
      .then(({ CenaTransmissao }) => {
        const c = gl.current
        const s = sobre.current
        const div = caixa.current
        if (!ativo || !c || !s || !div) return
        let cena: InstanceType<typeof CenaTransmissao>
        try {
          cena = new CenaTransmissao(c, s, config)
        } catch {
          setModo2D(true)
          return
        }
        const medir = () => {
          const r = div.getBoundingClientRect()
          cena.redimensionar(r.width, r.height, window.devicePixelRatio || 1)
        }
        medir()
        obs = new ResizeObserver(medir)
        obs.observe(div)
        let quadros = 0
        desenhoRef.current = (q, dt) => {
          cena.desenhar(q, cameraAtual.current, dt)
          quadros++
          if (quadros % 30 === 1) div.dataset.quadros = String(quadros)
        }
        destruir = () => cena.destruir()
      })
      .catch(() => {
        if (ativo) setModo2D(true)
      })
    return () => {
      ativo = false
      canvas?.removeEventListener('webglcontextlost', perdeu)
      obs?.disconnect()
      desenhoRef.current = null
      destruir?.()
    }
  }, [config, desenhoRef, modo2D])

  // Campo 2D de reserva
  useEffect(() => {
    if (!modo2D) return
    const ctx = plano.current?.getContext('2d')
    const div = caixa.current
    if (!ctx || !div) return
    let quadros = 0
    desenhoRef.current = (q) => {
      const c = quadroNoCampo2D(q)
      desenharPartida(ctx, cenario2D, c.jogadores, c.bola, c.alturaBola, performance.now())
      quadros++
      if (quadros % 30 === 1) div.dataset.quadros = String(quadros)
    }
    return () => {
      desenhoRef.current = null
    }
  }, [modo2D, cenario2D, desenhoRef])

  return (
    <div
      ref={caixa}
      className="relative aspect-[4/3] w-full overflow-hidden border-4 border-sombra bg-sombra sm:aspect-[16/9]"
      role="img"
      aria-label={rotulo}
      data-transmissao={modo2D ? '2d' : '3d'}
    >
      {modo2D ? (
        <canvas ref={plano} width={LARGURA_CAMPO_TELA} height={ALTURA_CAMPO_TELA} className="block h-full w-full" style={{ imageRendering: 'pixelated' }} />
      ) : (
        <>
          <canvas ref={gl} className="absolute inset-0 block h-full w-full" style={{ imageRendering: 'pixelated' }} />
          <canvas ref={sobre} className="pointer-events-none absolute inset-0 block h-full w-full" />
        </>
      )}
      {children}
    </div>
  )
}
