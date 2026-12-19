// Instrucoes taticas com o efeito de cada escolha escrito embaixo (Prancheta e Prancheta ao vivo).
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

export function Opcoes<T extends string>(p: { titulo: string; lista: readonly T[]; nomes: Readonly<Record<T, string>>; efeitos: Readonly<Record<T, string>>; valor: T; aoMudar: (v: T) => void }) {
  return (
    <fieldset className="space-y-1">
      <legend className="font-texto text-[14px] font-extrabold">{p.titulo}</legend>
      <div className="flex flex-wrap gap-1" role="group" aria-label={p.titulo}>
        {p.lista.map((v) => (
          <button key={v} type="button" className="aba-pixel !text-[13px]" aria-pressed={p.valor === v} onClick={() => p.aoMudar(v)}>
            {p.nomes[v]}
          </button>
        ))}
      </div>
      <p className="font-texto text-[13px] text-apagado">{p.efeitos[p.valor]}</p>
    </fieldset>
  )
}

export function InstrucoesTaticas({ tatica, aoMudar }: { tatica: Tatica; aoMudar: (parcial: Partial<Tatica>) => void }) {
  return (
    <>
      <Opcoes titulo="Postura" lista={POSTURAS} nomes={NOME_POSTURA} efeitos={EFEITO_POSTURA} valor={tatica.postura} aoMudar={(v) => aoMudar({ postura: v })} />
      <Opcoes titulo="Estilo de jogo" lista={ESTILOS} nomes={NOME_ESTILO} efeitos={EFEITO_ESTILO} valor={tatica.estilo} aoMudar={(v) => aoMudar({ estilo: v })} />
      <Opcoes titulo="Intensidade de marcação" lista={MARCACOES} nomes={NOME_MARCACAO} efeitos={EFEITO_MARCACAO} valor={tatica.marcacao} aoMudar={(v) => aoMudar({ marcacao: v })} />
      <Opcoes titulo="Linha defensiva" lista={LINHAS} nomes={NOME_LINHA} efeitos={EFEITO_LINHA} valor={tatica.linha} aoMudar={(v) => aoMudar({ linha: v })} />
      <Opcoes titulo="Foco de ataque" lista={FOCOS} nomes={NOME_FOCO} efeitos={EFEITO_FOCO} valor={tatica.foco} aoMudar={(v) => aoMudar({ foco: v })} />
    </>
  )
}
