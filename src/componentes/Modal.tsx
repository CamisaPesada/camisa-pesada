import { X } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'

interface Props {
  aberto: boolean
  titulo: string
  aoFechar: () => void
  children: ReactNode
  largura?: 'md' | 'lg' | 'xl'
}

const LARGURAS = { md: 'max-w-lg', lg: 'max-w-3xl', xl: 'max-w-6xl' }

export function Modal({ aberto, titulo, aoFechar, children, largura = 'md' }: Props) {
  useEffect(() => {
    if (!aberto) return
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') aoFechar()
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [aberto, aoFechar])

  if (!aberto) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4 pt-10"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) aoFechar()
      }}
    >
      <div role="dialog" aria-modal="true" aria-label={titulo} className={`caixa-rpg entrar-pixel w-full ${LARGURAS[largura]}`}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="titulo-pixel text-[30px] text-ouro">{titulo}</h2>
          <button type="button" className="botao-pixel fantasma !px-2 !py-1" onClick={aoFechar} aria-label="Fechar">
            <X size={16} strokeWidth={3} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
