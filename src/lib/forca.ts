// Sistema de FORCA dos jogadores (0 a 100) e sua EVOLUCAO rodada a rodada.
// Inspirado na ideia classica dos jogos de gestao (forca calculada a partir do
// clube, nao digitada a mao), com regras proprias do Camisa Pesada.
//
// Regras de ouro deste modulo:
// - A forca NUNCA e um dado fixo do jogador: e recalculada no inicio de cada novo
//   jogo (liga) a partir dos dados fixos do jogador e do clube.
// - O sorteio usa o gerador deterministico da liga (Regra R2): a mesma liga mostra
//   a mesma forca em todos os navegadores. Proibido Math.random() aqui.
// - O acumulador da evolucao e INTEIRO em milesimos (0,042 = 42). Somar decimais
//   como 0,1 + 0,2 em ponto flutuante gera 0,30000000000000004 e um jogador
//   poderia evoluir uma rodada antes ou depois em navegadores diferentes.
// - Todos os numeros do balanceamento ficam em BALANCEAMENTO_FORCA: ajuste ali.
// - Evolui ate os 34 anos; declina a partir dos 35 (decisao do dono em 2026-12-14).

import { criarRng, hashSeed, type Rng } from './prng.ts'

// ---------------------------------------------------------------------------
// ESTRUTURA DE DADOS
// ---------------------------------------------------------------------------

/** G = Goleiro, L = Lateral, Z = Zagueiro, M = Meia, A = Atacante. */
export type PosicaoBase = 'G' | 'L' | 'Z' | 'M' | 'A'
export const POSICOES_BASE: readonly PosicaoBase[] = ['G', 'L', 'Z', 'M', 'A']

export const CARACTERISTICAS = [
  'Colocação',
  'Defesa de pênalti',
  'Reflexo',
  'Saída do gol',
  'Armação',
  'Cabeceio',
  'Cruzamento',
  'Desarme',
  'Drible',
  'Finalização',
  'Marcação',
  'Passe',
  'Resistência',
  'Velocidade',
] as const
export type Caracteristica = (typeof CARACTERISTICAS)[number]

/** Pe/lado preferido: D = direito, E = esquerdo. */
export type Lado = 'D' | 'E'

/** Dados FIXOS do jogador (vem do banco e nao mudam durante o jogo, exceto a idade a cada temporada). */
export interface DadosFixosJogador {
  id: string
  nome: string
  posicao: PosicaoBase
  idade: number
  nacionalidade: string
  lado: Lado
  caracteristica1: Caracteristica
  caracteristica2: Caracteristica
  destaque: boolean
  estrela: boolean
  /** 0 a 10 */
  potencial: number
}

/** 1 = primeira divisao ... 4 = quarta; null = clube sem divisao nacional. */
export type DivisaoClube = 1 | 2 | 3 | 4 | null

/** Dados do clube que entram na conta da forca. */
export interface DadosClubeForca {
  /** 5 a 20 */
  nivel: number
  /** 0 a 5 */
  reputacao: number
  divisao: DivisaoClube
  /** 1 a 20: forca do futebol do pais do clube */
  nivelPais: number
}

/** Estado VIVO do jogador dentro de uma liga (nasce de calcularForcaInicial). */
export interface EstadoForca {
  /** 0 a 100 */
  forca: number
  /** Potencial efetivo (estrela com potencial acima de 8 vira 10) */
  potencial: number
  /** Acumulador da evolucao, inteiro em milesimos (1000 = 1 ponto de forca) */
  acumuladorMilesimos: number
}

export type Estilo = 'ofensivo' | 'defensivo' | 'neutro'

// ---------------------------------------------------------------------------
// BALANCEAMENTO (todos os numeros ajustaveis ficam aqui)
// ---------------------------------------------------------------------------

export interface BalanceamentoForca {
  forcaMinima: number
  forcaMaxima: number
  /** Base pela divisao do clube: 1a, 2a, 3a e qualquer outra */
  baseDivisao: { 1: number; 2: number; 3: number; outra: number }
  /** Clube sem divisao: base pela reputacao (5, 4, ou 3 para baixo) */
  baseSemDivisao: { reputacao5: number; reputacao4: number; reputacaoAte3: number }
  /** Nivel do clube acima de 15 e trocado por esta tabela */
  nivelAjustadoAcimaDe15: Record<number, number>
  /** rand(0..N) somado a toda forca inicial */
  sorteioBaseMax: number
  destaque: { bonus: number; sorteioMax: number }
  estrela: { bonus: number; sorteioMax: number }
  /** Multiplicador pelo nivel do pais e do clube */
  multiplicadorPais: {
    /** Paises com nivel ate este valor usam a tabela "fraco" */
    nivelPaisFracoAte: number
    fraco: { clubeAte5: number; clubeAbaixoDe10: number; clube10OuMais: number }
    forte: { clubeAbaixoDe3: number; clubeAbaixoDe5: number; clubeAbaixoDe10: number; clube10OuMais: number }
  }
  /** Estrela com potencial acima deste valor vira potencial maximo */
  potencialEstrelaAcimaDe: number
  potencialMaximo: number
  /** Valor do acumulador (milesimos) que vira 1 ponto de forca */
  limiarAcumulador: number
  /** A partir desta idade o jogador entra em declinio */
  idadeDeclinio: number
  jovem: {
    /** Limite superior (inclusivo) de cada faixa etaria, na ordem das colunas da tabela */
    faixasEtariasAte: readonly [number, number, number, number]
    /** Linhas pelo nivel do clube (minimo de cada linha), da mais alta para a mais baixa */
    linhasNivelClube: ReadonlyArray<{ nivelMinimo: number; chances: readonly [number, number, number, number] }>
    /** Desconto pela forca atual (da faixa mais alta para a mais baixa) */
    descontoPorForca: ReadonlyArray<{ forcaMinima: number; desconto: number }>
    bonusPotencial7a8: number
    bonusPotencial9a10: number
    bonusEstrela: number
    bonusJogouRodada: number
    chanceMinima: number
  }
  veterano: {
    /** fator = idade - idadeBaseFator */
    idadeBaseFator: number
    /** Clube deste nivel desconta do fator (cuida melhor dos veteranos) */
    nivelClubeCuidadoso: number
    descontoFatorClubeCuidadoso: number
    /** Multiplicador pela forca atual: ate 50, 51 a 70, 71 ou mais */
    multiplicadorForcaAte50: number
    multiplicadorForca51a70: number
    multiplicadorForca71Mais: number
    divisor: number
    /** Piso: o declinio nao derruba a forca abaixo disto */
    pisoPorDivisao: { 1: number; 2: number; 3: number; outra: number }
  }
}

export const BALANCEAMENTO_FORCA: BalanceamentoForca = {
  forcaMinima: 0,
  forcaMaxima: 100,
  baseDivisao: { 1: 20, 2: 15, 3: 5, outra: 1 },
  baseSemDivisao: { reputacao5: 22, reputacao4: 15, reputacaoAte3: 5 },
  nivelAjustadoAcimaDe15: { 16: 17, 17: 18, 18: 19, 19: 21, 20: 25 },
  sorteioBaseMax: 2,
  destaque: { bonus: 8, sorteioMax: 1 },
  estrela: { bonus: 9, sorteioMax: 2 },
  multiplicadorPais: {
    nivelPaisFracoAte: 13,
    fraco: { clubeAte5: 0.4, clubeAbaixoDe10: 0.65, clube10OuMais: 0.75 },
    forte: { clubeAbaixoDe3: 0.5, clubeAbaixoDe5: 0.6, clubeAbaixoDe10: 0.7, clube10OuMais: 1.0 },
  },
  potencialEstrelaAcimaDe: 8,
  potencialMaximo: 10,
  limiarAcumulador: 1000,
  // Decisao do dono em 2026-12-14: jogadores evoluem ate os 34 anos e declinam a partir dos 35
  idadeDeclinio: 35,
  jovem: {
    // Colunas: ate 20 anos | 21-24 | 25-28 | 29-34
    faixasEtariasAte: [20, 24, 28, 34],
    linhasNivelClube: [
      { nivelMinimo: 19, chances: [0.16, 0.12, 0.1, 0.08] },
      { nivelMinimo: 15, chances: [0.12, 0.1, 0.08, 0.06] },
      { nivelMinimo: 11, chances: [0.1, 0.08, 0.06, 0.04] },
      { nivelMinimo: Number.NEGATIVE_INFINITY, chances: [0.08, 0.06, 0.04, 0.02] },
    ],
    descontoPorForca: [
      { forcaMinima: 71, desconto: 0.05 },
      { forcaMinima: 51, desconto: 0.04 },
      { forcaMinima: 41, desconto: 0.03 },
      { forcaMinima: 30, desconto: 0.02 },
    ],
    bonusPotencial7a8: 0.05,
    bonusPotencial9a10: 0.07,
    bonusEstrela: 0.01,
    bonusJogouRodada: 0.04,
    chanceMinima: 0.01,
  },
  veterano: {
    // 35 anos = fator 1 (queda suave no primeiro ano de declinio)
    idadeBaseFator: 34,
    nivelClubeCuidadoso: 20,
    descontoFatorClubeCuidadoso: 2,
    multiplicadorForcaAte50: 0.7,
    multiplicadorForca51a70: 1.0,
    multiplicadorForca71Mais: 1.2,
    divisor: 50,
    pisoPorDivisao: { 1: 35, 2: 25, 3: 10, outra: 10 },
  },
}

// ---------------------------------------------------------------------------
// FUNCOES AUXILIARES
// ---------------------------------------------------------------------------

/** Converte uma chance decimal (0,16) em milesimos inteiros (160), sem erro de arredondamento. */
export function emMilesimos(valor: number): number {
  return Math.round(valor * 1000)
}

function limitar(valor: number, minimo: number, maximo: number): number {
  return Math.min(maximo, Math.max(minimo, valor))
}

const CARACTERISTICAS_OFENSIVAS: ReadonlySet<Caracteristica> = new Set<Caracteristica>([
  'Velocidade',
  'Cruzamento',
  'Passe',
  'Finalização',
  'Drible',
  'Armação',
])
const CARACTERISTICAS_DEFENSIVAS: ReadonlySet<Caracteristica> = new Set<Caracteristica>(['Desarme', 'Marcação'])

/**
 * Estilo do jogador. Goleiros e zagueiros: defensivo. Atacantes: ofensivo.
 * Laterais e meias: decide a caracteristica 1; se ela for neutra (ex.: Cabeceio),
 * decide a caracteristica 2; se as duas forem neutras, o estilo e neutro.
 */
export function estiloDoJogador(jogador: Pick<DadosFixosJogador, 'posicao' | 'caracteristica1' | 'caracteristica2'>): Estilo {
  if (jogador.posicao === 'G' || jogador.posicao === 'Z') return 'defensivo'
  if (jogador.posicao === 'A') return 'ofensivo'
  for (const c of [jogador.caracteristica1, jogador.caracteristica2]) {
    if (CARACTERISTICAS_OFENSIVAS.has(c)) return 'ofensivo'
    if (CARACTERISTICAS_DEFENSIVAS.has(c)) return 'defensivo'
  }
  return 'neutro'
}

/** Passo 1: base pela divisao (ou pela reputacao, se o clube nao tiver divisao). */
export function baseDaDivisao(clube: DadosClubeForca, cfg: BalanceamentoForca = BALANCEAMENTO_FORCA): number {
  if (clube.divisao === null) {
    if (clube.reputacao >= 5) return cfg.baseSemDivisao.reputacao5
    if (clube.reputacao === 4) return cfg.baseSemDivisao.reputacao4
    return cfg.baseSemDivisao.reputacaoAte3
  }
  if (clube.divisao === 1) return cfg.baseDivisao[1]
  if (clube.divisao === 2) return cfg.baseDivisao[2]
  if (clube.divisao === 3) return cfg.baseDivisao[3]
  return cfg.baseDivisao.outra
}

/** Passo 2: nivel do clube ajustado (acima de 15 cresce mais rapido). */
export function nivelAjustado(nivelClube: number, cfg: BalanceamentoForca = BALANCEAMENTO_FORCA): number {
  if (nivelClube <= 15) return nivelClube
  return cfg.nivelAjustadoAcimaDe15[Math.min(20, nivelClube)] ?? nivelClube
}

/** Passo 4: multiplicador pelo nivel do pais e do clube. */
export function multiplicadorDoPais(clube: DadosClubeForca, cfg: BalanceamentoForca = BALANCEAMENTO_FORCA): number {
  const m = cfg.multiplicadorPais
  if (clube.nivelPais <= m.nivelPaisFracoAte) {
    if (clube.nivel <= 5) return m.fraco.clubeAte5
    if (clube.nivel < 10) return m.fraco.clubeAbaixoDe10
    return m.fraco.clube10OuMais
  }
  if (clube.nivel < 3) return m.forte.clubeAbaixoDe3
  if (clube.nivel < 5) return m.forte.clubeAbaixoDe5
  if (clube.nivel < 10) return m.forte.clubeAbaixoDe10
  return m.forte.clube10OuMais
}

/** Gerador da forca inicial de UM jogador numa liga (mesma liga + mesmo jogador = mesmo sorteio). */
export function rngDaForca(seedLiga: number, idJogador: string): Rng {
  return criarRng(hashSeed(seedLiga, 'forca-inicial', idJogador))
}

// ---------------------------------------------------------------------------
// FORCA INICIAL
// ---------------------------------------------------------------------------

/**
 * Calcula a forca inicial (0 a 100) no comeco de um novo jogo.
 * Ordem dos sorteios (faz parte do contrato, Regra R2.4): base, destaque (so se for), estrela (so se for).
 */
export function calcularForcaInicial(
  jogador: DadosFixosJogador,
  clube: DadosClubeForca,
  rng: Rng,
  cfg: BalanceamentoForca = BALANCEAMENTO_FORCA,
): EstadoForca {
  let bruta = nivelAjustado(clube.nivel, cfg) + baseDaDivisao(clube, cfg) + rng.inteiro(0, cfg.sorteioBaseMax)
  if (jogador.destaque) bruta += cfg.destaque.bonus + rng.inteiro(0, cfg.destaque.sorteioMax)
  if (jogador.estrela) bruta += cfg.estrela.bonus + rng.inteiro(0, cfg.estrela.sorteioMax)

  const forca = limitar(Math.round(bruta * multiplicadorDoPais(clube, cfg)), cfg.forcaMinima, cfg.forcaMaxima)

  const potencialBase = limitar(jogador.potencial, 0, cfg.potencialMaximo)
  const potencial = jogador.estrela && potencialBase > cfg.potencialEstrelaAcimaDe ? cfg.potencialMaximo : potencialBase

  return { forca, potencial, acumuladorMilesimos: 0 }
}

// ---------------------------------------------------------------------------
// EVOLUCAO POR RODADA
// ---------------------------------------------------------------------------

/** Coluna da tabela de chances pela idade (0 = mais novo). */
function colunaFaixaEtaria(idade: number, cfg: BalanceamentoForca): number {
  const coluna = cfg.jovem.faixasEtariasAte.findIndex((ate) => idade <= ate)
  return coluna === -1 ? cfg.jovem.faixasEtariasAte.length - 1 : coluna
}

/** Chance de evoluir nesta rodada (jogador abaixo da idade de declinio), em milesimos. */
export function chanceEvolucaoMilesimos(
  idade: number,
  estado: EstadoForca,
  jogador: Pick<DadosFixosJogador, 'estrela'>,
  clube: Pick<DadosClubeForca, 'nivel'>,
  jogouRodada: boolean,
  cfg: BalanceamentoForca = BALANCEAMENTO_FORCA,
): number {
  const j = cfg.jovem
  const linha = j.linhasNivelClube.find((l) => clube.nivel >= l.nivelMinimo) ?? j.linhasNivelClube[j.linhasNivelClube.length - 1]
  let chance = emMilesimos(linha.chances[colunaFaixaEtaria(idade, cfg)])
  const desconto = j.descontoPorForca.find((d) => estado.forca >= d.forcaMinima)
  if (desconto) chance -= emMilesimos(desconto.desconto)
  if (estado.potencial >= 9) chance += emMilesimos(j.bonusPotencial9a10)
  else if (estado.potencial >= 7) chance += emMilesimos(j.bonusPotencial7a8)
  if (jogador.estrela) chance += emMilesimos(j.bonusEstrela)
  if (jogouRodada) chance += emMilesimos(j.bonusJogouRodada)
  return Math.max(emMilesimos(j.chanceMinima), chance)
}

/** Quanto o veterano acumula de declinio nesta rodada, em milesimos (0 = nao declina). */
export function declinioMilesimos(
  idade: number,
  estado: EstadoForca,
  clube: Pick<DadosClubeForca, 'nivel'>,
  cfg: BalanceamentoForca = BALANCEAMENTO_FORCA,
): number {
  const v = cfg.veterano
  let fator = idade - v.idadeBaseFator
  if (clube.nivel === v.nivelClubeCuidadoso) fator -= v.descontoFatorClubeCuidadoso
  if (fator <= 0) return 0
  const multiplicador =
    estado.forca <= 50 ? v.multiplicadorForcaAte50 : estado.forca <= 70 ? v.multiplicadorForca51a70 : v.multiplicadorForca71Mais
  return emMilesimos((fator * multiplicador) / v.divisor)
}

/** Piso do declinio pela divisao do clube. */
export function pisoDeclinio(divisao: DivisaoClube, cfg: BalanceamentoForca = BALANCEAMENTO_FORCA): number {
  const p = cfg.veterano.pisoPorDivisao
  if (divisao === 1) return p[1]
  if (divisao === 2) return p[2]
  if (divisao === 3) return p[3]
  return p.outra
}

/**
 * Executa a evolucao de UMA rodada para um jogador. Funcao pura: devolve um novo estado.
 * Abaixo da idade de declinio a forca sobe 1 quando o acumulador completa 1 inteiro;
 * a partir dela, desce 1 (sem passar do piso da divisao). Depois do ponto, o acumulador zera.
 */
export function evoluirRodada(
  estado: EstadoForca,
  jogador: Pick<DadosFixosJogador, 'idade' | 'estrela'>,
  clube: Pick<DadosClubeForca, 'nivel' | 'divisao'>,
  jogouRodada: boolean,
  cfg: BalanceamentoForca = BALANCEAMENTO_FORCA,
): EstadoForca {
  if (jogador.idade < cfg.idadeDeclinio) {
    const acumulador = estado.acumuladorMilesimos + chanceEvolucaoMilesimos(jogador.idade, estado, jogador, clube, jogouRodada, cfg)
    if (acumulador < cfg.limiarAcumulador) return { ...estado, acumuladorMilesimos: acumulador }
    return { ...estado, forca: Math.min(cfg.forcaMaxima, estado.forca + 1), acumuladorMilesimos: 0 }
  }

  const acumulador = estado.acumuladorMilesimos + declinioMilesimos(jogador.idade, estado, clube, cfg)
  if (acumulador < cfg.limiarAcumulador) return { ...estado, acumuladorMilesimos: acumulador }
  const piso = pisoDeclinio(clube.divisao, cfg)
  const forca = estado.forca > piso ? estado.forca - 1 : estado.forca
  return { ...estado, forca: Math.max(cfg.forcaMinima, forca), acumuladorMilesimos: 0 }
}
