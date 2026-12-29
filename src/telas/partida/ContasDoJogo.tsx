// Pos-jogo oficial: as contas deste jogo (entram no caixa quando a rodada fecha). Os atalhos para a Gazeta e
// a Tabela ficam no quadro "E agora?" (QuadroEAgora.tsx).
import { formatarDinheiro } from '../../lib/formatacao'
import type { Lancamento } from '../../lib/financas'

export function ContasDoJogo({ contas }: { contas: { lancamentos: readonly Lancamento[]; saldo: number } | null }) {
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
    </div>
  )
}
