// Copas da Carreira (Fases 3-5 do plano do mundo, aprovadas pelo dono em 2026-12-27: "Aprovo como
// recomendou", "Rodadas de copa", "2 + 3 + 3" e "Tabela mundial"). Regras puras e deterministicas
// (Regra R2): o banco faz a MESMA conta em `copas_*` (supabase_schema.sql) e o modo local usa estas.
//  * Copa do Brasil: os 64 clubes da liga, jogo unico (empate vai para os penaltis), 6 fases; o clube
//    da divisao de baixo joga em casa (na mesma divisao, o de vaga maior).
//  * Libertadores e Sul-Americana: 32 clubes, 8 grupos de 4 em ida e volta (6 rodadas), os 2 primeiros
//    passam; mata-mata em jogo unico (oitavas, quartas, semifinal) e final em campo neutro. Vagas: 1o a
//    6o da Serie A e o campeao da Copa do Brasil na Libertadores; os 6 seguintes na Sul-Americana; os
//    estrangeiros saem das ligas de fora, resolvidas "por tras" (ranking pela forca e um sorteio).
//  * Recopa: o campeao da Libertadores contra o da Sul-Americana do ano anterior, jogo unico e neutro.
//  * Mundial: campeao e vice da Libertadores, 3 europeus, 1 do Mexico, 1 da Asia e 1 da Africa, em
//    campo neutro (quartas, semifinal e final em jogo unico), depois do fim das Series.
//  * Calendario: as copas tem rodadas proprias entre as rodadas das Series; quem nao tem jogo de copa
//    descansa. A rodada N do calendario e a mesma para todas as Series e copas.
import type { Clube, ClubeDaLiga, CompeticaoCopa, ConfigCopa, Divisao, DivisaoDoClube, DivisaoDoJogo, FasePartida, FormatoLiga, Partida } from '../tipos/dominio'
import { DIVISOES, rodadasPrimeiraFase } from './divisoes'
import type { EstadioEspecial } from '../tipos/dominio'
import { cruzamentosDosGrupos, ordemDeCampanha, perdedorJogoUnico, tabelaDoGrupoCopa, vencedorJogoUnico } from './copa'
import { chaveDoSorteio, turnoDeIda } from './temporada/calendario'
import type { JogoDeFase } from './temporada/fases'

export type { CompeticaoCopa, DivisaoDoJogo }

export const COMPETICOES: readonly CompeticaoCopa[] = ['CB', 'LIB', 'SUL', 'REC', 'MUN']

export const NOME_COMPETICAO: Readonly<Record<CompeticaoCopa, string>> = {
  CB: 'Copa do Brasil',
  LIB: 'Libertadores',
  SUL: 'Sul-Americana',
  REC: 'Recopa',
  MUN: 'Mundial de Clubes',
}

export const ehCompeticaoCopa = (d: DivisaoDoJogo | string | null | undefined): d is CompeticaoCopa => (COMPETICOES as readonly string[]).includes(d ?? '')
export const ehDivisao = (d: DivisaoDoJogo | string | null | undefined): d is Divisao => (DIVISOES as readonly string[]).includes(d ?? '')

/** Clube das Series A, B ou C (o estrangeiro das copas tem a divisao 'X'). */
export const ehClubeDaLiga = (c: Clube): c is ClubeDaLiga => c.divisao !== 'X'

/** Serie que vale no preco (vitrine) e na exigencia das estrelas: o estrangeiro das copas conta como Serie A. */
export const serieDoClube = (d: DivisaoDoClube): Divisao => (d === 'X' ? 'A' : d)
export const serieParaPreco = (d: DivisaoDoClube | null): Divisao | null => (d === null ? null : serieDoClube(d))

/** Nome do torneio do jogo: "Série A" ou o nome da copa. */
export const nomeDoTorneio = (d: DivisaoDoJogo): string => (ehCompeticaoCopa(d) ? NOME_COMPETICAO[d] : `Série ${d}`)

/** Divisao que vale para as contas do clube num jogo (custo de viagem, festa): a da Serie ou, na copa, a do proprio clube. */
export const divisaoDasContas = (d: DivisaoDoJogo, doClube: Divisao): Divisao => (ehDivisao(d) ? d : doClube)

/** Liga com as copas da Carreira ligadas (ligas.config.copas; as ligas antigas e a Copa Relampago nao tem). */
export function ligaTemCopas(config: unknown): boolean {
  const o = (config && typeof config === 'object' ? config : {}) as Record<string, unknown>
  return o.modo !== 'copa' && o.copas === true
}

// ------------------------------------------------------------------ calendario

/** Faixa do calendario: a Libertadores e a Sul-Americana jogam nas mesmas rodadas (clubes diferentes). */
export type FaixaDeCopa = 'CB' | 'CONT' | 'REC' | 'MUN'

/**
 * Ordem das rodadas de copa ao longo da 1a fase das Series A e B (o Mundial vem depois de tudo):
 * Recopa no comeco, 6 de grupos e 4 de mata-mata da Libertadores/Sul-Americana, 6 da Copa do Brasil.
 */
export const SEQUENCIA_DE_COPAS: ReadonlyArray<readonly [FaixaDeCopa, number]> = [
  ['REC', 1],
  ['CONT', 1],
  ['CB', 1],
  ['CONT', 2],
  ['CONT', 3],
  ['CB', 2],
  ['CONT', 4],
  ['CONT', 5],
  ['CB', 3],
  ['CONT', 6],
  ['CONT', 7],
  ['CB', 4],
  ['CONT', 8],
  ['CB', 5],
  ['CONT', 9],
  ['CB', 6],
  ['CONT', 10],
]
export const ETAPAS_DO_MUNDIAL = 3

/** Rodadas das Series no ano: a mais longa entre A/B (1a fase + semifinal e final) e C (1a fase + 2a fase + final). */
export function rodadasDasSeries(formato: FormatoLiga): number {
  return Math.max(rodadasPrimeiraFase('A', formato) + 4, rodadasPrimeiraFase('C', formato) + 8)
}

interface SlotDeCopa {
  faixa: FaixaDeCopa
  etapa: number
  /** Rodada das Series depois da qual a copa joga. */
  depois: number
}

/** As rodadas de copa em ordem: as 17 espalhadas pela 1a fase da Serie A e as 3 do Mundial no fim. */
export function slotsDeCopa(formato: FormatoLiga): SlotDeCopa[] {
  const p = rodadasPrimeiraFase('A', formato)
  const n = SEQUENCIA_DE_COPAS.length + 1
  const slots: SlotDeCopa[] = SEQUENCIA_DE_COPAS.map(([faixa, etapa], i) => ({ faixa, etapa, depois: Math.floor(((i + 1) * p) / n) }))
  const fim = rodadasDasSeries(formato)
  for (let e = 1; e <= ETAPAS_DO_MUNDIAL; e++) slots.push({ faixa: 'MUN', etapa: e, depois: fim })
  return slots
}

/** Rodada do calendario da k-esima rodada das Series (k = 1, 2, ...). Sem copas, a propria k. */
export function rodadaDaLiga(k: number, formato: FormatoLiga, comCopas: boolean): number {
  if (!comCopas) return k
  return k + slotsDeCopa(formato).filter((s) => s.depois < k).length
}

/** Rodada do calendario de uma etapa de copa. */
export function rodadaDaCopa(faixa: FaixaDeCopa, etapa: number, formato: FormatoLiga): number {
  const slots = slotsDeCopa(formato)
  const j = slots.findIndex((s) => s.faixa === faixa && s.etapa === etapa)
  if (j < 0) throw new Error(`Etapa de copa inexistente: ${faixa} ${etapa}`)
  return slots[j].depois + j + 1
}

/** Rodada de copa do calendario (null se a rodada e das Series). */
export function copaDaRodada(rodada: number, formato: FormatoLiga, comCopas: boolean): { faixa: FaixaDeCopa; etapa: number } | null {
  if (!comCopas) return null
  const slots = slotsDeCopa(formato)
  const j = slots.findIndex((s, i) => s.depois + i + 1 === rodada)
  return j < 0 ? null : { faixa: slots[j].faixa, etapa: slots[j].etapa }
}

/** Quantas rodadas das Series vem ate esta rodada do calendario (inclusive). */
export function rodadasDaLigaAte(rodada: number, formato: FormatoLiga, comCopas: boolean): number {
  if (!comCopas) return rodada
  const slots = slotsDeCopa(formato)
  return rodada - slots.filter((s, i) => s.depois + i + 1 <= rodada).length
}

/** Primeira rodada das Series depois desta rodada do calendario (a fase seguinte de uma Serie nasce nela). */
export function proximaRodadaDaLiga(rodada: number, formato: FormatoLiga, comCopas: boolean): number {
  return rodadaDaLiga(rodadasDaLigaAte(rodada, formato, comCopas) + 1, formato, comCopas)
}

/** Total de rodadas do calendario no ano. */
export function rodadasDoAno(formato: FormatoLiga, comCopas: boolean): number {
  return rodadasDasSeries(formato) + (comCopas ? slotsDeCopa(formato).length : 0)
}

/** Faixa do calendario de cada copa. */
export const FAIXA_DA_COPA: Readonly<Record<CompeticaoCopa, FaixaDeCopa>> = { CB: 'CB', LIB: 'CONT', SUL: 'CONT', REC: 'REC', MUN: 'MUN' }

/** Fase de cada etapa da copa. */
export const FASES_DA_COPA: Readonly<Record<CompeticaoCopa, readonly FasePartida[]>> = {
  CB: ['trinta_e_dois_avos', 'dezesseis_avos', 'oitavas', 'quartas', 'semifinal_unica', 'final_unica'],
  LIB: ['grupos', 'grupos', 'grupos', 'grupos', 'grupos', 'grupos', 'oitavas', 'quartas', 'semifinal_unica', 'final_unica'],
  SUL: ['grupos', 'grupos', 'grupos', 'grupos', 'grupos', 'grupos', 'oitavas', 'quartas', 'semifinal_unica', 'final_unica'],
  REC: ['final_unica'],
  MUN: ['quartas', 'semifinal_unica', 'final_unica'],
}

export const NOME_FASE_DE_COPA: Readonly<Partial<Record<FasePartida, string>>> = {
  grupos: 'Fase de grupos',
  trinta_e_dois_avos: '1ª fase',
  dezesseis_avos: '2ª fase',
  oitavas: 'Oitavas de final',
  quartas: 'Quartas de final',
  semifinal_unica: 'Semifinal',
  final_unica: 'Final',
}

/** Jogo em campo neutro (sem bonus do mandante, ninguem viaja como visitante): finais e o Mundial. */
export const campoNeutro = (p: Partial<Pick<Partida, 'divisao' | 'fase'>>): boolean => p.fase === 'final_unica' || p.divisao === 'MUN'

/** Estadio das finais e do Mundial nas copas da Carreira (proposta de Claude para o dono conferir). */
export const ESTADIO_DA_FINAL: Readonly<Record<CompeticaoCopa, EstadioEspecial>> = {
  CB: 'maracana',
  LIB: 'maracana',
  SUL: 'mineirao',
  REC: 'neoQuimica',
  MUN: 'morumbis',
}

/**
 * Estadio neutro do jogo (para mandanteNaFinal em lib/copa): nas copas da Carreira, as finais e o
 * Mundial; na Copa Relampago, a final no estadio escolhido pelo criador. Null = joga na casa do mandante.
 */
export function sedeNeutraDoJogo(p: Pick<Partida, 'divisao' | 'fase'>, copaRelampago: ConfigCopa | null): Pick<ConfigCopa, 'estadioFinal'> | null {
  if (ehCompeticaoCopa(p.divisao)) return campoNeutro(p) ? { estadioFinal: ESTADIO_DA_FINAL[p.divisao] } : null
  return copaRelampago && p.fase === 'final_unica' ? copaRelampago : null
}

// ------------------------------------------------------------------ Copa do Brasil

export interface ClubeDaCopaDoBrasil {
  id: string
  divisao: Divisao
  vaga: number
}

/** Numero do clube no sorteio (unico na liga): a divisao e a vaga. */
export const ordemNoSorteio = (c: Pick<ClubeDaCopaDoBrasil, 'divisao' | 'vaga'>): number => DIVISOES.indexOf(c.divisao) * 100 + c.vaga

/** Seed do sorteio de uma copa na temporada (igual no banco: copas_seed). */
export const seedDaCopa = (seedLiga: number, temporada: number, copa: CompeticaoCopa): number =>
  Math.abs(Math.trunc(seedLiga)) + temporada * 7919 + (COMPETICOES.indexOf(copa) + 1) * 104729

/** Quem joga em casa: o da divisao de baixo; na mesma divisao, o de vaga maior. */
function mandoCopaDoBrasil(a: ClubeDaCopaDoBrasil, b: ClubeDaCopaDoBrasil): [string, string] {
  const da = DIVISOES.indexOf(a.divisao)
  const db = DIVISOES.indexOf(b.divisao)
  if (da !== db) return da > db ? [a.id, b.id] : [b.id, a.id]
  return a.vaga > b.vaga ? [a.id, b.id] : [b.id, a.id]
}

/**
 * 1a fase da Copa do Brasil: os 32 primeiros (Serie A, depois a B pela vaga) num pote e os outros 32
 * no outro, cada pote embaralhado pelo sorteio; o i-esimo de um pega o i-esimo do outro. Sem 64
 * clubes (liga de teste), nao tem Copa do Brasil.
 */
export function jogosDaPrimeiraFaseCB(clubes: readonly ClubeDaCopaDoBrasil[], seedLiga: number, temporada: number, rodada: number): JogoDeFase[] {
  if (clubes.length !== 64) return []
  const ordenados = [...clubes].sort((a, b) => ordemNoSorteio(a) - ordemNoSorteio(b))
  const seed = seedDaCopa(seedLiga, temporada, 'CB')
  const embaralhar = (pote: ClubeDaCopaDoBrasil[]) =>
    [...pote].sort((a, b) => chaveDoSorteio(ordemNoSorteio(a), seed) - chaveDoSorteio(ordemNoSorteio(b), seed) || ordemNoSorteio(a) - ordemNoSorteio(b))
  const pote1 = embaralhar(ordenados.slice(0, 32))
  const pote2 = embaralhar(ordenados.slice(32))
  return pote1.map((a, i) => {
    const [m, v] = mandoCopaDoBrasil(a, pote2[i])
    return { rodada, divisao: 'CB', fase: 'trinta_e_dois_avos', grupo: i + 1, mandanteId: m, visitanteId: v }
  })
}

// ------------------------------------------------------------------ Libertadores e Sul-Americana

export interface ClubeContinental {
  id: string
  /** Pais pela FIFA (BRA, ARG, ...). */
  pais: string
  /** Forca do clube em decimos (a media dos 11 melhores OVR x 10). */
  forca: number
}

/** Ordem pela forca (a maior primeiro; empate pelo id, comparacao simples de texto). */
const pelaForca = <C extends { id: string; forca: number }>(a: C, b: C): number => b.forca - a.forca || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

/**
 * Grupos de 4 da Libertadores ou da Sul-Americana: 4 potes de 8 pela forca, cada pote embaralhado pelo
 * sorteio; o pote 1 abre os grupos e cada clube dos outros vai para o primeiro grupo livre sem clube
 * do mesmo pais (se nao der, o primeiro livre).
 */
export function sortearGruposContinentais(clubes: readonly ClubeContinental[], seedLiga: number, temporada: number, copa: 'LIB' | 'SUL'): string[][] {
  if (clubes.length !== 32) return []
  const ordem = [...clubes].sort(pelaForca)
  const seed = seedDaCopa(seedLiga, temporada, copa)
  const grupos: ClubeContinental[][] = Array.from({ length: 8 }, () => [])
  for (let pote = 0; pote < 4; pote++) {
    const doPote = ordem
      .map((c, i) => ({ c, n: i + 1 }))
      .slice(pote * 8, pote * 8 + 8)
      .sort((a, b) => chaveDoSorteio(a.n, seed) - chaveDoSorteio(b.n, seed) || a.n - b.n)
    for (const { c } of doPote) {
      const livres = grupos.filter((g) => g.length === pote)
      const g = livres.find((x) => !x.some((o) => o.pais === c.pais)) ?? livres[0]
      g.push(c)
    }
  }
  return grupos.map((g) => g.map((c) => c.id))
}

/** Fase de grupos em ida e volta (6 rodadas): o turno pelo metodo do circulo e o returno com o mando trocado. */
export function jogosDosGruposContinentais(grupos: readonly (readonly string[])[], copa: 'LIB' | 'SUL', rodadaDaEtapa: (etapa: number) => number): JogoDeFase[] {
  const jogos: JogoDeFase[] = []
  grupos.forEach((g, gi) => {
    turnoDeIda(g).forEach((rodada, r) => {
      for (const [m, v] of rodada) {
        jogos.push({ rodada: rodadaDaEtapa(r + 1), divisao: copa, fase: 'grupos', grupo: gi + 1, mandanteId: m, visitanteId: v })
        jogos.push({ rodada: rodadaDaEtapa(r + 4), divisao: copa, fase: 'grupos', grupo: gi + 1, mandanteId: v, visitanteId: m })
      }
    })
  })
  return jogos
}

// ------------------------------------------------------------------ mata-mata das copas

type JogoDeCopa = Pick<Partida, 'rodada' | 'divisao' | 'fase' | 'grupo' | 'mandanteId' | 'visitanteId' | 'status' | 'golsMandante' | 'golsVisitante' | 'penaltis'>

/** Etapa da copa em que o jogo esta (1 = primeira), pela fase e pela rodada. */
function etapaAtual(copa: CompeticaoCopa, jogos: readonly JogoDeCopa[]): number {
  const fases = FASES_DA_COPA[copa]
  if (jogos.length === 0) return 0
  const ultimaFase = [...fases].reverse().find((f) => jogos.some((p) => p.fase === f))
  if (!ultimaFase) return 0
  if (ultimaFase === 'grupos') return 6
  return fases.lastIndexOf(ultimaFase) + 1
}

/** Jogos de uma fase do mata-mata na ordem da chave. */
const daChave = <P extends JogoDeCopa>(jogos: readonly P[], fase: FasePartida): P[] => jogos.filter((p) => p.fase === fase).sort((a, b) => (a.grupo ?? 0) - (b.grupo ?? 0))

/**
 * Jogos da etapa seguinte de uma copa quando a etapa atual acabou (vazio se falta jogo, se a final ja
 * existe ou se a copa nao comecou). `divisaoEVaga` serve so a Copa do Brasil (mando pela divisao).
 */
export function jogosDaProximaEtapa(
  copa: CompeticaoCopa,
  todas: readonly JogoDeCopa[],
  rodadaDaEtapa: (etapa: number) => number,
  nome: (id: string) => string,
  divisaoEVaga: (id: string) => ClubeDaCopaDoBrasil | undefined,
): JogoDeFase[] {
  const jogos = todas.filter((p) => p.divisao === copa)
  if (jogos.length === 0 || jogos.some((p) => p.status !== 'encerrada')) return []
  const fases = FASES_DA_COPA[copa]
  const etapa = etapaAtual(copa, jogos)
  if (etapa === 0 || etapa >= fases.length) return []
  const seguinte = fases[etapa]
  const rodada = rodadaDaEtapa(etapa + 1)
  const novo = (grupo: number, m: string, v: string): JogoDeFase => ({ rodada, divisao: copa, fase: seguinte, grupo, mandanteId: m, visitanteId: v })
  if (fases[etapa - 1] === 'grupos') {
    const tabelas = Array.from({ length: 8 }, (_, i) => tabelaDoGrupoCopa(i + 1, jogos, nome).map((l) => l.clubeId))
    if (tabelas.some((t) => t.length < 2)) return []
    return cruzamentosDosGrupos(tabelas).map(([m, v], i) => novo(i + 1, m, v))
  }
  const vencedores = daChave(jogos, fases[etapa - 1]).map(vencedorJogoUnico)
  const campanha = copa === 'LIB' || copa === 'SUL' ? ordemDeCampanha(jogos, nome) : []
  const posicao = new Map(campanha.map((id, i) => [id, i]))
  const proximos: JogoDeFase[] = []
  for (let i = 0; i + 1 < vencedores.length; i += 2) {
    const [a, b] = [vencedores[i], vencedores[i + 1]]
    let par: [string, string]
    if (copa === 'CB') {
      const ca = divisaoEVaga(a)
      const cb = divisaoEVaga(b)
      par = ca && cb ? mandoCopaDoBrasil(ca, cb) : [a, b]
    } else if (copa === 'MUN') par = [a, b]
    else par = (posicao.get(a) ?? 99) <= (posicao.get(b) ?? 99) ? [a, b] : [b, a]
    proximos.push(novo(i / 2 + 1, par[0], par[1]))
  }
  return proximos
}

/** Campeao e vice de uma copa (null enquanto a final nao terminou). */
export function podioDaCompeticao(copa: CompeticaoCopa, partidas: readonly JogoDeCopa[]): { campeao: string; vice: string; semifinalistas: string[] } | null {
  const jogos = partidas.filter((p) => p.divisao === copa)
  const final = jogos.find((p) => p.fase === 'final_unica')
  if (!final || final.status !== 'encerrada') return null
  const semifinalistas = daChave(jogos, 'semifinal_unica')
    .filter((p) => p.status === 'encerrada')
    .map(perdedorJogoUnico)
  return { campeao: vencedorJogoUnico(final), vice: perdedorJogoUnico(final), semifinalistas }
}

// ------------------------------------------------------------------ Recopa e Mundial

/** Recopa: o campeao da Libertadores em casa (campo neutro) contra o da Sul-Americana. */
export function jogoDaRecopa(campeaoLib: string | null, campeaoSul: string | null, rodada: number): JogoDeFase[] {
  if (!campeaoLib || !campeaoSul || campeaoLib === campeaoSul) return []
  return [{ rodada, divisao: 'REC', fase: 'final_unica', grupo: 1, mandanteId: campeaoLib, visitanteId: campeaoSul }]
}

export interface ConvidadosDoMundial {
  europa: readonly string[]
  mexico: string
  asia: string
  africa: string
}

/**
 * Quartas do Mundial (chave fixa): campeao da Libertadores x Africa, 3o europeu x vice da Libertadores,
 * campeao europeu x Asia e 2o europeu x Mexico; o campeao da Libertadores e o europeu so se cruzam na final.
 */
export function jogosDasQuartasDoMundial(campeaoLib: string, viceLib: string, c: ConvidadosDoMundial, rodada: number): JogoDeFase[] {
  if (c.europa.length < 3) return []
  const pares: Array<[string, string]> = [
    [campeaoLib, c.africa],
    [c.europa[2], viceLib],
    [c.europa[0], c.asia],
    [c.europa[1], c.mexico],
  ]
  return pares.map(([m, v], i) => ({ rodada, divisao: 'MUN', fase: 'quartas', grupo: i + 1, mandanteId: m, visitanteId: v }))
}

// ------------------------------------------------------------------ vagas

/**
 * Brasileiros nas copas continentais do ano seguinte: 1o a 6o da Serie A e o campeao da Copa do Brasil
 * na Libertadores (se ele ja estiver no G6, entra o 7o); os 6 seguintes da Serie A na Sul-Americana.
 */
export function brasileirosNasCopas(tabelaA: readonly string[], campeaoCB: string | null): { LIB: string[]; SUL: string[] } {
  const lib = tabelaA.slice(0, 6)
  if (campeaoCB && !lib.includes(campeaoCB)) lib.push(campeaoCB)
  for (const id of tabelaA) {
    if (lib.length >= 7) break
    if (!lib.includes(id)) lib.push(id)
  }
  const sul = tabelaA.filter((id) => !lib.includes(id)).slice(0, 6)
  return { LIB: lib, SUL: sul }
}

/** Paises sul-americanos na ordem das vagas (ganha a vaga a mais quem vem antes, perde quem vem depois). */
export const PAISES_CONMEBOL = ['ARG', 'URU', 'PAR', 'ECU', 'COL', 'CHI', 'PER', 'BOL', 'VEN'] as const
/** Estrangeiros por pais na Libertadores (25) e na Sul-Americana (26), proposta de Claude para o dono conferir. */
export const COTAS_LIB: Readonly<Record<string, number>> = { ARG: 5, URU: 3, PAR: 3, ECU: 3, COL: 3, CHI: 2, PER: 2, BOL: 2, VEN: 2 }
export const COTAS_SUL: Readonly<Record<string, number>> = { ARG: 5, URU: 3, PAR: 3, ECU: 3, COL: 2, CHI: 2, PER: 3, BOL: 3, VEN: 2 }

/** Cotas ajustadas para fechar o total: tira de tras para a frente, poe da frente para tras. */
export function cotasAjustadas(cotas: Readonly<Record<string, number>>, total: number): Record<string, number> {
  const r: Record<string, number> = Object.fromEntries(PAISES_CONMEBOL.map((p) => [p, cotas[p] ?? 0]))
  let soma = Object.values(r).reduce((a, b) => a + b, 0)
  for (let i = 0; soma > total && i < 1000; i++) {
    const p = PAISES_CONMEBOL[PAISES_CONMEBOL.length - 1 - (i % PAISES_CONMEBOL.length)]
    if (r[p] > 0) {
      r[p]--
      soma--
    }
  }
  for (let i = 0; soma < total && i < 1000; i++) {
    r[PAISES_CONMEBOL[i % PAISES_CONMEBOL.length]]++
    soma++
  }
  return r
}

export interface ClubeDeFora {
  /** Id real (o mesmo da base e da tabela mundial). */
  id: string
  pais: string
  /** Forca em decimos (media dos 11 melhores OVR x 10). */
  forca: number
  /** Numero fixo do clube na tabela mundial (para o sorteio). */
  ordem: number
  /** Copas da temporada real (so valem na 1a temporada da liga). */
  copas: readonly string[]
}

/** Ranking da liga de fora "por tras": a forca e um sorteio de -3,0 a +3,0 por temporada (igual no banco). */
export const rankingPorTras = (c: Pick<ClubeDeFora, 'forca' | 'ordem'>, seedLiga: number, temporada: number): number =>
  c.forca + (chaveDoSorteio(c.ordem, Math.abs(Math.trunc(seedLiga)) + temporada * 7919) % 61) - 30

/** Ordem dos clubes de um pais para as vagas: na 1a temporada os da copa real vem antes. */
function ordemDasVagas(clubes: readonly ClubeDeFora[], etiqueta: string, seedLiga: number, temporada: number): ClubeDeFora[] {
  const rank = new Map(clubes.map((c) => [c.id, rankingPorTras(c, seedLiga, temporada)]))
  const marcado = (c: ClubeDeFora) => (temporada === 1 && c.copas.includes(etiqueta) ? 0 : 1)
  return [...clubes].sort((a, b) => marcado(a) - marcado(b) || rank.get(b.id)! - rank.get(a.id)! || a.ordem - b.ordem)
}

/** Estrangeiros da Libertadores e da Sul-Americana (completa 32 em cada com os brasileiros). */
export function estrangeirosDasCopas(
  candidatos: readonly ClubeDeFora[],
  brasileirosLib: number,
  brasileirosSul: number,
  seedLiga: number,
  temporada: number,
): { LIB: string[]; SUL: string[] } {
  const usados = new Set<string>()
  const escolher = (cotas: Readonly<Record<string, number>>, total: number, etiqueta: string): string[] => {
    const ajustadas = cotasAjustadas(cotas, total)
    const ids: string[] = []
    for (const pais of PAISES_CONMEBOL) {
      const doPais = ordemDasVagas(
        candidatos.filter((c) => c.pais === pais && !usados.has(c.id)),
        etiqueta,
        seedLiga,
        temporada,
      ).slice(0, ajustadas[pais])
      for (const c of doPais) {
        usados.add(c.id)
        ids.push(c.id)
      }
    }
    return ids
  }
  const lib = escolher(COTAS_LIB, 32 - brasileirosLib, 'libertadores')
  const sul = escolher(COTAS_SUL, 32 - brasileirosSul, 'sul-americana')
  return { LIB: lib, SUL: sul }
}

export const PAISES_EUROPA_MUNDIAL = ['ENG', 'ESP', 'ITA', 'GER', 'POR'] as const
export const PAISES_ASIA_MUNDIAL = ['KSA', 'JPN', 'KOR', 'QAT'] as const
export const PAISES_AFRICA_MUNDIAL = ['EGY', 'MAR', 'TUN', 'RSA'] as const

/** Os 6 convidados do Mundial pelo ranking por tras (o 1o europeu e o campeao europeu). */
export function convidadosDoMundial(candidatos: readonly ClubeDeFora[], seedLiga: number, temporada: number): ConvidadosDoMundial | null {
  const melhores = (paises: readonly string[], n: number) =>
    candidatos
      .filter((c) => paises.includes(c.pais))
      .map((c) => ({ c, r: rankingPorTras(c, seedLiga, temporada) }))
      .sort((a, b) => b.r - a.r || a.c.ordem - b.c.ordem)
      .slice(0, n)
      .map((x) => x.c.id)
  const europa = melhores(PAISES_EUROPA_MUNDIAL, 3)
  const [mexico] = melhores(['MEX'], 1)
  const [asia] = melhores(PAISES_ASIA_MUNDIAL, 1)
  const [africa] = melhores(PAISES_AFRICA_MUNDIAL, 1)
  if (europa.length < 3 || !mexico || !asia || !africa) return null
  return { europa, mexico, asia, africa }
}

// ------------------------------------------------------------------ dinheiro

/**
 * Dinheiro das copas (proposta de Claude para o dono conferir; so o clube de tecnico recebe, a IA fica
 * com metade da cota): na rodada de copa quem joga recebe a cota da copa no lugar da cota da Serie,
 * paga os salarios e, em casa, fica com a bilheteria da sua divisao; quem nao joga nao recebe nem paga.
 * Premio no fim: campeao, vice e os 2 que cairam na semifinal.
 */
export const DINHEIRO_DAS_COPAS: Readonly<Record<CompeticaoCopa, { cota: number; campeao: number; vice: number; semifinal: number }>> = {
  CB: { cota: 1_500_000, campeao: 20_000_000, vice: 8_000_000, semifinal: 4_000_000 },
  LIB: { cota: 3_000_000, campeao: 50_000_000, vice: 20_000_000, semifinal: 8_000_000 },
  SUL: { cota: 1_500_000, campeao: 20_000_000, vice: 8_000_000, semifinal: 4_000_000 },
  REC: { cota: 2_000_000, campeao: 6_000_000, vice: 2_000_000, semifinal: 0 },
  MUN: { cota: 4_000_000, campeao: 40_000_000, vice: 15_000_000, semifinal: 6_000_000 },
}

/**
 * Premio por chegar a fase (item 25 do teste dos amigos, economia 2: so nas ligas novas; como a CBF faz): pago
 * ao clube de tecnico na rodada em que ele joga a fase. Copa do Brasil: 2a fase $ 0,5M, oitavas 1M, quartas 2M
 * (a semifinal 4M, o vice 8M e o campeao 20M ja eram pagos no fim); Libertadores o dobro; Sul-Americana igual a
 * Copa do Brasil. Recopa e Mundial nao tem fases para premiar.
 */
export const PREMIO_DE_FASE_V2: Readonly<Partial<Record<CompeticaoCopa, Readonly<Partial<Record<FasePartida, number>>>>>> = {
  CB: { dezesseis_avos: 500_000, oitavas: 1_000_000, quartas: 2_000_000 },
  LIB: { oitavas: 2_000_000, quartas: 4_000_000 },
  SUL: { oitavas: 1_000_000, quartas: 2_000_000 },
}

/** "a 2ª fase", "as oitavas", "as quartas" (texto do extrato: "Premiação: chegou às oitavas da Copa do Brasil"). */
export const NOME_DA_FASE_PREMIADA: Readonly<Partial<Record<FasePartida, string>>> = {
  dezesseis_avos: 'à 2ª fase',
  oitavas: 'às oitavas',
  quartas: 'às quartas',
}
