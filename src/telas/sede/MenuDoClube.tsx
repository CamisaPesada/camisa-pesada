// Menu do clube na barra de cima da Sede (item 42 do teste dos amigos, 2026-12-29): o Lobby da liga
// (vagas, convite e Sair da liga), o Manual do Cartola e Minhas ligas num lugar so, em qualquer aba.
import { BookOpen, DoorOpen, Home, Menu } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useJogo } from '../../contexto/useJogo'
import { navegar } from '../../lib/rota'
import { som } from '../../lib/som'

export function MenuDoClube({ ligaId }: { ligaId: string }) {
  const { abrirManual } = useJogo()
  const [aberto, setAberto] = useState(false)
  const caixa = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!aberto) return
    const fora = (e: PointerEvent) => {
      if (caixa.current && !caixa.current.contains(e.target as Node)) setAberto(false)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAberto(false)
    }
    document.addEventListener('pointerdown', fora)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', fora)
      document.removeEventListener('keydown', esc)
    }
  }, [aberto])
  const item = (rotulo: string, Icone: typeof Home, acao: () => void) => (
    <button
      type="button"
      role="menuitem"
      className="flex w-full items-center gap-2 px-3 py-2 text-left font-texto text-[14px] font-extrabold hover:bg-painel-2 focus-visible:bg-painel-2"
      onClick={() => {
        som.clique()
        setAberto(false)
        acao()
      }}
    >
      <Icone size={15} strokeWidth={3} aria-hidden /> {rotulo}
    </button>
  )
  return (
    <div ref={caixa} className="relative">
      <button
        type="button"
        className="botao-pixel fantasma !px-2 !py-1"
        aria-haspopup="menu"
        aria-expanded={aberto}
        aria-label="Menu do clube"
        title="Menu do clube: Lobby, Manual e Minhas ligas"
        onClick={() => setAberto(!aberto)}
      >
        <Menu size={16} strokeWidth={3} />
      </button>
      {aberto && (
        <div role="menu" aria-label="Menu do clube" className="absolute right-0 top-full z-40 mt-1 w-52 border-4 border-sombra bg-painel shadow-[4px_4px_0_var(--sombra)]">
          {item('Lobby da liga', DoorOpen, () => navegar({ tela: 'lobby', ligaId, aba: 'vagas' }))}
          {item('Manual do Cartola', BookOpen, abrirManual)}
          {item('Minhas ligas', Home, () => navegar({ tela: 'entrada' }))}
        </div>
      )}
    </div>
  )
}
