// Explicacao longa que encolhe para o veterano (pedido do dono em 2026-12-28): nas primeiras vezes o
// texto aparece inteiro; depois de visto em 3 jogos (ou visitas) diferentes, vira um "Como funciona?"
// que abre ao toque. A decisao e tomada ao montar a tela (o texto nunca some na frente do tecnico).
import { CircleHelp } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useVeterano } from '../contexto/useMemoriaDaSede'

interface Props {
  /** Qual explicacao (uma contagem por explicacao). */
  chave: string
  /** A visita: o id do jogo ou da liga (rever o mesmo jogo nao conta de novo). */
  visita: string
  children: ReactNode
  className?: string
}

export function ComoFunciona({ chave, visita, children, className = '' }: Props) {
  const veterano = useVeterano(chave, visita)
  const [aberto, setAberto] = useState(false)
  if (!veterano || aberto) return <div className={className}>{children}</div>
  return (
    <button type="button" className={`flex items-center gap-1 font-texto text-[12px] font-bold text-apagado underline decoration-dotted ${className}`} onClick={() => setAberto(true)}>
      <CircleHelp size={12} aria-hidden /> Como funciona?
    </button>
  )
}
