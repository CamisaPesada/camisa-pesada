// Fases finais da temporada (Secao 2 do CLAUDE.md, decisoes do dono em 2026-12-19):
//  * Serie C: os 8 melhores da 1a fase em 2 grupos de 4 (1o, 4o, 5o e 8o x 2o, 3o, 6o e 7o), ida e
//    volta dentro do grupo; os 2 primeiros de cada grupo sobem e os lideres fazem a final.
//  * Series A e B: Mata-Mata do G4 (1o x 4o e 2o x 3o, depois a final), em ida e volta.
//  * Ida e volta: quem fez a melhor campanha decide em casa (jogo de volta). Empate no placar somado
//    vai para os penaltis no jogo de volta.
// Regras puras: o banco faz a MESMA conta em `temporada_proxima_fase` (supabase_schema.sql). Cada
// divisao segue no seu ritmo: a fase seguinte comeca na rodada logo depois do ultimo jogo da anterior.
import { SERIE_C, divisaoAcima, divisaoAbaixo, formatoDivisao } from '../divisoes'
import type { ContextoPartida, Importancia } from '../motor/tipos'
import type { Divisao, DivisaoDoJogo, FasePartida, Partida } from '../../tipos/dominio'
import { turnoDeIda } from './calendario'
import { classificar, type LinhaClassificacao } from './classificacao'
import { ehFaseDaCopa, ehMataMataCopa, letraDoGrupo } from '../copa'
import { NOME_COMPETICAO, ehCompeticaoCopa, ehDivisao } from '../competicoes'

/** Jogo novo de uma fase final (o banco sorteia a seed). */
export interface JogoDeFase {
  rodada: number
  divisao: DivisaoDoJogo
  fase: FasePartida
  grupo: number | null
  mandanteId: string
  visitanteId: string
}

/** Quantos clubes vao para o Mata-Mata das Series A e B. */
export const CLASSIFICADOS_G4 = 4
/** Quantos caem nas Series A e B (e sobem da B para a A). */
export const SOBEM_E_CAEM_AB = 4

type JogoDaFase = Pick<Partida, 'rodada' | 'divisao' | 'fase' | 'grupo' | 'mandanteId' | 'visitanteId' | 'status' | 'golsMandante' | 'golsVisitante' | 'penaltis'>

const daFase = (partidas: readonly JogoDaFase[], fase: FasePartida) => partidas.filter((p) => p.fase === fase)

/**
 * Tabela com desempate final pela posicao na 1a fase (no lugar da ordem alfabetica): na 2a fase e
 * nos cruzamentos, quem fez a melhor campanha leva vantagem.
 */
function tabelaComCampanha(ids: readonly string[], jogos: readonly JogoDaFase[], posicao: ReadonlyMap<string, number>): LinhaClassificacao[] {
  const chave = (id: string) => String(posicao.get(id) ?? 99).padStart(3, '0')
  return classificar(ids, jogos, chave)
}

/** Classificacao dos pontos corridos (1a fase na Serie C). */
export function tabelaPontosCorridos(ids: readonly string[], partidas: readonly JogoDaFase[], nome: (id: string) => string): LinhaClassificacao[] {
  return classificar(
    ids,
    daFase(partidas, 'pontos_corridos').filter((p) => p.status === 'encerrada'),
    nome,
  )
}

/** Quantos clubes formam a zona de rebaixamento na tabela de pontos corridos (Z4; Serie C: 2 ultimos). */
export const TAMANHO_ZONA: Readonly<Record<Divisao, number>> = { A: 4, B: 4, C: 2 }

/**
 * Quem de cada lado esta na zona de rebaixamento ANTES deste jogo (para o -2 do Copeiro), pela tabela
 * de pontos corridos com as rodadas anteriores: igual nos dois navegadores (os jogos desta rodada nao
 * entram). Fora dos pontos corridos (mata-mata, 2a fase, Copa) e na 1a rodada, ninguem.
 */
export function zonaDeRebaixamento(
  p: Pick<Partida, 'rodada' | 'divisao' | 'fase' | 'mandanteId' | 'visitanteId'> & Partial<Pick<Partida, 'temporada'>>,
  partidas: ReadonlyArray<JogoDaFase & Partial<Pick<Partida, 'temporada'>>>,
): [boolean, boolean] {
  if ((p.fase ?? 'pontos_corridos') !== 'pontos_corridos' || !ehDivisao(p.divisao)) return [false, false]
  const daDivisao = partidas.filter((x) => x.divisao === p.divisao && x.fase === 'pontos_corridos' && (p.temporada === undefined || x.temporada === undefined || x.temporada === p.temporada))
  const anteriores = daDivisao.filter((x) => x.rodada < p.rodada && x.status === 'encerrada')
  if (anteriores.length === 0) return [false, false]
  const ids = [...new Set(daDivisao.flatMap((x) => [x.mandanteId, x.visitanteId]))].sort()
  const tabela = classificar(ids, anteriores, (id) => id)
  const zona = new Set(tabela.slice(-TAMANHO_ZONA[p.divisao as Divisao]).map((l) => l.clubeId))
  return [zona.has(p.mandanteId), zona.has(p.visitanteId)]
}

/** Manto Sagrado: vitorias seguidas fora de casa (com a camisa de viagem) para ganhar o status. */
export const JOGOS_MANTO_SAGRADO = 4
/** Pressao da Arquibancada: derrotas seguidas em casa para a torcida virar as costas. */
export const JOGOS_PRESSAO_ARQUIBANCADA = 3
/** Moral do Manto Sagrado nos jogos fora de casa (ate perder fora). */
export const MORAL_MANTO_SAGRADO = 2
/** Moral perdida em casa sob Pressao da Arquibancada (ate vencer em casa). */
export const MORAL_PRESSAO_ARQUIBANCADA = -3

type JogoComTemporada = JogoDaFase & Partial<Pick<Partida, 'temporada'>>

/** Sequencias do clube na temporada, jogo a jogo em ordem de rodada (so jogos ja encerrados antes desta rodada). */
export function misticaDoClube(clubeId: string, antesDaRodada: number, partidas: readonly JogoComTemporada[], temporada?: number): { manto: boolean; pressao: boolean } {
  const jogos = partidas
    .filter((x) => x.status === 'encerrada' && x.rodada < antesDaRodada && (x.mandanteId === clubeId || x.visitanteId === clubeId))
    .filter((x) => temporada === undefined || x.temporada === undefined || x.temporada === temporada)
    .sort((a, b) => a.rodada - b.rodada)
  let vitoriasFora = 0
  let manto = false
  let derrotasCasa = 0
  let pressao = false
  for (const j of jogos) {
    const emCasa = j.mandanteId === clubeId
    const pro = emCasa ? j.golsMandante : j.golsVisitante
    const contra = emCasa ? j.golsVisitante : j.golsMandante
    if (pro === null || contra === null) continue
    if (emCasa) {
      // So a vitoria em casa acalma a torcida; o empate nao zera a sequencia de derrotas, mas tambem nao soma
      if (pro > contra) {
        derrotasCasa = 0
        pressao = false
      } else if (pro < contra) {
        derrotasCasa += 1
        if (derrotasCasa >= JOGOS_PRESSAO_ARQUIBANCADA) pressao = true
      }
    } else if (pro > contra) {
      vitoriasFora += 1
      if (vitoriasFora >= JOGOS_MANTO_SAGRADO) manto = true
    } else {
      // Empate ou derrota fora: a sequencia recomeca; o Manto so cai com derrota
      vitoriasFora = 0
      if (pro < contra) manto = false
    }
  }
  return { manto, pressao }
}

/** O que a campanha da temporada leva para dentro de campo neste jogo (igual nos dois navegadores). */
export interface SituacaoAntesDoJogo {
  zona: [boolean, boolean]
  /** Manto Sagrado do visitante (so vale fora de casa). */
  manto: [boolean, boolean]
  /** Pressao da Arquibancada do mandante (so vale em casa). */
  pressao: [boolean, boolean]
}

export const SEM_SITUACAO: SituacaoAntesDoJogo = { zona: [false, false], manto: [false, false], pressao: [false, false] }

export function situacaoAntesDoJogo(
  p: Pick<Partida, 'rodada' | 'divisao' | 'fase' | 'mandanteId' | 'visitanteId'> & Partial<Pick<Partida, 'temporada'>>,
  partidas: readonly JogoComTemporada[],
): SituacaoAntesDoJogo {
  // Copa Relampago: torneio curto (5 a 7 jogos), sem mistica de sequencia
  if (ehFaseDaCopa(p.fase)) return SEM_SITUACAO
  const m = misticaDoClube(p.mandanteId, p.rodada, partidas, p.temporada)
  const v = misticaDoClube(p.visitanteId, p.rodada, partidas, p.temporada)
  return {
    zona: zonaDeRebaixamento(p, partidas),
    manto: [false, v.manto],
    pressao: [m.pressao, false],
  }
}

/** Rodada seguinte das Series (sem copas, r + 1; com as copas, pula as rodadas de copa). */
export type ProximaRodada = (rodada: number) => number
const rodadaSeguinte: ProximaRodada = (r) => r + 1

/** Ida e volta: a ida na casa da pior campanha, a volta na casa da melhor (na rodada seguinte das Series). */
function idaEVolta(melhor: string, pior: string, rodada: number, divisao: Divisao, fase: FasePartida, proxima: ProximaRodada): JogoDeFase[] {
  return [
    { rodada, divisao, fase, grupo: null, mandanteId: pior, visitanteId: melhor },
    { rodada: proxima(rodada), divisao, fase, grupo: null, mandanteId: melhor, visitanteId: pior },
  ]
}

/** Jogo de ida do confronto (uma rodada antes, com o mando trocado; com as copas pode haver rodada de copa no meio). */
export function jogoDeIda<P extends JogoDaFase>(volta: JogoDaFase, partidas: readonly P[]): P | null {
  if (volta.fase !== 'semifinal' && volta.fase !== 'final') return null
  return (
    partidas.find(
      (p) => p.divisao === volta.divisao && p.fase === volta.fase && p.rodada < volta.rodada && p.mandanteId === volta.visitanteId && p.visitanteId === volta.mandanteId,
    ) ?? null
  )
}

/** Placar somado do confronto, do ponto de vista do mandante da volta. */
export function placarSomado(ida: JogoDaFase, volta: JogoDaFase): [number, number] {
  return [volta.golsMandante + ida.golsVisitante, volta.golsVisitante + ida.golsMandante]
}

/**
 * Quem passa no confronto de ida e volta: placar somado; empatado, os penaltis da volta. Sem penaltis
 * gravados num empate (dado incompleto), passa a melhor campanha (o mandante da volta).
 */
export function vencedorDoConfronto(ida: JogoDaFase, volta: JogoDaFase): string {
  const [a, b] = placarSomado(ida, volta)
  if (a !== b) return a > b ? volta.mandanteId : volta.visitanteId
  if (volta.penaltis && volta.penaltis[0] !== volta.penaltis[1]) return volta.penaltis[0] > volta.penaltis[1] ? volta.mandanteId : volta.visitanteId
  return volta.mandanteId
}

/** O jogo precisa de vencedor? (volta do mata-mata: penaltis se o placar somado empatar) */
export function decisaoDoJogo(p: JogoDaFase, partidas: readonly JogoDaFase[]): ContextoPartida['decisao'] {
  // Mata-mata em jogo unico (Copa Relampago e copas da Carreira): empate tem prorrogacao de 2 x 15' e depois
  // penaltis (decisao do dono em 2026-12-28, "em todo jogo unico"); ida e volta continua direto nos penaltis
  if (ehMataMataCopa(p.fase)) return { prorrogacao: true, penaltis: true, agregado: [0, 0] }
  const ida = jogoDeIda(p, partidas)
  if (!ida || ida.status !== 'encerrada') return null
  return { prorrogacao: false, penaltis: true, agregado: [ida.golsVisitante, ida.golsMandante] }
}

/** Peso do jogo para o motor: semifinal e final sao mata-mata (o Copeiro cresce). */
export function importanciaDoJogo(p: Pick<Partida, 'fase'>): Importancia {
  return p.fase === 'semifinal' || p.fase === 'final' || ehMataMataCopa(p.fase) ? 'mata_mata' : 'normal'
}

export const NOME_FASE: Readonly<Record<FasePartida, string>> = {
  pontos_corridos: 'Pontos corridos',
  segunda_fase: '2ª fase',
  semifinal: 'Semifinal',
  final: 'Final',
  grupos: 'Fase de grupos',
  trinta_e_dois_avos: '1ª fase',
  dezesseis_avos: '2ª fase',
  oitavas: 'Oitavas de final',
  quartas: 'Quartas de final',
  semifinal_unica: 'Semifinal',
  final_unica: 'Final',
}

/** Rotulo do jogo no placar de TV: "Série C • Rodada 3", "Série A • Semifinal (volta)". */
export function rotuloDoJogo(p: Pick<Partida, 'divisao' | 'fase' | 'rodada' | 'grupo' | 'mandanteId' | 'visitanteId'>, partidas: readonly JogoDaFase[]): string {
  // Numero da rodada na fase (com as copas no calendario, a rodada 9 do ano pode ser a 7a da Serie)
  const naFase = (fase: FasePartida, grupo: number | null) =>
    new Set(partidas.filter((x) => x.divisao === p.divisao && x.fase === fase && (grupo === null || x.grupo === grupo) && x.rodada <= p.rodada).map((x) => x.rodada)).size || p.rodada
  if (ehCompeticaoCopa(p.divisao)) {
    const copa = NOME_COMPETICAO[p.divisao]
    return p.fase === 'grupos' ? `${copa} • Grupo ${letraDoGrupo(p.grupo ?? 1)}, rodada ${naFase('grupos', p.grupo)}` : `${copa} • ${NOME_FASE[p.fase]}`
  }
  if (p.fase === 'pontos_corridos') return `Série ${p.divisao} • Rodada ${naFase('pontos_corridos', null)}`
  if (p.fase === 'segunda_fase') return `Série ${p.divisao} • 2ª fase, Grupo ${p.grupo ?? '?'}`
  if (p.fase === 'grupos') return `Copa • Grupo ${letraDoGrupo(p.grupo ?? 1)}, rodada ${p.rodada}`
  if (ehMataMataCopa(p.fase)) return `Copa • ${NOME_FASE[p.fase]}`
  const volta = partidas.some((x) => x.fase === p.fase && x.divisao === p.divisao && x.rodada < p.rodada && x.mandanteId === p.visitanteId && x.visitanteId === p.mandanteId)
  return `Série ${p.divisao} • ${NOME_FASE[p.fase]} (${volta ? 'volta' : 'ida'})`
}

/** Grupos da 2a fase da Serie C a partir da tabela da 1a fase. */
export function gruposSegundaFase(tabela: readonly LinhaClassificacao[]): string[][] {
  return SERIE_C.gruposSegundaFase.map((g) => g.map((pos) => tabela[pos - 1]?.clubeId).filter((id): id is string => !!id))
}

/** Tabela de um grupo da 2a fase (desempate final: a campanha na 1a fase). */
export function tabelaDoGrupo(grupo: number, partidas: readonly JogoDaFase[], posicao1aFase: ReadonlyMap<string, number>): LinhaClassificacao[] {
  const jogos = partidas.filter((p) => p.fase === 'segunda_fase' && p.grupo === grupo)
  const ids = [...new Set(jogos.flatMap((p) => [p.mandanteId, p.visitanteId]))]
  return tabelaComCampanha(
    ids,
    jogos.filter((p) => p.status === 'encerrada'),
    posicao1aFase,
  )
}

/** Confrontos de ida e volta de uma fase (pares ida/volta em ordem de rodada). */
export function confrontos<P extends JogoDaFase>(partidas: readonly P[], divisao: Divisao, fase: 'semifinal' | 'final'): Array<{ ida: P; volta: P | null }> {
  const jogos = partidas.filter((p) => p.divisao === divisao && p.fase === fase).sort((a, b) => a.rodada - b.rodada)
  const primeira = jogos[0]?.rodada
  return jogos
    .filter((p) => p.rodada === primeira)
    .map((ida) => ({ ida, volta: jogos.find((v) => v.rodada > ida.rodada && v.mandanteId === ida.visitanteId && v.visitanteId === ida.mandanteId) ?? null }))
}

/**
 * Jogos da proxima fase de uma divisao, quando a fase atual acabou de terminar (todos os jogos da
 * divisao encerrados). Sem jogos novos: a divisao ainda joga, ja terminou a final ou esta incompleta.
 */
export function jogosDaProximaFase(
  divisao: Divisao,
  idsDaDivisao: readonly string[],
  partidas: readonly JogoDaFase[],
  nome: (id: string) => string,
  proxima: ProximaRodada = rodadaSeguinte,
  /** Series A e B com o mata-mata do G4 (padrao; item 43: a liga pode escolher pontos corridos puros). */
  mataMata = true,
): JogoDeFase[] {
  const jogos = partidas.filter((p) => p.divisao === divisao)
  if (jogos.length === 0 || jogos.some((p) => p.status !== 'encerrada')) return []
  if (!mataMata && formatoDivisao(divisao) !== 'serie_c_real') return []
  const rodada = proxima(Math.max(...jogos.map((p) => p.rodada)))
  const tabela = tabelaPontosCorridos(idsDaDivisao, jogos, nome)
  const posicao = new Map(tabela.map((l, i) => [l.clubeId, i + 1]))
  const melhorPrimeiro = (a: string, b: string): [string, string] => ((posicao.get(a) ?? 99) <= (posicao.get(b) ?? 99) ? [a, b] : [b, a])
  const temFase = (f: FasePartida) => jogos.some((p) => p.fase === f)

  if (formatoDivisao(divisao) === 'serie_c_real') {
    if (temFase('final')) return []
    if (temFase('segunda_fase')) {
      const lideres = [1, 2].map((g) => tabelaDoGrupo(g, jogos, posicao)[0]?.clubeId).filter((id): id is string => !!id)
      if (lideres.length < 2) return []
      const [melhor, pior] = melhorPrimeiro(lideres[0], lideres[1])
      return idaEVolta(melhor, pior, rodada, divisao, 'final', proxima)
    }
    if (tabela.length < SERIE_C.classificadosSegundaFase) return []
    // Grupos: ida pelo metodo do circulo na ordem da campanha (a melhor campanha comeca em casa) e a
    // volta com o mando trocado: 6 rodadas das Series seguidas
    const rodadas = [rodada]
    while (rodadas.length < 6) rodadas.push(proxima(rodadas[rodadas.length - 1]))
    return gruposSegundaFase(tabela).flatMap((ids, g) => {
      const ida = turnoDeIda(ids)
      return [...ida, ...ida.map((r) => r.map(([m, v]): [string, string] => [v, m]))].flatMap((jogosDaRodada, r) =>
        jogosDaRodada.map(([m, v]) => ({ rodada: rodadas[r], divisao, fase: 'segunda_fase' as const, grupo: g + 1, mandanteId: m, visitanteId: v })),
      )
    })
  }

  if (temFase('final')) return []
  if (temFase('semifinal')) {
    const vencedores = confrontos(jogos, divisao, 'semifinal').flatMap(({ ida, volta }) => (volta ? [vencedorDoConfronto(ida, volta)] : []))
    if (vencedores.length < 2) return []
    const [melhor, pior] = melhorPrimeiro(vencedores[0], vencedores[1])
    return idaEVolta(melhor, pior, rodada, divisao, 'final', proxima)
  }
  if (tabela.length < CLASSIFICADOS_G4) return []
  const g4 = tabela.slice(0, CLASSIFICADOS_G4).map((l) => l.clubeId)
  return [...idaEVolta(g4[0], g4[3], rodada, divisao, 'semifinal', proxima), ...idaEVolta(g4[1], g4[2], rodada, divisao, 'semifinal', proxima)]
}

/** Mata-mata do G4 nas Series A e B pelo config da liga (item 43): so "mataMata": false tira. */
export function mataMataDaLiga(config: unknown): boolean {
  return !(typeof config === 'object' && config !== null && (config as Record<string, unknown>).mataMata === false)
}

/** Resultado de uma divisao na temporada (premiacao, trofeus, acesso e rebaixamento). */
export interface ResultadoDaDivisao {
  divisao: Divisao
  /** 1o, 2o, 3o e 4o colocados (premiacao); vazio se a divisao nao jogou. */
  podio: string[]
  /** Sobem para a divisao de cima. */
  sobem: string[]
  /** Caem para a divisao de baixo. */
  caem: string[]
  /** Serie C: os 2 ultimos da 1a fase (Serie D: ficam na C, o clube de tecnico com castigo). */
  serieD: string[]
}

/** A final da divisao ja terminou (ou a divisao nao tem jogos)? */
export function divisaoConcluida(divisao: Divisao, partidas: readonly JogoDaFase[], mataMata = true): boolean {
  const jogos = partidas.filter((p) => p.divisao === divisao)
  if (jogos.length === 0) return true
  // Pontos corridos puros (item 43): termina quando o ultimo jogo da divisao termina
  if (!mataMata && formatoDivisao(divisao) !== 'serie_c_real') return jogos.every((p) => p.status === 'encerrada')
  const finais = jogos.filter((p) => p.fase === 'final')
  return finais.length === 2 && finais.every((p) => p.status === 'encerrada')
}

/** Podio, acesso e rebaixamento de uma divisao que terminou a final. */
export function resultadoDaDivisao(divisao: Divisao, idsDaDivisao: readonly string[], partidas: readonly JogoDaFase[], nome: (id: string) => string, mataMata = true): ResultadoDaDivisao {
  const vazio: ResultadoDaDivisao = { divisao, podio: [], sobem: [], caem: [], serieD: [] }
  const jogos = partidas.filter((p) => p.divisao === divisao)
  if (jogos.length === 0 || !divisaoConcluida(divisao, jogos, mataMata)) return vazio
  const tabela = tabelaPontosCorridos(idsDaDivisao, jogos, nome)
  if (!mataMata && formatoDivisao(divisao) !== 'serie_c_real') {
    return {
      divisao,
      podio: tabela.slice(0, CLASSIFICADOS_G4).map((l) => l.clubeId),
      sobem: divisaoAcima(divisao) ? tabela.slice(0, SOBEM_E_CAEM_AB).map((l) => l.clubeId) : [],
      caem: divisaoAbaixo(divisao) ? tabela.slice(-SOBEM_E_CAEM_AB).map((l) => l.clubeId) : [],
      serieD: [],
    }
  }
  const posicao = new Map(tabela.map((l, i) => [l.clubeId, i + 1]))
  const final = confrontos(jogos, divisao, 'final')[0]
  if (!final?.volta) return vazio
  const campeao = vencedorDoConfronto(final.ida, final.volta)
  const vice = campeao === final.volta.mandanteId ? final.volta.visitanteId : final.volta.mandanteId
  const porCampanha = (ids: string[]) => [...ids].sort((a, b) => (posicao.get(a) ?? 99) - (posicao.get(b) ?? 99))

  if (formatoDivisao(divisao) === 'serie_c_real') {
    const grupos = [1, 2].map((g) => tabelaDoGrupo(g, jogos, posicao))
    // 3o e 4o: os vices dos grupos, pela campanha no grupo (pontos, vitorias, saldo, gols) e depois na 1a fase
    const vices = grupos.map((t) => t[1]).filter((l): l is LinhaClassificacao => !!l)
    const ordemVices = [...vices]
      .sort((la, lb) => lb.pontos - la.pontos || lb.vitorias - la.vitorias || lb.saldo - la.saldo || lb.golsPro - la.golsPro || (posicao.get(la.clubeId) ?? 99) - (posicao.get(lb.clubeId) ?? 99))
      .map((l) => l.clubeId)
    return {
      divisao,
      podio: [campeao, vice, ...ordemVices],
      sobem: divisaoAcima(divisao) ? grupos.flatMap((t) => t.slice(0, SERIE_C.sobemPorGrupo).map((l) => l.clubeId)) : [],
      caem: [],
      serieD: tabela.slice(-SERIE_C.rebaixadosSerieD).map((l) => l.clubeId),
    }
  }

  const perdedoresSemi = confrontos(jogos, divisao, 'semifinal').flatMap(({ ida, volta }) => {
    if (!volta) return []
    const passou = vencedorDoConfronto(ida, volta)
    return [passou === volta.mandanteId ? volta.visitanteId : volta.mandanteId]
  })
  return {
    divisao,
    podio: [campeao, vice, ...porCampanha(perdedoresSemi)],
    sobem: divisaoAcima(divisao) ? tabela.slice(0, SOBEM_E_CAEM_AB).map((l) => l.clubeId) : [],
    caem: divisaoAbaixo(divisao) ? tabela.slice(-SOBEM_E_CAEM_AB).map((l) => l.clubeId) : [],
    serieD: [],
  }
}

/** Troca de divisao na virada: cada um que cai troca de lugar (divisao e vaga) com um que sobe. */
export interface TrocaDeDivisao {
  desce: string
  sobe: string
  /** Divisao de cima (para onde vai quem sobe). */
  de: Divisao
  para: Divisao
}

export function trocasDaVirada(resultados: readonly ResultadoDaDivisao[]): TrocaDeDivisao[] {
  const por = new Map(resultados.map((r) => [r.divisao, r]))
  const trocas: TrocaDeDivisao[] = []
  for (const r of resultados) {
    const baixo = divisaoAbaixo(r.divisao)
    const debaixo = baixo ? por.get(baixo) : undefined
    if (!baixo || !debaixo) continue
    const n = Math.min(r.caem.length, debaixo.sobem.length)
    for (let i = 0; i < n; i++) trocas.push({ desce: r.caem[i], sobe: debaixo.sobem[i], de: r.divisao, para: baixo })
  }
  return trocas
}

/**
 * Penaltis que valem no registro do jogo (o banco faz a mesma conta em registrar_partida):
 * so na volta do mata-mata com o placar somado empatado, e ai sao obrigatorios. Fora disso, nada.
 */
export function penaltisDoRegistro(
  volta: JogoDaFase,
  partidas: readonly JogoDaFase[],
  gols: readonly [number, number],
  penaltis: readonly [number, number] | null,
): { ok: true; penaltis: [number, number] | null } | { ok: false } {
  if (ehMataMataCopa(volta.fase)) {
    if (gols[0] !== gols[1]) return { ok: true, penaltis: null }
    if (!penaltis || penaltis[0] === penaltis[1]) return { ok: false }
    return { ok: true, penaltis: [penaltis[0], penaltis[1]] }
  }
  const ida = jogoDeIda(volta, partidas)
  if (!ida || ida.status !== 'encerrada') return { ok: true, penaltis: null }
  const empatado = gols[0] + ida.golsVisitante === gols[1] + ida.golsMandante
  if (!empatado) return { ok: true, penaltis: null }
  if (!penaltis || penaltis[0] === penaltis[1]) return { ok: false }
  return { ok: true, penaltis: [penaltis[0], penaltis[1]] }
}

/** O que acontece com o clube na virada (para o card de fim de temporada). */
export type DestinoNaVirada = { tipo: 'sobe' | 'cai'; para: Divisao } | { tipo: 'serie_d' } | { tipo: 'fica' }

export function destinoNaVirada(clubeId: string, divisao: Divisao, resultados: readonly ResultadoDaDivisao[]): DestinoNaVirada {
  const r = resultados.find((x) => x.divisao === divisao)
  const acima = divisaoAcima(divisao)
  const abaixo = divisaoAbaixo(divisao)
  // So troca de divisao quem tem par do outro lado (trocasDaVirada)
  const troca = trocasDaVirada(resultados).find((t) => t.desce === clubeId || t.sobe === clubeId)
  if (troca?.sobe === clubeId && acima) return { tipo: 'sobe', para: acima }
  if (troca?.desce === clubeId && abaixo) return { tipo: 'cai', para: abaixo }
  if (r?.serieD.includes(clubeId)) return { tipo: 'serie_d' }
  return { tipo: 'fica' }
}
