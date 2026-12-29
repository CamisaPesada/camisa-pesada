// Copas da Carreira na aba Liga & Mapa (Fases 3-5 do plano do mundo): Copa do Brasil, Libertadores,
// Sul-Americana, Recopa e Mundial de Clubes. Campeao, grupos, chave do mata-mata em jogo unico,
// resultados, artilharia e campeoes de cada temporada. Regras em lib/competicoes.ts.
import { Trophy } from 'lucide-react'
import { EscudoPixel } from '../../componentes/EscudoPixel'
import { TacaPixel } from '../../componentes/TacaPixel'
import {
  DINHEIRO_DAS_COPAS,
  ESTADIO_DA_FINAL,
  ETAPAS_DO_MUNDIAL,
  FAIXA_DA_COPA,
  FASES_DA_COPA,
  NOME_COMPETICAO,
  NOME_FASE_DE_COPA,
  podioDaCompeticao,
  rodadaDaCopa,
  rodadasDoAno,
  NOME_DA_FASE_PREMIADA,
  PREMIO_DE_FASE_V2,
} from '../../lib/competicoes'
import { NOME_ESTADIO_ESPECIAL } from '../../lib/estadio/clubesReais'
import { formatarDinheiro } from '../../lib/formatacao'
import type { Clube, CompeticaoCopa, FasePartida, Jogador, LigaResumo, Partida, Trofeu } from '../../tipos/dominio'
import { CaixaJogoUnico, TabelaGrupoCopa } from './AbaCopa'
import { Artilharia, ResultadosDaRodada } from './AbaLigaMapa'

type PorId = ReadonlyMap<string, Clube>

/** Quem joga e como (o texto da caixa de cima de cada copa). */
const COMO_E: Readonly<Record<CompeticaoCopa, string>> = {
  CB: 'Os 64 clubes das 3 Séries, em jogo único do começo ao fim. Na 1ª fase a Série C recebe a Série A; depois, quem é de divisão mais baixa joga em casa. Empate vai direto para os pênaltis.',
  LIB: '32 clubes: do Brasil, os 6 primeiros da Série A e o campeão da Copa do Brasil; o resto vem da América do Sul. 8 grupos de 4 (ida e volta) e os 2 primeiros passam para o mata-mata em jogo único.',
  SUL: '32 clubes: do Brasil, do 7º ao 12º da Série A; o resto vem da América do Sul. 8 grupos de 4 (ida e volta) e os 2 primeiros passam para o mata-mata em jogo único.',
  REC: 'O campeão da Libertadores contra o campeão da Sul-Americana da temporada passada, em jogo único.',
  MUN: '8 clubes: campeão e vice da Libertadores, 3 europeus, 1 do México, 1 da Ásia e 1 da África. Quartas, semifinal e final em campo neutro, no fim da temporada.',
}

/** Jogos de cada fase do mata-mata quando a fase ainda nao foi sorteada. */
const JOGOS_DA_FASE: Readonly<Partial<Record<FasePartida, number>>> = {
  trinta_e_dois_avos: 32,
  dezesseis_avos: 16,
  oitavas: 8,
  quartas: 4,
  semifinal_unica: 2,
  final_unica: 1,
}

/** A partir de quantos jogos a fase vira lista (a chave so cabe da fase de 8 jogos em diante). */
const JOGOS_NA_CHAVE = 8

interface Props {
  copa: CompeticaoCopa
  clube: Clube
  liga: LigaResumo
  clubes: readonly Clube[]
  partidas: readonly Partida[]
  trofeus: readonly Trofeu[]
  /** Elencos para as assistencias e os cartoes da copa (item 41). */
  jogadores?: readonly Jogador[]
}

const corDoClube = (c: Clube, meuId: string) => (c.id === meuId ? 'font-bold text-ouro' : c.donoId ? 'text-celeste' : '')

/** Fases do mata-mata em colunas, da fase de 8 jogos ate a final. */
function ChaveDaCompeticao({ fases, jogos, porId, meuId }: { fases: readonly FasePartida[]; jogos: readonly Partida[]; porId: PorId; meuId: string }) {
  if (fases.length === 0) return null
  return (
    <div className="grid gap-4 overflow-x-auto" style={{ gridTemplateColumns: `repeat(${fases.length}, minmax(9.5rem, 1fr))` }}>
      {fases.map((f) => {
        const daFase = jogos.filter((p) => p.fase === f).sort((a, b) => (a.grupo ?? 0) - (b.grupo ?? 0))
        const vagas = Math.max(daFase.length, JOGOS_DA_FASE[f] ?? 1)
        return (
          <div key={f} className="flex flex-col justify-around gap-3">
            <p className="titulo-pixel text-center text-[18px] text-apagado">
              {NOME_FASE_DE_COPA[f]}
              {f === 'final_unica' ? ' 🏆' : ''}
            </p>
            {Array.from({ length: vagas }, (_, k) => (
              <CaixaJogoUnico key={k} jogo={daFase[k]} porId={porId} meuId={meuId} />
            ))}
          </div>
        )
      })}
    </div>
  )
}

/** Fase com muitos jogos (1a e 2a fase da Copa do Brasil): em lista, so com os jogos ja sorteados. */
function FaseEmLista({ fase, jogos, porId, meuId }: { fase: FasePartida; jogos: readonly Partida[]; porId: PorId; meuId: string }) {
  const daFase = jogos.filter((p) => p.fase === fase).sort((a, b) => (a.grupo ?? 0) - (b.grupo ?? 0))
  if (daFase.length === 0) return null
  // O jogo do tecnico aparece primeiro
  const ordem = [...daFase].sort((a, b) => Number(b.mandanteId === meuId || b.visitanteId === meuId) - Number(a.mandanteId === meuId || a.visitanteId === meuId))
  return (
    <div>
      <p className="titulo-pixel mb-2 text-[18px] text-apagado">
        {NOME_FASE_DE_COPA[fase]} • {daFase.length} jogos
      </p>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {ordem.map((p) => (
          <CaixaJogoUnico key={p.id} jogo={p} porId={porId} meuId={meuId} />
        ))}
      </div>
    </div>
  )
}

export function AbaCompeticao({ copa, clube, liga, clubes, partidas, trofeus, jogadores }: Props) {
  const porId: PorId = new Map(clubes.map((c) => [c.id, c]))
  const jogos = partidas.filter((p) => p.divisao === copa)
  const dinheiro = DINHEIRO_DAS_COPAS[copa]
  const podio = podioDaCompeticao(copa, jogos)
  const campeao = podio ? porId.get(podio.campeao) : undefined
  const vice = podio ? porId.get(podio.vice) : undefined
  const participa = jogos.some((p) => p.mandanteId === clube.id || p.visitanteId === clube.id)
  const fasesMataMata = [...new Set(FASES_DA_COPA[copa].filter((f) => f !== 'grupos'))]
  const emLista = fasesMataMata.filter((f) => (JOGOS_DA_FASE[f] ?? 1) > JOGOS_NA_CHAVE)
  const naChave = fasesMataMata.filter((f) => (JOGOS_DA_FASE[f] ?? 1) <= JOGOS_NA_CHAVE)
  const grupos = [...new Set(jogos.filter((p) => p.fase === 'grupos').map((p) => p.grupo ?? 1))].sort((a, b) => a - b)
  // Quando comeca (o Mundial vem depois da final da Libertadores, nas ultimas rodadas do ano)
  const comeca = copa === 'MUN' ? rodadasDoAno(liga.formato, true) - ETAPAS_DO_MUNDIAL + 1 : rodadaDaCopa(FAIXA_DA_COPA[copa], 1, liga.formato)
  const campeoes = trofeus.filter((t) => t.divisao === copa && t.tipo === 'campeao').sort((a, b) => b.temporada - a.temporada)
  return (
    <div className="space-y-5">
      <section className={`caixa-rpg flex flex-wrap items-center gap-4 ${campeao ? '!border-ouro' : ''}`}>
        <TacaPixel tipo="campeao" escala={3} titulo={`Taça da ${NOME_COMPETICAO[copa]}`} />
        <div className="min-w-0 flex-1">
          <h3 className="titulo-pixel text-[30px] text-ouro">{NOME_COMPETICAO[copa]}</h3>
          {campeao ? (
            <p className="flex flex-wrap items-center gap-2 font-texto text-[15px]">
              Campeão da temporada {liga.temporadaAtual}: <EscudoPixel escudo={campeao.escudo} escala={1} />
              <span className={corDoClube(campeao, clube.id)}>{campeao.nome}</span>
              {vice && <span className="text-apagado">• Vice: {vice.nome}</span>}
            </p>
          ) : (
            <p className="font-texto text-[14px]">{COMO_E[copa]}</p>
          )}
          <p className="mt-1 font-texto text-[13px] text-apagado">
            Cota por jogo {formatarDinheiro(dinheiro.cota)} (a cota de TV e a bilheteria da rodada saem só para quem joga) • Campeão {formatarDinheiro(dinheiro.campeao)} • Vice {formatarDinheiro(dinheiro.vice)}
            {dinheiro.semifinal > 0 ? ` • Semifinal ${formatarDinheiro(dinheiro.semifinal)}` : ''}
            {liga.economia === 2 && PREMIO_DE_FASE_V2[copa]
              ? ` • Chegar ${Object.entries(PREMIO_DE_FASE_V2[copa] ?? {}).map(([f, v]) => `${NOME_DA_FASE_PREMIADA[f as FasePartida] ?? f}: ${formatarDinheiro(Number(v))}`).join(', ')}`
              : ''}
            {liga.economia === 2 && copa === 'CB' ? ' • Bilheteria 70% para o mandante e 30% para o visitante; a organização paga o voo comercial' : ''}
            {` • Final no ${NOME_ESTADIO_ESPECIAL[ESTADIO_DA_FINAL[copa]]}${copa === 'MUN' ? ' (o Mundial todo em campo neutro)' : ', em campo neutro'}`}
          </p>
        </div>
        {campeao?.id === clube.id ? (
          <span className="selo-pixel flex items-center gap-1 !bg-gramado-vivo !text-sombra">
            <Trophy size={12} /> É CAMPEÃO!
          </span>
        ) : (
          jogos.length > 0 && <span className={`selo-pixel ${participa ? '!bg-ouro-vivo !text-sombra' : ''}`}>{participa ? 'VOCÊ ESTÁ NA DISPUTA' : 'SEU CLUBE NÃO DISPUTA'}</span>
        )}
      </section>

      {jogos.length === 0 ? (
        <section className="caixa-rpg">
          <p className="font-texto text-[15px]">
            {copa === 'MUN'
              ? `O Mundial começa na rodada ${comeca} do calendário, depois da final da Libertadores.`
              : copa === 'REC'
                ? `A Recopa é na rodada ${comeca} do calendário, quando o Mercado Inicial fecha.`
                : `Começa na rodada ${comeca} do calendário, quando o Mercado Inicial fecha.`}
          </p>
          <p className="mt-1 font-texto text-[13px] text-apagado">{COMO_E[copa]}</p>
        </section>
      ) : (
        <>
          {grupos.length > 0 && (
            <section className="caixa-rpg">
              <h3 className="titulo-pixel mb-1 text-[24px] text-ouro">Fase de grupos</h3>
              <p className="mb-3 font-texto text-[13px] text-apagado">Ida e volta (6 rodadas). Os 2 primeiros de cada grupo (faixa verde) passam; a melhor campanha decide em casa no mata-mata. Nomes em azul = clubes de amigos.</p>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {grupos.map((g) => (
                  <TabelaGrupoCopa key={g} grupo={g} partidas={jogos} porId={porId} meuId={clube.id} />
                ))}
              </div>
            </section>
          )}
          <section className="caixa-rpg space-y-4">
            <div>
              <h3 className="titulo-pixel mb-1 text-[24px] text-ouro">{copa === 'REC' ? 'Jogo único' : 'Mata-mata'}</h3>
              <p className="font-texto text-[13px] text-apagado">Jogo único: quem vencer passa; empate vai direto para os pênaltis (sem prorrogação).</p>
            </div>
            {emLista.map((f) => (
              <FaseEmLista key={f} fase={f} jogos={jogos} porId={porId} meuId={clube.id} />
            ))}
            <ChaveDaCompeticao fases={naChave} jogos={jogos} porId={porId} meuId={clube.id} />
          </section>
          <div className="grid gap-5 lg:grid-cols-2">
            <ResultadosDaRodada key={copa} divisao={copa} partidas={partidas} porId={porId} rodadaAtual={liga.rodadaAtual} meuId={clube.id} />
            <Artilharia divisao={copa} partidas={partidas} porId={porId} jogadores={jogadores} />
          </div>
        </>
      )}

      <section className="caixa-rpg">
        <h3 className="titulo-pixel mb-2 flex items-center gap-2 text-[20px] text-ouro">
          <Trophy size={14} /> Campeões da {NOME_COMPETICAO[copa]}
        </h3>
        {campeoes.length === 0 ? (
          <p className="font-texto text-[14px] text-apagado">O primeiro campeão desta liga ainda vai nascer.</p>
        ) : (
          <ul className="space-y-1">
            {campeoes.map((t) => {
              const c = porId.get(t.clubeId)
              return (
                <li key={`${t.temporada}-${t.clubeId}`} className="flex items-center gap-2 font-texto text-[14px]">
                  <TacaPixel tipo="campeao" escala={1} />
                  <span className="w-28 text-apagado">Temporada {t.temporada}</span>
                  {c && <EscudoPixel escudo={c.escudo} escala={1} />}
                  <span className={c ? corDoClube(c, clube.id) : ''}>{c?.nome ?? 'Clube de fora'}</span>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
