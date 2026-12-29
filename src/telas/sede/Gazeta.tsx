// A Gazeta da Rodada na Sede: o card com a manchete e o jornal inteiro no modal, com cara de
// jornal de verdade (cabecalho, edicao, fios, colunas, foto em retícula e classificados).
import { useFocoPedido } from '../../contexto/useFocoPedido'
import { Newspaper } from 'lucide-react'
import { useState } from 'react'
import { EscudoPixel } from '../../componentes/EscudoPixel'
import { Modal } from '../../componentes/Modal'
import { edicaoDaGazeta, type EdicaoGazeta, type MateriaGazeta } from '../../lib/gazeta'
import type { Clube, ClubeDaLiga, Jogador, LigaResumo, Partida } from '../../tipos/dominio'

interface Props {
  clube: ClubeDaLiga
  liga: LigaResumo
  clubes: readonly Clube[]
  partidas: readonly Partida[]
  livres: readonly Jogador[]
  /** Elenco do tecnico (contratacao cara que ainda nao rendeu). */
  elenco?: readonly Jogador[]
}

function Foto({ clube, escala }: { clube: Clube | undefined; escala: number }) {
  if (!clube) return null
  return (
    <figure className="jornal-foto flex shrink-0 flex-col items-center gap-1 p-2">
      <EscudoPixel escudo={clube.escudo} escala={escala} titulo={clube.nome} />
      <figcaption className="font-texto text-[11px] italic">{clube.nome}</figcaption>
    </figure>
  )
}

function Materia({ m, porId }: { m: MateriaGazeta; porId: ReadonlyMap<string, Clube> }) {
  return (
    <article className="mb-4 break-inside-avoid">
      <p className="font-texto text-[11px] font-extrabold uppercase tracking-wider">{m.chapeu}</p>
      <h5 className="jornal-cabeca mb-1 text-[24px]">{m.titulo}</h5>
      <div className="flex gap-2">
        {m.clubeId && <Foto clube={porId.get(m.clubeId)} escala={1} />}
        <p className="jornal-texto font-texto text-[14px] leading-snug">{m.texto}</p>
      </div>
    </article>
  )
}

function Jornal({ e, liga, porId }: { e: EdicaoGazeta; liga: LigaResumo; porId: ReadonlyMap<string, Clube> }) {
  return (
    <article className="jornal p-4 sm:p-6" aria-label="Jornal A Gazeta">
      <div className="flex items-end justify-between gap-2 font-texto text-[11px] uppercase">
        <span>Ano {liga.temporadaAtual} • Nº {e.numero}</span>
        <span className="hidden sm:inline">O jornal da torcida desde a fundação</span>
        <span>$ 0,50</span>
      </div>
      <h3 className="jornal-cabeca my-1 text-center text-[64px] sm:text-[88px]">A GAZETA</h3>
      <p className="jornal-fio-duplo mb-4 py-1.5 text-center font-texto text-[12px] font-bold uppercase">
        {liga.nome} • Temporada {liga.temporadaAtual} • {e.edicao}
      </p>

      <section className="mb-4 border-b-4 border-[#1c1810] pb-4">
        <p className="font-texto text-[12px] font-extrabold uppercase tracking-wider">{e.manchete.chapeu}</p>
        <h4 className="jornal-cabeca mb-3 text-[36px] sm:text-[48px]">{e.manchete.titulo}</h4>
        <div className="flex flex-col gap-3 sm:flex-row">
          {e.manchete.clubeId && <Foto clube={porId.get(e.manchete.clubeId)} escala={4} />}
          <p className="jornal-texto jornal-capitular font-texto text-[16px] leading-relaxed">{e.manchete.texto}</p>
        </div>
      </section>

      <div className="jornal-colunas sm:columns-2">
        {e.materias.map((m) => (
          <Materia key={m.titulo} m={m} porId={porId} />
        ))}
        {e.tabela.length > 0 && (
          <section className="mb-4 break-inside-avoid border-2 border-[#1c1810] p-2">
            <p className="jornal-cabeca mb-1 text-[20px]">Classificação</p>
            <ol className="font-texto text-[13px]">
              {e.tabela.map((l, i) => (
                <li key={l.clubeId} className="flex items-center gap-2 border-t border-dashed border-[#1c1810]/50 py-0.5 first:border-t-0">
                  <span className="w-5 font-bold">{i + 1}º</span>
                  <span className="flex-1 truncate">{porId.get(l.clubeId)?.nome ?? '???'}</span>
                  <span className="font-bold">{l.pontos} pts</span>
                </li>
              ))}
            </ol>
          </section>
        )}
        {e.notas.length > 0 && (
          <section className="mb-4 break-inside-avoid">
            <p className="jornal-cabeca border-b-2 border-[#1c1810] text-[20px]">Bastidores</p>
            <ul className="font-texto text-[13px]">
              {e.notas.map((n) => (
                <li key={n} className="jornal-texto border-b border-dashed border-[#1c1810]/50 py-1">
                  ▪ {n}
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="mb-4 break-inside-avoid border-2 border-dashed border-[#1c1810] p-2">
          <p className="jornal-cabeca text-[18px]">Classificados</p>
          <p className="font-texto text-[12px] leading-snug">{e.classificado}</p>
        </section>
        <section className="mb-4 break-inside-avoid">
          <p className="jornal-cabeca text-[18px]">Previsão do tempo</p>
          <p className="font-texto text-[12px] italic">{e.previsao}</p>
        </section>
      </div>
      <p className="border-t-2 border-[#1c1810] pt-1 text-center font-texto text-[11px] italic">Nova edição depois de cada rodada: goleadas, zebras e a briga pelo acesso.</p>
    </article>
  )
}

export function CardGazeta({ clube, liga, clubes, partidas, livres, elenco = [] }: Props) {
  const [aberta, setAberta] = useState(false)
  // O aviso "A Gazeta saiu" do sininho abre a edicao direto
  const focoGazeta = useFocoPedido<HTMLElement>('gazeta', () => setAberta(true))
  const edicao = edicaoDaGazeta(clube, liga, clubes, partidas, livres, elenco)
  const porId = new Map(clubes.map((c) => [c.id, c]))
  return (
    <section ref={focoGazeta} className="jornal p-4" aria-label="A Gazeta da Rodada">
      <div className="flex items-end justify-between border-b-4 border-[#1c1810] pb-1">
        <h3 className="jornal-cabeca text-[34px] sm:text-[42px]">A GAZETA</h3>
        <Newspaper size={20} aria-hidden />
      </div>
      <p className="mt-1 font-texto text-[11px] font-bold uppercase">{edicao.edicao}</p>
      <p className="font-texto text-[11px] font-extrabold uppercase tracking-wider">{edicao.manchete.chapeu}</p>
      <p className="jornal-cabeca text-[24px]">{edicao.manchete.titulo}</p>
      <button type="button" className="botao-pixel mt-3" onClick={() => setAberta(true)}>
        <Newspaper size={14} strokeWidth={3} /> Ler o jornal
      </button>
      <Modal aberto={aberta} titulo="A Gazeta da Rodada" aoFechar={() => setAberta(false)} largura="lg">
        <Jornal e={edicao} liga={liga} porId={porId} />
      </Modal>
    </section>
  )
}
