// Ficha de 43 atributos (0 a 100) e funcoes taticas por posicao (Secao 9 do CLAUDE.md).
// A FORCA (OVR) nunca e um dado gravado: e sempre calculada aqui a partir dos atributos, pela
// media ponderada da melhor funcao do jogador na posicao.
// Este arquivo nao importa codigo em tempo de execucao (so tipos), para rodar tambem no Node.

import type { Posicao } from '../tipos/dominio.ts'

// ---------------------------------------------------------------------------------------------
// Os 43 atributos

export const ATRIBUTOS_GOLEIRO = [
  'reflexos', 'colocacao', 'saidaDoGol', 'defesaDePenalti', 'jogoAereo', 'encaixe', 'reposicaoComAsMaos', 'jogoComOsPes',
] as const
export const ATRIBUTOS_TECNICOS = [
  'passeCurto', 'passeLongo', 'cruzamento', 'finalizacao', 'chuteDeLonge', 'cabeceio', 'drible', 'dominio', 'tecnica',
  'desarme', 'marcacao', 'cobrancaDeFalta', 'cobrancaDePenalti', 'escanteio',
] as const
export const ATRIBUTOS_FISICOS = ['velocidade', 'aceleracao', 'resistencia', 'forcaFisica', 'impulsao', 'agilidade', 'equilibrio'] as const
export const ATRIBUTOS_MENTAIS = [
  'visaoDeJogo', 'posicionamento', 'compostura', 'decisaoTatica', 'antecipacao', 'concentracao', 'agressividade',
  'trabalhoEmEquipe', 'raca', 'lideranca',
] as const
/** Ocultos: so o arquetipo Olheiro ve. Nao entram na forca. */
export const ATRIBUTOS_OCULTOS = ['potencial', 'regularidade', 'jogosGrandes', 'propensaoALesao'] as const

/** Ordem oficial dos 43 atributos (e a ordem dos numeros no arquivo de atributos congelados). */
export const ATRIBUTOS = [
  ...ATRIBUTOS_GOLEIRO,
  ...ATRIBUTOS_TECNICOS,
  ...ATRIBUTOS_FISICOS,
  ...ATRIBUTOS_MENTAIS,
  ...ATRIBUTOS_OCULTOS,
] as const
export type Atributo = (typeof ATRIBUTOS)[number]
export type AtributoVisivel = Exclude<Atributo, (typeof ATRIBUTOS_OCULTOS)[number]>
export type FichaAtributos = Record<Atributo, number>

export const NOME_ATRIBUTO: Readonly<Record<Atributo, string>> = {
  reflexos: 'Reflexos', colocacao: 'Colocação', saidaDoGol: 'Saída do Gol', defesaDePenalti: 'Defesa de Pênalti',
  jogoAereo: 'Jogo Aéreo', encaixe: 'Encaixe', reposicaoComAsMaos: 'Reposição com as Mãos', jogoComOsPes: 'Jogo com os Pés',
  passeCurto: 'Passe Curto', passeLongo: 'Passe Longo', cruzamento: 'Cruzamento', finalizacao: 'Finalização',
  chuteDeLonge: 'Chute de Longe', cabeceio: 'Cabeceio', drible: 'Drible', dominio: 'Domínio', tecnica: 'Técnica',
  desarme: 'Desarme', marcacao: 'Marcação', cobrancaDeFalta: 'Cobrança de Falta', cobrancaDePenalti: 'Cobrança de Pênalti',
  escanteio: 'Escanteio', velocidade: 'Velocidade', aceleracao: 'Aceleração', resistencia: 'Resistência',
  forcaFisica: 'Força Física', impulsao: 'Impulsão', agilidade: 'Agilidade', equilibrio: 'Equilíbrio',
  visaoDeJogo: 'Visão de Jogo', posicionamento: 'Posicionamento', compostura: 'Compostura', decisaoTatica: 'Decisão Tática',
  antecipacao: 'Antecipação', concentracao: 'Concentração', agressividade: 'Agressividade',
  trabalhoEmEquipe: 'Trabalho em Equipe', raca: 'Raça', lideranca: 'Liderança', potencial: 'Potencial',
  regularidade: 'Regularidade', jogosGrandes: 'Jogos Grandes', propensaoALesao: 'Propensão a Lesão',
}

export const ATRIBUTO_MINIMO = 1
export const ATRIBUTO_MAXIMO = 99

// ---------------------------------------------------------------------------------------------
// Funcoes taticas: cada uma pesa os atributos de um jeito (peso de 1 a 5; o que nao aparece nao conta)

export type Funcao =
  | 'goleiro-tradicional' | 'goleiro-libero'
  | 'lateral-defensivo' | 'ala-ofensivo'
  | 'zagueiro-classico' | 'zagueiro-construtor'
  | 'volante-marcador' | 'volante-construtor'
  | 'meia-armador' | 'meia-atacante' | 'meia-de-ligacao'
  | 'centroavante' | 'ponta' | 'falso-9'

type Pesos = Partial<Record<AtributoVisivel, number>>

/** Base mental e fisica comum a todos os jogadores de linha. */
const LINHA: Pesos = { posicionamento: 2, decisaoTatica: 2, concentracao: 1, trabalhoEmEquipe: 1, resistencia: 1, equilibrio: 1 }

export const FUNCOES: Readonly<Record<Funcao, { nome: string; posicao: Posicao; pesos: Pesos }>> = {
  'goleiro-tradicional': {
    nome: 'Goleiro Tradicional', posicao: 'GOL',
    pesos: { reflexos: 5, colocacao: 5, encaixe: 4, jogoAereo: 4, saidaDoGol: 3, defesaDePenalti: 2, reposicaoComAsMaos: 2, jogoComOsPes: 1, concentracao: 3, compostura: 2, agilidade: 3, impulsao: 2, posicionamento: 2 },
  },
  'goleiro-libero': {
    nome: 'Goleiro-Líbero', posicao: 'GOL',
    pesos: { reflexos: 5, colocacao: 4, saidaDoGol: 5, jogoComOsPes: 4, encaixe: 3, jogoAereo: 3, reposicaoComAsMaos: 3, defesaDePenalti: 2, passeCurto: 2, antecipacao: 3, decisaoTatica: 2, compostura: 2, agilidade: 3, aceleracao: 2 },
  },
  'lateral-defensivo': {
    nome: 'Lateral Defensivo', posicao: 'LAT',
    pesos: { ...LINHA, marcacao: 5, desarme: 4, posicionamento: 4, antecipacao: 3, velocidade: 3, aceleracao: 2, resistencia: 3, cruzamento: 2, passeCurto: 2, forcaFisica: 1, concentracao: 3 },
  },
  'ala-ofensivo': {
    nome: 'Ala Ofensivo', posicao: 'LAT',
    pesos: { ...LINHA, cruzamento: 5, velocidade: 4, aceleracao: 4, resistencia: 4, drible: 3, passeCurto: 3, dominio: 2, marcacao: 2, desarme: 2, tecnica: 2 },
  },
  'zagueiro-classico': {
    nome: 'Zagueiro Clássico', posicao: 'ZAG',
    pesos: { ...LINHA, marcacao: 5, desarme: 5, cabeceio: 5, posicionamento: 5, forcaFisica: 4, impulsao: 3, antecipacao: 3, concentracao: 3, agressividade: 2, velocidade: 1 },
  },
  'zagueiro-construtor': {
    nome: 'Zagueiro Construtor', posicao: 'ZAG',
    pesos: { ...LINHA, marcacao: 4, desarme: 4, posicionamento: 4, passeCurto: 4, passeLongo: 4, compostura: 3, dominio: 3, cabeceio: 3, antecipacao: 3, visaoDeJogo: 2, forcaFisica: 2 },
  },
  'volante-marcador': {
    nome: 'Volante Marcador', posicao: 'VOL',
    pesos: { ...LINHA, desarme: 5, marcacao: 5, antecipacao: 4, posicionamento: 4, resistencia: 4, agressividade: 3, forcaFisica: 3, passeCurto: 3, raca: 2, cabeceio: 1 },
  },
  'volante-construtor': {
    nome: 'Volante Construtor', posicao: 'VOL',
    pesos: { ...LINHA, passeCurto: 5, passeLongo: 4, visaoDeJogo: 4, desarme: 4, posicionamento: 3, marcacao: 3, dominio: 3, compostura: 3, antecipacao: 3, resistencia: 3, tecnica: 2 },
  },
  'meia-armador': {
    nome: 'Meia Armador', posicao: 'MEI',
    pesos: { ...LINHA, passeCurto: 5, visaoDeJogo: 5, passeLongo: 4, tecnica: 4, dominio: 4, compostura: 3, decisaoTatica: 3, drible: 2, cobrancaDeFalta: 2, chuteDeLonge: 1 },
  },
  'meia-atacante': {
    nome: 'Meia-Atacante', posicao: 'MEI',
    pesos: { ...LINHA, drible: 5, finalizacao: 4, tecnica: 4, dominio: 4, chuteDeLonge: 3, passeCurto: 3, visaoDeJogo: 3, aceleracao: 3, agilidade: 3, compostura: 2 },
  },
  'meia-de-ligacao': {
    nome: 'Meia de Ligação', posicao: 'MEI',
    pesos: { ...LINHA, passeCurto: 5, resistencia: 4, trabalhoEmEquipe: 4, dominio: 3, desarme: 3, visaoDeJogo: 3, tecnica: 3, chuteDeLonge: 2, marcacao: 2, raca: 2 },
  },
  centroavante: {
    nome: 'Centroavante', posicao: 'ATA',
    pesos: { ...LINHA, finalizacao: 5, cabeceio: 4, posicionamento: 4, compostura: 4, forcaFisica: 3, dominio: 3, impulsao: 3, antecipacao: 3, cobrancaDePenalti: 1, aceleracao: 2 },
  },
  ponta: {
    nome: 'Ponta', posicao: 'ATA',
    pesos: { ...LINHA, velocidade: 5, aceleracao: 5, drible: 5, cruzamento: 3, finalizacao: 3, agilidade: 3, tecnica: 3, dominio: 2 },
  },
  'falso-9': {
    nome: 'Falso 9', posicao: 'ATA',
    pesos: { ...LINHA, tecnica: 5, passeCurto: 4, visaoDeJogo: 4, dominio: 4, finalizacao: 4, drible: 3, compostura: 3, agilidade: 2, chuteDeLonge: 2 },
  },
}

export const FUNCOES_DA_POSICAO: Readonly<Record<Posicao, readonly Funcao[]>> = {
  GOL: ['goleiro-tradicional', 'goleiro-libero'],
  LAT: ['lateral-defensivo', 'ala-ofensivo'],
  ZAG: ['zagueiro-classico', 'zagueiro-construtor'],
  VOL: ['volante-marcador', 'volante-construtor'],
  MEI: ['meia-armador', 'meia-atacante', 'meia-de-ligacao'],
  ATA: ['centroavante', 'ponta', 'falso-9'],
}

// ---------------------------------------------------------------------------------------------
// Base dos jogadores (banco v2, 2027-01-01): as ligas novas ("config.base": 2) usam pesos revistos em
// 8 funcoes (as naturais das posicoes), ajustados para a ordem de forca bater com a do arquivo de
// referencia; so +-1 em cada peso, mesmos atributos. As ligas antigas seguem com os pesos de sempre.

export type VersaoBase = 1 | 2
/** Versao da base das ligas criadas a partir de agora. */
export const BASE_DAS_LIGAS_NOVAS: VersaoBase = 2

const PESOS_V2: Readonly<Partial<Record<Funcao, Pesos>>> = {
  'goleiro-tradicional': { reflexos: 6, colocacao: 4, encaixe: 4, jogoAereo: 4, saidaDoGol: 2, defesaDePenalti: 3, reposicaoComAsMaos: 1, jogoComOsPes: 2, concentracao: 4, compostura: 3, agilidade: 4, impulsao: 1, posicionamento: 1 },
  'zagueiro-classico': { posicionamento: 4, decisaoTatica: 3, concentracao: 4, trabalhoEmEquipe: 2, resistencia: 2, equilibrio: 2, marcacao: 4, desarme: 4, cabeceio: 4, forcaFisica: 4, impulsao: 2, antecipacao: 4, agressividade: 1, velocidade: 2 },
  'ala-ofensivo': { posicionamento: 2, decisaoTatica: 1, concentracao: 2, trabalhoEmEquipe: 2, resistencia: 5, equilibrio: 2, cruzamento: 4, velocidade: 3, aceleracao: 3, drible: 4, passeCurto: 4, dominio: 1, marcacao: 1, desarme: 1, tecnica: 1 },
  'volante-marcador': { posicionamento: 3, decisaoTatica: 3, concentracao: 2, trabalhoEmEquipe: 2, resistencia: 5, equilibrio: 2, desarme: 4, marcacao: 4, antecipacao: 5, agressividade: 2, forcaFisica: 2, passeCurto: 4, raca: 1 },
  'meia-armador': { posicionamento: 3, decisaoTatica: 2, concentracao: 2, trabalhoEmEquipe: 2, resistencia: 2, equilibrio: 2, passeCurto: 4, visaoDeJogo: 4, passeLongo: 3, tecnica: 3, dominio: 3, compostura: 4, drible: 3, cobrancaDeFalta: 2, chuteDeLonge: 1 },
  'meia-atacante': { posicionamento: 1, decisaoTatica: 1, concentracao: 2, trabalhoEmEquipe: 2, resistencia: 2, equilibrio: 2, drible: 4, finalizacao: 3, tecnica: 3, dominio: 3, chuteDeLonge: 4, passeCurto: 2, visaoDeJogo: 4, aceleracao: 3, agilidade: 3, compostura: 3 },
  ponta: { posicionamento: 1, decisaoTatica: 2, concentracao: 2, trabalhoEmEquipe: 2, resistencia: 2, equilibrio: 2, velocidade: 5, aceleracao: 4, drible: 4, cruzamento: 2, finalizacao: 2, agilidade: 2, tecnica: 2, dominio: 1 },
  centroavante: { posicionamento: 3, decisaoTatica: 1, concentracao: 2, trabalhoEmEquipe: 2, resistencia: 2, equilibrio: 2, finalizacao: 4, cabeceio: 3, compostura: 5, forcaFisica: 2, dominio: 4, impulsao: 2, antecipacao: 3, cobrancaDePenalti: 2, aceleracao: 3 },
}

let baseAtiva: VersaoBase = 1

/** Troca a base em uso (a tela da liga chama ao abrir; a criacao da liga chama antes de calcular os OVRs). */
export function usarBase(versao: VersaoBase): void {
  baseAtiva = versao
}

export function baseEmUso(): VersaoBase {
  return baseAtiva
}

/** Faz uma conta na base pedida e volta para a base de antes (montar o banco, criar a liga). */
export function comBase<T>(versao: VersaoBase, conta: () => T): T {
  const antes = baseAtiva
  baseAtiva = versao
  try {
    return conta()
  } finally {
    baseAtiva = antes
  }
}

/** Versao da base guardada na liga (ligas.config.base): sem o campo = 1, as ligas de antes. */
export function baseDaLiga(config: unknown): VersaoBase {
  return typeof config === 'object' && config !== null && (config as { base?: unknown }).base === 2 ? 2 : 1
}

/** Pesos da funcao na base em uso. */
export function pesosDaFuncao(funcao: Funcao): Pesos {
  return (baseAtiva === 2 ? PESOS_V2[funcao] : undefined) ?? FUNCOES[funcao].pesos
}

// ---------------------------------------------------------------------------------------------
// Forca

/** Forca (0 a 100) numa funcao: media ponderada dos atributos que a funcao usa. */
export function forcaNaFuncao(ficha: FichaAtributos, funcao: Funcao): number {
  let soma = 0
  let pesos = 0
  for (const [atributo, peso] of Object.entries(pesosDaFuncao(funcao)) as [AtributoVisivel, number][]) {
    soma += ficha[atributo] * peso
    pesos += peso
  }
  return Math.round(soma / pesos)
}

/** Melhor funcao do jogador numa posicao e a forca nela (empate: a 1a funcao da lista). */
export function melhorFuncao(ficha: FichaAtributos, posicao: Posicao): { funcao: Funcao; forca: number } {
  let melhor = { funcao: FUNCOES_DA_POSICAO[posicao][0], forca: -1 }
  for (const funcao of FUNCOES_DA_POSICAO[posicao]) {
    const forca = forcaNaFuncao(ficha, funcao)
    if (forca > melhor.forca) melhor = { funcao, forca }
  }
  return melhor
}

/** OVR: forca na melhor funcao da posicao natural. */
export function ovr(ficha: FichaAtributos, posicao: Posicao): number {
  return melhorFuncao(ficha, posicao).forca
}

/** Ficha a partir da lista de 43 numeros na ordem oficial (formato do arquivo congelado). */
export function fichaDaLista(valores: readonly number[]): FichaAtributos {
  if (valores.length !== ATRIBUTOS.length) throw new Error(`Ficha com ${valores.length} atributos (esperado ${ATRIBUTOS.length})`)
  return Object.fromEntries(ATRIBUTOS.map((a, i) => [a, valores[i]])) as FichaAtributos
}

export function listaDaFicha(ficha: FichaAtributos): number[] {
  return ATRIBUTOS.map((a) => ficha[a])
}

// ---------------------------------------------------------------------------------------------
// O que o usuario ve (decisao do dono em 2026-12-15): os 43 atributos alimentam o motor, mas a
// ficha na interface mostra so o OVR, os principais da funcao e as caracteristicas como selos.

/** Quantos atributos a ficha do jogador mostra ao usuario. */
export const ATRIBUTOS_VISIVEIS_NA_FICHA = 6

/**
 * Os atributos que mais pesam na funcao (maior peso primeiro; empate pela ordem oficial). A lista e
 * a mesma para todo jogador da funcao, para o usuario comparar jogadores lado a lado.
 */
export function atributosPrincipais(funcao: Funcao): AtributoVisivel[] {
  const pesos = pesosDaFuncao(funcao)
  return ATRIBUTOS.filter((a): a is AtributoVisivel => (pesos[a as AtributoVisivel] ?? 0) > 0)
    .map((a, ordem) => ({ a, peso: pesos[a] ?? 0, ordem }))
    .sort((x, y) => y.peso - x.peso || x.ordem - y.ordem)
    .slice(0, ATRIBUTOS_VISIVEIS_NA_FICHA)
    .map((x) => x.a)
}
