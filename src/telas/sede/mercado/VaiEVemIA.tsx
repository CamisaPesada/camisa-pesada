// Vai e vem da liga (item 33 do teste dos amigos, 2026-12-29; antes so a IA): os negocios entre clubes
// da IA depois de cada rodada (lib/mercadoIA.ts) e os que envolvem um tecnico (compra, venda, multa,
// troca e Leilao da Divida), anotados pelo banco em negocio_registrar.
import { ArrowRight, Repeat } from 'lucide-react'
import { useEffect, useState } from 'react'
import { EscudoPixel } from '../../../componentes/EscudoPixel'
import { useJogo } from '../../../contexto/useJogo'
import { formatarDinheiro } from '../../../lib/formatacao'
import { REGRAS_MERCADO_IA } from '../../../lib/mercadoIA'
import type { Clube, TipoNegocio, TransferenciaIA } from '../../../tipos/dominio'

const SELO_NEGOCIO: Record<TipoNegocio, { texto: string; classe: string }> = {
  ia: { texto: 'IA x IA', classe: 'bg-painel-2 text-texto' },
  livre: { texto: 'Livre', classe: 'bg-gramado text-papel' },
  compra: { texto: 'Compra', classe: 'bg-gramado text-papel' },
  venda: { texto: 'Venda', classe: 'bg-celeste text-papel' },
  multa: { texto: 'Multa', classe: 'bg-perigo text-papel' },
  troca: { texto: 'Troca', classe: 'bg-ouro text-sombra' },
  divida: { texto: 'Leilão da Dívida', classe: 'bg-ouro-escuro text-papel' },
}

type Filtro = 'todos' | 'tecnicos' | 'ia'
const NOME_FILTRO: Record<Filtro, string> = { todos: 'Todos', tecnicos: 'Só os técnicos', ia: 'Só a IA' }

export function VaiEVemIA({ ligaId, rodadaAtual, clubesPorId }: { ligaId: string; rodadaAtual: number; clubesPorId: ReadonlyMap<string, Clube> }) {
  const { repo } = useJogo()
  const [lista, setLista] = useState<readonly TransferenciaIA[] | null>(null)
  const [filtro, setFiltro] = useState<Filtro>('todos')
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

  const tipoDe = (t: TransferenciaIA): TipoNegocio => t.tipo ?? 'ia'
  const vistos = (lista ?? []).filter((t) => filtro === 'todos' || (filtro === 'ia') === (tipoDe(t) === 'ia'))
  const sigla = (id: string | null) => {
    if (!id) return { clube: undefined, texto: 'Livre' }
    const clube = clubesPorId.get(id)
    return { clube, texto: clube?.sigla ?? '?' }
  }

  return (
    <div className="space-y-2">
      <p className="font-texto text-[13px] text-apagado">
        Todos os negócios da liga: compras, vendas, multas, trocas e o Leilão da Dívida dos técnicos e, depois de cada rodada, os clubes da IA negociando entre si (até{' '}
        {REGRAS_MERCADO_IA.negociosPorRodada} por rodada). Fique de olho: o rival pode chegar mais forte.
      </p>
      <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Quais negócios">
        {(Object.keys(NOME_FILTRO) as Filtro[]).map((f) => (
          <button key={f} type="button" className="aba-pixel !px-2 !py-1 !text-[13px]" aria-pressed={filtro === f} onClick={() => setFiltro(f)}>
            {NOME_FILTRO[f]}
          </button>
        ))}
      </div>
      {lista === null ? (
        <p className="font-texto text-[14px] text-apagado">Lendo os jornais...</p>
      ) : vistos.length === 0 ? (
        <p className="font-texto text-[14px]">{filtro === 'tecnicos' ? 'Nenhum negócio dos técnicos ainda.' : filtro === 'ia' ? 'Nenhum negócio entre os clubes da IA ainda.' : 'Nenhum negócio na liga ainda.'}</p>
      ) : (
        <ul className="space-y-1">
          {vistos.map((t) => {
            const de = sigla(t.deId)
            const para = sigla(t.paraId)
            const selo = SELO_NEGOCIO[tipoDe(t)]
            const comTecnico = !!de.clube?.donoId || !!para.clube?.donoId
            return (
              <li
                key={t.id}
                className={`flex flex-wrap items-center gap-2 border-2 px-2 py-1 font-texto text-[13px] ${comTecnico ? 'border-ouro-escuro bg-painel-2' : 'border-sombra bg-painel'}`}
              >
                <span className="w-20 shrink-0 text-[12px] text-apagado">
                  T{t.temporada} • R{t.rodada}
                </span>
                <span className={`shrink-0 px-1 text-[11px] font-extrabold uppercase ${selo.classe}`}>{selo.texto}</span>
                <span className="w-8 shrink-0 font-extrabold">{t.posicao}</span>
                <span className="min-w-0 flex-1 truncate font-extrabold">
                  {t.jogadorNome} <span className="font-normal text-apagado">(OVR {t.overall})</span>
                </span>
                <span className="flex items-center gap-1">
                  {de.clube && <EscudoPixel escudo={de.clube.escudo} escala={1} />}
                  <span className={de.clube ? '' : 'italic text-apagado'}>{de.texto}</span>
                  <ArrowRight size={14} />
                  {para.clube && <EscudoPixel escudo={para.clube.escudo} escala={1} />}
                  <span className="font-extrabold">{para.texto}</span>
                </span>
                <span className="w-20 text-right">{t.valor > 0 ? formatarDinheiro(t.valor) : tipoDe(t) === 'troca' ? 'na troca' : '—'}</span>
              </li>
            )
          })}
        </ul>
      )}
      <p className="flex items-center gap-1 font-texto text-[12px] text-apagado">
        <Repeat size={12} /> Com os técnicos a IA só negocia pelo Mercado Aberto (vende pelo pedido da necessidade, aceita proposta e compra por 80%). Negócios com técnico ficam com borda dourada.
      </p>
    </div>
  )
}
