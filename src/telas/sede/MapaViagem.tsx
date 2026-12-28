// Mapa da viagem do pre-jogo (Secao 7.5), no estilo de mapa de fases 16-bit (pedido do dono em
// 2026-12-25): letreiro "Rumo a ..." no alto, rota de estrada ou de voo, e o veiculo que anda da sede
// do visitante ate o estadio quando o transporte muda (ou no botao "Ver a viagem").
import { Play } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { CanvasPixel } from '../../componentes/CanvasPixel'
import { MAPA_ALTURA, MAPA_LARGURA, desenharMapaViagem, rotaDaViagem, type VeiculoNoMapa } from '../../lib/mapaBrasil'

interface Ponto {
  lat: number
  lng: number
  cidade: string
}

interface Props {
  de: Ponto
  para: Ponto & { nomeEstadio: string }
  km: number
  veiculo: VeiculoNoMapa
  /** Nome do transporte no letreiro ("Ônibus interestadual"...). */
  nomeTransporte: string
  /** Cor da bandeira na saida (camisa de quem viaja). */
  corDoClube: string
}

const DURACAO_MS = 2400
/** Quadros por segundo da animacao: poucos, para andar "aos pulinhos" como um jogo 16-bit. */
const QUADRO_MS = 50

const semMovimento = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Onde o veiculo para: um pouco antes do estadio, para os dois aparecerem. */
function pontoDeChegada(pontosNaRota: number): number {
  return pontosNaRota <= 1 ? 1 : Math.max(0.5, 1 - 10 / pontosNaRota)
}

export function MapaViagem({ de, para, km, veiculo, nomeTransporte, corDoClube }: Props) {
  const tamanhoDaRota = useMemo(() => rotaDaViagem(de, para, veiculo).length, [de, para, veiculo])
  const chegada = pontoDeChegada(tamanhoDaRota)
  // Cada viagem pedida soma 1 em `pedido`; ela termina quando `concluido` alcanca o pedido
  const [pedido, setPedido] = useState(0)
  const [concluido, setConcluido] = useState(0)
  const [t, setT] = useState(0)

  // Trocar o transporte ja e uma viagem nova (a primeira abertura nao anima)
  const [ultimoVeiculo, setUltimoVeiculo] = useState(veiculo)
  if (ultimoVeiculo !== veiculo) {
    setUltimoVeiculo(veiculo)
    if (!semMovimento()) {
      setT(0)
      setPedido((p) => p + 1)
    }
  }

  useEffect(() => {
    if (pedido === 0) return
    const inicio = performance.now()
    let quadro = 0
    const id = window.setInterval(() => {
      quadro += 1
      const fracao = Math.min(1, (performance.now() - inicio) / DURACAO_MS)
      // Sai devagar, embala no meio e chega freando
      const suave = fracao < 0.5 ? 2 * fracao * fracao : 1 - (-2 * fracao + 2) ** 2 / 2
      setT(suave * chegada)
      if (fracao >= 1 || quadro > 400) {
        window.clearInterval(id)
        setConcluido(pedido)
      }
    }, QUADRO_MS)
    return () => window.clearInterval(id)
  }, [pedido, chegada])

  const andando = concluido !== pedido
  const pixels = useMemo(() => desenharMapaViagem(de, para, veiculo, andando ? t : chegada, corDoClube), [de, para, veiculo, andando, t, chegada, corDoClube])

  return (
    <figure className="@container relative mx-auto w-full max-w-[576px] border-4 border-sombra shadow-[4px_4px_0_var(--sombra)]">
      <CanvasPixel largura={MAPA_LARGURA} altura={MAPA_ALTURA} pixels={pixels} escala={4} fluido className="block w-full" titulo={`Rota de ${de.cidade} até ${para.cidade}, ${km} km de ${nomeTransporte.toLowerCase()}`} />
      {/* Letreiro de fase, por cima do mar do alto */}
      <figcaption className="pointer-events-none absolute inset-x-[8%] top-[3%] border-4 border-ouro-vivo bg-[#0c1438] px-2 py-1 text-center shadow-[3px_3px_0_#000]">
        <span className="titulo-pixel block truncate text-[clamp(16px,6cqw,32px)] leading-none text-white">RUMO A {para.cidade.toUpperCase()}</span>
        <span className="titulo-pixel block truncate text-[clamp(12px,3.6cqw,20px)] leading-tight text-ouro-vivo">
          {km} KM • {nomeTransporte.toUpperCase()}
        </span>
      </figcaption>
      <div className="flex items-center justify-between gap-2 border-t-4 border-sombra bg-papel px-2 py-1.5">
        <span className="min-w-0 truncate font-texto text-[12px] font-bold text-tinta">
          {de.cidade} → {para.nomeEstadio}
        </span>
        <button
          type="button"
          className="chip-pixel flex shrink-0 items-center gap-1 whitespace-nowrap !text-[12px]"
          disabled={andando}
          onClick={() => {
            setT(0)
            setPedido((p) => p + 1)
          }}
          aria-label="Ver a viagem no mapa"
        >
          <Play size={12} /> {andando ? 'Viajando...' : 'Ver a viagem'}
        </button>
      </div>
    </figure>
  )
}
