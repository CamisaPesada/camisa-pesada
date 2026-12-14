// Botao discreto que alterna Modo Dia / Modo Noite (decisao do dono em 2026-12-14).
import { Moon, Sun } from 'lucide-react'
import { useJogo } from '../contexto/useJogo'

export function BotaoTema({ className = '' }: { className?: string }) {
  const { tema, alternarTema } = useJogo()
  const noite = tema === 'noite'
  const texto = noite ? 'Voltar ao Modo Dia' : 'Ligar Modo Noite'
  return (
    <button
      type="button"
      className={`botao-pixel fantasma !px-2 !py-1 ${className}`}
      onClick={alternarTema}
      aria-label="Modo Noite"
      aria-pressed={noite}
      title={texto}
    >
      {noite ? <Sun size={16} strokeWidth={3} /> : <Moon size={16} strokeWidth={3} />}
    </button>
  )
}
