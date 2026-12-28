// Resenha ao vivo e Plantao da rodada (pedido do dono em 2026-12-25: "jogo com ideia de sessao de RPG,
// amigos juntos"). Os tecnicos mandam reacoes em pixel art e frases prontas uns aos outros na hora,
// pelo canal de tempo real da liga (broadcast, sem gravar nada no banco). So vale o que esta nas listas
// abaixo: nenhum texto livre passa pelo canal (quem recebe confere tudo e joga fora o resto). O Plantao
// usa o mesmo canal para contar os gols dos jogos ao vivo da rodada a quem esta em outro jogo ou na Sede.

export type ReacaoId = 'risada' | 'choro' | 'fogo' | 'joia' | 'secador' | 'pipoca' | 'zica' | 'coracao'
export const REACOES: ReadonlyArray<{ id: ReacaoId; nome: string }> = [
  { id: 'risada', nome: 'Kkkkk' },
  { id: 'joia', nome: 'Joia' },
  { id: 'fogo', nome: 'Pegando fogo' },
  { id: 'coracao', nome: 'Amor à camisa' },
  { id: 'choro', nome: 'Chorando' },
  { id: 'secador', nome: 'Secador ligado' },
  { id: 'pipoca', nome: 'Pipocou' },
  { id: 'zica', nome: 'Zica' },
]

export type FraseId = 'golaco' | 'juiz' | 'nervoso' | 'fregues' | 'segura' | 'zebra' | 'bora' | 'ole' | 'camisa' | 'calma'
export const FRASES: ReadonlyArray<{ id: FraseId; texto: string }> = [
  { id: 'golaco', texto: 'Que golaço!' },
  { id: 'ole', texto: 'Olé!' },
  { id: 'fregues', texto: 'Freguês!' },
  { id: 'segura', texto: 'Segura essa!' },
  { id: 'nervoso', texto: 'Tá nervoso?' },
  { id: 'zebra', texto: 'Cheiro de zebra...' },
  { id: 'juiz', texto: 'Ô juiz!' },
  { id: 'calma', texto: 'Calma, é só o começo.' },
  { id: 'bora', texto: 'Bora, time!' },
  { id: 'camisa', texto: 'Respeita a camisa!' },
]

const ID_REACAO = new Set<string>(REACOES.map((r) => r.id))
const TEXTO_FRASE = new Map<string, string>(FRASES.map((f) => [f.id, f.texto]))
export const textoDaFrase = (id: FraseId): string => TEXTO_FRASE.get(id) ?? ''

/** Espera entre duas mensagens do mesmo tecnico (quem manda ve o botao esperando). */
export const ESPERA_RESENHA_MS = 2500
/** Quem recebe: no maximo 5 mensagens de cada tecnico a cada 10 s (o resto e ignorado). */
export const LIMITE_RECEBIDAS = { maximo: 5, janelaMs: 10_000 }
/** Tempo do balao na tela e quantos aparecem juntos. */
export const SEGUNDOS_BALAO = 4.5
export const BALOES_NA_TELA = 3
/** Tempo de cada noticia do Plantao na tela. */
export const SEGUNDOS_PLANTAO = 6

export type MensagemDaMesa =
  | { v: 1; tipo: 'reacao'; id: ReacaoId; clubeId: string; perfilId: string }
  | { v: 1; tipo: 'frase'; id: FraseId; clubeId: string; perfilId: string }
  /** Gol que apareceu na tela de quem esta jogando (placar mandante x visitante depois do gol). */
  | { v: 1; tipo: 'gol'; partidaId: string; placar: [number, number]; lado: 0 | 1; minuto: number; jogadorId: string | null; perfilId: string }
  /** "Olhe o sininho" (auditoria SOC-03): o clube recebeu ou teve resposta de uma troca; quem recebe so pergunta
   *  de novo ao banco (nada do que chega pelo canal vira aviso por si). */
  | { v: 1; tipo: 'cutucar'; clubeId: string; perfilId: string }

const texto = (v: unknown, max = 80): v is string => typeof v === 'string' && v.length > 0 && v.length <= max
const inteiro = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max

/** Confere uma mensagem que chegou pelo canal (qualquer coisa fora do formato vira null). */
export function lerMensagemDaMesa(bruta: unknown): MensagemDaMesa | null {
  if (typeof bruta !== 'object' || bruta === null) return null
  const m = bruta as Record<string, unknown>
  if (m.v !== 1 || !texto(m.perfilId)) return null
  if (m.tipo === 'reacao' || m.tipo === 'frase') {
    if (!texto(m.clubeId) || typeof m.id !== 'string') return null
    if (m.tipo === 'reacao' && ID_REACAO.has(m.id)) return { v: 1, tipo: 'reacao', id: m.id as ReacaoId, clubeId: m.clubeId, perfilId: m.perfilId }
    if (m.tipo === 'frase' && TEXTO_FRASE.has(m.id)) return { v: 1, tipo: 'frase', id: m.id as FraseId, clubeId: m.clubeId, perfilId: m.perfilId }
    return null
  }
  if (m.tipo === 'gol') {
    const p = m.placar
    if (!texto(m.partidaId) || !Array.isArray(p) || p.length !== 2 || !inteiro(p[0], 0, 40) || !inteiro(p[1], 0, 40)) return null
    if (!inteiro(m.minuto, 0, 130) || !(m.lado === 0 || m.lado === 1) || !(m.jogadorId === null || texto(m.jogadorId))) return null
    return { v: 1, tipo: 'gol', partidaId: m.partidaId, placar: [p[0], p[1]], lado: m.lado, minuto: m.minuto, jogadorId: m.jogadorId, perfilId: m.perfilId }
  }
  if (m.tipo === 'cutucar' && texto(m.clubeId)) return { v: 1, tipo: 'cutucar', clubeId: m.clubeId, perfilId: m.perfilId }
  return null
}

/**
 * Limite de quem recebe: devolve true se a mensagem desta chave (o tecnico) ainda cabe na janela.
 * Guarda so os horarios da janela (nada cresce sem parar).
 */
export function criarLimite(maximo: number, janelaMs: number): (chave: string, agoraMs: number) => boolean {
  const vistas = new Map<string, number[]>()
  return (chave, agoraMs) => {
    const recentes = (vistas.get(chave) ?? []).filter((t) => agoraMs - t < janelaMs)
    if (recentes.length >= maximo) {
      vistas.set(chave, recentes)
      return false
    }
    recentes.push(agoraMs)
    vistas.set(chave, recentes)
    return true
  }
}

/** "Fulano", "Fulano e Beltrano", "A, B e C". */
export function listaDeNomes(nomes: readonly string[]): string {
  if (nomes.length <= 1) return nomes[0] ?? ''
  return `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`
}

/** Plantao: o gol so vira noticia quando o placar daquele jogo cresceu (o F5 de quem joga nao repete). */
export function golNovo(ultimoTotal: number | undefined, placar: readonly [number, number]): boolean {
  return placar[0] + placar[1] > (ultimoTotal ?? 0)
}

export interface MarcaDosEncerrados {
  rodada: number
  ids: ReadonlySet<string>
}

/**
 * Plantao "Fim de jogo": quais jogos terminaram desde a ultima olhada. A lista de jogos chega vazia
 * enquanto carrega e cada rodada recomeca a conta: a primeira olhada com jogos so marca o ponto de
 * partida (quem abre a Sede depois que os amigos jogaram nao ganha uma enxurrada de "Fim de jogo").
 */
export function jogosQueTerminaram(
  antes: MarcaDosEncerrados | null,
  rodada: number | null,
  jogos: readonly { id: string; status: string }[],
): { marca: MarcaDosEncerrados | null; terminaram: string[] } {
  if (rodada === null || jogos.length === 0) return { marca: antes, terminaram: [] }
  const ids = new Set(jogos.filter((j) => j.status === 'encerrada').map((j) => j.id))
  const marca = { rodada, ids }
  if (!antes || antes.rodada !== rodada) return { marca, terminaram: [] }
  return { marca, terminaram: [...ids].filter((id) => !antes.ids.has(id)) }
}
