// Tipos do motor de partidas (entrada, comandos do tecnico, eventos e resultado).
import type { Arquetipo, Posicao, TracoRPG } from '../../tipos/dominio'
import type { FichaAtributos } from '../atributos'
import type { Clima } from '../estadio/clima'
import type { Tatica } from './tatica'
import type { EscolhaBatedor, EscolhaGoleiro, HistoricoPenaltis, MindGame, ResultadoCobranca } from './penaltis'

export type Lado = 0 | 1

export interface JogadorPartida {
  id: string
  nome: string
  /** Posicao natural. */
  posicao: Posicao
  ficha: FichaAtributos
  tracos: readonly TracoRPG[]
  /** Energia ao apito inicial (0 a 100). */
  energia: number
  /** Penaltis anteriores (dossie). */
  historicoPenaltis?: HistoricoPenaltis
}

/** Regras do Auxiliar Tecnico (quando o tecnico nao esta assistindo, ou para ajudar ao vivo). */
export interface RegraTroca {
  minuto: number
  condicao: 'perdendo' | 'empatando' | 'vencendo'
  /** Indice do plano (0 a 2) para o qual trocar. */
  plano: number
}

export interface Auxiliar {
  substituirCansados: boolean
  /** Energia abaixo da qual o auxiliar troca o jogador (40 a 70). */
  limiteEnergia: number
  pouparAmarelados: boolean
  maxSubstituicoes: number
  trocas: RegraTroca[]
}

export const AUXILIAR_PADRAO: Auxiliar = {
  substituirCansados: true,
  limiteEnergia: 55,
  pouparAmarelados: false,
  maxSubstituicoes: 5,
  trocas: [],
}

export interface Batedores {
  capitao: string | null
  penalti: string | null
  falta: string | null
  escanteio: string | null
}

export interface TimePartida {
  clubeId: string
  nome: string
  sigla: string
  /** Cor principal do uniforme em campo (hex), para o placar e o campinho. */
  cor: string
  corSecundaria: string
  arquetipo: Arquetipo | null
  /** 0 a 100 (70 = normal). */
  moral: number
  /** 0 a 100. */
  entrosamento: number
  /** Ate 3 planos (slots); o primeiro e o que comeca o jogo. */
  planos: Tatica[]
  /** 11 titulares na ordem das vagas da formacao do plano 1. */
  titulares: JogadorPartida[]
  reservas: JogadorPartida[]
  batedores: Batedores
  auxiliar: Auxiliar
  controle: 'humano' | 'ia'
}

export type Importancia = 'normal' | 'classico' | 'mata_mata'

export interface ContextoPartida {
  seed: number
  clima: Clima
  /** Nivel do gramado do mandante (1 a 5). */
  gramado: number
  /** Bonus de forca do mandante (fracao; bonusMandante()). 0 em campo neutro. */
  bonusMandante: number
  importancia: Importancia
  /** Time na zona de rebaixamento (o Copeiro rende menos contra eles). */
  naZonaDeRebaixamento: [boolean, boolean]
  /** Jogo que precisa de vencedor: prorrogacao e/ou penaltis se empatar (no agregado). */
  decisao: { prorrogacao: boolean; penaltis: boolean; agregado: [number, number] } | null
  /** Treino de penaltis: o jogo comeca direto na disputa. */
  soPenaltis?: boolean
}

export type CartaTatica = 'blitz' | 'cera' | 'chuveirinho' | 'anular_craque'
export type Prelecao = 'cobrar_raca' | 'elogiar' | 'corrigir'

export type Comando =
  | { tipo: 'substituir'; time: Lado; sai: string; entra: string }
  | { tipo: 'tatica'; time: Lado; tatica: Partial<Tatica> }
  | { tipo: 'plano'; time: Lado; plano: number }
  | { tipo: 'carta'; time: Lado; carta: CartaTatica }
  | { tipo: 'prelecao'; time: Lado; prelecao: Prelecao }
  | { tipo: 'penalti_batedor'; time: Lado; escolha: EscolhaBatedor }
  | { tipo: 'penalti_goleiro'; time: Lado; escolha: EscolhaGoleiro }
  | { tipo: 'ordem_penaltis'; time: Lado; ordem: string[] }
  | { tipo: 'mind_game'; time: Lado; mindGame: MindGame }

export type TipoEvento =
  | 'inicio'
  | 'gol'
  | 'defesa'
  | 'fora'
  | 'trave'
  | 'bloqueio'
  | 'chance'
  | 'falta'
  | 'falta_perigosa'
  | 'amarelo'
  | 'vermelho'
  | 'escanteio'
  | 'impedimento'
  | 'penalti'
  | 'penalti_perdido'
  | 'lesao'
  | 'substituicao'
  | 'tatica'
  | 'carta'
  | 'intervalo'
  | 'inicio_segundo_tempo'
  | 'fim'
  | 'prorrogacao'
  | 'disputa_penaltis'
  | 'cobranca'
  | 'lance'

export interface Ponto {
  /** 0 a 100, largura do campo (esquerda -> direita da TV). */
  x: number
  /** 0 a 100, comprimento: 0 = gol do mandante, 100 = gol do visitante. */
  y: number
}

export interface Evento {
  minuto: number
  /** Acrescimos mostrados como 45+2. */
  acrescimo: number
  tipo: TipoEvento
  time: Lado | null
  jogadorId: string | null
  /** Segundo jogador (assistencia, quem entrou, goleiro que defendeu). */
  outroId: string | null
  texto: string
  /** Onde a bola estava (campinho). */
  bola: Ponto
  resultadoCobranca?: ResultadoCobranca
  /** Penalti: o que cada um escolheu (a tela revela depois do chute). */
  escolhasPenalti?: { batedor: EscolhaBatedor; goleiro: EscolhaGoleiro }
}

export interface Estatisticas {
  posseMinutos: number
  finalizacoes: number
  noAlvo: number
  faltas: number
  escanteios: number
  impedimentos: number
  amarelos: number
  vermelhos: number
  /** Soma dos xG (qualidade das chances). */
  xg: number
  /** Desarmes certos. */
  desarmes: number
  /** Passes certos na construcao (aproximado por jogada). */
  passes: number
}

export interface DesempenhoJogador {
  id: string
  nome: string
  posicao: Posicao
  time: Lado
  nota: number
  gols: number
  assistencias: number
  finalizacoes: number
  defesas: number
  desarmes: number
  amarelos: number
  vermelho: boolean
  lesionado: boolean
  minutos: number
  energiaFinal: number
}

export interface ResultadoPartida {
  placar: [number, number]
  /** Placar dos penaltis, se houve disputa. */
  penaltis: [number, number] | null
  vencedor: Lado | null
  estatisticas: [Estatisticas, Estatisticas]
  eventos: Evento[]
  desempenhos: DesempenhoJogador[]
  mvp: DesempenhoJogador | null
  /** Energia de cada jogador ao fim (para a proxima rodada). */
  energias: Record<string, number>
  lesoes: Array<{ jogadorId: string; rodadas: number }>
  cartoes: Array<{ jogadorId: string; tipo: 'amarelo' | 'vermelho' }>
}
