// Pecas reaproveitadas pelos passos da Forja do Clube: barra de passos, grade de escolhas com
// miniaturas do escudo, seletor de cor da paleta e previa "como fica no jogo".
import { Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { EscudoPixel } from '../../componentes/EscudoPixel'
import { PASSOS_FORJA } from '../../lib/forja'
import { NOME_CORES, PALETA_RETRO } from '../../lib/paleta'
import { som } from '../../lib/som'
import type { Escudo } from '../../tipos/dominio'

export function BarraPassos({ passo, liberados, aoIr }: { passo: number; liberados: number; aoIr: (p: number) => void }) {
  return (
    <ol className="mb-4 flex flex-wrap gap-2" aria-label="Passos da Forja">
      {PASSOS_FORJA.map((nome, i) => {
        const feito = i < passo
        const atual = i === passo
        const pode = i <= liberados
        return (
          <li key={nome}>
            <button
              type="button"
              disabled={!pode}
              aria-current={atual ? 'step' : undefined}
              onClick={() => {
                som.clique()
                aoIr(i)
              }}
              className={`flex items-center gap-1 border-4 border-sombra px-2 py-1 font-texto text-[14px] font-extrabold text-sombra disabled:cursor-not-allowed disabled:opacity-60 ${
                atual ? 'bg-ouro-vivo' : feito ? 'bg-gramado-vivo' : 'bg-painel-2 !text-texto'
              }`}
            >
              {feito && <Check size={14} strokeWidth={4} />}
              {i + 1}. {nome}
            </button>
          </li>
        )
      })}
    </ol>
  )
}

export interface ItemEscolha<T extends string> {
  id: T
  nome: string
  escudo: Escudo
}

/** Miniaturas clicaveis (forma, fundo, simbolo): o escudo de cada opcao ja com as escolhas atuais. */
export function GradeEscolhas<T extends string>({
  itens,
  escolhido,
  aoEscolher,
  rotulo,
}: {
  itens: ReadonlyArray<ItemEscolha<T>>
  escolhido: T
  aoEscolher: (id: T) => void
  rotulo: string
}) {
  return (
    <div role="group" aria-label={rotulo} className="grid grid-cols-[repeat(auto-fill,minmax(76px,1fr))] gap-2">
      {itens.map((it) => {
        const ativo = it.id === escolhido
        return (
          <button
            key={it.id}
            type="button"
            aria-pressed={ativo}
            onClick={() => {
              som.clique()
              aoEscolher(it.id)
            }}
            className={`flex flex-col items-center gap-1 border-4 p-1 ${ativo ? 'border-sombra bg-ouro-vivo' : 'border-transparent bg-painel-2 hover:border-borda'}`}
          >
            <EscudoPixel escudo={it.escudo} escala={2} />
            <span className={`text-center font-texto text-[12px] font-bold leading-tight ${ativo ? 'text-sombra' : 'text-texto'}`}>{it.nome}</span>
          </button>
        )
      })}
    </div>
  )
}

/** Uma linha de cores da PALETA_RETRO (24) para escolher uma cor. */
export function SeletorCor({
  rotulo,
  cor,
  aoEscolher,
  aviso,
  estreito = false,
}: {
  rotulo: string
  cor: number
  aoEscolher: (c: number) => void
  aviso?: ReactNode
  /** Coluna estreita (Bancada no computador): 4 linhas de 6 cores. */
  estreito?: boolean
}) {
  return (
    <fieldset className="mb-3">
      <legend className="rotulo-pixel">
        {rotulo}: <span className="font-texto normal-case text-texto">{NOME_CORES[cor]}</span>
      </legend>
      {/* 24 cores em 2 linhas de 12: amostras de tinta do escudo (cores de desenho, nao do tema) */}
      <div className={`grid max-w-[360px] grid-cols-12 gap-1 ${estreito ? 'lg:grid-cols-6' : ''}`}>
        {PALETA_RETRO.map((hex, i) => (
          <button
            key={hex}
            type="button"
            aria-pressed={i === cor}
            aria-label={NOME_CORES[i]}
            title={NOME_CORES[i]}
            onClick={() => {
              som.clique()
              aoEscolher(i)
            }}
            className={`aspect-square w-full border-2 ${i === cor ? 'border-sombra outline-4 outline-offset-1 outline-sombra' : 'border-black/25'}`}
            style={{ background: hex }}
          />
        ))}
      </div>
      {aviso}
    </fieldset>
  )
}

/** Escudo grande + como fica pequeno no jogo (lobby, tabela e placar). */
export function PreviaEscudo({ escudo, sigla, rodape }: { escudo: Escudo; sigla: string; rodape?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="caixa-papel flex w-full justify-center p-4">
        <EscudoPixel escudo={escudo} escala={6} titulo="Escudo do clube" />
      </div>
      <div className="flex items-end gap-3" aria-label="Como fica no jogo">
        <EscudoPixel escudo={escudo} escala={2} />
        <EscudoPixel escudo={escudo} escala={1} />
        <span className="flex items-center gap-2 border-4 border-sombra bg-sombra px-2 py-1 text-papel">
          <EscudoPixel escudo={escudo} escala={1} />
          <span className="titulo-pixel text-[20px]">{sigla.padEnd(3, '?')} 2 x 1</span>
        </span>
      </div>
      {rodape}
    </div>
  )
}
