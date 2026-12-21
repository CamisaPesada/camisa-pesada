// Pos-jogo: "O que decidiu o jogo" mostra quanto cada fator (elenco, mando, escolhas do tecnico) valeu nos duelos.
import { Scale } from 'lucide-react'
import { DICA_FATOR, formatarSaldo, montarQuadroDecisivo, NOME_FATOR } from '../../lib/motor/fatores'
import type { FatoresDoJogo, Lado } from '../../lib/motor/tipos'

interface Props {
  fatores: readonly [FatoresDoJogo, FatoresDoJogo]
  lado: Lado
  siglas: readonly [string, string]
}

const corDoSaldo = (n: number) => (n > 0 ? 'text-gramado' : n < 0 ? 'text-perigo' : 'text-apagado')

export function QuadroDecisivo({ fatores, lado, siglas }: Props) {
  const { linhas, maisPesou, saldoTecnico } = montarQuadroDecisivo(fatores, lado)
  const rival = lado === 0 ? 1 : 0
  const escala = Math.max(3, ...linhas.map((l) => Math.abs(l.saldo)))
  return (
    <section className="caixa-papel space-y-2 p-3 font-texto" aria-label="O que decidiu o jogo">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="flex items-center gap-1 text-[14px] font-extrabold uppercase">
          <Scale size={15} /> O que decidiu o jogo
        </p>
        <p className="text-[12px] text-apagado">Média nos duelos • 1 ponto ≈ +1 em todos os atributos</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <p className="rounded-sm border-2 border-borda bg-papel px-2 py-1 text-[13px]">
          <span className="font-extrabold">Suas escolhas:</span> <span className={`font-extrabold ${corDoSaldo(saldoTecnico)}`}>{formatarSaldo(saldoTecnico)}</span>{' '}
          <span className="text-apagado">(moral, treino, counter, cartas, rituais e trocas)</span>
        </p>
        {maisPesou && (
          <p className="rounded-sm border-2 border-borda bg-papel px-2 py-1 text-[13px]" aria-label="O que mais pesou">
            <span className="font-extrabold">O que mais pesou:</span> {NOME_FATOR[maisPesou.fator]}{' '}
            <span className={`font-extrabold ${corDoSaldo(maisPesou.saldo)}`}>{formatarSaldo(maisPesou.saldo)}</span>
          </p>
        )}
      </div>
      <table className="w-full text-[13px]">
        <thead>
          <tr className="text-[11px] uppercase text-apagado">
            <th className="py-1 text-left font-bold">Fator</th>
            <th className="w-12 text-right font-bold">{siglas[lado]}</th>
            <th className="w-12 text-right font-bold">{siglas[rival]}</th>
            <th className="hidden w-[30%] sm:table-cell" aria-hidden="true" />
            <th className="w-14 text-right font-bold">Saldo</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => {
            const largura = `${(Math.abs(l.saldo) / escala) * 50}%`
            return (
              <tr key={l.fator} className="border-t border-borda/40" title={DICA_FATOR[l.fator]}>
                <td className="py-1 pr-2">{NOME_FATOR[l.fator]}</td>
                <td className="text-right tabular-nums">{l.meu.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</td>
                <td className="text-right tabular-nums text-apagado">{l.rival.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</td>
                <td className="hidden px-2 sm:table-cell" aria-hidden="true">
                  <div className="relative h-3 rounded-sm bg-borda/25">
                    <div className="absolute inset-y-0 left-1/2 w-px bg-borda" />
                    {l.saldo !== 0 && (
                      <div
                        className={`absolute inset-y-0 ${l.saldo > 0 ? 'left-1/2 bg-gramado-vivo' : 'right-1/2 bg-perigo-vivo'}`}
                        style={{ width: largura }}
                      />
                    )}
                  </div>
                </td>
                <td className={`text-right font-extrabold tabular-nums ${corDoSaldo(l.saldo)}`}>{formatarSaldo(l.saldo)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}
