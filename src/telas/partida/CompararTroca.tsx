// Janela "Sai x Entra" da Prancheta: antes de trocar um titular por um reserva, o tecnico ve quanto
// cada um rende NA VAGA (natural = o OVR; fora da posicao = o OVR normal, o desconto da
// familiaridade e o numero de verdade), os 6 atributos da funcao da vaga lado a lado e a energia.
import { ArrowDown, ArrowUp, Check, X } from 'lucide-react'
import { Modal } from '../../componentes/Modal'
import { PosicaoComLado } from '../../componentes/SeloLado'
import { COR_FAMILIARIDADE } from '../../lib/campinho'
import { compararTroca, type RendimentoNaVaga } from '../../lib/comparaTroca'
import { NOME_FAMILIARIDADE } from '../../lib/motor/jogador'
import type { JogadorPartida } from '../../lib/motor/tipos'
import { NOME_POSICAO, type Posicao } from '../../tipos/dominio'

interface Props {
  sai: JogadorPartida
  entra: JogadorPartida
  vaga: Posicao
  aoConfirmar: () => void
  aoCancelar: () => void
}

function Lado({ papel, jogador: j, r, vaga }: { papel: 'sai' | 'entra'; jogador: JogadorPartida; r: RendimentoNaVaga; vaga: Posicao }) {
  const natural = r.familiaridade === 'natural'
  return (
    <section aria-label={`${papel === 'sai' ? 'Sai' : 'Entra'}: ${j.nome}`} className="min-w-0 border-4 border-sombra bg-papel p-2 text-tinta">
      <p className={`inline-flex items-center gap-1 border-2 border-sombra px-1.5 font-texto text-[11px] font-extrabold uppercase text-white ${papel === 'sai' ? 'bg-perigo' : 'bg-gramado'}`}>
        {papel === 'sai' ? <ArrowDown size={11} strokeWidth={3} /> : <ArrowUp size={11} strokeWidth={3} />}
        {papel === 'sai' ? 'Sai' : 'Entra'}
      </p>
      <p className="titulo-pixel mt-1 truncate text-[22px] leading-none">{j.nome}</p>
      <p className="font-texto text-[12px] text-apagado">
        <PosicaoComLado posicao={j.posicao} realId={j.realId} /> • energia {Math.round(j.energia)}%
      </p>
      <div className="mt-2 flex items-center gap-2">
        <span className={`flex shrink-0 flex-col items-center border-4 px-2 ${COR_FAMILIARIDADE[r.familiaridade]}`} title={`Força jogando de ${NOME_POSICAO[vaga]}`}>
          <span className="font-texto text-[10px] font-extrabold">NA VAGA</span>
          <span className="titulo-pixel text-[34px] leading-none">{r.naVaga}</span>
        </span>
        <div className="min-w-0 font-texto text-[12px] leading-snug">
          {natural ? (
            <p>
              <span className="font-extrabold">Natural</span> (100%): rende o OVR dele.
            </p>
          ) : (
            <>
              <p>
                OVR normal ({j.posicao}): <span className="font-extrabold">{r.normal}</span>
              </p>
              <p>
                {NOME_FAMILIARIDADE[r.familiaridade]} ({Math.round(r.fator * 100)}%): {r.semDesconto} → {r.naVaga}
              </p>
              <p className={`font-extrabold ${r.diferenca < 0 ? 'text-perigo' : 'text-gramado'}`}>
                {r.diferenca > 0 ? `+${r.diferenca}` : r.diferenca} sobre o normal
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  )
}

export function CompararTroca({ sai, entra, vaga, aoConfirmar, aoCancelar }: Props) {
  const c = compararTroca(sai, entra, vaga)
  return (
    <Modal aberto titulo={`Troca na vaga de ${NOME_POSICAO[vaga]}`} aoFechar={aoCancelar} largura="lg">
      <div className="grid gap-2 sm:grid-cols-2">
        <Lado papel="sai" jogador={sai} r={c.sai} vaga={vaga} />
        <Lado papel="entra" jogador={entra} r={c.entra} vaga={vaga} />
      </div>
      <p
        className={`mt-2 border-4 border-sombra px-2 py-1 text-center font-texto text-[14px] font-extrabold ${c.saldo > 0 ? 'bg-gramado text-white' : c.saldo < 0 ? 'bg-perigo text-white' : 'bg-painel'}`}
        aria-label="Saldo na vaga"
      >
        {c.saldo > 0 ? `O time ganha +${c.saldo} de força nesta vaga` : c.saldo < 0 ? `O time perde ${-c.saldo} de força nesta vaga` : 'Mesma força nesta vaga'}
      </p>
      <section className="mt-2" aria-label="Atributos lado a lado">
        <p className="font-texto text-[12px] font-extrabold">
          Os 6 que mais pesam em {c.nomeFuncao} ({vaga})
        </p>
        <table className="mx-auto mt-1 w-full max-w-md font-texto text-[13px]">
          <thead>
            <tr className="text-[11px] text-apagado">
              <th className="w-12 text-right font-extrabold">Sai</th>
              <th className="text-center font-extrabold">Atributo</th>
              <th className="w-12 text-left font-extrabold">Entra</th>
            </tr>
          </thead>
          <tbody>
            {c.atributos.map((a) => (
              <tr key={a.nome} className="border-t-2 border-sombra/20">
                <td className={`text-right ${a.sai > a.entra ? 'font-extrabold text-gramado' : ''}`}>{a.sai}</td>
                <td className="text-center">{a.nome}</td>
                <td className={`text-left ${a.entra > a.sai ? 'font-extrabold text-gramado' : ''}`}>{a.entra}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <button type="button" className="botao-pixel fantasma" onClick={aoCancelar}>
          <X size={14} strokeWidth={3} /> Cancelar
        </button>
        <button type="button" className="botao-pixel verde" onClick={aoConfirmar}>
          <Check size={14} strokeWidth={3} /> Confirmar a troca
        </button>
      </div>
    </Modal>
  )
}
