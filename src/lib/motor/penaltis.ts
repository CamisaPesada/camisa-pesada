// Penaltis: Duelo Simultaneo (ideia do dono em 2026-12-19, adaptada aos 43 atributos).
// Em cada cobranca os dois lados escolhem AO MESMO TEMPO, sem ver a escolha do outro:
//   * Batedor: zona (5 zonas do gol, vistas pelo batedor) e execucao (Colocada, Bomba, Cavadinha).
//   * Goleiro: zona em que vai cair e postura (Antecipar = sai antes, Esperar = reage a bola).
// Tres travas de justica:
//   1. Piso de atributo: Cobranca de Penalti, Finalizacao, Tecnica e Compostura do batedor definem a
//      margem de erro; Defesa de Penalti, Reflexos, Agilidade e Impulsao do goleiro, o alcance.
//      Ninguem vira craque no mata-mata: a escolha certa ajuda, mas o atributo pesa.
//   2. Risco-retorno: goleiro no canto certo nao pega 100% de uma Bomba (forca contra reflexo);
//      Cavadinha contra goleiro parado no centro e castigo; Bomba no alto vai mais para fora.
//   3. Informacao: dossie do batedor (zonas dos ultimos penaltis), cansaco (energia baixa e quem
//      entrou no fim da prorrogacao erram mais) e pressao (5a cobranca, alternadas, mata-mata, clima).
// Mind games (1 por rodada de cobrancas): Provocar (desestabiliza batedor de pouca Compostura,
// mas da confianca ao frio) e Pedir calma (protege o seu batedor).
// No multiplayer a escolha fica secreta no banco (RLS, como a selecao oculta do Mercado) ate os dois
// escolherem ou o prazo acabar; sem resposta, entra a escolha da IA pelo perfil do jogador.
// Resultado deterministico: mesma seed + mesmas escolhas = mesma cobranca (Regra R2).
import type { FichaAtributos } from '../atributos'
import type { Tempo } from '../estadio/clima'
import { criarRng, hashSeed, type Rng } from '../prng'

export type Zona = 'esq_alta' | 'esq_baixa' | 'centro' | 'dir_baixa' | 'dir_alta'
export type Execucao = 'colocada' | 'bomba' | 'cavadinha'
export type PosturaGoleiro = 'antecipar' | 'esperar'
export type MindGame = 'provocar' | 'pedir_calma'
export type ResultadoCobranca = 'gol' | 'defesa' | 'fora' | 'trave' | 'travessao'

export const ZONAS: readonly Zona[] = ['esq_alta', 'esq_baixa', 'centro', 'dir_baixa', 'dir_alta']
export const EXECUCOES: readonly Execucao[] = ['colocada', 'bomba', 'cavadinha']
export const POSTURAS_GOLEIRO: readonly PosturaGoleiro[] = ['antecipar', 'esperar']

export const NOME_ZONA: Readonly<Record<Zona, string>> = {
  esq_alta: 'Esquerda alta',
  esq_baixa: 'Esquerda baixa',
  centro: 'Centro',
  dir_baixa: 'Direita baixa',
  dir_alta: 'Direita alta',
}
export const NOME_EXECUCAO: Readonly<Record<Execucao, string>> = { colocada: 'Colocada', bomba: 'Bomba', cavadinha: 'Cavadinha' }
export const EFEITO_EXECUCAO: Readonly<Record<Execucao, string>> = {
  colocada: 'Mais precisão, menos força: o goleiro no canto certo pega mais.',
  bomba: 'Passa mesmo com o goleiro no canto certo, mas vai mais para fora (sobretudo no alto).',
  cavadinha: 'Entra se o goleiro sair antes para um lado; contra goleiro parado no centro é humilhação.',
}
export const NOME_POSTURA_GOLEIRO: Readonly<Record<PosturaGoleiro, string>> = { antecipar: 'Antecipar', esperar: 'Esperar' }
export const EFEITO_POSTURA_GOLEIRO: Readonly<Record<PosturaGoleiro, string>> = {
  antecipar: 'Sai antes: pega muito se acertar o canto, mas não volta para o outro lado nem para o centro.',
  esperar: 'Reage à bola: pega menos no canto certo, mas ainda alcança cantos vizinhos e cavadinhas.',
}
export const NOME_MIND_GAME: Readonly<Record<MindGame, string>> = { provocar: 'Provocar', pedir_calma: 'Pedir calma' }
export const EFEITO_MIND_GAME: Readonly<Record<MindGame, string>> = {
  provocar: 'O próximo batedor rival erra mais se tiver pouca Compostura (menos de 60); se for frio (75+), ganha confiança.',
  pedir_calma: 'Seu próximo batedor sente 25% menos a pressão.',
}

export interface EscolhaBatedor {
  zona: Zona
  execucao: Execucao
}
export interface EscolhaGoleiro {
  zona: Zona
  postura: PosturaGoleiro
}

export interface Cobrador {
  id: string
  nome: string
  ficha: FichaAtributos
  /** 0 a 100 no momento da cobranca. */
  energia: number
  /** Entrou nos ultimos minutos da prorrogacao: ainda "frio". */
  entrouNoFim?: boolean
}

export interface ContextoCobranca {
  /** 1 = normal. A disputa sobe para a 5a cobranca e as alternadas. */
  pressao: number
  mataMata: boolean
  tempo: Tempo
  /** O tecnico rival provocou antes desta cobranca. */
  provocado: boolean
  /** O proprio tecnico pediu calma antes desta cobranca. */
  calma: boolean
}

export const CONTEXTO_NORMAL: ContextoCobranca = { pressao: 1, mataMata: false, tempo: 'sol', provocado: false, calma: false }

/** Todos os numeros do duelo (ajuste de equilibrio so aqui; conferido por teste estatistico). */
export const BALANCEAMENTO_PENALTI = {
  erroBase: {
    colocada: { alta: 0.1, baixa: 0.045, centro: 0.03 },
    bomba: { alta: 0.17, baixa: 0.08, centro: 0.05 },
    cavadinha: { alta: 0.12, baixa: 0.1, centro: 0.06 },
  },
  /** A cada N pontos de precisao abaixo de 70, o erro multiplica por e. */
  escalaPrecisao: 20,
  defesa: {
    antecipar: { mesma: 0.72, vizinha: 0.22, centroLado: 0.08, oposta: 0 },
    esperar: { mesma: 0.46, vizinha: 0.2, centroLado: 0.24, oposta: 0.05 },
  },
  /** Bomba: o goleiro no canto certo ainda tem que vencer a forca (multiplicador base). */
  bombaNoCantoCerto: 0.58,
  bombaVizinha: 0.6,
  colocadaNoAlto: 0.72,
  cavadinha: { goleiroNoCentro: 0.92, goleiroEsperando: 0.5, goleiroAntecipouLado: 0 },
  /** A cada N pontos de diferenca entre goleiro e batedor, a defesa multiplica por e. */
  escalaDuelo: 40,
  limitesDuelo: [0.55, 1.6] as const,
  provocacao: { compostaFraca: 60, compostaForte: 75, fraco: 1.4, medio: 1.12, forte: 0.88 },
  calma: 0.75,
  clima: { chuvaPesada: 1.15, chuva: 1.06, neblina: 1.05 } as Partial<Record<Tempo, number>>,
} as const

const lado = (z: Zona): 'esq' | 'dir' | 'centro' => (z === 'centro' ? 'centro' : z.startsWith('esq') ? 'esq' : 'dir')
const alta = (z: Zona) => z.endsWith('alta')

/** Precisao do batedor (0-100), ja com cansaco. */
export function precisaoBatedor(c: Cobrador): number {
  const f = c.ficha
  let p = 0.45 * f.cobrancaDePenalti + 0.2 * f.finalizacao + 0.2 * f.compostura + 0.15 * f.tecnica
  if (c.energia < 70) p -= (70 - c.energia) * 0.3
  if (c.entrouNoFim) p -= 3
  return p
}

/** Forca do chute (0-100): o que decide a Bomba contra o reflexo do goleiro. */
export function potenciaBatedor(c: Cobrador): number {
  const f = c.ficha
  return 0.4 * f.chuteDeLonge + 0.35 * f.forcaFisica + 0.25 * f.finalizacao - Math.max(0, 70 - c.energia) * 0.2
}

/** Alcance do goleiro (0-100) para a zona da bola. */
export function alcanceGoleiro(g: Cobrador, zona: Zona): number {
  const f = g.ficha
  const extra = alta(zona) ? f.impulsao : f.colocacao
  return 0.4 * f.defesaDePenalti + 0.25 * f.reflexos + 0.15 * f.agilidade + 0.1 * f.antecipacao + 0.1 * extra - Math.max(0, 70 - g.energia) * 0.15
}

/** Pressao efetiva sobre o batedor (multiplica o erro). */
export function pressaoEfetiva(c: Cobrador, ctx: ContextoCobranca): number {
  const B = BALANCEAMENTO_PENALTI
  let p = ctx.pressao * (B.clima[ctx.tempo] ?? 1)
  if (ctx.mataMata) p *= 1 + (55 - c.ficha.jogosGrandes) / 150
  if (ctx.provocado) {
    const comp = c.ficha.compostura
    p *= comp < B.provocacao.compostaFraca ? B.provocacao.fraco : comp >= B.provocacao.compostaForte ? B.provocacao.forte : B.provocacao.medio
  }
  if (ctx.calma) p *= B.calma
  return Math.max(0.6, p)
}

export interface Probabilidades {
  erro: number
  defesa: number
  gol: number
}

/** Chances da cobranca para estas escolhas (a tela mostra so depois do resultado; o teste confere). */
export function probabilidades(b: Cobrador, g: Cobrador, eb: EscolhaBatedor, eg: EscolhaGoleiro, ctx: ContextoCobranca): Probabilidades {
  const B = BALANCEAMENTO_PENALTI
  const altura = eb.zona === 'centro' ? 'centro' : alta(eb.zona) ? 'alta' : 'baixa'
  const precisao = precisaoBatedor(b)
  const erro = Math.min(0.6, Math.max(0.01, B.erroBase[eb.execucao][altura] * Math.exp((70 - precisao) / B.escalaPrecisao) * pressaoEfetiva(b, ctx)))

  const lb = lado(eb.zona)
  const lg = lado(eg.zona)
  const tabela = B.defesa[eg.postura]
  let defesa: number
  if (eb.execucao === 'cavadinha') {
    if (eg.zona === 'centro') defesa = B.cavadinha.goleiroNoCentro
    else if (eg.postura === 'esperar') defesa = B.cavadinha.goleiroEsperando
    else defesa = B.cavadinha.goleiroAntecipouLado
  } else {
    if (eb.zona === eg.zona) defesa = tabela.mesma
    else if (lb === 'centro' || lg === 'centro') defesa = tabela.centroLado
    else if (lb === lg) defesa = tabela.vizinha
    else defesa = tabela.oposta
    const proximo = eb.zona === eg.zona || (lb === lg && lb !== 'centro')
    if (eb.execucao === 'bomba') defesa *= eb.zona === eg.zona ? B.bombaNoCantoCerto : proximo ? B.bombaVizinha : 1
    if (eb.execucao === 'colocada' && alta(eb.zona)) defesa *= B.colocadaNoAlto
    const qualidade = eb.execucao === 'bomba' ? potenciaBatedor(b) : 0.5 * b.ficha.cobrancaDePenalti + 0.3 * b.ficha.tecnica + 0.2 * b.ficha.compostura
    const [min, max] = B.limitesDuelo
    defesa *= Math.min(max, Math.max(min, Math.exp((alcanceGoleiro(g, eb.zona) - qualidade) / B.escalaDuelo)))
  }
  defesa = Math.min(0.97, Math.max(0, defesa))
  const defesaReal = (1 - erro) * defesa
  return { erro, defesa: defesaReal, gol: 1 - erro - defesaReal }
}

export interface Cobranca {
  resultado: ResultadoCobranca
  probabilidades: Probabilidades
}

/** Resolve uma cobranca com o sorteio da partida (deterministico). */
export function resolverCobranca(
  b: Cobrador,
  g: Cobrador,
  eb: EscolhaBatedor,
  eg: EscolhaGoleiro,
  ctx: ContextoCobranca,
  rng: Rng,
): Cobranca {
  const p = probabilidades(b, g, eb, eg, ctx)
  const s = rng.proximo()
  if (s < p.erro) {
    const madeira = rng.chance(alta(eb.zona) ? 0.4 : 0.3)
    return { resultado: madeira ? (alta(eb.zona) || eb.execucao === 'cavadinha' ? 'travessao' : 'trave') : 'fora', probabilidades: p }
  }
  if (s < p.erro + p.defesa) return { resultado: 'defesa', probabilidades: p }
  return { resultado: 'gol', probabilidades: p }
}

// ---------------------------------------------------------------- dossie e IA

/** Ultimas cobrancas de um jogador (para o dossie e para a IA ler tendencias). */
export interface HistoricoPenaltis {
  zonas: Zona[]
  convertidos: number
  cobrados: number
}

export interface Dossie {
  /** Fracao das cobrancas em cada lado (do ponto de vista do batedor). */
  esquerda: number
  centro: number
  direita: number
  /** Texto curto para a tela. */
  resumo: string
}

export function dossie(h: HistoricoPenaltis | undefined): Dossie {
  if (!h || h.zonas.length === 0) return { esquerda: 1 / 3, centro: 1 / 3, direita: 1 / 3, resumo: 'Sem pênaltis registrados.' }
  const n = h.zonas.length
  const conta = (l: 'esq' | 'dir' | 'centro') => h.zonas.filter((z) => lado(z) === l).length / n
  const esquerda = conta('esq')
  const centro = conta('centro')
  const direita = conta('dir')
  const maior = Math.max(esquerda, centro, direita)
  const tendencia = maior === esquerda ? 'à esquerda' : maior === direita ? 'à direita' : 'no centro'
  return { esquerda, centro, direita, resumo: `${h.convertidos}/${h.cobrados} convertidos; bate mais ${tendencia} (${Math.round(maior * 100)}%).` }
}

/** Perfil fixo do jogador como batedor (lado preferido), sorteado pelo id: e a "mania" dele. */
export function ladoPreferido(jogadorId: string): 'esq' | 'dir' {
  return criarRng(hashSeed('penalti-lado', jogadorId)).chance(0.6) ? 'esq' : 'dir'
}

/**
 * Escolha da IA (ou de quem nao respondeu a tempo) para o batedor: prefere o proprio lado, varia
 * a altura pela confianca e so tenta Cavadinha com muita frieza e tecnica. Nunca entrega um gol.
 */
export function escolhaBatedorIA(b: Cobrador, rng: Rng): EscolhaBatedor {
  const f = b.ficha
  const preferido = ladoPreferido(b.id)
  const outro = preferido === 'esq' ? 'dir' : 'esq'
  if (f.compostura >= 75 && f.tecnica >= 70 && rng.chance(0.06)) return { zona: 'centro', execucao: 'cavadinha' }
  const r = rng.proximo()
  const ladoEscolhido = r < 0.55 ? preferido : r < 0.88 ? outro : 'centro'
  const confiante = precisaoBatedor(b) >= 72
  const zona: Zona = ladoEscolhido === 'centro' ? 'centro' : (`${ladoEscolhido}_${confiante && rng.chance(0.35) ? 'alta' : 'baixa'}` as Zona)
  const bomba = potenciaBatedor(b) > precisaoBatedor(b) + 3 ? 0.45 : 0.2
  return { zona, execucao: rng.chance(bomba) ? 'bomba' : 'colocada' }
}

/** Escolha da IA para o goleiro: le o dossie do batedor e mistura para nao ser previsivel. */
export function escolhaGoleiroIA(g: Cobrador, historicoBatedor: HistoricoPenaltis | undefined, rng: Rng): EscolhaGoleiro {
  const d = dossie(historicoBatedor)
  const r = rng.proximo()
  const pesoCentro = Math.max(0.08, d.centro * 0.6)
  const pesoEsq = d.esquerda
  const total = pesoCentro + pesoEsq + d.direita
  let l: 'esq' | 'dir' | 'centro'
  if (r < pesoEsq / total) l = 'esq'
  else if (r < (pesoEsq + d.direita) / total) l = 'dir'
  else l = 'centro'
  const zona: Zona = l === 'centro' ? 'centro' : (`${l}_${rng.chance(0.3) ? 'alta' : 'baixa'}` as Zona)
  const antecipa = g.ficha.antecipacao >= 60 ? 0.6 : 0.45
  return { zona, postura: rng.chance(antecipa) ? 'antecipar' : 'esperar' }
}

// ---------------------------------------------------------------- disputa por penaltis

export interface CobrancaDisputa {
  time: 0 | 1
  batedorId: string
  batedorNome: string
  goleiroId: string
  escolhaBatedor: EscolhaBatedor
  escolhaGoleiro: EscolhaGoleiro
  resultado: ResultadoCobranca
}

export interface Disputa {
  /** Quem bate primeiro (sorteio de moeda pela seed). */
  primeiro: 0 | 1
  ordem: [string[], string[]]
  cobrancas: CobrancaDisputa[]
  placar: [number, number]
  vencedor: 0 | 1 | null
  /** Mind game guardado para a proxima cobranca de cada time (1 por rodada). */
  mindGames: [MindGame | null, MindGame | null]
  /** Rodada (par de cobrancas) em que cada time ja usou mind game. */
  mindGameNaRodada: [number, number]
}

export const COBRANCAS_REGULARES = 5

/** Pressao da cobranca: 5a cobranca e alternadas pesam mais; cobranca que decide pesa mais ainda. */
export function pressaoDaCobranca(d: Disputa, time: 0 | 1): number {
  const minhas = d.cobrancas.filter((c) => c.time === time).length
  let p = minhas >= COBRANCAS_REGULARES ? 1.4 : minhas === COBRANCAS_REGULARES - 1 ? 1.3 : 1 + minhas * 0.04
  const r = restantes(d)
  const outro = (1 - time) as 0 | 1
  // Se errar, perde (decisiva contra) ou se acertar, ganha (decisiva a favor)
  if (d.placar[time] + 1 > d.placar[outro] + r[outro] || d.placar[time] + r[time] - 1 < d.placar[outro]) p += 0.2
  return p
}

function restantes(d: Disputa): [number, number] {
  const feitas: [number, number] = [0, 0]
  for (const c of d.cobrancas) feitas[c.time]++
  const regulares = (t: 0 | 1) => Math.max(0, COBRANCAS_REGULARES - feitas[t])
  return [regulares(0), regulares(1)]
}

export function novaDisputa(seed: number, ordem: [string[], string[]]): Disputa {
  const primeiro = criarRng(hashSeed(seed, 'moeda-penaltis')).chance(0.5) ? 0 : 1
  return { primeiro, ordem, cobrancas: [], placar: [0, 0], vencedor: null, mindGames: [null, null], mindGameNaRodada: [-1, -1] }
}

/** De quem e a vez (null = acabou). */
export function vezDe(d: Disputa): 0 | 1 | null {
  if (d.vencedor !== null) return null
  const n = d.cobrancas.length
  return (n % 2 === 0 ? d.primeiro : 1 - d.primeiro) as 0 | 1
}

/** Proximo batedor do time pela ordem (depois de todos baterem, a lista recomeca). */
export function proximoBatedor(d: Disputa, time: 0 | 1): string {
  const feitas = d.cobrancas.filter((c) => c.time === time).length
  const lista = d.ordem[time]
  return lista[feitas % lista.length]
}

/** Rodada atual da disputa (cada rodada = uma cobranca de cada time). */
export const rodadaDaDisputa = (d: Disputa) => Math.floor(d.cobrancas.length / 2)

/** Usa o mind game do time nesta rodada (um por rodada). Retorna a disputa sem mudar se ja usou. */
export function usarMindGame(d: Disputa, time: 0 | 1, m: MindGame): Disputa {
  const rodada = rodadaDaDisputa(d)
  if (d.mindGameNaRodada[time] === rodada || d.vencedor !== null) return d
  const mindGames: [MindGame | null, MindGame | null] = [...d.mindGames]
  mindGames[time] = m
  const usados: [number, number] = [...d.mindGameNaRodada]
  usados[time] = rodada
  return { ...d, mindGames, mindGameNaRodada: usados }
}

/** Contexto da proxima cobranca do time (pressao + mind games guardados). */
export function contextoDaCobranca(d: Disputa, time: 0 | 1, tempo: Tempo, mataMata: boolean): ContextoCobranca {
  const outro = (1 - time) as 0 | 1
  return {
    pressao: pressaoDaCobranca(d, time),
    mataMata,
    tempo,
    provocado: d.mindGames[outro] === 'provocar',
    calma: d.mindGames[time] === 'pedir_calma',
  }
}

/** Registra uma cobranca e confere se a disputa acabou (5 cobrancas e depois alternadas). */
export function registrarCobranca(d: Disputa, c: CobrancaDisputa): Disputa {
  const placar: [number, number] = [...d.placar]
  if (c.resultado === 'gol') placar[c.time]++
  // Mind games: o provocar do rival e o pedir calma do time valem so para esta cobranca
  const mindGames: [MindGame | null, MindGame | null] = [...d.mindGames]
  if (mindGames[c.time] === 'pedir_calma') mindGames[c.time] = null
  if (mindGames[1 - c.time] === 'provocar') mindGames[1 - c.time] = null
  const nova: Disputa = { ...d, cobrancas: [...d.cobrancas, c], placar, mindGames }
  return { ...nova, vencedor: vencedorDaDisputa(nova) }
}

function vencedorDaDisputa(d: Disputa): 0 | 1 | null {
  const feitas: [number, number] = [0, 0]
  for (const c of d.cobrancas) feitas[c.time]++
  if (feitas[0] <= COBRANCAS_REGULARES && feitas[1] <= COBRANCAS_REGULARES) {
    const r = restantes(d)
    if (d.placar[0] > d.placar[1] + r[1]) return 0
    if (d.placar[1] > d.placar[0] + r[0]) return 1
    return null
  }
  // Alternadas: decide quando os dois bateram o mesmo numero e o placar difere
  if (feitas[0] === feitas[1] && d.placar[0] !== d.placar[1]) return d.placar[0] > d.placar[1] ? 0 : 1
  return null
}

/** Ordem automatica dos batedores: melhor precisao primeiro, o goleiro por ultimo. */
export function ordemAutomatica(cobradores: readonly (Cobrador & { goleiro: boolean })[]): string[] {
  return [...cobradores]
    .sort((a, b) => Number(a.goleiro) - Number(b.goleiro) || precisaoBatedor(b) - precisaoBatedor(a) || (a.id < b.id ? -1 : 1))
    .map((c) => c.id)
}
