// Pecas comuns as 3 vistas do estadio: parametros, torcida e andaimes de obra.
import type { Rng } from '../prng'
import type { NivelEstadio } from '../../tipos/dominio'
import type { Regiao } from './cenario'
import type { Clima } from './clima'
import type { EstadioEspecial } from './clubesReais'

export const LARGURA_ESTADIO = 320
export const ALTURA_ESTADIO = 180

export type SetorEstadio = keyof NivelEstadio
export const SETORES_ESTADIO: readonly SetorEstadio[] = ['arquibancada', 'gramado', 'ct', 'iluminacao']

export type VistaEstadio = 'panorama' | 'maquete' | 'postal'
export const VISTAS_ESTADIO: readonly VistaEstadio[] = ['panorama', 'maquete', 'postal']

export interface ParametrosEstadio {
  niveis: NivelEstadio
  regiao: Regiao
  /** As 3 cores do uniforme titular (torcida, bandeiras, cobertura). */
  cores: readonly string[]
  /** Nome do estadio (letreiro da fachada). */
  nome: string
  /** Sigla do clube (pintada nas cadeiras do estadio generico a partir do nivel 3). */
  sigla?: string
  /** Setor em obra: aparece com andaimes. */
  obra?: SetorEstadio | null
  /** Clima por cima do desenho (sem clima = sol de dia). */
  clima?: Clima | null
  /** Estadio real com desenho proprio (Maracana, Mineirao...): troca a estrutura generica dos niveis. */
  especial?: EstadioEspecial | null
}

/** Nivel sempre inteiro entre 1 e 5 (dado ruim do banco nunca quebra o desenho). */
export function nivelSeguro(n: number): 1 | 2 | 3 | 4 | 5 {
  const v = Math.round(Number.isFinite(n) ? n : 1)
  return Math.max(1, Math.min(5, v)) as 1 | 2 | 3 | 4 | 5
}

export const PELES_TORCIDA = ['#f0d0a8', '#d8a878', '#b07a50', '#80502e', '#5a3820'] as const

/** Cor de camisa de um torcedor: maioria na cor principal do clube. */
export function corTorcedor(rng: Rng, cores: readonly string[]): string {
  const r = rng.proximo()
  if (r < 0.62) return cores[0] ?? '#d82020'
  if (r < 0.86) return cores[1] ?? '#f4f4f4'
  return cores[2] ?? cores[0] ?? '#202020'
}
