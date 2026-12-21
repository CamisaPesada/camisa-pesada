// Transmissao ao vivo: a cena 2.5D (Three.js, carregada so quando a partida abre) desenha cada quadro
// da coreografia. Sem WebGL (ou se o contexto cair), o mesmo quadro aparece no campo 2D de reserva.
import { useEffect, useRef, useState, type MutableRefObject, type ReactNode } from 'react'
import { ALTURA_CAMPO_TELA, LARGURA_CAMPO_TELA, desenharPartida, paraTela, quadroNoCampo2D, type CenarioPartida } from '../../lib/desenhoPartida'
import type { ModoCamera } from '../../lib/transmissao/cameras'
import type { ConfigCena } from '../../lib/transmissao/cena'
import type { QuadroTransmissao } from '../../lib/transmissao/coreografia'
import { webglDisponivel } from '../../lib/transmissao/webgl'
import { criarTorcidaAmbiente } from '../../lib/som'
import { perigoDoQuadro } from '../../lib/transmissao/perigo'
import { PROPORCAO_RADAR, desenharRadar, type CoresRadar } from '../../lib/transmissao/radar'
import { CamadaEspecial, type EfeitoVisualEspecial } from '../../lib/transmissao/camadaEspecial'

interface Props {
  config: ConfigCena
  cenario2D: CenarioPartida
  camera: ModoCamera
  desenhoRef: MutableRefObject<((q: QuadroTransmissao, dt: number) => void) | null>
  rotulo: string
  /** Radar no rodape (campo inteiro visto de cima); null esconde. */
  radar: CoresRadar | null
  /** Jogador que o tecnico quer achar em campo (anel, seta e destaque no radar). */
  destaque: string | null
  /** Evento Aleatorio de Partida na tela (fumaca, apagao, caramelo, Bubassauro); null = nenhum. */
  especial?: EfeitoVisualEspecial | null
  children?: ReactNode
}

/** Desenha o radar no canvas pequeno, acertando a resolucao ao tamanho na tela. */
function pintarRadar(canvas: HTMLCanvasElement | null, q: QuadroTransmissao, cores: CoresRadar | null, destaque: string | null) {
  if (!canvas || !cores) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const w = Math.max(1, Math.round(canvas.clientWidth * dpr))
  const h = Math.max(1, Math.round(canvas.clientHeight * dpr))
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
  desenharRadar(ctx, q, cores, w, h, destaque)
}

export function TransmissaoAoVivo({ config, cenario2D, camera, desenhoRef, rotulo, radar, destaque, especial = null, children }: Props) {
  const caixa = useRef<HTMLDivElement>(null)
  const gl = useRef<HTMLCanvasElement>(null)
  const sobre = useRef<HTMLCanvasElement>(null)
  const plano = useRef<HTMLCanvasElement>(null)
  const radarTela = useRef<HTMLCanvasElement>(null)
  const [modo2D, setModo2D] = useState(() => !webglDisponivel())
  const cameraAtual = useRef(camera)
  const radarAtual = useRef(radar)
  const destaqueAtual = useRef(destaque)
  const especialAtual = useRef(especial)
  const somRef = useRef<((q: QuadroTransmissao, dt: number) => void) | null>(null)
  useEffect(() => {
    cameraAtual.current = camera
    radarAtual.current = radar
    destaqueAtual.current = destaque
    especialAtual.current = especial
  })

  // Som da arquibancada: murmurio continuo que cresce quando a bola chega perto do gol (publico pelo estadio)
  useEffect(() => {
    const torcida = criarTorcidaAmbiente(config.estadio.arquibancada / 5)
    let n = 0
    somRef.current = (q, dt) => {
      if (n++ % 6 === 0) torcida.intensidade(dt > 0 ? perigoDoQuadro(q) : 0)
    }
    return () => {
      somRef.current = null
      torcida.parar()
    }
  }, [config.estadio.arquibancada])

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
          cena.destacar(destaqueAtual.current)
          cena.efeitoEspecial(especialAtual.current)
          cena.desenhar(q, cameraAtual.current, dt)
          pintarRadar(radarTela.current, q, radarAtual.current, destaqueAtual.current)
          somRef.current?.(q, dt)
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
    // Mesma camada dos eventos especiais da cena 3D, vista de cima
    const camada = new CamadaEspecial()
    const proj = (x: number, _y: number, z: number) => ({ ...paraTela({ x: (z / 68) * 100, y: (x / 105) * 100 }), visivel: true })
    desenhoRef.current = (quadro, dt) => {
      somRef.current?.(quadro, dt)
      camada.definir(especialAtual.current)
      camada.atualizar(dt)
      const q = camada.ajustarQuadro(quadro)
      const c = quadroNoCampo2D(q)
      desenharPartida(ctx, cenario2D, c.jogadores, c.bola, c.alturaBola, performance.now())
      camada.desenhar(ctx, proj, LARGURA_CAMPO_TELA, ALTURA_CAMPO_TELA, 1, q)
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
          {radar && camera !== 'tatica' && (
            <canvas
              ref={radarTela}
              className="pointer-events-none absolute left-1 top-1 block w-[30%] opacity-90 sm:w-[20%]"
              style={{ aspectRatio: String(PROPORCAO_RADAR) }}
              aria-hidden
              data-radar
            />
          )}
        </>
      )}
      {children}
    </div>
  )
}
