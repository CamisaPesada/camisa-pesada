// Laboratorio do Estadio: so na Previa de teste e no Modo Local (nunca no site dos amigos).
// Troca regiao, niveis, obra e clima do desenho para o dono conferir tudo. Nada e salvo.
import { FlaskConical } from 'lucide-react'
import type { ReactNode } from 'react'
import { REGIOES } from '../../lib/estadio/cenario'
import { HORARIOS, NOME_HORARIO, NOME_TEMPO, TEMPOS } from '../../lib/estadio/clima'
import { ESTADIOS_ESPECIAIS, NIVEIS_ESPECIAIS, NOME_ESTADIO_ESPECIAL } from '../../lib/estadio/clubesReais'
import { SETORES_ESTADIO } from '../../lib/estadio/comum'
import type { ConfigLaboratorio } from '../../lib/estadio/laboratorio'
import { NOME_SETOR } from '../../lib/estadio/obras'

interface Props {
  config: ConfigLaboratorio
  aoMudar: (c: ConfigLaboratorio) => void
  aoVoltar: () => void
}

function Grupo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={rotulo}>
      <span className="mr-1 w-[110px] font-texto text-[13px] font-extrabold">{rotulo}</span>
      {children}
    </div>
  )
}

export function LaboratorioEstadio({ config, aoMudar, aoVoltar }: Props) {
  return (
    <section className="mt-4 border-4 border-dashed border-sombra bg-noite-2 p-3" aria-label="Laboratório do Estádio">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="titulo-pixel flex items-center gap-2 text-[20px] text-celeste">
          <FlaskConical size={18} /> Laboratório do Estádio
        </h3>
        <button type="button" className="chip-pixel" onClick={aoVoltar}>
          Voltar ao meu estádio
        </button>
      </div>
      <p className="mb-3 font-texto text-[13px] text-apagado">Só aparece na Prévia de teste. Muda apenas o desenho: nada é salvo.</p>
      <div className="grid gap-2">
        <Grupo rotulo="Região">
          {REGIOES.map((r) => (
            <button key={r} type="button" className="chip-pixel" aria-pressed={config.regiao === r} onClick={() => aoMudar({ ...config, regiao: r })}>
              {r}
            </button>
          ))}
        </Grupo>
        <Grupo rotulo="Estádio real">
          <button type="button" className="chip-pixel" aria-pressed={config.especial === null} onClick={() => aoMudar({ ...config, especial: null })}>
            Genérico
          </button>
          {ESTADIOS_ESPECIAIS.map((e) => (
            <button
              key={e}
              type="button"
              className="chip-pixel"
              aria-pressed={config.especial === e}
              onClick={() => aoMudar({ ...config, especial: e, niveis: { ...NIVEIS_ESPECIAIS[e] } })}
            >
              {NOME_ESTADIO_ESPECIAL[e]}
            </button>
          ))}
        </Grupo>
        {SETORES_ESTADIO.map((setor) => (
          <Grupo key={setor} rotulo={NOME_SETOR[setor]}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                className="chip-pixel"
                aria-label={`${NOME_SETOR[setor]} nível ${n}`}
                aria-pressed={config.niveis[setor] === n}
                onClick={() => aoMudar({ ...config, niveis: { ...config.niveis, [setor]: n } })}
              >
                {n}
              </button>
            ))}
          </Grupo>
        ))}
        <Grupo rotulo="Obra">
          <button type="button" className="chip-pixel" aria-pressed={config.obra === null} onClick={() => aoMudar({ ...config, obra: null })}>
            Nenhuma
          </button>
          {SETORES_ESTADIO.map((setor) => (
            <button
              key={setor}
              type="button"
              className="chip-pixel"
              aria-label={`Obra em ${NOME_SETOR[setor]}`}
              aria-pressed={config.obra === setor}
              onClick={() => aoMudar({ ...config, obra: setor })}
            >
              {NOME_SETOR[setor]}
            </button>
          ))}
        </Grupo>
        <Grupo rotulo="Tempo">
          {TEMPOS.map((tempo) => (
            <button
              key={tempo}
              type="button"
              className="chip-pixel"
              aria-pressed={config.clima.tempo === tempo}
              onClick={() => aoMudar({ ...config, clima: { ...config.clima, tempo } })}
            >
              {NOME_TEMPO[tempo]}
            </button>
          ))}
        </Grupo>
        <Grupo rotulo="Horário">
          {HORARIOS.map((horario) => (
            <button
              key={horario}
              type="button"
              className="chip-pixel"
              aria-pressed={config.clima.horario === horario}
              onClick={() => aoMudar({ ...config, clima: { ...config.clima, horario } })}
            >
              {NOME_HORARIO[horario]}
            </button>
          ))}
        </Grupo>
      </div>
    </section>
  )
}
