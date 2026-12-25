// Evento Aleatorio de Partida no pre-jogo (Festa da Torcida ou Churrasco na Concentracao): a pergunta
// aparece num pop-up na primeira vez e fica no card da rodada para mudar de ideia ate a bola rolar.
// Sem resposta vale Nao / Vetar. O sorteio e o mesmo da partida (planoDoEvento, pela seed do jogo).
import { Drumstick, PartyPopper } from 'lucide-react'
import { useState } from 'react'
import { RolagemNaMesa } from '../../componentes/DadoD100'
import { Modal } from '../../componentes/Modal'
import { EVENTOS_ESPECIAIS, efeitoDaResposta, type EventoDePreJogo, type RolagemD100 } from '../../lib/motor/eventosEspeciais'
import type { Divisao } from '../../tipos/dominio'

interface Props {
  /** Partida da pergunta: o pop-up abre uma vez por partida (lembrado na aba do navegador). */
  partidaId: string
  evento: EventoDePreJogo
  divisao: Divisao
  /** Resposta salva (null = ainda nao respondeu). */
  resposta: boolean | null
  salvando: boolean
  aoResponder: (aceito: boolean) => void
  /** Copa Relampago: sem financas por rodada, a festa sai de graca. */
  gratis?: boolean
  /** Dado da mesa que tirou o evento (o mesmo sorteio da partida). */
  rolagem?: RolagemD100 | null
}

function Pergunta({ evento, divisao, resposta, salvando, aoResponder, gratis = false, rolagem = null, rolar = false }: Omit<Props, 'partidaId'> & { rolar?: boolean }) {
  const ev = EVENTOS_ESPECIAIS[evento]
  const base = efeitoDaResposta(evento, divisao)
  const efeito = gratis ? { ...base, sim: base.sim.replace(/^Custa \$ [\d.,]+M\./, 'Na copa, por conta da organização.') } : base
  const Icone = evento === 'festa_torcida' ? PartyPopper : Drumstick
  return (
    <div className="space-y-3">
      {rolagem && <RolagemNaMesa rolagem={rolagem} rolar={rolar} texto={`A mesa rolou o dado: ${ev.nome} sai com ${rolagem.de} a ${rolagem.ate} neste jogo.`} />}
      <div className="flex items-start gap-3">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded border-4 border-sombra bg-ouro/25 text-ouro" aria-hidden>
          <Icone size={30} strokeWidth={2.5} />
        </span>
        <p className="font-texto text-[16px] font-bold">{ev.pergunta}</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {([true, false] as const).map((sim) => {
          const escolhido = resposta === sim || (resposta === null && !sim)
          return (
            <button
              key={String(sim)}
              type="button"
              className={`rounded border-4 p-2 text-left font-texto text-[13px] transition ${escolhido ? (sim ? 'border-gramado-vivo bg-gramado-vivo/15' : 'border-ouro bg-ouro/10') : 'border-borda hover:border-ouro'}`}
              disabled={salvando}
              aria-pressed={resposta === sim}
              onClick={() => aoResponder(sim)}
            >
              <span className="block text-[15px] font-extrabold">{sim ? ev.sim : ev.nao}</span>
              <span className="block">{sim ? efeito.sim : efeito.nao}</span>
              {resposta === null && !sim && <span className="block text-apagado">(vale se você não responder)</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function jaViu(chave: string): boolean {
  try {
    return sessionStorage.getItem(chave) === '1'
  } catch {
    return false
  }
}

function marcarVisto(chave: string): void {
  try {
    sessionStorage.setItem(chave, '1')
  } catch {
    // Navegador sem armazenamento (aba anonima restrita): o pop-up so volta a abrir ao recarregar
  }
}

export function EventoPreJogo(props: Props) {
  // Pop-up na primeira vez que o tecnico ve a pergunta (sem resposta salva); fechou, nao abre de novo nesta partida
  const chave = `camisapesada_evento_visto_${props.partidaId}`
  const [popup, setPopup] = useState(() => props.resposta === null && !jaViu(chave))
  const ev = EVENTOS_ESPECIAIS[props.evento]
  const fechar = () => {
    marcarVisto(chave)
    setPopup(false)
  }
  const responder = (aceito: boolean) => {
    fechar()
    props.aoResponder(aceito)
  }
  return (
    <section className="space-y-2 rounded border-4 border-dashed border-ouro p-2" aria-label={ev.nome}>
      <h4 className="titulo-pixel text-[20px] text-ouro">Evento: {ev.nome}</h4>
      <Pergunta {...props} aoResponder={responder} />
      <Modal aberto={popup} titulo={ev.nome} aoFechar={fechar}>
        <Pergunta {...props} aoResponder={responder} rolar />
      </Modal>
    </section>
  )
}
