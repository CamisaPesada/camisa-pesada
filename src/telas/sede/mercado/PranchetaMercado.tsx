// Prancheta do Mercado (opcao A "Prancheta ao lado", decisao do dono em 2026-12-16): o campinho com o
// time que o tecnico esta montando. Titulares pelo melhor OVR de cada posicao, alvos marcados
// pontilhados nas vagas vazias, banco abaixo e a lista dos minimos por posicao. Clicar numa vaga
// vazia filtra a vitrine por aquela posicao. Regras puras em lib/prancheta e lib/mercado.
import { Check, Plus } from 'lucide-react'
import { ELENCO_MINIMO } from '../../../lib/economia'
import { MINIMO_POSICAO } from '../../../lib/mercado'
import { LISTA_FORMACOES, type Escalacao, type Formacao, type VagaEscalada } from '../../../lib/prancheta'
import { NOME_POSICAO, POSICOES, type Posicao } from '../../../tipos/dominio'
import { PosicaoComLado } from '../../../componentes/SeloLado'

interface Props {
  escalacao: Escalacao
  /** Jogadores do elenco por posicao e alvos marcados por posicao (para a lista dos minimos). */
  doElenco: Readonly<Record<Posicao, number>>
  alvos: Readonly<Record<Posicao, number>>
  totalElenco: number
  aoMudarFormacao: (f: Formacao) => void
  /** Vaga vazia clicada: a vitrine passa a mostrar esta posicao. */
  aoProcurar?: (p: Posicao) => void
  /** Dentro da janela do celular a moldura ja vem da propria janela. */
  semMoldura?: boolean
}

/** Primeiro nome curto para caber na plaquinha do campinho. */
function nomeCurto(nome: string): string {
  const partes = nome.trim().split(/\s+/)
  const curto = partes.length > 1 && partes[0].length <= 3 ? `${partes[0]} ${partes[1]}` : partes[0]
  return curto.length > 9 ? `${curto.slice(0, 8)}.` : curto
}

function Vaga({ vaga, aoProcurar }: { vaga: VagaEscalada; aoProcurar?: (p: Posicao) => void }) {
  const estilo = { left: `${vaga.x}%`, top: `${vaga.y}%` }
  if (!vaga.jogador) {
    return (
      <button
        type="button"
        className="vaga-campinho flex flex-col items-center border-2 border-dashed border-papel bg-sombra/70 px-1 py-0.5 font-texto text-[12px] font-extrabold text-papel"
        style={estilo}
        onClick={() => aoProcurar?.(vaga.posicao)}
        aria-label={`Procurar ${NOME_POSICAO[vaga.posicao]} na vitrine`}
        disabled={!aoProcurar}
      >
        <Plus size={12} strokeWidth={4} aria-hidden />
        {vaga.posicao}
      </button>
    )
  }
  const j = vaga.jogador
  return (
    <div
      className={`vaga-campinho flex flex-col items-center border-2 px-0.5 py-0.5 text-center ${vaga.alvo ? 'border-dashed border-ouro-vivo bg-sombra/75 text-papel' : 'border-sombra bg-papel text-tinta'}`}
      style={estilo}
      title={`${j.nome} • ${j.posicao} • OVR ${j.overall}${vaga.alvo ? ' (alvo marcado: só entra se vier)' : ''}`}
    >
      <span className="titulo-pixel text-[18px] leading-none">{j.overall}</span>
      <span className="w-full truncate font-texto text-[10px] font-extrabold leading-tight">{nomeCurto(j.nome)}</span>
    </div>
  )
}

export function PranchetaMercado({ escalacao, doElenco, alvos, totalElenco, aoMudarFormacao, aoProcurar, semMoldura = false }: Props) {
  return (
    <section className={semMoldura ? '' : 'caixa-rpg'} aria-label="Prancheta do Mercado">
      <div className="flex items-center justify-between gap-2">
        <h2 className="titulo-pixel text-[26px] text-ouro">Meu time</h2>
        <span className={`titulo-pixel text-[24px] ${totalElenco >= ELENCO_MINIMO ? 'text-gramado' : 'text-texto'}`}>
          {totalElenco}/{ELENCO_MINIMO}
        </span>
      </div>
      <label className="mt-1 flex items-center gap-2 font-texto text-[14px] font-extrabold">
        Formação
        <select
          className="campo-pixel !py-1"
          value={escalacao.formacao}
          onChange={(e) => aoMudarFormacao(e.target.value as Formacao)}
          aria-label="Formação da prancheta"
        >
          {LISTA_FORMACOES.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
      </label>

      <div className="campinho-pixel mt-2 aspect-[4/5] w-full" aria-label="Campinho">
        <div className="campinho-area-topo" aria-hidden />
        {escalacao.vagas.map((v, i) => (
          <Vaga key={`${escalacao.formacao}-${i}`} vaga={v} aoProcurar={aoProcurar} />
        ))}
      </div>
      <p className="mt-1 font-texto text-[12px] text-apagado">
        Pontilhado = alvo marcado (entra se você comprar). Clique numa vaga vazia para procurar a posição.
      </p>

      <h3 className="titulo-pixel mt-3 text-[20px]">Mínimos por posição</h3>
      <ul className="mt-1 grid grid-cols-3 gap-1" aria-label="Mínimos por posição">
        {POSICOES.map((p) => {
          const tem = doElenco[p]
          const ok = tem >= MINIMO_POSICAO[p]
          return (
            <li
              key={p}
              className={`flex items-center justify-center gap-1 border-2 border-sombra px-1 py-0.5 font-texto text-[13px] font-extrabold ${ok ? 'bg-gramado-vivo text-sombra' : 'bg-painel-2'}`}
              title={`${NOME_POSICAO[p]}: ${tem} de ${MINIMO_POSICAO[p]} obrigatórios${alvos[p] > 0 ? ` (+${alvos[p]} marcado${alvos[p] === 1 ? '' : 's'})` : ''}`}
            >
              {ok && <Check size={12} strokeWidth={4} aria-hidden />}
              {p} {tem}/{MINIMO_POSICAO[p]}
              {alvos[p] > 0 && <span className="font-normal">+{alvos[p]}</span>}
            </li>
          )
        })}
      </ul>

      <h3 className="titulo-pixel mt-3 text-[20px]">Banco ({escalacao.banco.length})</h3>
      {escalacao.banco.length === 0 ? (
        <p className="font-texto text-[13px] text-apagado">Ninguém no banco ainda. O banco é livre: monte como quiser.</p>
      ) : (
        <ul className="mt-1 max-h-48 space-y-1 overflow-y-auto pr-1" aria-label="Banco de reservas">
          {escalacao.banco.map(({ jogador: j, alvo }) => (
            <li
              key={j.id}
              className={`flex items-center gap-2 border-2 px-1 font-texto text-[13px] ${alvo ? 'border-dashed border-ouro text-apagado' : 'border-sombra bg-painel'}`}
            >
              <span className="w-[4.75rem] shrink-0 font-extrabold"><PosicaoComLado posicao={j.posicao} realId={j.realId} /></span>
              <span className="truncate">{j.nome}</span>
              {alvo && <span className="text-[11px]">(alvo)</span>}
              <span className="ml-auto font-extrabold">{j.overall}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
