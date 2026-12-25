// Dado da mesa (pedido do dono em 2026-12-25: "jogo com ideia de sessao de RPG"): o d100 que decidiu um
// sorteio aparece rolando na tela e para no numero de verdade (o mesmo da seed; nada muda no jogo).
// Desenho em pixel art de um dado de RPG (o hexagono com a face do meio), vermelho com numero branco,
// igual no Modo Dia e no Modo Noite. Quem acerta a faixa ganha a borda dourada.
import { useEffect, useState } from 'react'
import { acertou, type RolagemD100 } from '../lib/motor/eventosEspeciais'
import { som } from '../lib/som'

const QUADROS = 9
const MS_QUADRO = 70

const semMovimento = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

interface Props {
  rolagem: RolagemD100
  /** Rola ao aparecer (com o som do dado); sem isto o dado ja aparece parado no numero. */
  rolar?: boolean
  /** Lado do dado em px. */
  tamanho?: number
}

export function DadoD100({ rolagem, rolar = false, tamanho = 44 }: Props) {
  // Decidido uma vez, ao aparecer: o efeito nao pode depender do quadro que o proprio intervalo muda
  // (a dependencia virava no 1o tique, o React limpava o efeito e o dado parava no 2o quadro)
  const [vaiRolar] = useState(() => rolar && !semMovimento())
  const [quadro, setQuadro] = useState(vaiRolar ? 0 : QUADROS)
  useEffect(() => {
    if (!vaiRolar) return
    som.dado()
    let q = 0
    const id = window.setInterval(() => {
      q += 1
      setQuadro(q)
      if (q >= QUADROS) window.clearInterval(id)
    }, MS_QUADRO)
    return () => window.clearInterval(id)
  }, [vaiRolar])
  const rolando = quadro < QUADROS
  // Numeros de passagem enquanto rola: so desenho (fixos pelo resultado, sem sorteio novo)
  const mostrado = rolando ? ((rolagem.valor * 37 + quadro * 53) % 100) + 1 : rolagem.valor
  const ok = acertou(rolagem)
  return (
    <span
      className={`relative inline-grid shrink-0 place-items-center ${rolando ? 'dado-rolando' : 'dado-parou'}`}
      style={{ width: tamanho, height: tamanho * 1.1 }}
      role="img"
      aria-label={`Dado d100: ${rolagem.valor} (faixa de ${rolagem.de} a ${rolagem.ate})`}
    >
      <svg viewBox="0 0 40 44" width={tamanho} height={tamanho * 1.1} shapeRendering="crispEdges" aria-hidden className="absolute inset-0">
        {/* Borda dourada de acerto por fora do contorno */}
        {!rolando && ok && <polygon points="20,0 39.5,11 39.5,33 20,44 0.5,33 0.5,11" fill="#ffd84a" />}
        <polygon points="20,2 37.5,12 37.5,32 20,42 2.5,32 2.5,12" fill="#0b0b0b" />
        <polygon points="20,4.5 35.5,13.2 20,10.5" fill="#d9483a" />
        <polygon points="20,4.5 4.5,13.2 20,10.5" fill="#b8322a" />
        <polygon points="35.5,13.2 35.5,30.8 32,30.5 20,10.5" fill="#8e2219" />
        <polygon points="4.5,13.2 4.5,30.8 8,30.5 20,10.5" fill="#a82c22" />
        <polygon points="8,31.6 32,31.6 20,39.6" fill="#7a1c14" />
        <polygon points="20,11.6 31.2,30.4 8.8,30.4" fill="#e85a46" />
        <polygon points="20,11.6 22,15 18,15" fill="#ff8a73" />
      </svg>
      <span className="titulo-pixel relative leading-none text-white drop-shadow-[1px_1px_0_#000]" style={{ fontSize: tamanho * (mostrado === 100 ? 0.32 : 0.4), marginTop: tamanho * 0.22 }}>
        {mostrado}
      </span>
    </span>
  )
}

/** Dado + a frase da mesa ("Saiu 27: o evento sai com 1 a 33"). */
export function RolagemNaMesa({ rolagem, rolar = false, texto, tamanho = 36 }: Props & { texto: string }) {
  const ok = acertou(rolagem)
  return (
    <span className="inline-flex items-center gap-2 font-texto text-[13px]">
      <DadoD100 rolagem={rolagem} rolar={rolar} tamanho={tamanho} />
      <span>
        <span className={`font-extrabold ${ok ? 'text-gramado' : 'text-apagado'}`}>d100: {rolagem.valor}</span> {texto}
      </span>
    </span>
  )
}
