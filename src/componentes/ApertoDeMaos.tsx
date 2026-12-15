// Animacao em tela cheia do aperto de maos que sela o contrato do tecnico (pedido do dono em
// 2026-12-15). Toca uma vez, com som, e chama aoTerminar; um clique ou uma tecla pula. Quem
// prefere menos movimento no sistema ve o aperto ja fechado, parado, por um instante.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ALTURA_APERTO, LARGURA_APERTO, TEMPOS_APERTO, coresDoAperto, quadroDoAperto } from '../lib/apertoDeMaos'
import { INFO_ARQUETIPO } from '../lib/arquetipos'
import { som } from '../lib/som'
import type { Arquetipo, Uniforme } from '../tipos/dominio'

const prefereMenosMovimento = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Tempo parado na tela para quem prefere menos movimento. */
const PARADO_MS = 1800
/** A tela some nos ultimos instantes. */
const SAIDA = 0.4

/** Maior escala inteira que cabe na tela (Regra R1.2: nunca ampliar com borrao). */
function escalaQueCabe(): number {
  if (typeof window === 'undefined') return 4
  return Math.max(2, Math.floor(Math.min((window.innerWidth - 24) / LARGURA_APERTO, (window.innerHeight * 0.6) / ALTURA_APERTO)))
}

interface Props {
  arquetipo: Arquetipo
  uniforme: Pick<Uniforme, 'cores'>
  clubeNome: string
  aoTerminar: () => void
}

export function ApertoDeMaos({ arquetipo, uniforme, clubeNome, aoTerminar }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [escala] = useState(escalaQueCabe)
  const [parado] = useState(prefereMenosMovimento)
  const [assinado, setAssinado] = useState(parado)
  const [saindo, setSaindo] = useState(false)
  const cores = useMemo(() => coresDoAperto(arquetipo, uniforme), [arquetipo, uniforme])
  // aoTerminar so uma vez (o clique para pular e o fim da animacao podem chegar juntos)
  const terminou = useRef(false)
  const terminar = useRef(aoTerminar)
  useEffect(() => {
    terminar.current = aoTerminar
  }, [aoTerminar])
  const fechar = useCallback(() => {
    if (terminou.current) return
    terminou.current = true
    terminar.current()
  }, [])

  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    ctx.imageSmoothingEnabled = false
    const desenhar = (t: number) => ctx.putImageData(new ImageData(quadroDoAperto(t, cores), LARGURA_APERTO, ALTURA_APERTO), 0, 0)
    if (parado) {
      desenhar(TEMPOS_APERTO.balanco + 0.5)
      som.confirmar()
      const id = window.setTimeout(fechar, PARADO_MS)
      return () => window.clearTimeout(id)
    }
    som.aperto()
    const inicio = performance.now()
    let quadro = 0
    let viuAssinado = false
    let viuSaida = false
    const passo = (agora: number) => {
      const t = (agora - inicio) / 1000
      desenhar(Math.min(t, TEMPOS_APERTO.total))
      if (!viuAssinado && t >= TEMPOS_APERTO.balanco) {
        viuAssinado = true
        setAssinado(true)
      }
      if (!viuSaida && t >= TEMPOS_APERTO.total - SAIDA) {
        viuSaida = true
        setSaindo(true)
      }
      if (t >= TEMPOS_APERTO.total) return fechar()
      quadro = requestAnimationFrame(passo)
    }
    quadro = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(quadro)
  }, [cores, parado, fechar])

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === 'Escape' || e.key === ' ') fechar()
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [fechar])

  const info = INFO_ARQUETIPO[arquetipo]
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Aperto de mãos: contrato assinado"
      className={`fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center gap-5 bg-[rgba(12,10,26,0.88)] px-3 transition-opacity duration-300 ${
        saindo ? 'opacity-0' : 'opacity-100'
      }`}
      onClick={fechar}
    >
      <canvas
        ref={ref}
        width={LARGURA_APERTO}
        height={ALTURA_APERTO}
        className="border-4 border-[#f8d030] shadow-[6px_6px_0_#000]"
        style={{ width: LARGURA_APERTO * escala, height: ALTURA_APERTO * escala, imageRendering: 'pixelated' }}
        role="img"
        aria-label={`O ${clubeNome} e ${info.nome} apertam as mãos`}
      />
      <div className="min-h-[96px] text-center" aria-live="polite">
        {assinado && (
          <div className="entrar-pixel">
            <p className="titulo-pixel text-[44px] leading-none text-[#f8d030] sm:text-[60px]">Contrato assinado!</p>
            <p className="mt-2 font-texto text-[17px] font-bold text-[#f4f4fa]">
              {info.nome} é o novo técnico do {clubeNome}.
            </p>
          </div>
        )}
      </div>
      <p className="font-texto text-[13px] text-[#b8b8d0]">Toque para continuar</p>
    </div>
  )
}
