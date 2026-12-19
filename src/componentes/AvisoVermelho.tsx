// Aviso do caixa no vermelho (Sede e aba Estadio & Caixa): o que esta travado e quando o banco leva
// um jogador ao Leilao da Divida.
import { TriangleAlert } from 'lucide-react'
import { FATOR_VENDA_FORCADA, JUROS_ATRASO, noVermelho, rodadasAteVendaForcada } from '../lib/financas'
import { formatarDinheiro } from '../lib/formatacao'

export function AvisoVermelho({ caixa, rodadasNoVermelho }: { caixa: number; rodadasNoVermelho: number }) {
  if (!noVermelho(caixa)) return null
  const faltam = rodadasAteVendaForcada(rodadasNoVermelho) || 3
  return (
    <section role="alert" className="border-4 border-perigo bg-noite-2 p-3 font-texto text-[14px]">
      <p className="titulo-pixel mb-1 flex items-center gap-2 text-[20px] text-perigo">
        <TriangleAlert size={18} /> Caixa no vermelho: {formatarDinheiro(caixa)}
      </p>
      <p>
        Sem compras, obras ou empréstimo até sair do vermelho. Juros de atraso de {Math.round(JUROS_ATRASO * 100)}% por rodada.
      </p>
      <p className="mt-1 font-bold">
        {faltam === 1 ? 'Na próxima rodada' : `Em ${faltam} rodadas`} no vermelho, o banco leva o seu jogador mais caro (que não
        quebre os mínimos do elenco) a leilão entre os amigos. Você recebe na hora {Math.round(FATOR_VENDA_FORCADA * 100)}% do Preço
        Base e, se o lance vencedor passar disso, a diferença também.
      </p>
    </section>
  )
}
