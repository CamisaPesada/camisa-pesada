// Pecas comuns as 3 vistas do estadio: parametros, torcida e andaimes de obra.
import { ajustarCor } from '../paleta'
import type { Rng } from '../prng'
import type { NivelEstadio } from '../../tipos/dominio'
import type { Regiao } from './cenario'
import type { Clima } from './clima'
import type { EstadioEspecial } from './clubesReais'
import type { Tela } from './tela'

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

/** Andaime de obra: canos amarelos com diagonais e tabuas, cobrindo o retangulo. */
export function desenharAndaime(t: Tela, x: number, y: number, w: number, h: number) {
  const cano = '#e8b020'
  const sombra = ajustarCor(cano, -0.35)
  for (let xx = Math.round(x); xx <= x + w; xx += 8) t.ret(xx, y, 1, h, cano)
  for (let yy = Math.round(y); yy <= y + h; yy += 7) {
    t.ret(x, yy, w + 1, 1, cano)
    t.ret(x, yy + 1, w + 1, 1, '#8a5a2a') // tabua
  }
  for (let xx = Math.round(x); xx + 8 <= x + w; xx += 16) {
    for (let yy = Math.round(y); yy + 7 <= y + h; yy += 7) t.linha(xx, yy + 7, xx + 8, yy, sombra)
  }
  // placa de obra
  const px = Math.round(x + w / 2 - 9)
  const py = Math.round(y + h / 2 - 4)
  t.ret(px - 1, py - 1, 20, 9, '#14121a')
  t.ret(px, py, 18, 7, '#f8d030')
  for (let i = 0; i < 18; i += 4) t.ret(px + i, py + 5, 2, 2, '#14121a')
  t.letreiro('OBRA', px + 2, py, '#14121a')
}
