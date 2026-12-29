// Radar 2D de posicionamento (Stats ao Vivo): onde cada jogador jogou de verdade, pela media das posicoes
// da transmissao. Mostra ao tecnico se a tatica pedida esta aparecendo em campo (linha alta, ponta aberta...).
import { useEffect, useRef } from 'react'
import type { Lado } from '../../lib/motor/tipos'
import { PROPORCAO_RADAR, desenharCampoRadar, type PosicaoMedia } from '../../lib/transmissao/radar'
import { COMPRIMENTO, LARGURA } from '../../lib/transmissao/geometria'

interface Props {
  medias: readonly PosicaoMedia[]
  cores: readonly [string, string]
  siglas: readonly [string, string]
  nomes: ReadonlyMap<string, string>
  humano: Lado
}

const LARGURA_RADAR = 420

export function RadarPosicionamento({ medias, cores, siglas, nomes, humano }: Props) {
  const tela = useRef<HTMLCanvasElement>(null)
  const altura = Math.round(LARGURA_RADAR / PROPORCAO_RADAR)

  useEffect(() => {
    const ctx = tela.current?.getContext('2d')
    if (!ctx) return
    const w = LARGURA_RADAR * 2
    const h = altura * 2
    ctx.clearRect(0, 0, w, h)
    desenharCampoRadar(ctx, 0, 0, w, h)
    const sx = w / COMPRIMENTO
    const sz = h / LARGURA
    // Quem jogou pouco (entrou agora) fica mais apagado
    const maximo = Math.max(1, ...medias.map((m) => m.segundos))
    const ordem = [...medias].sort((a, b) => (a.time === humano ? 1 : 0) - (b.time === humano ? 1 : 0))
    ctx.font = '700 20px Nunito, sans-serif'
    ctx.textAlign = 'center'
    for (const m of ordem) {
      const x = m.x * sx
      const y = m.z * sz
      ctx.globalAlpha = 0.45 + 0.55 * Math.min(1, m.segundos / maximo)
      ctx.beginPath()
      ctx.arc(x, y, 12, 0, Math.PI * 2)
      ctx.fillStyle = cores[m.time]
      ctx.fill()
      ctx.lineWidth = 4
      ctx.strokeStyle = m.time === humano ? '#ffffff' : '#111111'
      ctx.stroke()
      if (m.time === humano) {
        const nome = (nomes.get(m.id) ?? '').split(' ').slice(-1)[0].slice(0, 10)
        ctx.lineWidth = 5
        ctx.strokeStyle = '#111111'
        ctx.strokeText(nome, x, y - 18)
        ctx.fillStyle = '#ffffff'
        ctx.fillText(nome, x, y - 18)
      }
    }
    ctx.globalAlpha = 1
  }, [medias, cores, nomes, humano, altura])

  return (
    <figure className="space-y-1">
      <canvas
        ref={tela}
        width={LARGURA_RADAR * 2}
        height={altura * 2}
        className="block w-full border-4 border-sombra"
        role="img"
        aria-label={`Radar de posicionamento: posição média de cada jogador. ${siglas[0]} ataca para a direita (como no 1º tempo).`}
      />
      <figcaption className="font-texto text-[12px] text-tinta">
        Posição média de cada jogador desde o apito (o seu time com nome e borda branca). {siglas[0]} ataca para a direita (como no 1º tempo) →
      </figcaption>
    </figure>
  )
}
