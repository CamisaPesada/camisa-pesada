// Partida ao vivo entre amigos no MODO LOCAL de teste: espelha ao_vivo_entrar, ao_vivo_sincronizar e
// ao_vivo_assumir_ausente do supabase_schema.sql (mesmas regras e mensagens) sobre o banco do
// navegador. As abas do mesmo navegador fazem o papel dos dois tecnicos.
import { comandoValido, comandosVisiveis, SINCRONIA, type ComandoNaRede, type EstadoSincronia } from '../lib/motor/sincronia'
import type { Comando, Lado } from '../lib/motor/tipos'
import { MSG_TEMPORADA } from '../lib/temporada/rodada'
import type { Clube, Liga, Partida } from '../tipos/dominio'

export interface JogoAoVivoLocal {
  partidaId: string
  fronteiras: [number, number]
  ausentes: [boolean, boolean]
  versoes: [string | null, string | null]
  sinal: [number | null, number | null]
  fechou: [number | null, number | null]
  criadoEm: number
  comandos: ComandoNaRede[]
  proximoId: number
  /** Placar que o 1o navegador mandou esperando o outro (registrar_partida); lado -1 = nao bateram. */
  proposto?: { chave: string; lado: 0 | 1 | -1; em: number }
}

export interface BaseAoVivoLocal {
  ligas: Liga[]
  clubes: Clube[]
  partidas?: Partida[]
  aoVivo?: JogoAoVivoLocal[]
}

/** Mensagens iguais as do banco. */
export const MSG_AO_VIVO = {
  soTecnicos: 'Só os técnicos do jogo entram em campo.',
  soEntreTecnicos: 'O jogo ao vivo sincronizado é só entre dois técnicos.',
  entreAntes: 'Entre em campo antes de mandar ordens.',
  auxiliarAssumiu: 'O Auxiliar assumiu o seu time: entre de novo no jogo para voltar ao comando.',
  ordensInvalidas: 'Ordens inválidas.',
  ordemInvalida: 'Ordem inválida.',
  ordensDemais: 'Ordens demais no mesmo lance.',
  foraDeOrdem: 'Lance fora de ordem.',
  outroNoJogo: 'O outro técnico ainda está no jogo.',
} as const

export type RespostaAoVivo = EstadoSincronia & { lado: Lado; passoDosComandos?: number | null }

function ladoDe(base: BaseAoVivoLocal, p: Partida, uid: string | null): Lado | null {
  if (!uid) return null
  if (base.clubes.find((c) => c.id === p.mandanteId)?.donoId === uid) return 0
  if (base.clubes.find((c) => c.id === p.visitanteId)?.donoId === uid) return 1
  return null
}

function foto(j: JogoAoVivoLocal, lado: Lado, desde: number, agora: number): RespostaAoVivo {
  const seg = (t: number | null) => (t === null ? null : (agora - t) / 1000)
  return {
    lado,
    fronteiras: [...j.fronteiras],
    ausentes: [...j.ausentes],
    versoes: [...j.versoes],
    semSinal: [seg(j.sinal[0]), seg(j.sinal[1])],
    parado: [seg(j.fechou[0]), seg(j.fechou[1])],
    comandos: comandosVisiveis(j.comandos, lado, j).filter((c) => c.passo >= Math.max(0, desde)).map((c) => ({ ...c })),
  }
}

function partidaDoTecnico(base: BaseAoVivoLocal, partidaId: string, uid: string | null): { p: Partida; lado: Lado } {
  if (!uid) throw new Error(MSG_TEMPORADA.entrar)
  const p = base.partidas?.find((x) => x.id === partidaId)
  if (!p) throw new Error(MSG_AO_VIVO.soTecnicos)
  const lado = ladoDe(base, p, uid)
  if (lado === null) throw new Error(MSG_AO_VIVO.soTecnicos)
  return { p, lado }
}

/** ao_vivo_entrar: entra (ou volta) no jogo; quem estava ausente retoma a partir do passo do outro. */
export function entrarAoVivo(base: BaseAoVivoLocal, partidaId: string, versao: string, uid: string | null, rodadaComecou: (liga: Liga) => boolean, agora = Date.now()): RespostaAoVivo {
  if (!uid) throw new Error(MSG_TEMPORADA.entrar)
  const p = base.partidas?.find((x) => x.id === partidaId)
  if (!p) throw new Error(MSG_TEMPORADA.jogoNaoEncontrado)
  const lado = ladoDe(base, p, uid)
  if (lado === null) throw new Error(MSG_AO_VIVO.soTecnicos)
  if (base.clubes.some((c) => (c.id === p.mandanteId || c.id === p.visitanteId) && !c.donoId)) throw new Error(MSG_AO_VIVO.soEntreTecnicos)
  if (p.status === 'encerrada') throw new Error(MSG_TEMPORADA.jaTerminou)
  const liga = base.ligas.find((l) => l.id === p.ligaId)
  if (!liga || liga.status !== 'temporada' || p.temporada !== liga.temporadaAtual || p.rodada !== liga.rodadaAtual) throw new Error(MSG_TEMPORADA.foraDaRodada)
  if (!rodadaComecou(liga)) throw new Error(MSG_TEMPORADA.rodadaNaoComecou)
  const lista = (base.aoVivo ??= [])
  let j = lista.find((x) => x.partidaId === partidaId)
  if (!j) {
    j = { partidaId, fronteiras: [-1, -1], ausentes: [false, false], versoes: [null, null], sinal: [null, null], fechou: [null, null], criadoEm: agora, comandos: [], proximoId: 1 }
    lista.push(j)
  }
  const outro: Lado = lado === 0 ? 1 : 0
  j.versoes[lado] = versao.slice(0, 60)
  j.sinal[lado] = agora
  if (j.ausentes[lado]) {
    j.fronteiras[lado] = Math.max(j.fronteiras[lado], j.fronteiras[outro])
    j.ausentes[lado] = false
  }
  return foto(j, lado, 0, agora)
}

/** ao_vivo_sincronizar: ordens novas (passo seguinte a fronteira), fecha a fronteira e devolve a foto. */
export function sincronizarAoVivo(base: BaseAoVivoLocal, partidaId: string, comandos: readonly unknown[], selar: number | null, desde: number, uid: string | null, agora = Date.now()): RespostaAoVivo {
  const { p, lado } = partidaDoTecnico(base, partidaId, uid)
  const j = base.aoVivo?.find((x) => x.partidaId === partidaId)
  if (!j) throw new Error(MSG_AO_VIVO.entreAntes)
  if (j.ausentes[lado]) throw new Error(MSG_AO_VIVO.auxiliarAssumiu)
  if (!Array.isArray(comandos) || comandos.length > 10) throw new Error(MSG_AO_VIVO.ordensInvalidas)
  let passoDosComandos: number | null = null
  if (comandos.length > 0) {
    if (p.status === 'encerrada') throw new Error(MSG_TEMPORADA.jaTerminou)
    const passo = j.fronteiras[lado] + 1
    const ja = j.comandos.filter((c) => c.lado === lado && c.passo === passo).length
    if (ja + comandos.length > SINCRONIA.ordensPorPasso) throw new Error(MSG_AO_VIVO.ordensDemais)
    if (!comandos.every((c) => comandoValido(c, lado))) throw new Error(MSG_AO_VIVO.ordemInvalida)
    for (const c of comandos) j.comandos.push({ id: j.proximoId++, lado, passo, comando: structuredClone(c) as Comando })
    passoDosComandos = passo
  }
  if (selar !== null) {
    if (selar > j.fronteiras[lado] + 1) throw new Error(MSG_AO_VIVO.foraDeOrdem)
    if (selar > j.fronteiras[lado]) {
      j.fronteiras[lado] = selar
      j.fechou[lado] = agora
    }
  }
  j.sinal[lado] = agora
  return { ...foto(j, lado, desde, agora), passoDosComandos }
}

/** ao_vivo_assumir_ausente: o outro sumiu (45 s sem sinal) ou esta parado 90 s enquanto voce espera. */
export function assumirAusenteAoVivo(base: BaseAoVivoLocal, partidaId: string, uid: string | null, agora = Date.now()): RespostaAoVivo {
  const { lado } = partidaDoTecnico(base, partidaId, uid)
  const j = base.aoVivo?.find((x) => x.partidaId === partidaId)
  if (!j) throw new Error(MSG_AO_VIVO.entreAntes)
  const outro: Lado = lado === 0 ? 1 : 0
  if (j.ausentes[outro]) return foto(j, lado, Number.MAX_SAFE_INTEGER, agora)
  const semSinal = agora - (j.sinal[outro] ?? j.criadoEm) > SINCRONIA.segundosSemSinal * 1000
  const parado = j.fronteiras[lado] > j.fronteiras[outro] && j.fechou[lado] !== null && agora - j.fechou[lado] > SINCRONIA.segundosParado * 1000
  if (!semSinal && !parado) throw new Error(MSG_AO_VIVO.outroNoJogo)
  // Ordens dele que ainda nao valiam (passo nao fechado) caem: o Auxiliar comanda dali em diante
  j.comandos = j.comandos.filter((c) => c.lado !== outro || c.passo <= j.fronteiras[outro])
  j.ausentes[outro] = true
  return foto(j, lado, Number.MAX_SAFE_INTEGER, agora)
}

/** O jogo teve os dois em campo (registrar_partida aceita o resultado ao vivo entre amigos). */
export function jogoFoiAoVivo(base: BaseAoVivoLocal, partidaId: string): boolean {
  return (base.aoVivo ?? []).some((x) => x.partidaId === partidaId)
}

/** Algum tecnico deu sinal nos ultimos 45 s: o classico esta rolando ao vivo (o "So ver o resultado" espera). */
export function jogoAoVivoRolando(base: BaseAoVivoLocal, partidaId: string, agora = Date.now()): boolean {
  const j = (base.aoVivo ?? []).find((x) => x.partidaId === partidaId)
  return !!j && j.sinal.some((t) => t !== null && agora - t <= SINCRONIA.segundosSemSinal * 1000)
}
