// Estadios dos clubes reais (decisao do dono em 2026-12-15): niveis inspirados na realidade, mas
// equilibrados. Arquibancada pela capacidade real em faixas; gramado, CT e iluminacao pelo porte do
// clube na divisao; os clubes reais da Serie C ficam perto do nivel dos usuarios (que comecam no 1).
// Onze estadios tem desenho proprio e niveis fixos.
import type { Divisao, EstadioEspecial, NivelEstadio } from '../../tipos/dominio'
import type { ClubeReal } from '../baseReal'
import { grupoDoClube, type BancoMontado } from '../bancoDeDados'

export type { EstadioEspecial }

export const ESTADIOS_ESPECIAIS: readonly EstadioEspecial[] = ['maracana', 'mineirao', 'arenaMrv', 'saoJanuario', 'oba', 'neoQuimica', 'morumbis', 'serrinha', 'niltonSantos', 'independencia', 'beiraRio']

/** Estadios que podem receber a final da Copa Relampago (o banco confere esta lista em ligas_config_valida). */
export const ESTADIOS_DA_COPA: readonly EstadioEspecial[] = ['maracana', 'mineirao', 'arenaMrv', 'saoJanuario', 'oba', 'neoQuimica', 'morumbis']

export const NOME_ESTADIO_ESPECIAL: Record<EstadioEspecial, string> = {
  maracana: 'Maracanã',
  mineirao: 'Mineirão',
  arenaMrv: 'Arena MRV',
  saoJanuario: 'São Januário',
  oba: 'Onésio Brasileiro Alvarenga',
  neoQuimica: 'Neo Química Arena',
  morumbis: 'Morumbis',
  serrinha: 'Serrinha',
  niltonSantos: 'Nilton Santos',
  independencia: 'Independência',
  beiraRio: 'Beira-Rio',
}

/** Clube real (id da base) dono de cada estadio especial. */
export const CLUBE_DO_ESPECIAL: Record<EstadioEspecial, string> = {
  maracana: 'flamengo',
  mineirao: 'cruzeiro',
  arenaMrv: 'atletico-mg',
  saoJanuario: 'vasco-da-gama',
  oba: 'vila-nova',
  neoQuimica: 'corinthians',
  morumbis: 'sao-paulo',
  serrinha: 'goias',
  niltonSantos: 'botafogo',
  independencia: 'america-mg',
  beiraRio: 'internacional',
}

const ESPECIAL_DO_CLUBE = new Map(ESTADIOS_ESPECIAIS.map((e) => [CLUBE_DO_ESPECIAL[e], e]))

/** Estadio especial de um clube real (null = desenho generico pelos niveis). */
export function estadioEspecialDoClube(realId: string | null | undefined): EstadioEspecial | null {
  return realId ? (ESPECIAL_DO_CLUBE.get(realId) ?? null) : null
}

/** Niveis fixos dos especiais (o Maracana e nivel 5 em tudo, decisao do dono). */
export const NIVEIS_ESPECIAIS: Record<EstadioEspecial, NivelEstadio> = {
  maracana: { arquibancada: 5, gramado: 5, ct: 5, iluminacao: 5 },
  mineirao: { arquibancada: 5, gramado: 4, ct: 4, iluminacao: 5 },
  arenaMrv: { arquibancada: 5, gramado: 5, ct: 5, iluminacao: 5 },
  saoJanuario: { arquibancada: 3, gramado: 4, ct: 3, iluminacao: 4 },
  oba: { arquibancada: 2, gramado: 3, ct: 2, iluminacao: 3 },
  neoQuimica: { arquibancada: 5, gramado: 5, ct: 5, iluminacao: 5 },
  morumbis: { arquibancada: 5, gramado: 4, ct: 4, iluminacao: 5 },
  // os 4 novos respeitam os limites da divisao atual do dono (Goias, Botafogo e Inter na B; America na C)
  serrinha: { arquibancada: 2, gramado: 3, ct: 3, iluminacao: 3 },
  niltonSantos: { arquibancada: 4, gramado: 4, ct: 3, iluminacao: 4 },
  independencia: { arquibancada: 2, gramado: 2, ct: 2, iluminacao: 2 },
  beiraRio: { arquibancada: 4, gramado: 4, ct: 4, iluminacao: 4 },
}

/** Faixas de capacidade real -> nivel da arquibancada (limite inferior de cada nivel). */
export const FAIXAS_CAPACIDADE: readonly { nivel: 1 | 2 | 3 | 4 | 5; minimo: number }[] = [
  { nivel: 5, minimo: 45_000 },
  { nivel: 4, minimo: 30_000 },
  { nivel: 3, minimo: 15_000 },
  { nivel: 2, minimo: 8_000 },
  { nivel: 1, minimo: 0 },
]

/** Menor e maior nivel de cada setor por divisao: a Serie C fica perto dos usuarios. */
export const LIMITES_DIVISAO: Record<Divisao, { minimo: number; maximo: number }> = {
  A: { minimo: 3, maximo: 5 },
  B: { minimo: 2, maximo: 4 },
  C: { minimo: 1, maximo: 2 },
}

/** Nivel de arquibancada quando a capacidade real nao e conhecida. */
const ARQUIBANCADA_SEM_DADO: Record<Divisao, number> = { A: 3, B: 2, C: 1 }

export function nivelPelaCapacidade(capacidade: number | null | undefined): number | null {
  if (capacidade == null || !Number.isFinite(capacidade) || capacidade <= 0) return null
  return FAIXAS_CAPACIDADE.find((f) => capacidade >= f.minimo)?.nivel ?? 1
}

export interface ClubeRealParaEstadio {
  id: string
  divisao: Divisao
  /** Posicao do clube na divisao pela forca (0 = o mais forte). */
  posicao: number
  /** Quantos clubes a divisao tem. */
  total: number
  capacidade: number | null | undefined
}

const limitar = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))

/**
 * Niveis do estadio de um clube real. Porte = posicao pela forca: o terco de cima da divisao ganha
 * o nivel maximo dela nos setores de estrutura, o terco do meio fica no meio e o de baixo no minimo.
 */
export function niveisDoClubeReal(c: ClubeRealParaEstadio): NivelEstadio {
  const especial = estadioEspecialDoClube(c.id)
  if (especial) return { ...NIVEIS_ESPECIAIS[especial] }
  const { minimo, maximo } = LIMITES_DIVISAO[c.divisao]
  const fracao = c.total > 1 ? limitar(c.posicao, 0, c.total - 1) / (c.total - 1) : 0
  const porte = limitar(Math.round(maximo - fracao * (maximo - minimo)), minimo, maximo)
  const arquibancada = limitar(nivelPelaCapacidade(c.capacidade) ?? ARQUIBANCADA_SEM_DADO[c.divisao], minimo, maximo)
  return {
    arquibancada,
    gramado: porte,
    // o CT acompanha o porte, um degrau abaixo no fim da tabela (clube pequeno investe menos na base)
    ct: limitar(fracao > 0.66 ? porte - 1 : porte, minimo, maximo),
    // estadio grande sem refletores nao existe: a iluminacao nunca fica abaixo da arquibancada menos 1
    iluminacao: limitar(Math.max(porte, arquibancada - 1), minimo, maximo),
  }
}

/**
 * Niveis do estadio de um clube real do Banco de Dados (mesma regra da liga: posicao pela forca na
 * divisao). Clube estrangeiro nao tem estadio no jogo (null).
 */
export function niveisNoBanco(
  banco: Pick<BancoMontado, 'clubesDoGrupo'>,
  clube: Pick<ClubeReal, 'id' | 'pais' | 'divisao' | 'estadio'>,
): NivelEstadio | null {
  const grupo = grupoDoClube(clube)
  if (grupo === 'estrangeiros' || grupo === 'mundo') return null
  const daDivisao = banco.clubesDoGrupo[grupo]
  const posicao = daDivisao.findIndex((c) => c.id === clube.id)
  return niveisDoClubeReal({ id: clube.id, divisao: grupo, posicao: Math.max(0, posicao), total: daDivisao.length, capacidade: clube.estadio?.capacidade })
}

/** Nome do estadio de um clube real: os especiais usam o nome atual (Neo Quimica Arena, Morumbis). */
export function nomeDoEstadioReal(clube: Pick<ClubeReal, 'id' | 'nome' | 'estadio'>): string {
  const especial = estadioEspecialDoClube(clube.id)
  if (especial) return NOME_ESTADIO_ESPECIAL[especial]
  return clube.estadio?.nome ?? `Estádio do ${clube.nome}`
}
