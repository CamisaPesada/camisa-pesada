// Tooltip numerico pixelado (aparece ao passar o mouse ou focar com o teclado).
import type { ReactNode } from 'react'

export function Dica({ texto, children, lado = 'baixo' }: { texto: ReactNode; children: ReactNode; lado?: 'baixo' | 'cima' }) {
  return (
    <span className="group relative inline-flex" tabIndex={0}>
      {children}
      <span
        role="tooltip"
        className={`pointer-events-none absolute left-1/2 z-40 hidden w-max max-w-[260px] -translate-x-1/2 border-4 border-sombra bg-papel px-3 py-2 text-left font-texto text-[14px] leading-tight text-tinta shadow-[4px_4px_0_var(--sombra)] group-hover:block group-focus:block ${
          lado === 'baixo' ? 'top-full mt-2' : 'bottom-full mb-2'
        }`}
      >
        {texto}
      </span>
    </span>
  )
}
