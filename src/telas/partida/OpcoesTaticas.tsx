// Instrucoes taticas com o efeito de cada escolha escrito embaixo (Prancheta e Prancheta ao vivo).
// Cada botao mostra se a escolha combina (verde) ou nao combina (vermelho) com a formacao e, no estilo,
// quanto o time treinou aquele estilo (estilo da casa).
import type { ReactNode } from 'react'
import { encaixeDaPeca, type TreinoTatico } from '../../lib/motor/planoDeJogo'
import {
  EFEITO_ESTILO,
  EFEITO_FOCO,
  EFEITO_LINHA,
  EFEITO_MARCACAO,
  EFEITO_POSTURA,
  ESTILOS,
  FOCOS,
  LINHAS,
  MARCACOES,
  NOME_ESTILO,
  NOME_FOCO,
  NOME_LINHA,
  NOME_MARCACAO,
  NOME_POSTURA,
  POSTURAS,
  type Tatica,
} from '../../lib/motor/tatica'

export function Opcoes<T extends string>(p: {
  titulo: string
  lista: readonly T[]
  nomes: Readonly<Record<T, string>>
  efeitos: Readonly<Record<T, string>>
  valor: T
  aoMudar: (v: T) => void
  /** Selo pequeno dentro do botao (encaixe, treino). */
  selo?: (v: T) => ReactNode
  /** Texto de ajuda do botao. */
  dica?: (v: T) => string | undefined
}) {
  return (
    <fieldset className="space-y-1">
      <legend className="font-texto text-[14px] font-extrabold">{p.titulo}</legend>
      <div className="flex flex-wrap gap-1" role="group" aria-label={p.titulo}>
        {p.lista.map((v) => (
          <button key={v} type="button" className="aba-pixel !text-[13px]" aria-pressed={p.valor === v} onClick={() => p.aoMudar(v)} title={p.dica?.(v)}>
            {p.nomes[v]}
            {p.selo?.(v)}
          </button>
        ))}
      </div>
      <p className="font-texto text-[13px] text-apagado">{p.efeitos[p.valor]}</p>
    </fieldset>
  )
}

type Campo = 'postura' | 'estilo' | 'marcacao' | 'linha' | 'foco'

/** Selo de encaixe com a formacao: verde combina, vermelho nao combina. */
function SeloEncaixe({ formacao, campo, valor }: { formacao: Tatica['formacao']; campo: Campo; valor: string }) {
  const e = encaixeDaPeca(formacao, campo, valor)
  if (!e) return null
  return (
    <span className={`ml-1 font-extrabold ${e === 'combina' ? 'text-gramado-escuro' : 'text-perigo-escuro'}`} aria-label={e === 'combina' ? `combina com o ${formacao}` : `não combina com o ${formacao}`}>
      {e === 'combina' ? '✓' : '✗'}
    </span>
  )
}

export function InstrucoesTaticas({ tatica, aoMudar, treino }: { tatica: Tatica; aoMudar: (parcial: Partial<Tatica>) => void; treino?: TreinoTatico | null }) {
  const selo = (campo: Campo) => (v: string) => <SeloEncaixe formacao={tatica.formacao} campo={campo} valor={v} />
  const dica = (campo: Campo) => (v: string) => {
    const e = encaixeDaPeca(tatica.formacao, campo, v)
    return e === 'combina' ? `Combina com o ${tatica.formacao}` : e === 'naoCombina' ? `Não combina com o ${tatica.formacao}` : undefined
  }
  return (
    <>
      <p className="font-texto text-[12px] text-apagado">
        <b className="text-gramado-escuro">✓</b> combina com o {tatica.formacao} • <b className="text-perigo-escuro">✗</b> não combina
        {treino ? ' • o número no estilo é o treino do seu time nele (0 a 100)' : ''}
      </p>
      <Opcoes titulo="Postura" lista={POSTURAS} nomes={NOME_POSTURA} efeitos={EFEITO_POSTURA} valor={tatica.postura} aoMudar={(v) => aoMudar({ postura: v })} selo={selo('postura')} dica={dica('postura')} />
      <Opcoes
        titulo="Estilo de jogo"
        lista={ESTILOS}
        nomes={NOME_ESTILO}
        efeitos={EFEITO_ESTILO}
        valor={tatica.estilo}
        aoMudar={(v) => aoMudar({ estilo: v })}
        selo={(v) => (
          <>
            <SeloEncaixe formacao={tatica.formacao} campo="estilo" valor={v} />
            {treino && <span className="ml-1 text-[11px] font-bold opacity-80" aria-label={`treino ${treino.estilos[v]}`}>{treino.estilos[v]}</span>}
          </>
        )}
        dica={(v) => [dica('estilo')(v), treino ? `Treino do time: ${treino.estilos[v]}` : undefined].filter(Boolean).join(' • ') || undefined}
      />
      <Opcoes titulo="Intensidade de marcação" lista={MARCACOES} nomes={NOME_MARCACAO} efeitos={EFEITO_MARCACAO} valor={tatica.marcacao} aoMudar={(v) => aoMudar({ marcacao: v })} selo={selo('marcacao')} dica={dica('marcacao')} />
      <Opcoes titulo="Linha defensiva" lista={LINHAS} nomes={NOME_LINHA} efeitos={EFEITO_LINHA} valor={tatica.linha} aoMudar={(v) => aoMudar({ linha: v })} selo={selo('linha')} dica={dica('linha')} />
      <Opcoes titulo="Foco de ataque" lista={FOCOS} nomes={NOME_FOCO} efeitos={EFEITO_FOCO} valor={tatica.foco} aoMudar={(v) => aoMudar({ foco: v })} selo={selo('foco')} dica={dica('foco')} />
    </>
  )
}
