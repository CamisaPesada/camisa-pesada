// Evento Aleatorio de Partida no pre-jogo (Festa da Torcida ou Churrasco na Concentracao). Dado escondido
// (pedido do dono em 2026-12-25, "esconder ate rolar"): em todo jogo em que a festa ou o churrasco PODE sair
// para o tecnico, o card da rodada mostra o d100 da concentracao esperando o toque, saia o evento ou nao.
// So depois do dado parar aparece o evento e a pergunta (ou "jogo normal"). Na primeira vez abre num pop-up;
// a revelacao fica guardada na aba. Sem resposta vale Nao / Vetar. O sorteio e o mesmo da partida.
import { Dices, Drumstick, PartyPopper } from 'lucide-react'
import { useState } from 'react'
import { RolagemNaMesa } from '../../componentes/DadoD100'
import { Modal } from '../../componentes/Modal'
import { acertou, EVENTOS_ESPECIAIS, efeitoDaResposta, type EventoDePreJogo, type RolagemD100 } from '../../lib/motor/eventosEspeciais'
import type { Divisao } from '../../tipos/dominio'

interface PropsPergunta {
  evento: EventoDePreJogo
  divisao: Divisao
  /** Resposta salva (null = ainda nao respondeu). */
  resposta: boolean | null
  salvando: boolean
  aoResponder: (aceito: boolean) => void
  /** Copa Relampago: sem financas por rodada, a festa sai de graca. */
  gratis?: boolean
}

interface Props extends Omit<PropsPergunta, 'evento'> {
  /** Partida do dado: revela e abre o pop-up uma vez por partida (lembrado na aba do navegador). */
  partidaId: string
  /** O d100 da concentracao, so com as faixas da festa e do churrasco deste tecnico (dadoDoPreJogo). */
  dado: RolagemD100
  /** Eventos que podiam sair para este tecnico (a frase antes do dado). */
  possiveis: readonly EventoDePreJogo[]
  /** O evento que saiu para este tecnico (null: o dado nao acertou). */
  evento: EventoDePreJogo | null
}

function Pergunta({ evento, divisao, resposta, salvando, aoResponder, gratis = false }: PropsPergunta) {
  const ev = EVENTOS_ESPECIAIS[evento]
  const base = efeitoDaResposta(evento, divisao)
  const efeito = gratis ? { ...base, sim: base.sim.replace(/^Custa \$ [\d.,]+M\./, 'Na copa, por conta da organização.') } : base
  const Icone = evento === 'festa_torcida' ? PartyPopper : Drumstick
  return (
    <div className="space-y-3">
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

/** "Festa da Torcida", "Festa da Torcida ou Churrasco na Concentracao"... */
const nomes = (lista: readonly EventoDePreJogo[], liga: string): string => lista.map((id) => EVENTOS_ESPECIAIS[id].nome).join(liga)

function MesaDoDado({ dado, possiveis, evento, revelado, aoRevelar }: { dado: RolagemD100; possiveis: readonly EventoDePreJogo[]; evento: EventoDePreJogo | null; revelado: boolean; aoRevelar: () => void }) {
  const resultado = evento ? `${EVENTOS_ESPECIAIS[evento].nome} neste jogo!` : `jogo normal, sem ${nomes(possiveis, ' nem ')}.`
  return (
    <div className="space-y-1">
      {!revelado && (
        <p className="flex items-center gap-2 font-texto text-[14px]">
          <Dices size={16} className="shrink-0 text-ouro" aria-hidden />
          <span>
            A mesa rola o d100 da concentração: de {dado.de} a {dado.ate} sai {nomes(possiveis, ' ou ')}.
          </span>
        </p>
      )}
      {/* key: o dado do card volta parado e revelado quando o pop-up rola primeiro */}
      <RolagemNaMesa key={revelado ? 'revelado' : 'esperando'} rolagem={dado} rolar jaRolado={revelado} texto={resultado} aoRevelar={aoRevelar} />
    </div>
  )
}

export function EventoPreJogo({ partidaId, dado, possiveis, evento, resposta, ...pergunta }: Props) {
  const chaveDado = `camisapesada_dado_evento_${partidaId}`
  const chavePopup = `camisapesada_evento_visto_${partidaId}`
  const [revelado, setRevelado] = useState(() => resposta !== null || jaViu(chaveDado))
  // Pop-up na primeira vez (dado ainda nao rolado); fechou, nao abre de novo nesta partida
  const [popup, setPopup] = useState(() => !revelado && !jaViu(chavePopup))
  const saiu = revelado && evento !== null && acertou(dado)
  const revelar = () => {
    marcarVisto(chaveDado)
    setRevelado(true)
  }
  const fechar = () => {
    marcarVisto(chavePopup)
    setPopup(false)
  }
  const responder = (aceito: boolean) => {
    fechar()
    pergunta.aoResponder(aceito)
  }
  const titulo = saiu && evento ? `Evento: ${EVENTOS_ESPECIAIS[evento].nome}` : 'Dado do jogo'
  const mesa = <MesaDoDado dado={dado} possiveis={possiveis} evento={evento} revelado={revelado} aoRevelar={revelar} />
  return (
    <section className="space-y-2 rounded border-4 border-dashed border-ouro p-2" aria-label={titulo}>
      <h4 className="titulo-pixel text-[20px] text-ouro">{titulo}</h4>
      {mesa}
      {saiu && evento && <Pergunta {...pergunta} evento={evento} resposta={resposta} aoResponder={responder} />}
      <Modal aberto={popup} titulo={saiu && evento ? EVENTOS_ESPECIAIS[evento].nome : 'Dado do jogo'} aoFechar={fechar}>
        <div className="space-y-3">
          {mesa}
          {saiu && evento && <Pergunta {...pergunta} evento={evento} resposta={resposta} aoResponder={responder} />}
          {revelado && !saiu && (
            <button type="button" className="botao-pixel verde w-full" onClick={fechar}>
              Seguir para o jogo
            </button>
          )}
        </div>
      </Modal>
    </section>
  )
}
