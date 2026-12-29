// A rodada do campeonato na tela: o que falta, quem pode fechar e o fechamento em si.
// Quando os jogos dos tecnicos terminam, o primeiro navegador aberto na liga calcula os IA x IA
// (formula rapida, deterministica) e fecha a rodada no banco (concluir_rodada e idempotente: se
// dois amigos fecharem juntos, vale o primeiro). Com 2 ou mais tecnicos na liga (auditoria OT-02, decisao
// do dono em 2026-12-28 "Navegadores concordam"), a rodada com jogo de tecnico so fecha quando o navegador de
// OUTRO tecnico manda a mesma conta: ate la `conferindo` fica ligado e este navegador tenta de novo a cada
// 30 s (o de quem abrir a Sede depois tenta sozinho ao chegar). Rodada so com a IA (a Serie C ja acabou a 1a fase
// e a A e a B seguem) nao fecha sozinha: alguem aperta o botao, ou "Simular rodadas seguidas", que
// fecha uma atras da outra ate aparecer jogo de tecnico ou a temporada acabar. Rodada de copa sem
// jogo de tecnico (decisao do dono em 2026-12-27, "Rodadas de copa") fecha sozinha: quem nao joga descansa.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FichaAtributos } from '../lib/atributos'
import { jogadorParaPartida } from '../lib/motor/amistoso'
import type { JogadorPartida } from '../lib/motor/tipos'
import { mandanteNaFinal } from '../lib/copa'
import { copaDaRodada, sedeNeutraDoJogo } from '../lib/competicoes'
import { comPlanosDoJogo } from '../lib/temporada/preJogo'
import { jogoPelaPranchetaDe, resultadosDaIA, situacaoDaRodada, type SituacaoDaRodada } from '../lib/temporada/rodada'
import type { Clube, DivisaoDoJogo, Jogador, LigaResumo, Partida } from '../tipos/dominio'
import { useJogo } from './useJogo'

export interface RodadaNaTela {
  situacao: SituacaoDaRodada | null
  /** A rodada tem jogo de tecnico (fecha sozinha quando eles terminam). */
  comTecnicos: boolean
  ocupado: boolean
  /** Este navegador ja conferiu os IA x IA e a rodada espera outro tecnico conferir (auditoria OT-02). */
  conferindo: boolean
  /** As fichas dos jogadores chegaram (sem elas nao da para simular). */
  prontoParaSimular: boolean
  erro: string | null
  /** Calcula os IA x IA e fecha a rodada. */
  fechar: () => Promise<void>
  /** Joga pela Prancheta os jogos de tecnico que faltam (o criador, ou cada um o seu). */
  jogarPelaPrancheta: (jogos: readonly Partida[]) => Promise<void>
  /** Fecha as rodadas so da IA em sequencia; para no primeiro jogo de tecnico ou no fim da temporada. */
  simularSeguidas: () => Promise<void>
}

/** De quanto em quanto tempo quem espera a conferencia tenta fechar de novo (aba visivel). */
const NOVA_CONFERENCIA_MS = 30_000

/** Limite de rodadas por clique em "Simular rodadas seguidas" (com as copas, o ano tem ate 62). */
const MAX_RODADAS_SEGUIDAS = 70

export function useRodada(
  liga: LigaResumo | null,
  clubes: readonly Clube[],
  jogadores: readonly Jogador[],
  partidas: readonly Partida[],
  fichas: ReadonlyMap<string, FichaAtributos> | null,
): RodadaNaTela {
  const { repo } = useJogo()
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [esperando, setEsperando] = useState<string | null>(null)
  const variosTecnicos = useMemo(() => new Set(clubes.filter((c) => c.donoId).map((c) => c.donoId)).size >= 2, [clubes])
  const humanos = useMemo(() => new Set(clubes.filter((c) => c.donoId).map((c) => c.id)), [clubes])
  const emTemporada = liga?.status === 'temporada'
  const situacao = useMemo(
    () => (emTemporada && liga && partidas.length > 0 ? situacaoDaRodada(partidas, liga.rodadaAtual, humanos) : null),
    [emTemporada, liga, partidas, humanos],
  )
  const comTecnicos = !!situacao && situacao.jogos.some((p) => humanos.has(p.mandanteId) || humanos.has(p.visitanteId))

  const porId = useMemo(() => new Map(clubes.map((c) => [c.id, c])), [clubes])
  const elenco = useCallback(
    (clubeId: string, competicao?: DivisaoDoJogo): JogadorPartida[] =>
      fichas ? jogadores.filter((j) => j.clubeId === clubeId).map((j) => jogadorParaPartida(j, fichas, 'oficial', competicao)) : [],
    [jogadores, fichas],
  )

  const fechar = useCallback(async () => {
    if (!liga || !situacao || !fichas) return
    setOcupado(true)
    setErro(null)
    try {
      const aberta = await repo.concluirRodada(liga.id, situacao.rodada, resultadosDaIA(situacao.faltamIA, (id) => porId.get(id), elenco, partidas))
      // O banco devolveu a mesma rodada: falta outro tecnico conferir
      setEsperando(aberta === situacao.rodada && variosTecnicos ? `${liga.temporadaAtual}:${situacao.rodada}` : null)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para fechar a rodada.')
    } finally {
      setOcupado(false)
    }
  }, [repo, liga, situacao, fichas, porId, elenco, partidas, variosTecnicos])

  const simularSeguidas = useCallback(async () => {
    if (!liga || !situacao || !fichas) return
    setOcupado(true)
    setErro(null)
    try {
      let rodada = situacao.rodada
      let todas: readonly Partida[] = partidas
      for (let i = 0; i < MAX_RODADAS_SEGUIDAS; i++) {
        const s = situacaoDaRodada(todas, rodada, humanos)
        // Para no fim da temporada ou quando um tecnico tem jogo (ele joga ao vivo)
        if (s.jogos.length === 0 || s.faltamTecnicos.length > 0) break
        rodada = await repo.concluirRodada(liga.id, rodada, resultadosDaIA(s.faltamIA, (id) => porId.get(id), elenco, todas))
        // As fases finais nascem no banco ao fechar a rodada: busca o calendario de novo
        todas = await repo.listarPartidas(liga.id, liga.temporadaAtual)
      }
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para simular as rodadas.')
    } finally {
      setOcupado(false)
    }
  }, [repo, liga, situacao, fichas, partidas, humanos, porId, elenco])

  const jogarPelaPrancheta = useCallback(
    async (jogos: readonly Partida[]) => {
      if (!fichas || !liga) return
      setOcupado(true)
      setErro(null)
      try {
        const [rivalidades, legado] = await Promise.all([repo.listarRivalidades(liga.id), repo.listarLegado(liga.id)])
        for (const p of jogos) {
          // Pre-jogo (viagem, rituais, coletiva): a bola ja rolou, entao os dois lados estao abertos
          const preparos = await repo.preparosDoJogo(p.id)
          // Campo neutro (finais e Mundial): o mesmo estadio do jogo ao vivo (TelaJogo)
          const sede = sedeNeutraDoJogo(p, liga.copa)
          const clube = (id: string) => {
            const c = porId.get(id)
            return c && sede && id === p.mandanteId ? mandanteNaFinal(c, sede) : c
          }
          // Prancheta e treino dos dois tecnicos: o banco so entrega o do rival com a bola rolando
          const [m, v] = [clube(p.mandanteId), clube(p.visitanteId)]
          const planos = m && v ? comPlanosDoJogo([m, v], preparos.pranchetas) : null
          const doJogo = (id: string) => (planos ? planos.find((c) => c.id === id) : undefined) ?? clube(id)
          const r = jogoPelaPranchetaDe(p, doJogo, elenco, partidas, { preparos, rivalidades, legado })
          if (r) await repo.registrarPartida(p.id, r)
        }
      } catch (e) {
        setErro(e instanceof Error ? e.message : 'Não deu para gravar o jogo.')
      } finally {
        setOcupado(false)
      }
    },
    [repo, liga, fichas, porId, elenco, partidas],
  )

  // Fecha sozinha quando o ultimo tecnico termina (uma tentativa por rodada neste navegador)
  const tentadaRef = useRef<number | null>(null)
  const rodada = situacao?.rodada ?? null
  // Rodada de copa so com a IA: fecha sozinha, como a rodada de tecnico que acabou
  const copaSoDaIA = !!liga?.copas && rodada !== null && !comTecnicos && copaDaRodada(rodada, liga.formato, true) !== null
  const pronta = !!situacao && !!fichas && ((situacao.prontaParaFechar && comTecnicos) || copaSoDaIA)
  useEffect(() => {
    if (!pronta || rodada === null || tentadaRef.current === rodada) return
    tentadaRef.current = rodada
    void fechar()
  }, [pronta, rodada, fechar])

  // Esperando a conferencia: tenta de novo de tempos em tempos (se a conta deste navegador estava velha, a nova
  // bate com a do amigo); para sozinho quando a rodada muda
  const conferindo = !!liga && rodada !== null && esperando === `${liga.temporadaAtual}:${rodada}`
  useEffect(() => {
    if (!conferindo) return
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') void fechar()
    }, NOVA_CONFERENCIA_MS)
    return () => window.clearInterval(id)
  }, [conferindo, fechar])

  return { situacao, comTecnicos, ocupado, conferindo, prontoParaSimular: !!fichas, erro, fechar, jogarPelaPrancheta, simularSeguidas }
}
