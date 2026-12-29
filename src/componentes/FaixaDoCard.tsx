// Faixa colorida no alto dos cards da Sede (proposta de 2026-12-29 contra a pagina monotona): cada card
// ganha a sua cor e um icone num quadradinho, como a placa de um painel de RPG. So desenho.
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

export type CorDaFaixa = 'verde' | 'azul' | 'ouro' | 'vinho'

const COR: Readonly<Record<CorDaFaixa, { faixa: string; icone: string }>> = {
  verde: { faixa: 'bg-gramado-vivo/25', icone: 'bg-gramado-vivo text-sombra' },
  azul: { faixa: 'bg-celeste-vivo/25', icone: 'bg-celeste-vivo text-sombra' },
  ouro: { faixa: 'bg-ouro-vivo/30', icone: 'bg-ouro-vivo text-sombra' },
  vinho: { faixa: 'bg-rosa/15', icone: 'bg-rosa text-white' },
}

/** Vai como primeiro filho de uma `.caixa-rpg` (encosta nas bordas dela). */
export function FaixaDoCard({ icone: Icone, titulo, cor, extra }: { icone: LucideIcon; titulo: ReactNode; cor: CorDaFaixa; extra?: ReactNode }) {
  const c = COR[cor]
  return (
    <div className={`-mx-5 -mt-5 mb-4 flex flex-wrap items-center justify-between gap-2 border-b-4 border-sombra px-5 py-2 ${c.faixa}`}>
      <h3 className="titulo-pixel flex items-center gap-2 text-[22px] text-ouro">
        <span className={`flex h-7 w-7 items-center justify-center border-2 border-sombra shadow-[2px_2px_0_var(--sombra)] ${c.icone}`} aria-hidden>
          <Icone size={15} strokeWidth={3} />
        </span>
        {titulo}
      </h3>
      {extra}
    </div>
  )
}
