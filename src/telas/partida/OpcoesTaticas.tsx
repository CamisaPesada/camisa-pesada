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
  instrucoesDe,
  OPCOES_INSTRUCAO,
  TEXTO_INSTRUCAO,
  type SetorDaInstrucao,
  type Tatica,
} from '../../lib/motor/tatica'

const BOTAO_INSTRUCAO: Record<SetorDaInstrucao, Record<string, string>> = {
  laterais: { apoiam: 'Apoiam', normal: 'Normal', fixos: 'Fixos' },
  volantes: { saem: 'Saem para o jogo', normal: 'Normal', protegem: 'Protegem a zaga' },
  atacantes: { recuam: 'Recuam para buscar', normal: 'Normal', area: 'Ficam na área' },
}
const TITULO_SETOR: Record<SetorDaInstrucao, string> = { laterais: 'Laterais', volantes: 'Volantes', atacantes: 'Atacantes' }

/** Instrucao por setor (item 14a): laterais, volantes e atacantes, com o efeito em numeros. Troca de graca. */
export function InstrucoesPorSetor({ tatica, aoMudar }: { tatica: Tatica; aoMudar: (parcial: Partial<Tatica>) => void }) {
  const atual = instrucoesDe(tatica)
  return (
    <section className="space-y-1 rounded border-2 border-dashed border-borda/50 p-2" aria-label="Instruções por setor">
      <h4 className="font-titulo text-[18px] leading-none">Instruções por setor</h4>
      <p className="font-texto text-[12px] text-apagado">Valem para quem está na vaga do setor. Trocar é de graça.</p>
      {(Object.keys(OPCOES_INSTRUCAO) as SetorDaInstrucao[]).map((setor) => (
        <Opcoes
          key={setor}
          titulo={TITULO_SETOR[setor]}
          lista={OPCOES_INSTRUCAO[setor] as readonly string[]}
          nomes={BOTAO_INSTRUCAO[setor]}
          efeitos={TEXTO_INSTRUCAO[setor]}
          valor={atual[setor]}
          aoMudar={(v) => aoMudar({ instrucoes: { ...atual, [setor]: v } })}
        />
      ))}
    </section>
  )
}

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
      <InstrucoesPorSetor tatica={tatica} aoMudar={aoMudar} />
    </>
  )
}
