// Roda o motor ao vivo na tela junto com a TRANSMISSAO: cada passo do motor (minuto, intervalo,
// penalti) grava o roteiro do lance, a coreografia anima esse roteiro e, quando a animacao termina,
// o proximo passo e jogado. Os eventos (gol, cartao, defesa) so aparecem no placar e na narracao
// quando a animacao chega neles, para o tecnico ver o lance antes de ler o resultado.
//
// Os comandos do tecnico ficam gravados com o passo em que entraram: como o motor e deterministico
// (Regra R2), o F5 refaz o jogo ate o mesmo ponto (Regra R3.1) sem servidor.
import { lerTextoDaGravacao, limparGravacoesVelhas, salvarTextoDaGravacao } from '../lib/gravacaoDoJogo'
import { replayLigado } from '../lib/transmissao/replayLigado'
import { espelharQuadro, ladosTrocados } from '../lib/transmissao/ladoDoCampo'
import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import { criarMotor, type EmCampoPublico, type Motor } from '../lib/motor/partida'
import { comandosDoPasso, decidirPasso, passoLiberado, refazerJogo, SINCRONIA, type ComandoNaRede, type EstadoSincronia } from '../lib/motor/sincronia'
import type { RespostaAoVivo } from '../dados/aoVivoLocal'
import type { Repositorio } from '../dados/repositorio'
import { hashSeed } from '../lib/prng'
import type { Acao, Comando, ContextoPartida, Evento, Lado, TimePartida } from '../lib/motor/tipos'
import { Transmissao, type EstadoDosTimes, type Fotografia, type InfoJogador, type QuadroTransmissao } from '../lib/transmissao/coreografia'
import { MediaDePosicoes } from '../lib/transmissao/radar'
import { minutosPorPassoDoJogo, type RelogioDaLiga } from '../lib/duracaoPartida'
import { MOMENTOS, momentoDoRoteiro, ritmosDosMomentos, suavizarRitmo, temShowEspecial, type Momento, type RitmosDosMomentos } from '../lib/transmissao/momentos'
import { gritoDoComando } from '../lib/transmissao/grito'

/** Multiplicador do tempo da transmissao (0 = pausado). Turbo (16x) e para quem so quer o resultado. */
export type Velocidade = 0 | 1 | 2 | 4 | 6 | 16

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
  /** Lados trocados na tela quando o lance passou ao vivo (o replay de um lance do 1o tempo nao espelha). */
  trocado?: boolean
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
  /** Minutos por passo do motor em que o jogo comecou (gravacao sem o campo = jogo de antes da Forma A). */
  passoMinutos?: 1 | 2
}

/** localStorage / sessionStorage, ou null se o navegador bloqueia (aba anonima restrita). */
function armazem(tipo: 'local' | 'sessao'): Storage | null {
  try {
    return tipo === 'local' ? localStorage : sessionStorage
  } catch {
    return null
  }
}

function lerGravacao(chave: string): Gravacao {
  try {
    const local = armazem('local')
    if (local) limparGravacoesVelhas(local, Date.now())
    const g = JSON.parse(lerTextoDaGravacao(chave, local, armazem('sessao')) ?? 'null') as Gravacao | null
    if (g && Number.isInteger(g.passo) && Array.isArray(g.comandos)) return { passo: g.passo, comandos: g.comandos, passoMinutos: g.passoMinutos === 1 || g.passoMinutos === 2 ? g.passoMinutos : undefined }
  } catch {
    // gravacao corrompida: comeca do zero
  }
  return { passo: 0, comandos: [] }
}

/** O que a transmissao precisa saber dos times agora (quem esta em campo, taticas, disputa). */
export function estadoDosTimes(m: Motor): EstadoDosTimes {
  return { emCampo: [m.emCampo(0), m.emCampo(1)], taticas: [m.tatica(0), m.tatica(1)], disputa: m.estado().fase === 'penaltis', marcacao: [m.marcacao(0), m.marcacao(1)] }
}

/** Jogo ao vivo entre amigos: com quem e onde conversar (o lado vem do banco). */
export interface OpcoesSincronia {
  repo: Repositorio
  partidaId: string
  /** Resposta de aoVivoEntrar (lado, fronteiras e todas as ordens ja dadas). */
  inicial: RespostaAoVivo
}

/** O que a tela mostra da sincronia com o outro tecnico. */
export interface EstadoDaSincronia {
  /** Esperando o outro fechar o mesmo lance (ou a resposta do banco). */
  esperando: boolean
  /** O Auxiliar assumiu o time do outro (ele sumiu). */
  outroAusente: boolean
  /** O Auxiliar assumiu o MEU time (demorei demais): o botao Voltar ao comando refaz o jogo. */
  foraDoComando: boolean
  /** Os dois navegadores estao com versoes diferentes do jogo (precisa recarregar). */
  versaoDiferente: boolean
  /** Mesma versao, mas as duas telas montaram o jogo diferente (os dois recarregam). */
  montagemDiferente: boolean
  /** O que aconteceu enquanto a tela estava fora do comando (gols, penaltis, expulsoes), para contar ao voltar. */
  perdidos: readonly string[]
  /** Ultimo erro de rede (o jogo tenta de novo sozinho). */
  erro: string | null
  /** Ordens dadas enquanto o lance fechava: valem no lance seguinte. */
  adiadas: number
  /** A conexao caiu, o Auxiliar segurou o time e a tela voltou ao comando sozinha (aviso de alguns segundos). */
  retomou: boolean
  voltarAoComando: () => void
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
  /** So no jogo ao vivo entre amigos. */
  sincronia: EstadoDaSincronia | null
  /** Jogo oficial com a duracao da liga: o ritmo e calculado (so Pausar muda alguma coisa). */
  ritmoDaLiga: boolean
  /** Na duracao da liga: o passo na tela e um lance quente (camera de TV) ou o resto (bolinhas). */
  momento: Momento | null
}

/**
 * `pararEm` diz quando o jogo espera o tecnico pelo estado do motor (intervalo, penalti do humano,
 * fim); `bloqueado` segura o proximo passo pelo que esta na tela (revelacao do penalti);
 * `congelado` para ate a animacao (janela de substituicao aberta: o jogo pausa).
 * `chave` identifica a gravacao no navegador (mesmo jogo = mesma chave; jogo oficial no localStorage,
 * para voltar onde parou depois de fechar a aba: `lib/gravacaoDoJogo.ts`).
 * `aoPassar` e chamado logo depois de cada passo do motor (a tela mostra a revelacao do penalti).
 * `sincronia` liga o jogo ao vivo entre amigos (lib/motor/sincronia.ts): cada passo so e jogado quando
 * os dois tecnicos fecharam aquele lance no banco, com as ordens dos dois na ordem do banco.
 * `duracaoSeg` (jogo oficial da liga) faz o jogo durar isso no relogio: o ritmo e recalculado a cada
 * minuto (lib/duracaoPartida.ts); pausa, vestiario, decisoes e penaltis nao contam.
 */
export function usePartidaAoVivo(
  times: [TimePartida, TimePartida],
  ctx: ContextoPartida,
  chave: string,
  humano: Lado,
  pararEm: (m: Motor) => boolean,
  bloqueado: boolean,
  congelado = false,
  aoPassar?: (novos: readonly Evento[]) => void,
  sincronia?: OpcoesSincronia,
  duracaoSeg: number | null = null,
): PartidaAoVivo {
  // O motor e a transmissao nascem uma vez por jogo (a tela e recriada por key quando o jogo muda)
  const [inicial] = useState(() => {
    let m: Motor
    let g: Gravacao
    if (sincronia) {
      // Ao vivo entre amigos: o banco e a gravacao. Refaz ate o lance que eu ja fechei (o outro ja
      // fechou o anterior: so fecho o passo k depois de jogar o k-1, que precisou dos dois; com um
      // lance a frente o k fecha logo depois de jogar o k-1, a regra e a mesma).
      const ate = Math.max(0, sincronia.inicial.fronteiras[sincronia.inicial.lado])
      m = refazerJogo(times, ctx, sincronia.inicial.comandos.filter((c) => c.passo < ate), ate)
      g = { passo: ate, comandos: [] }
    } else {
      // Refaz o jogo gravado (F5): mesmos comandos nos mesmos passos. Jogo comecado antes da Forma A
      // (gravacao sem o ritmo) termina no ritmo antigo, de 1 minuto por passo, para o F5 dar o mesmo jogo.
      const lido = lerGravacao(chave)
      const passoMinutos = minutosPorPassoDoJogo(lido, ctx.passoMinutos)
      g = { ...lido, passoMinutos }
      m = criarMotor(times, { ...ctx, passoMinutos })
      for (let passo = 0; passo < g.passo && !m.terminou(); passo++) {
        for (const c of g.comandos) if (c.passo === passo) m.aplicar(c.comando)
        m.avancar()
      }
      for (const c of g.comandos) if (c.passo === g.passo) m.aplicar(c.comando)
    }
    const info = new Map<string, InfoJogador>()
    for (const l of [0, 1] as const) for (const j of [...times[l].titulares, ...times[l].reservas]) info.set(j.id, { id: j.id, time: l, velocidade: j.ficha.velocidade })
    // Depois do F5 a transmissao comeca do ponto em que o jogo parou (sem repetir o ultimo lance)
    const tv = new Transmissao(info, estadoDosTimes(m))
    return { motor: m, gravacao: g, tv }
  })
  const { tv } = inicial
  // O motor pode ser refeito (ordens dos dois no mesmo lance, volta ao comando): fica numa ref
  const motorRef = useRef<Motor>(inicial.motor)
  const [motor, setMotor] = useState<Motor>(inicial.motor)
  const trocarMotor = useCallback((m: Motor) => {
    motorRef.current = m
    setMotor(m)
  }, [])
  const gravacao = useRef<Gravacao>(inicial.gravacao)
  const [versao, setVersao] = useState(0)
  const [velocidade, setVelocidade] = useState<Velocidade>(2)
  const [ultimos, setUltimos] = useState<readonly Evento[]>([])
  const [concluidas, setConcluidas] = useState(0)
  const [emLance, setEmLance] = useState(false)
  const [emReplay, setEmReplay] = useState(false)
  // Replay: o ultimo lance que vale rever (gol, trave, defesa) e para onde voltar depois dele
  const notavel = useRef<Lance | null>(null)
  /** Lados trocados na tela agora (2o tempo); no fim do jogo fica como estava, para a imagem nao pular. */
  const trocadoNaTela = useRef(false)
  const pendente = useRef<LancePendente | null>(null)
  const retorno = useRef<Lance | null>(null)
  const replayPedido = useRef(false)
  const golRepetido = useRef(true)
  const [temReplay, setTemReplay] = useState(false)
  const [posicoes] = useState(() => new MediaDePosicoes())
  // Relogio da duracao da liga. Na tela o jogo continua com 2 tempos de 45' e acrescimos; a conta usa os
  // minutos jogados de verdade (no acrescimo o motor segura o 45'/90' e soma o +1, +2 a parte).
  // Depois do F5 o jogo continua como se estivesse no horario.
  const [relogioInicial] = useState(() => {
    if (duracaoSeg === null) return null
    const e = inicial.motor.estado()
    const jogados = Math.min(MOMENTOS.minutosDoJogo, e.minuto + e.acrescimo)
    const r: RelogioDaLiga = { alvo: duracaoSeg, decorrido: (duracaoSeg * jogados) / MOMENTOS.minutosDoJogo }
    const quente1x = jogados * MOMENTOS.quentePorMinuto
    const resto1x = jogados * MOMENTOS.restoPorMinuto
    return { relogio: r, jogados, quente1x, resto1x, ritmos: ritmosDosMomentos({ alvo: r.alvo, decorrido: r.decorrido, quente1x, resto1x }, jogados) }
  })
  const relogio = useRef<RelogioDaLiga | null>(relogioInicial?.relogio ?? null)
  const minutosJogados = useRef(relogioInicial?.jogados ?? 0)
  // Transmissao por momentos (momentos.ts): lance quente no ritmo de gente, o resto adiantado nas bolinhas
  const animado1x = useRef({ quente: relogioInicial?.quente1x ?? 0, resto: relogioInicial?.resto1x ?? 0 })
  const ritmos = useRef<RitmosDosMomentos>(relogioInicial?.ritmos ?? { quente: 1, resto: 1 })
  const momentoRef = useRef<Momento>('resto')
  const [momento, setMomento] = useState<Momento>('resto')
  const ritmoNaTela = useRef(0)
  const showEspecial = useRef(false)
  // Numeros de antes do lance: enquanto a animacao nao chega no fim, o painel e o Stats nao contam o futuro
  const [antes, setAntes] = useState<NumerosDoJogo | null>(null)
  const desenhoRef = useRef<((q: QuadroTransmissao, dt: number) => void) | null>(null)
  const aoPassarRef = useRef(aoPassar)
  const pararEmRef = useRef(pararEm)
  useEffect(() => {
    aoPassarRef.current = aoPassar
    pararEmRef.current = pararEm
  })

  // ---- Sincronia (so no jogo ao vivo entre amigos) ----
  const sincInicial = useRef(sincronia ?? null)
  const sinc = useRef(sincronia ?? null)
  const meuLado: Lado = sincronia ? sincronia.inicial.lado : humano
  /** Ordens conhecidas: as dos passos ja jogados e a ultima foto do banco a partir do passo atual. */
  const registro = useRef<ComandoNaRede[]>(sincronia ? [...sincronia.inicial.comandos] : [])
  /** Quantas ordens minhas de cada passo ja apliquei na hora. */
  const meusAplicados = useRef(new Map<number, number>())
  /** Maior passo que eu ja fechei no banco. */
  const selado = useRef(sincronia ? sincronia.inicial.fronteiras[sincronia.inicial.lado] : -1)
  /** Ordens dadas com o lance ja fechado: vao para o banco agora e valem no passo seguinte. */
  const adiadas = useRef<Comando[]>([])
  const fila = useRef<Promise<unknown>>(Promise.resolve())
  /** A animacao acabou e o passo seguinte ainda espera o outro tecnico. */
  const esperandoRef = useRef(false)
  /** O lance seguinte ja fechado (um lance a frente), esperando o outro durante a animacao. */
  const espera = useRef<EsperaDoLance | null>(null)
  /** O Auxiliar esta com o meu time: nada de fechar lance ate "Voltar ao comando". */
  const foraRef = useRef(false)
  const [estadoSinc, setEstadoSinc] = useState(() => ({
    esperando: false,
    outroAusente: sincronia ? sincronia.inicial.ausentes[sincronia.inicial.lado === 0 ? 1 : 0] : false,
    foraDoComando: false,
    versaoDiferente: sincronia ? versoesDiferentes(sincronia.inicial) : false,
    montagemDiferente: sincronia ? montagensDiferentes(sincronia.inicial) : false,
    perdidos: [] as readonly string[],
    erro: null as string | null,
    adiadas: 0,
    retomou: false,
  }))
  const avisoRede = useRef<{ avisar: () => void; parar: () => void } | null>(null)
  const acordar = useRef<(() => void) | null>(null)

  /** Uma conversa com o banco por vez, na ordem (a ordem e a fronteira chegam na ordem em que sairam). */
  const naFila = useCallback(<T,>(fn: () => Promise<T>): Promise<T> => {
    const p = fila.current.then(fn, fn)
    fila.current = p.catch(() => undefined)
    return p
  }, [])

  /** Guarda a foto do banco: o que ja foi jogado fica, do passo atual em diante vale a foto nova. */
  const guardarFoto = useCallback((r: EstadoSincronia, desde: number) => {
    registro.current = [...registro.current.filter((c) => c.passo < desde), ...r.comandos.filter((c) => c.passo >= desde)]
    const outro: Lado = meuLado === 0 ? 1 : 0
    setEstadoSinc((e) => {
      const versaoDiferente = versoesDiferentes(r)
      const montagemDiferente = montagensDiferentes(r)
      return e.outroAusente === r.ausentes[outro] && e.versaoDiferente === versaoDiferente && e.montagemDiferente === montagemDiferente && e.erro === null
        ? e
        : { ...e, outroAusente: r.ausentes[outro], versaoDiferente, montagemDiferente, erro: null }
    })
  }, [meuLado])

  const salvar = useCallback(() => {
    if (sinc.current) return
    try {
      salvarTextoDaGravacao(chave, gravacao.current, Date.now(), armazem('local'), armazem('sessao'))
    } catch {
      // sem espaco: o jogo segue, so nao volta depois do F5 ou de fechar a aba
    }
  }, [chave])

  /** Joga o passo do motor e carrega a animacao (o passo ja tem todas as ordens). */
  const jogarPasso = useCallback(() => {
    const m = motorRef.current
    if (m.terminou()) return
    const foto = tv.fotografia()
    setAntes({ stats: m.estatisticas(), emCampo: [[...m.emCampo(0)], [...m.emCampo(1)]] })
    const antesDoPasso = m.estado()
    const faseAntes = antesDoPasso.fase
    const novos = m.avancar()
    if (relogio.current) {
      // Minutos que o passo andou (2 na Forma A; 1 no ritmo antigo). No fim do tempo o acrescimo zera: conta 1.
      const depois = m.estado()
      const andou = Math.max(1, depois.minuto + depois.acrescimo - (antesDoPasso.minuto + antesDoPasso.acrescimo))
      if (faseAntes === 'primeiro_tempo' || faseAntes === 'segundo_tempo') minutosJogados.current += andou
    }
    const estado = estadoDosTimes(m)
    const roteiro = m.roteiro()
    showEspecial.current = temShowEspecial(roteiro)
    if (relogio.current) {
      const r = relogio.current
      ritmos.current = ritmosDosMomentos({ alvo: r.alvo, decorrido: r.decorrido, quente1x: animado1x.current.quente, resto1x: animado1x.current.resto }, minutosJogados.current)
      const agora = momentoDoRoteiro(roteiro)
      momentoRef.current = agora
      setMomento(agora)
    }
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
    aoPassarRef.current?.(novos)
  }, [tv, salvar])

  /** Aplica uma ordem minha no motor agora (efeito na hora na tela). */
  const aplicarMinha = useCallback((c: Comando): string | null => {
    const m = motorRef.current
    const motivo = m.aplicar(c)
    if (motivo === null) {
      tv.ajustarTaticas(estadoDosTimes(m))
      const grito = gritoDoComando(c)
      if (grito) tv.gritar(c.time, grito)
    }
    return motivo
  }, [tv])

  /**
   * Fecha o lance `passo` no banco e pergunta ate os dois terem fechado. Comeca logo depois do passo
   * anterior (um lance a frente, com a animacao ainda na tela) ou quando a animacao acaba.
   */
  const selarEEsperar = useCallback(
    (passo: number): EsperaDoLance => {
      const outro: Lado = meuLado === 0 ? 1 : 0
      // Fecho ja: as ordens que eu der daqui em diante vao para o passo seguinte. A fila manda as
      // conversas na ordem, entao o banco carimba essas ordens depois deste fechamento.
      selado.current = Math.max(selado.current, passo)
      const espera: EsperaDoLance = { passo, pronto: false, fim: Promise.resolve('parou') }
      const dormir = (ms: number) =>
        new Promise<void>((resolver) => {
          const id = window.setTimeout(() => {
            acordar.current = null
            resolver()
          }, ms)
          acordar.current = () => {
            window.clearTimeout(id)
            acordar.current = null
            resolver()
          }
        })
      const rodar = async (): Promise<'ok' | 'parou'> => {
        let primeira = true
        while (sinc.current && !foraRef.current) {
          const s = sinc.current
          try {
            // Sela em toda consulta (o banco ignora o repetido): se uma gravacao se perder, a proxima fecha a fronteira
            const r = await naFila(() => s.repo.aoVivoSincronizar(s.partidaId, [], passo, passo))
            if (primeira) {
              avisoRede.current?.avisar()
              primeira = false
            }
            guardarFoto(r, passo)
            if (passoLiberado(r, passo)) {
              espera.pronto = true
              return 'ok'
            }
            // O outro sumiu (ou esqueceu o vestiario): o Auxiliar assume e o jogo segue. So depois que a
            // minha animacao acabou (com um lance a frente, o meu relogio de "parado" comeca antes)
            const semSinal = r.semSinal[outro]
            const parado = r.parado[meuLado]
            if (esperandoRef.current && ((semSinal !== null && semSinal > SINCRONIA.segundosSemSinal) || (semSinal === null && r.fronteiras[outro] < 0 && (parado ?? 0) > SINCRONIA.segundosSemSinal) || (parado !== null && parado > SINCRONIA.segundosParado))) {
              try {
                const a = await naFila(() => s.repo.aoVivoAssumirAusente(s.partidaId))
                guardarFoto(a, passo)
                if (passoLiberado(a, passo)) {
                  espera.pronto = true
                  return 'ok'
                }
              } catch {
                // o outro voltou na mesma hora: continua esperando
              }
            }
          } catch (e) {
            const msg = e instanceof Error ? e.message : 'Sem conexão com o banco.'
            if (/Auxiliar assumiu/i.test(msg)) {
              foraRef.current = true
              setEstadoSinc((x) => ({ ...x, foraDoComando: true, esperando: false }))
              return 'parou'
            }
            setEstadoSinc((x) => ({ ...x, erro: msg }))
          }
          // Com a animacao ainda na tela nao ha pressa (o aviso rapido do outro acorda antes)
          await dormir(esperandoRef.current ? SINCRONIA.msConsulta : SINCRONIA.msAdiantado)
        }
        return 'parou'
      }
      espera.fim = rodar()
      return espera
    },
    [meuLado, naFila, guardarFoto],
  )

  /** Os dois fecharam o lance: aplica as ordens do banco, joga o passo e ja fecha o seguinte. */
  const jogarLiberado = useCallback(
    (passo: number) => {
      // As ordens do passo, na ordem do banco
      const doPasso = comandosDoPasso(registro.current, passo)
      const decisao = decidirPasso(doPasso, meuLado, meusAplicados.current.get(passo) ?? 0)
      if (decisao === 'refazer') {
        const novo = refazerJogo(times, ctx, registro.current.filter((c) => c.passo < passo), passo)
        for (const c of doPasso) novo.aplicar(c.comando)
        trocarMotor(novo)
        tv.ajustarTaticas(estadoDosTimes(motorRef.current))
      } else if (decisao === 'aplicar') {
        for (const c of doPasso) motorRef.current.aplicar(c.comando)
        tv.ajustarTaticas(estadoDosTimes(motorRef.current))
      }
      meusAplicados.current.delete(passo)
      jogarPasso()
      // Ordens dadas com o lance fechado ja estao no banco no passo novo: valem agora
      const pendentes = adiadas.current
      adiadas.current = []
      if (pendentes.length > 0) {
        meusAplicados.current.set(passo + 1, (meusAplicados.current.get(passo + 1) ?? 0) + pendentes.length)
        for (const c of pendentes) aplicarMinha(c)
      }
      esperandoRef.current = false
      setEstadoSinc((e) => (e.esperando || e.adiadas > 0 ? { ...e, esperando: false, adiadas: 0 } : e))
      // Um lance a frente: enquanto este lance passa na tela, o seguinte ja fecha e espera o outro.
      // Se o jogo vai esperar uma decisao do tecnico (vestiario, penalti, apagao), fecha so depois dela.
      const m = motorRef.current
      if (sinc.current && !foraRef.current && !m.terminou() && !pararEmRef.current(m)) espera.current = selarEEsperar(gravacao.current.passo)
    },
    [ctx, times, tv, meuLado, jogarPasso, aplicarMinha, trocarMotor, selarEEsperar],
  )

  /** Ao vivo entre amigos: fim da animacao. Joga o passo ja liberado ou espera o outro fechar. */
  const avancarSincronizado = useCallback(() => {
    if (!sinc.current || foraRef.current || esperandoRef.current || motorRef.current.terminou()) return
    const passo = gravacao.current.passo
    const atual = espera.current
    espera.current = null
    const e = atual && atual.passo === passo ? atual : selarEEsperar(passo)
    if (e.pronto) {
      jogarLiberado(passo)
      return
    }
    esperandoRef.current = true
    setEstadoSinc((x) => ({ ...x, esperando: true }))
    // Saiu da espera folgada: pergunta ja e passa a perguntar no ritmo da espera
    acordar.current?.()
    void e.fim.then((fim) => {
      if (fim === 'ok' && sinc.current && gravacao.current.passo === passo) jogarLiberado(passo)
      else {
        esperandoRef.current = false
        setEstadoSinc((x) => ({ ...x, esperando: false }))
      }
    })
  }, [selarEEsperar, jogarLiberado])

  const avancar = useCallback(() => {
    if (sinc.current) avancarSincronizado()
    else jogarPasso()
  }, [avancarSincronizado, jogarPasso])

  const comandar = useCallback(
    (c: Comando) => {
      if (c.time !== humano) return 'Só o seu time recebe ordens.'
      const s = sinc.current
      if (s) {
        if (estadoSinc.foraDoComando) return 'O Auxiliar está com o seu time: clique em "Voltar ao comando".'
        const passo = gravacao.current.passo
        if (selado.current >= passo) {
          // Lance ja fechado: a ordem vai agora e vale no lance seguinte (mesmo passo para os dois)
          adiadas.current = [...adiadas.current, c]
          setEstadoSinc((e) => ({ ...e, adiadas: adiadas.current.length }))
          void naFila(() => s.repo.aoVivoSincronizar(s.partidaId, [c], null, passo)).then(
            () => avisoRede.current?.avisar(),
            (e: unknown) => setEstadoSinc((x) => ({ ...x, erro: e instanceof Error ? e.message : 'A ordem não chegou ao banco.' })),
          )
          return null
        }
        const motivo = aplicarMinha(c)
        if (motivo !== null) return motivo
        meusAplicados.current.set(passo, (meusAplicados.current.get(passo) ?? 0) + 1)
        void naFila(() => s.repo.aoVivoSincronizar(s.partidaId, [c], null, passo)).then(
          () => avisoRede.current?.avisar(),
          (e: unknown) => setEstadoSinc((x) => ({ ...x, erro: e instanceof Error ? e.message : 'A ordem não chegou ao banco.' })),
        )
        setVersao((v) => v + 1)
        return null
      }
      const motivo = aplicarMinha(c)
      if (motivo === null) {
        gravacao.current = { ...gravacao.current, comandos: [...gravacao.current.comandos, { passo: gravacao.current.passo, comando: c }] }
        salvar()
        setVersao((v) => v + 1)
      }
      return motivo
    },
    [salvar, humano, aplicarMinha, naFila, estadoSinc.foraDoComando],
  )

  /** O Auxiliar assumiu o meu time: volto ao comando refazendo o jogo ate o lance do outro. */
  const voltarAoComando = useCallback(() => {
    const s = sinc.current
    if (!s) return
    void naFila(() => s.repo.aoVivoEntrar(s.partidaId, versaoComImpressao(times, ctx))).then(
      (r) => {
        const ate = Math.max(0, r.fronteiras[r.lado])
        registro.current = [...r.comandos]
        const vistos = motorRef.current.eventos().length
        trocarMotor(refazerJogo(times, ctx, r.comandos.filter((c) => c.passo < ate), ate))
        // O que passou enquanto o Auxiliar segurava o time (teste dos amigos: "a animacao do penalti pulou"):
        // a tela alcanca o jogo e diz o que aconteceu, em vez de pular calada
        const perdidos = motorRef.current.eventos().slice(vistos).filter((e) => TIPOS_QUE_IMPORTAM.has(e.tipo)).map((e) => `${e.minuto}'${e.acrescimo ? `+${e.acrescimo}` : ''} ${e.texto}`)
        gravacao.current = { passo: ate, comandos: [] }
        selado.current = r.fronteiras[r.lado]
        meusAplicados.current.clear()
        adiadas.current = []
        espera.current = null
        foraRef.current = false
        const estado = estadoDosTimes(motorRef.current)
        tv.carregar(motorRef.current.roteiro(), estado)
        tv.concluir()
        pendente.current = null
        setUltimos([])
        setAntes(null)
        setEstadoSinc((e) => ({ ...e, foraDoComando: false, esperando: false, erro: null, outroAusente: r.ausentes[r.lado === 0 ? 1 : 0], perdidos: perdidos.slice(-4) }))
        setVersao((v) => v + 1)
      },
      (e: unknown) => setEstadoSinc((x) => ({ ...x, erro: e instanceof Error ? e.message : 'Não deu para voltar ao jogo.' })),
    )
  }, [ctx, times, tv, naFila, trocarMotor])

  // Teste dos amigos (2026-12-29): com a conexao ruim o banco passava o time para o Auxiliar e a tela
  // congelava no placar daquela hora (um via 1x0, o outro o jogo andando ate 2x0). Com a aba aberta, o
  // tecnico esta ali: volta ao comando sozinho e a tela alcanca o jogo. Aba escondida volta ao reaparecer.
  const foraDoComando = estadoSinc.foraDoComando
  useEffect(() => {
    if (!foraDoComando || !sinc.current) return
    const voltar = () => {
      if (document.visibilityState !== 'visible') return
      voltarAoComando()
      setEstadoSinc((e) => ({ ...e, retomou: true }))
    }
    // Sem rede a volta falha: tenta de novo a cada 5 s enquanto o Auxiliar estiver com o time
    const primeira = window.setTimeout(voltar, SINCRONIA.msVoltarSozinho)
    const depois = window.setInterval(voltar, 5000)
    document.addEventListener('visibilitychange', voltar)
    return () => {
      window.clearTimeout(primeira)
      window.clearInterval(depois)
      document.removeEventListener('visibilitychange', voltar)
    }
  }, [foraDoComando, voltarAoComando])
  const retomou = estadoSinc.retomou
  useEffect(() => {
    if (!retomou || foraDoComando) return
    const id = window.setTimeout(() => setEstadoSinc((e) => ({ ...e, retomou: false, perdidos: [] })), 12000)
    return () => window.clearTimeout(id)
  }, [retomou, foraDoComando])

  // Aviso rapido entre os navegadores e o sinal de vida enquanto ninguem espera ninguem
  useEffect(() => {
    // (o StrictMode desmonta e monta de novo: a ref volta aqui)
    const s = sincInicial.current
    if (!s) return
    sinc.current = s
    const canal = s.repo.ouvirAoVivo(s.partidaId, () => acordar.current?.())
    avisoRede.current = canal
    const id = window.setInterval(() => {
      // Quem esta esperando o outro (ou ja fechou o lance seguinte e pergunta) ja da sinal de vida
      if (esperandoRef.current || (espera.current && !espera.current.pronto) || foraRef.current || motorRef.current.terminou()) return
      const passo = gravacao.current.passo
      void naFila(() => s.repo.aoVivoSincronizar(s.partidaId, [], null, passo)).then(
        (r) => guardarFoto(r, passo),
        (e: unknown) => {
          const msg = e instanceof Error ? e.message : ''
          if (/Auxiliar assumiu/i.test(msg)) {
            foraRef.current = true
            setEstadoSinc((x) => ({ ...x, foraDoComando: true }))
          }
        },
      )
    }, SINCRONIA.msSinal)
    return () => {
      window.clearInterval(id)
      canal.parar()
      avisoRede.current = null
      sinc.current = null
    }
  }, [naFila, guardarFoto])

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
      const m = motorRef.current
      const real = Math.min(DT_MAXIMO, Math.max(0, (agora - ultimo) / 1000))
      ultimo = agora
      const v = vivo.current
      // Le o replay pela ref (o estado do React so chega no proximo render)
      const repetindo = retorno.current !== null
      // O replay roda mesmo com o jogo pausado (no ritmo 1x); a janela de trocas congela tudo.
      // Na duracao da liga o ritmo vem do relogio (penaltis e prorrogacao em 2x, fora da conta).
      const rel = relogio.current
      const fase = rel ? m.estado().fase : null
      const noRelogio = rel !== null && (fase === 'primeiro_tempo' || fase === 'segundo_tempo')
      // Troca de momento sem tranco: o ritmo da tela chega no novo aos poucos (~0,45 s)
      // Show do Caramelo/apagao/festa no ritmo de gente (1x) tambem na liga (correcao do dono em 2026-12-28:
      // "o caramelo entrou e ficou correndo rapido"); o tempo dele conta no relogio e o resto do jogo compensa.
      const alvoLiga = noRelogio ? (showEspecial.current ? 1 : ritmos.current[momentoRef.current]) : 2
      ritmoNaTela.current = suavizarRitmo(ritmoNaTela.current, alvoLiga, real)
      const ritmoLiga = ritmoNaTela.current
      const ritmo = rel
        ? repetindo
          ? MOMENTOS.ritmoDoReplay
          : v.velocidade === 0 ? 0 : ritmoLiga
        : repetindo ? Math.max(1, v.velocidade) : showEspecial.current && v.velocidade > 1 && v.velocidade < 16 ? 1 : v.velocidade
      const parado = ritmo === 0 || v.congelado
      // So conta no relogio o tempo com a bola rolando na tela (ou o replay)
      if (rel && noRelogio && !parado && (repetindo || !tv.terminou())) {
        rel.decorrido += real
        if (!repetindo && !showEspecial.current) animado1x.current[momentoRef.current] += real * ritmo
      }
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
          trocado: trocadoNaTela.current,
        }
        pendente.current = null
        setTemReplay(true)
      }
      if (acabou && repetindo && retorno.current) {
        // Fim do replay: volta para o fim do lance em que o jogo estava
        tv.restaurar(retorno.current.foto, retorno.current.roteiro, retorno.current.estado)
        tv.concluir()
        // Ordens dadas durante o replay valem ja no jogo que volta
        tv.ajustarTaticas(estadoDosTimes(m))
        retorno.current = null
        setEmReplay(false)
        setConcluidas(tv.concluidas)
      } else if (acabou && !v.congelado && !repetindo) {
        // Gol nas velocidades de assistir: replay automatico (uma vez)
        const golAgora = !golRepetido.current && v.velocidade > 0 && v.velocidade <= 2 && replayLigado()
        if (golAgora) golRepetido.current = true
        if ((replayPedido.current || golAgora) && notavel.current) {
          replayPedido.current = false
          retorno.current = { foto: tv.fotografia(), roteiro: m.roteiro(), estado: estadoDosTimes(m), inicio: 0, ate: null }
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
      // Troca de lado no 2o tempo (item 12): so a imagem espelha; o radar das Stats soma o quadro sem espelho
      const faseAgora = m.estado().fase
      if (faseAgora !== 'encerrada') trocadoNaTela.current = ladosTrocados(faseAgora)
      const espelhar = repetindo ? notavel.current?.trocado === true : trocadoNaTela.current
      desenhoRef.current?.(espelhar ? espelharQuadro(q) : q, parado ? 0 : real)
      // Fim da animacao: joga o proximo passo, se nada segura o jogo
      if (acabou && !parado && !v.bloqueado && retorno.current === null && !m.terminou() && !v.pararEm(m)) v.avancar()
      id = requestAnimationFrame(quadro)
    }
    id = requestAnimationFrame(quadro)
    return () => cancelAnimationFrame(id)
  }, [tv, posicoes])

  // No replay o lance atual ja foi todo mostrado
  const revelados = useMemo(() => (emReplay ? ultimos : ultimos.filter((e) => e.acao === undefined || e.acao <= concluidas)), [ultimos, concluidas, emReplay])
  const numeros: NumerosDoJogo = emLance && !emReplay && antes ? antes : { stats: motor.estatisticas(), emCampo: [[...motor.emCampo(0)], [...motor.emCampo(1)]] }
  const aoVivo = sincronia !== undefined
  const comandos = useCallback(
    (): ReadonlyArray<{ passo: number; comando: Comando }> =>
      aoVivo ? registro.current.map((c) => ({ passo: c.passo, comando: c.comando })) : gravacao.current.comandos,
    [aoVivo],
  )
  const estadoDaSincronia: EstadoDaSincronia | null = sincronia ? { ...estadoSinc, voltarAoComando } : null
  return { numeros, motor, versao, velocidade, mudarVelocidade: setVelocidade, comandar, avancar, ultimos, revelados, emLance, emReplay, replay, temReplay, tv, desenhoRef, posicoes, comandos, sincronia: estadoDaSincronia, ritmoDaLiga: duracaoSeg !== null, momento: duracaoSeg !== null ? momento : null }
}

/** Um lance fechado no banco, esperando o outro tecnico fechar tambem. */
interface EsperaDoLance {
  passo: number
  /** Os dois ja fecharam: pode jogar assim que a animacao do lance atual acabar. */
  pronto: boolean
  /** 'ok' quando os dois fecharam; 'parou' se o Auxiliar assumiu o meu time ou o jogo fechou. */
  fim: Promise<'ok' | 'parou'>
}

/** Versao do jogo deste navegador (os dois tecnicos precisam da mesma para o jogo ser igual). */
declare const __VERSAO_JOGO__: string | undefined
export const VERSAO_DO_JOGO: string = typeof __VERSAO_JOGO__ === 'string' ? __VERSAO_JOGO__ : 'local'

/** Lances que a tela conta quando volta ao comando depois de ficar fora (gol, penalti, cartao vermelho). */
const TIPOS_QUE_IMPORTAM: ReadonlySet<Evento['tipo']> = new Set<Evento['tipo']>(['gol', 'penalti', 'penalti_perdido', 'vermelho'])

/**
 * Impressao digital do jogo montado (escalacoes, planos, moral, energia, pre-jogo e contexto): vai
 * junto com a versao ao entrar em campo, e as duas telas conferem se nasceram com o mesmo jogo (teste
 * dos amigos em 2026-12-29: um via 1x0 e o outro 2x0).
 */
export function versaoComImpressao(times: readonly [TimePartida, TimePartida], ctx: ContextoPartida): string {
  return `${VERSAO_DO_JOGO.slice(0, 48)}#${hashSeed(JSON.stringify([times, ctx])).toString(36)}`
}

const partesDaVersao = (v: string) => {
  const i = v.lastIndexOf('#')
  return i < 0 ? { versao: v, impressao: null } : { versao: v.slice(0, i), impressao: v.slice(i + 1) }
}

function versoesDiferentes(r: Pick<EstadoSincronia, 'versoes'>): boolean {
  if (r.versoes[0] === null || r.versoes[1] === null) return false
  return partesDaVersao(r.versoes[0]).versao !== partesDaVersao(r.versoes[1]).versao
}

/** Mesma versao do site, mas o jogo nasceu diferente nas duas telas (dado velho numa delas). */
function montagensDiferentes(r: Pick<EstadoSincronia, 'versoes'>): boolean {
  if (r.versoes[0] === null || r.versoes[1] === null || versoesDiferentes(r)) return false
  const a = partesDaVersao(r.versoes[0]).impressao
  const b = partesDaVersao(r.versoes[1]).impressao
  return a !== null && b !== null && a !== b
}
