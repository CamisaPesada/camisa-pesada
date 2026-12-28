// Dado unico do pre-jogo (pedido do dono em 2026-12-28: "um dado unico no pre-jogo... sem mudar as
// probabilidades"): o d100 do jogo com a tabela do tecnico, com a Festa da Torcida, o Churrasco na
// Concentracao e, para o visitante que viaja, as cartas de estrada (antes rolada antes do apito). Dado
// escondido (pedido de 2026-12-25, "esconder ate rolar"): aparece em todo jogo em que algo da tabela PODE
// sair, saia ou nao; so depois do dado parar aparecem o numero e o efeito (a pergunta Sim/Nao ou a carta);
// a tabela fica com o mestre (pedido do dono em 2026-12-28). Na primeira
// vez abre num pop-up; a revelacao fica guardada na aba. Sem resposta vale Nao / Vetar. O numero e a
// tabela sao os mesmos da partida (`dadoDoPreJogo` em `preJogo.ts`).
import { Bus, Clock, Drumstick, Flame, MessagesSquare, PartyPopper, Soup, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { RolagemNaMesa } from '../../componentes/DadoD100'
import { Modal } from '../../componentes/Modal'
import { EVENTOS_ESPECIAIS, efeitoDaResposta, type EventoDePreJogo } from '../../lib/motor/eventosEspeciais'
import { efeitoDaCarta, type DadoDoPreJogo, type EventoDeEstrada, type FaixaDoDado } from '../../lib/temporada/preJogo'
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
  /** O d100 do jogo com a tabela deste tecnico. */
  dado: DadoDoPreJogo
  /** Avisa quando o dado ja foi rolado (passos do pre-jogo). */
  aoMudarRevelado?: (revelado: boolean) => void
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

const dentro = (valor: number, f: FaixaDoDado): boolean => valor >= f.de && valor <= f.ate

const ICONE_DA_CARTA: Readonly<Record<string, LucideIcon>> = { foguetorio: Flame, resenha: MessagesSquare, festa_saida: PartyPopper, atraso: Clock, feijoada: Soup }

/** A carta de estrada tirada: vira na mesa (verso -> frente) com a ilustracao e o efeito em numeros. */
function CartaTirada({ carta }: { carta: EventoDeEstrada }) {
  const Icone = ICONE_DA_CARTA[carta.id] ?? Bus
  const boa = carta.energia >= 0 && carta.moral >= 0 && carta.entrosamento >= 0
  return (
    <div className="virar-carta mx-auto flex w-full max-w-md overflow-hidden rounded border-4 border-sombra bg-papel shadow-[4px_4px_0_var(--color-sombra)]">
      <div className={`flex w-24 shrink-0 flex-col items-center justify-center gap-1 border-r-4 border-sombra p-2 ${boa ? 'bg-gramado-vivo' : 'bg-perigo-vivo'}`} aria-hidden>
        <Icone size={40} strokeWidth={2.5} className={boa ? 'text-sombra' : 'text-white'} />
        <span className={`font-titulo text-[17px] leading-none ${boa ? 'text-sombra' : 'text-white'}`}>ESTRADA</span>
      </div>
      <div className="space-y-1 p-2 font-texto text-[13px]">
        <p className="text-[15px] font-extrabold">{carta.titulo}</p>
        <p className="italic">{carta.texto}</p>
        <p className={`font-extrabold ${boa ? 'text-gramado' : 'text-perigo'}`}>{efeitoDaCarta(carta)} no jogo.</p>
      </div>
    </div>
  )
}

function textoDoResultado(evento: EventoDePreJogo | null, carta: EventoDeEstrada | null): string {
  if (evento && carta) return `${EVENTOS_ESPECIAIS[evento].nome} e carta de estrada!`
  if (evento) return `${EVENTOS_ESPECIAIS[evento].nome} neste jogo!`
  if (carta) return `carta de estrada: ${carta.titulo}!`
  return 'jogo normal, nada acontece.'
}

/** O dado do mestre (pedido do dono em 2026-12-28: "a tabela nao precisa aparecer"): so o d100, o
 * numero que saiu e o efeito dele; o que cada outro numero daria fica escondido. */
function MesaDoDado({ dado, revelado, aoRevelar }: { dado: DadoDoPreJogo; revelado: boolean; aoRevelar: () => void }) {
  const faixa = dado.faixas.find((f) => dentro(dado.valor, f)) ?? dado.faixas[0]
  return (
    <div className="space-y-1">
      {/* key: o dado do card volta parado e revelado quando o pop-up rola primeiro */}
      <RolagemNaMesa
        key={revelado ? 'revelado' : 'esperando'}
        rolagem={{ valor: dado.valor, de: faixa.de, ate: faixa.ate }}
        semFaixa
        rolar
        jaRolado={revelado}
        texto={textoDoResultado(dado.evento, dado.carta)}
        aoRevelar={aoRevelar}
      />
    </div>
  )
}

export function EventoPreJogo({ partidaId, dado, resposta, aoMudarRevelado, ...pergunta }: Props) {
  const { evento, carta } = dado
  const chaveDado = `camisapesada_dado_evento_${partidaId}`
  const chavePopup = `camisapesada_evento_visto_${partidaId}`
  const [revelado, setRevelado] = useState(() => resposta !== null || jaViu(chaveDado))
  // Pop-up na primeira vez (dado ainda nao rolado); fechou, nao abre de novo nesta partida
  const [popup, setPopup] = useState(() => !revelado && !jaViu(chavePopup))
  useEffect(() => {
    aoMudarRevelado?.(revelado)
  }, [revelado, aoMudarRevelado])
  const saiu = revelado && evento !== null
  const comCarta = revelado && carta !== null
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
  const titulo = saiu && evento ? `Evento: ${EVENTOS_ESPECIAIS[evento].nome}` : comCarta ? 'Evento: Carta de estrada' : 'Dado do jogo'
  const mesa = <MesaDoDado dado={dado} revelado={revelado} aoRevelar={revelar} />
  const cartaNaMesa = comCarta && carta && <CartaTirada carta={carta} />
  return (
    <section className="space-y-2 rounded border-4 border-dashed border-ouro p-2" aria-label={titulo}>
      <h4 className="titulo-pixel text-[20px] text-ouro">{titulo}</h4>
      {mesa}
      {cartaNaMesa}
      {saiu && evento && <Pergunta {...pergunta} evento={evento} resposta={resposta} aoResponder={responder} />}
      <Modal aberto={popup} titulo={titulo.replace(/^Evento: /, '')} aoFechar={fechar}>
        <div className="space-y-3">
          {mesa}
          {cartaNaMesa}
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
