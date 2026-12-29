// Previsao de uma rodada (o que entra e sai) e o extrato da temporada agrupado.
import { ReceiptText } from 'lucide-react'
import { useExtrato } from '../../contexto/useExtrato'
import { INGRESSO, folhaSalarial, ingressoDoClube, previsaoDaRodada, resumoDoExtrato } from '../../lib/financas'
import { formatarDinheiro } from '../../lib/formatacao'
import type { ClubeDaLiga, Jogador, LigaResumo } from '../../tipos/dominio'

function Valor({ valor, sinal = true }: { valor: number; sinal?: boolean }) {
  const cor = valor > 0 ? 'text-gramado' : valor < 0 ? 'text-perigo' : ''
  return (
    <td className={`whitespace-nowrap text-right ${cor}`}>
      {sinal && valor > 0 ? '+' : ''}
      {formatarDinheiro(valor)}
    </td>
  )
}

export function FinancasDaTemporada({ clube, liga, elenco }: { clube: ClubeDaLiga; liga: LigaResumo; elenco: readonly Jogador[] }) {
  const folha = folhaSalarial(elenco.map((j) => j.salario), clube.arquetipo)
  const p = previsaoDaRodada(clube.divisao, clube.estadio, clube.obra, folha, clube.emprestimo, liga.economia, { ingresso: clube.ingresso, moral: clube.moral })
  const versao = `${clube.caixa}|${clube.emprestimo?.saldo ?? 0}|${clube.obra?.setor ?? ''}`
  const extrato = useExtrato(clube.id, liga.temporadaAtual, versao)
  const grupos = resumoDoExtrato(extrato ?? [])
  return (
    <>
      <section className="caixa-rpg h-fit" aria-label="Previsão por rodada">
        <h3 className="titulo-pixel mb-1 text-[22px] text-ouro">Previsão por rodada</h3>
        <p className="mb-2 font-texto text-[13px] text-apagado">Série {clube.divisao}: tudo é por rodada disputada.</p>
        <table className="tabela-pixel">
          <tbody>
            <tr>
              <td>Cota de TV</td>
              <Valor valor={p.cota} />
            </tr>
            <tr>
              <td>Bilheteria (só jogos em casa; ingresso {INGRESSO[ingressoDoClube(clube.ingresso)].nome}{clube.obra?.setor === 'arquibancada' ? '; obra: -25% de público' : ''})</td>
              <Valor valor={p.bilheteria} />
            </tr>
            <tr>
              <td>Salários ({elenco.length} jogadores)</td>
              <Valor valor={-p.salarios} />
            </tr>
            {p.parcela > 0 && (
              <tr>
                <td>Parcela do empréstimo</td>
                <Valor valor={-p.parcela} />
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr>
              <td className="font-bold">Saldo em casa / fora</td>
              <td className="whitespace-nowrap text-right font-bold">
                <span className={p.saldoEmCasa < 0 ? 'text-perigo' : 'text-gramado'}>{formatarDinheiro(p.saldoEmCasa)}</span>
                {' / '}
                <span className={p.saldoFora < 0 ? 'text-perigo' : 'text-gramado'}>{formatarDinheiro(p.saldoFora)}</span>
              </td>
            </tr>
          </tfoot>
        </table>
        <p className="mt-2 font-texto text-[13px] text-apagado">
          No fim da temporada, do 1º ao 4º ganham premiação. Caixa negativo paga juros e, depois de 3 rodadas, o banco leva um jogador a leilão.
        </p>
      </section>

      <section className="caixa-rpg h-fit" aria-label="Extrato da temporada">
        <h3 className="titulo-pixel mb-3 flex items-center gap-2 text-[22px] text-ouro">
          <ReceiptText size={20} /> Extrato — Temporada {liga.temporadaAtual}
        </h3>
        <table className="tabela-pixel">
          <thead>
            <tr>
              <th>Lançamento</th>
              <th className="!text-right">Valor</th>
            </tr>
          </thead>
          <tbody>
            {extrato === null ? (
              <tr>
                <td colSpan={2} className="text-apagado">
                  Carregando o extrato...
                </td>
              </tr>
            ) : grupos.length === 0 ? (
              <tr>
                <td colSpan={2} className="text-apagado">
                  Nenhum lançamento ainda.
                </td>
              </tr>
            ) : (
              grupos.map((g) => (
                <tr key={g.rotulo}>
                  <td>{g.rotulo}</td>
                  <Valor valor={g.valor} />
                </tr>
              ))
            )}
          </tbody>
          <tfoot>
            <tr>
              <td className="titulo-pixel !pt-3 text-[20px]">Saldo em caixa</td>
              <td className={`whitespace-nowrap !pt-3 text-right font-texto text-[18px] ${clube.caixa < 0 ? 'text-perigo' : 'text-ouro'}`}>
                {formatarDinheiro(clube.caixa)}
              </td>
            </tr>
          </tfoot>
        </table>
      </section>
    </>
  )
}
