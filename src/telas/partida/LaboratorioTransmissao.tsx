// Laboratorio da Transmissao: so na Previa de teste e no Modo Local (nunca no site dos amigos).
// Troca estadio, regiao e clima da cena 2.5D para conferir todos os visuais. Nao muda o jogo.
import { FlaskConical } from 'lucide-react'
import type { ReactNode } from 'react'
import { REGIOES, type Regiao } from '../../lib/estadio/cenario'
import { HORARIOS, NOME_HORARIO, NOME_TEMPO, TEMPOS, type Clima } from '../../lib/estadio/clima'
import { SETORES_ESTADIO } from '../../lib/estadio/comum'
import { NOME_SETOR } from '../../lib/estadio/obras'
import type { NivelEstadio } from '../../tipos/dominio'

/** Visual de evento especial forcado no Laboratorio (so a camada por cima da cena; o jogo nao muda). */
export type EventoLaboratorio = 'nenhum' | 'fumaca' | 'bubassauro' | 'escuro' | 'caramelo' | 'bencao'

const EVENTOS_LAB: readonly { id: EventoLaboratorio; nome: string }[] = [
  { id: 'nenhum', nome: 'Nenhum' },
  { id: 'fumaca', nome: 'Fumaça' },
  { id: 'bubassauro', nome: 'Bubassauro' },
  { id: 'escuro', nome: 'Apagão' },
  { id: 'caramelo', nome: 'Caramelo' },
  { id: 'bencao', nome: 'Caramelo + Bênção' },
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

export function LaboratorioTransmissao({ visual, aoMudar }: { visual: VisualLaboratorio; aoMudar: (v: VisualLaboratorio) => void }) {
  return (
    <details className="border-4 border-dashed border-sombra bg-noite-2 p-2" aria-label="Laboratório da Transmissão">
      <summary className="titulo-pixel flex cursor-pointer items-center gap-2 text-[18px] text-celeste">
        <FlaskConical size={16} /> Laboratório da Transmissão (teste)
      </summary>
      <p className="my-1 font-texto text-[12px] text-apagado">Só aparece na Prévia. Muda apenas o visual da transmissão: o jogo continua o mesmo.</p>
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
      </div>
    </details>
  )
}
