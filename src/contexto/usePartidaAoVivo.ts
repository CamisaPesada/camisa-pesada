// Roda o motor ao vivo na tela: um passo (minuto, intervalo, penalti) a cada tique do relogio, no
// ritmo escolhido. Os comandos do tecnico ficam gravados com o passo em que entraram: como o motor e
// deterministico (Regra R2), o F5 refaz o jogo ate o mesmo ponto (Regra R3.1) sem servidor.
import { useCallback, useEffect, useRef, useState } from 'react'
import { criarMotor, type Motor } from '../lib/motor/partida'
import type { Comando, ContextoPartida, Evento, Lado, TimePartida } from '../lib/motor/tipos'

export type Velocidade = 0 | 1 | 2 | 4
/** Milissegundos por minuto de jogo em cada velocidade. */
export const MS_POR_PASSO: Readonly<Record<Exclude<Velocidade, 0>, number>> = { 1: 750, 2: 380, 4: 130 }
/** Tempo extra do relogio parado depois de um gol (festa). */
export const PAUSA_DO_GOL = 1600

interface Gravacao {
  passo: number
  comandos: Array<{ passo: number; comando: Comando }>
}

function lerGravacao(chave: string): Gravacao {
  try {
    const g = JSON.parse(sessionStorage.getItem(chave) ?? 'null') as Gravacao | null
    if (g && Number.isInteger(g.passo) && Array.isArray(g.comandos)) return g
  } catch {
    // gravacao corrompida: comeca do zero
  }
  return { passo: 0, comandos: [] }
}

export interface PartidaAoVivo {
  motor: Motor
  /** Muda a cada passo ou comando (para a tela redesenhar). */
  versao: number
  velocidade: Velocidade
  mudarVelocidade: (v: Velocidade) => void
  /** Aplica o comando do tecnico humano (devolve o motivo da recusa ou null). */
  comandar: (c: Comando) => string | null
  /** Avanca um passo agora (botoes "2º tempo", "Bater", etc.). */
  avancar: () => void
  /** Eventos do ultimo passo (baloes, banner de gol e sons). */
  ultimos: readonly Evento[]
  /** Duracao do tique atual (para a animacao do campinho acompanhar). */
  msPorPasso: number
}

/**
 * `pararEm` diz quando o relogio para pelo estado do jogo (intervalo, penalti do humano, fim);
 * `bloqueado` para pelo que esta na tela (janela de trocas aberta, revelacao do penalti).
 * `chave` identifica a gravacao no sessionStorage (mesmo jogo = mesma chave).
 */
export function usePartidaAoVivo(
  times: [TimePartida, TimePartida],
  ctx: ContextoPartida,
  chave: string,
  humano: Lado,
  pararEm: (m: Motor) => boolean,
  bloqueado: boolean,
): PartidaAoVivo {
  // O motor nasce uma vez por jogo (a tela e recriada por key quando o jogo muda)
  const [inicial] = useState(() => {
    const m = criarMotor(times, ctx)
    // Refaz o jogo gravado (F5): mesmos comandos nos mesmos passos
    const g = lerGravacao(chave)
    for (let passo = 0; passo < g.passo && !m.terminou(); passo++) {
      for (const c of g.comandos) if (c.passo === passo) m.aplicar(c.comando)
      m.avancar()
    }
    for (const c of g.comandos) if (c.passo === g.passo) m.aplicar(c.comando)
    return { motor: m, gravacao: g }
  })
  const motor = inicial.motor
  const gravacao = useRef<Gravacao>(inicial.gravacao)
  const [versao, setVersao] = useState(0)
  const [velocidade, setVelocidade] = useState<Velocidade>(1)
  const [ultimos, setUltimos] = useState<readonly Evento[]>([])
  const pararRef = useRef(pararEm)
  useEffect(() => {
    pararRef.current = pararEm
  })

  const salvar = useCallback(() => {
    try {
      sessionStorage.setItem(chave, JSON.stringify(gravacao.current))
    } catch {
      // sem espaco: o jogo segue, so nao volta depois do F5
    }
  }, [chave])

  const avancar = useCallback(() => {
    if (motor.terminou()) return
    setUltimos(motor.avancar())
    gravacao.current = { ...gravacao.current, passo: gravacao.current.passo + 1 }
    salvar()
    setVersao((v) => v + 1)
  }, [motor, salvar])

  const comandar = useCallback(
    (c: Comando) => {
      if (c.time !== humano) return 'Só o seu time recebe ordens.'
      const motivo = motor.aplicar(c)
      if (motivo === null) {
        gravacao.current = { ...gravacao.current, comandos: [...gravacao.current.comandos, { passo: gravacao.current.passo, comando: c }] }
        salvar()
        setVersao((v) => v + 1)
      }
      return motivo
    },
    [motor, salvar, humano],
  )

  // Relogio: um passo por tique enquanto nao estiver pausado
  useEffect(() => {
    if (bloqueado || velocidade === 0 || motor.terminou() || pararRef.current(motor)) return
    // Gol: o relogio segura um pouco para a festa (banner e som)
    const festa = ultimos.some((e) => e.tipo === 'gol') ? PAUSA_DO_GOL : 0
    const id = window.setTimeout(avancar, MS_POR_PASSO[velocidade] + festa)
    return () => window.clearTimeout(id)
  }, [bloqueado, velocidade, versao, motor, avancar, ultimos])

  return { motor, versao, velocidade, mudarVelocidade: setVelocidade, comandar, avancar, ultimos, msPorPasso: velocidade === 0 ? 400 : MS_POR_PASSO[velocidade] }
}
