// Selo da competicao (item 40 do teste dos amigos em 2026-12-29): nome do torneio na cor dele, a fase/rodada
// e o formato do confronto, no card do proximo jogo e no placar da partida.
import { Trophy } from 'lucide-react'
import { seloDoRotulo } from '../lib/seloCompeticao'

export function SeloCompeticao({ rotulo, formato = null, pequeno = false }: { rotulo: string; formato?: string | null; pequeno?: boolean }) {
  const { estilo, detalhe } = seloDoRotulo(rotulo)
  const partes = [detalhe, formato].filter(Boolean).join(' • ')
  return (
    <span
      className={`inline-flex max-w-full items-center gap-1.5 border-2 font-texto font-extrabold leading-tight ${pequeno ? 'px-1.5 py-0 text-[11px]' : 'px-2 py-0.5 text-[13px]'}`}
      style={{ background: estilo.fundo, color: estilo.tinta, borderColor: estilo.borda, boxShadow: `2px 2px 0 ${estilo.borda}` }}
      aria-label={`${estilo.nome}${partes ? ` • ${partes}` : ''}`}
    >
      <Trophy size={pequeno ? 11 : 13} strokeWidth={3} aria-hidden />
      <span className="titulo-pixel shrink-0 tracking-wide" style={{ fontSize: pequeno ? 14 : 17 }}>
        {estilo.nome}
      </span>
      {partes && <span className="truncate opacity-95">• {partes}</span>}
    </span>
  )
}
