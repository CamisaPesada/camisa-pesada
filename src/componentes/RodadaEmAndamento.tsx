// Caminho depois do apito (proposta aprovada pelo dono em 2026-12-29): a trilha da rodada em 4 etapas e
// a lista dos jogos de tecnico (o seu, os que faltam com o placar ao vivo e os que terminaram). Usados no
// quadro "E agora?" do pos-jogo e no card da rodada da Sede. So informa.
import { CalendarClock, Check, Goal, Hourglass, ListOrdered, Radio, Users, type LucideIcon } from 'lucide-react'
import { Fragment } from 'react'
import type { PlacarAoVivo } from '../contexto/useMesa'
import { ETAPAS_DA_RODADA, type EtapaDaRodada, type JogoDeTecnico } from '../lib/rodadaEmAndamento'
import type { Clube } from '../tipos/dominio'
import { EscudoPixel } from './EscudoPixel'

const ORDEM: readonly EtapaDaRodada[] = ETAPAS_DA_RODADA.map((e) => e.id)
const ICONE: Readonly<Record<EtapaDaRodada, LucideIcon>> = { meu_jogo: Goal, amigos: Users, resultado: ListOrdered, proximo: CalendarClock }

/** Seu jogo -> Amigos jogando -> Resultado da rodada -> Proximo jogo (as feitas em verde, a atual em ouro). */
export function TrilhaDaRodada({ etapa, meuPlacar, semMeuJogo = false }: { etapa: EtapaDaRodada; meuPlacar?: string | null; semMeuJogo?: boolean }) {
  const agora = ORDEM.indexOf(etapa)
  return (
    <ol className="flex flex-wrap items-center gap-1.5" aria-label="Etapas da rodada">
      {ETAPAS_DA_RODADA.map((e, i) => {
        const feita = i < agora
        const atual = i === agora
        const rotulo = e.id === 'meu_jogo' ? (semMeuJogo ? 'Seu clube folga' : meuPlacar && feita ? `Seu jogo: ${meuPlacar}` : e.rotulo) : e.rotulo
        return (
          <Fragment key={e.id}>
            {i > 0 && <span aria-hidden className={`h-[3px] w-2 sm:w-4 ${feita || atual ? 'bg-gramado-vivo' : 'bg-borda'}`} />}
            {/* Mesmas caixinhas do passo a passo do pre-jogo (pedido do dono em 2026-12-29) */}
            <li
              aria-current={atual ? 'step' : undefined}
              className={`flex items-center gap-1 rounded border-2 px-1.5 py-0.5 font-texto text-[12px] font-extrabold ${
                atual ? 'border-ouro-escuro bg-ouro-vivo text-sombra outline outline-2 outline-offset-1 outline-ouro-vivo' : feita ? 'border-gramado-escuro bg-gramado-vivo text-sombra' : 'border-borda'
              }`}
            >
              {(() => {
                const Icone = feita ? Check : atual && e.id === 'amigos' ? Hourglass : ICONE[e.id]
                return <Icone size={12} strokeWidth={3} aria-hidden />
              })()}
              {rotulo}
            </li>
          </Fragment>
        )
      })}
    </ol>
  )
}

interface PropsLista {
  jogos: readonly JogoDeTecnico[]
  clubes: readonly Clube[]
  aoVivo: ReadonlyMap<string, PlacarAoVivo>
  /** IA x IA da rodada (so contados: saem quando a rodada fecha). */
  daIA: number
  /** Placar do proprio jogo antes de o banco gravar (pos-jogo). */
  meuPlacar?: [number, number] | null
}

/** Os jogos de tecnico da rodada, um por linha: o seu, os que faltam (com o placar ao vivo) e os que terminaram. */
export function JogosDosTecnicos({ jogos, clubes, aoVivo, daIA, meuPlacar = null }: PropsLista) {
  const porId = new Map(clubes.map((c) => [c.id, c]))
  return (
    <ul className="grid gap-2 sm:grid-cols-2" aria-label="Jogos de técnico da rodada">
      {jogos.map((j) => {
        const m = porId.get(j.partida.mandanteId)
        const v = porId.get(j.partida.visitanteId)
        if (!m || !v) return null
        const vivo = aoVivo.get(j.partida.id)
        const placar: [number, number] | null =
          j.partida.status === 'encerrada' ? [j.partida.golsMandante, j.partida.golsVisitante] : j.meu && meuPlacar ? meuPlacar : vivo ? vivo.placar : null
        const tecnicos = [m, v].filter((c) => c.donoId).map((c) => c.donoApelido ?? c.sigla)
        const pendente = !j.terminou
        let selo
        if (j.meu) selo = <span className="selo-pixel !bg-gramado-vivo !text-sombra">o seu</span>
        else if (pendente && vivo)
          selo = (
            <span className="selo-pixel flex items-center gap-1 !bg-ouro-vivo !text-sombra">
              <Radio size={11} strokeWidth={3} /> ao vivo • gol aos {vivo.minuto}'
            </span>
          )
        else if (pendente) selo = (
            <span className="selo-pixel flex min-w-0 max-w-full whitespace-nowrap !bg-ouro-vivo !text-sombra">
              falta •&nbsp;<span className="min-w-0 truncate">{tecnicos.join(' x ')}</span>
            </span>
          )
        else
          selo = (
            <span className="selo-pixel flex min-w-0 max-w-full whitespace-nowrap">
              <span className="min-w-0 truncate">{tecnicos.join(' x ')}</span>&nbsp;terminou
            </span>
          )
        return (
          <li
            key={j.partida.id}
            className={`flex min-w-0 items-center gap-2 border-2 px-2 py-1.5 ${pendente && !j.meu ? 'border-ouro-escuro bg-ouro-vivo/15' : 'border-borda'}`}
          >
            {pendente && !j.meu ? <Hourglass size={14} strokeWidth={3} className="shrink-0 text-ouro-escuro" /> : <Check size={14} strokeWidth={3} className="shrink-0 text-gramado" />}
            <span className="flex shrink-0 items-center gap-2">
            <EscudoPixel escudo={m.escudo} escala={1} titulo={m.nome} />
            <span className="titulo-pixel whitespace-nowrap text-[20px] leading-none">
              {m.sigla} {placar ? `${placar[0]} x ${placar[1]}` : 'x'} {v.sigla}
            </span>
            <EscudoPixel escudo={v.escudo} escala={1} titulo={v.nome} />
            </span>
            <span className="ml-auto flex min-w-0 justify-end font-texto text-[12px]" title={tecnicos.join(' x ')}>{selo}</span>
          </li>
        )
      })}
      {daIA > 0 && (
        <li className="flex items-center border-2 border-dashed border-borda px-2 py-1.5 font-texto text-[13px] text-apagado sm:col-span-2">
          + {daIA} {daIA === 1 ? 'jogo da IA: calculado' : 'jogos da IA: calculados'} quando a rodada fechar
        </li>
      )}
    </ul>
  )
}
