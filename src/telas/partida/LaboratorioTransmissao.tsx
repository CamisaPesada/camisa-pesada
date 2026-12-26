// Laboratorio da Transmissao: so na Previa de teste e no Modo Local (nunca no site dos amigos).
// Troca estadio, regiao e clima da cena 2.5D para conferir todos os visuais. Nao muda o jogo.
import { FlaskConical } from 'lucide-react'
import type { ReactNode } from 'react'
import { REGIOES, type Regiao } from '../../lib/estadio/cenario'
import { HORARIOS, NOME_HORARIO, NOME_TEMPO, TEMPOS, type Clima } from '../../lib/estadio/clima'
import { SETORES_ESTADIO } from '../../lib/estadio/comum'
import { NOME_SETOR } from '../../lib/estadio/obras'
import type { NivelEstadio } from '../../tipos/dominio'
import type { RitmoLaboratorio } from '../../lib/transmissao/ritmoLaboratorio'

/** Visual de evento especial forcado no Laboratorio (so a camada por cima da cena; o jogo nao muda). */
export type EventoLaboratorio = 'nenhum' | 'fumaca' | 'bubassauro' | 'escuro'

// Bubassauro e uma chance dentro dos sinalizadores, que sao uma chance dentro da Festa da Torcida
const EVENTOS_LAB: readonly { id: EventoLaboratorio; nome: string }[] = [
  { id: 'nenhum', nome: 'Nenhum' },
  { id: 'fumaca', nome: 'Festa: sinalizadores' },
  { id: 'bubassauro', nome: 'Festa: sinalizadores + Bubassauro' },
  { id: 'escuro', nome: 'Apagão' },
]

const PASSOS_LAB: readonly { id: 1 | 2; nome: string }[] = [
  { id: 2, nome: 'Forma A: 1 lance a cada 2 minutos' },
  { id: 1, nome: 'Ritmo antigo: 1 lance por minuto' },
]
const DURACOES_LAB: readonly { id: number | null; nome: string }[] = [
  { id: null, nome: 'Velocidades do amistoso' },
  { id: 3, nome: 'Como liga de 3 min' },
  { id: 5, nome: 'Como liga de 5 min' },
]

export interface VisualLaboratorio {
  estadio: NivelEstadio
  regiao: Regiao
  clima: Clima
  evento: EventoLaboratorio
}

function Grupo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-1" role="group" aria-label={rotulo}>
      <span className="mr-1 w-[96px] font-texto text-[12px] font-extrabold">{rotulo}</span>
      {children}
    </div>
  )
}

interface Props {
  visual: VisualLaboratorio
  aoMudar: (v: VisualLaboratorio) => void
  /** Comeca um amistoso novo com o cachorro de verdade (a Bencao e uma chance dentro do caramelo). */
  aoForcarCaramelo?: (bencao: boolean) => void
  /** Ritmo deste jogo e o pedido de um jogo novo com outro ritmo (Forma A). */
  ritmo?: RitmoLaboratorio
  aoMudarRitmo?: (r: RitmoLaboratorio) => void
}

export function LaboratorioTransmissao({ visual, aoMudar, aoForcarCaramelo, ritmo, aoMudarRitmo }: Props) {
  return (
    <details className="border-4 border-dashed border-sombra bg-noite-2 p-2" aria-label="Laboratório da Transmissão">
      <summary className="titulo-pixel flex cursor-pointer items-center gap-2 text-[18px] text-celeste">
        <FlaskConical size={16} /> Laboratório da Transmissão (teste)
      </summary>
      <p className="my-1 font-texto text-[12px] text-apagado">Só aparece na Prévia. Muda apenas o visual da transmissão: o jogo continua o mesmo (o Caramelo começa um jogo novo, com o evento de verdade).</p>
      <div className="grid gap-1.5">
        {SETORES_ESTADIO.map((s) => (
          <Grupo key={s} rotulo={NOME_SETOR[s]}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" className="chip-pixel" aria-pressed={visual.estadio[s] === n} onClick={() => aoMudar({ ...visual, estadio: { ...visual.estadio, [s]: n } })}>
                {n}
              </button>
            ))}
          </Grupo>
        ))}
        <Grupo rotulo="Região">
          {REGIOES.map((r) => (
            <button key={r} type="button" className="chip-pixel" aria-pressed={visual.regiao === r} onClick={() => aoMudar({ ...visual, regiao: r })}>
              {r}
            </button>
          ))}
        </Grupo>
        <Grupo rotulo="Tempo">
          {TEMPOS.map((t) => (
            <button key={t} type="button" className="chip-pixel" aria-pressed={visual.clima.tempo === t} onClick={() => aoMudar({ ...visual, clima: { ...visual.clima, tempo: t } })}>
              {NOME_TEMPO[t]}
            </button>
          ))}
        </Grupo>
        <Grupo rotulo="Horário">
          {HORARIOS.map((h) => (
            <button key={h} type="button" className="chip-pixel" aria-pressed={visual.clima.horario === h} onClick={() => aoMudar({ ...visual, clima: { ...visual.clima, horario: h } })}>
              {NOME_HORARIO[h]}
            </button>
          ))}
        </Grupo>
        <Grupo rotulo="Evento">
          {EVENTOS_LAB.map((ev) => (
            <button key={ev.id} type="button" className="chip-pixel" aria-pressed={visual.evento === ev.id} onClick={() => aoMudar({ ...visual, evento: ev.id })}>
              {ev.nome}
            </button>
          ))}
        </Grupo>
        {ritmo && aoMudarRitmo && (
          <>
            <Grupo rotulo="Ritmo do motor">
              {PASSOS_LAB.map((p) => (
                <button key={p.id} type="button" className="chip-pixel" aria-pressed={ritmo.passo === p.id} onClick={() => aoMudarRitmo({ ...ritmo, passo: p.id })}>
                  {p.nome}
                </button>
              ))}
            </Grupo>
            <Grupo rotulo="Duração">
              {DURACOES_LAB.map((d) => (
                <button key={String(d.id)} type="button" className="chip-pixel" aria-pressed={ritmo.duracao === d.id} onClick={() => aoMudarRitmo({ ...ritmo, duracao: d.id })}>
                  {d.nome}
                </button>
              ))}
            </Grupo>
            <p className="font-texto text-[11px] text-apagado">
              Trocar começa um jogo novo. A Forma A é o ritmo de todos os jogos: cada lance tem o dobro de tempo de tela (numa liga de 3 min, cerca de 4x em vez de 6x) e o motor foi recalibrado para dar os mesmos gols, faltas, cartões e o mesmo peso do counter. O ritmo antigo fica aqui só para comparar (e para terminar os jogos que já tinham começado antes da atualização).
            </p>
          </>
        )}
        {aoForcarCaramelo && (
          <Grupo rotulo="Jogo novo com">
            <button type="button" className="chip-pixel" onClick={() => aoForcarCaramelo(false)}>
              Caramelo
            </button>
            <button type="button" className="chip-pixel" onClick={() => aoForcarCaramelo(true)}>
              Caramelo + Bênção
            </button>
            <span className="font-texto text-[11px] text-apagado">o cachorro entra na 1ª bola roubada pelo rival (a partir dos 3')</span>
          </Grupo>
        )}
      </div>
    </details>
  )
}
