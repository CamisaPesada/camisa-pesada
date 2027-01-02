import { describe, expect, it } from 'vitest'
import { CAPACIDADE_ARQUIBANCADA } from '../economia'
import {
  CLUBE_DO_ESPECIAL,
  ESTADIOS_DA_COPA, ESTADIOS_ESPECIAIS,
  LIMITES_DIVISAO,
  NIVEIS_ESPECIAIS,
  estadioEspecialDoClube,
  niveisDoClubeReal,
  niveisNoBanco,
  nivelPelaCapacidade,
  nomeDoEstadioReal,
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

  it('os 11 especiais tem dono, niveis fixos e o Maracana e nivel 5 em tudo', () => {
    expect(ESTADIOS_ESPECIAIS).toHaveLength(11)
    expect(ESTADIOS_DA_COPA).toHaveLength(7)
    for (const e of ESTADIOS_ESPECIAIS) {
      expect(estadioEspecialDoClube(CLUBE_DO_ESPECIAL[e])).toBe(e)
      expect(niveisDoClubeReal({ id: CLUBE_DO_ESPECIAL[e], divisao: 'C', posicao: 23, total: 24, capacidade: 1 })).toEqual(NIVEIS_ESPECIAIS[e])
    }
    expect(setores(NIVEIS_ESPECIAIS.maracana)).toEqual([5, 5, 5, 5])
    expect(estadioEspecialDoClube('palmeiras')).toBeNull()
    expect(estadioEspecialDoClube(null)).toBeNull()
  })
})

describe('estadio no Banco de Dados', () => {
  const clubes = [
    { id: 'grande', pais: 'BRA', divisao: 'C' as const, estadio: { nome: 'Gigante', capacidade: 60_000 } },
    { id: 'pequeno', pais: 'BRA', divisao: 'C' as const, estadio: null },
  ]
  const banco = { clubesDoGrupo: { A: [], B: [], C: clubes, estrangeiros: [] } } as unknown as Parameters<typeof niveisNoBanco>[0]

  it('usa a mesma regra da liga e o estrangeiro fica sem estadio', () => {
    expect(niveisNoBanco(banco, clubes[0])).toEqual(niveisDoClubeReal({ id: 'grande', divisao: 'C', posicao: 0, total: 2, capacidade: 60_000 }))
    expect(niveisNoBanco(banco, clubes[1])?.arquibancada).toBe(1)
    expect(niveisNoBanco(banco, { id: 'boca', pais: 'ARG', divisao: null, estadio: null } as never)).toBeNull()
  })

  it('os especiais usam o nome atual; os outros, o nome da base', () => {
    expect(nomeDoEstadioReal({ id: 'corinthians', nome: 'Corinthians', estadio: { nome: 'Itaquerão', capacidade: 48_000 } })).toBe('Neo Química Arena')
    expect(nomeDoEstadioReal({ id: 'sao-paulo', nome: 'São Paulo', estadio: { nome: 'Morumbi', capacidade: 66_795 } })).toBe('Morumbis')
    expect(nomeDoEstadioReal({ id: 'x', nome: 'Xis', estadio: { nome: 'Arena Xis', capacidade: 1 } })).toBe('Arena Xis')
    expect(nomeDoEstadioReal({ id: 'y', nome: 'Ypsilon', estadio: null })).toBe('Estádio do Ypsilon')
  })
})
