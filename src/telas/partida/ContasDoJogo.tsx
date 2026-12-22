// Pos-jogo oficial: as contas deste jogo (entram no caixa quando a rodada fecha) e os atalhos para a
// Gazeta e a Tabela.
import { Newspaper, Table2 } from 'lucide-react'
import { formatarDinheiro } from '../../lib/formatacao'
import type { Lancamento } from '../../lib/financas'
import { navegar } from '../../lib/rota'

export function ContasDoJogo({ ligaId, contas }: { ligaId: string; contas: { lancamentos: readonly Lancamento[]; saldo: number } | null }) {
  return (
    <div className="space-y-3">
      {contas && (
        <section className="border-2 border-tinta bg-papel p-2" aria-label="Contas do jogo">
          <h3 className="titulo-pixel text-[20px] leading-none">Contas do jogo</h3>
          <ul className="mt-1 space-y-0.5 font-texto text-[13px]">
            {contas.lancamentos.map((l) => (
              <li key={l.descricao} className="flex justify-between gap-3">
                <span>{l.descricao}</span>
                <span className={`font-bold ${l.valor >= 0 ? 'text-gramado' : 'text-perigo'}`}>
                  {l.valor >= 0 ? '+' : '−'} {formatarDinheiro(Math.abs(l.valor))}
                </span>
              </li>
            ))}
            <li className="flex justify-between gap-3 border-t-2 border-dashed border-tinta pt-0.5 font-extrabold">
              <span>Saldo do jogo</span>
              <span className={contas.saldo >= 0 ? 'text-gramado' : 'text-perigo'}>
                {contas.saldo >= 0 ? '+' : '−'} {formatarDinheiro(Math.abs(contas.saldo))}
              </span>
            </li>
          </ul>
          <p className="mt-1 font-texto text-[11px] text-apagado">Entra no caixa quando a rodada fechar. Parcela do Banco e juros ficam no extrato da aba Estádio & Caixa.</p>
        </section>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="botao-pixel" onClick={() => navegar({ tela: 'sede', ligaId, aba: 'time' })}>
          <Newspaper size={14} strokeWidth={3} /> Ler a Gazeta
        </button>
        <button type="button" className="botao-pixel" onClick={() => navegar({ tela: 'sede', ligaId, aba: 'liga' })}>
          <Table2 size={14} strokeWidth={3} /> Ver a Tabela
        </button>
      </div>
    </div>
  )
}
