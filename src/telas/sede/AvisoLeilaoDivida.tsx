// Aviso na Sede: Leilao da Divida aberto entre os amigos (o lance e dado na aba Mercado).
import { Gavel } from 'lucide-react'
import { useLeiloesDivida } from '../../contexto/useLeiloesDivida'
import { formatarDinheiro } from '../../lib/formatacao'
import { navegar } from '../../lib/rota'
import type { Clube, Jogador, LigaResumo } from '../../tipos/dominio'
import { PosicaoComLado } from '../../componentes/SeloLado'

export function AvisoLeilaoDivida({ liga, clube, clubes, jogadores }: { liga: LigaResumo; clube: Clube; clubes: readonly Clube[]; jogadores: readonly Jogador[] }) {
  const { leiloes } = useLeiloesDivida(liga.id, `${liga.temporadaAtual}:${liga.rodadaAtual}`)
  const abertos = leiloes.filter((l) => l.status === 'aberto')
  if (abertos.length === 0) return null
  return (
    <section className="caixa-rpg border-ouro-vivo space-y-2" aria-label="Leilão da Dívida aberto">
      <p className="titulo-pixel flex items-center gap-2 text-[20px] text-ouro">
        <Gavel size={18} /> Leilão da Dívida aberto
      </p>
      <ul className="space-y-1 font-texto text-[14px]">
        {abertos.map((l) => {
          const j = jogadores.find((x) => x.id === l.jogadorId)
          const vendedor = clubes.find((c) => c.id === l.vendedorId)
          const lider = l.liderClubeId ? clubes.find((c) => c.id === l.liderClubeId) : undefined
          return (
            <li key={l.id}>
              <strong>{j?.nome ?? 'Jogador'}</strong>{' '}
          {j && (
            <>
              (<PosicaoComLado posicao={j.posicao} realId={j.realId} />, OVR {j.overall})
            </>
          )}{' '}
          do {l.vendedorId === clube.id ? 'seu clube' : (vendedor?.nome ?? '?')}:{' '}
              {lider ? `${lider.id === clube.id ? 'você lidera' : `${lider.nome} lidera`} com ${formatarDinheiro(l.lanceAtual)}` : `lance mínimo ${formatarDinheiro(l.precoMinimo)}`}
            </li>
          )
        })}
      </ul>
      <button type="button" className="botao-pixel verde !py-1" onClick={() => navegar({ tela: 'sede', ligaId: liga.id, aba: 'mercado' })}>
        <Gavel size={14} /> Ir ao Leilão da Dívida
      </button>
    </section>
  )
}
