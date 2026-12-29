// Resenha ao vivo e Plantao da rodada nas telas (regras e conferencia em lib/resenha.ts). Arquivo .ts
// (Regra R5.6). Cada tela que mostra a mesa entra no canal da liga como ouvinte; o canal e um so por liga.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  BALOES_NA_TELA,
  criarLimite,
  ESPERA_RESENHA_MS,
  golNovo,
  jogosQueTerminaram,
  LIMITE_RECEBIDAS,
  lerMensagemDaMesa,
  SEGUNDOS_BALAO,
  SEGUNDOS_PLANTAO,
  textoDaFrase,
  type FraseId,
  type MarcaDosEncerrados,
  type MensagemDaMesa,
  type ReacaoId,
} from '../lib/resenha'
import { som } from '../lib/som'
import type { Clube, Jogador, Partida } from '../tipos/dominio'
import { useJogo } from './useJogo'

const CHAVE_MUDO = 'camisapesada_resenha_mudo'

export type ConteudoResenha = { tipo: 'reacao'; id: ReacaoId } | { tipo: 'frase'; id: FraseId }

export interface BalaoDaResenha {
  chave: number
  clube: Clube
  /** O balao de quem mandou (aparece na hora na propria tela). */
  meu: boolean
  conteudo: { tipo: 'reacao'; id: ReacaoId } | { tipo: 'frase'; texto: string }
}

export interface ResenhaNaTela {
  /** Tem clube na liga e algum amigo tecnico para ouvir. */
  podeMandar: boolean
  baloes: readonly BalaoDaResenha[]
  /** Esperando para poder mandar a proxima (ESPERA_RESENHA_MS). */
  esperando: boolean
  mandar: (conteudo: ConteudoResenha) => void
  /** Silenciar: nao mostra os baloes dos outros (guardado no navegador). */
  mudo: boolean
  alternarMudo: () => void
}

function lerMudo(): boolean {
  try {
    return localStorage.getItem(CHAVE_MUDO) === '1'
  } catch {
    return false
  }
}

function salvarMudo(valor: boolean): void {
  try {
    localStorage.setItem(CHAVE_MUDO, valor ? '1' : '0')
  } catch {
    // Navegador sem armazenamento: vale so ate recarregar
  }
}

/** Fila de itens que somem sozinhos depois de `segundos` (os timers morrem junto com a tela). */
function useFilaQueSome<T extends { chave: number | string }>(segundos: number, maximo: number) {
  const [itens, setItens] = useState<readonly T[]>([])
  const timers = useRef(new Set<number>())
  useEffect(() => {
    const ativos = timers.current
    return () => ativos.forEach((id) => window.clearTimeout(id))
  }, [])
  const por = useCallback(
    (item: T) => {
      setItens((l) => [...l.filter((x) => x.chave !== item.chave), item].slice(-maximo))
      const id = window.setTimeout(() => {
        timers.current.delete(id)
        setItens((l) => l.filter((x) => x.chave !== item.chave))
      }, segundos * 1000)
      timers.current.add(id)
    },
    [segundos, maximo],
  )
  const limpar = useCallback(() => setItens([]), [])
  return { itens, por, limpar }
}

export function useResenha(ligaId: string, clubes: readonly Clube[]): ResenhaNaTela {
  const { repo, perfil } = useJogo()
  const perfilId = perfil?.id ?? null
  const meuClube = useMemo(() => clubes.find((c) => perfilId !== null && c.donoId === perfilId) ?? null, [clubes, perfilId])
  const temAmigos = useMemo(() => clubes.some((c) => c.donoId !== null && c.donoId !== perfilId), [clubes, perfilId])
  const { itens: baloes, por, limpar } = useFilaQueSome<BalaoDaResenha>(SEGUNDOS_BALAO, BALOES_NA_TELA)
  const [mudo, setMudo] = useState(lerMudo)
  const [esperando, setEsperando] = useState(false)
  const canal = useRef<{ enviar: (m: MensagemDaMesa) => void } | null>(null)
  const contador = useRef(0)
  // O ouvinte le a lista de clubes e o mudo mais novos sem reabrir o canal
  const clubesRef = useRef(clubes)
  const mudoRef = useRef(mudo)
  useEffect(() => {
    clubesRef.current = clubes
    mudoRef.current = mudo
  }, [clubes, mudo])

  const mostrar = useCallback(
    (b: Omit<BalaoDaResenha, 'chave'>) => {
      contador.current += 1
      por({ ...b, chave: contador.current })
    },
    [por],
  )

  useEffect(() => {
    if (!perfilId) return
    const cabe = criarLimite(LIMITE_RECEBIDAS.maximo, LIMITE_RECEBIDAS.janelaMs)
    const c = repo.ouvirMesa(ligaId, (bruta) => {
      const m = lerMensagemDaMesa(bruta)
      if (!m || (m.tipo !== 'reacao' && m.tipo !== 'frase') || m.perfilId === perfilId || mudoRef.current) return
      // So tecnico da liga, e o clube tem que ser dele mesmo
      const clube = clubesRef.current.find((x) => x.id === m.clubeId && x.donoId === m.perfilId)
      if (!clube || !cabe(m.perfilId, Date.now())) return
      som.resenha()
      mostrar({ clube, meu: false, conteudo: m.tipo === 'reacao' ? { tipo: 'reacao', id: m.id } : { tipo: 'frase', texto: textoDaFrase(m.id) } })
    })
    canal.current = c
    return () => {
      c.parar()
      canal.current = null
    }
  }, [repo, ligaId, perfilId, mostrar])

  useEffect(() => {
    if (!esperando) return
    const id = window.setTimeout(() => setEsperando(false), ESPERA_RESENHA_MS)
    return () => window.clearTimeout(id)
  }, [esperando])

  const mandar = useCallback(
    (conteudo: ConteudoResenha) => {
      if (!meuClube || !perfilId || esperando || !canal.current) return
      const base = { v: 1 as const, clubeId: meuClube.id, perfilId }
      canal.current.enviar(conteudo.tipo === 'reacao' ? { ...base, tipo: 'reacao', id: conteudo.id } : { ...base, tipo: 'frase', id: conteudo.id })
      mostrar({ clube: meuClube, meu: true, conteudo: conteudo.tipo === 'reacao' ? conteudo : { tipo: 'frase', texto: textoDaFrase(conteudo.id) } })
      setEsperando(true)
    },
    [meuClube, perfilId, esperando, mostrar],
  )

  const alternarMudo = useCallback(() => {
    const novo = !mudo
    salvarMudo(novo)
    setMudo(novo)
    if (novo) limpar()
  }, [mudo, limpar])

  return { podeMandar: !!meuClube && temAmigos, baloes, esperando, mandar, mudo, alternarMudo }
}

/** Quem esta jogando ao vivo avisa os gols que apareceram na tela dele (o Plantao dos outros). */
export function useAvisarGol(ligaId: string, partidaId: string, ativo: boolean): (placar: [number, number], lado: 0 | 1, minuto: number, jogadorId: string | null) => void {
  const { repo, perfil } = useJogo()
  const perfilId = perfil?.id ?? null
  const canal = useRef<{ enviar: (m: MensagemDaMesa) => void } | null>(null)
  useEffect(() => {
    if (!ativo || !perfilId) return
    const c = repo.ouvirMesa(ligaId, () => undefined)
    canal.current = c
    return () => {
      c.parar()
      canal.current = null
    }
  }, [repo, ligaId, perfilId, ativo])
  return useCallback(
    (placar, lado, minuto, jogadorId) => {
      if (!perfilId) return
      canal.current?.enviar({ v: 1, tipo: 'gol', partidaId, placar, lado, minuto: Math.min(130, Math.max(0, Math.round(minuto))), jogadorId, perfilId })
    },
    [partidaId, perfilId],
  )
}

function quemVenceu(p: Partida, clube: (id: string) => Clube | null): string {
  const nome = (id: string) => clube(id)?.nome ?? '???'
  if (p.golsMandante !== p.golsVisitante) return `vitória do ${nome(p.golsMandante > p.golsVisitante ? p.mandanteId : p.visitanteId)}`
  if (p.penaltis) return `${nome(p.penaltis[0] > p.penaltis[1] ? p.mandanteId : p.visitanteId)} nos pênaltis (${p.penaltis[0]} x ${p.penaltis[1]})`
  return 'empate'
}

export interface NoticiaDoPlantao {
  chave: string
  titulo: string
  texto: string
}

/**
 * Plantao da rodada: os gols dos jogos ao vivo dos amigos (pelo canal da mesa) e o placar final quando
 * o jogo e gravado (pelo banco). Fica de fora o jogo do proprio clube e os IA x IA (que nao rolam ao
 * vivo). Uma noticia por vez, SEGUNDOS_PLANTAO cada, com a vinheta de radio.
 */
export function usePlantao(ligaId: string, clubes: readonly Clube[], jogadores: readonly Jogador[], partidas: readonly Partida[], rodada: number | null): NoticiaDoPlantao | null {
  const { repo, perfil } = useJogo()
  const perfilId = perfil?.id ?? null
  const [fila, setFila] = useState<readonly NoticiaDoPlantao[]>([])
  const atual = fila[0] ?? null
  // Os jogos da rodada que podem virar noticia
  const jogos = useMemo(() => {
    const humano = new Set(clubes.filter((c) => c.donoId).map((c) => c.id))
    const meu = clubes.find((c) => perfilId !== null && c.donoId === perfilId)?.id ?? null
    return partidas.filter((p) => p.rodada === rodada && (humano.has(p.mandanteId) || humano.has(p.visitanteId)) && p.mandanteId !== meu && p.visitanteId !== meu)
  }, [clubes, partidas, rodada, perfilId])
  const dados = useRef({ jogos, clubes, jogadores })
  useEffect(() => {
    dados.current = { jogos, clubes, jogadores }
  }, [jogos, clubes, jogadores])
  const totais = useRef(new Map<string, number>())
  const noticiar = useCallback((n: NoticiaDoPlantao) => setFila((f) => (f.some((x) => x.chave === n.chave) ? f : [...f, n].slice(-6))), [])
  const clube = useCallback((id: string) => dados.current.clubes.find((c) => c.id === id) ?? null, [])
  const sigla = useCallback((id: string) => clube(id)?.sigla ?? '???', [clube])

  // Gols ao vivo
  useEffect(() => {
    if (!perfilId || rodada === null) return
    const c = repo.ouvirMesa(ligaId, (bruta) => {
      const m = lerMensagemDaMesa(bruta)
      if (!m || m.tipo !== 'gol' || m.perfilId === perfilId) return
      const p = dados.current.jogos.find((j) => j.id === m.partidaId)
      // So quem joga aquele jogo avisa os gols dele
      if (!p || (m.perfilId !== clube(p.mandanteId)?.donoId && m.perfilId !== clube(p.visitanteId)?.donoId)) return
      if (!golNovo(totais.current.get(p.id), m.placar)) return
      totais.current.set(p.id, m.placar[0] + m.placar[1])
      const autor = m.jogadorId ? (dados.current.jogadores.find((j) => j.id === m.jogadorId)?.nome ?? null) : null
      noticiar({
        chave: `${p.id}:${m.placar[0]}-${m.placar[1]}`,
        titulo: `Plantão • ${m.minuto}'`,
        texto: `GOL do ${clube(m.lado === 0 ? p.mandanteId : p.visitanteId)?.nome ?? '???'}! ${sigla(p.mandanteId)} ${m.placar[0]} x ${m.placar[1]} ${sigla(p.visitanteId)}${autor ? ` • ${autor}` : ''}`,
      })
    })
    return () => c.parar()
  }, [repo, ligaId, perfilId, rodada, noticiar, sigla, clube])

  // Placar final dos jogos dos amigos (o banco gravou): so o que terminou depois que os jogos da rodada
  // chegaram na tela (a lista comeca vazia enquanto carrega; cada rodada recomeca a conta)
  const encerradas = useRef<MarcaDosEncerrados | null>(null)
  useEffect(() => {
    const { marca, terminaram } = jogosQueTerminaram(encerradas.current, rodada, jogos)
    encerradas.current = marca
    for (const p of jogos) {
      if (!terminaram.includes(p.id)) continue
      totais.current.set(p.id, p.golsMandante + p.golsVisitante)
      noticiar({ chave: `${p.id}:fim`, titulo: 'Fim de jogo', texto: `${sigla(p.mandanteId)} ${p.golsMandante} x ${p.golsVisitante} ${sigla(p.visitanteId)} • ${quemVenceu(p, clube)}` })
    }
  }, [jogos, rodada, noticiar, sigla, clube])

  // Uma noticia por vez, com a vinheta de radio
  useEffect(() => {
    if (!atual) return
    som.plantao()
    const id = window.setTimeout(() => setFila((f) => f.slice(1)), SEGUNDOS_PLANTAO * 1000)
    return () => window.clearTimeout(id)
  }, [atual])
  return atual
}

export interface PlacarAoVivo {
  placar: [number, number]
  /** Minuto do ultimo gol avisado (o jogo nao avisa o relogio, so os gols). */
  minuto: number
}

/**
 * Placar ao vivo dos jogos dos amigos na rodada (caminho depois do apito, 2026-12-29): os mesmos avisos de
 * gol do Plantao, guardados por jogo. So vale o aviso de quem e dono de um dos clubes do jogo; 0 x 0 nao
 * chega (nao ha gol para avisar). Muda so a tela.
 */
export function usePlacaresAoVivo(ligaId: string, clubes: readonly Clube[], partidas: readonly Partida[], rodada: number | null): ReadonlyMap<string, PlacarAoVivo> {
  const { repo, perfil } = useJogo()
  const perfilId = perfil?.id ?? null
  const [placares, setPlacares] = useState<ReadonlyMap<string, PlacarAoVivo>>(() => new Map())
  const dados = useRef({ clubes, partidas })
  useEffect(() => {
    dados.current = { clubes, partidas }
  }, [clubes, partidas])
  useEffect(() => {
    if (!perfilId || rodada === null) return
    const c = repo.ouvirMesa(ligaId, (bruta) => {
      const m = lerMensagemDaMesa(bruta)
      if (!m || m.tipo !== 'gol' || m.perfilId === perfilId) return
      const p = dados.current.partidas.find((j) => j.id === m.partidaId && j.rodada === rodada)
      if (!p) return
      const dono = (id: string) => dados.current.clubes.find((x) => x.id === id)?.donoId ?? null
      if (m.perfilId !== dono(p.mandanteId) && m.perfilId !== dono(p.visitanteId)) return
      setPlacares((antes) => {
        const atual = antes.get(p.id)
        if (atual && !golNovo(atual.placar[0] + atual.placar[1], m.placar)) return antes
        const novo = new Map(antes)
        novo.set(p.id, { placar: m.placar, minuto: m.minuto })
        return novo
      })
    })
    return () => c.parar()
  }, [repo, ligaId, perfilId, rodada])
  return placares
}

/** Cutuca o sininho de outro clube (troca proposta ou respondida): ele pergunta ao banco na hora. */
export function useCutucarSininho(ligaId: string): (clubeId: string) => void {
  const { repo, perfil } = useJogo()
  const perfilId = perfil?.id ?? null
  const canal = useRef<{ enviar: (m: MensagemDaMesa) => void } | null>(null)
  useEffect(() => {
    const c = repo.ouvirMesa(ligaId, () => undefined)
    canal.current = c
    return () => {
      canal.current = null
      c.parar()
    }
  }, [repo, ligaId])
  return useCallback(
    (clubeId: string) => {
      if (perfilId) canal.current?.enviar({ v: 1, tipo: 'cutucar', clubeId, perfilId })
    },
    [perfilId],
  )
}
