// Plano de jogo: as 3 travas que impedem o counter de virar receita (pedido do dono em 2026-12-20) e
// o encaixe da formacao com o estilo.
//   1. Encaixe: cada formacao tem estilos, linhas, marcacoes e posturas que combinam com ela.
//   2. Estilo da casa (treino): o time joga melhor o estilo e a formacao que treina na temporada (o
//      Plano A da Prancheta); um estilo pouco treinado custa pontos.
//   3. Neblina: o plano do rival (estilo, linha, marcacao e foco) so aparece depois que o auxiliar
//      observa alguns minutos; quando o rival muda, a leitura comeca de novo.
//   (A 4a peca, o custo de trocar o plano no meio do jogo, fica no motor: CUSTO_DE_TROCA.)
// Tudo em pontos de atributo, os mesmos do resto do motor.
import type { Arquetipo } from '../../tipos/dominio'
import { BONUS_ARQUETIPO } from '../arquetipos'
import { LISTA_FORMACOES, type Formacao } from '../prancheta'
import { ESTILOS, NOME_ESTILO, type PecaLida, NOME_LINHA, NOME_MARCACAO, NOME_POSTURA, type EstiloDeJogo, type Tatica } from './tatica'

// ------------------------------------------------------------------ 1. encaixe

type Peca = { campo: 'estilo' | 'linha' | 'marcacao' | 'postura' | 'foco'; valor: string }
const nomeDaPeca = (p: Peca): string => {
  if (p.campo === 'estilo') return NOME_ESTILO[p.valor as EstiloDeJogo]
  if (p.campo === 'linha') return `Linha ${NOME_LINHA[p.valor as keyof typeof NOME_LINHA]}`
  if (p.campo === 'marcacao') return NOME_MARCACAO[p.valor as keyof typeof NOME_MARCACAO]
  if (p.campo === 'postura') return NOME_POSTURA[p.valor as keyof typeof NOME_POSTURA]
  return p.valor === 'centro' ? 'Foco pelo Centro' : 'Foco pelas Pontas'
}

/** O que combina e o que nao combina com cada formacao, com o porque (aparece na Prancheta). */
export const ENCAIXE_FORMACAO: Readonly<Record<Formacao, { combina: Peca[]; naoCombina: Peca[]; porque: string }>> = {
  '4-4-2': {
    combina: [{ campo: 'estilo', valor: 'jogo_direto' }, { campo: 'linha', valor: 'baixa' }],
    naoCombina: [{ campo: 'foco', valor: 'centro' }],
    porque: 'Dupla de ataque para a bola longa e duas linhas de 4 compactas; com 2 no meio, insistir pelo centro esbarra no rival.',
  },
  '4-3-3': {
    combina: [{ campo: 'estilo', valor: 'pelas_pontas' }, { campo: 'marcacao', valor: 'pressao_alta' }],
    naoCombina: [{ campo: 'postura', valor: 'retranca' }],
    porque: 'Pontas abertos e 3 na frente para apertar a saída do rival; recuado, desperdiça o ataque.',
  },
  '4-2-3-1': {
    combina: [{ campo: 'estilo', valor: 'posse' }, { campo: 'foco', valor: 'centro' }],
    naoCombina: [{ campo: 'estilo', valor: 'jogo_direto' }],
    porque: 'Dois volantes seguram e o meia central cria; só 1 atacante para brigar pela bola longa.',
  },
  '3-5-2': {
    combina: [{ campo: 'estilo', valor: 'posse' }, { campo: 'estilo', valor: 'contra_ataque' }],
    naoCombina: [{ campo: 'estilo', valor: 'pelas_pontas' }],
    porque: 'Cinco no meio e dupla de ataque; os alas fazem o lado sozinhos e o cruzamento sofre.',
  },
  '5-4-1': {
    combina: [{ campo: 'postura', valor: 'retranca' }, { campo: 'linha', valor: 'baixa' }, { campo: 'estilo', valor: 'contra_ataque' }],
    naoCombina: [{ campo: 'marcacao', valor: 'pressao_alta' }, { campo: 'postura', valor: 'tudo_ou_nada' }],
    porque: 'Bloco baixo com um velocista na frente; não tem gente para pressionar nem para se jogar ao ataque.',
  },
}

/** Pontos por peca que combina (ou que nao combina) e o teto do encaixe. */
export const ENCAIXE = { porPeca: 1, teto: 2 }

export interface LeituraEncaixe {
  pontos: number
  nivel: 'otimo' | 'bom' | 'neutro' | 'ruim'
  combina: string[]
  naoCombina: string[]
  porque: string
}

/** Quanto o plano encaixa na formacao (somado em tudo, como a moral). */
export function encaixeDoPlano(t: Tatica): LeituraEncaixe {
  const e = ENCAIXE_FORMACAO[t.formacao]
  const tem = (p: Peca) => t[p.campo] === p.valor
  const combina = e.combina.filter(tem).map(nomeDaPeca)
  const naoCombina = e.naoCombina.filter(tem).map(nomeDaPeca)
  const pontos = Math.max(-ENCAIXE.teto, Math.min(ENCAIXE.teto, (combina.length - naoCombina.length) * ENCAIXE.porPeca))
  const nivel = pontos >= 2 ? 'otimo' : pontos >= 1 ? 'bom' : pontos < 0 ? 'ruim' : 'neutro'
  return { pontos, nivel, combina, naoCombina, porque: e.porque }
}

/** Uma escolha (ex.: estilo Posse) combina, nao combina ou e indiferente para a formacao (selo nos botoes). */
export function encaixeDaPeca(formacao: Formacao, campo: Peca['campo'], valor: string): 'combina' | 'naoCombina' | null {
  const e = ENCAIXE_FORMACAO[formacao]
  if (e.combina.some((p) => p.campo === campo && p.valor === valor)) return 'combina'
  if (e.naoCombina.some((p) => p.campo === campo && p.valor === valor)) return 'naoCombina'
  return null
}

export const NOME_NIVEL_ENCAIXE: Readonly<Record<LeituraEncaixe['nivel'], string>> = { otimo: 'Ótimo', bom: 'Bom', neutro: 'Neutro', ruim: 'Ruim' }

// ------------------------------------------------------------------ 2. estilo da casa (treino)

export interface TreinoTatico {
  estilos: Record<EstiloDeJogo, number>
  formacoes: Record<Formacao, number>
}

/**
 * Treino por rodada: o estilo e a formacao do Plano A sobem `ganho` (o Estrategista ganha em dobro),
 * os outros caem `perda`. Em campo: (dominio - 50) / 10 x pontosPorDez em tudo (95 = +3,6; 25 = -2).
 */
export const TREINO = { inicial: 50, ganho: 8, perda: 3, teto: 95, piso: 25, pontosPorDez: 0.8, ia: { plano: 70, resto: 45 } }

const cheio = <K extends string>(lista: readonly K[], v: (k: K) => number): Record<K, number> => Object.fromEntries(lista.map((k) => [k, v(k)])) as Record<K, number>

export function treinoInicial(): TreinoTatico {
  return { estilos: cheio(ESTILOS, () => TREINO.inicial), formacoes: cheio(LISTA_FORMACOES, () => TREINO.inicial) }
}

/** Le o treino salvo (banco ou navegador); valor estranho volta ao inicial. */
export function lerTreino(v: unknown): TreinoTatico {
  const o = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>
  const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(0, Math.min(100, Math.round(x))) : TREINO.inicial)
  const es = (typeof o.estilos === 'object' && o.estilos !== null ? o.estilos : {}) as Record<string, unknown>
  const fs = (typeof o.formacoes === 'object' && o.formacoes !== null ? o.formacoes : {}) as Record<string, unknown>
  return { estilos: cheio(ESTILOS, (k) => num(es[k])), formacoes: cheio(LISTA_FORMACOES, (k) => num(fs[k])) }
}

/** Uma rodada de treino com o Plano A (mesma conta de public.treino_depois_da_rodada no banco). */
export function treinarNaRodada(atual: TreinoTatico, planoA: Pick<Tatica, 'estilo' | 'formacao'>, arquetipo: Arquetipo | null): TreinoTatico {
  const ganho = TREINO.ganho * (arquetipo === 'estrategista' ? BONUS_ARQUETIPO.ritmoEntrosamento : 1)
  const passo = (v: number, treinado: boolean) => (treinado ? Math.min(TREINO.teto, v + ganho) : Math.max(TREINO.piso, v - TREINO.perda))
  return {
    estilos: cheio(ESTILOS, (k) => passo(atual.estilos[k], k === planoA.estilo)),
    formacoes: cheio(LISTA_FORMACOES, (k) => passo(atual.formacoes[k], k === planoA.formacao)),
  }
}

/** Clube da IA: treinou o proprio plano (o estilo que o elenco sabe jogar). */
export function treinoDaIA(plano: Pick<Tatica, 'estilo' | 'formacao'>): TreinoTatico {
  return {
    estilos: cheio(ESTILOS, (k) => (k === plano.estilo ? TREINO.ia.plano : TREINO.ia.resto)),
    formacoes: cheio(LISTA_FORMACOES, (k) => (k === plano.formacao ? TREINO.ia.plano : TREINO.ia.resto)),
  }
}

/** Dominio do plano (0-100): media do treino do estilo e da formacao. */
export function dominioDoPlano(treino: TreinoTatico, t: Pick<Tatica, 'estilo' | 'formacao'>): number {
  return Math.round((treino.estilos[t.estilo] + treino.formacoes[t.formacao]) / 2)
}

/** Pontos em tudo pelo treino do plano (sem treino conhecido = 0). */
export function pontosDoTreino(treino: TreinoTatico | null | undefined, t: Pick<Tatica, 'estilo' | 'formacao'>): number {
  return treino ? ((dominioDoPlano(treino, t) - 50) / 10) * TREINO.pontosPorDez : 0
}

// ------------------------------------------------------------------ 3. neblina (leitura do rival)

export type { PecaLida }
export const PECAS_LIDAS: readonly PecaLida[] = ['estilo', 'linha', 'marcacao', 'foco']

/**
 * Minutos de observacao para o auxiliar dar um palpite e para ter certeza de cada peca do plano rival.
 * Formacao e postura se veem na hora (o desenho do time e a altura do bloco).
 */
export const LEITURA = { palpite: 8, certeza: 18, olheiro: 0.5, treinoSecreto: 1.5, porDezDeDecisao: 0.1, minimo: 0.4 }

/** Ritmo de leitura (1 = normal; menor = mais rapido). */
export function ritmoDeLeitura(opcoes: { olheiro: boolean; rivalTreinoSecreto: boolean; decisaoTaticaMedia: number }): number {
  let r = 1 - ((opcoes.decisaoTaticaMedia - 60) / 10) * LEITURA.porDezDeDecisao
  if (opcoes.olheiro) r *= LEITURA.olheiro
  if (opcoes.rivalTreinoSecreto) r *= LEITURA.treinoSecreto
  return Math.max(LEITURA.minimo, r)
}

export type NivelLeitura = 'oculto' | 'palpite' | 'certeza'
export function nivelDaLeitura(minutosObservando: number, ritmo: number): NivelLeitura {
  if (minutosObservando >= LEITURA.certeza * ritmo) return 'certeza'
  if (minutosObservando >= LEITURA.palpite * ritmo) return 'palpite'
  return 'oculto'
}

/** O que o tecnico sabe do plano rival: cada peca com o nivel de leitura (o valor so vem se nao estiver oculto). */
export interface LeituraDoRival {
  formacao: Formacao
  postura: Tatica['postura']
  pecas: Record<PecaLida, { nivel: NivelLeitura; valor: string | null; faltam: number }>
}

/** Plano "suposto": pecas lidas (palpite ou certeza) com o valor visto; as ocultas ficam no padrao. */
export function planoSuposto(l: LeituraDoRival, padrao: Tatica): Tatica {
  const t = { ...padrao, formacao: l.formacao, postura: l.postura }
  for (const p of PECAS_LIDAS) if (l.pecas[p].valor) (t as Record<PecaLida, string>)[p] = l.pecas[p].valor as string
  return t
}
