// MOTOR DA PARTIDA AO VIVO (Marco 5). Usado quando ha tecnico humano em campo; os jogos IA x IA
// usam a formula rapida de rapido.ts (mesma escala, conferida por teste).
//
// Como funciona (Forma A, o padrao: um "lance" a cada 2 minutos de jogo, mais contra-ataques e bolas paradas;
// no minuto sem lance o relogio, o cansaco e as decisoes contam e pode sair uma falta no meio-campo):
//   1. Disputa de posse no meio: Passe Curto, Dominio, Visao, Compostura, Tecnica dos meias e
//      volantes + quantidade de gente no meio (formacao) + estilo + linha defensiva.
//   2. Saida de bola: o portador (zagueiro/volante) contra a pressao do rival (Desarme, Antecipacao,
//      Aceleracao, Agressividade + Marcacao). Perder a bola aqui da ao rival uma chance perigosa.
//      No Jogo Direto, parte das jogadas pula o meio com lancamento (Passe Longo x jogo aereo).
//   3. Progressao: passe (Passe, Visao) ou drible (Drible, Aceleracao, Agilidade) contra o bloqueio
//      (Marcacao, Posicionamento, Desarme). Perder aqui pode virar contra-ataque do rival.
//   4. Criacao da chance no ultimo terco: cruzamento, enfiada nas costas (Velocidade x Linha Alta,
//      com risco de impedimento), drible na area (faltas e penaltis) ou chute de longe.
//   5. Finalizacao contra o goleiro (Finalizacao, Compostura, Cabeceio, Chute de Longe x Reflexos,
//      Colocacao, Encaixe, Jogo Aereo, Saida do Gol).
// Tudo ponderado por energia (cai minuto a minuto pela Resistencia, Marcacao, Postura e clima),
// forma do dia (Regularidade, Irregular), moral, entrosamento, familiaridade com a posicao, mando,
// clima, gramado, tracos RPG, cartas de Grito Tatico e prelecao do intervalo.
// Deterministico (Regra R2): mesma seed + mesmos comandos nos mesmos minutos = mesmo jogo.
import { BICHO_DOBRADO, CALDEIRAO } from '../temporada/preJogo'
import type { Posicao } from '../../tipos/dominio'
import { FUNCOES_DA_POSICAO, forcaNaFuncao, type AtributoVisivel } from '../atributos'
import { climaForte } from '../estadio/clima'
import { FORMACOES, type VagaFormacao } from '../prancheta'
import { criarRng, hashSeed, type Rng } from '../prng'
import { familiaridade, FATOR_FAMILIARIDADE, formaDoDia, PONTOS_POR_FORMA } from './jogador'
import { narrar, type Frase } from './narracao'
import {
  type ResultadoCobranca,
  type Zona,
  contextoDaCobranca,
  escolhaBatedorIA,
  escolhaGoleiroIA,
  novaDisputa,
  ordemAutomatica,
  precisaoBatedor,
  proximoBatedor,
  registrarCobranca,
  resolverCobranca,
  usarMindGame,
  vezDe,
  CONTEXTO_NORMAL,
  type Cobrador,
  type Disputa,
  type EscolhaBatedor,
  type EscolhaGoleiro,
} from './penaltis'
import { encaixeDoPlano, LEITURA, nivelDaLeitura, PECAS_LIDAS, pontosDoTreino, ritmoDeLeitura, treinoDaIA, type LeituraDoRival, type PecaLida, type TreinoTatico } from './planoDeJogo'
import { EFEITOS_INSTRUCAO, EFEITOS_TATICA, instrucoesDe, lerConfronto, lerTatica, POSICAO_DO_SETOR, type EfeitoDaInstrucao, type SetorDaInstrucao, melhorResposta, NOME_ESTILO, NOME_FOCO, NOME_LINHA, NOME_MARCACAO, NOME_POSTURA, vantagemNoConfronto, type Tatica } from './tatica'
import { FATORES_DO_JOGO } from './tipos'
import type {
  AcaoDoAuxiliar,
  Batedores,
  Acao,
  CartaTatica,
  Comando,
  ContextoPartida,
  DesempenhoJogador,
  Estatisticas,
  Corredor,
  Tentativas,
  Evento,
  FatoresDoJogo,
  JogadorPartida,
  Lado,
  MarcacaoIndividual,
  Ponto,
  Prelecao,
  ResultadoChute,
  ResultadoPartida,
  TimePartida,
  TipoEvento,
} from './tipos'
import { bonusDaFesta, EVENTOS_ESPECIAIS, type EfeitoEspecialAoVivo, type EscolhaApagao } from './eventosEspeciais'

/** Todos os numeros do motor (calibrados por src/lib/motor/calibracao.test.ts). */
export const BALANCEAMENTO_MOTOR = {
  /** Inclinacao dos duelos de posse, saida e progressao: logit muda K por ponto de diferenca. */
  k: 0.022,
  /** Inclinacao dos duelos decisivos (cruzamento, bola aerea, enfiada, drible na area): o especialista pesa mais. */
  kDecisivo: 0.042,
  saida: { base: 0.85, k: 0.034 },
  /** ladoLivre: pelos lados ha menos gente; quem progride aberto ganha ate N pontos (vaga na linha lateral). */
  progressao: { base: 0.5, ladoLivre: 4 },
  /** Lancamento longo (Jogo Direto pula o meio): chance base de o alvo ganhar a bola (revisao de 2026-12-25, era 0,45). */
  /** Prelecao do intervalo: moral que a fala certa para o placar soma (cobrar raca perdendo, elogiar ganhando), a meia-certa (empatando) e a errada tira. */
  prelecao: { certa: 3, meio: 1.5, errada: 2, corrigir: 1 },
  bolaLonga: { base: 0.38 },
  /**
   * Forma A (padrao dos jogos novos desde 2026-12-26): cada passo do motor vale 2 minutos, com o lance no 2o.
   * Para o jogo ficar igual ao de 1 lance por minuto: cada chute vale `xg` vezes mais, no minuto sem lance
   * pode sair uma falta no meio-campo (`faltaSemLance`: chance de haver a dividida; a falta em si segue as
   * regras de sempre) e o duelo tatico pesa `confronto` vezes mais na transicao (contra-ataque e bola longa).
   */
  formaA: { xg: 2.0, faltaSemLance: 0.6, confronto: 1.8 },
  /** areaCheiaNasPontas: no estilo Pelas Pontas chega mais gente na area para o cruzamento (pontos no cabeceio). */
  criacao: { cruzamento: 0.6, enfiada: 0.38, drible: 0.45, longe: 0.8, areaCheiaNasPontas: 11, cruzamentoNaCabeca: 0.2, chuteDeLongeNaEscolha: 0, chuteDeLongeNoXg: 3, especialista: 70 },
  aereo: { base: 0.55 },
  contra: { base: 0.24, roubadaAlta: 0.62 },
  xg: { cabeca: 0.15, enfiada: 0.24, drible: 0.14, longe: 0.03, contra: 0.21, roubadaAlta: 0.2, falta: 0.052, escanteio: 0.064, rebote: 0.11 },
  /** A cada N pontos de finalizacao acima do goleiro, a chance de gol multiplica por e. */
  escalaFinalizacao: 28,
  bloqueio: { area: 0.17, longe: 0.26 },
  noAlvoBase: 0.46,
  falta: { base: 0.45, cartao: 0.16, vermelhoDireto: 0.003, penaltiDrible: 0.17, penaltiOutro: 0.06, perigosaChute: 0.35 },
  escanteio: { aposDefesa: 0.4, aposBloqueio: 0.55, aposCruzamento: 0.32 },
  impedimento: { base: 0.3 },
  /** visitanteClimaForte: em chuva pesada ou neblina o visitante (fora do seu clima) cansa 10% mais (Secao 3, Fator Casa). */
  energia: { porMinuto: 0.45, fisico: 0.005, tecnico: 0.0025, solDia: 1.08, visitanteClimaForte: 1.1 },
  lesao: { porMinuto: 0.00007, gramadoRuim: 2, canelaDeVidro: 2, cansado: 1.5 },
  moral: { gol: 3, golSofrido: 3, pontosPorDez: 1 },
  /** Capitao com esta lideranca (ou mais) vale como Lider de Vestiario depois de gol sofrido. */
  capitao: { lideranca: 65, bonusAPartirDe: 60, pontosPorVinte: 1, teto: 1.5 },
  /** Goleiro: Jogo com os Pes ajuda a sair jogando; Reposicao com as Maos puxa o contra-ataque depois da defesa. */
  goleiro: { pesNaSaida: 0.25, reposicaoContra: 0.08, reposicaoPorPonto: 0.012, reposicaoTeto: 0.3, reposicaoNoContra: 0.25 },
  entrosamento: { pontosPorDez: 1 },
  /** Pontos que o Copeiro ganha em mata-mata e classicos / perde contra o Z4. */
  copero: { grande: 3, contraZona: -2 },
  /**
   * Cartas de grito (10 minutos cada). Blitz: +pressao, +ataque e o time fica exposto atras; Chuveirinho:
   * cruza muito mais e ganha nas bolas altas; Anular: o craque rival perde pontos em tudo e recebe menos a
   * bola; Cera: vencendo, o tempo passa sem lance.
   */
  carta: { duracao: 10, cargasPorTempo: 3, blitz: 12, blitzAtaque: 13, blitzExposto: 4, anular: 30, anularBola: 0.6, chuveirinho: 16, chuveirinhoCruzar: 10, chuveirinhoAtaque: 8, ceraSemLance: 0.45 },
  /**
   * Custo de trocar o plano (estilo, linha, marcacao, foco ou formacao) com a bola rolando: o time se
   * reorganiza e perde `pontos` em tudo por `minutos`; trocas seguidas somam ate o `teto`. No vestiario
   * (intervalo) custa a metade; antes do apito e de graca. Postura e cartas nao custam.
   */
  // noIntervalo: fator do custo com o time parado no vestiario (item 16 do teste dos amigos, 2026-12-29: de graca, como antes do apito; era 0,5)
  // noIntervaloIA: a IA que le o duelo no vestiario continua pagando a metade (com a troca de graca para ela o
  // toque 4-2-3-1 deixava de perder para alguem no teste de todos contra todos)
  trocaDePlano: { pontos: 3, minutos: 10, teto: 6, noIntervalo: 0, noIntervaloIA: 0.5 },
  // Notas (item 17 do teste dos amigos, 2026-12-29): pelo que o jogador fez no jogo, de 4 a 10, media ~6,7.
  // Antes a chance perdida quase nao tirava nota e o meia que jogava bem sem gol ficava perto de 6.
  notas: { inicio: 6.55, minimo: 4, maximo: 10, defesa: 0.15, defesaPorXg: 1.2, chuteNoAlvo: 0.05, chuteFora: 0.05, chanceDesperdicada: 0.9, passeDecisivo: 0.1, duelo: 0.1, erroNaSaida: 0.12, drible: 0.08 },
  /**
   * Marcacao individual (Prancheta ao vivo). O marcado perde pontos em tudo (o marcador bom tira mais) e
   * recebe menos a bola; em troca o marcador deixa a zona dele (vale menos na defesa do setor) e cansa mais.
   * Dobrar tira mais do marcado e abre mais espaco para os outros. Chegar junto tira ainda mais, cansa e
   * machuca mais o marcado, mas o marcador faz mais faltas (e leva mais cartoes) nele.
   */
  marcacaoIndividual: {
    pontos: 4, dobrar: 3, chegarJunto: 2, referenciaMarcador: 65, qualidadeMin: 0.6, qualidadeMax: 1.3,
    bolaNoMarcado: 0.75, bolaNoMarcadoDobrado: 0.6, zonaDoMarcador: 0.5, zonaDobrada: 0.3,
    cansacoMarcador: 1.12, cansacoChegarJunto: 1.25, cansacoDoMarcado: 1.2,
    faltaChegarJunto: 1.8, cartaoChegarJunto: 1.25, lesaoDoMarcado: 1.6,
  },
  substituicoes: { maximo: 5, paradas: 3, extrasNaProrrogacao: 1 },
  ia: { limiteEnergia: 58 },
  gramadoPasse: [0, -3, -2, 0, 1, 2],
  gramadoFisico: [0, 2, 1, 0, 0, 0],
  /** Tapete (nivel 4+): so o dono, que conhece o campo, ganha o bonus de passe; campo ruim vale igual para os dois
   *  (revisao de 2026-12-25: com o dono sofrendo metade do campo ruim, o gramado 1 dava mais vantagem em casa que o 5). */
  gramadoCasa: { nivelTapete: 4, bomNoVisitante: 0 },
  clima: {
    chuva: { passe: -2, goleiro: -1 },
    chuvaPesada: { passe: -4, goleiro: -3 },
    neblina: { passe: -1, lancamento: -4 },
  },
} as const

const B = BALANCEAMENTO_MOTOR
const N = B.notas

/** Nome de uma peca lida do plano para a narracao ("Contra-ataque", "linha alta"...). */
function nomeDaPecaLida(p: PecaLida, v: string): string {
  if (p === 'estilo') return NOME_ESTILO[v as keyof typeof NOME_ESTILO] ?? v
  if (p === 'linha') return `linha ${(NOME_LINHA[v as keyof typeof NOME_LINHA] ?? v).toLowerCase()}`
  if (p === 'marcacao') return `marcação ${(NOME_MARCACAO[v as keyof typeof NOME_MARCACAO] ?? v).toLowerCase()}`
  return `foco ${(NOME_FOCO[v as keyof typeof NOME_FOCO] ?? v).toLowerCase()}`
}

// ---------------------------------------------------------------- estado interno

interface EmCampo {
  j: JogadorPartida
  time: Lado
  vaga: VagaFormacao
  fam: number
  energia: number
  forma: number
  amarelos: number
  expulso: boolean
  lesionado: boolean
  saiu: boolean
  entrouMinuto: number
  saiuMinuto: number | null
  nota: number
  gols: number
  assistencias: number
  finalizacoes: number
  defesas: number
  desarmes: number
}

export interface CartaAtiva {
  carta: CartaTatica
  ate: number
}

interface TimeVivo {
  base: TimePartida
  tatica: Tatica
  emCampo: EmCampo[]
  banco: JogadorPartida[]
  todos: Map<string, EmCampo>
  moral: number
  subsFeitas: number
  paradas: number
  paradaNoMinuto: number
  cartas: CartaAtiva[]
  cargasUsadas: [number, number]
  prelecao: Prelecao | null
  stats: Estatisticas
  /** Escolhas pendentes de penalti (comando do tecnico). */
  escolhaBatedor: EscolhaBatedor | null
  escolhaGoleiro: EscolhaGoleiro | null
  ordemPenaltis: string[] | null
  regrasUsadas: Set<number>
  /** Marcacao individual que este time faz num jogador do rival (so neste jogo). */
  marcacao: MarcacaoIndividual | null
  /** Apagao do Refletor: o que o tecnico escolheu (null = ainda nao escolheu). */
  escolhaApagao: EscolhaApagao | null
}

export type Fase =
  | 'pre_jogo'
  | 'primeiro_tempo'
  | 'intervalo'
  | 'segundo_tempo'
  | 'fim_tempo_normal'
  | 'prorrogacao_1'
  | 'intervalo_prorrogacao'
  | 'prorrogacao_2'
  | 'penaltis'
  | 'encerrada'

export interface PenaltiPendente {
  /** Time que vai bater. */
  time: Lado
  batedorId: string
  goleiroId: string
  /** Disputa por penaltis (true) ou penalti no jogo (false). */
  disputa: boolean
}

export interface EstadoVisivel {
  fase: Fase
  minuto: number
  acrescimo: number
  placar: [number, number]
  posse: Lado
  bola: Ponto
  disputa: Disputa | null
  penaltiPendente: PenaltiPendente | null
  /** Evento Aleatorio de Partida valendo agora (null = nenhum). */
  especial: EfeitoEspecialAoVivo | null
}

export interface Motor {
  /** Aplica um comando do tecnico. Retorna o motivo da recusa ou null se valeu. */
  aplicar(c: Comando): string | null
  /** Avanca um passo: um minuto de jogo, o intervalo, um penalti ou uma cobranca da disputa. */
  avancar(): Evento[]
  /** Roteiro do ultimo passo para a Transmissao (quem tocou, passou, driblou, chutou, na ordem). */
  roteiro(): readonly Acao[]
  estado(): EstadoVisivel
  terminou(): boolean
  /** Jogadores em campo (para o painel dos 11 e o campinho). */
  emCampo(time: Lado): ReadonlyArray<Readonly<EmCampoPublico>>
  banco(time: Lado): readonly JogadorPartida[]
  tatica(time: Lado): Tatica
  /** Os planos A, B e C da Prancheta com que o time entrou (para mostrar o dominio de cada um). */
  planos(time: Lado): readonly Tatica[]
  /** O que o auxiliar deste time ja leu do plano do rival (neblina tatica). */
  leituraDoRival(time: Lado): LeituraDoRival
  /** Time se reorganizando depois de trocar o plano: pontos a menos em tudo e ate que minuto (null = nada). */
  ajuste(time: Lado): { pontos: number; ate: number } | null
  /** Pontos em tudo pelo encaixe do plano na formacao e pelo treino do plano (estilo da casa). */
  planoDeJogo(time: Lado): { encaixe: number; treino: number }
  /** Treino (estilo da casa) com que o time entrou em campo (null = sem historico). */
  treino(time: Lado): TreinoTatico | null
  /** Capitao e batedores valendo agora (a Prancheta ao vivo muda so para este jogo). */
  batedores(time: Lado): Batedores
  /** Marcacao individual que o time faz agora (null = nenhuma). */
  marcacao(time: Lado): MarcacaoIndividual | null
  estatisticas(): [Estatisticas, Estatisticas]
  eventos(): readonly Evento[]
  cargasRestantes(time: Lado): number
  cartasAtivas(time: Lado): readonly CartaAtiva[]
  substituicoesRestantes(time: Lado): number
  /** Paradas que ainda restam com a bola rolando (o intervalo nao gasta parada). */
  paradasRestantes(time: Lado): number
  resultado(): ResultadoPartida
}

export interface EmCampoPublico {
  id: string
  nome: string
  posicao: Posicao
  vaga: VagaFormacao
  energia: number
  amarelos: number
  expulso: boolean
  lesionado: boolean
  nota: number
  gols: number
  familiaridade: number
  /** Jogador real: id na base real (a tela mostra o lado de campo). */
  realId: string | null
  /** Evento Churrasco: passou mal (icone de nausea). */
  enjoado: boolean
  /** Ponto do jogador no campo absoluto (para desenhar). */
  ponto: Ponto
}

// ---------------------------------------------------------------- utilidades

const limitar = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
const logit = (p: number) => Math.log(p / (1 - p))
const sigmoide = (x: number) => 1 / (1 + Math.exp(-x))

/** Probabilidade de o atacante vencer um duelo (base = chance com atributos iguais). */
export function chanceDuelo(ataque: number, defesa: number, base: number, k: number = B.k): number {
  return sigmoide(logit(base) + k * (ataque - defesa))
}
const decisivo = (ataque: number, defesa: number, base: number) => chanceDuelo(ataque, defesa, base, B.kDecisivo)

const ATRIBUTOS_FISICOS = new Set<AtributoVisivel>(['velocidade', 'aceleracao', 'resistencia', 'forcaFisica', 'impulsao', 'agilidade', 'equilibrio'])

/** Peso do jogador em cada setor, pela posicao da vaga no campinho (y: 0 = ataque, 100 = proprio gol). */
function pesoDefesa(v: VagaFormacao) {
  return v.posicao === 'GOL' ? 0 : limitar((v.y - 35) / 45, 0, 1)
}
function pesoMeio(v: VagaFormacao) {
  return v.posicao === 'GOL' ? 0 : Math.max(0, 1 - Math.abs(v.y - 48) / 30)
}
function pesoAtaque(v: VagaFormacao, t: Tatica) {
  if (v.posicao === 'GOL') return 0
  let p = limitar((60 - v.y) / 45, 0, 1)
  // Laterais e alas apoiam o ataque pelos lados (mais nas posturas ofensivas e no foco pelas pontas)
  if (Math.abs(v.x - 50) > 30 && v.y > 45) p += 0.25 + (t.foco === 'pontas' ? 0.15 : 0) + EFEITOS_TATICA.postura[t.postura].ataque * 0.02
  // A postura empurra o time para frente (ofensivo) ou para tras (retranca)
  return Math.max(0, p * (1 + EFEITOS_TATICA.postura[t.postura].ataque * 0.03))
}
const largura = (v: VagaFormacao) => Math.abs(v.x - 50) / 50

/** Referencias da formacao 4-4-2 (os outros esquemas ganham ou perdem gente em cada setor). */
const REF = (() => {
  const t = lerTatica({})
  const vs = FORMACOES['4-4-2']
  return {
    defesa: vs.reduce((s, v) => s + pesoDefesa(v), 0),
    meio: vs.reduce((s, v) => s + pesoMeio(v), 0),
    ataque: vs.reduce((s, v) => s + pesoAtaque(v, t), 0),
  }
})()

function sortearPonderado<T>(rng: Rng, itens: readonly T[], peso: (x: T) => number): T | null {
  let total = 0
  for (const i of itens) total += Math.max(0, peso(i))
  if (total <= 0) return null
  let alvo = rng.proximo() * total
  for (const i of itens) {
    alvo -= Math.max(0, peso(i))
    if (alvo < 0) return i
  }
  return itens[itens.length - 1]
}

/** Melhor forca do jogador numa posicao (melhor funcao) ja com a familiaridade. */
export function forcaNaVaga(j: JogadorPartida, posicao: Posicao): number {
  const melhor = Math.max(...FUNCOES_DA_POSICAO[posicao].map((f) => forcaNaFuncao(j.ficha, f)))
  return melhor * FATOR_FAMILIARIDADE[familiaridade(j.posicao, posicao, j.ficha)]
}

/**
 * Coloca os jogadores nas vagas de uma formacao (troca de esquema no meio do jogo): cada vaga, da
 * mais dificil de preencher para a mais facil, recebe quem rende mais nela.
 */
/** Arruma os jogadores nas vagas pela ordem escolhida na Prancheta; quem nao esta na ordem vai pela arrumacao automatica. */
export function realocarComOrdem<T extends JogadorPartida>(jogadores: readonly T[], vagas: readonly VagaFormacao[], ordem: readonly string[] | null | undefined): Array<{ jogador: T; vaga: VagaFormacao }> {
  if (!ordem || ordem.length !== vagas.length || jogadores.length !== vagas.length) return realocar(jogadores, vagas)
  const porId = new Map(jogadores.map((j) => [j.id, j]))
  const fixos: Array<{ jogador: T; vaga: VagaFormacao }> = []
  const livres: VagaFormacao[] = []
  ordem.forEach((id, i) => {
    const j = porId.get(id)
    if (j) {
      fixos.push({ jogador: j, vaga: vagas[i] })
      porId.delete(id)
    } else livres.push(vagas[i])
  })
  return [...fixos, ...realocar([...porId.values()], livres)]
}

export function realocar<T extends JogadorPartida>(jogadores: readonly T[], vagas: readonly VagaFormacao[]): Array<{ jogador: T; vaga: VagaFormacao }> {
  const livres = [...jogadores]
  const resultado: Array<{ jogador: T; vaga: VagaFormacao }> = []
  const ordem = vagas.map((v, i) => ({ v, i })).sort((a, b) => (a.v.posicao === 'GOL' ? -1 : 0) - (b.v.posicao === 'GOL' ? -1 : 0) || a.i - b.i)
  for (const { v } of ordem) {
    if (livres.length === 0) break
    let melhor = 0
    for (let k = 1; k < livres.length; k++) if (forcaNaVaga(livres[k], v.posicao) > forcaNaVaga(livres[melhor], v.posicao)) melhor = k
    resultado.push({ jogador: livres[melhor], vaga: v })
    livres.splice(melhor, 1)
  }
  return resultado
}

// ---------------------------------------------------------------- o motor

/** Chance de gol de um penalti no alvo (PSxG aproximado; o xG do penalti continua 0,76). */
const PSXG_PENALTI_NO_ALVO = 0.85
const tentativas0 = (): Tentativas => ({ tentativas: 0, acertos: 0 })
const corredor0 = (): Corredor => ({ tentativas: 0, acertos: 0, xg: 0 })
/** Copia funda: a fotografia de antes do lance (painel e Stats ao Vivo) nao pode mudar com o lance. */
const copiarStats = (e: Estatisticas): Estatisticas => ({
  ...e,
  corredores: [{ ...e.corredores[0] }, { ...e.corredores[1] }, { ...e.corredores[2] }],
  funil: { saida: { ...e.funil.saida }, meio: { ...e.funil.meio }, criacao: { ...e.funil.criacao }, contra: { ...e.funil.contra } },
  dribles: { ...e.dribles },
  enfiadas: { ...e.enfiadas },
  cruzamentos: { ...e.cruzamentos },
  xgOrigem: { ...e.xgOrigem },
})
/** Corredor da jogada pela vaga de quem leva a bola (x da prancheta: 0 = esquerda do time). */
const corredorDaVaga = (x: number): 0 | 1 | 2 => (x < 34 ? 0 : x > 66 ? 2 : 1)

export function criarMotor(times: [TimePartida, TimePartida], ctx: ContextoPartida): Motor {
  const rng = criarRng(hashSeed(ctx.seed, 'partida'))
  const rngTexto = criarRng(hashSeed(ctx.seed, 'narracao'))
  const rngPen = criarRng(hashSeed(ctx.seed, 'penaltis'))
  /** Forma A (o padrao): 2 minutos por passo. `passoMinutos: 1` e o ritmo antigo (jogos comecados antes dela). */
  const formaA = ctx.passoMinutos !== 1
  const acrescimos = (() => {
    const r = criarRng(hashSeed(ctx.seed, 'acrescimos'))
    return { primeiro: r.inteiro(1, 3), segundo: r.inteiro(2, 6), pr1: r.inteiro(0, 1), pr2: r.inteiro(1, 2) }
  })()

  const eventos: Evento[] = []
  /** Quadro "O que o Auxiliar fez": so anotacao, sem sorteio. */
  const feitoDoAuxiliar: [AcaoDoAuxiliar[], AcaoDoAuxiliar[]] = [[], []]
  const placar: [number, number] = [0, 0]
  // Transmissao: o roteiro so descreve o que o motor decidiu. Os detalhes so visuais (passes de
  // aproximacao, canto do chute) usam outra semente, entao gravar o roteiro nunca muda o jogo (R2).
  const rngV = criarRng(hashSeed(ctx.seed, 'transmissao'))
  let roteiro: Acao[] = []
  /** Acoes vindas de comandos entre um passo e outro (troca): entram no comeco do proximo passo. */
  let pendentes: Acao[] = []
  let noPasso = false
  let fase: Fase = 'pre_jogo'
  let minuto = 0
  let acrescimo = 0
  let posse: Lado = 0
  let bola: Ponto = { x: 50, y: 50 }
  /** Corredor da jogada em curso (Raio-X; so contagem). */
  let corredorAtual: 0 | 1 | 2 | null = null
  let penaltiPendente: (PenaltiPendente & { minuto: number }) | null = null
  let disputa: Disputa | null = null
  const lesoes: Array<{ jogadorId: string; rodadas: number }> = []

  const novaStats = (): Estatisticas => ({
    posseMinutos: 0, finalizacoes: 0, noAlvo: 0, faltas: 0, escanteios: 0, impedimentos: 0, amarelos: 0, vermelhos: 0, xg: 0, desarmes: 0, passes: 0,
    grandesChances: 0, defesas: 0, corredores: [corredor0(), corredor0(), corredor0()],
    funil: { saida: tentativas0(), meio: tentativas0(), criacao: tentativas0(), contra: tentativas0() },
    dribles: tentativas0(), enfiadas: tentativas0(), cruzamentos: tentativas0(), perdasPerigosas: 0, infiltracoes: 0,
    xgOrigem: { posicional: 0, transicao: 0, bolaParada: 0 }, psxgSofrido: 0,
  })

  const montarTime = (base: TimePartida, lado: Lado): TimeVivo => {
    const tatica = lerTatica(base.planos[0])
    const vagas = FORMACOES[tatica.formacao]
    const todos = new Map<string, EmCampo>()
    const emCampo = base.titulares.slice(0, 11).map((j, i): EmCampo => {
      const vaga = vagas[i]
      const p: EmCampo = {
        j, time: lado, vaga,
        fam: FATOR_FAMILIARIDADE[familiaridade(j.posicao, vaga.posicao, j.ficha)],
        energia: limitar(j.energia, 0, 100),
        forma: formaDoDia(ctx.seed, j.id, j.ficha.regularidade, j.tracos.includes('irregular')),
        amarelos: 0, expulso: false, lesionado: false, saiu: false, entrouMinuto: 0, saiuMinuto: null,
        nota: N.inicio, gols: 0, assistencias: 0, finalizacoes: 0, defesas: 0, desarmes: 0,
      }
      todos.set(j.id, p)
      return p
    })
    return {
      base, tatica, emCampo, banco: [...base.reservas], todos, moral: limitar(base.moral, 0, 100),
      subsFeitas: 0, paradas: 0, paradaNoMinuto: -1, cartas: [], cargasUsadas: [0, 0], prelecao: null, stats: novaStats(),
      escolhaBatedor: null, escolhaGoleiro: null, ordemPenaltis: null, regrasUsadas: new Set(), marcacao: null, escolhaApagao: null,
    }
  }
  const t: [TimeVivo, TimeVivo] = [montarTime(times[0], 0), montarTime(times[1], 1)]
  const outro = (l: Lado): Lado => (l === 0 ? 1 : 0)

  // ------------------------------------------------------------ plano de jogo (travas do counter)
  // Estilo da casa: o tecnico usa o treino salvo do clube; a IA treinou o proprio plano.
  const treinos = ([0, 1] as const).map((l) => times[l].treino ?? (times[l].controle === 'ia' ? treinoDaIA(t[l].tatica) : null))
  const pontosPlano: [number, number] = [0, 0]
  /** Pontos em tudo no 2o tempo pela prelecao do intervalo (certa ou errada para o placar). */
  const pontosPrelecao: [number, number] = [0, 0]
  const recalcularPlano = (l: Lado) => {
    pontosPlano[l] = encaixeDoPlano(t[l].tatica).pontos + pontosDoTreino(treinos[l], t[l].tatica)
  }
  recalcularPlano(0)
  recalcularPlano(1)
  /** Time se reorganizando depois de trocar o plano. */
  const ajuste: [{ pontos: number; ate: number } | null, { pontos: number; ate: number } | null] = [null, null]
  const ajusteAgora = (l: Lado) => {
    const a = ajuste[l]
    return a && minuto < a.ate ? a : null
  }
  /** Minuto em que cada peca do plano de cada time mudou pela ultima vez (a leitura do rival recomeca). */
  const mudouEm = ([0, 1] as const).map(() => Object.fromEntries(PECAS_LIDAS.map((p) => [p, 0])) as Record<PecaLida, number>)
  const ritmoLeitura = ([0, 1] as const).map((l) => {
    const xi = t[l].emCampo
    const decisao = xi.length ? xi.reduce((s2, p) => s2 + p.j.ficha.decisaoTatica, 0) / xi.length : 60
    return ritmoDeLeitura({ olheiro: times[l].arquetipo === 'olheiro', rivalTreinoSecreto: !!ctx.treinoSecreto?.[outro(l)], decisaoTaticaMedia: decisao })
  })
  /** O que o auxiliar do time `o` ja leu do plano do rival. */
  const leituraDoRival = (o: Lado): LeituraDoRival => {
    const r2 = outro(o)
    const tr = t[r2].tatica
    const pecas = Object.fromEntries(
      PECAS_LIDAS.map((p) => {
        const vendo = minuto - mudouEm[r2][p]
        const nivel = nivelDaLeitura(vendo, ritmoLeitura[o])
        const alvo = nivel === 'oculto' ? LEITURA.palpite : LEITURA.certeza
        return [p, { nivel, valor: nivel === 'oculto' ? null : tr[p], faltam: nivel === 'certeza' ? 0 : Math.max(1, Math.ceil(alvo * ritmoLeitura[o] - vendo)) }]
      }),
    ) as LeituraDoRival['pecas']
    return { formacao: tr.formacao, postura: tr.postura, pecas }
  }
  /** Pecas do plano rival que o auxiliar ainda nao confirmou. */
  const naoConfirmadas = (o: Lado): PecaLida[] => {
    const l2 = leituraDoRival(o)
    return PECAS_LIDAS.filter((p) => l2.pecas[p].nivel !== 'certeza')
  }
  const confirmadasAntes: [Set<PecaLida>, Set<PecaLida>] = [new Set(), new Set()]
  const ativos = (l: Lado) => t[l].emCampo.filter((p) => !p.expulso && !p.saiu && !p.lesionado)

  // ------------------------------------------------------------ evento aleatorio de partida
  // Festa e churrasco que o tecnico recusou nao acontecem em campo; apagao e caramelo vem sempre aceitos.
  const EV = EVENTOS_ESPECIAIS
  const especial = ctx.eventoEspecial?.aceito ? ctx.eventoEspecial : null
  // Gerador proprio: os sorteios do evento nao mexem no gerador do jogo antes do evento acontecer
  const rngEv = criarRng(hashSeed(ctx.seed, 'evento_especial', 'motor'))
  const enjoados = new Set<string>()
  let romarioId: string | null = null
  let intoxicou = false
  let apagao: { pendente: boolean; escolha: EscolhaApagao | null; ate: number } | null = null
  /** Cachorro em campo: o show (segundosNaTela) e dividido em trechos, 1 por minuto, com o relogio correndo. */
  let caramelo: { ate: number; trecho: number } | null = null
  let bencaoRestante = 0
  /** O time do tecnico decidiu pressionar no escuro e o apagao ainda dura. */
  const pressionandoNoEscuro = (l: Lado) => !!apagao && !apagao.pendente && apagao.escolha === 'pressionar' && minuto <= apagao.ate && especial?.lado === l
  /** O tecnico mandou esfriar: o rival dele fica sem os bonus de ataque enquanto dura o escuro. */
  const ataqueApagado = (l: Lado) => !!apagao && !apagao.pendente && apagao.escolha === 'esfriar' && minuto <= apagao.ate && especial !== null && especial.lado !== l
  const escuro = () => !!apagao && (apagao.pendente || minuto <= apagao.ate)
  const carameloEmCampo = () => !!caramelo && minuto <= caramelo.ate

  // ------------------------------------------------------------ marcacao individual
  const MI = B.marcacaoIndividual
  /** Marcacao do time l que ainda vale (o marcado e ao menos um marcador em campo). */
  const marcacaoValendo = (l: Lado): { alvo: EmCampo; marcadores: EmCampo[]; chegarJunto: boolean } | null => {
    const m = t[l].marcacao
    if (!m) return null
    const alvo = ativos(outro(l)).find((p) => p.j.id === m.alvoId)
    const marcadores = ativos(l).filter((p) => m.marcadores.includes(p.j.id))
    if (!alvo || marcadores.length === 0) return null
    return { alvo, marcadores, chegarJunto: m.chegarJunto }
  }
  /** Quem marca este jogador de perto (marcacao do rival nele), ou null. */
  const marcadoPor = (p: EmCampo) => {
    const m = marcacaoValendo(outro(p.time))
    return m && m.alvo === p ? m : null
  }
  /** Pontos que o marcado perde em tudo: depende de quem marca (Marcacao e Desarme), de dobrar e de chegar junto. */
  const perdaDoMarcado = (m: { marcadores: EmCampo[]; chegarJunto: boolean }): number => {
    const melhor = Math.max(...m.marcadores.map((p) => (p.j.ficha.marcacao + p.j.ficha.desarme) / 2))
    const qualidade = limitar(melhor / MI.referenciaMarcador, MI.qualidadeMin, MI.qualidadeMax)
    return MI.pontos * qualidade + (m.marcadores.length > 1 ? MI.dobrar : 0) + (m.chegarJunto ? MI.chegarJunto : 0)
  }
  const ehMarcador = (p: EmCampo) => marcacaoValendo(p.time)?.marcadores.includes(p) ?? false
  const goleiro = (l: Lado): EmCampo => {
    const a = ativos(l)
    return a.find((p) => p.vaga.posicao === 'GOL') ?? a[0] ?? t[l].emCampo[0]
  }
  const metade = (): 0 | 1 => (fase === 'primeiro_tempo' || fase === 'pre_jogo' || fase === 'prorrogacao_1' ? 0 : 1)
  const cartaAtiva = (l: Lado, c: CartaTatica) => t[l].cartas.some((x) => x.carta === c && x.ate >= minuto) && !((c === 'blitz' || c === 'chuveirinho') && ataqueApagado(l))

  // ------------------------------------------------------------ roteiro da transmissao

  /** Quem esta com a bola no roteiro (null = bola parada, solta ou fora). */
  let portadorVisual: EmCampo | null = null
  /** Reinicio que a proxima jogada precisa mostrar antes (saida depois do gol, tiro de meta). */
  let reinicio: { tipo: 'saida' | 'tiro_de_meta'; time: Lado } | null = null
  const gravar = (a: Acao) => {
    ;(noPasso ? roteiro : pendentes).push(a)
  }
  const segura = (p: EmCampo | null) => {
    portadorVisual = p
  }
  const tocar = (de: EmCampo, para: EmCampo, ponto: Ponto = pontoDe(para), alto = false) => {
    if (de !== para) gravar({ a: 'passe', de: de.j.id, para: para.j.id, ponto, alto })
    segura(para)
  }
  const conduzir = (p: EmCampo, ponto: Ponto, marcador: EmCampo | null) => {
    gravar({ a: 'conduz', jogadorId: p.j.id, ponto, marcadorId: marcador?.j.id ?? null })
    segura(p)
  }
  const desarmeVisual = (quem: EmCampo, vitima: EmCampo) => {
    gravar({ a: 'desarme', jogadorId: quem.j.id, vitimaId: vitima.j.id })
    segura(quem)
  }
  const corte = (quem: EmCampo) => {
    gravar({ a: 'corte', jogadorId: quem.j.id })
    segura(null)
  }
  /** Sorteio so visual entre os jogadores do time (nao usa o sorteio do jogo). */
  const visual = (l: Lado, filtro: (p: EmCampo) => boolean): EmCampo => {
    const a = ativos(l)
    const lista = a.filter(filtro)
    const base = lista.length ? lista : a
    return base[rngV.inteiro(0, base.length - 1)] ?? t[l].emCampo[0]
  }
  const atrasNoTime = (p: EmCampo) => p.vaga.posicao !== 'GOL' && (pesoDefesa(p.vaga) > 0.5 || pesoMeio(p.vaga) > 0.7)
  /** Mais avancado do time (quem da a saida). */
  const maisAvancado = (l: Lado) => ativos(l).filter((p) => p.vaga.posicao !== 'GOL').reduce<EmCampo | null>((m, p) => (!m || p.vaga.y < m.vaga.y ? p : m), null) ?? goleiro(l)

  /**
   * Comeco visual de cada jogada: mostra o reinicio pendente (saida, tiro de meta) e como a bola chega
   * ao time que ganhou a posse neste minuto (troca de passes atras, bote ou bola recuperada).
   */
  const abrirJogada = (l: Lado): EmCampo => {
    if (reinicio) {
      const r = reinicio
      reinicio = null
      const batedor = r.tipo === 'saida' ? maisAvancado(r.time) : goleiro(r.time)
      const ponto = r.tipo === 'saida' ? { x: 50, y: 50 } : pontoAtaque(outro(r.time), 50, 95)
      gravar({ a: 'bola_parada', tipo: r.tipo, time: r.time, batedorId: batedor.j.id, ponto })
      segura(batedor)
      if (r.tipo === 'saida') tocar(batedor, visual(r.time, (p) => pesoMeio(p.vaga) > 0.6 && p !== batedor))
      else if (r.time !== l) corte(batedor)
    }
    const dono = portadorVisual && !portadorVisual.saiu && !portadorVisual.expulso && !portadorVisual.lesionado ? portadorVisual : null
    if (dono && dono.time === l) return dono
    const novo = visual(l, atrasNoTime)
    if (dono && dono.vaga.posicao !== 'GOL') desarmeVisual(novo, dono)
    else {
      if (dono) corte(dono)
      gravar({ a: 'domina', jogadorId: novo.j.id, ponto: pontoDe(novo) })
      segura(novo)
    }
    return novo
  }

  /** Onde a bola cruza a linha do gol (x na largura do campo, z = altura em metros). */
  const destinoChute = (resultado: ResultadoChute, cabeca: boolean): { x: number; z: number } => {
    const lado = rngV.chance(0.5) ? -1 : 1
    const alturaNoGol = cabeca ? 0.4 + rngV.proximo() * 1.8 : rngV.proximo() < 0.6 ? 0.15 + rngV.proximo() * 0.6 : 0.8 + rngV.proximo() * 1.4
    if (resultado === 'gol' || resultado === 'defesa') return { x: 50 + lado * rngV.proximo() * 4.6, z: alturaNoGol }
    if (resultado === 'trave') return { x: 50 + lado * 5.4, z: alturaNoGol }
    if (resultado === 'travessao') return { x: 50 + lado * rngV.proximo() * 4, z: 2.44 }
    if (resultado === 'fora') return rngV.chance(0.55) ? { x: 50 + lado * (6.2 + rngV.proximo() * 7), z: alturaNoGol * 0.6 } : { x: 50 + lado * rngV.proximo() * 5, z: 2.7 + rngV.proximo() * 2.5 }
    return { x: 50, z: 0.3 }
  }
  const gravarChute = (atirador: EmCampo, l: Lado, cabeca: boolean, resultado: ResultadoChute, bloqueador: EmCampo | null = null, destino = destinoChute(resultado, cabeca), mergulhoX?: number) => {
    gravar({ a: 'chute', jogadorId: atirador.j.id, goleiroId: goleiro(outro(l)).j.id, cabeca, resultado, destino, bloqueadorId: bloqueador?.j.id ?? null, ...(mergulhoX === undefined ? {} : { mergulhoX }) })
    if (resultado === 'defesa') segura(goleiro(outro(l)))
    else if (resultado === 'bloqueio') segura(null)
    else {
      segura(null)
      if (resultado !== 'gol') reinicio = { tipo: 'tiro_de_meta', time: outro(l) }
    }
  }
  /** Canto do penalti (visto de tras do batedor) no gol que ele ataca. */
  const destinoPenalti = (l: Lado, zona: Zona, r: ResultadoCobranca): { x: number; z: number } => {
    const lado = (zona.startsWith('esq') ? -1 : zona.startsWith('dir') ? 1 : 0) * (l === 0 ? 1 : -1)
    const z = zona === 'centro' ? 1 : zona.endsWith('alta') ? 1.9 : 0.3
    if (r === 'fora') return { x: 50 + (lado || 1) * 6.5, z: z + (zona.endsWith('alta') ? 1.2 : 0) }
    if (r === 'trave') return { x: 50 + (lado || 1) * 5.4, z }
    if (r === 'travessao') return { x: 50 + lado * 3, z: 2.44 }
    return { x: 50 + lado * 3.8, z }
  }
  /** Canto em que o goleiro pulou (a zona dele tambem e vista de tras do batedor). */
  const mergulhoPenalti = (l: Lado, zona: Zona): number => 50 + (zona.startsWith('esq') ? -1 : zona.startsWith('dir') ? 1 : 0) * (l === 0 ? 1 : -1) * 3.8

  /** Ponto absoluto (mandante ataca para y = 100). */
  const pontoDe = (p: EmCampo): Ponto => (p.time === 0 ? { x: p.vaga.x, y: 100 - p.vaga.y } : { x: 100 - p.vaga.x, y: p.vaga.y })
  const pontoAtaque = (l: Lado, xRel: number, yRel: number): Ponto => (l === 0 ? { x: xRel, y: yRel } : { x: 100 - xRel, y: 100 - yRel })

  // Bonus do time em pontos de atributo (moral, entrosamento, mando, prelecao)
  const bonusTime = (l: Lado): number => {
    const tv = t[l]
    let b = ((tv.moral - 70) / 10) * B.moral.pontosPorDez + ((tv.base.entrosamento - 50) / 10) * B.entrosamento.pontosPorDez
    if (l === 0 && !ataqueApagado(l)) b += ctx.bonusMandante * 65
    if (metade() === 1) b += pontosPrelecao[l]
    b += pontosCapitao(l)
    b += pontosPlano[l]
    const aj = ajusteAgora(l)
    if (aj) b -= aj.pontos
    return b
  }

  /**
   * Capitao em campo: o escolhido na Prancheta; se nao escolheu (ou ele saiu), quem tem mais Lideranca entre os
   * que estao em campo (vale para a IA tambem). Revisao de 2026-12-25: antes so o escolhido contava e a IA nao tinha.
   */
  const capitaoEmCampo = (l: Lado): EmCampo | null => {
    const em = ativos(l)
    const escolhido = em.find((p) => p.j.id === t[l].base.batedores.capitao)
    if (escolhido) return escolhido
    return em.reduce<EmCampo | null>((m, p) => (!m || p.j.ficha.lideranca > m.j.ficha.lideranca ? p : m), null)
  }
  /** Lideranca do capitao em pontos em tudo: +1 a cada 20 acima de 60 (teto +1,5). */
  const pontosCapitao = (l: Lado): number => {
    const cap = capitaoEmCampo(l)
    if (!cap) return 0
    const C = B.capitao
    return limitar(((cap.j.ficha.lideranca - C.bonusAPartirDe) / 20) * C.pontosPorVinte, 0, C.teto)
  }

  /** Atributo efetivo do jogador agora (0-100+). */
  const at = (p: EmCampo, a: AtributoVisivel): number => {
    const base = p.j.ficha[a] * p.fam
    const fator = ATRIBUTOS_FISICOS.has(a) ? 1 - (100 - p.energia) * B.energia.fisico : 1 - (100 - p.energia) * B.energia.tecnico
    let v = base * fator + p.forma * PONTOS_POR_FORMA + bonusTime(p.time)
    if (p.j.tracos.includes('copero')) {
      if (ctx.importancia !== 'normal') v += B.copero.grande
      else if (ctx.naZonaDeRebaixamento[outro(p.time)]) v += B.copero.contraZona
    }
    if (ctx.importancia !== 'normal') v += (p.j.ficha.jogosGrandes - 50) / 10
    if (ATRIBUTOS_FISICOS.has(a)) v += efeitoDoGramado(B.gramadoFisico[ctx.gramado] ?? 0, p.time)
    // Ritual Bicho Dobrado: o elenco voa no 1o tempo
    if (ctx.bichoDobrado?.[p.time] && BICHO_DOBRADO.atributos.includes(a)) v *= 1 + BICHO_DOBRADO.bonus
    // Ritual Caldeirao Lotado: a torcida engole o visitante no 1o tempo
    if (ctx.caldeirao && p.time === 1 && metade() === 0) v -= CALDEIRAO.pontos
    // Anular craque: o melhor do rival fica marcado de perto
    if (cartaAtiva(outro(p.time), 'anular_craque') && craqueAnulado[outro(p.time)] === p.j.id) v -= B.carta.anular
    // Marcacao individual: o marcado joga com alguem colado nele o jogo todo
    const m = marcadoPor(p)
    if (m) v -= perdaDoMarcado(m)
    // Apagao: pressao no escuro dobra marcacao e desarme
    if ((a === 'marcacao' || a === 'desarme') && pressionandoNoEscuro(p.time)) v *= EV.apagao.pressionar.fator
    // Modo Romario 94: o centroavante passeia (mas na area e fatal: ver finalizar)
    if (p.j.id === romarioId && (a === 'velocidade' || a === 'aceleracao' || a === 'agilidade' || a === 'resistencia')) v *= EV.churrasco.romario.lentidao
    if (p.j.id === romarioId && (a === 'finalizacao' || a === 'compostura')) v = Math.max(v, EV.churrasco.romario.finalizacao)
    return v
  }
  const craqueAnulado: [string | null, string | null] = [null, null]

  const climaPasse = () => {
    const c = ctx.clima.tempo
    return c === 'chuva' ? B.clima.chuva.passe : c === 'chuvaPesada' ? B.clima.chuvaPesada.passe : c === 'neblina' ? B.clima.neblina.passe : 0
  }
  const climaGoleiro = () => (ctx.clima.tempo === 'chuva' ? B.clima.chuva.goleiro : ctx.clima.tempo === 'chuvaPesada' ? B.clima.chuvaPesada.goleiro : 0)
  /**
   * Gramado: o mandante conhece o proprio campo (revisao de 2026-12-25; antes valia igual para os dois).
   * Gramado ruim tira so metade do passe do dono da casa; tapete da o bonus cheio a ele e metade ao visitante.
   * Em campo neutro (final da Copa) vale igual.
   */
  const efeitoDoGramado = (valor: number, time: Lado) => {
    if (ctx.bonusMandante === 0 || valor <= 0 || time === 0 || ctx.gramado < B.gramadoCasa.nivelTapete) return valor
    return valor * B.gramadoCasa.bomNoVisitante
  }
  const gramadoPasse = (p: EmCampo) => efeitoDoGramado(B.gramadoPasse[ctx.gramado] ?? 0, p.time)
  /** Toque curto na chuva: o time de posse sofre mais que quem joga direto. */
  const chuvaNaPosse = (l: Lado) => (t[l].tatica.estilo !== 'posse' ? 0 : ctx.clima.tempo === 'chuvaPesada' ? -5 : ctx.clima.tempo === 'chuva' ? -2 : 0)

  // Composicoes de atributos (cada uma e uma media ponderada de atributos efetivos)
  // Decisao Tatica (escolher a hora de tocar e de segurar) entra na construcao e na cobertura; Raca
  // (brigar por cada bola) entra na pressao e no desarme
  const construir = (p: EmCampo) => 0.25 * at(p, 'passeCurto') + 0.15 * at(p, 'dominio') + 0.15 * at(p, 'compostura') + 0.15 * at(p, 'visaoDeJogo') + 0.1 * at(p, 'tecnica') + 0.1 * at(p, 'decisaoTatica') + 0.1 * at(p, 'trabalhoEmEquipe') + climaPasse() + gramadoPasse(p)
  const pressionar = (p: EmCampo) => 0.3 * at(p, 'desarme') + 0.2 * at(p, 'antecipacao') + 0.2 * at(p, 'aceleracao') + 0.1 * at(p, 'agressividade') + 0.1 * at(p, 'trabalhoEmEquipe') + 0.1 * at(p, 'raca')
  const passar = (p: EmCampo) => 0.35 * at(p, 'passeCurto') + 0.3 * at(p, 'visaoDeJogo') + 0.2 * at(p, 'passeLongo') + 0.15 * at(p, 'tecnica') + climaPasse() + gramadoPasse(p)
  const driblar = (p: EmCampo) => 0.4 * at(p, 'drible') + 0.2 * at(p, 'aceleracao') + 0.15 * at(p, 'agilidade') + 0.15 * at(p, 'dominio') + 0.1 * at(p, 'equilibrio') + gramadoPasse(p)
  const bloquear = (p: EmCampo) => 0.25 * at(p, 'marcacao') + 0.15 * at(p, 'posicionamento') + 0.2 * at(p, 'desarme') + 0.1 * at(p, 'antecipacao') + 0.1 * at(p, 'concentracao') + 0.1 * at(p, 'decisaoTatica') + 0.1 * at(p, 'trabalhoEmEquipe')
  // Agressividade: chega mais forte no bote (ganha mais desarmes), mas faz mais faltas (revisao de 2026-12-25)
  const desarmar = (p: EmCampo) => 0.3 * at(p, 'desarme') + 0.15 * at(p, 'velocidade') + 0.15 * at(p, 'agilidade') + 0.1 * at(p, 'antecipacao') + 0.1 * at(p, 'forcaFisica') + 0.05 * at(p, 'raca') + 0.15 * at(p, 'agressividade')
  const cruzar = (p: EmCampo) => 0.6 * at(p, 'cruzamento') + 0.2 * at(p, 'tecnica') + 0.2 * at(p, 'visaoDeJogo') + climaPasse()
  const aereoAtk = (p: EmCampo) => 0.45 * at(p, 'cabeceio') + 0.3 * at(p, 'impulsao') + 0.15 * at(p, 'forcaFisica') + 0.1 * at(p, 'posicionamento')
  const aereoDef = (p: EmCampo) => 0.4 * at(p, 'cabeceio') + 0.25 * at(p, 'impulsao') + 0.2 * at(p, 'forcaFisica') + 0.15 * at(p, 'posicionamento')
  const arrancar = (p: EmCampo) => 0.45 * at(p, 'velocidade') + 0.3 * at(p, 'aceleracao') + 0.15 * at(p, 'dominio') + 0.1 * at(p, 'antecipacao')
  const cobrir = (p: EmCampo) => 0.35 * at(p, 'velocidade') + 0.25 * at(p, 'aceleracao') + 0.25 * at(p, 'antecipacao') + 0.15 * at(p, 'posicionamento')
  const lancar = (p: EmCampo) => 0.6 * at(p, 'passeLongo') + 0.2 * at(p, 'visaoDeJogo') + 0.2 * at(p, 'tecnica') + (ctx.clima.tempo === 'neblina' ? B.clima.neblina.lancamento : 0)
  const finalizar = (p: EmCampo, tipo: TipoChute) => {
    if (tipo === 'cabeca') return 0.6 * at(p, 'cabeceio') + 0.2 * at(p, 'forcaFisica') + 0.2 * at(p, 'posicionamento')
    if (tipo === 'longe' || tipo === 'falta') {
      const principal = tipo === 'falta' ? at(p, 'cobrancaDeFalta') : at(p, 'chuteDeLonge')
      return 0.6 * principal + 0.2 * at(p, 'tecnica') + 0.2 * at(p, 'compostura')
    }
    // Modo Romario 94: dentro da area a finalizacao e a frieza vao ao maximo
    if (p.j.id === romarioId) return 0.75 * EV.churrasco.romario.finalizacao + 0.15 * at(p, 'tecnica') + 0.1 * at(p, 'equilibrio')
    return 0.5 * at(p, 'finalizacao') + 0.25 * at(p, 'compostura') + 0.15 * at(p, 'tecnica') + 0.1 * at(p, 'equilibrio')
  }
  const defender = (g: EmCampo, tipo: TipoChute) => {
    const c = climaGoleiro()
    if (tipo === 'cabeca' || tipo === 'escanteio') return 0.35 * at(g, 'reflexos') + 0.3 * at(g, 'jogoAereo') + 0.2 * at(g, 'colocacao') + 0.15 * at(g, 'impulsao') + c
    if (tipo === 'longe' || tipo === 'falta') return 0.35 * at(g, 'colocacao') + 0.35 * at(g, 'reflexos') + 0.3 * at(g, 'encaixe') + c
    if (tipo === 'enfiada' || tipo === 'contra') return 0.4 * at(g, 'saidaDoGol') + 0.3 * at(g, 'reflexos') + 0.3 * at(g, 'agilidade') + c
    return 0.4 * at(g, 'reflexos') + 0.3 * at(g, 'colocacao') + 0.15 * at(g, 'agilidade') + 0.15 * at(g, 'encaixe') + c
  }

  // Forca de setor (media ponderada + quantidade de gente no setor)
  const setor = (l: Lado, peso: (v: VagaFormacao) => number, valor: (p: EmCampo) => number, ref: number) => {
    let soma = 0
    let pesos = 0
    for (const p of ativos(l)) {
      const w = peso(p.vaga)
      soma += w * valor(p)
      pesos += w
    }
    if (pesos === 0) return 30
    return soma / pesos + 3 * (pesos - ref)
  }
  const forcaMeio = (l: Lado) => setor(l, pesoMeio, construir, REF.meio)
  const numeros = (l: Lado, atacando: boolean) =>
    ativos(l).reduce((s, p) => s + (atacando ? pesoAtaque(p.vaga, t[l].tatica) : pesoDefesa(p.vaga) * (1 + postura(l).defesa * 0.03) * (ehMarcador(p) ? ((marcacaoValendo(l)?.marcadores.length ?? 1) > 1 ? MI.zonaDobrada : MI.zonaDoMarcador) : 1)), 0)
  /** Vantagem do ataque pelos numeros: mais gente atacando que defendendo. */
  const superioridade = (atk: Lado) => {
    const v = 2 * (numeros(atk, true) - REF.ataque) - 2 * (numeros(outro(atk), false) - REF.defesa)
    return ataqueApagado(atk) ? Math.min(0, v) : v
  }

  const postura = (l: Lado) => {
    const p = EFEITOS_TATICA.postura[t[l].tatica.postura]
    // Apagao, esfriar: o rival perde os bonus de ataque e ainda joga travado (-6, como um time recuado sem a defesa extra)
    if (ataqueApagado(l)) return { ...p, ataque: Math.min(p.ataque, 0) + EV.apagao.esfriar.ataqueRival }
    // Retranca: a concentracao cai no fim e o ferrolho abre
    if (p.quedaNoFim > 0 && minuto >= 70) return { ...p, defesa: p.defesa - p.quedaNoFim }
    return p
  }
  const marcacao = (l: Lado) => EFEITOS_TATICA.marcacao[t[l].tatica.marcacao]
  /** Duelo tatico (pedra, papel e tesoura): pontos do plano de quem ataca contra o plano de quem defende. */
  /** Impulso das cartas de grito nos duelos do ataque (Blitz e Chuveirinho empurram; Blitz do rival expoe). */
  const impulsoDaCarta = (l: Lado) =>
    (cartaAtiva(l, 'blitz') ? B.carta.blitzAtaque : 0) + (cartaAtiva(outro(l), 'blitz') ? B.carta.blitzExposto : 0) + (cartaAtiva(l, 'chuveirinho') ? B.carta.chuveirinhoAtaque : 0)
  const confronto = (l: Lado) => vantagemNoConfronto(t[l].tatica, t[outro(l)].tatica, !formaA) + impulsoDaCarta(l)
  /** Na transicao (contra-ataque e bola longa) o duelo tatico pesa mais na Forma A, que tem metade dos lances. */
  const confrontoNaTransicao = (l: Lado) => vantagemNoConfronto(t[l].tatica, t[outro(l)].tatica, !formaA) * (formaA ? B.formaA.confronto : 1) + impulsoDaCarta(l)
  const linha = (l: Lado) => EFEITOS_TATICA.linha[t[l].tatica.linha]
  const estilo = (l: Lado) => EFEITOS_TATICA.estilo[t[l].tatica.estilo]
  /** Instrucao do setor (item 14a): so vale com alguem do setor em campo. */
  const instr = (l: Lado, setor: SetorDaInstrucao): EfeitoDaInstrucao | null => {
    const i = instrucoesDe(t[l].tatica)[setor]
    if (i === 'normal') return null
    return ativos(l).some((p) => p.vaga.posicao === POSICAO_DO_SETOR[setor]) ? EFEITOS_INSTRUCAO[setor][i] : null
  }
  const instrSoma = (l: Lado, campo: 'progressao' | 'defesaMeio' | 'area' | 'saida' | 'costas', semLaterais = false) =>
    (semLaterais ? 0 : instr(l, 'laterais')?.[campo] ?? 0) + (instr(l, 'volantes')?.[campo] ?? 0) + (instr(l, 'atacantes')?.[campo] ?? 0)
  const raca = (l: Lado) => (metade() === 1 && t[l].prelecao === 'cobrar_raca' && !ataqueApagado(l) ? 2 : 0)

  /** O marcado de perto recebe menos a bola (o time procura quem esta livre). */
  const fatorMarcado = (p: EmCampo) => {
    const m = marcadoPor(p)
    const mi = !m ? 1 : m.marcadores.length > 1 ? MI.bolaNoMarcadoDobrado : MI.bolaNoMarcado
    // Carta Anular Craque do rival: o craque tambem recebe menos a bola
    const anulado = cartaAtiva(outro(p.time), 'anular_craque') && craqueAnulado[outro(p.time)] === p.j.id
    return mi * (anulado ? 1 - B.carta.anularBola : 1)
  }
  const escolherPortador = (l: Lado, peso: (p: EmCampo) => number) => sortearPonderado(rng, ativos(l).filter((p) => p.vaga.posicao !== 'GOL'), (p) => peso(p) * fatorMarcado(p))
  /** Marcador do rival mais perto do portador (lados espelhados) e com o peso do setor. */
  const escolherMarcador = (l: Lado, portador: EmCampo, peso: (v: VagaFormacao) => number) => {
    // Na marcacao individual quem chega no marcado e o marcador dele
    const m = marcacaoValendo(l)
    if (m && m.alvo === portador) return sortearPonderado(rng, m.marcadores, () => 1) ?? m.marcadores[0]
    const alvoX = 100 - portador.vaga.x
    return sortearPonderado(rng, ativos(l).filter((p) => p.vaga.posicao !== 'GOL'), (p) => peso(p.vaga) * (1.2 - Math.abs(p.vaga.x - alvoX) / 100)) ?? goleiro(l)
  }

  const evento = (tipo: TipoEvento, time: Lado | null, texto: string, jogador: EmCampo | null = null, outroJ: EmCampo | null = null, pt: Ponto = bola): Evento => {
    const e: Evento = { minuto, acrescimo, tipo, time, jogadorId: jogador?.j.id ?? null, outroId: outroJ?.j.id ?? null, texto, bola: pt }
    if (noPasso) e.acao = roteiro.length
    eventos.push(e)
    bola = pt
    return e
  }
  const nomes = (extra: Record<string, string> = {}) => ({ placar: `${t[0].base.sigla} ${placar[0]} x ${placar[1]} ${t[1].base.sigla}`, ...extra })
  const dizer = (frase: Frase, extra: Record<string, string>) => narrar(rngTexto, frase, nomes(extra))

  // ------------------------------------------------------------ eventos do jogo

  const registrarGol = (l: Lado, autor: EmCampo, assist: EmCampo | null, frase: Frase, pt: Ponto): Evento => {
    placar[l]++
    autor.gols++
    autor.nota += 1.1
    if (assist && assist !== autor) {
      assist.assistencias++
      assist.nota += 0.6
    }
    const g = goleiro(outro(l))
    g.nota -= 0.35
    for (const p of ativos(outro(l))) if (pesoDefesa(p.vaga) > 0.6) p.nota -= 0.12
    t[l].moral = limitar(t[l].moral + B.moral.gol, 0, 100)
    // Lider de Vestiario ou um Capitao de lideranca alta em campo seguram a moral
    const cap = capitaoEmCampo(outro(l))
    const temLider = ativos(outro(l)).some((p) => p.j.tracos.includes('lider')) || (cap !== null && cap.j.ficha.lideranca >= B.capitao.lideranca)
    t[outro(l)].moral = limitar(t[outro(l)].moral - B.moral.golSofrido * (temLider ? 0.5 : 1), 0, 100)
    const e = evento('gol', l, dizer(frase, { jogador: autor.j.nome, outro: assist?.j.nome ?? '', time: t[l].base.nome }), autor, assist, pt)
    if (frase === 'golPenalti') e.resultadoCobranca = 'gol'
    gravar({ a: 'gol', time: l, autorId: autor.j.id })
    reinicio = { tipo: 'saida', time: outro(l) }
    segura(null)
    return e
  }

  type TipoChute = 'area' | 'cabeca' | 'longe' | 'enfiada' | 'contra' | 'drible' | 'falta' | 'escanteio' | 'rebote' | 'roubada'

  const finalizacao = (l: Lado, atirador: EmCampo, assist: EmCampo | null, tipo: TipoChute, xgDoLance: number) => {
    // Forma A: metade dos lances, entao cada chute vale mais (gols por jogo como no ritmo antigo)
    const xgBase = formaA ? xgDoLance * B.formaA.xg : xgDoLance
    const st = t[l].stats
    const g = goleiro(outro(l))
    const longe = tipo === 'longe' || tipo === 'falta'
    const pt = pontoAtaque(l, 30 + rng.proximo() * 40, longe ? 72 + rng.proximo() * 6 : 84 + rng.proximo() * 10)
    atirador.finalizacoes++
    st.finalizacoes++
    const cabeca = tipo === 'cabeca' || tipo === 'escanteio'
    // Bloqueio da zaga (falta direta nao tem bloqueio)
    if (tipo !== 'falta' && tipo !== 'enfiada' && tipo !== 'contra' && rng.chance(longe ? B.bloqueio.longe : B.bloqueio.area)) {
      atirador.nota -= 0.03
      gravarChute(atirador, l, cabeca, 'bloqueio', visual(outro(l), (p) => pesoDefesa(p.vaga) > 0.5 && p.vaga.posicao !== 'GOL'))
      evento('bloqueio', l, dizer('bloqueio', { jogador: atirador.j.nome }), atirador, null, pt)
      if (rng.chance(B.escanteio.aposBloqueio)) escanteio(l)
      return
    }
    const q = finalizar(atirador, tipo === 'escanteio' ? 'cabeca' : tipo)
    const dg = defender(g, tipo === 'escanteio' ? 'cabeca' : tipo)
    const xg = limitar(xgBase * Math.exp((q - dg) / B.escalaFinalizacao), 0.01, 0.92)
    st.xg += xg
    const noAlvo = limitar(B.noAlvoBase + (q - 65) * 0.006, 0.2, 0.85)
    // Raio-X (so contagem): grande chance, origem do xG, corredor e o PSxG (chance de gol do chute no alvo)
    if (xg >= 0.3) st.grandesChances++
    const origem = tipo === 'contra' || tipo === 'roubada' ? 'transicao' : tipo === 'falta' || tipo === 'escanteio' ? 'bolaParada' : 'posicional'
    st.xgOrigem[origem] += xg
    if (corredorAtual !== null && origem !== 'bolaParada') st.corredores[corredorAtual].xg += xg
    const psxg = xg / Math.max(noAlvo, xg + 0.05)
    const s = rng.proximo()
    const frase: Frase = tipo === 'cabeca' || tipo === 'escanteio' ? 'golCabeca' : longe ? (tipo === 'falta' ? 'golFalta' : 'golLonge') : tipo === 'contra' ? 'golContra' : assist ? 'golAssist' : 'gol'
    // Bencao do Caramelo: a trave do tecnico segura as proximas bolas do rival que seriam gol
    if (s < xg && bencaoRestante > 0 && especial && l !== especial.lado) {
      bencaoRestante--
      atirador.nota -= 0.05
      gravarChute(atirador, l, cabeca, rngV.chance(0.3) ? 'travessao' : 'trave')
      const fimDaBencao = bencaoRestante === 0 ? 'Foi a última: a poça secou e a sorte acabou.' : `Ainda ${bencaoRestante === 1 ? 'resta 1 bola salva' : `restam ${bencaoRestante} bolas salvas`} pela Bênção.`
      const trave = evento('trave', l, `Na trave! ${atirador.j.nome} já comemorava, mas a bola explode na trave abençoada pelo caramelo e volta para o campo. ${fimDaBencao}`, atirador, null, pt)
      trave.especial = 'bencao_trave'
      trave.bencaoRestante = bencaoRestante
      return
    }
    if (s < xg) {
      st.noAlvo++
      t[outro(l)].stats.psxgSofrido += psxg
      gravarChute(atirador, l, cabeca, 'gol')
      registrarGol(l, atirador, assist, frase, pt)
      return
    }
    if (s < Math.max(noAlvo, xg + 0.05)) {
      st.noAlvo++
      t[outro(l)].stats.psxgSofrido += psxg
      t[outro(l)].stats.defesas++
      g.defesas++
      g.nota += N.defesa + N.defesaPorXg * xg
      atirador.nota += N.chuteNoAlvo
      if (assist) assist.nota += N.passeDecisivo
      gravarChute(atirador, l, cabeca, 'defesa')
      evento('defesa', l, dizer('defesa', { jogador: atirador.j.nome, outro: g.j.nome }), atirador, g, pt)
      if (rng.chance(B.escanteio.aposDefesa)) escanteio(l)
      else if (rng.chance(limitar(B.goleiro.reposicaoContra + (at(g, 'reposicaoComAsMaos') - 60) * B.goleiro.reposicaoPorPonto, 0, B.goleiro.reposicaoTeto))) {
        // Reposicao com as Maos: o goleiro encaixa e lanca o contra-ataque na hora (bom lancamento, contra mais perigoso)
        contraAtaque(outro(l), (at(g, 'reposicaoComAsMaos') - 60) * B.goleiro.reposicaoNoContra)
      } else if (rng.chance(0.08 * (1 - (at(g, 'encaixe') - 50) / 100))) {
        // Rebote: o goleiro solta a bola
        const r = escolherPortador(l, (p) => pesoAtaque(p.vaga, t[l].tatica) * at(p, 'antecipacao'))
        if (r) {
          gravar({ a: 'domina', jogadorId: r.j.id, ponto: pontoAtaque(l, 40 + rngV.proximo() * 20, 88) })
          segura(r)
          finalizacao(l, r, null, 'rebote', B.xg.rebote)
        }
      }
      return
    }
    // Chance clara perdida pesa: quanto maior o xG do chute para fora, mais a nota cai
    atirador.nota -= N.chuteFora + N.chanceDesperdicada * Math.max(0, xg - 0.15)
    if (assist) assist.nota += N.passeDecisivo
    if (rng.chance(0.07)) {
      gravarChute(atirador, l, cabeca, rngV.chance(0.3) ? 'travessao' : 'trave')
      evento('trave', l, dizer('trave', { jogador: atirador.j.nome }), atirador, null, pt)
    } else {
      gravarChute(atirador, l, cabeca, 'fora')
      evento('fora', l, dizer('fora', { jogador: atirador.j.nome }), atirador, null, pt)
    }
  }

  const cartao = (faltoso: EmCampo, chanceExtra = 1) => {
    const l = faltoso.time
    // Apagao: no escuro o juiz nao perdoa quem pressiona (cada falta pode ser vermelho direto)
    if (pressionandoNoEscuro(l) && rng.chance(EV.apagao.pressionar.vermelhoNaFalta)) {
      expulsar(faltoso, 'vermelho')
      return
    }
    // Classico: nervos a flor da pele, o juiz puxa mais cartao (+20%)
    const agr = (faltoso.j.ficha.agressividade / 60) * (ctx.importancia === 'classico' ? 1.2 : 1)
    if (rng.chance(B.falta.vermelhoDireto * agr)) {
      expulsar(faltoso, 'vermelho')
      return
    }
    if (rng.chance(B.falta.cartao * agr * chanceExtra * (faltoso.amarelos > 0 ? 0.7 : 1))) {
      faltoso.amarelos++
      faltoso.nota -= 0.3
      t[l].stats.amarelos++
      if (faltoso.amarelos >= 2) expulsar(faltoso, 'segundoAmarelo')
      else {
        gravar({ a: 'cartao', jogadorId: faltoso.j.id, cor: 'amarelo' })
        evento('amarelo', l, dizer('amarelo', { jogador: faltoso.j.nome }), faltoso, null, pontoDe(faltoso))
      }
    }
  }

  const expulsar = (p: EmCampo, frase: 'vermelho' | 'segundoAmarelo') => {
    p.expulso = true
    p.saiuMinuto = minuto
    p.nota -= 1.5
    t[p.time].stats.vermelhos++
    t[p.time].moral = limitar(t[p.time].moral - 3, 0, 100)
    gravar({ a: 'cartao', jogadorId: p.j.id, cor: 'vermelho' })
    if (portadorVisual === p) segura(null)
    evento('vermelho', p.time, dizer(frase, { jogador: p.j.nome }), p, null, pontoDe(p))
  }

  /** Falta cometida por quem defende (l = time que defende). */
  const falta = (l: Lado, faltoso: EmCampo, sofreu: EmCampo, onde: 'defesa' | 'meio' | 'area', drible: boolean): boolean => {
    // Quem ja tem amarelo entra mais leve na dividida
    // Chegar junto no marcado: o marcador entra duro (mais faltas e mais cartao)
    const duro = marcadoPor(sofreu)?.chegarJunto === true && ehMarcador(faltoso)
    const chance = B.falta.base * marcacao(l).faltas * (0.5 + faltoso.j.ficha.agressividade / 120) * (metade() === 1 && t[l].prelecao === 'cobrar_raca' ? 1.15 : 1) * (faltoso.amarelos > 0 ? 0.5 : 1) * (duro ? MI.faltaChegarJunto : 1)
    if (!rng.chance(chance)) return false
    const pesoCartao = duro ? MI.cartaoChegarJunto : 1
    faltoso.nota -= 0.03
    t[l].stats.faltas++
    const atk = outro(l)
    segura(null)
    if (onde === 'area') {
      if (rng.chance(drible ? B.falta.penaltiDrible : B.falta.penaltiOutro)) {
        gravar({ a: 'apito', motivo: 'penalti', jogadorId: faltoso.j.id, vitimaId: sofreu.j.id })
        cartao(faltoso, 1.6 * pesoCartao)
        marcarPenalti(atk, sofreu)
        return true
      }
      gravar({ a: 'apito', motivo: 'falta', jogadorId: faltoso.j.id, vitimaId: sofreu.j.id })
      evento('falta_perigosa', l, dizer('faltaPerigosa', { jogador: faltoso.j.nome }), faltoso, sofreu, pontoAtaque(atk, 50, 76))
      cartao(faltoso, 1.3 * pesoCartao)
      bolaParada(atk)
      return true
    }
    gravar({ a: 'apito', motivo: 'falta', jogadorId: faltoso.j.id, vitimaId: sofreu.j.id })
    if (rng.chance(0.25)) evento('falta', l, dizer('falta', { jogador: faltoso.j.nome }), faltoso, sofreu, pontoDe(faltoso))
    cartao(faltoso, (onde === 'meio' ? 1 : 0.7) * pesoCartao)
    if (onde === 'meio' && rng.chance(0.18)) {
      const ponto = pontoAtaque(atk, 30 + rngV.proximo() * 40, 64)
      const batedor = batedorDe(atk, 'escanteio', (p) => at(p, 'escanteio') + at(p, 'cruzamento'))
      gravar({ a: 'bola_parada', tipo: 'falta', time: atk, batedorId: batedor.j.id, ponto })
      segura(batedor)
      cruzamentoBolaParada(atk)
    } else {
      // A falta e cobrada rapido: o time que sofreu sai jogando de onde estava
      segura(sofreu)
    }
    return true
  }

  const batedorDe = (l: Lado, papel: 'penalti' | 'falta' | 'escanteio', valor: (p: EmCampo) => number): EmCampo => {
    const escolhido = t[l].base.batedores[papel]
    const a = ativos(l)
    const fixo = escolhido ? a.find((p) => p.j.id === escolhido) : undefined
    if (fixo) return fixo
    return a.filter((p) => p.vaga.posicao !== 'GOL').reduce((m, p) => (valor(p) > valor(m) ? p : m), a.find((p) => p.vaga.posicao !== 'GOL') ?? a[0])
  }

  const escanteio = (l: Lado) => {
    t[l].stats.escanteios++
    const ponto = pontoAtaque(l, rng.chance(0.5) ? 1 : 99, 99)
    const batedor = batedorDe(l, 'escanteio', (p) => at(p, 'escanteio') + at(p, 'cruzamento'))
    gravar({ a: 'bola_parada', tipo: 'escanteio', time: l, batedorId: batedor.j.id, ponto })
    segura(batedor)
    evento('escanteio', l, dizer('escanteio', { time: t[l].base.nome }), null, null, ponto)
    cruzamentoBolaParada(l, true)
  }

  const cruzamentoBolaParada = (l: Lado, deEscanteio = false) => {
    const batedor = batedorDe(l, 'escanteio', (p) => at(p, 'escanteio') + at(p, 'cruzamento'))
    const alvo = escolherPortador(l, (p) => (p === batedor ? 0 : (aereoAtk(p) / 60) ** 3 * (pesoAtaque(p.vaga, t[l].tatica) + pesoDefesa(p.vaga) * 0.6)))
    if (!alvo) return
    const marcador = escolherMarcador(outro(l), alvo, pesoDefesa)
    const g = goleiro(outro(l))
    const qualidade = 0.5 * at(batedor, 'escanteio') + 0.5 * aereoAtk(alvo) + (cartaAtiva(l, 'chuveirinho') ? B.carta.chuveirinho : 0)
    const defesaAerea = 0.65 * aereoDef(marcador) + 0.35 * (0.6 * at(g, 'jogoAereo') + 0.4 * at(g, 'saidaDoGol'))
    tocar(batedor, alvo, pontoAtaque(l, 38 + rngV.proximo() * 24, 86 + rngV.proximo() * 6), true)
    if (rng.chance(decisivo(qualidade, defesaAerea, B.aereo.base * 0.8))) finalizacao(l, alvo, batedor, 'escanteio', B.xg.escanteio)
    else {
      corte(marcador)
      if (deEscanteio && rng.chance(B.escanteio.aposCruzamento)) escanteio(l)
    }
  }

  const bolaParada = (l: Lado) => {
    const batedor = batedorDe(l, 'falta', (p) => at(p, 'cobrancaDeFalta'))
    // Batedor bom de falta chuta direto mais vezes (revisao de 2026-12-25)
    const chute = rng.chance(limitar(B.falta.perigosaChute * (at(batedor, 'cobrancaDeFalta') / B.criacao.especialista) ** 2, 0.15, 0.85))
    const cobrador = chute ? batedor : batedorDe(l, 'escanteio', (p) => at(p, 'escanteio') + at(p, 'cruzamento'))
    gravar({ a: 'bola_parada', tipo: 'falta', time: l, batedorId: cobrador.j.id, ponto: pontoAtaque(l, 32 + rngV.proximo() * 36, 76) })
    segura(cobrador)
    if (chute) finalizacao(l, batedor, null, 'falta', B.xg.falta * (at(batedor, 'cobrancaDeFalta') / B.criacao.especialista) ** 2)
    else cruzamentoBolaParada(l)
  }

  const marcarPenalti = (l: Lado, sofreu: EmCampo) => {
    evento('penalti', l, dizer('penalti', { jogador: sofreu.j.nome, time: t[l].base.nome }), sofreu, null, pontoAtaque(l, 50, 89))
    const batedor = batedorDe(l, 'penalti', (p) => precisaoBatedor(cobrador(p)))
    penaltiPendente = { time: l, batedorId: batedor.j.id, goleiroId: goleiro(outro(l)).j.id, disputa: false, minuto }
  }

  const cobrador = (p: EmCampo): Cobrador => ({ id: p.j.id, nome: p.j.nome, ficha: p.j.ficha, energia: p.energia, entrouNoFim: p.entrouMinuto >= 115 })

  const cobrarPenaltiDoJogo = (): Evento[] => {
    const pend = penaltiPendente
    if (!pend) return []
    penaltiPendente = null
    const inicio = eventos.length
    const l = pend.time
    const b = t[l].todos.get(pend.batedorId) ?? batedorDe(l, 'penalti', (p) => at(p, 'cobrancaDePenalti'))
    const g = goleiro(outro(l))
    const eb = t[l].escolhaBatedor ?? escolhaBatedorIA(cobrador(b), rngPen)
    const eg = t[outro(l)].escolhaGoleiro ?? escolhaGoleiroIA(cobrador(g), b.j.historicoPenaltis, rngPen)
    t[l].escolhaBatedor = null
    t[outro(l)].escolhaGoleiro = null
    const ctxP = { ...CONTEXTO_NORMAL, tempo: ctx.clima.tempo, mataMata: ctx.importancia === 'mata_mata' }
    const r = resolverCobranca(cobrador(b), cobrador(g), eb, eg, ctxP, rngPen)
    t[l].stats.finalizacoes++
    t[l].stats.grandesChances++
    t[l].stats.xgOrigem.bolaParada += 0.76
    if (r.resultado === 'gol' || r.resultado === 'defesa') t[outro(l)].stats.psxgSofrido += PSXG_PENALTI_NO_ALVO
    b.finalizacoes++
    const pt = pontoAtaque(l, 50, 97)
    gravar({ a: 'bola_parada', tipo: 'penalti', time: l, batedorId: b.j.id, ponto: pontoAtaque(l, 50, 89) })
    gravarChute(b, l, false, r.resultado, null, destinoPenalti(l, eb.zona, r.resultado), mergulhoPenalti(l, eg.zona))
    if (r.resultado === 'gol') {
      t[l].stats.noAlvo++
      t[l].stats.xg += 0.76
      registrarGol(l, b, null, 'golPenalti', pt).escolhasPenalti = { batedor: eb, goleiro: eg }
    } else {
      t[l].stats.xg += 0.76
      b.nota -= 0.8
      if (r.resultado === 'defesa') {
        t[l].stats.noAlvo++
        t[outro(l)].stats.defesas++
        g.nota += 1
        g.defesas++
      }
      const e = evento('penalti_perdido', l, dizer(r.resultado === 'defesa' ? 'penaltiDefendido' : 'penaltiFora', { jogador: b.j.nome, outro: g.j.nome }), b, g, pt)
      e.resultadoCobranca = r.resultado
      e.escolhasPenalti = { batedor: eb, goleiro: eg }
    }
    return eventos.slice(inicio)
  }

  // ------------------------------------------------------------ a jogada

  const jogada = (l: Lado) => {
    const d = outro(l)
    const st = t[l].stats
    const tl = t[l].tatica
    corredorAtual = null
    // 1. Saida de bola
    const bolaLonga = estilo(l).bolaLonga
    if (rng.chance(bolaLonga)) {
      const lancador = escolherPortador(l, (p) => (pesoDefesa(p.vaga) + pesoMeio(p.vaga) * 0.5) * (lancar(p) / 60) ** 2) ?? goleiro(l)
      const alvo = escolherPortador(l, (p) => pesoAtaque(p.vaga, tl) * (aereoAtk(p) / 60) ** 2)
      if (!alvo) return
      const marcador = escolherMarcador(d, alvo, pesoDefesa)
      bola = pontoAtaque(l, alvo.vaga.x, 70)
      corredorAtual = corredorDaVaga(alvo.vaga.x)
      st.funil.saida.tentativas++
      st.corredores[corredorAtual].tentativas++
      tocar(abrirJogada(l), lancador)
      tocar(lancador, alvo, bola, true)
      // A bola longa tambem sente a postura (revisao de 2026-12-25: antes a Retranca lancava sem o -14 de
      // ataque e o ferrolho com Jogo Direto dominava) e sai mais de tras com a Linha Baixa
      const ataque = 0.4 * lancar(lancador) + 0.6 * Math.max(aereoAtk(alvo), arrancar(alvo) - 4) + linha(d).espacoNasCostas * 0.5 + linha(l).saidaPropria + postura(l).ataque * 0.5 + confrontoNaTransicao(l)
      if (!rng.chance(chanceDuelo(ataque, aereoDef(marcador) + postura(d).defesa * 0.5, B.bolaLonga.base))) {
        marcador.desarmes++
        t[d].stats.desarmes++
        marcador.nota += N.duelo
        corte(marcador)
        return
      }
      st.funil.saida.acertos++
      st.corredores[corredorAtual].acertos++
      st.infiltracoes++
      criarChance(l, alvo)
      return
    }
    const portador = escolherPortador(l, (p) => pesoDefesa(p.vaga) * 0.8 + pesoMeio(p.vaga))
    if (!portador) return
    const pressao = escolherMarcador(d, portador, (v) => pesoAtaque(v, t[d].tatica) + pesoMeio(v) * 0.5)
    bola = pontoDe(portador)
    // Troca de passes atras antes de sair jogando (so visual: 0 a 2 toques)
    let comBola = abrirJogada(l)
    for (let i = rngV.inteiro(0, 2); i > 0; i--) {
      const proximo = visual(l, (p) => atrasNoTime(p) && p !== comBola)
      tocar(comBola, proximo)
      comBola = proximo
    }
    tocar(comBola, portador)
    const vPressao =
      pressionar(pressao) + marcacao(d).pressao + (cartaAtiva(d, 'blitz') ? B.carta.blitz : 0) + raca(d) + linha(d).posse + postura(d).ataque * 0.3
    // Goleiro bom com os pes vira mais uma opcao de passe contra a pressao (Jogo com os Pes)
    const gk = goleiro(l)
    const vSaida = construir(portador) + estilo(l).construcao + confronto(l) + chuvaNaPosse(l) + (gk ? (at(gk, 'jogoComOsPes') - 60) * B.goleiro.pesNaSaida : 0) + instrSoma(l, 'saida')
    st.funil.saida.tentativas++
    if (!rng.chance(chanceDuelo(vSaida, vPressao, B.saida.base, B.saida.k))) {
      // Roubada no campo de ataque do rival: chance perigosa
      st.perdasPerigosas++
      pressao.desarmes++
      pressao.nota += 0.12
      // Erro na saida que virou chance do rival
      portador.nota -= N.erroNaSaida
      t[d].stats.desarmes++
      conduzir(portador, pontoAtaque(l, portador.vaga.x, Math.min(48, 100 - portador.vaga.y + 6)), pressao)
      if (falta(d, pressao, portador, 'defesa', false)) return
      desarmeVisual(pressao, portador)
      // Forma A (metade dos lances): o Caramelo tambem entra na roubada no campo de ataque, senao em alguns
      // jogos de time fraco contra forte o contra-ataque do rival nunca nascia e o cachorro nao aparecia
      if (formaA && carameloNaRoubada(d)) return
      if (rng.chance(0.7)) {
        const rival = outro(l)
        if (rng.chance(0.25)) evento('lance', rival, dizer('roubada', { jogador: pressao.j.nome }), pressao, null, pontoDe(pressao))
        const atirador = escolherPortador(rival, (p) => pesoAtaque(p.vaga, t[rival].tatica) * at(p, 'finalizacao'))
        if (atirador && rng.chance(B.contra.roubadaAlta)) {
          tocar(pressao, atirador, pontoAtaque(rival, 35 + rngV.proximo() * 30, 80))
          corredorAtual = corredorDaVaga(atirador.vaga.x)
          finalizacao(rival, atirador, pressao === atirador ? null : pressao, 'roubada', B.xg.roubadaAlta)
        }
      }
      return
    }
    st.passes += 1
    st.funil.saida.acertos++
    // 2. Progressao pelo meio
    const meia = escolherPortador(l, (p) => {
      const w = pesoMeio(p.vaga) + pesoAtaque(p.vaga, tl) * 0.4
      const lado = tl.foco === 'pontas' ? 0.5 + largura(p.vaga) : tl.foco === 'centro' ? 1.3 - largura(p.vaga) * 0.8 : 1
      return w * lado
    })
    if (!meia) return
    const bloqueador = escolherMarcador(d, meia, (v) => pesoMeio(v) + pesoDefesa(v) * 0.5)
    bola = pontoAtaque(l, meia.vaga.x, 55)
    tocar(portador, meia, bola)
    const viaDrible = driblar(meia) > passar(meia) + 2 || rng.chance(0.25)
    corredorAtual = corredorDaVaga(meia.vaga.x)
    st.funil.meio.tentativas++
    st.corredores[corredorAtual].tentativas++
    if (viaDrible) st.dribles.tentativas++
    const vAtk = (viaDrible ? driblar(meia) : passar(meia)) + postura(l).ataque + estilo(l).construcao * 0.5 + linha(l).saidaPropria + superioridade(l) * 0.5 + raca(l) + largura(meia.vaga) * B.progressao.ladoLivre + confronto(l) + instrSoma(l, 'progressao', true) + (corredorAtual !== 1 ? instr(l, 'laterais')?.progressao ?? 0 : 0)
    const vDef = (viaDrible ? desarmar(bloqueador) : bloquear(bloqueador)) + postura(d).defesa + marcacao(d).roubo + (metade() === 1 && t[d].prelecao === 'corrigir' ? 3 : 0) + instrSoma(d, 'defesaMeio')
    if (!rng.chance(chanceDuelo(vAtk, vDef, B.progressao.base))) {
      bloqueador.desarmes++
      bloqueador.nota += 0.05
      t[d].stats.desarmes++
      conduzir(meia, pontoAtaque(l, meia.vaga.x, 60), bloqueador)
      if (falta(d, bloqueador, meia, 'meio', viaDrible)) return
      desarmeVisual(bloqueador, meia)
      contraAtaque(d)
      return
    }
    st.passes += 2
    st.funil.meio.acertos++
    st.corredores[corredorAtual].acertos++
    if (viaDrible) st.dribles.acertos++
    meia.nota += 0.05 + (viaDrible ? N.drible : 0)
    if (viaDrible) gravar({ a: 'drible', jogadorId: meia.j.id, marcadorId: bloqueador.j.id, ponto: pontoAtaque(l, meia.vaga.x, 66) })
    else conduzir(meia, pontoAtaque(l, meia.vaga.x, 64), bloqueador)
    segura(meia)
    criarChance(l, meia)
  }

  /**
   * Forma A: no minuto sem lance pode sair uma dividida no meio-campo. A falta segue as regras de sempre
   * (marcacao, agressividade, amarelado, chegar junto, cartao); sem falta, a bola so roda no meio.
   */
  const faltaSemLance = () => {
    if (!rng.chance(B.formaA.faltaSemLance)) return
    const l: Lado = rng.chance(0.5) ? 0 : 1
    const portador = escolherPortador(l, (p) => pesoMeio(p.vaga) + pesoAtaque(p.vaga, t[l].tatica) * 0.4)
    if (!portador) return
    const marcador = escolherMarcador(outro(l), portador, (v) => pesoMeio(v) + pesoDefesa(v) * 0.5)
    bola = pontoDe(portador)
    tocar(abrirJogada(l), portador, bola)
    falta(outro(l), marcador, portador, 'meio', false)
  }

  /** Cachorro Caramelo: entra na primeira bola que o rival do tecnico (l) rouba a partir dos 3'. */
  const carameloNaRoubada = (l: Lado): boolean => {
    if (especial?.id !== 'caramelo' || caramelo || l === especial.lado || minuto < 3) return false
    entraCaramelo()
    return true
  }

  const contraAtaque = (l: Lado, lancamento = 0) => {
    const d = outro(l)
    const bonus = estilo(l).transicao + linha(d).espacoNasCostas + linha(l).saidaPropria + lancamento + instrSoma(d, 'costas')
    // Cachorro Caramelo: invade na primeira bola roubada pelo rival do tecnico (o contra-ataque que ia
    // nascer) e anula o lance. Antes do sorteio do contra-ataque: o evento sorteado sempre acontece.
    if (carameloNaRoubada(l)) return
    // So vira contra-ataque de verdade se houver espaco ou o time for de transicao
    // Quem perdeu a bola com o time todo no ataque (postura de risco) se expoe mais
    if (!rng.chance(limitar((0.18 + bonus * 0.03) * postura(d).risco * (t[d].tatica.estilo === 'posse' ? 1.15 : 1), 0.04, 0.6))) return
    const corredor = escolherPortador(l, (p) => pesoAtaque(p.vaga, t[l].tatica) * (arrancar(p) / 60) ** 3)
    if (!corredor) return
    const st = t[l].stats
    corredorAtual = corredorDaVaga(corredor.vaga.x)
    st.funil.contra.tentativas++
    st.corredores[corredorAtual].tentativas++
    const zagueiro = escolherMarcador(d, corredor, pesoDefesa)
    bola = pontoAtaque(l, corredor.vaga.x, 60)
    const ladrao = portadorVisual && portadorVisual.time === l ? portadorVisual : corredor
    tocar(ladrao, corredor, bola)
    if (rng.chance(0.3)) evento('lance', l, dizer('contra', { time: t[l].base.nome, jogador: corredor.j.nome }), corredor, null, bola)
    // Time recuado contra-ataca com menos gente chegando (postura de ataque pesa 30%)
    if (rng.chance(decisivo(arrancar(corredor) + bonus + postura(l).ataque * 0.3 + confrontoNaTransicao(l), cobrir(zagueiro) + postura(d).defesa * 0.5, B.contra.base))) {
      conduzir(corredor, pontoAtaque(l, 40 + rngV.proximo() * 20, 84), zagueiro)
      st.funil.contra.acertos++
      st.corredores[corredorAtual].acertos++
      st.infiltracoes++
      finalizacao(l, corredor, null, 'contra', B.xg.contra)
    } else {
      conduzir(corredor, pontoAtaque(l, corredor.vaga.x, 72), zagueiro)
      // Sem falta tatica, o zagueiro chega no bote
      if (!falta(d, zagueiro, corredor, 'meio', true)) desarmeVisual(zagueiro, corredor)
    }
  }

  const entraCaramelo = () => {
    if (!especial) return
    caramelo = { ate: minuto + EV.caramelo.minutos, trecho: 0 }
    segura(null)
    bola = { x: 50, y: 50 }
    reinicio = null
    // A Bencao vale desde a entrada: a transmissao precisa saber ja no 1o trecho que o caminho do
    // cachorro vai ate a trave (senao ele entra pelo meio e "pula" para o gol). Ninguem chuta no show.
    if (especial.bencao) bencaoRestante = EV.caramelo.bencao.defesas
    const rival = t[outro(especial.lado)].base.nome
    // Narracao antes da parada: aparece quando o cachorro entra (o evento e revelado no comeco da acao seguinte)
    evento(
      'especial',
      especial.lado,
      `Um cachorro caramelo invadiu o campo! Ele entra pela lateral, atravessa na frente do contra-ataque do ${rival} e o lance morre ali. Ninguém mais toca na bola: os jogadores correm em círculos atrás dele, o relógio segue correndo e a arquibancada vai à loucura.`,
      null,
      null,
      bola,
    ).especial = 'caramelo'
    trechoDoCaramelo()
  }

  /**
   * Proximo trecho do show do caramelo (1 por minuto): a bola fica parada e os jogadores correm atras
   * do cachorro, mas o relogio do jogo segue (nada de jogo pausado, nem no amigo x amigo).
   * Com a Bencao, ela e narrada (e o titulo aparece) no trecho em que ele chega na trave.
   */
  const trechoDoCaramelo = () => {
    if (!especial || !caramelo) return
    const C = EV.caramelo
    const n = C.minutos
    if (caramelo.trecho >= n) return
    const de = caramelo.trecho / n
    const ate = (caramelo.trecho + 1) / n
    caramelo.trecho++
    const pedaco = (a: number, b: number) => gravar({ a: 'pausa', motivo: 'caramelo', segundos: C.segundosNaTela * (b - a), de: a, ate: b })
    const chegada = C.bencao.chegaNaTrave
    if (!especial.bencao || chegada < de || chegada >= ate) {
      pedaco(de, ate)
      return
    }
    pedaco(de, chegada)
    const dono = t[especial.lado].base.nome
    const rival = t[outro(especial.lado)].base.nome
    evento(
      'especial',
      especial.lado,
      `Bênção do Caramelo! Ele vai direto na trave do ${dono}, levanta a perninha e faz xixi. Dizem que dá sorte: as ${C.bencao.defesas} próximas bolas do ${rival} que iam entrar vão parar na trave.`,
      null,
      null,
      bola,
    ).especial = 'bencao'
    pedaco(chegada, ate)
  }

  type Metodo = 'cruzamento' | 'enfiada' | 'drible' | 'longe'
  const melhorChuteDeLonge = (l: Lado) => Math.max(40, ...ativos(l).filter((p) => p.vaga.posicao !== 'GOL').map((p) => at(p, 'chuteDeLonge')))
  /** Criacao (ultimo passe) no funil: conta a tentativa e se virou finalizacao (so contagem). */
  const criarChance = (l: Lado, criador: EmCampo) => {
    const st = t[l].stats
    st.funil.criacao.tentativas++
    const antes = st.finalizacoes
    criarChanceDoLance(l, criador)
    if (st.finalizacoes > antes) st.funil.criacao.acertos++
  }
  const criarChanceDoLance = (l: Lado, criador: EmCampo) => {
    const d = outro(l)
    const tl = t[l].tatica
    const pesos: Record<Metodo, number> = {
      cruzamento: (tl.foco === 'pontas' ? 3 : tl.foco === 'equilibrado' ? 1.5 : 0.8) + (tl.estilo === 'pelas_pontas' ? 1.5 : 0) + (cartaAtiva(l, 'chuveirinho') ? B.carta.chuveirinhoCruzar : 0),
      enfiada: 1.2 + Math.max(0, linha(d).espacoNasCostas) * 0.25 + (tl.estilo === 'contra_ataque' ? 0.6 : 0),
      drible: (tl.foco === 'centro' ? 1.3 : 1) + (tl.estilo === 'posse' ? 0.4 : 0),
      // Time com bom chute de longe arrisca mais de fora (o melhor chutador em campo; revisao de 2026-12-25)
      longe: (0.7 + linha(d).chuteDeLonge * 0.25 + (t[d].tatica.postura === 'retranca' ? 0.3 : 0)) * (melhorChuteDeLonge(l) / B.criacao.especialista) ** B.criacao.chuteDeLongeNaEscolha,
    }
    const metodos: Metodo[] = ['cruzamento', 'enfiada', 'drible', 'longe']
    const metodo = sortearPonderado(rng, metodos, (m) => pesos[m]) ?? 'drible'
    if (metodo === 'cruzamento') {
      const cruzador = escolherPortador(l, (p) => (largura(p.vaga) + 0.1) * (pesoAtaque(p.vaga, tl) + pesoMeio(p.vaga) * 0.5) * (cruzar(p) / 60) ** 2) ?? criador
      const lateral = escolherMarcador(d, cruzador, pesoDefesa)
      t[l].stats.cruzamentos.tentativas++
      bola = pontoAtaque(l, cruzador.vaga.x < 50 ? 8 : 92, 82)
      tocar(criador, cruzador, pontoAtaque(l, cruzador.vaga.x < 50 ? 10 : 90, 70))
      conduzir(cruzador, bola, lateral)
      // Pelas pontas os laterais chegam em velocidade e o cruzamento sai com mais espaco
      const apoio = (tl.estilo === 'pelas_pontas' ? 9 : tl.foco === 'pontas' ? 3 : 0) + confronto(l) + (instr(l, 'laterais')?.area ?? 0)
      if (!rng.chance(decisivo(cruzar(cruzador) + apoio, bloquear(lateral), B.criacao.cruzamento))) {
        if (rng.chance(B.escanteio.aposCruzamento)) {
          corte(lateral)
          escanteio(l)
        } else desarmeVisual(lateral, cruzador)
        return
      }
      const alvo = escolherPortador(l, (p) => (p === cruzador ? 0 : pesoAtaque(p.vaga, tl) * (aereoAtk(p) / 60) ** 3))
      if (!alvo) return
      const zag = escolherMarcador(d, alvo, pesoDefesa)
      const g = goleiro(d)
      tocar(cruzador, alvo, pontoAtaque(l, 38 + rngV.proximo() * 24, 86 + rngV.proximo() * 6), true)
      // Cruzamento bom chega na cabeca certa: a qualidade de quem cruzou soma no cabeceio (revisao de 2026-12-25)
      const vAtk = aereoAtk(alvo) + (cruzar(cruzador) - 60) * B.criacao.cruzamentoNaCabeca + (cartaAtiva(l, 'chuveirinho') ? B.carta.chuveirinho : 0) + superioridade(l) * 0.5 + (tl.estilo === 'pelas_pontas' ? B.criacao.areaCheiaNasPontas : 0) + (instr(l, 'atacantes')?.area ?? 0)
      const vDef = 0.7 * aereoDef(zag) + 0.3 * at(g, 'jogoAereo') + postura(d).defesa * 0.5
      if (rng.chance(decisivo(vAtk, vDef, B.aereo.base))) {
        t[l].stats.cruzamentos.acertos++
        finalizacao(l, alvo, cruzador, 'cabeca', B.xg.cabeca)
      } else {
        corte(zag)
        if (rng.chance(0.15)) escanteio(l)
      }
      return
    }
    if (metodo === 'enfiada') {
      const corredor = escolherPortador(l, (p) => (p === criador ? 0.2 : 1) * pesoAtaque(p.vaga, tl) * (arrancar(p) / 60) ** 3) ?? criador
      const zag = escolherMarcador(d, corredor, pesoDefesa)
      t[l].stats.enfiadas.tentativas++
      bola = pontoAtaque(l, corredor.vaga.x, 80)
      tocar(criador, corredor, bola)
      // Linha alta pega mais impedimentos (e a Concentracao da zaga ajuda)
      if (rng.chance(B.impedimento.base * linha(d).impedimento * (1 + (at(zag, 'concentracao') - 60) / 100))) {
        t[l].stats.impedimentos++
        gravar({ a: 'apito', motivo: 'impedimento', jogadorId: corredor.j.id, vitimaId: null })
        segura(null)
        reinicio = { tipo: 'tiro_de_meta', time: d }
        if (rng.chance(0.5)) evento('impedimento', l, dizer('impedimento', { jogador: corredor.j.nome }), corredor, null, bola)
        return
      }
      const vAtk = 0.5 * passar(criador) + 0.5 * arrancar(corredor) + linha(d).espacoNasCostas + postura(l).ataque * 0.5 + confronto(l)
      const vDef = cobrir(zag) + postura(d).defesa * 0.5
      if (rng.chance(decisivo(vAtk, vDef, B.criacao.enfiada))) {
        t[l].stats.enfiadas.acertos++
        t[l].stats.infiltracoes++
        conduzir(corredor, pontoAtaque(l, 40 + rngV.proximo() * 20, 89), zag)
        finalizacao(l, corredor, criador === corredor ? null : criador, 'enfiada', B.xg.enfiada)
      } else {
        conduzir(corredor, pontoAtaque(l, corredor.vaga.x * 0.6 + 20, 86), zag)
        if (!falta(d, zag, corredor, 'area', false)) desarmeVisual(zag, corredor)
      }
      return
    }
    if (metodo === 'drible') {
      const driblador = escolherPortador(l, (p) => (pesoAtaque(p.vaga, tl) + pesoMeio(p.vaga) * 0.4) * (driblar(p) / 60) ** 3) ?? criador
      const zag = escolherMarcador(d, driblador, pesoDefesa)
      t[l].stats.dribles.tentativas++
      bola = pontoAtaque(l, 35 + rng.proximo() * 30, 80)
      tocar(criador, driblador, pontoAtaque(l, bola.x * 0.5 + driblador.vaga.x * 0.5, 74))
      const vAtk = driblar(driblador) + postura(l).ataque * 0.5 + superioridade(l) * 0.5 + confronto(l)
      const vDef = desarmar(zag) + postura(d).defesa * 0.5
      if (rng.chance(decisivo(vAtk, vDef, B.criacao.drible))) {
        t[l].stats.dribles.acertos++
        gravar({ a: 'drible', jogadorId: driblador.j.id, marcadorId: zag.j.id, ponto: pontoAtaque(l, bola.x, 85) })
        segura(driblador)
        if (rng.chance(0.15)) evento('chance', l, dizer('chance', { jogador: driblador.j.nome, time: t[l].base.nome, setor: 'meio' }), driblador, null, bola)
        finalizacao(l, driblador, null, 'drible', B.xg.drible)
      } else {
        zag.desarmes++
        t[d].stats.desarmes++
        conduzir(driblador, pontoAtaque(l, bola.x, 82), zag)
        if (!falta(d, zag, driblador, 'area', true)) desarmeVisual(zag, driblador)
      }
      return
    }
    // Chute de longe
    const chutador = escolherPortador(l, (p) => (pesoMeio(p.vaga) + pesoAtaque(p.vaga, tl)) * (at(p, 'chuteDeLonge') / 60) ** 3) ?? criador
    tocar(criador, chutador, pontoAtaque(l, 30 + rngV.proximo() * 40, 72))
    // Contra a Linha Baixa o chutador tem tempo e espaco na entrada da area (+10% de xG por ponto)
    if (rng.chance(B.criacao.longe)) finalizacao(l, chutador, null, 'longe', B.xg.longe * (1 + Math.max(0, linha(d).chuteDeLonge) * 0.1) * (at(chutador, 'chuteDeLonge') / B.criacao.especialista) ** B.criacao.chuteDeLongeNoXg)
  }

  // ------------------------------------------------------------ energia, lesoes, IA

  const drenar = () => {
    for (const l of [0, 1] as const) {
      const fator =
        postura(l).cansaco *
        marcacao(l).cansaco *
        (cartaAtiva(l, 'blitz') ? 1.4 : 1) *
        (ctx.clima.tempo === 'sol' && ctx.clima.horario === 'dia' ? B.energia.solDia : 1) *
        (l === 1 && climaForte(ctx.clima) ? B.energia.visitanteClimaForte : 1)
      for (const p of ativos(l)) {
        const goleiroFator = p.vaga.posicao === 'GOL' ? 0.35 : 1
        // Marcacao individual: quem persegue cansa mais; no chegar junto o marcado tambem apanha
        const mi = marcacaoValendo(l)
        const marcado = marcadoPor(p)
        const miFator = (mi?.marcadores.includes(p) ? (mi.chegarJunto ? MI.cansacoChegarJunto : MI.cansacoMarcador) : 1) * (marcado?.chegarJunto ? MI.cansacoDoMarcado : 1)
        const enjoo = enjoados.has(p.j.id) ? 1.5 : 1
        // Instrucao do setor (item 14a): o lateral que apoia corre mais, o que fica fixo menos
        const pos = p.vaga.posicao
        const doSetor = pos === 'LAT' ? instr(l, 'laterais') : pos === 'VOL' ? instr(l, 'volantes') : pos === 'ATA' ? instr(l, 'atacantes') : null
        p.energia = Math.max(0, p.energia - B.energia.porMinuto * (1.7 - p.j.ficha.resistencia / 100) * fator * goleiroFator * miFator * enjoo * (doSetor?.cansaco ?? 1))
      }
    }
  }

  const sortearLesoes = () => {
    for (const l of [0, 1] as const) {
      for (const p of ativos(l)) {
        let chance = B.lesao.porMinuto * (p.j.ficha.propensaoALesao / 30)
        if (ctx.gramado <= 2) chance *= B.lesao.gramadoRuim * (p.j.tracos.includes('canela_vidro') ? B.lesao.canelaDeVidro : 1)
        if (p.energia < 50) chance *= B.lesao.cansado
        if (marcadoPor(p)?.chegarJunto) chance *= MI.lesaoDoMarcado
        if (rng.chance(chance)) {
          p.lesionado = true
          p.saiuMinuto = minuto
          const rodadas = rng.chance(0.6) ? rng.inteiro(1, 2) : rng.chance(0.75) ? rng.inteiro(3, 5) : rng.inteiro(6, 10)
          lesoes.push({ jogadorId: p.j.id, rodadas })
          gravar({ a: 'lesao', jogadorId: p.j.id })
          if (portadorVisual === p) segura(null)
          evento('lesao', l, dizer('lesao', { jogador: p.j.nome }), p, null, pontoDe(p))
          // Sai machucado: o auxiliar (ou a IA) coloca alguem na vaga se puder
          substituirAutomatico(l, p, true)
        }
      }
    }
  }

  /** Regra do futebol: 5 trocas em 3 paradas (+1 de cada na prorrogacao). O limite do Auxiliar vale so para as trocas dele. */
  const podeSubstituir = (l: Lado, peloAuxiliar = false): boolean => {
    const tv = t[l]
    const naProrrogacao = fase === 'prorrogacao_1' || fase === 'prorrogacao_2' || fase === 'intervalo_prorrogacao'
    const max = B.substituicoes.maximo + (naProrrogacao ? B.substituicoes.extrasNaProrrogacao : 0)
    const paradas = B.substituicoes.paradas + (naProrrogacao ? 1 : 0)
    const intervalo = fase === 'intervalo' || fase === 'pre_jogo' || fase === 'intervalo_prorrogacao' || fase === 'fim_tempo_normal'
    const limite = peloAuxiliar && tv.base.controle === 'humano' ? Math.min(max, tv.base.auxiliar.maxSubstituicoes) : max
    return tv.subsFeitas < limite && (intervalo || tv.paradaNoMinuto === minuto || tv.paradas < paradas)
  }

  const substituir = (l: Lado, sai: EmCampo, entra: JogadorPartida): string | null => {
    const tv = t[l]
    if (!podeSubstituir(l)) return 'Sem substituições restantes.'
    const i = tv.banco.findIndex((j) => j.id === entra.id)
    if (i < 0) return 'Jogador não está no banco.'
    if (sai.expulso) return 'Expulso não pode ser substituído.'
    const intervalo = fase === 'intervalo' || fase === 'pre_jogo' || fase === 'intervalo_prorrogacao' || fase === 'fim_tempo_normal'
    if (!intervalo && tv.paradaNoMinuto !== minuto) {
      tv.paradas++
      tv.paradaNoMinuto = minuto
    }
    tv.banco.splice(i, 1)
    tv.subsFeitas++
    sai.saiu = true
    if (sai.saiuMinuto === null) sai.saiuMinuto = minuto
    const novo: EmCampo = {
      j: entra, time: l, vaga: sai.vaga,
      fam: FATOR_FAMILIARIDADE[familiaridade(entra.posicao, sai.vaga.posicao, entra.ficha)],
      energia: limitar(entra.energia, 0, 100),
      forma: formaDoDia(ctx.seed, entra.id, entra.ficha.regularidade, entra.tracos.includes('irregular')),
      amarelos: 0, expulso: false, lesionado: false, saiu: false, entrouMinuto: minuto, saiuMinuto: null,
      nota: N.inicio, gols: 0, assistencias: 0, finalizacoes: 0, defesas: 0, desarmes: 0,
    }
    const idx = tv.emCampo.indexOf(sai)
    tv.emCampo.push(novo)
    if (idx >= 0) tv.emCampo.splice(idx, 1)
    tv.todos.set(entra.id, novo)
    // quem saiu continua contando no desempenho
    saidos.push(sai)
    gravar({ a: 'troca', time: l, saiId: sai.j.id, entraId: entra.id })
    if (portadorVisual === sai) segura(novo)
    evento('substituicao', l, dizer('substituicao', { time: tv.base.nome, jogador: sai.j.nome, outro: entra.nome }), sai, novo, pontoDe(novo))
    return null
  }
  const saidos: EmCampo[] = []

  /** Melhor reserva para a vaga de quem sai. */
  const melhorReserva = (l: Lado, vaga: VagaFormacao): JogadorPartida | null => {
    let melhor: JogadorPartida | null = null
    let valor = -1
    for (const j of t[l].banco) {
      const v = forcaNaVaga(j, vaga.posicao) * (0.6 + 0.4 * j.energia / 100)
      if (v > valor) {
        valor = v
        melhor = j
      }
    }
    return melhor
  }

  const substituirAutomatico = (l: Lado, sai: EmCampo, lesao: boolean, motivo: 'cansado' | 'amarelo' | 'ia' = 'ia') => {
    const tv = t[l]
    const energiaAntes = Math.round(sai.energia)
    if (!lesao && tv.base.controle === 'humano' && !tv.base.auxiliar.substituirCansados) return
    const reserva = melhorReserva(l, sai.vaga)
    if (!reserva || !podeSubstituir(l, true)) {
      if (lesao) {
        sai.saiu = true
        saidos.push(sai)
        tv.emCampo.splice(tv.emCampo.indexOf(sai), 1)
      }
      return
    }
    if (lesao) sai.lesionado = false
    const erro = substituir(l, sai, reserva)
    if (lesao) sai.lesionado = true
    if (erro === null && tv.base.controle === 'humano') {
      const tipo = lesao ? 'lesao' : motivo === 'amarelo' ? 'amarelo' : 'cansado'
      const porque = tipo === 'lesao' ? 'machucado' : tipo === 'amarelo' ? 'pendurado com amarelo' : `cansado (${energiaAntes}%)`
      feitoDoAuxiliar[l].push({ minuto, tipo, texto: `tirou ${sai.j.nome} ${porque}; entrou ${reserva.nome}` })
    }
  }

  /** Decisoes automaticas: IA (clubes da IA) e Auxiliar Tecnico (regras do tecnico humano). */
  const iaLeuOJogo: [number, number] = [0, 0]
  /** A IA le o duelo so com o que o auxiliar dela ja confirmou do plano do rival (neblina). */
  const iaResponde = (l: Lado, vestiario: boolean) => {
    const tv = t[l]
    const rival = t[outro(l)].tatica
    const ocultas = naoConfirmadas(l)
    if (lerConfronto(tv.tatica, rival, ocultas, !formaA).saldo >= 0) return
    const resposta = melhorResposta(tv.tatica, rival, ocultas, !formaA)
    if (resposta) mudarTatica(l, resposta, vestiario)
  }
  const decisoes = () => {
    for (const l of [0, 1] as const) {
      const tv = t[l]
      const ia = tv.base.controle === 'ia'
      const aux = tv.base.auxiliar
      const dif = placar[l] - placar[outro(l)]
      // Regras de troca de plano do Auxiliar
      aux.trocas.forEach((r, i) => {
        if (tv.regrasUsadas.has(i) || minuto < r.minuto) return
        const cond = dif < 0 ? 'perdendo' : dif === 0 ? 'empatando' : 'vencendo'
        if (cond !== r.condicao) return
        tv.regrasUsadas.add(i)
        trocarPlano(l, r.plano)
        if (!ia && tv.base.planos[r.plano]) {
          const porque = cond === 'perdendo' ? 'perdíamos' : cond === 'empatando' ? 'empatávamos' : 'vencíamos'
          feitoDoAuxiliar[l].push({ minuto, tipo: 'plano', texto: `passou para o Plano ${'ABC'[r.plano] ?? r.plano + 1} porque ${porque}` })
        }
      })
      if (ia) {
        // No 2o tempo a IA le o duelo tatico: se esta levando a pior, troca a peca do plano que o rival castiga
        // (no vestiario, saindo para o 2o tempo, e de novo aos 70')
        if (fase === 'segundo_tempo' && iaLeuOJogo[l] === 0) {
          iaLeuOJogo[l] = 1
          iaResponde(l, true)
        }
        if (fase === 'segundo_tempo' && minuto === 70 && iaLeuOJogo[l] === 1) {
          iaLeuOJogo[l] = 2
          iaResponde(l, false)
        }
        if (minuto === 65 && dif < 0) mudarTatica(l, { postura: 'ofensivo' })
        if (minuto === 80 && dif === -1) mudarTatica(l, { postura: 'tudo_ou_nada' })
        if (minuto === 78 && dif > 0) mudarTatica(l, { postura: 'defensivo' })
        if (fase === 'segundo_tempo' && minuto >= 55 && tv.cargasUsadas[1] < 1 && dif < 0) usarCarta(l, 'blitz')
        if (fase === 'segundo_tempo' && minuto >= 84 && tv.cargasUsadas[1] < 2 && dif > 0) usarCarta(l, 'cera')
      }
      // IA: renova o time no 2o tempo como um tecnico de verdade (os mais cansados, se o reserva render)
      if (ia && (minuto === 60 || minuto === 70 || minuto === 80)) {
        const candidatos = ativos(l).filter((p) => p.vaga.posicao !== 'GOL' && p.energia < 78).sort((a, b) => a.energia - b.energia).slice(0, 2)
        for (const p of candidatos) {
          const r = melhorReserva(l, p.vaga)
          if (r && forcaNaVaga(r, p.vaga.posicao) >= forcaNaVaga(p.j, p.vaga.posicao) * (0.86 + p.energia / 1000)) substituirAutomatico(l, p, false)
        }
      }
      // Cansados (IA sempre; humano se o Auxiliar estiver ligado)
      const limite = ia ? B.ia.limiteEnergia : aux.limiteEnergia
      if ((ia || aux.substituirCansados) && minuto >= 55 && minuto % 5 === 0) {
        const cansados = ativos(l).filter((p) => p.energia < limite && p.vaga.posicao !== 'GOL').sort((a, b) => a.energia - b.energia).slice(0, 2)
        for (const p of cansados) substituirAutomatico(l, p, false, 'cansado')
      }
      if ((ia || aux.pouparAmarelados) && minuto >= 60 && minuto % 5 === 0) {
        const amarelado = ativos(l).find((p) => p.amarelos === 1 && pesoDefesa(p.vaga) > 0.4 && p.vaga.posicao !== 'GOL')
        if (amarelado && (ia ? rng.chance(0.5) : true)) substituirAutomatico(l, amarelado, false, 'amarelo')
      }
    }
  }

  /** `vestiario`: a troca foi feita com o time parado (intervalo): de graca (B.trocaDePlano.noIntervalo). */
  const mudarTatica = (l: Lado, parcial: Partial<Tatica>, vestiario = false) => {
    const tv = t[l]
    const antiga = tv.tatica
    const nova = lerTatica({ ...antiga, ...parcial })
    const mudouFormacao = nova.formacao !== antiga.formacao
    const pecasMudadas = PECAS_LIDAS.filter((p) => nova[p] !== antiga[p])
    tv.tatica = nova
    if (mudouFormacao) reposicionar(l)
    // Custo de troca: o time precisa se reorganizar (antes do apito e de graca)
    if ((mudouFormacao || pecasMudadas.length) && fase !== 'pre_jogo') {
      const C = B.trocaDePlano
      const parado = vestiario || fase === 'intervalo' || fase === 'intervalo_prorrogacao'
      const custo = C.pontos * (parado ? (tv.base.controle === 'ia' ? C.noIntervaloIA : C.noIntervalo) : 1)
      if (custo > 0) ajuste[l] = { pontos: Math.min(C.teto, (ajusteAgora(l)?.pontos ?? 0) + custo), ate: minuto + C.minutos }
    }
    for (const p of pecasMudadas) {
      mudouEm[l][p] = minuto
      confirmadasAntes[outro(l)].delete(p)
    }
    recalcularPlano(l)
    // A torcida (e o rival) ve a formacao e a postura; o resto do plano so o auxiliar do rival le com o tempo
    const visivel = [parcial.postura && parcial.postura !== antiga.postura ? NOME_POSTURA[parcial.postura] : null, mudouFormacao ? `formação ${nova.formacao}` : null].filter(Boolean)
    const detalhe = visivel.length ? visivel.join(', ') + (pecasMudadas.length ? ' e novas instruções' : '') : 'novas instruções'
    evento('tatica', l, dizer('tatica', { time: tv.base.nome, detalhe }), null, null, bola)
  }

  /** Narracao quando o auxiliar de um tecnico confirma pecas do plano do rival. */
  const narrarLeituras = () => {
    for (const o of [0, 1] as const) {
      // Tudo ja lido (o caso comum depois dos 18'): nada a calcular neste minuto
      if (t[o].base.controle === 'ia' || confirmadasAntes[o].size === PECAS_LIDAS.length) continue
      const l2 = leituraDoRival(o)
      const novas = PECAS_LIDAS.filter((p) => l2.pecas[p].nivel === 'certeza' && !confirmadasAntes[o].has(p))
      if (!novas.length) continue
      for (const p of novas) confirmadasAntes[o].add(p)
      const nomes = novas.map((p) => nomeDaPecaLida(p, l2.pecas[p].valor ?? ''))
      evento('lance', o, `Leitura do auxiliar do ${t[o].base.nome}: o ${t[outro(o)].base.nome} joga com ${nomes.join(', ')}.`, null, null, bola)
    }
  }

  const trocarPlano = (l: Lado, plano: number) => {
    const p = t[l].base.planos[plano]
    if (!p) return
    mudarTatica(l, p)
    // Prancheta com as vagas dos planos B e C arrumadas pelo tecnico: cada plano poe os 11 nas vagas dele (o A, na ordem dos titulares)
    const vp = t[l].base.vagasDosPlanos
    if (vp && vp.some((x) => x)) {
      const ordem = plano === 0 ? t[l].base.titulares.map((j) => j.id) : vp[plano] ?? null
      posicionarComOrdem(l, ordem)
    }
  }

  const posicionarComOrdem = (l: Lado, ordem: readonly string[] | null) => {
    const tv = t[l]
    const jogadores = ativos(l)
    const vagas = FORMACOES[tv.tatica.formacao]
    if (jogadores.length !== vagas.length) return reposicionar(l)
    for (const { jogador, vaga } of realocarComOrdem(
      jogadores.map((x) => x.j),
      vagas,
      ordem,
    )) {
      const x = tv.todos.get(jogador.id)
      if (!x) continue
      x.vaga = vaga
      x.fam = FATOR_FAMILIARIDADE[familiaridade(jogador.posicao, vaga.posicao, jogador.ficha)]
    }
  }

  const reposicionar = (l: Lado) => {
    const tv = t[l]
    const jogadores = ativos(l)
    const vagas = FORMACOES[tv.tatica.formacao]
    // Com expulsoes, sobram vagas: tira primeiro as mais ofensivas
    const usadas = [...vagas].sort((a, b) => b.y - a.y).slice(0, jogadores.length)
    const alocados = realocar(
      jogadores.map((p) => p.j),
      usadas,
    )
    for (const { jogador, vaga } of alocados) {
      const p = tv.todos.get(jogador.id)
      if (!p) continue
      p.vaga = vaga
      p.fam = FATOR_FAMILIARIDADE[familiaridade(jogador.posicao, vaga.posicao, jogador.ficha)]
    }
  }

  const usarCarta = (l: Lado, carta: CartaTatica): string | null => {
    const tv = t[l]
    const m = metade()
    if (fase !== 'primeiro_tempo' && fase !== 'segundo_tempo') return 'As cartas só valem com a bola rolando.'
    if (tv.cargasUsadas[m] >= B.carta.cargasPorTempo) return 'Sem cargas neste tempo.'
    if (cartaAtiva(l, carta)) return 'Essa carta já está valendo.'
    tv.cargasUsadas[m]++
    tv.cartas.push({ carta, ate: minuto + B.carta.duracao })
    if (carta === 'anular_craque') {
      const rival = ativos(outro(l)).filter((p) => p.vaga.posicao !== 'GOL')
      const craque = rival.reduce((m2, p) => (forcaNaVaga(p.j, p.vaga.posicao) > forcaNaVaga(m2.j, m2.vaga.posicao) ? p : m2), rival[0])
      craqueAnulado[l] = craque?.j.id ?? null
    }
    evento('carta', l, dizer('carta', { time: tv.base.nome, detalhe: NOME_CARTA[carta] }), null, null, bola)
    return null
  }

  // ------------------------------------------------------------ fases

  const iniciar = () => {
    fase = 'primeiro_tempo'
    minuto = 0
    posse = criarRng(hashSeed(ctx.seed, 'saida')).chance(0.5) ? 0 : 1
    reinicio = { tipo: 'saida', time: posse }
    segura(null)
    evento('inicio', posse, dizer('inicio', { time: t[posse].base.nome }), null, null, { x: 50, y: 50 })
    if (especial?.id === 'festa_torcida') {
      const F = EV.festa_torcida
      const casa = t[0].base.nome
      evento(
        'especial',
        0,
        `Festa da torcida do ${casa}! Mosaico nas cores do clube, bandeirão descendo pela arquibancada, papel picado e a torcida cantando sem parar. A diretoria bancou a festa: +${Math.round(F.bonus * 100)}% de força para o ${casa} em casa.`,
        null,
        null,
        bola,
      ).especial = 'festa'
      if (especial.sinalizadores) {
        evento(
          'especial',
          0,
          `Sua torcida levou sinalizadores e fumaças e a neblina tomou conta do campo. Fumaça vermelha cobrindo o gramado: mais +${Math.round(F.sinalizadores.bonus * 100)}% para o ${casa}, mas ninguém enxerga direito. Stats ao Vivo e Radar fora do ar até os ${F.sinalizadores.fumacaAte}'.`,
          null,
          null,
          bola,
        ).especial = 'sinalizadores'
      }
      if (especial.bubassauro) {
        evento(
          'especial',
          0,
          `Efeito Flávio Bubassauro sumindo na neblina, os bônus de mandante foram anulados. O dinossaurinho de terno preto e gravata vermelha atravessa o gramado, acena para a torcida e desaparece na fumaça levando junto o +${Math.round((F.bonus + F.sinalizadores.bonus) * 100)}% da festa. A fumaça fica.`,
          null,
          null,
          bola,
        ).especial = 'bubassauro'
      }
      // A parada vem depois da narracao: o Bubassauro anda ate a neblina com o jogo parado
      if (especial.sinalizadores) gravar({ a: 'pausa', motivo: 'festa', segundos: especial.bubassauro ? 4.5 : 2.5 })
    }
    if (especial?.id === 'churrasco') {
      const C = EV.churrasco
      evento(
        'especial',
        especial.lado,
        `Churrasco liberado na concentração do ${t[especial.lado].base.nome}: picanha na brasa, pagode e resenha até tarde. O grupo entra em campo fechado: +${C.moral} de moral e +${C.entrosamento} de entrosamento.`,
        null,
        null,
        bola,
      ).especial = 'churrasco'
    }
  }

  const disputaDePosse = (): Lado => {
    const v0 = forcaMeio(0) + estilo(0).posse + chuvaNaPosse(0) + linha(0).posse + marcacao(0).pressao * 0.25 + (cartaAtiva(0, 'cera') && placar[0] > placar[1] ? 4 : 0)
    const v1 = forcaMeio(1) + estilo(1).posse + chuvaNaPosse(1) + linha(1).posse + marcacao(1).pressao * 0.25 + (cartaAtiva(1, 'cera') && placar[1] > placar[0] ? 4 : 0)
    return rng.chance(chanceDuelo(v0, v1, 0.5)) ? 0 : 1
  }

  /** Intoxicacao do churrasco (e o Modo Romario 94 do centroavante). */
  const intoxicacao = () => {
    if (!especial) return
    intoxicou = true
    const l = especial.lado
    const C = EV.churrasco
    const atacantes = ativos(l).filter((p) => p.vaga.posicao === 'ATA' || p.j.posicao === 'ATA')
    const romario = especial.romario && atacantes.length > 0 ? atacantes.reduce((m, p) => (p.j.ficha.finalizacao > m.j.ficha.finalizacao ? p : m), atacantes[0]) : null
    const candidatos = ativos(l).filter((p) => p.vaga.posicao !== 'GOL' && p !== romario).sort((a, b) => (a.j.id < b.j.id ? -1 : 1))
    const doentes = rngEv.embaralhar(candidatos).slice(0, C.intoxicacao.jogadores)
    for (const p of doentes) {
      p.energia = Math.max(0, p.energia - C.intoxicacao.energia)
      enjoados.add(p.j.id)
    }
    const nomesDoentes = doentes.map((p) => p.j.nome).join(' e ')
    const varios = doentes.length > 1
    evento(
      'especial',
      l,
      `Intoxicação alimentar no ${t[l].base.nome}! A maionese do churrasco ficou fora da geladeira: ${nomesDoentes} ${varios ? 'passam' : 'passa'} mal em campo, ${varios ? 'verdes' : 'verde'} de enjoo e com a mão na barriga. -${C.intoxicacao.energia} de energia e cansaço 50% mais rápido: hora de pensar numa substituição.`,
      doentes[0] ?? null,
      doentes[1] ?? null,
      bola,
    ).especial = 'intoxicacao'
    if (romario) {
      romarioId = romario.j.id
      evento(
        'especial',
        l,
        `Modo Romário 94! ${romario.j.nome} comeu por dois no churrasco e quase não sai do lugar (velocidade, aceleração e fôlego ${Math.round((1 - C.romario.lentidao) * 100)}% menores)... mas dentro da área virou matador: finalização e compostura ${C.romario.finalizacao}.`,
        romario,
        null,
        pontoDe(romario),
      ).especial = 'romario'
    }
  }

  /** Apagao do refletor no 2o tempo, quando o time do tecnico nao esta ganhando. */
  const tentarApagao = (): boolean => {
    if (especial?.id !== 'apagao' || apagao || fase !== 'segundo_tempo') return false
    const A = EV.apagao
    const l = especial.lado
    if (minuto < A.aPartirDe || minuto > A.ate || placar[l] > placar[outro(l)]) return false
    apagao = { pendente: true, escolha: null, ate: minuto }
    acrescimos.segundo += A.acrescimo
    segura(null)
    // Narracao antes da parada: o campo apaga junto com ela
    evento(
      'especial',
      l,
      `Apagão! O gerador falhou e os refletores se apagam um a um: no escuro só aparecem as linhas do campo e a bola. O relógio parou (+${A.acrescimo} minutos de acréscimo) e a narração reclama: "assim não dá para trabalhar, gente!" O técnico do ${t[l].base.nome} decide: esfriar ou pressionar no escuro?`,
      null,
      null,
      bola,
    ).especial = 'apagao'
    gravar({ a: 'pausa', motivo: 'apagao', segundos: 2.5 })
    return true
  }

  const resolverApagao = (): Evento[] => {
    const inicio = eventos.length
    if (!apagao || !especial) return []
    const l = especial.lado
    const escolha: EscolhaApagao = t[l].escolhaApagao ?? 'esfriar'
    apagao = { pendente: false, escolha, ate: minuto + EV.apagao[escolha].minutos }
    const A = EV.apagao
    const texto =
      escolha === 'esfriar'
        ? `${t[l].base.nome} manda esfriar o jogo no escuro: bola no pé, toque para o lado e ninguém se arrisca. Por ${A.esfriar.minutos} minutos o ${t[outro(l)].base.nome} perde os bônus de ataque, joga com -${-A.esfriar.ataqueRival} no ataque e metade dos lances morre antes de nascer.`
        : `${t[l].base.nome} aproveita a confusão e pressiona no escuro! Por ${A.pressionar.minutos} minutos, marcação e desarme em dobro... mas o juiz está de olho: cada falta pode virar vermelho direto (${Math.round(A.pressionar.vermelhoNaFalta * 100)}%).`
    evento('especial', l, texto, null, null, bola).especial = 'apagao_escolha'
    return eventos.slice(inicio)
  }

  /** Efeitos do evento no minuto. true = o minuto passou sem lance (jogo parado ou travado). */
  const especialNoMinuto = (): boolean => {
    if (!especial) return false
    if (especial.id === 'churrasco' && especial.intoxicacao && !intoxicou && fase === 'primeiro_tempo' && minuto >= EV.churrasco.intoxicacao.minuto) intoxicacao()
    if (especial.id === 'festa_torcida' && especial.sinalizadores && fase === 'primeiro_tempo' && minuto === EV.festa_torcida.sinalizadores.fumacaAte) {
      const segue = especial.bubassauro ? 'A festa já não vale nada (culpa do Bubassauro).' : `O +${Math.round(bonusDaFesta(especial) * 100)}% da festa continua valendo.`
      evento('especial', 0, `A fumaça dos sinalizadores se dissipa: dá para ver o jogo de novo. Stats ao Vivo e Radar de volta. ${segue}`, null, null, bola).especial = 'fumaca_some'
    }
    if (apagao && !apagao.pendente && minuto === apagao.ate + 1) {
      const fim = apagao.escolha === 'esfriar' ? 'O jogo travado acabou' : 'Acabou a pressão no escuro (e o risco de vermelho)'
      evento('especial', especial.lado, `A luz voltou! Os refletores acendem de novo, a torcida aplaude o eletricista e o jogo segue normal. ${fim}.`, null, null, bola).especial = 'luz_volta'
    }
    if (caramelo && minuto >= caramelo.ate && caramelo.trecho >= 0) {
      // Trechos que sobraram (fim de tempo no meio do show) entram antes da saida
      while (caramelo.trecho < EV.caramelo.minutos) trechoDoCaramelo()
      caramelo.trecho = -1
      bola = { x: 50, y: 50 }
      evento(
        'especial',
        especial.lado,
        `O gandula pegou o caramelo no colo e levou para fora, sob aplausos da arquibancada. Foram ${EV.caramelo.minutos} minutos sem a bola rolar: bola ao chão!${bencaoRestante > 0 ? ' A poça continua lá na trave...' : ''}`,
        null,
        null,
        bola,
      ).especial = 'caramelo_sai'
      reinicio = { tipo: 'saida', time: posse }
      return true
    }
    // Caramelo: o relogio corre, a bola nao; cada minuto mostra mais um trecho do show
    if (carameloEmCampo()) {
      trechoDoCaramelo()
      return true
    }
    if (tentarApagao()) return true
    // Esfriar no escuro: metade dos minutos passa sem lance
    if (apagao && !apagao.pendente && apagao.escolha === 'esfriar' && minuto <= apagao.ate && rngEv.chance(EV.apagao.esfriar.semLance)) return true
    return false
  }

  // ------------------------------------------------------------ o que decidiu o jogo (so leitura, sem rng)
  const fatorZero = (): FatoresDoJogo => ({ elenco: 0, mando: 0, moral: 0, plano: 0, counter: 0, cartas: 0, rituais: 0, trocas: 0 })
  const somaFatores: [FatoresDoJogo, FatoresDoJogo] = [fatorZero(), fatorZero()]
  let minutosAmostrados = 0
  const forcaGuardada = new Map<string, number>()
  const forcaEmCampo = (p: EmCampo) => {
    const chave = `${p.j.id}|${p.vaga.posicao}`
    let f = forcaGuardada.get(chave)
    if (f === undefined) {
      f = forcaNaVaga(p.j, p.vaga.posicao)
      forcaGuardada.set(chave, f)
    }
    return f
  }
  /** Fotografa, a cada minuto, quanto cada fator soma nos duelos de cada lado. */
  const amostrarFatores = () => {
    minutosAmostrados++
    for (const l of [0, 1] as const) {
      const tv = t[l]
      const s = somaFatores[l]
      const rival = outro(l)
      // Elenco: forca media dos 11 em campo (expulsao conta como vaga vazia)
      s.elenco += ativos(l).reduce((n, p) => n + forcaEmCampo(p), 0) / 11
      if (l === 0 && !ataqueApagado(l)) s.mando += ctx.bonusMandante * 65
      s.moral += ((tv.moral - 70) / 10) * B.moral.pontosPorDez + ((tv.base.entrosamento - 50) / 10) * B.entrosamento.pontosPorDez + (metade() === 1 ? pontosPrelecao[l] : 0) + pontosCapitao(l) + raca(l)
      s.plano += pontosPlano[l]
      s.counter += vantagemNoConfronto(tv.tatica, t[rival].tatica, !formaA)
      const nRival = ativos(rival).length
      s.cartas += impulsoDaCarta(l) + (cartaAtiva(l, 'anular_craque') && craqueAnulado[l] && nRival > 0 ? B.carta.anular / nRival : 0)
      if (ctx.bichoDobrado?.[l]) s.rituais += BICHO_DOBRADO.bonus * 65 * (BICHO_DOBRADO.atributos.length / 10)
      if (ctx.caldeirao && l === 1 && metade() === 0) s.rituais -= CALDEIRAO.pontos
      const aj = ajusteAgora(l)
      if (aj) s.trocas -= aj.pontos
    }
  }
  const fatoresMedios = (l: Lado): FatoresDoJogo => {
    const m = fatorZero()
    for (const f of FATORES_DO_JOGO) m[f] = minutosAmostrados ? Math.round((somaFatores[l][f] / minutosAmostrados) * 10) / 10 : 0
    return m
  }

  /** Um minuto de jogo. Sem lance (Forma A, o 1o minuto do passo): so o relogio, o cansaco e as decisoes.
   *  Devolve true se o minuto ja teve o seu lance (ou um evento especial ocupou o passo). */
  const minutoDeJogo = (comLance = true): boolean => {
    drenar()
    sortearLesoes()
    decisoes()
    narrarLeituras()
    amostrarFatores()
    if (especialNoMinuto()) return true
    if (!comLance) {
      faltaSemLance()
      return false
    }
    posse = disputaDePosse()
    t[posse].stats.posseMinutos++
    // Cera: quem esta ganhando e usa a carta faz o tempo passar sem lance
    const ceraDe = ([0, 1] as const).find((l) => cartaAtiva(l, 'cera') && placar[l] > placar[outro(l)])
    if (ceraDe !== undefined && rng.chance(B.carta.ceraSemLance)) {
      gravar({ a: 'cera', time: ceraDe, jogadorId: abrirJogada(ceraDe).j.id })
      if (rng.chance(0.06)) {
        const enrolao = sortearPonderado(rng, ativos(ceraDe), () => 1)
        if (enrolao) cartao(enrolao, 3)
      }
      return true
    }
    jogada(posse)
    return true
  }

  const fimDoTempo = (proxima: Fase, tipo: TipoEvento, frase: Frase) => {
    fase = proxima
    acrescimo = 0
    evento(tipo, null, dizer(frase, {}), null, null, { x: 50, y: 50 })
  }

  const empatado = () => {
    if (!ctx.decisao) return false
    return placar[0] + ctx.decisao.agregado[0] === placar[1] + ctx.decisao.agregado[1]
  }

  /** Ordem dos batedores: a escolhida pelo tecnico primeiro, completada pela automatica (n de cada lado). */
  const ordemDoTime = (l: Lado, n: number): string[] => {
    const elegiveis = ativos(l).map((p) => ({ ...cobrador(p), goleiro: p.vaga.posicao === 'GOL' }))
    const escolhida = t[l].ordemPenaltis?.filter((id, i, lista) => lista.indexOf(id) === i && elegiveis.some((c) => c.id === id)) ?? []
    const auto = ordemAutomatica(elegiveis).filter((id) => !escolhida.includes(id))
    return [...escolhida, ...auto].slice(0, n)
  }

  const iniciarDisputa = () => {
    fase = 'penaltis'
    // Numero igual de batedores: o time com mais jogadores em campo deixa os excedentes de fora
    const n = Math.min(ativos(0).length, ativos(1).length)
    disputa = novaDisputa(ctx.seed, [ordemDoTime(0, n), ordemDoTime(1, n)])
    evento('disputa_penaltis', null, dizer('disputa', {}), null, null, { x: 50, y: 95 })
  }

  const cobrancaDaDisputa = () => {
    if (!disputa) return
    const vez = vezDe(disputa)
    if (vez === null) return
    const batedorId = proximoBatedor(disputa, vez)
    const b = t[vez].todos.get(batedorId) ?? ativos(vez)[0]
    const g = goleiro(outro(vez))
    const eb = t[vez].escolhaBatedor ?? escolhaBatedorIA(cobrador(b), rngPen)
    const eg = t[outro(vez)].escolhaGoleiro ?? escolhaGoleiroIA(cobrador(g), b.j.historicoPenaltis, rngPen)
    t[vez].escolhaBatedor = null
    t[outro(vez)].escolhaGoleiro = null
    const ctxP = contextoDaCobranca(disputa, vez, ctx.clima.tempo, ctx.importancia === 'mata_mata')
    const r = resolverCobranca(cobrador(b), cobrador(g), eb, eg, ctxP, rngPen)
    gravar({ a: 'bola_parada', tipo: 'penalti', time: vez, batedorId: b.j.id, ponto: pontoAtaque(0, 50, 89) })
    gravar({ a: 'chute', jogadorId: b.j.id, goleiroId: g.j.id, cabeca: false, resultado: r.resultado, destino: destinoPenalti(0, eb.zona, r.resultado), bloqueadorId: null, mergulhoX: mergulhoPenalti(0, eg.zona) })
    disputa = registrarCobranca(disputa, { time: vez, batedorId: b.j.id, batedorNome: b.j.nome, goleiroId: g.j.id, escolhaBatedor: eb, escolhaGoleiro: eg, resultado: r.resultado })
    if (r.resultado === 'defesa') g.nota += 0.4
    if (r.resultado !== 'gol') b.nota -= 0.4
    const placarP = `${t[0].base.sigla} ${disputa.placar[0]} x ${disputa.placar[1]} ${t[1].base.sigla} (pênaltis)`
    const frase: Frase = r.resultado === 'gol' ? 'cobrancaGol' : r.resultado === 'defesa' ? 'cobrancaDefesa' : r.resultado === 'fora' ? 'cobrancaFora' : 'cobrancaTrave'
    const e = evento('cobranca', vez, narrar(rngTexto, frase, { jogador: b.j.nome, outro: g.j.nome, placar: placarP }), b, g, pontoAtaque(vez, 50, 97))
    e.resultadoCobranca = r.resultado
    e.escolhasPenalti = { batedor: eb, goleiro: eg }
    if (disputa.vencedor !== null) encerrar()
  }

  const encerrar = () => {
    fase = 'encerrada'
    const venc = vencedor()
    for (const l of [0, 1] as const) {
      const ajuste = venc === null ? 0 : venc === l ? 0.3 : -0.3
      for (const p of [...t[l].emCampo, ...saidos.filter((s) => s.time === l)]) {
        p.nota += ajuste
        if (placar[outro(l)] === 0 && pesoDefesa(p.vaga) > 0.6) p.nota += 0.4
        if (p.vaga.posicao === 'GOL' && placar[outro(l)] === 0) p.nota += 0.3
      }
    }
    evento('fim', null, dizer('fim', {}), null, null, { x: 50, y: 50 })
  }

  const vencedor = (): Lado | null => {
    if (disputa?.vencedor !== undefined && disputa?.vencedor !== null) return disputa.vencedor
    const a = placar[0] + (ctx.decisao?.agregado[0] ?? 0)
    const b = placar[1] + (ctx.decisao?.agregado[1] ?? 0)
    if (a === b) return null
    return a > b ? 0 : 1
  }

  const avancar = (): Evento[] => {
    const inicio = eventos.length
    if (fase === 'encerrada') return []
    if (penaltiPendente) return cobrarPenaltiDoJogo()
    if (apagao?.pendente) return resolverApagao()
    if (fase === 'pre_jogo') {
      // Treino de penaltis: os dois times vao direto para a marca da cal
      if (ctx.soPenaltis) iniciarDisputa()
      else iniciar()
      return eventos.slice(inicio)
    }
    if (fase === 'intervalo') {
      fase = 'segundo_tempo'
      minuto = 45
      acrescimo = 0
      aplicarPrelecoes()
      posse = outro(posse)
      reinicio = { tipo: 'saida', time: posse }
      segura(null)
      evento('inicio_segundo_tempo', posse, dizer('segundoTempo', {}), null, null, { x: 50, y: 50 })
      return eventos.slice(inicio)
    }
    if (fase === 'fim_tempo_normal') {
      fase = 'prorrogacao_1'
      minuto = 90
      acrescimo = 0
      reinicio = { tipo: 'saida', time: posse }
      segura(null)
      evento('prorrogacao', null, dizer('prorrogacao', {}), null, null, { x: 50, y: 50 })
      return eventos.slice(inicio)
    }
    if (fase === 'intervalo_prorrogacao') {
      fase = 'prorrogacao_2'
      minuto = 105
      acrescimo = 0
      reinicio = { tipo: 'saida', time: outro(posse) }
      segura(null)
      return eventos.slice(inicio)
    }
    if (fase === 'penaltis') {
      cobrancaDaDisputa()
      return eventos.slice(inicio)
    }
    // Minuto de bola rolando
    const limites: Record<string, [number, number]> = {
      primeiro_tempo: [45, acrescimos.primeiro],
      segundo_tempo: [90, acrescimos.segundo],
      prorrogacao_1: [105, acrescimos.pr1],
      prorrogacao_2: [120, acrescimos.pr2],
    }
    const [fimTempo, extra] = limites[fase]
    const fimDoTempoChegou = () => minuto >= fimTempo && acrescimo >= extra
    // Forma A: 2 minutos por passo, o lance no ultimo (no 1o o relogio anda e pode sair uma falta no meio)
    const minutosNoPasso = formaA ? 2 : 1
    for (let i = 0; i < minutosNoPasso; i++) {
      if (minuto < fimTempo) minuto++
      else acrescimo++
      const ultimo = i === minutosNoPasso - 1 || fimDoTempoChegou()
      if (minutoDeJogo(ultimo) || ultimo) break
    }
    if (penaltiPendente) return eventos.slice(inicio)
    if (fimDoTempoChegou()) {
      if (fase === 'primeiro_tempo') {
        fimDoTempo('intervalo', 'intervalo', 'intervalo')
      } else if (fase === 'segundo_tempo') {
        if (empatado() && ctx.decisao?.prorrogacao) fimDoTempo('fim_tempo_normal', 'intervalo', 'intervalo')
        else if (empatado() && ctx.decisao?.penaltis) iniciarDisputa()
        else encerrar()
      } else if (fase === 'prorrogacao_1') {
        fimDoTempo('intervalo_prorrogacao', 'intervalo', 'intervalo')
      } else if (fase === 'prorrogacao_2') {
        if (empatado() && ctx.decisao?.penaltis) iniciarDisputa()
        else encerrar()
      }
    }
    return eventos.slice(inicio)
  }

  const aplicarPrelecoes = () => {
    for (const l of [0, 1] as const) {
      const tv = t[l]
      const dif = placar[l] - placar[outro(l)]
      const p: Prelecao = tv.prelecao ?? (tv.base.controle === 'ia' ? (dif < 0 ? 'cobrar_raca' : dif > 0 ? 'elogiar' : 'corrigir') : 'corrigir')
      tv.prelecao = p
      // Prelecao certa para o placar vale pontos em tudo no 2o tempo; a errada tira (revisao de 2026-12-25:
      // antes ela mexia so na moral e a escolha "certa" rendia menos que nao escolher nada)
      const P = B.prelecao
      pontosPrelecao[l] =
        p === 'corrigir' ? P.corrigir : p === 'cobrar_raca' ? (dif < 0 ? P.certa : dif > 0 ? -P.errada : P.meio) : dif > 0 ? P.certa : dif === 0 ? P.meio : -P.errada
      // Intervalo recupera um pouco do folego
      for (const j of ativos(l)) j.energia = Math.min(100, j.energia + 4 + j.j.ficha.resistencia / 50)
    }
  }

  const aplicar = (c: Comando): string | null => {
    const tv = t[c.time]
    if (fase === 'encerrada') return 'O jogo acabou.'
    switch (c.tipo) {
      case 'substituir': {
        const sai = tv.emCampo.find((p) => p.j.id === c.sai && !p.saiu)
        const entra = tv.banco.find((j) => j.id === c.entra)
        if (!sai || !entra) return 'Substituição inválida.'
        if (fase === 'penaltis') return 'Na disputa de pênaltis não há substituições.'
        return substituir(c.time, sai, entra)
      }
      case 'tatica':
        mudarTatica(c.time, c.tatica)
        return null
      case 'plano':
        if (!tv.base.planos[c.plano]) return 'Plano inexistente.'
        trocarPlano(c.time, c.plano)
        return null
      case 'carta':
        return usarCarta(c.time, c.carta)
      case 'prelecao':
        if (fase !== 'intervalo') return 'A preleção é no intervalo.'
        tv.prelecao = c.prelecao
        return null
      case 'penalti_batedor':
        tv.escolhaBatedor = c.escolha
        return null
      case 'penalti_goleiro':
        tv.escolhaGoleiro = c.escolha
        return null
      case 'ordem_penaltis': {
        if (disputa && disputa.cobrancas.length > 0) return 'A ordem já foi entregue ao árbitro.'
        tv.ordemPenaltis = [...c.ordem]
        // Disputa ja sorteada mas sem cobranca: o tecnico ainda pode mudar a lista
        if (disputa) {
          const ordem: [string[], string[]] = [...disputa.ordem]
          ordem[c.time] = ordemDoTime(c.time, disputa.ordem[c.time].length)
          disputa = { ...disputa, ordem }
        }
        return null
      }
      case 'mind_game':
        if (!disputa) return 'Mind games só na disputa de pênaltis.'
        disputa = usarMindGame(disputa, c.time, c.mindGame)
        return null
      case 'trocar_posicao': {
        if (fase === 'penaltis') return 'Na disputa de pênaltis não dá para mudar posições.'
        const a = ativos(c.time).find((p) => p.j.id === c.a)
        const b = ativos(c.time).find((p) => p.j.id === c.b)
        if (!a || !b || a === b) return 'Escolha dois jogadores em campo.'
        const vaga = a.vaga
        a.vaga = b.vaga
        b.vaga = vaga
        a.fam = FATOR_FAMILIARIDADE[familiaridade(a.j.posicao, a.vaga.posicao, a.j.ficha)]
        b.fam = FATOR_FAMILIARIDADE[familiaridade(b.j.posicao, b.vaga.posicao, b.j.ficha)]
        evento('tatica', c.time, dizer('tatica', { time: tv.base.nome, detalhe: `${a.j.nome} vai para ${a.vaga.posicao} e ${b.j.nome} para ${b.vaga.posicao}` }), null, null, bola)
        return null
      }
      case 'marcacao_individual': {
        if (fase === 'penaltis') return 'Na disputa de pênaltis não há marcação.'
        if (c.alvoId === null) {
          if (tv.marcacao) evento('tatica', c.time, dizer('tatica', { time: tv.base.nome, detalhe: 'acabou a marcação individual' }), null, null, bola)
          tv.marcacao = null
          return null
        }
        const alvo = ativos(outro(c.time)).find((p) => p.j.id === c.alvoId)
        if (!alvo) return 'Escolha um jogador do rival que está em campo.'
        const livres = ativos(c.time).filter((p) => p.vaga.posicao !== 'GOL')
        let primeiro: EmCampo | undefined
        if (c.marcadorId) {
          primeiro = livres.find((p) => p.j.id === c.marcadorId)
          if (!primeiro) return 'O marcador precisa ser um jogador de linha do seu time em campo.'
        }
        // O melhor marcador para o marcado: bom de marcacao e perto da vaga dele (lados espelhados)
        const nota = (p: EmCampo) => bloquear(p) * (1.25 - Math.abs(p.vaga.x - (100 - alvo.vaga.x)) / 100) * (0.6 + pesoDefesa(p.vaga) + pesoMeio(p.vaga) * 0.6)
        const ordenados = [...livres].sort((a, b) => nota(b) - nota(a) || (a.j.id < b.j.id ? -1 : 1))
        primeiro ??= ordenados[0]
        if (!primeiro) return 'Não há quem marcar.'
        const segundo = c.dobrar ? ordenados.find((p) => p !== primeiro) : undefined
        const marcadores = segundo ? [primeiro, segundo] : [primeiro]
        tv.marcacao = { alvoId: alvo.j.id, marcadores: marcadores.map((p) => p.j.id), chegarJunto: c.chegarJunto === true }
        const quem = marcadores.map((p) => p.j.nome).join(' e ')
        const jeito = c.chegarJunto ? ', chegando junto' : ''
        evento('tatica', c.time, dizer('tatica', { time: tv.base.nome, detalhe: `${quem} ${marcadores.length > 1 ? 'vão' : 'vai'} marcar ${alvo.j.nome} de perto${jeito}` }), null, null, bola)
        return null
      }
      case 'apagao':
        if (!apagao?.pendente || especial?.lado !== c.time) return 'Não há apagão para decidir.'
        tv.escolhaApagao = c.escolha
        return null
      case 'batedores': {
        const ids = new Set([...tv.emCampo.map((p) => p.j.id), ...tv.banco.map((j) => j.id)])
        for (const id of Object.values(c.batedores)) if (id && !ids.has(id)) return 'Esse jogador não está no seu time.'
        tv.base = { ...tv.base, batedores: { ...tv.base.batedores, ...c.batedores } }
        return null
      }
    }
  }

  const publico = (p: EmCampo): EmCampoPublico => ({
    id: p.j.id, nome: p.j.nome, posicao: p.j.posicao, vaga: p.vaga, energia: Math.round(p.energia), amarelos: p.amarelos,
    expulso: p.expulso, lesionado: p.lesionado, nota: Math.round(limitar(p.nota, N.minimo, N.maximo) * 10) / 10, gols: p.gols, familiaridade: p.fam, realId: p.j.realId ?? null, enjoado: enjoados.has(p.j.id), ponto: pontoDe(p),
  })

  const desempenho = (p: EmCampo): DesempenhoJogador => {
    const fim = p.saiuMinuto ?? (fase === 'encerrada' ? Math.max(90, minuto) : minuto)
    return {
      id: p.j.id, nome: p.j.nome, posicao: p.j.posicao, time: p.time, nota: Math.round(limitar(p.nota, N.minimo, N.maximo) * 10) / 10,
      gols: p.gols, assistencias: p.assistencias, finalizacoes: p.finalizacoes, defesas: p.defesas, desarmes: p.desarmes,
      amarelos: p.amarelos, vermelho: p.expulso, lesionado: p.lesionado, minutos: Math.max(0, fim - p.entrouMinuto), energiaFinal: Math.round(p.energia),
    }
  }

  /** Um passo com o roteiro da transmissao (as acoes de comandos entre passos entram primeiro). */
  const avancarComRoteiro = (): Evento[] => {
    roteiro = pendentes
    pendentes = []
    noPasso = true
    try {
      return avancar()
    } finally {
      noPasso = false
    }
  }

  const efeitoAoVivo = (): EfeitoEspecialAoVivo | null => {
    if (!especial) return null
    const antesDoJogo = fase === 'pre_jogo'
    const primeiro = fase === 'primeiro_tempo'
    return {
      id: especial.id,
      lado: especial.lado,
      fumaca: especial.id === 'festa_torcida' && especial.sinalizadores && (antesDoJogo || (primeiro && minuto < EV.festa_torcida.sinalizadores.fumacaAte)),
      bubassauro: especial.bubassauro && primeiro && minuto <= 1,
      escuro: escuro() && fase !== 'encerrada',
      apagaoPendente: !!apagao?.pendente,
      escolhaApagao: apagao?.escolha ?? null,
      caramelo: carameloEmCampo(),
      bencaoRestante,
      enjoados: [...enjoados],
      romarioId,
    }
  }

  const motor: Motor = {
    aplicar,
    avancar: avancarComRoteiro,
    roteiro: () => roteiro,
    estado: () => ({ fase, minuto, acrescimo, placar: [placar[0], placar[1]], posse, bola, disputa, penaltiPendente, especial: efeitoAoVivo() }),
    terminou: () => fase === 'encerrada',
    emCampo: (l) => t[l].emCampo.filter((p) => !p.saiu).map(publico),
    banco: (l) => t[l].banco,
    tatica: (l) => t[l].tatica,
    planos: (l) => t[l].base.planos.map((x) => lerTatica(x)),
    leituraDoRival: (l) => leituraDoRival(l),
    ajuste: (l) => {
      const a = ajusteAgora(l)
      return a ? { ...a } : null
    },
    treino: (l) => treinos[l],
    planoDeJogo: (l) => ({ encaixe: encaixeDoPlano(t[l].tatica).pontos, treino: pontosDoTreino(treinos[l], t[l].tatica) }),
    batedores: (l) => t[l].base.batedores,
    marcacao: (l) => {
      const m = marcacaoValendo(l)
      return m ? { alvoId: m.alvo.j.id, marcadores: m.marcadores.map((p) => p.j.id), chegarJunto: m.chegarJunto } : null
    },
    estatisticas: () => [copiarStats(t[0].stats), copiarStats(t[1].stats)],
    eventos: () => eventos,
    cargasRestantes: (l) => B.carta.cargasPorTempo - t[l].cargasUsadas[metade()],
    cartasAtivas: (l) => t[l].cartas.filter((c) => c.ate >= minuto),
    substituicoesRestantes: (l) => {
      const naProrrogacao = fase === 'prorrogacao_1' || fase === 'prorrogacao_2' || fase === 'intervalo_prorrogacao'
      return Math.max(0, B.substituicoes.maximo + (naProrrogacao ? B.substituicoes.extrasNaProrrogacao : 0) - t[l].subsFeitas)
    },
    paradasRestantes: (l) => {
      const naProrrogacao = fase === 'prorrogacao_1' || fase === 'prorrogacao_2' || fase === 'intervalo_prorrogacao'
      return Math.max(0, B.substituicoes.paradas + (naProrrogacao ? 1 : 0) - t[l].paradas)
    },
    resultado: () => {
      const todos = [...t[0].emCampo, ...t[1].emCampo, ...saidos].filter((p, i, arr) => arr.indexOf(p) === i)
      const desempenhos = todos.map(desempenho).filter((d) => d.minutos > 0 || d.gols > 0)
      const mvp = desempenhos.reduce<DesempenhoJogador | null>((m, d) => (!m || d.nota > m.nota || (d.nota === m.nota && d.gols > m.gols) ? d : m), null)
      const energias: Record<string, number> = {}
      for (const p of todos) energias[p.j.id] = Math.round(p.energia)
      const cartoes: ResultadoPartida['cartoes'] = []
      for (const p of todos) {
        if (p.expulso) cartoes.push({ jogadorId: p.j.id, tipo: 'vermelho' })
        else if (p.amarelos > 0) cartoes.push({ jogadorId: p.j.id, tipo: 'amarelo' })
      }
      return {
        placar: [placar[0], placar[1]],
        penaltis: disputa ? [disputa.placar[0], disputa.placar[1]] : null,
        vencedor: vencedor(),
        estatisticas: [copiarStats(t[0].stats), copiarStats(t[1].stats)],
        eventos: [...eventos],
        desempenhos,
        mvp,
        energias,
        lesoes: [...lesoes],
        cartoes,
        fatores: [fatoresMedios(0), fatoresMedios(1)],
        auxiliar: [[...feitoDoAuxiliar[0]], [...feitoDoAuxiliar[1]]],
      }
    },
  }
  return motor
}

export const NOME_CARTA: Readonly<Record<CartaTatica, string>> = {
  blitz: 'Blitz / Pressão Alta',
  cera: 'Cera / Esfriar',
  chuveirinho: 'Chuveirinho',
  anular_craque: 'Anular Craque',
}

export const EFEITO_CARTA: Readonly<Record<CartaTatica, string>> = {
  blitz: `Por 10 minutos: +${B.carta.blitz} na pressão sobre a saída rival e +${B.carta.blitzAtaque} no ataque; o time fica exposto atrás (rival +${B.carta.blitzExposto}) e cansa 40% mais rápido.`,
  cera: `Vencendo: o tempo passa sem lance em ${Math.round(B.carta.ceraSemLance * 100)}% dos minutos e o time segura mais a bola por 10 minutos (risco de amarelo).`,
  chuveirinho: `Por 10 minutos o time cruza muito mais, ganha +${B.carta.chuveirinho} nas bolas altas e +${B.carta.chuveirinhoAtaque} no ataque.`,
  anular_craque: `O melhor jogador rival perde ${B.carta.anular} pontos em tudo e recebe ${Math.round(B.carta.anularBola * 100)}% menos a bola por 10 minutos.`,
}

export const NOME_PRELECAO: Readonly<Record<Prelecao, string>> = {
  cobrar_raca: 'Cobrar raça',
  elogiar: 'Elogiar e manter a calma',
  corrigir: 'Corrigir posicionamento',
}
export const EFEITO_PRELECAO: Readonly<Record<Prelecao, string>> = {
  cobrar_raca: 'No 2º tempo. Perdendo: +3 em tudo. Empatando: +1,5. Vencendo: -2 (o time se irrita). Sempre +2 no ataque e na pressão, com mais faltas.',
  elogiar: 'No 2º tempo. Vencendo: +3 em tudo. Empatando: +1,5. Perdendo: -2 (o time relaxa).',
  corrigir: 'No 2º tempo: +1 em tudo e +3 na defesa, em qualquer placar. A escolha segura.',
}

/** Joga a partida inteira de uma vez (IA e Auxiliar decidem tudo), aplicando comandos por minuto. */
export function simularPartida(times: [TimePartida, TimePartida], ctx: ContextoPartida, comandos: ReadonlyArray<{ passo: number; comando: Comando }> = []): ResultadoPartida {
  const motor = criarMotor(times, ctx)
  let passo = 0
  let guarda = 0
  while (!motor.terminou() && guarda++ < 400) {
    for (const c of comandos) if (c.passo === passo) motor.aplicar(c.comando)
    motor.avancar()
    passo++
  }
  return motor.resultado()
}
