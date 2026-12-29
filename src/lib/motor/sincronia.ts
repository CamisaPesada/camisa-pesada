// Jogo ao vivo entre dois amigos (amigo x amigo sincronizado, pedido do dono em 2026-12-19).
//
// Como os dois navegadores veem o MESMO jogo: o motor e deterministico (Regra R2), entao basta os
// dois aplicarem as MESMAS ordens nos MESMOS passos e na MESMA ordem. O banco guarda as ordens de cada
// tecnico com o passo em que valem e a "fronteira" de cada lado (ate que passo ele ja mandou tudo):
//  * ordem nova vale no passo seguinte a fronteira de quem manda (o banco carimba o passo);
//  * antes de jogar o passo k, cada navegador fecha a fronteira em k e espera a do outro chegar em k;
//  * com as duas fronteiras em k, todas as ordens do passo k ja estao no banco: os dois aplicam a
//    lista do banco (em ordem de chegada) e jogam o passo.
//  * um lance a frente (2026-12-29, travadas no jogo dos amigos): logo depois de jogar o passo k, se
//    o jogo nao espera uma decisao do tecnico (vestiario, penalti, apagao), o navegador ja fecha o
//    k+1 enquanto a animacao do k passa; a troca com o banco acontece durante a animacao e, quando
//    ela acaba, o passo seguinte normalmente ja esta liberado. Ordem dada no meio do lance vale um
//    lance depois (o banco ja carimba k+2). A regra das fronteiras nao muda.
// Quem some (aba fechada, sem sinal) vira "ausente": o Auxiliar Tecnico assume e o outro segue sem
// esperar; quem volta retoma o comando dali em diante. As escolhas do duelo de penalti sao secretas:
// o banco so mostra a do outro quando os dois fecharam aquele passo.
import { criarMotor, type Motor } from './partida'
import type { Comando, ContextoPartida, Lado, TimePartida } from './tipos'

/** Uma ordem guardada no banco: id na ordem de chegada (desempate dentro do passo). */
export interface ComandoNaRede {
  id: number
  lado: Lado
  passo: number
  comando: Comando
}

/** O que o banco responde a cada conversa (ao_vivo_sincronizar e ao_vivo_entrar). */
export interface EstadoSincronia {
  /** Ate que passo cada lado ja mandou tudo (-1 = ainda nao entrou em campo). */
  fronteiras: [number, number]
  /** O Auxiliar assumiu esse lado (o tecnico sumiu). */
  ausentes: [boolean, boolean]
  /** Versao do jogo de cada navegador (null = ainda nao entrou). */
  versoes: [string | null, string | null]
  /** Ordens a partir do passo pedido (as secretas do outro so depois que os dois fecharam o passo). */
  comandos: ComandoNaRede[]
  /** Segundos desde o ultimo sinal de cada lado (null = nunca deu sinal). */
  semSinal: [number | null, number | null]
  /** Segundos desde que cada lado fechou a fronteira atual. */
  parado: [number | null, number | null]
}

/** Numeros da sincronia (tempos em segundos ou milissegundos, como diz cada nome). */
export const SINCRONIA = {
  /** Sem nenhum sinal do outro por esse tempo: o Auxiliar assume o lado dele. */
  segundosSemSinal: 45,
  /** Esperando o outro no mesmo passo por esse tempo (vestiario esquecido): o Auxiliar assume. */
  segundosParado: 90,
  /** Intervalo entre as perguntas ao banco enquanto espera o outro. */
  msConsulta: 700,
  /**
   * Um lance a frente (2026-12-29): com o lance seguinte ja fechado e a animacao do atual ainda na
   * tela, a pergunta ao banco e mais espacada (o aviso rapido do outro acorda antes).
   */
  msAdiantado: 2500,
  /** O Auxiliar assumiu o meu time com a aba aberta: volto ao comando sozinho depois disto. */
  msVoltarSozinho: 1500,
  /** Sinal de vida enquanto nao espera ninguem (o outro sabe que voce esta ali). */
  msSinal: 10_000,
  /** Limite de ordens de um lado no mesmo passo (protege o banco). */
  ordensPorPasso: 20,
} as const

/** Escolhas do duelo de penalti: so aparecem para o outro depois que os dois fecharam o passo. */
export const COMANDOS_SECRETOS: ReadonlySet<Comando['tipo']> = new Set<Comando['tipo']>(['penalti_batedor', 'penalti_goleiro'])

/** Tipos de ordem que o jogo ao vivo aceita (o banco confere a mesma lista). */
export const COMANDOS_AO_VIVO: ReadonlySet<Comando['tipo']> = new Set<Comando['tipo']>([
  'substituir', 'tatica', 'plano', 'carta', 'prelecao', 'penalti_batedor', 'penalti_goleiro', 'ordem_penaltis', 'mind_game', 'trocar_posicao', 'batedores', 'marcacao_individual', 'apagao',
])

/** Fronteira que vale para esperar: o lado ausente nao segura ninguem. */
export function fronteiraEfetiva(e: Pick<EstadoSincronia, 'fronteiras' | 'ausentes'>, l: Lado): number {
  return e.ausentes[l] ? Number.POSITIVE_INFINITY : e.fronteiras[l]
}

/** Os dois lados ja fecharam o passo (todas as ordens dele estao no banco). */
export function passoLiberado(e: Pick<EstadoSincronia, 'fronteiras' | 'ausentes'>, passo: number): boolean {
  return fronteiraEfetiva(e, 0) >= passo && fronteiraEfetiva(e, 1) >= passo
}

/** Ordens de um passo na ordem em que os dois navegadores aplicam (chegada ao banco). */
export function comandosDoPasso(lista: readonly ComandoNaRede[], passo: number): ComandoNaRede[] {
  return lista.filter((c) => c.passo === passo).sort((a, b) => a.id - b.id)
}

/**
 * Junta o que ja se sabia com a resposta nova do banco (sem repetir: o id manda). Ordens secretas que
 * ainda nao apareciam entram quando o banco libera.
 */
export function juntarComandos(antigos: readonly ComandoNaRede[], novos: readonly ComandoNaRede[]): ComandoNaRede[] {
  const porId = new Map<number, ComandoNaRede>()
  for (const c of antigos) porId.set(c.id, c)
  for (const c of novos) porId.set(c.id, c)
  return [...porId.values()].sort((a, b) => a.passo - b.passo || a.id - b.id)
}

/**
 * O que o banco mostra para quem pergunta: tudo do proprio lado; do outro, as secretas so quando o
 * passo delas ja foi fechado pelos dois. Mesma regra de ao_vivo_estado no banco (modo local usa esta).
 */
export function comandosVisiveis(lista: readonly ComandoNaRede[], quem: Lado, e: Pick<EstadoSincronia, 'fronteiras' | 'ausentes'>): ComandoNaRede[] {
  const fechado = Math.min(fronteiraEfetiva(e, 0), fronteiraEfetiva(e, 1))
  return lista.filter((c) => c.lado === quem || !COMANDOS_SECRETOS.has(c.comando.tipo) || c.passo <= fechado)
}

/**
 * Refaz o jogo do zero com as ordens do banco ate ANTES do passo `ate` (os passos 0 a ate-1 jogados).
 * Rapido (o motor nao desenha nada): usado depois do F5, para alcancar o outro e quando as ordens dos
 * dois cairam no mesmo passo (a ordem do banco manda).
 */
export function refazerJogo(times: [TimePartida, TimePartida], ctx: ContextoPartida, lista: readonly ComandoNaRede[], ate: number): Motor {
  const m = criarMotor(times, ctx)
  const ordenada = [...lista].sort((a, b) => a.passo - b.passo || a.id - b.id)
  let i = 0
  for (let passo = 0; passo < ate && !m.terminou(); passo++) {
    while (i < ordenada.length && ordenada[i].passo < passo) i++
    while (i < ordenada.length && ordenada[i].passo === passo) m.aplicar(ordenada[i++].comando)
    m.avancar()
  }
  return m
}

/**
 * Na hora de jogar o passo: o que fazer com as ordens dele.
 *  * 'nada': so as minhas (ja aplicadas na hora, na mesma ordem do banco);
 *  * 'aplicar': so as do outro (aplico na ordem do banco, depois das minhas que nao existem);
 *  * 'refazer': ordens dos dois no mesmo passo (a ordem de chegada pode ser outra: refaz o jogo).
 * `meusAplicados` = quantas ordens minhas desse passo eu ja apliquei na hora.
 */
export function decidirPasso(doPasso: readonly ComandoNaRede[], meuLado: Lado, meusAplicados: number): 'nada' | 'aplicar' | 'refazer' {
  const minhas = doPasso.filter((c) => c.lado === meuLado).length
  const deles = doPasso.length - minhas
  // Ordem minha que eu nao apliquei (depois do F5) ou que nao chegou: refaz pela lista do banco
  if (minhas !== meusAplicados) return 'refazer'
  if (deles === 0) return 'nada'
  return minhas === 0 ? 'aplicar' : 'refazer'
}

/** Comando valido para o jogo ao vivo (forma basica; o motor confere o resto). */
export function comandoValido(c: unknown, lado: Lado): c is Comando {
  if (typeof c !== 'object' || c === null || Array.isArray(c)) return false
  const x = c as { tipo?: unknown; time?: unknown }
  return typeof x.tipo === 'string' && COMANDOS_AO_VIVO.has(x.tipo as Comando['tipo']) && x.time === lado && JSON.stringify(c).length <= 2000
}

/** Texto de espera para o tecnico (o que o outro esta fazendo). */
export function textoDeEspera(sigla: string, motivo: 'apito' | 'vestiario' | 'penalti' | 'lance' | 'apagao'): string {
  if (motivo === 'apagao') return `Apagão! Esperando o técnico do ${sigla} decidir no escuro...`
  if (motivo === 'apito') return `Esperando o técnico do ${sigla} entrar em campo...`
  if (motivo === 'vestiario') return `Esperando o técnico do ${sigla} sair do vestiário...`
  if (motivo === 'penalti') return `Esperando o técnico do ${sigla} escolher...`
  return `Sincronizando com o técnico do ${sigla}...`
}

const numeroOuNulo = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? x : typeof x === 'string' && x !== '' && Number.isFinite(Number(x)) ? Number(x) : null)
const par = <T>(x: unknown, ler: (v: unknown) => T): [T, T] => {
  const a = Array.isArray(x) ? x : []
  return [ler(a[0]), ler(a[1])]
}

/** Le a resposta das funcoes ao_vivo_* do banco (JSON) no formato da tela. */
export function lerRespostaAoVivo(x: unknown): EstadoSincronia & { lado: Lado; passoDosComandos?: number | null } {
  const o = (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>
  const lado = o.lado === 1 ? 1 : 0
  const comandos = (Array.isArray(o.comandos) ? o.comandos : []).flatMap((c): ComandoNaRede[] => {
    const r = (typeof c === 'object' && c !== null ? c : {}) as Record<string, unknown>
    const id = numeroOuNulo(r.id)
    const passo = numeroOuNulo(r.passo)
    const l = r.lado === 1 ? 1 : r.lado === 0 ? 0 : null
    if (id === null || passo === null || l === null || !comandoValido(r.comando, l)) return []
    return [{ id, lado: l, passo, comando: r.comando }]
  })
  return {
    lado,
    fronteiras: par(o.fronteiras, (v) => numeroOuNulo(v) ?? -1),
    ausentes: par(o.ausentes, (v) => v === true),
    versoes: par(o.versoes, (v) => (typeof v === 'string' ? v : null)),
    semSinal: par(o.semSinal, numeroOuNulo),
    parado: par(o.parado, numeroOuNulo),
    comandos: comandos.sort((a, b) => a.passo - b.passo || a.id - b.id),
    passoDosComandos: numeroOuNulo(o.passoDosComandos),
  }
}
