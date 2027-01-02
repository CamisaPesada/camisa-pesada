// Copa Relampago (modo de jogo aprovado pelo dono em 2026-12-21): torneio curto com o clube
// personalizado de cada amigo. Fase de grupos de 4 em turno unico (3 rodadas); passam os 2
// primeiros de cada grupo; depois mata-mata em jogo unico, com penaltis direto no empate, ate a
// final em campo neutro, no estadio escolhido pelo criador.
// Regras puras: o banco faz a MESMA conta em `copa_sortear_grupos` e `copa_proxima_fase`
// (supabase_schema.sql). Os clubes da copa usam a divisao 'A' (a copa nao tem Series).
import type { Clube, ConfigCopa, EstadioEspecial, FasePartida, Partida, TamanhoCopa, VagasIACopa } from '../tipos/dominio'
import { precoBasePorOvr } from './economia'
import type { LigaRealMontada } from './ligaReal'
import { ESTADIOS_DA_COPA, NIVEIS_ESPECIAIS } from './estadio/clubesReais'
import { criarRng, hashSeed } from './prng'
import { chaveDoSorteio, turnoDeIda } from './temporada/calendario'
import { classificar, type LinhaClassificacao } from './temporada/classificacao'
import type { JogoDeFase } from './temporada/fases'

export type { ConfigCopa, TamanhoCopa, VagasIACopa }
export type ModoLiga = 'carreira' | 'copa'

export const TAMANHOS_COPA: readonly TamanhoCopa[] = [8, 16, 32]
export const VAGAS_IA_COPA: readonly VagasIACopa[] = ['serie_a', 'mistura', 'sorteio']
export const NOME_VAGAS_IA: Readonly<Record<VagasIACopa, string>> = { serie_a: 'Série A', mistura: 'Mistura A, B e C', sorteio: 'Sorteio' }
export const DICA_VAGAS_IA: Readonly<Record<VagasIACopa, string>> = {
  serie_a: 'Os clubes mais fortes do Brasil (com 32 vagas, entram também os melhores da Série B).',
  mistura: 'Um terço de cada Série, sorteados: tem gigante e tem zebra.',
  sorteio: 'Qualquer clube das 3 Séries, sorteado.',
}
/** Modo e regras da liga guardados em ligas.config (o banco confere com ligas_config_valida). */
export function lerModoDaLiga(config: unknown): { modo: ModoLiga; copa: ConfigCopa | null } {
  const o = (config && typeof config === 'object' ? config : {}) as Record<string, unknown>
  return o.modo === 'copa' ? { modo: 'copa', copa: lerConfigCopa(o.copa) } : { modo: 'carreira', copa: null }
}

/** Obras e Banco ficam fechados na copa (iniciar_obra e pegar_emprestimo no banco: mesma frase). */
export const MSG_COPA_SEM_FINANCAS = 'Na Copa Relâmpago não tem obra nem Banco: o dinheiro é só do leilão.'

/** Divisao em que os tecnicos assumem vaga: Serie C na Carreira; na Copa todos os clubes sao 'A'. */
export const divisaoDeEntrada = (modo: ModoLiga | undefined): 'A' | 'C' => (modo === 'copa' ? 'A' : 'C')

export const CONFIG_COPA_PADRAO: ConfigCopa = { tamanho: 16, vagasIA: 'serie_a', estadioFinal: 'maracana' }
/** Clubes por grupo e quantos passam de cada um. */
export const COPA = { porGrupo: 4, passam: 2, rodadasDeGrupo: 3 } as const

/** Fases do mata-mata da copa, da primeira possivel ate a final (jogo unico, penaltis no empate). */
export const FASES_MATA_MATA_COPA = ['oitavas', 'quartas', 'semifinal_unica', 'final_unica'] as const satisfies readonly FasePartida[]
export type FaseMataMataCopa = (typeof FASES_MATA_MATA_COPA)[number]

/** Fases em jogo unico com penaltis no empate: as da Copa Relampago e as duas primeiras da Copa do Brasil. */
export const FASES_JOGO_UNICO = ['trinta_e_dois_avos', 'dezesseis_avos', ...FASES_MATA_MATA_COPA] as const satisfies readonly FasePartida[]
export const ehMataMataCopa = (fase: FasePartida): boolean => (FASES_JOGO_UNICO as readonly FasePartida[]).includes(fase)
export const ehFaseDaCopa = (fase: FasePartida): boolean => fase === 'grupos' || ehMataMataCopa(fase)

export const gruposDaCopa = (tamanho: TamanhoCopa): number => tamanho / COPA.porGrupo

/** Primeira fase do mata-mata: 2 grupos -> semifinal, 4 -> quartas, 8 -> oitavas. */
export function primeiraFaseMataMata(tamanho: TamanhoCopa): FaseMataMataCopa {
  const g = gruposDaCopa(tamanho)
  return g >= 8 ? 'oitavas' : g >= 4 ? 'quartas' : 'semifinal_unica'
}

/** Jogos de cada clube que chega a final. */
export function jogosAteAFinal(tamanho: TamanhoCopa): number {
  return COPA.rodadasDeGrupo + FASES_MATA_MATA_COPA.length - FASES_MATA_MATA_COPA.indexOf(primeiraFaseMataMata(tamanho))
}

export function lerConfigCopa(v: unknown): ConfigCopa {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  const tamanho = TAMANHOS_COPA.includes(o.tamanho as TamanhoCopa) ? (o.tamanho as TamanhoCopa) : CONFIG_COPA_PADRAO.tamanho
  const vagasIA = VAGAS_IA_COPA.includes(o.vagasIA as VagasIACopa) ? (o.vagasIA as VagasIACopa) : CONFIG_COPA_PADRAO.vagasIA
  const estadioFinal = ESTADIOS_DA_COPA.includes(o.estadioFinal as EstadioEspecial) ? (o.estadioFinal as EstadioEspecial) : CONFIG_COPA_PADRAO.estadioFinal
  return { tamanho, vagasIA, estadioFinal }
}

// ------------------------------------------------------------------ quem joga a copa

export interface ClubeCandidato {
  id: string
  divisao: 'A' | 'B' | 'C'
  forca: number
}

/**
 * Os clubes reais da copa (o criador decide pelas vagas da IA; os amigos assumem quaisquer deles no
 * lobby). Devolve do mais forte para o mais fraco: vaga 1 = o mais forte.
 */
export function clubesDaCopa(candidatos: readonly ClubeCandidato[], config: Pick<ConfigCopa, 'tamanho' | 'vagasIA'>, seed: number): ClubeCandidato[] {
  const n = config.tamanho
  if (candidatos.length < n) throw new Error('Clubes reais insuficientes para a copa.')
  const rng = criarRng(hashSeed('copa-clubes', seed))
  const porForca = (a: ClubeCandidato, b: ClubeCandidato) => b.forca - a.forca || a.id.localeCompare(b.id)
  let escolhidos: ClubeCandidato[]
  if (config.vagasIA === 'serie_a') {
    const ordemDivisao = { A: 0, B: 1, C: 2 } as const
    escolhidos = [...candidatos].sort((a, b) => ordemDivisao[a.divisao] - ordemDivisao[b.divisao] || porForca(a, b)).slice(0, n)
  } else if (config.vagasIA === 'mistura') {
    // Um terco de cada Serie (o resto da divisao vai para a A, depois a B)
    const cota = { A: Math.ceil(n / 3), B: Math.ceil((n - Math.ceil(n / 3)) / 2), C: 0 }
    cota.C = n - cota.A - cota.B
    escolhidos = (['A', 'B', 'C'] as const).flatMap((d) => rng.embaralhar(candidatos.filter((c) => c.divisao === d)).slice(0, cota[d]))
  } else {
    escolhidos = rng.embaralhar(candidatos).slice(0, n)
  }
  return escolhidos.sort(porForca)
}

/** Orcamento do leilao que da um elenco do nivel medio da copa (11 titulares na forca media + 7 reservas OVR 55). */
export function orcamentoRecomendadoCopa(forcas: readonly number[]): number {
  const media = forcas.length ? forcas.reduce((s, f) => s + f, 0) / forcas.length : 65
  const bruto = 11 * precoBasePorOvr(media) + 7 * precoBasePorOvr(55)
  return Math.min(1_000_000_000, Math.max(10_000_000, Math.round(bruto / 5_000_000) * 5_000_000))
}

/** As 3 opcoes de orcamento: mais apertado, o recomendado e mais folgado. */
export function opcoesDeOrcamentoCopa(recomendado: number): [number, number, number] {
  const arred = (v: number) => Math.min(1_000_000_000, Math.max(10_000_000, Math.round(v / 5_000_000) * 5_000_000))
  return [arred(recomendado * 0.8), arred(recomendado), arred(recomendado * 1.25)]
}

// ------------------------------------------------------------------ grupos

export interface ClubeNoSorteio {
  id: string
  vaga: number
  humano: boolean
  forca: number
}

/**
 * Sorteio dos grupos em potes: tecnicos primeiro (no maximo 1 por grupo enquanto der), depois a IA
 * da mais forte para a mais fraca; cada pote e embaralhado pela seed e cada grupo recebe 1 de cada
 * pote. O banco faz a mesma conta em `copa_sortear_grupos`.
 */
export function sortearGrupos(clubes: readonly ClubeNoSorteio[], seedLiga: number): string[][] {
  const g = clubes.length / COPA.porGrupo
  if (!Number.isInteger(g) || g < 1) throw new Error('A copa precisa de grupos de 4 completos.')
  const ordem = [...clubes].sort((a, b) => Number(b.humano) - Number(a.humano) || (a.humano ? a.vaga - b.vaga : b.forca - a.forca || a.vaga - b.vaga))
  const grupos: string[][] = Array.from({ length: g }, () => [])
  for (let p = 0; p < COPA.porGrupo; p++) {
    const pote = ordem.slice(p * g, (p + 1) * g).sort((a, b) => chaveDoSorteio(a.vaga, seedLiga) - chaveDoSorteio(b.vaga, seedLiga) || a.vaga - b.vaga)
    pote.forEach((c, i) => grupos[i].push(c.id))
  }
  return grupos
}

/** Jogos da fase de grupos (turno unico pelo metodo do circulo: 3 rodadas). */
export function jogosDosGrupos(grupos: readonly (readonly string[])[]): JogoDeFase[] {
  return grupos.flatMap((ids, g) =>
    turnoDeIda(ids).flatMap((rodada, r) => rodada.map(([m, v]) => ({ rodada: r + 1, divisao: 'A' as const, fase: 'grupos' as const, grupo: g + 1, mandanteId: m, visitanteId: v }))),
  )
}

type JogoDaCopa = Pick<Partida, 'rodada' | 'fase' | 'grupo' | 'mandanteId' | 'visitanteId' | 'status' | 'golsMandante' | 'golsVisitante' | 'penaltis'>

const doGrupo = (partidas: readonly JogoDaCopa[], g: number) => partidas.filter((p) => p.fase === 'grupos' && p.grupo === g)

/** Numero de grupos que a copa tem (pelos jogos ja criados). */
export function numeroDeGrupos(partidas: readonly JogoDaCopa[]): number {
  return Math.max(0, ...partidas.filter((p) => p.fase === 'grupos').map((p) => p.grupo ?? 0))
}

/** Tabela de um grupo (criterios da CBF; o banco usa temporada_tabela com a fase 'grupos'). */
export function tabelaDoGrupoCopa(g: number, partidas: readonly JogoDaCopa[], nome: (id: string) => string): LinhaClassificacao[] {
  const jogos = doGrupo(partidas, g)
  const ids = [...new Set(jogos.flatMap((p) => [p.mandanteId, p.visitanteId]))]
  return classificar(
    ids,
    jogos.filter((p) => p.status === 'encerrada'),
    nome,
  )
}

/**
 * Campanha na fase de grupos (quem decide em casa no mata-mata): posicao no grupo, pontos,
 * saldo, gols pro e, por fim, o numero do grupo.
 */
export function ordemDeCampanha(partidas: readonly JogoDaCopa[], nome: (id: string) => string): string[] {
  const linhas = Array.from({ length: numeroDeGrupos(partidas) }, (_, i) => tabelaDoGrupoCopa(i + 1, partidas, nome).map((l, pos) => ({ l, pos, g: i + 1 }))).flat()
  return linhas
    .sort((a, b) => a.pos - b.pos || b.l.pontos - a.l.pontos || b.l.saldo - a.l.saldo || b.l.golsPro - a.l.golsPro || a.g - b.g)
    .map((x) => x.l.clubeId)
}

// ------------------------------------------------------------------ mata-mata

/** Quem passa no jogo unico: o placar; empatado, os penaltis (sem penaltis gravados, o mandante). */
export function vencedorJogoUnico(p: Pick<JogoDaCopa, 'mandanteId' | 'visitanteId' | 'golsMandante' | 'golsVisitante' | 'penaltis'>): string {
  if (p.golsMandante !== p.golsVisitante) return p.golsMandante > p.golsVisitante ? p.mandanteId : p.visitanteId
  if (p.penaltis && p.penaltis[0] !== p.penaltis[1]) return p.penaltis[0] > p.penaltis[1] ? p.mandanteId : p.visitanteId
  return p.mandanteId
}

export const perdedorJogoUnico = (p: Parameters<typeof vencedorJogoUnico>[0]): string => (vencedorJogoUnico(p) === p.mandanteId ? p.visitanteId : p.mandanteId)

const proximaFase = (f: FaseMataMataCopa): FaseMataMataCopa | null => FASES_MATA_MATA_COPA[FASES_MATA_MATA_COPA.indexOf(f) + 1] ?? null

/** Jogos de uma fase do mata-mata na ordem da chave (grupo = posicao na chave). */
export function jogosDaChave<P extends JogoDaCopa>(partidas: readonly P[], fase: FaseMataMataCopa): P[] {
  return partidas.filter((p) => p.fase === fase).sort((a, b) => (a.grupo ?? 0) - (b.grupo ?? 0))
}

/**
 * Cruzamentos da primeira fase do mata-mata: grupos em pares (1-2, 3-4...); primeiro os lideres dos
 * grupos impares contra os vices dos pares, depois os lideres dos pares contra os vices dos impares
 * (assim os lideres dos grupos 1 e 2 so se encontram na final). O lider joga em casa.
 */
export function cruzamentosDosGrupos(tabelas: readonly (readonly string[])[]): Array<[string, string]> {
  const g = tabelas.length
  const metade1: Array<[string, string]> = []
  const metade2: Array<[string, string]> = []
  for (let i = 0; i + 1 < g; i += 2) {
    metade1.push([tabelas[i][0], tabelas[i + 1][1]])
    metade2.push([tabelas[i + 1][0], tabelas[i][1]])
  }
  return [...metade1, ...metade2]
}

/**
 * Jogos da proxima fase da copa, quando a fase atual acabou (todos os jogos encerrados). Vazio se
 * ainda tem jogo, se a final ja existe ou se a fase de grupos esta incompleta.
 */
export function jogosDaProximaFaseCopa(partidas: readonly JogoDaCopa[], nome: (id: string) => string): JogoDeFase[] {
  if (partidas.length === 0 || partidas.some((p) => p.status !== 'encerrada')) return []
  if (partidas.some((p) => p.fase === 'final_unica')) return []
  const rodada = Math.max(...partidas.map((p) => p.rodada)) + 1
  const campanha = ordemDeCampanha(partidas, nome)
  const posicao = new Map(campanha.map((id, i) => [id, i]))
  const melhorEmCasa = (a: string, b: string): [string, string] => ((posicao.get(a) ?? 99) <= (posicao.get(b) ?? 99) ? [a, b] : [b, a])
  const atual = [...FASES_MATA_MATA_COPA].reverse().find((f) => partidas.some((p) => p.fase === f))
  if (!atual) {
    const g = numeroDeGrupos(partidas)
    if (g < 2) return []
    const tabelas = Array.from({ length: g }, (_, i) => tabelaDoGrupoCopa(i + 1, partidas, nome).map((l) => l.clubeId))
    if (tabelas.some((t) => t.length < COPA.passam)) return []
    const fase = primeiraFaseMataMata((g * COPA.porGrupo) as TamanhoCopa)
    return cruzamentosDosGrupos(tabelas).map(([m, v], i) => ({ rodada, divisao: 'A', fase, grupo: i + 1, mandanteId: m, visitanteId: v }))
  }
  const seguinte = proximaFase(atual)
  if (!seguinte) return []
  const vencedores = jogosDaChave(partidas, atual).map(vencedorJogoUnico)
  const jogos: JogoDeFase[] = []
  for (let i = 0; i + 1 < vencedores.length; i += 2) {
    const [m, v] = melhorEmCasa(vencedores[i], vencedores[i + 1])
    jogos.push({ rodada, divisao: 'A', fase: seguinte, grupo: i / 2 + 1, mandanteId: m, visitanteId: v })
  }
  return jogos
}

/** Campeao e vice (null enquanto a final nao terminou). */
export function podioDaCopa(partidas: readonly JogoDaCopa[]): { campeao: string; vice: string } | null {
  const final = partidas.find((p) => p.fase === 'final_unica')
  if (!final || final.status !== 'encerrada') return null
  return { campeao: vencedorJogoUnico(final), vice: perdedorJogoUnico(final) }
}

export const NOME_FASE_COPA: Readonly<Record<'grupos' | FaseMataMataCopa, string>> = {
  grupos: 'Fase de grupos',
  oitavas: 'Oitavas de final',
  quartas: 'Quartas de final',
  semifinal_unica: 'Semifinal',
  final_unica: 'Final',
}

/** Estado de cada estadio especial (define a regiao e o clima da final). */
export const UF_DO_ESTADIO_ESPECIAL: Readonly<Record<EstadioEspecial, string>> = {
  maracana: 'RJ',
  mineirao: 'MG',
  arenaMrv: 'MG',
  saoJanuario: 'RJ',
  oba: 'GO',
  neoQuimica: 'SP',
  morumbis: 'SP',
  serrinha: 'GO',
  niltonSantos: 'RJ',
  independencia: 'MG',
  beiraRio: 'RS',
}

/**
 * A final em campo neutro: o jogo usa o estadio escolhido pelo criador (niveis, gramado, regiao e
 * clima) no lugar do estadio do mandante. O bonus do mando ja e zero (montarJogoOficial).
 */
export function mandanteNaFinal<C extends Pick<Clube, 'estadio' | 'estado'>>(mandante: C, config: Pick<ConfigCopa, 'estadioFinal'>): C {
  return { ...mandante, estadio: { ...mandante.estadio, ...NIVEIS_ESPECIAIS[config.estadioFinal] }, estado: UF_DO_ESTADIO_ESPECIAL[config.estadioFinal] }
}

/** Letra do grupo (1 -> A). */
export const letraDoGrupo = (g: number): string => String.fromCharCode(64 + g)

/**
 * Clubes e jogadores de uma liga no modo Copa: so os clubes escolhidos (divisao 'A', vaga 1 = o
 * mais forte); os jogadores de todos os clubes reais entram, e os dos clubes de fora da copa ficam
 * livres no leilao.
 */
export function montarCopaReal(real: LigaRealMontada, config: Pick<ConfigCopa, 'tamanho' | 'vagasIA'>, seed: number): LigaRealMontada {
  const escolhidos = clubesDaCopa(
    real.clubes.map((c) => ({ id: c.realId, divisao: c.divisao, forca: c.forcaReal })),
    config,
    seed,
  )
  const porId = new Map(real.clubes.map((c) => [c.realId, c]))
  const clubes = escolhidos.map((e, i) => ({ ...porId.get(e.id)!, divisao: 'A' as const, vaga: i + 1 }))
  return { clubes, jogadores: real.jogadores }
}
