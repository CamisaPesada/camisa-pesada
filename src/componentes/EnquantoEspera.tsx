// Tela de espera com vida (pedido do dono em 2026-12-28, auditoria de experiencia): o Eurico vai
// trocando dicas do jogo enquanto o amigo nao chega, com atalhos para aproveitar o tempo.
import { ChevronRight, Lightbulb } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { dicasDaEspera, type LugarDaEspera } from '../lib/dicasDeEspera'
import { RetratoTutor } from './Tutor'

/** Troca de dica a cada 9 s (parada para quem prefere menos movimento: so pelo botao). */
const TROCA_MS = 9000

export function EnquantoEspera({ lugar, comeco = 0, atalhos }: { lugar: LugarDaEspera; comeco?: number; atalhos?: ReactNode }) {
  const dicas = dicasDaEspera(lugar)
  const [i, setI] = useState(() => Math.abs(comeco) % dicas.length)
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const t = window.setInterval(() => setI((x) => (x + 1) % dicas.length), TROCA_MS)
    return () => window.clearInterval(t)
  }, [dicas.length])
  return (
    <div className="space-y-2 border-t-4 border-sombra pt-2" aria-label="Enquanto espera">
      <p className="flex items-center gap-1 font-texto text-[12px] font-extrabold text-apagado">
        <Lightbulb size={12} aria-hidden /> Enquanto espera
      </p>
      <div className="flex items-start gap-3">
        <span className="shrink-0">
          <RetratoTutor escala={1} />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <p key={i} className="balao-pixel entrar-devagar font-texto text-[14px]">
            {dicas[i]}
          </p>
          <button type="button" className="flex items-center gap-0.5 font-texto text-[12px] font-bold text-celeste" onClick={() => setI((x) => (x + 1) % dicas.length)}>
            Outra dica <ChevronRight size={12} aria-hidden />
          </button>
        </div>
      </div>
      {atalhos && <div className="flex flex-wrap gap-2">{atalhos}</div>}
    </div>
  )
}
