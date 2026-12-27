// Vai e vem da IA: os negocios entre clubes da IA depois de cada rodada (lib/mercadoIA.ts).
import { ArrowRight, Repeat } from 'lucide-react'
import { useEffect, useState } from 'react'
import { EscudoPixel } from '../../../componentes/EscudoPixel'
import { useJogo } from '../../../contexto/useJogo'
import { formatarDinheiro } from '../../../lib/formatacao'
import { REGRAS_MERCADO_IA } from '../../../lib/mercadoIA'
import type { Clube, TransferenciaIA } from '../../../tipos/dominio'

export function VaiEVemIA({ ligaId, rodadaAtual, clubesPorId }: { ligaId: string; rodadaAtual: number; clubesPorId: ReadonlyMap<string, Clube> }) {
  const { repo } = useJogo()
  const [lista, setLista] = useState<readonly TransferenciaIA[] | null>(null)
  useEffect(() => {
    let vivo = true
    repo.listarTransferenciasIA(ligaId).then(
      (t) => {
        if (vivo) setLista(t)
      },
      () => {
        if (vivo) setLista([])
      },
    )
    return () => {
      vivo = false
    }
  }, [repo, ligaId, rodadaAtual])

  return (
    <div className="caixa-rpg space-y-2">
      <p className="font-texto text-[13px] text-apagado">
        Depois de cada rodada, os clubes da IA negociam entre si (até {REGRAS_MERCADO_IA.negociosPorRodada} negócios): quem tem caixa reforça a posição mais fraca com um
        jogador melhor de outro clube da IA da mesma divisão ou de baixo, pelo Preço Base. Fique de olho: o rival da IA pode chegar mais forte.
      </p>
      {lista === null ? (
        <p className="font-texto text-[14px] text-apagado">Lendo os jornais...</p>
      ) : lista.length === 0 ? (
        <p className="font-texto text-[14px]">Nenhum negócio entre os clubes da IA ainda.</p>
      ) : (
        <ul className="space-y-1">
          {lista.map((t) => {
            const de = clubesPorId.get(t.deId)
            const para = clubesPorId.get(t.paraId)
            return (
              <li key={t.id} className="flex flex-wrap items-center gap-2 border-2 border-sombra bg-painel px-2 py-1 font-texto text-[13px]">
                <span className="w-24 shrink-0 text-[12px] text-apagado">
                  T{t.temporada} • R{t.rodada}
                </span>
                <span className="w-8 shrink-0 font-extrabold">{t.posicao}</span>
                <span className="min-w-0 flex-1 truncate font-extrabold">
                  {t.jogadorNome} <span className="font-normal text-apagado">(OVR {t.overall})</span>
                </span>
                <span className="flex items-center gap-1">
                  {de && <EscudoPixel escudo={de.escudo} escala={1} />}
                  <span>{de?.sigla ?? '?'}</span>
                  <ArrowRight size={14} />
                  {para && <EscudoPixel escudo={para.escudo} escala={1} />}
                  <span className="font-extrabold">{para?.sigla ?? '?'}</span>
                </span>
                <span className="w-20 text-right">{formatarDinheiro(t.valor)}</span>
              </li>
            )
          })}
        </ul>
      )}
      <p className="flex items-center gap-1 font-texto text-[12px] text-apagado">
        <Repeat size={12} /> Com os técnicos a IA só negocia pelo Mercado Aberto (vende pelo pedido da necessidade, aceita proposta e compra por 80%).
      </p>
    </div>
  )
}
