// Tipos do motor de partidas (entrada, comandos do tecnico, eventos e resultado).
import type { Arquetipo, Posicao, TracoRPG } from '../../tipos/dominio'
import type { FichaAtributos } from '../atributos'
import type { Clima } from '../estadio/clima'
import type { Tatica } from './tatica'
import type { TreinoTatico } from './planoDeJogo'
import type { EscolhaApagao, EventoEspecialDoJogo } from './eventosEspeciais'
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
  /** Jogador real: id na base real (so para a tela mostrar o lado de campo; o motor nao usa). */
  realId?: string | null
  /** Lado de campo (so a base v2 das ligas novas): fora do lado rende 5% menos (`fatorDaVaga`). */
  lado?: 'E' | 'D' | 'ED'
  /** Jogos pelo clube (so para a tela decidir se o tecnico ja ve os tracos; o motor nao usa). */
  jogosNoClube?: number
  /** So para a tela: idade e jogos na temporada (jovens crescem mais jogando, `bonusDeMinutos`). */
  idade?: number
  jogosTemporada?: number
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
  /** Estilo da casa: treino de cada estilo e formacao (sem historico = IA treina o proprio plano; tecnico sem treino fica neutro). */
  treino?: TreinoTatico | null
  /** Ate 3 planos (slots); o primeiro e o que comeca o jogo. */
  planos: Tatica[]
  /** 11 titulares na ordem das vagas da formacao do plano 1. */
  titulares: JogadorPartida[]
  reservas: JogadorPartida[]
  /** Ordem dos 11 nas vagas dos planos B e C (indice = plano); sem o campo, a arrumacao automatica de sempre. */
  vagasDosPlanos?: readonly (readonly string[] | null)[]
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
  /**
   * Forma A (o padrao, sem o campo): cada passo do motor vale 2 minutos
   * de jogo (1 lance por passo, o relogio, o cansaco, as lesoes e as decisoes contam os 2 minutos) e cada chute
   * vale mais (BALANCEAMENTO_MOTOR.formaA). 1 = o ritmo antigo de 1 lance por minuto (jogos comecados antes).
   */
  passoMinutos?: 1 | 2
  /** Ritual Bicho Dobrado de cada lado: +6% em velocidade, aceleracao, finalizacao e raca no jogo todo. */
  bichoDobrado?: [boolean, boolean]
  /** Ritual Caldeirao Lotado do mandante: o visitante perde pontos em tudo no 1o tempo. */
  caldeirao?: boolean
  /** Ritual Treino Secreto de cada lado: o auxiliar do rival le o plano deste time mais devagar. */
  treinoSecreto?: [boolean, boolean]
  /** Evento Aleatorio de Partida sorteado antes do jogo (no maximo 1), ja com a decisao do tecnico. */
  eventoEspecial?: EventoEspecialDoJogo | null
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
  /** Prancheta ao vivo: troca as vagas de dois jogadores em campo (vale so neste jogo). */
  | { tipo: 'trocar_posicao'; time: Lado; a: string; b: string }
  /** Prancheta ao vivo: capitao e batedores deste jogo. */
  | { tipo: 'batedores'; time: Lado; batedores: Partial<Batedores> }
  /**
   * Prancheta ao vivo: marcacao individual num jogador do rival (alvoId null tira a marcacao).
   * marcadorId vazio = o melhor marcador para a vaga dele; dobrar poe um segundo marcador; chegarJunto e a
   * marcacao fisica (mais faltas e cartoes, cansa e machuca mais o marcado).
   */
  /** Apagao do Refletor: o tecnico escolhe esfriar o jogo ou pressionar no escuro. */
  | { tipo: 'apagao'; time: Lado; escolha: EscolhaApagao }
  | { tipo: 'marcacao_individual'; time: Lado; alvoId: string | null; marcadorId?: string | null; dobrar?: boolean; chegarJunto?: boolean }

/** Marcacao individual valendo (time que marca -> jogador do rival). */
export interface MarcacaoIndividual {
  alvoId: string
  /** 1 marcador, ou 2 quando a marcacao e dobrada. */
  marcadores: string[]
  chegarJunto: boolean
}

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
  /** Evento Aleatorio de Partida (festa, churrasco, apagao, caramelo). */
  | 'especial'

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
  /**
   * Transmissao: quantas acoes do roteiro do passo ja tinham acontecido quando o evento nasceu. A tela
   * so mostra o evento (narracao, placar, banner) quando a animacao chega nesse ponto do lance.
   */
  acao?: number
  /** Evento Aleatorio de Partida: qual momento (a tela dispara a animacao junto com a narracao). */
  especial?: MomentoEspecial
  /** Bencao do Caramelo (trave abencoada): bolas salvas que ainda restam depois desta. */
  bencaoRestante?: number
}

export type MomentoEspecial =
  | 'festa'
  | 'sinalizadores'
  | 'bubassauro'
  | 'fumaca_some'
  | 'churrasco'
  | 'intoxicacao'
  | 'romario'
  | 'apagao'
  | 'apagao_escolha'
  | 'luz_volta'
  | 'caramelo'
  | 'bencao'
  | 'caramelo_sai'
  | 'bencao_trave'

/** Resultado de uma finalizacao como a transmissao mostra. */
export type ResultadoChute = 'gol' | 'defesa' | 'fora' | 'trave' | 'travessao' | 'bloqueio'

/** Bolas paradas que a transmissao arma (posicao dos jogadores antes da cobranca). */
export type TipoBolaParada = 'saida' | 'escanteio' | 'falta' | 'penalti' | 'tiro_de_meta'

/**
 * Roteiro do lance (Transmissao): o que a bola fez em cada passo do motor, na ordem, com os jogadores
 * de verdade que o motor sorteou. So descreve o que ja foi decidido: nunca muda o resultado. Os pontos
 * sao do campo absoluto (mesmo sistema de Ponto).
 */
export type Acao =
  /** O jogador esta com a bola (comeco da jogada ou bola recuperada). */
  | { a: 'domina'; jogadorId: string; ponto: Ponto }
  /** Passe (alto = lancamento ou cruzamento); o receptor domina no ponto. */
  | { a: 'passe'; de: string; para: string; ponto: Ponto; alto: boolean }
  /** Conducao com a bola ate o ponto; o marcador acompanha. */
  | { a: 'conduz'; jogadorId: string; ponto: Ponto; marcadorId: string | null }
  /** Drible no marcador, saindo com a bola no ponto. */
  | { a: 'drible'; jogadorId: string; marcadorId: string; ponto: Ponto }
  /** O defensor toma a bola de quem estava com ela. */
  | { a: 'desarme'; jogadorId: string; vitimaId: string }
  /** O defensor tira a bola de cabeca ou de bico (a jogada morre). */
  | { a: 'corte'; jogadorId: string }
  /**
   * Finalizacao. destino.x = onde a bola cruza a linha do gol (mesma escala de largura de Ponto) e
   * destino.z = altura em metros. Bloqueio para no bloqueador; defesa para nas maos do goleiro.
   */
  | {
      a: 'chute'
      jogadorId: string
      goleiroId: string
      cabeca: boolean
      resultado: ResultadoChute
      destino: { x: number; z: number }
      bloqueadorId: string | null
      /** So no penalti: para onde o goleiro pulou (x na largura do campo, 0 a 100), a escolha do duelo. */
      mergulhoX?: number
    }
  /** Apito do arbitro (o jogo para). */
  | { a: 'apito'; motivo: 'falta' | 'impedimento' | 'penalti'; jogadorId: string | null; vitimaId: string | null }
  | { a: 'cartao'; jogadorId: string; cor: 'amarelo' | 'vermelho' }
  /** Os times se arrumam para a cobranca e o batedor vai para a bola. */
  | { a: 'bola_parada'; tipo: TipoBolaParada; time: Lado; batedorId: string; ponto: Ponto }
  | { a: 'gol'; time: Lado; autorId: string }
  | { a: 'troca'; time: Lado; saiId: string; entraId: string }
  | { a: 'lesao'; jogadorId: string }
  /** Time segura a bola (cera): toques curtos e lentos. */
  | { a: 'cera'; time: Lado; jogadorId: string }
  /** Evento Aleatorio de Partida: o jogo fica parado na tela (cachorro em campo, apagao, festa). */
  /**
   * Parada de evento especial: a bola fica parada enquanto a camada do evento faz o show. `de` e `ate`
   * (0 a 1) dividem um show em trechos seguidos (o caramelo para na trave no meio do show e a Bencao e
   * narrada nessa hora); sem eles o trecho e o show inteiro.
   */
  | { a: 'pausa'; motivo: 'festa' | 'apagao' | 'caramelo'; segundos: number; de?: number; ate?: number }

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
  // Raio-X (pedido do dono em 2026-12-28, aba Stats & Zonas): so contagem, nada aqui muda o resultado.
  /** Chutes com xG de 0,30 ou mais (e penaltis). */
  grandesChances: number
  /** Defesas do goleiro deste time. */
  defesas: number
  /** Ataque por corredor (esquerda, centro, direita do time): jogadas que chegaram ao ultimo terco / tentadas, e o xG. */
  corredores: [Corredor, Corredor, Corredor]
  /** Funil da construcao: quantas jogadas passaram de cada fase (os duelos do motor). */
  funil: { saida: Tentativas; meio: Tentativas; criacao: Tentativas; contra: Tentativas }
  dribles: Tentativas
  enfiadas: Tentativas
  /** Cruzamentos tentados / que viraram cabeceio. */
  cruzamentos: Tentativas
  /** Bolas perdidas na saida de bola, perto do proprio gol. */
  perdasPerigosas: number
  /** Bolas nas costas da defesa: enfiada, contra-ataque ou lancamento que passou. */
  infiltracoes: number
  /** De onde saiu o xG. */
  xgOrigem: { posicional: number; transicao: number; bolaParada: number }
  /** Chance de gol dos chutes no alvo que este time sofreu (o "PSxG"): menos os gols sofridos = gols evitados pelo goleiro. */
  psxgSofrido: number
}

export interface Tentativas {
  tentativas: number
  acertos: number
}

export interface Corredor extends Tentativas {
  xg: number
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

/** O que pesou nos duelos, em pontos de atributo (media dos minutos jogados; 1 ponto = +1 em todos os atributos). */
export type FatorDoJogo = 'elenco' | 'mando' | 'moral' | 'plano' | 'counter' | 'cartas' | 'rituais' | 'trocas'
export const FATORES_DO_JOGO: readonly FatorDoJogo[] = ['elenco', 'mando', 'moral', 'plano', 'counter', 'cartas', 'rituais', 'trocas']
export type FatoresDoJogo = Record<FatorDoJogo, number>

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
  /** Quanto cada fator valeu para cada lado (quadro "O que decidiu o jogo" no Pos-jogo). */
  fatores: [FatoresDoJogo, FatoresDoJogo]
  /** O que o Auxiliar Tecnico de cada tecnico fez sozinho (quadro "O que o Auxiliar fez", item 18 de 2026-12-29); IA fica vazia. */
  auxiliar?: [AcaoDoAuxiliar[], AcaoDoAuxiliar[]]
}

/** Uma decisao automatica do Auxiliar (so anotada: nao mexe no sorteio nem no jogo). */
export interface AcaoDoAuxiliar {
  minuto: number
  tipo: 'plano' | 'cansado' | 'amarelo' | 'lesao'
  texto: string
}
