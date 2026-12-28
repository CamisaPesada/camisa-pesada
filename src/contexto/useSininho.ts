// Dados do sininho: busca as propostas, avisos, de olho e leiloes da liga (a cada minuto e quando a
// rodada muda) e monta a lista pura de lib/notificacoes. Os lidos ficam no navegador.
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { AvisoClube } from '../dados/contratosLocal'
import type { DeOlho } from '../dados/mercadoAbertoLocal'
import type { PropostaTroca } from '../lib/mercadoAberto'
import { contarNaoLidas, gravarLidas, lerLidas, montarNotificacoes, type Notificacao } from '../lib/notificacoes'
import type { PropostaIA } from '../lib/propostasIA'
import { lerMensagemDaMesa } from '../lib/resenha'
import type { Clube, Jogador, LeilaoDividaInfo, LigaResumo, Partida } from '../tipos/dominio'
import { useJogo } from './useJogo'

/** De quanto em quanto tempo o sininho pergunta ao banco (o Free Tier agradece o intervalo longo). */
const INTERVALO_MS = 60_000

interface Buscado {
  trocas: readonly PropostaTroca[]
  ia: readonly PropostaIA[]
  avisos: readonly AvisoClube[]
  olho: readonly DeOlho[]
  leiloes: readonly LeilaoDividaInfo[]
}
const VAZIO: Buscado = { trocas: [], ia: [], avisos: [], olho: [], leiloes: [] }

export interface Sininho {
  lista: readonly Notificacao[]
  naoLidas: number
  lidas: ReadonlySet<string>
  marcarLida: (id: string) => void
  marcarTodas: () => void
}

export function useSininho(liga: LigaResumo, clube: Clube, clubes: readonly Clube[], jogadores: readonly Jogador[], partidas: readonly Partida[]): Sininho {
  const { repo } = useJogo()
  const [dados, setDados] = useState<Buscado>(VAZIO)
  const [lidas, setLidas] = useState<ReadonlySet<string>>(() => lerLidas(liga.id))
  const ativa = liga.status === 'temporada' || liga.status === 'entre_temporadas'

  useEffect(() => {
    if (!ativa) return
    let vivo = true
    const buscar = async () => {
      const [trocas, ia, avisos, olho, leiloes] = await Promise.all([
        repo.listarPropostasTroca(liga.id).catch((): PropostaTroca[] => []),
        repo.listarPropostasIA(liga.id).catch((): PropostaIA[] => []),
        repo.listarAvisos(liga.id).catch((): AvisoClube[] => []),
        repo.listarDeOlho(liga.id).catch((): DeOlho[] => []),
        repo.listarLeiloesDivida(liga.id).catch((): LeilaoDividaInfo[] => []),
      ])
      if (vivo) setDados({ trocas, ia, avisos, olho, leiloes })
    }
    void buscar()
    const relogio = window.setInterval(() => {
      if (document.visibilityState === 'visible') void buscar()
    }, INTERVALO_MS)
    // Troca proposta ou respondida por um amigo (auditoria SOC-03): o canal da Mesa cutuca e o sininho
    // pergunta ao banco na hora (no maximo 1 vez a cada 3 s; o que vale e o que o banco devolve)
    let ultimo = 0
    const mesa = repo.ouvirMesa(liga.id, (bruta) => {
      const m = lerMensagemDaMesa(bruta)
      if (!m || m.tipo !== 'cutucar' || m.clubeId !== clube.id || Date.now() - ultimo < 3000) return
      ultimo = Date.now()
      void buscar()
    })
    return () => {
      vivo = false
      window.clearInterval(relogio)
      mesa.parar()
    }
  }, [repo, ativa, liga.id, liga.temporadaAtual, liga.rodadaAtual, clube.caixa, clube.id])

  const lista = useMemo(() => {
    if (!ativa) return []
    const nomes = new Map(clubes.map((c) => [c.id, c.nome]))
    const nomesJ = new Map(jogadores.map((j) => [j.id, j.nome]))
    return montarNotificacoes({
      temporada: liga.temporadaAtual,
      rodada: liga.rodadaAtual,
      emTemporada: liga.status === 'temporada',
      copa: liga.modo === 'copa',
      clubeId: clube.id,
      nomeDoClube: (id) => nomes.get(id) ?? 'Um clube',
      elenco: jogadores.filter((j) => j.clubeId === clube.id),
      propostasTroca: dados.trocas,
      propostasIA: dados.ia,
      avisos: dados.avisos,
      deOlho: dados.olho,
      leiloes: dados.leiloes,
      nomeDoJogador: (id) => nomesJ.get(id) ?? 'Um jogador',
      partidas,
    })
  }, [ativa, clubes, jogadores, partidas, dados, liga.temporadaAtual, liga.rodadaAtual, liga.status, liga.modo, clube.id])

  const guardar = useCallback(
    (novas: Set<string>) => {
      gravarLidas(liga.id, novas)
      setLidas(novas)
    },
    [liga.id],
  )
  const marcarLida = useCallback((id: string) => guardar(new Set([...lidas, id])), [lidas, guardar])
  const marcarTodas = useCallback(() => guardar(new Set([...lidas, ...lista.map((n) => n.id)])), [lidas, lista, guardar])

  return { lista, naoLidas: contarNaoLidas(lista, lidas), lidas, marcarLida, marcarTodas }
}
