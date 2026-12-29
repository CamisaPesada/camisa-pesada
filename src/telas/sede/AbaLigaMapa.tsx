// Aba 3 da Sede: classificacao Series A, B e C (faixas verde e vermelha) e chaveamento das fases finais.
// A e B: Mata-Mata do G4. C: formato real (2a fase em 2 grupos de 4 e final entre os lideres).
import { ArrowDown, ArrowUp, Check, ChevronLeft, ChevronRight, Goal, Trophy, MousePointerClick } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { CanvasPixel } from '../../componentes/CanvasPixel'
import { useJogo } from '../../contexto/useJogo'
import { COR_MARCADOR, MAPA_ALTURA, MAPA_LARGURA, desenharMapaDaLiga, pixelDoMapa } from '../../lib/mapaBrasil'
import { EscudoPixel } from '../../componentes/EscudoPixel'
import { TacaPixel } from '../../componentes/TacaPixel'
import {
  DIVISOES,
  SERIE_C,
  faixaVerde,
  faixaVermelha,
  formatoDivisao,
  legendaFaixaVerde,
  legendaFaixaVermelha,
  regraAcessoRebaixamento,
  rodadasPrimeiraFase,
} from '../../lib/divisoes'
import { artilharia, type ResultadoLetra } from '../../lib/temporada/classificacao'
import { assistencias } from '../../lib/numerosDoJogador'
import { tabelaDaDivisao } from '../../lib/temporada/rodada'
import { movimentoNaTabela, pontosAte } from '../../lib/rpg'
import { confrontos, rotuloDoJogo, tabelaDoGrupo, vencedorDoConfronto } from '../../lib/temporada/fases'
import type { Clube, ClubeDaLiga, Divisao, DivisaoDoJogo, Jogador, LigaResumo, Partida, Rivalidade, Trofeu } from '../../tipos/dominio'
import { COMPETICOES, NOME_COMPETICAO, ehCompeticaoCopa, nomeDoTorneio } from '../../lib/competicoes'
import { AbaCompeticao } from './AbaCompeticao'
import { BotaoFicha, FichaDoClube } from './FichaDoClube'
import { ContextoAbrirFicha } from './abrirFicha'

interface Props {
  clube: ClubeDaLiga
  liga: LigaResumo
  clubes: Clube[]
  partidas: readonly Partida[]
  trofeus: readonly Trofeu[]
  /** Elencos para a Ficha do clube (item 38). */
  jogadores?: readonly Jogador[]
}

const COR_FORMA: Record<ResultadoLetra, string> = {
  V: '!bg-gramado-vivo !text-sombra',
  E: '!bg-ouro-vivo !text-sombra',
  D: '!bg-perigo-vivo !text-white',
}

/**
 * Placares de uma rodada da divisao (ou da copa), com setas para andar pelo calendario. Com as copas
 * no calendario as rodadas do ano pulam numeros: as setas andam so pelas rodadas com jogo deste torneio.
 */
export function ResultadosDaRodada({ divisao, partidas, porId, rodadaAtual, meuId }: { divisao: DivisaoDoJogo; partidas: readonly Partida[]; porId: ReadonlyMap<string, Clube>; rodadaAtual: number; meuId: string }) {
  const rodadas = [...new Set(partidas.filter((p) => p.divisao === divisao).map((p) => p.rodada))].sort((a, b) => a - b)
  const total = rodadas.length
  // Comeca na ultima rodada que ja passou (ou na 1a): quem chega quer ver o que acabou de acontecer
  const passadas = rodadas.filter((r) => r < rodadaAtual).length
  const inicial = Math.max(0, passadas - 1)
  const [escolhida, setEscolhida] = useState<number | null>(null)
  if (total === 0) return null
  const indice = Math.min(escolhida ?? inicial, total - 1)
  const rodada = rodadas[indice]
  const jogos = partidas.filter((p) => p.divisao === divisao && p.rodada === rodada)
  const copa = ehCompeticaoCopa(divisao)
  const sigla = (id: string) => porId.get(id)?.sigla ?? '???'
  const cor = (id: string) => (id === meuId ? 'font-bold text-ouro' : porId.get(id)?.donoId ? 'text-celeste' : '')
  return (
    <section className="caixa-rpg">
      <div className="mb-2 flex items-center gap-2">
        <h3 className="titulo-pixel text-[20px] text-ouro">{copa ? `Jogos ${indice + 1}` : `Rodada ${indice + 1}`}</h3>
        <span className="font-texto text-[13px] text-apagado">
          de {total}
          {jogos[0] && jogos[0].fase !== 'pontos_corridos' ? ` • ${rotuloDoJogo(jogos[0], partidas).replace(`${nomeDoTorneio(divisao)} • `, '').replace('Copa • ', '')}` : ''}
        </span>
        <span className="ml-auto flex gap-1">
          <button type="button" className="botao-pixel fantasma !px-2 !py-1" aria-label="Rodada anterior" disabled={indice <= 0} onClick={() => setEscolhida(indice - 1)}>
            <ChevronLeft size={14} strokeWidth={3} />
          </button>
          <button type="button" className="botao-pixel fantasma !px-2 !py-1" aria-label="Próxima rodada" disabled={indice >= total - 1} onClick={() => setEscolhida(indice + 1)}>
            <ChevronRight size={14} strokeWidth={3} />
          </button>
        </span>
      </div>
      <ul className="space-y-1">
        {jogos.map((p) => {
          const m = porId.get(p.mandanteId)
          const v = porId.get(p.visitanteId)
          return (
            <li key={p.id} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-b-2 border-sombra/20 py-1 font-texto text-[14px]">
              <span className="flex items-center justify-end gap-2">
                <BotaoFicha clubeId={p.mandanteId} className={cor(p.mandanteId)}>
                  {sigla(p.mandanteId)}
                </BotaoFicha>
                {m && <EscudoPixel escudo={m.escudo} escala={1} />}
              </span>
              <span className="titulo-pixel min-w-[56px] text-center text-[20px]">
                {p.status === 'encerrada' ? `${p.golsMandante} x ${p.golsVisitante}` : <span className="text-apagado">x</span>}
                {p.penaltis && <span className="block font-texto text-[11px] text-apagado">pên. {p.penaltis[0]} x {p.penaltis[1]}</span>}
              </span>
              <span className="flex items-center gap-2">
                {v && <EscudoPixel escudo={v.escudo} escala={1} />}
                <BotaoFicha clubeId={p.visitanteId} className={cor(p.visitanteId)}>
                  {sigla(p.visitanteId)}
                </BotaoFicha>
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

type VistaNumeros = 'gols' | 'assistencias' | 'cartoes'

/**
 * Artilharia do torneio. Com os elencos (aba Liga & Mapa), tambem as assistencias e os cartoes que valem
 * agora naquela competicao (item 41: cada competicao conta os seus).
 */
export function Artilharia({ divisao, partidas, porId, titulo, jogadores }: { divisao: DivisaoDoJogo; partidas: readonly Partida[]; porId: ReadonlyMap<string, Clube>; titulo?: string; jogadores?: readonly Jogador[] }) {
  const [vista, setVista] = useState<VistaNumeros>('gols')
  const doTorneio = partidas.filter((p) => p.divisao === divisao && p.status === 'encerrada')
  const nomes = useMemo(() => new Map((jogadores ?? []).map((j) => [j.id, j.nome])), [jogadores])
  const sigla = (id: string) => porId.get(id)?.sigla ?? '???'
  const linhas: Array<{ jogadorId: string; nome: string; clubeId: string; valor: ReactNode; numero: number }> =
    vista === 'gols'
      ? artilharia(doTorneio, 10).map((a) => ({ jogadorId: a.jogadorId, nome: a.nome, clubeId: a.clubeId, valor: a.gols, numero: a.gols }))
      : vista === 'assistencias'
        ? assistencias(doTorneio, (id) => nomes.get(id), 10).map((a) => ({ jogadorId: a.jogadorId, nome: a.nome, clubeId: a.clubeId, valor: a.assistencias, numero: a.assistencias }))
        : cartoesDaCompeticao(divisao, jogadores ?? [], porId)
  const vazio = vista === 'gols' ? 'Nenhum gol ainda. A bola vai rolar!' : vista === 'assistencias' ? 'Nenhuma assistência ainda.' : 'Ninguém pendurado nem suspenso nesta competição.'
  return (
    <section className="caixa-rpg">
      <h3 className="titulo-pixel mb-2 flex items-center gap-2 text-[20px] text-ouro">
        <Goal size={14} /> {titulo ?? `${vista === 'gols' ? 'Artilharia' : vista === 'assistencias' ? 'Assistências' : 'Cartões'} — ${nomeDoTorneio(divisao)}`}
      </h3>
      {jogadores && (
        <div className="mb-2 flex flex-wrap gap-1" role="group" aria-label="Números da competição">
          {(
            [
              ['gols', 'Gols'],
              ['assistencias', 'Assistências'],
              ['cartoes', 'Cartões'],
            ] as const
          ).map(([v, rotulo]) => (
            <button key={v} type="button" className="aba-pixel !px-2 !py-0.5 !text-[12px]" aria-pressed={vista === v} onClick={() => setVista(v)}>
              {rotulo}
            </button>
          ))}
        </div>
      )}
      {linhas.length === 0 ? (
        <p className="font-texto text-[14px] text-apagado">{vazio}</p>
      ) : (
        <ol className="space-y-1">
          {linhas.map((a, i) => (
            <li key={a.jogadorId} className="flex items-center gap-2 font-texto text-[14px]">
              <span className="w-5 text-right text-apagado">{i + 1}</span>
              <span className="flex-1 truncate">
                <BotaoFicha clubeId={a.clubeId} jogadorId={a.jogadorId}>
                  {a.nome}
                </BotaoFicha>{' '}
                <span className="text-apagado">({sigla(a.clubeId)})</span>
              </span>
              <span className={vista === 'cartoes' ? '' : 'titulo-pixel text-[20px] text-ouro'}>{a.valor}</span>
            </li>
          ))}
        </ol>
      )}
      {vista === 'cartoes' && <p className="mt-2 font-texto text-[11px] text-apagado">3 amarelos ou 1 vermelho suspendem 1 jogo desta competição. Cartões de outra competição não contam aqui.</p>}
    </section>
  )
}

/** Pendurados e suspensos da competicao agora (Series: contadores de sempre; copas: os da copa). */
function cartoesDaCompeticao(divisao: DivisaoDoJogo, jogadores: readonly Jogador[], porId: ReadonlyMap<string, Clube>) {
  const copa = ehCompeticaoCopa(divisao)
  return jogadores
    .flatMap((j) => {
      if (!j.clubeId) return []
      const clube = porId.get(j.clubeId)
      if (!clube || (!copa && clube.divisao !== divisao)) return []
      const k = copa ? j.cartoesCopas?.[divisao] : { amarelos: j.amarelosAcumulados ?? 0, suspenso: j.suspensoRodadas ?? 0 }
      if (!k || (k.amarelos === 0 && k.suspenso === 0)) return []
      const numero = k.suspenso > 0 ? 100 + k.suspenso : k.amarelos
      const valor =
        k.suspenso > 0 ? (
          <span className="selo-pixel !bg-perigo-vivo !px-1 !py-0 !text-[11px] !text-white">Suspenso</span>
        ) : (
          <span className={`selo-pixel !px-1 !py-0 !text-[11px] ${k.amarelos >= 2 ? '!bg-ouro-vivo !text-sombra' : ''}`}>
            {k.amarelos} {k.amarelos === 1 ? 'amarelo' : 'amarelos'}
          </span>
        )
      return [{ jogadorId: j.id, nome: j.nome, clubeId: j.clubeId, valor, numero }]
    })
    .sort((a, b) => b.numero - a.numero || a.nome.localeCompare(b.nome))
    .slice(0, 12)
}

const caixa = (texto: string) => (
  <span className="block border-4 border-sombra bg-noite-2 px-3 py-2 font-texto text-[14px]">{texto}</span>
)

type PorId = ReadonlyMap<string, Clube>

/** Confronto de ida e volta: placar de cada jogo, o somado, os penaltis e quem passou. */
function CaixaConfronto({ ida, volta, porId, meuId }: { ida: Partida; volta: Partida | null; porId: PorId; meuId: string }) {
  // A volta e na casa da melhor campanha (o visitante da ida)
  const linhas = [
    { id: ida.visitanteId, gIda: ida.golsVisitante, gVolta: volta?.golsMandante ?? 0, pen: volta?.penaltis?.[0] ?? null },
    { id: ida.mandanteId, gIda: ida.golsMandante, gVolta: volta?.golsVisitante ?? 0, pen: volta?.penaltis?.[1] ?? null },
  ]
  const idaFeita = ida.status === 'encerrada'
  const voltaFeita = !!volta && volta.status === 'encerrada'
  const passou = idaFeita && volta && voltaFeita ? vencedorDoConfronto(ida, volta) : null
  const numero = 'w-9 shrink-0 text-center'
  return (
    <div className="border-4 border-sombra bg-noite-2 font-texto text-[14px]">
      <div className="flex items-center gap-1 border-b-2 border-sombra px-2 py-1 text-[11px] text-apagado">
        <span className="flex-1">Rodadas {ida.rodada} e {ida.rodada + 1}</span>
        <span className={numero}>Ida</span>
        <span className={numero}>Volta</span>
        <span className={numero}>Total</span>
      </div>
      {linhas.map((l) => {
        const c = porId.get(l.id)
        if (!c) return null
        const venceu = passou === l.id
        return (
          <div key={l.id} className={`flex items-center gap-1 border-l-8 px-2 py-1 ${venceu ? 'border-l-gramado bg-gramado-vivo/20 font-bold' : passou ? 'border-l-transparent text-apagado' : 'border-l-transparent'}`}>
            <span className="flex min-w-0 flex-1 items-center gap-1">
              <EscudoPixel escudo={c.escudo} escala={1} />
              <span className={`truncate ${c.id === meuId ? 'text-ouro' : c.donoId ? 'text-celeste' : ''}`}>{c.sigla}</span>
              {venceu && <Check size={14} strokeWidth={4} className="shrink-0 text-gramado" aria-label="passou" />}
            </span>
            <span className={numero}>{idaFeita ? l.gIda : '-'}</span>
            <span className={numero}>{voltaFeita ? l.gVolta : '-'}</span>
            <span className={`${numero} titulo-pixel text-[18px]`}>
              {idaFeita ? l.gIda + (voltaFeita ? l.gVolta : 0) : '-'}
              {l.pen !== null && <span className="block font-texto text-[10px] leading-none text-apagado">pên. {l.pen}</span>}
            </span>
          </div>
        )
      })}
    </div>
  )
}

/** Grupo da 2a fase da Serie C: mini-tabela com os 2 que sobem em verde. */
function TabelaGrupo({ grupo, partidas, porId, posicao, meuId }: { grupo: number; partidas: readonly Partida[]; porId: PorId; posicao: ReadonlyMap<string, number>; meuId: string }) {
  const linhas = tabelaDoGrupo(grupo, partidas, posicao)
  return (
    <div>
      <p className="titulo-pixel mb-1 text-[20px] text-apagado">Grupo {grupo}</p>
      <div className="border-4 border-sombra bg-noite-2 font-texto text-[14px]">
        {linhas.map((l, i) => {
          const c = porId.get(l.clubeId)
          if (!c) return null
          return (
            <div key={l.clubeId} className={`grid grid-cols-[1.2rem_1fr_2rem_2rem_2.4rem] items-center gap-1 border-l-8 px-2 py-1 ${i < SERIE_C.sobemPorGrupo ? 'border-l-gramado' : 'border-l-transparent'}`}>
              <span className="text-apagado">{i + 1}</span>
              <span className="flex min-w-0 items-center gap-1">
                <EscudoPixel escudo={c.escudo} escala={1} />
                <span className={`truncate ${c.id === meuId ? 'text-ouro' : c.donoId ? 'text-celeste' : ''}`}>{c.sigla}</span>
              </span>
              <span className="text-center font-bold text-ouro">{l.pontos}</span>
              <span className="text-center text-apagado">{l.jogos}J</span>
              <span className="text-center">{l.saldo > 0 ? `+${l.saldo}` : l.saldo}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Serie C real: 2a fase com 2 grupos de 4 (ida e volta) e final entre os lideres. */
function SegundaFaseSerieC({ partidas, porId, posicao, meuId }: { partidas: readonly Partida[]; porId: PorId; posicao: ReadonlyMap<string, number>; meuId: string }) {
  const daC = partidas.filter((p) => p.divisao === 'C')
  const temGrupos = daC.some((p) => p.fase === 'segunda_fase')
  const final = confrontos(daC, 'C', 'final')[0]
  return (
    <section className="caixa-rpg">
      <h3 className="titulo-pixel mb-4 text-[20px] text-ouro">2ª Fase — Série C</h3>
      <div className="space-y-3">
        <div className="space-y-4">
          {temGrupos
            ? [1, 2].map((g) => <TabelaGrupo key={g} grupo={g} partidas={daC} porId={porId} posicao={posicao} meuId={meuId} />)
            : SERIE_C.gruposSegundaFase.map((grupo, i) => (
                <div key={grupo.join('-')}>
                  <p className="titulo-pixel mb-1 text-[20px] text-apagado">Grupo {i + 1}</p>
                  {grupo.map((pos) => (
                    <span key={pos}>{caixa(`${pos}º da 1ª fase`)}</span>
                  ))}
                </div>
              ))}
        </div>
        <ArrowDown size={20} className="mx-auto text-apagado" aria-hidden />
        <div>
          <p className="titulo-pixel mb-1 text-[20px] text-ouro">Final</p>
          {final ? (
            <CaixaConfronto ida={final.ida} volta={final.volta} porId={porId} meuId={meuId} />
          ) : (
            <>
              {caixa('Líder do Grupo 1')}
              {caixa('Líder do Grupo 2')}
            </>
          )}
          <p className="mt-2 font-texto text-[13px] text-apagado">
            Ida e volta dentro de cada grupo. Os {SERIE_C.sobemPorGrupo} primeiros de cada grupo sobem para a Série B. Desempate: vitórias, saldo, gols e a campanha na 1ª fase.
          </p>
        </div>
      </div>
    </section>
  )
}

function Chaveamento({ divisao, partidas, porId, posicao, meuId }: { divisao: Divisao; partidas: readonly Partida[]; porId: PorId; posicao: ReadonlyMap<string, number>; meuId: string }) {
  if (formatoDivisao(divisao) === 'serie_c_real') return <SegundaFaseSerieC partidas={partidas} porId={porId} posicao={posicao} meuId={meuId} />
  const daDivisao = partidas.filter((p) => p.divisao === divisao)
  const semis = confrontos(daDivisao, divisao, 'semifinal')
  const final = confrontos(daDivisao, divisao, 'final')[0]
  // A semifinal 1 e a do 1o colocado (1o x 4o)
  const ordenadas = [...semis].sort((a, b) => (posicao.get(a.ida.visitanteId) ?? 99) - (posicao.get(b.ida.visitanteId) ?? 99))
  return (
    <section className="caixa-rpg">
      <h3 className="titulo-pixel mb-4 text-[20px] text-ouro">Mata-Mata do G4 — Série {divisao}</h3>
      <div className="space-y-3">
        <div className="space-y-4">
          {ordenadas.length === 2
            ? ordenadas.map((c, i) => (
                <div key={c.ida.id}>
                  <p className="titulo-pixel mb-1 text-[20px] text-apagado">Semifinal {i + 1}</p>
                  <CaixaConfronto ida={c.ida} volta={c.volta} porId={porId} meuId={meuId} />
                </div>
              ))
            : (
              <>
                <div>
                  <p className="titulo-pixel mb-1 text-[20px] text-apagado">Semifinal 1</p>
                  {caixa('1º colocado')}
                  {caixa('4º colocado')}
                </div>
                <div>
                  <p className="titulo-pixel mb-1 text-[20px] text-apagado">Semifinal 2</p>
                  {caixa('2º colocado')}
                  {caixa('3º colocado')}
                </div>
              </>
            )}
        </div>
        <ArrowDown size={20} className="mx-auto text-apagado" aria-hidden />
        <div>
          <p className="titulo-pixel mb-1 text-[20px] text-ouro">Final</p>
          {final ? (
            <CaixaConfronto ida={final.ida} volta={final.volta} porId={porId} meuId={meuId} />
          ) : (
            <>
              {caixa('Vencedor SF1')}
              {caixa('Vencedor SF2')}
            </>
          )}
          <p className="mt-2 font-texto text-[13px] text-apagado">
            Ida e volta: a melhor campanha decide em casa. Empate no placar somado vai para os pênaltis. Premiação para campeão, vice, 3º e 4º.
          </p>
        </div>
      </div>
    </section>
  )
}

/** Campeoes de cada temporada (trofeus de campeao). */
function HistoricoDeCampeoes({ trofeus, porId, liga, meuId }: { trofeus: readonly Trofeu[]; porId: PorId; liga: LigaResumo; meuId: string }) {
  const campeoes = trofeus.filter((t) => t.tipo === 'campeao')
  const temporadas = [...new Set(campeoes.map((t) => t.temporada))].sort((a, b) => b - a)
  return (
    <>
      <h3 className="titulo-pixel mb-2 mt-4 flex items-center gap-2 text-[20px] text-ouro">
        <Trophy size={14} /> Histórico de Campeões
      </h3>
      {temporadas.length === 0 ? (
        <p className="font-texto text-[15px] text-apagado">Temporada {liga.temporadaAtual} em disputa. O primeiro campeão ainda vai nascer.</p>
      ) : (
        <ul className="space-y-2">
          {temporadas.map((t) => (
            <li key={t} className="border-4 border-sombra bg-noite-2 px-2 py-1">
              <p className="titulo-pixel text-[18px] text-apagado">Temporada {t}</p>
              {[...DIVISOES, ...COMPETICOES].map((d) => {
                const tr = campeoes.find((x) => x.temporada === t && x.divisao === d)
                const c = tr ? porId.get(tr.clubeId) : undefined
                if (!c) return null
                return (
                  <p key={d} className="flex items-center gap-2 font-texto text-[14px]">
                    <TacaPixel tipo="campeao" escala={1} />
                    <span className="w-28 shrink-0 truncate text-apagado">{nomeDoTorneio(d)}</span>
                    <EscudoPixel escudo={c.escudo} escala={1} />
                    <span className={c.id === meuId ? 'font-bold text-ouro' : c.donoId ? 'text-celeste' : ''}>{c.nome}</span>
                  </p>
                )
              })}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

/** Marcador da legenda igual ao do mapa (mesmas cores de `COR_MARCADOR`). */
function MarcadorLegenda({ tipo }: { tipo: 'meu' | 'amigo' | 'ia' | 'classico' }) {
  if (tipo === 'meu')
    return (
      <span className="relative inline-block h-5 w-4 shrink-0" aria-hidden>
        <span className="absolute left-0 top-0 h-full w-[3px] bg-[#101018]" />
        <span className="absolute left-0 top-0 h-3 w-4 border-[3px] border-[#101018]" style={{ background: COR_MARCADOR.meu }} />
      </span>
    )
  if (tipo === 'amigo') return <span className="inline-block h-4 w-4 shrink-0 border-[3px] border-white outline outline-[3px] outline-[#101018]" style={{ background: COR_MARCADOR.amigo }} aria-hidden />
  if (tipo === 'ia') return <span className="mx-0.5 inline-block h-3 w-3 shrink-0 border-[3px] border-[#101018]" style={{ background: COR_MARCADOR.ia }} aria-hidden />
  return <span className="inline-block h-0 w-5 shrink-0 border-t-[3px] border-dashed border-[#e83838]" aria-hidden />
}

/** Mapa Vivo do Brasil: sedes da divisao escolhida (todas, na Copa) e os classicos da liga; toque num clube para ver quem e. */
function MapaDaLiga({ clube, liga, clubes, divisao }: { clube: ClubeDaLiga; liga: LigaResumo; clubes: readonly Clube[]; divisao: Divisao }) {
  const { repo } = useJogo()
  const [rivalidades, setRivalidades] = useState<{ ligaId: string; lista: readonly Rivalidade[] } | null>(null)
  const [escolhido, setEscolhido] = useState<string | null>(null)
  useEffect(() => {
    let vivo = true
    repo.listarRivalidades(liga.id).then(
      (lista) => {
        if (vivo) setRivalidades({ ligaId: liga.id, lista })
      },
      () => {
        if (vivo) setRivalidades({ ligaId: liga.id, lista: [] })
      },
    )
    return () => {
      vivo = false
    }
  }, [repo, liga.id])
  const porId = new Map(clubes.map((c) => [c.id, c]))
  const lista = rivalidades?.ligaId === liga.id ? rivalidades.lista : null
  const copa = !!liga.copa
  const meuId = clube.id
  const { naTela, classicos } = useMemo(() => {
    const daVez = copa ? clubes : clubes.filter((c) => c.divisao === divisao)
    const ids = new Set(daVez.map((c) => c.id))
    const classicos = (lista ?? []).filter((r) => ids.has(r.clubeAId) || ids.has(r.clubeBId))
    // O rival de outra divisao tambem aparece, para a linha do classico ter as duas pontas
    for (const r of classicos) for (const id of [r.clubeAId, r.clubeBId]) ids.add(id)
    return { naTela: clubes.filter((c) => ids.has(c.id)), classicos }
  }, [clubes, divisao, copa, lista])
  const tipo = (c: Clube) => (c.id === meuId ? ('meu' as const) : c.donoId ? ('amigo' as const) : null)
  const selecionado = escolhido && naTela.some((c) => c.id === escolhido) ? escolhido : null
  const pixels = useMemo(
    () =>
      desenharMapaDaLiga(
        naTela.map((c) => ({ id: c.id, lat: c.lat, lng: c.lng, destaque: c.id === meuId ? ('meu' as const) : c.donoId ? ('amigo' as const) : null })),
        classicos.map((r) => [r.clubeAId, r.clubeBId] as const),
        selecionado,
      ),
    [naTela, classicos, meuId, selecionado],
  )
  const info = selecionado ? porId.get(selecionado) : undefined
  // Clubes colados no escolhido (mesma regiao do desenho): viram botoes no cartao, porque o toque pega so o de cima
  const vizinhos = info
    ? naTela.filter((c) => {
        if (c.id === info.id) return false
        const [ax, ay] = pixelDoMapa(info.lat, info.lng)
        const [bx, by] = pixelDoMapa(c.lat, c.lng)
        return Math.abs(ax - bx) <= 5 && Math.abs(ay - by) <= 5
      })
    : []
  const contagem = { meu: 0, amigo: 0, ia: 0 }
  for (const c of naTela) contagem[tipo(c) ?? 'ia'] += 1
  return (
    <section className="caixa-rpg">
      <h3 className="titulo-pixel mb-2 text-[20px] text-ouro">Mapa do Brasil {liga.copa ? '' : `• Série ${divisao}`}</h3>
      <div className="flex flex-wrap items-start gap-4">
        <div className="@container relative w-full max-w-[576px] border-4 border-sombra shadow-[4px_4px_0_var(--sombra)]">
          <p className="titulo-pixel pointer-events-none absolute inset-x-[12%] top-[3%] truncate border-4 border-ouro-vivo bg-[#0c1438] px-2 py-0.5 text-center text-[clamp(15px,5.5cqw,28px)] leading-tight text-white shadow-[3px_3px_0_#000]" aria-hidden>
            {liga.copa ? 'COPA' : `SÉRIE ${divisao}`}
            {classicos.length > 0 && <span className="text-ouro-vivo"> • {classicos.length} {classicos.length === 1 ? 'CLÁSSICO' : 'CLÁSSICOS'}</span>}
          </p>
          <CanvasPixel largura={MAPA_LARGURA} altura={MAPA_ALTURA} pixels={pixels} escala={4} fluido className="block w-full" titulo={`Sedes dos clubes${liga.copa ? ' da Copa' : ` da Série ${divisao}`} e clássicos`} />
          {/* Area de toque de cada clube, por cima do desenho (o de cima e o mais importante) */}
          {[...naTela]
            .sort((a, b) => (tipo(a) === 'meu' ? 2 : tipo(a) ? 1 : 0) - (tipo(b) === 'meu' ? 2 : tipo(b) ? 1 : 0))
            .map((c) => {
              const [x, y] = pixelDoMapa(c.lat, c.lng)
              return (
                <button
                  key={c.id}
                  type="button"
                  className="absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-ouro-vivo"
                  style={{ left: `${((x + 0.5) / MAPA_LARGURA) * 100}%`, top: `${((y + 0.5) / MAPA_ALTURA) * 100}%` }}
                  aria-label={`${c.nome} (${c.cidade})`}
                  aria-pressed={selecionado === c.id}
                  title={c.nome}
                  onClick={() => setEscolhido(selecionado === c.id ? null : c.id)}
                />
              )
            })}
        </div>
        <div className="min-w-[200px] flex-1 space-y-3 font-texto text-[14px]">
          {info ? (
            <div className="flex items-center gap-3 border-4 border-[#ff3a3a] bg-papel p-2 text-tinta" role="status">
              <EscudoPixel escudo={info.escudo} escala={2} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-extrabold">
                  <BotaoFicha clubeId={info.id}>{info.nome}</BotaoFicha>
                </p>
                <p className="text-[13px]">
                  {info.cidade} ({info.estado}) • {liga.copa ? 'Copa' : `Série ${info.divisao}`}
                </p>
                <p className="text-[13px] font-bold">{info.id === meuId ? 'O seu clube' : info.donoId ? `Técnico: ${info.donoApelido ?? 'amigo'}` : 'Clube da IA'}</p>
                {vizinhos.length > 0 && (
                  <p className="mt-1 flex flex-wrap items-center gap-1 text-[12px]">
                    Bem pertinho:
                    {vizinhos.map((v) => (
                      <button key={v.id} type="button" className="chip-pixel !text-[11px]" onClick={() => setEscolhido(v.id)}>
                        {v.sigla}
                      </button>
                    ))}
                  </p>
                )}
              </div>
              <button type="button" className="chip-pixel !text-[12px]" onClick={() => setEscolhido(null)} aria-label="Fechar">
                ✕
              </button>
            </div>
          ) : (
            <p className="flex items-center gap-2 border-4 border-dashed border-borda p-2 font-bold">
              <MousePointerClick size={18} className="shrink-0" /> Toque em um marcador do mapa para ver qual é o clube.
            </p>
          )}
          <ul className="space-y-2" aria-label="Legenda do mapa">
            <li className="flex items-center gap-3">
              <MarcadorLegenda tipo="meu" /> Bandeira amarela: o seu clube
            </li>
            <li className="flex items-center gap-3">
              <MarcadorLegenda tipo="amigo" /> Quadrado azul: clube de um amigo ({contagem.amigo})
            </li>
            <li className="flex items-center gap-3">
              <MarcadorLegenda tipo="ia" /> Pontinho cinza: clube da IA ({contagem.ia})
            </li>
            <li className="flex items-center gap-3">
              <MarcadorLegenda tipo="classico" /> Linha vermelha: clássico entre dois clubes
            </li>
          </ul>
          <p className="text-[12px] text-apagado">As cores do chão mostram as regiões do Brasil (floresta no Norte, sertão no Nordeste, cerrado no Centro-Oeste...). São só enfeite.</p>
          <div>
            <p className="font-extrabold text-perigo">Clássicos ({classicos.length})</p>
            {classicos.length === 0 ? (
              <p className="text-apagado">Nenhum ainda. Mata-mata entre técnicos ou briga de leilão (3+ lances cada) cria um clássico para sempre.</p>
            ) : (
              <ul>
                {classicos.map((r) => (
                  <li key={`${r.clubeAId}-${r.clubeBId}`}>
                    {porId.get(r.clubeAId)?.nome ?? '?'} x {porId.get(r.clubeBId)?.nome ?? '?'}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

export function AbaLigaMapa(props: Props) {
  const [ficha, setFicha] = useState<{ clubeId: string; jogadorId?: string } | null>(null)
  const abrir = useCallback((clubeId: string, jogadorId?: string) => setFicha({ clubeId, jogadorId }), [])
  return (
    <ContextoAbrirFicha.Provider value={abrir}>
      <ConteudoLigaMapa {...props} />
      <FichaDoClube clubeId={ficha?.clubeId ?? null} jogadorId={ficha?.jogadorId} temporada={props.liga.temporadaAtual} meuClube={props.clube} clubes={props.clubes} jogadores={props.jogadores ?? []} partidas={props.partidas} trofeus={props.trofeus} aoFechar={() => setFicha(null)} />
    </ContextoAbrirFicha.Provider>
  )
}

function ConteudoLigaMapa({ clube, liga, clubes, partidas, trofeus, jogadores }: Props) {
  const [torneio, setTorneio] = useState<DivisaoDoJogo>(clube.divisao)
  // Copas da Carreira (liga com config.copas): Copa do Brasil, Libertadores, Sul-Americana, Recopa e Mundial
  const copas = liga.copas ? COMPETICOES : []
  const seletor = (
    <div className="flex flex-wrap items-center gap-2">
      {DIVISOES.map((d) => (
        <button key={d} type="button" className="aba-pixel" aria-pressed={torneio === d} onClick={() => setTorneio(d)}>
          Série {d}
        </button>
      ))}
      {copas.map((c) => (
        <button key={c} type="button" className="aba-pixel flex items-center gap-1" aria-pressed={torneio === c} onClick={() => setTorneio(c)}>
          <Trophy size={12} /> {NOME_COMPETICAO[c]}
        </button>
      ))}
    </div>
  )
  if (ehCompeticaoCopa(torneio)) {
    return (
      <div className="space-y-4">
        <section className="caixa-rpg">{seletor}</section>
        <AbaCompeticao copa={torneio} clube={clube} liga={liga} clubes={clubes} partidas={partidas} trofeus={trofeus} jogadores={jogadores} />
      </div>
    )
  }
  return <TabelaDaLiga clube={clube} liga={liga} clubes={clubes} partidas={partidas} trofeus={trofeus} jogadores={jogadores} divisao={torneio} seletor={seletor} />
}

/** Series A, B e C: tabela, resultados, artilharia, chaveamento, campeoes e o Mapa do Brasil. */
/** Subiu (verde) ou caiu (vermelho) na tabela com a ultima rodada. */
function SetaDaTabela({ mov }: { mov: number }) {
  if (mov === 0) return <span className="text-apagado" aria-label="Manteve a posição">•</span>
  const sobe = mov > 0
  const Icone = sobe ? ArrowUp : ArrowDown
  return (
    <span className={`flex items-center text-[11px] font-extrabold ${sobe ? 'text-gramado' : 'text-perigo'}`} aria-label={sobe ? `Subiu ${mov}` : `Caiu ${-mov}`}>
      <Icone size={11} strokeWidth={3} aria-hidden />
      {Math.abs(mov)}
    </span>
  )
}

function TabelaDaLiga({ clube, liga, clubes, partidas, trofeus, jogadores, divisao, seletor }: Props & { divisao: Divisao; seletor: ReactNode }) {
  const porId = new Map(clubes.map((c) => [c.id, c]))
  // Sem jogos encerrados todos tem 0 pontos: o desempate final e a ordem alfabetica
  const tabela = tabelaDaDivisao(clubes, partidas, divisao).flatMap((l) => {
    const c = porId.get(l.clubeId)
    return c ? [{ c, l }] : []
  })
  const posicao = new Map(tabela.map(({ c }, i) => [c.id, i + 1]))
  // Setas de quem subiu e caiu com a ultima rodada (so a fase de pontos corridos da serie)
  const movimento = movimentoNaTabela(
    tabela.map(({ c }) => c.id),
    partidas.filter((p) => p.divisao === divisao && p.fase === 'pontos_corridos'),
  )
  const linhas = tabela.map(({ l }) => l)
  const minhaPos = posicao.get(clube.id) ?? null
  const algumJogo = linhas.some((l) => l.jogos > 0)
  const faltaVerde = minhaPos && minhaPos > faixaVerde(divisao) ? pontosAte(linhas, clube.id, faixaVerde(divisao)) : null
  const primeiroDaZona = tabela.length - faixaVermelha(divisao) + 1
  const folgaZona = minhaPos && minhaPos < primeiroDaZona ? -(pontosAte(linhas, clube.id, primeiroDaZona) ?? 0) : null

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
      <section className="caixa-rpg">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {seletor}
          <span className="ml-auto font-texto text-[13px] text-apagado">
            Temporada {liga.temporadaAtual} • {rodadasPrimeiraFase(divisao, liga.formato)} rodadas
            {formatoDivisao(divisao) === 'serie_c_real' ? ' na 1ª fase' : ''}
          </span>
        </div>
        <div className="mb-3 flex flex-wrap gap-3 font-texto text-[13px]">
          <span className="flex items-center gap-1">
            <span className="inline-block h-3 w-3 bg-gramado-vivo" /> {faixaVerde(divisao)} primeiros: {legendaFaixaVerde(divisao, liga.mataMataAB !== false)}
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-3 w-3 bg-perigo-vivo" /> {faixaVermelha(divisao)} últimos: {legendaFaixaVermelha(divisao)}
          </span>
        </div>
        {minhaPos && algumJogo && (
          <p className="mb-3 flex flex-wrap items-center gap-2 border-l-4 border-ouro-escuro bg-ouro/15 px-2 py-1 font-texto text-[14px]" data-teste="meu-lugar">
            <b>Você é o {minhaPos}º.</b>
            {minhaPos <= faixaVerde(divisao) ? (
              <span className="text-gramado">Dentro dos {faixaVerde(divisao)} primeiros.</span>
            ) : (
              faltaVerde !== null && <span>Faltam {faltaVerde} {faltaVerde === 1 ? 'ponto' : 'pontos'} para os {faixaVerde(divisao)} primeiros.</span>
            )}
            {minhaPos >= primeiroDaZona ? (
              <span className="font-bold text-perigo">Na zona de baixo!</span>
            ) : (
              folgaZona !== null && <span className="text-apagado">Folga de {folgaZona} {folgaZona === 1 ? 'ponto' : 'pontos'} sobre a zona.</span>
            )}
          </p>
        )}
        <div className="overflow-x-auto border-4 border-sombra">
          <table className="tabela-pixel">
            <thead>
              <tr>
                <th>#</th>
                <th>Clube</th>
                <th>P</th>
                <th>J</th>
                <th>V</th>
                <th>E</th>
                <th>D</th>
                <th>GP</th>
                <th>GC</th>
                <th>SG</th>
                <th className="hidden sm:table-cell">%</th>
                <th className="hidden md:table-cell">Últimos</th>
              </tr>
            </thead>
            <tbody>
              {tabela.map(({ c, l }, i) => {
                const pos = i + 1
                const faixa =
                  pos <= faixaVerde(divisao)
                    ? 'border-l-gramado'
                    : pos > tabela.length - faixaVermelha(divisao)
                      ? 'border-l-perigo'
                      : 'border-l-transparent'
                const meu = c.id === clube.id
                return (
                  <tr key={c.id} className={meu ? 'bg-painel-2 outline outline-2 -outline-offset-2 outline-ouro' : ''}>
                    <td className={`border-l-8 ${faixa}`}>
                      <span className="flex items-center gap-1">
                        {pos}
                        <SetaDaTabela mov={movimento.get(c.id) ?? 0} />
                      </span>
                    </td>
                    <td>
                      <span className="flex items-center gap-2">
                        <EscudoPixel escudo={c.escudo} escala={1} />
                        <BotaoFicha clubeId={c.id} className={meu ? 'text-ouro' : c.donoId ? 'text-celeste' : ''}>
                          {c.nome}
                        </BotaoFicha>
                      </span>
                    </td>
                    <td className="font-bold text-ouro">{l.pontos}</td>
                    <td>{l.jogos}</td>
                    <td>{l.vitorias}</td>
                    <td>{l.empates}</td>
                    <td>{l.derrotas}</td>
                    <td>{l.golsPro}</td>
                    <td>{l.golsContra}</td>
                    <td>{l.saldo > 0 ? `+${l.saldo}` : l.saldo}</td>
                    <td className="hidden sm:table-cell">{l.aproveitamento}</td>
                    <td className="hidden md:table-cell">
                      <span className="flex gap-[2px]">
                        {l.ultimos.map((r, k) => (
                          <span key={k} className={`selo-pixel !px-1 !py-0 !text-[11px] ${COR_FORMA[r]}`}>
                            {r}
                          </span>
                        ))}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 font-texto text-[13px] text-apagado">
          Nomes em azul = clubes de amigos. Desempate: vitórias, saldo, gols pró, confronto direto e ordem alfabética. O Mapa do Brasil com as sedes e os clássicos fica no fim da página; a rota de cada viagem aparece no pré-jogo, no card da rodada.
        </p>
      </section>
      <div className="space-y-6">
        {(liga.status === 'temporada' || liga.status === 'entre_temporadas') && (
          <>
            <ResultadosDaRodada key={divisao} divisao={divisao} partidas={partidas} porId={porId} rodadaAtual={liga.rodadaAtual} meuId={clube.id} />
            <Artilharia divisao={divisao} partidas={partidas} porId={porId} jogadores={jogadores} />
          </>
        )}
        {liga.mataMataAB !== false || formatoDivisao(divisao) === 'serie_c_real' ? (
          <Chaveamento divisao={divisao} partidas={partidas} porId={porId} posicao={posicao} meuId={clube.id} />
        ) : (
          <section className="caixa-rpg">
            <h3 className="titulo-pixel mb-2 text-[20px] text-ouro">Pontos corridos — Série {divisao}</h3>
            <p className="font-texto text-[15px]">Nesta liga as Séries A e B não têm mata-mata: quem termina em 1º é campeão e os 4 primeiros fazem o pódio (premiação do 1º ao 4º).</p>
          </section>
        )}
        <section className="caixa-rpg">
          <h3 className="titulo-pixel mb-2 text-[20px] text-ouro">Acesso e Rebaixamento</h3>
          <p className="font-texto text-[15px]">{regraAcessoRebaixamento()}</p>
          <HistoricoDeCampeoes trofeus={trofeus} porId={porId} liga={liga} meuId={clube.id} />
        </section>
      </div>
      <div className="xl:col-span-2">
        <MapaDaLiga clube={clube} liga={liga} clubes={clubes} divisao={divisao} />
      </div>
    </div>
  )
}
