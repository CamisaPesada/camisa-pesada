// Passo 8 da Forja: os 4 Contratos de Tecnico (opcao C escolhida pelo dono em 2026-12-15).
// Clicar escolhe o contrato (assinatura e carimbo aparecem nele); o aperto de maos que sela o
// contrato toca ao fundar o clube. Depois de assinado, o arquetipo e definitivo.
import { ContratoTecnico } from '../../componentes/ContratoTecnico'
import { LISTA_ARQUETIPOS } from '../../lib/arquetipos'
import { som } from '../../lib/som'
import type { Arquetipo } from '../../tipos/dominio'

interface Props {
  escolhido: Arquetipo | null
  /** Arquetipo ja gravado no banco: os outros contratos ficam fechados. */
  assinado: Arquetipo | null
  assinatura: string
  aoEscolher: (arquetipo: Arquetipo) => void
}

export function PassoArquetipo({ escolhido, assinado, assinatura, aoEscolher }: Props) {
  if (assinado) {
    return (
      <div className="space-y-3">
        <div className="max-w-xl">
          <ContratoTecnico arquetipo={assinado} escolhido assinatura={assinatura} />
        </div>
        <p className="font-texto text-[14px] font-bold text-apagado">Contrato assinado: o arquétipo é definitivo.</p>
      </div>
    )
  }
  return (
    <div className="space-y-3">
      <div className="grid gap-4 md:grid-cols-2" role="group" aria-label="Contratos de técnico">
        {LISTA_ARQUETIPOS.map((a) => (
          <ContratoTecnico
            key={a}
            arquetipo={a}
            escolhido={a === escolhido}
            assinatura={a === escolhido ? assinatura : null}
            aoEscolher={() => {
              som.clique()
              aoEscolher(a)
            }}
          />
        ))}
      </div>
      <p className="font-texto text-[14px] font-bold text-perigo">
        {escolhido ? 'Atenção: depois de fundar o clube, o arquétipo não muda mais.' : 'Escolha um dos 4 contratos para fundar o clube.'}
      </p>
    </div>
  )
}
