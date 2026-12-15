import { describe, expect, it } from 'vitest'
import { CAPACIDADE_ARQUIBANCADA } from '../economia'
import {
  CLUBE_DO_ESPECIAL,
  ESTADIOS_ESPECIAIS,
  LIMITES_DIVISAO,
  NIVEIS_ESPECIAIS,
  estadioEspecialDoClube,
  niveisDoClubeReal,
  nivelPelaCapacidade,
} from './clubesReais'

const setores = (n: object) => Object.values(n) as number[]

describe('estadios dos clubes reais', () => {
  it('a arquibancada segue a capacidade real em faixas', () => {
    expect(nivelPelaCapacidade(3_000)).toBe(1)
    expect(nivelPelaCapacidade(9_000)).toBe(2)
    expect(nivelPelaCapacidade(20_000)).toBe(3)
    expect(nivelPelaCapacidade(34_000)).toBe(4)
    expect(nivelPelaCapacidade(75_000)).toBe(5)
    expect(nivelPelaCapacidade(null)).toBeNull()
    expect(nivelPelaCapacidade(Number.NaN)).toBeNull()
  })

  it('as faixas conversam com a capacidade de cada nivel do jogo', () => {
    for (const n of [2, 3, 4, 5]) expect(nivelPelaCapacidade(CAPACIDADE_ARQUIBANCADA[n])).toBeGreaterThanOrEqual(n - 1)
  })

  it('cada divisao fica dentro dos seus limites; a Serie C fica perto dos usuarios', () => {
    for (const divisao of ['A', 'B', 'C'] as const) {
      for (let posicao = 0; posicao < 24; posicao++) {
        for (const capacidade of [null, 2_000, 20_000, 80_000]) {
          const n = niveisDoClubeReal({ id: `x-${posicao}`, divisao, posicao, total: 24, capacidade })
          for (const v of setores(n)) {
            expect(v).toBeGreaterThanOrEqual(LIMITES_DIVISAO[divisao].minimo)
            expect(v).toBeLessThanOrEqual(LIMITES_DIVISAO[divisao].maximo)
          }
        }
      }
    }
    expect(LIMITES_DIVISAO.C.maximo).toBeLessThanOrEqual(2)
  })

  it('clube maior da divisao tem estrutura igual ou melhor que o menor', () => {
    const forte = niveisDoClubeReal({ id: 'forte', divisao: 'B', posicao: 0, total: 20, capacidade: 20_000 })
    const fraco = niveisDoClubeReal({ id: 'fraco', divisao: 'B', posicao: 19, total: 20, capacidade: 20_000 })
    expect(forte.gramado).toBeGreaterThan(fraco.gramado)
    expect(forte.ct).toBeGreaterThan(fraco.ct)
    expect(forte.arquibancada).toBe(fraco.arquibancada)
  })

  it('os 7 especiais tem dono, niveis fixos e o Maracana e nivel 5 em tudo', () => {
    expect(ESTADIOS_ESPECIAIS).toHaveLength(7)
    for (const e of ESTADIOS_ESPECIAIS) {
      expect(estadioEspecialDoClube(CLUBE_DO_ESPECIAL[e])).toBe(e)
      expect(niveisDoClubeReal({ id: CLUBE_DO_ESPECIAL[e], divisao: 'C', posicao: 23, total: 24, capacidade: 1 })).toEqual(NIVEIS_ESPECIAIS[e])
    }
    expect(setores(NIVEIS_ESPECIAIS.maracana)).toEqual([5, 5, 5, 5])
    expect(estadioEspecialDoClube('palmeiras')).toBeNull()
    expect(estadioEspecialDoClube(null)).toBeNull()
  })
})
