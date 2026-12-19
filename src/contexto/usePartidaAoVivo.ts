// Roda o motor ao vivo na tela junto com a TRANSMISSAO: cada passo do motor (minuto, intervalo,
// penalti) grava o roteiro do lance, a coreografia anima esse roteiro e, quando a animacao termina,
// o proximo passo e jogado. Os eventos (gol, cartao, defesa) so aparecem no placar e na narracao
// quando a animacao chega neles, para o tecnico ver o lance antes de ler o resultado.
//
// Os comandos do tecnico ficam gravados com o passo em que entraram: como o motor e deterministico
// (Regra R2), o F5 refaz o jogo ate o mesmo ponto (Regra R3.1) sem servidor.
import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import { criarMotor, type EmCampoPublico, type Motor } from '../lib/motor/partida'
import type { Acao, Comando, ContextoPartida, Evento, Lado, TimePartida } from '../lib/motor/tipos'
import { Transmissao, type EstadoDosTimes, type Fotografia, type InfoJogador, type QuadroTransmissao } from '../lib/transmissao/coreografia'
import { MediaDePosicoes } from '../lib/transmissao/radar'
import { gritoDoComando } from '../lib/transmissao/grito'

/** Multiplicador do tempo da transmissao (0 = pausado). Turbo (16x) e para quem so quer o resultado. */
export type Velocidade = 0 | 1 | 2 | 4 | 16

/** Maior pedaco de tempo de tela por quadro (aba escondida, celular lento): evita saltos. */
const DT_MAXIMO = 0.25
/** Passo interno da coreografia (s). */
const PASSO_COREOGRAFIA = 0.05

/** Um lance da transmissao: o campo antes dele, o roteiro e o time depois dele. */
/** O que o painel e o Stats ao Vivo podem mostrar (sem adiantar o lance que ainda esta passando). */
export interface NumerosDoJogo {
  stats: ReturnType<Motor['estatisticas']>
  emCampo: [EmCampoPublico[], EmCampoPublico[]]
}

interface Lance {
  foto: Fotografia
  roteiro: readonly Acao[]
  estado: EstadoDosTimes
  /** Acao em que a fotografia foi tirada (o replay comeca dali). */
  inicio: number
  /** O replay termina quando essa quantidade de acoes ja passou (null = o roteiro todo). */
  ate: number | null
}

/** Lance notavel ainda passando na tela: vira replay quando a animacao chega no fim. */
interface LancePendente {
  foto: Fotografia
  roteiro: readonly Acao[]
  estado: EstadoDosTimes
  /** Quantas acoes precisam passar para o lance (gol, trave, defesa) aparecer. */
  alvo: number | null
}

/** O replay comeca uns segundos antes do chute, como na TV. */
const SEGUNDOS_ANTES_DO_LANCE = 5.5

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

/** O que a transmissao precisa saber dos times agora (quem esta em campo, taticas, disputa). */
export function estadoDosTimes(m: Motor): EstadoDosTimes {
  return { emCampo: [m.emCampo(0), m.emCampo(1)], taticas: [m.tatica(0), m.tatica(1)], disputa: m.estado().fase === 'penaltis', marcacao: [m.marcacao(0), m.marcacao(1)] }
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
  /** Todos os eventos do ultimo passo (inclusive os que a animacao ainda nao mostrou). */
  ultimos: readonly Evento[]
  /** Eventos do ultimo passo que a animacao ja mostrou. */
  revelados: readonly Evento[]
  /** A animacao do ultimo passo ainda esta rodando. */
  emLance: boolean
  /** Repetindo o ultimo lance (replay do gol). */
  emReplay: boolean
  /** Pede o replay do ultimo gol, trave ou defesa (comeca quando o lance atual termina). */
  replay: () => void
  /** Ja houve um lance que vale rever. */
  temReplay: boolean
  /** Estatisticas e jogadores em campo como a transmissao mostrou ate agora. */
  numeros: NumerosDoJogo
  /** Posicao media de cada jogador desde que a transmissao abriu (Radar do Stats ao Vivo). */
  posicoes: MediaDePosicoes
  /** A coreografia (para arrumar o penalti durante o duelo secreto). */
  tv: Transmissao
  /** Quem desenha cada quadro (a cena 3D ou o campo 2D se registram aqui). */
  desenhoRef: MutableRefObject<((q: QuadroTransmissao, dt: number) => void) | null>
  /** Comandos do tecnico com o passo em que entraram (o jogo do campeonato guarda no banco). */
  comandos: () => ReadonlyArray<{ passo: number; comando: Comando }>
}

/**
 * `pararEm` diz quando o jogo espera o tecnico pelo estado do motor (intervalo, penalti do humano,
 * fim); `bloqueado` segura o proximo passo pelo que esta na tela (revelacao do penalti);
 * `congelado` para ate a animacao (janela de substituicao aberta: o jogo pausa).
 * `chave` identifica a gravacao no sessionStorage (mesmo jogo = mesma chave).
 */
export function usePartidaAoVivo(
  times: [TimePartida, TimePartida],
  ctx: ContextoPartida,
  chave: string,
  humano: Lado,
  pararEm: (m: Motor) => boolean,
  bloqueado: boolean,
  congelado = false,
): PartidaAoVivo {
  // O motor e a transmissao nascem uma vez por jogo (a tela e recriada por key quando o jogo muda)
  const [inicial] = useState(() => {
    const m = criarMotor(times, ctx)
    // Refaz o jogo gravado (F5): mesmos comandos nos mesmos passos
    const g = lerGravacao(chave)
    for (let passo = 0; passo < g.passo && !m.terminou(); passo++) {
      for (const c of g.comandos) if (c.passo === passo) m.aplicar(c.comando)
      m.avancar()
    }
    for (const c of g.comandos) if (c.passo === g.passo) m.aplicar(c.comando)
    const info = new Map<string, InfoJogador>()
    for (const l of [0, 1] as const) for (const j of [...times[l].titulares, ...times[l].reservas]) info.set(j.id, { id: j.id, time: l, velocidade: j.ficha.velocidade })
    // Depois do F5 a transmissao comeca do ponto em que o jogo parou (sem repetir o ultimo lance)
    const tv = new Transmissao(info, estadoDosTimes(m))
    return { motor: m, gravacao: g, tv }
  })
  const { motor, tv } = inicial
  const gravacao = useRef<Gravacao>(inicial.gravacao)
  const [versao, setVersao] = useState(0)
  const [velocidade, setVelocidade] = useState<Velocidade>(2)
  const [ultimos, setUltimos] = useState<readonly Evento[]>([])
  const [concluidas, setConcluidas] = useState(0)
  const [emLance, setEmLance] = useState(false)
  const [emReplay, setEmReplay] = useState(false)
  // Replay: o ultimo lance que vale rever (gol, trave, defesa) e para onde voltar depois dele
  const notavel = useRef<Lance | null>(null)
  const pendente = useRef<LancePendente | null>(null)
  const retorno = useRef<Lance | null>(null)
  const replayPedido = useRef(false)
  const golRepetido = useRef(true)
  const [temReplay, setTemReplay] = useState(false)
  const [posicoes] = useState(() => new MediaDePosicoes())
  // Numeros de antes do lance: enquanto a animacao nao chega no fim, o painel e o Stats nao contam o futuro
  const [antes, setAntes] = useState<NumerosDoJogo | null>(null)
  const desenhoRef = useRef<((q: QuadroTransmissao, dt: number) => void) | null>(null)

  const salvar = useCallback(() => {
    try {
      sessionStorage.setItem(chave, JSON.stringify(gravacao.current))
    } catch {
      // sem espaco: o jogo segue, so nao volta depois do F5
    }
  }, [chave])

  const avancar = useCallback(() => {
    if (motor.terminou()) return
    const foto = tv.fotografia()
    setAntes({ stats: motor.estatisticas(), emCampo: [[...motor.emCampo(0)], [...motor.emCampo(1)]] })
    const novos = motor.avancar()
    const estado = estadoDosTimes(motor)
    const roteiro = motor.roteiro()
    tv.carregar(roteiro, estado)
    const notaveis = novos.filter((e) => e.tipo === 'gol' || e.tipo === 'trave' || e.tipo === 'defesa')
    if (notaveis.length > 0) {
      // O gol manda; sem gol, o ultimo lance notavel do minuto
      const principal = notaveis.find((e) => e.tipo === 'gol') ?? notaveis[notaveis.length - 1]
      pendente.current = { foto, roteiro, estado, alvo: principal.acao ?? null }
    }
    golRepetido.current = !novos.some((e) => e.tipo === 'gol')
    setUltimos(novos)
    setConcluidas(0)
    setEmLance(!tv.terminou())
    gravacao.current = { ...gravacao.current, passo: gravacao.current.passo + 1 }
    salvar()
    setVersao((v) => v + 1)
  }, [motor, tv, salvar])

  const comandar = useCallback(
    (c: Comando) => {
      if (c.time !== humano) return 'Só o seu time recebe ordens.'
      const motivo = motor.aplicar(c)
      if (motivo === null) {
        tv.ajustarTaticas(estadoDosTimes(motor))
        const grito = gritoDoComando(c)
        if (grito) tv.gritar(c.time, grito)
        gravacao.current = { ...gravacao.current, comandos: [...gravacao.current.comandos, { passo: gravacao.current.passo, comando: c }] }
        salvar()
        setVersao((v) => v + 1)
      }
      return motivo
    },
    [motor, salvar, humano, tv],
  )

  /** Pede o replay do ultimo lance notavel: comeca quando o lance que esta passando terminar. */
  const replay = useCallback(() => {
    if (notavel.current || pendente.current) replayPedido.current = true
  }, [])

  // O laco da transmissao le sempre os valores mais novos (sem recriar o requestAnimationFrame)
  const vivo = useRef({ velocidade, bloqueado, congelado, pararEm, avancar, concluidas })
  useEffect(() => {
    vivo.current = { velocidade, bloqueado, congelado, pararEm, avancar, concluidas }
  })

  useEffect(() => {
    let id = 0
    let ultimo = performance.now()
    const quadro = (agora: number) => {
      const real = Math.min(DT_MAXIMO, Math.max(0, (agora - ultimo) / 1000))
      ultimo = agora
      const v = vivo.current
      // Le o replay pela ref (o estado do React so chega no proximo render)
      const repetindo = retorno.current !== null
      // O replay roda mesmo com o jogo pausado (no ritmo 1x); a janela de trocas congela tudo
      const ritmo = repetindo ? Math.max(1, v.velocidade) : v.velocidade
      const parado = ritmo === 0 || v.congelado
      let resta = parado ? 0 : real * ritmo
      while (resta > 1e-6) {
        const passo = Math.min(PASSO_COREOGRAFIA, resta)
        tv.atualizar(passo)
        resta -= passo
      }
      if (tv.concluidas !== v.concluidas) setConcluidas(tv.concluidas)
      // O replay acaba logo depois do lance (nao repete o resto do minuto)
      const ate = notavel.current?.ate
      let acabou = tv.terminou() || (repetindo && ate != null && tv.concluidas >= ate)
      // Fim de um lance notavel ao vivo: o replay vai comecar uns segundos antes dele
      if (acabou && !repetindo && pendente.current) {
        const p = pendente.current
        const marco = p.alvo !== null && p.alvo > 0 ? tv.marcoAntes(p.alvo - 1, SEGUNDOS_ANTES_DO_LANCE) : null
        notavel.current = {
          foto: marco?.foto ?? p.foto,
          roteiro: p.roteiro,
          estado: p.estado,
          inicio: marco?.indice ?? 0,
          ate: p.alvo !== null ? Math.min(p.roteiro.length, p.alvo + 1) : null,
        }
        pendente.current = null
        setTemReplay(true)
      }
      if (acabou && repetindo && retorno.current) {
        // Fim do replay: volta para o fim do lance em que o jogo estava
        tv.restaurar(retorno.current.foto, retorno.current.roteiro, retorno.current.estado)
        tv.concluir()
        // Ordens dadas durante o replay valem ja no jogo que volta
        tv.ajustarTaticas(estadoDosTimes(motor))
        retorno.current = null
        setEmReplay(false)
        setConcluidas(tv.concluidas)
      } else if (acabou && !v.congelado && !repetindo) {
        // Gol nas velocidades de assistir: replay automatico (uma vez)
        const golAgora = !golRepetido.current && v.velocidade > 0 && v.velocidade <= 2
        if (golAgora) golRepetido.current = true
        if ((replayPedido.current || golAgora) && notavel.current) {
          replayPedido.current = false
          retorno.current = { foto: tv.fotografia(), roteiro: motor.roteiro(), estado: estadoDosTimes(motor), inicio: 0, ate: null }
          tv.restaurar(notavel.current.foto, notavel.current.roteiro, notavel.current.estado, notavel.current.inicio)
          setEmReplay(true)
          setConcluidas(0)
          acabou = false
        }
      }
      setEmLance(!acabou)
      const q = tv.quadro()
      // Posicao media de cada um (Stats ao Vivo): so o jogo de verdade, sem o replay
      if (retorno.current === null && !parado) posicoes.somar(q, real * ritmo)
      desenhoRef.current?.(q, parado ? 0 : real)
      // Fim da animacao: joga o proximo passo, se nada segura o jogo
      if (acabou && !parado && !v.bloqueado && retorno.current === null && !motor.terminou() && !v.pararEm(motor)) v.avancar()
      id = requestAnimationFrame(quadro)
    }
    id = requestAnimationFrame(quadro)
    return () => cancelAnimationFrame(id)
  }, [motor, tv, posicoes])

  // No replay o lance atual ja foi todo mostrado
  const revelados = useMemo(() => (emReplay ? ultimos : ultimos.filter((e) => e.acao === undefined || e.acao <= concluidas)), [ultimos, concluidas, emReplay])
  const numeros: NumerosDoJogo = emLance && !emReplay && antes ? antes : { stats: motor.estatisticas(), emCampo: [[...motor.emCampo(0)], [...motor.emCampo(1)]] }
  const comandos = useCallback(() => gravacao.current.comandos, [])
  return { numeros, motor, versao, velocidade, mudarVelocidade: setVelocidade, comandar, avancar, ultimos, revelados, emLance, emReplay, replay, temReplay, tv, desenhoRef, posicoes, comandos }
}
