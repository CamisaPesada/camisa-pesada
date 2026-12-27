// Aba "3. Copa" da Sede na Copa Relampago: campeao, grupos (os 2 primeiros passam), a chave do
// mata-mata em jogo unico e os resultados por rodada. Tudo calculado dos placares (lib/copa.ts).
import { Check, Trophy } from 'lucide-react'
import { EscudoPixel } from '../../componentes/EscudoPixel'
import { TacaPixel } from '../../componentes/TacaPixel'
import {
  COPA,
  FASES_MATA_MATA_COPA,
  NOME_FASE_COPA,
  jogosDaChave,
  letraDoGrupo,
  numeroDeGrupos,
  podioDaCopa,
  primeiraFaseMataMata,
  tabelaDoGrupoCopa,
  vencedorJogoUnico,
} from '../../lib/copa'
import { NOME_ESTADIO_ESPECIAL } from '../../lib/estadio/clubesReais'
import type { Clube, LigaResumo, Partida } from '../../tipos/dominio'
import { Artilharia, ResultadosDaRodada } from './AbaLigaMapa'

type PorId = ReadonlyMap<string, Clube>

interface Props {
  clube: Clube
  liga: LigaResumo
  clubes: Clube[]
  partidas: readonly Partida[]
}

const corDoClube = (c: Clube, meuId: string) => (c.id === meuId ? 'font-bold text-ouro' : c.donoId ? 'text-celeste' : '')

export function TabelaGrupoCopa({ grupo, partidas, porId, meuId }: { grupo: number; partidas: readonly Partida[]; porId: PorId; meuId: string }) {
  const linhas = tabelaDoGrupoCopa(grupo, partidas, (id) => porId.get(id)?.nome ?? '')
  return (
    <div>
      <p className="titulo-pixel mb-1 text-[20px] text-apagado">Grupo {letraDoGrupo(grupo)}</p>
      <div className="border-4 border-sombra bg-noite-2 font-texto text-[14px]">
        <div className="grid grid-cols-[1.2rem_1fr_2rem_2rem_2.4rem] gap-1 border-b-2 border-sombra px-2 py-0.5 text-[11px] text-apagado">
          <span />
          <span>Clube</span>
          <span className="text-center">P</span>
          <span className="text-center">J</span>
          <span className="text-center">SG</span>
        </div>
        {linhas.map((l, i) => {
          const c = porId.get(l.clubeId)
          if (!c) return null
          return (
            <div key={l.clubeId} className={`grid grid-cols-[1.2rem_1fr_2rem_2rem_2.4rem] items-center gap-1 border-l-8 px-2 py-1 ${i < COPA.passam ? 'border-l-gramado' : 'border-l-transparent'}`}>
              <span className="text-apagado">{i + 1}</span>
              <span className="flex min-w-0 items-center gap-1">
                <EscudoPixel escudo={c.escudo} escala={1} />
                <span className={`truncate ${corDoClube(c, meuId)}`}>{c.sigla}</span>
              </span>
              <span className="text-center font-bold text-ouro">{l.pontos}</span>
              <span className="text-center text-apagado">{l.jogos}</span>
              <span className="text-center">{l.saldo > 0 ? `+${l.saldo}` : l.saldo}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Um jogo do mata-mata: os dois clubes, o placar, os penaltis e quem passou. */
export function CaixaJogoUnico({ jogo, porId, meuId }: { jogo: Partida | undefined; porId: PorId; meuId: string }) {
  if (!jogo) {
    return <div className="border-4 border-dashed border-borda bg-noite-2 px-2 py-3 text-center font-texto text-[13px] text-apagado">A definir</div>
  }
  const feito = jogo.status === 'encerrada'
  const passou = feito ? vencedorJogoUnico(jogo) : null
  const linhas = [
    { id: jogo.mandanteId, gols: jogo.golsMandante, pen: jogo.penaltis?.[0] ?? null },
    { id: jogo.visitanteId, gols: jogo.golsVisitante, pen: jogo.penaltis?.[1] ?? null },
  ]
  return (
    <div className="border-4 border-sombra bg-noite-2 font-texto text-[14px]">
      {linhas.map((l) => {
        const c = porId.get(l.id)
        if (!c) return null
        const venceu = passou === l.id
        return (
          <div key={l.id} className={`flex items-center gap-1 border-l-8 px-2 py-1 ${venceu ? 'border-l-gramado bg-gramado-vivo/20' : passou ? 'border-l-transparent text-apagado' : 'border-l-transparent'}`}>
            <EscudoPixel escudo={c.escudo} escala={1} />
            <span className={`min-w-0 flex-1 truncate ${corDoClube(c, meuId)}`}>{c.sigla}</span>
            {venceu && <Check size={14} strokeWidth={4} className="shrink-0 text-gramado" aria-label="passou" />}
            <span className="titulo-pixel w-6 text-center text-[18px]">{feito ? l.gols : '-'}</span>
            {l.pen !== null && <span className="w-9 text-right text-[11px] text-apagado">pên. {l.pen}</span>}
          </div>
        )
      })}
    </div>
  )
}

function ChaveDaCopa({ liga, partidas, porId, meuId }: { liga: LigaResumo & { copa: NonNullable<LigaResumo['copa']> }; partidas: readonly Partida[]; porId: PorId; meuId: string }) {
  const fases = FASES_MATA_MATA_COPA.slice(FASES_MATA_MATA_COPA.indexOf(primeiraFaseMataMata(liga.copa.tamanho)))
  // Jogos de cada fase: metade dos da fase anterior (a 1a fase tem 1 por grupo)
  const vagas = (i: number) => (liga.copa.tamanho / COPA.porGrupo) / 2 ** i
  return (
    <section className="caixa-rpg">
      <h3 className="titulo-pixel mb-1 text-[24px] text-ouro">Mata-mata</h3>
      <p className="mb-3 font-texto text-[13px] text-apagado">
        Jogo único, a melhor campanha nos grupos em casa e empate direto nos pênaltis. Final no {NOME_ESTADIO_ESPECIAL[liga.copa.estadioFinal]}, em campo neutro.
      </p>
      <div className="grid gap-4 overflow-x-auto" style={{ gridTemplateColumns: `repeat(${fases.length}, minmax(9.5rem, 1fr))` }}>
        {fases.map((f, i) => {
          const jogos = jogosDaChave(partidas, f)
          return (
            <div key={f} className="flex flex-col justify-around gap-3">
              <p className="titulo-pixel text-center text-[18px] text-apagado">
                {NOME_FASE_COPA[f]}
                {f === 'final_unica' ? ' 🏆' : ''}
              </p>
              {Array.from({ length: vagas(i) }, (_, k) => (
                <CaixaJogoUnico key={k} jogo={jogos[k]} porId={porId} meuId={meuId} />
              ))}
            </div>
          )
        })}
      </div>
    </section>
  )
}

export function AbaCopa({ clube, liga, clubes, partidas }: Props) {
  if (!liga.copa) return null
  const copa = liga.copa
  const porId = new Map(clubes.map((c) => [c.id, c]))
  const grupos = numeroDeGrupos(partidas)
  const podio = podioDaCopa(partidas)
  const campeao = podio ? porId.get(podio.campeao) : undefined
  const vice = podio ? porId.get(podio.vice) : undefined
  return (
    <div className="space-y-5">
      {campeao && (
        <section className="caixa-rpg flex flex-wrap items-center gap-4 !border-ouro">
          <TacaPixel tipo="campeao" escala={3} titulo="Taça da copa" />
          <div className="min-w-0 flex-1">
            <p className="font-texto text-[14px] text-apagado">Campeão da {liga.nome}</p>
            <p className="titulo-pixel flex items-center gap-2 text-[34px] text-ouro">
              <EscudoPixel escudo={campeao.escudo} escala={2} /> {campeao.nome}
            </p>
            {vice && <p className="font-texto text-[14px] text-apagado">Vice: {vice.nome}</p>}
          </div>
          {campeao.id === clube.id && (
            <span className="selo-pixel flex items-center gap-1 !bg-gramado-vivo !text-sombra">
              <Trophy size={12} /> É CAMPEÃO!
            </span>
          )}
        </section>
      )}
      {grupos === 0 ? (
        <section className="caixa-rpg">
          <h3 className="titulo-pixel mb-2 text-[24px] text-ouro">Fase de grupos</h3>
          <p className="font-texto text-[15px]">
            Os {copa.tamanho} clubes caem em {copa.tamanho / COPA.porGrupo} grupos de 4 quando o Mercado fecha (no máximo 1 técnico por grupo, enquanto der).
            Cada um joga 3 vezes e os 2 primeiros de cada grupo vão para o mata-mata.
          </p>
        </section>
      ) : (
        <section className="caixa-rpg">
          <h3 className="titulo-pixel mb-1 text-[24px] text-ouro">Fase de grupos</h3>
          <p className="mb-3 font-texto text-[13px] text-apagado">Turno único (3 rodadas). Os 2 primeiros de cada grupo (faixa verde) passam.</p>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: grupos }, (_, i) => (
              <TabelaGrupoCopa key={i} grupo={i + 1} partidas={partidas} porId={porId} meuId={clube.id} />
            ))}
          </div>
        </section>
      )}
      <ChaveDaCopa liga={{ ...liga, copa }} partidas={partidas} porId={porId} meuId={clube.id} />
      {partidas.length > 0 && (
        <div className="grid gap-5 lg:grid-cols-2">
          <ResultadosDaRodada divisao="A" partidas={partidas} porId={porId} rodadaAtual={liga.rodadaAtual} meuId={clube.id} />
          <Artilharia divisao="A" partidas={partidas} porId={porId} titulo="Artilharia da copa" />
        </div>
      )}
    </div>
  )
}
