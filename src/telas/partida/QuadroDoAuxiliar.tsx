// Pos-jogo: "O que o Auxiliar fez" (item 18 do teste dos amigos, 2026-12-29). Lista as decisoes automaticas
// do Auxiliar Tecnico (trocas de plano pelas regras, cansados, pendurados e machucados) para o tecnico conferir.
import { ArrowLeftRight, ClipboardList, Cross, HeartPulse, Square } from 'lucide-react'
import type { AcaoDoAuxiliar } from '../../lib/motor/tipos'

const ICONE: Record<AcaoDoAuxiliar['tipo'], typeof ClipboardList> = {
  plano: ArrowLeftRight,
  cansado: HeartPulse,
  amarelo: Square,
  lesao: Cross,
}

export function QuadroDoAuxiliar({ acoes }: { acoes: readonly AcaoDoAuxiliar[] }) {
  return (
    <section className="caixa-papel space-y-2 p-3 font-texto" aria-label="O que o Auxiliar fez">
      <p className="flex items-center gap-1 text-[14px] font-extrabold uppercase">
        <ClipboardList size={15} aria-hidden /> O que o Auxiliar fez
      </p>
      {acoes.length === 0 ? (
        <p className="text-[13px] text-apagado">Nenhuma regra da Prancheta disparou e ninguém saiu cansado, pendurado ou machucado.</p>
      ) : (
        <ol className="space-y-1 text-[13px]">
          {acoes.map((a, i) => {
            const Icone = ICONE[a.tipo]
            return (
              <li key={i} className="flex items-start gap-2 rounded-sm border-2 border-borda bg-papel px-2 py-1">
                <span className="titulo-pixel w-9 shrink-0 text-right text-[18px] leading-none text-ouro">{a.minuto}'</span>
                <Icone size={14} className={`mt-0.5 shrink-0 ${a.tipo === 'amarelo' ? 'fill-ouro-vivo text-ouro' : a.tipo === 'lesao' ? 'text-perigo' : 'text-gramado'}`} aria-hidden />
                <span>{a.texto[0].toUpperCase() + a.texto.slice(1)}.</span>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
