import { describe, expect, it } from 'vitest'
import { tracosPelosAtributos } from './ligaReal'

describe('tracosPelosAtributos', () => {
  const neutro = { jogosGrandes: 50, lideranca: 40, regularidade: 60, propensaoALesao: 30 }

  it('jogador comum nao tem traco', () => {
    expect(tracosPelosAtributos(neutro)).toEqual([])
  })

  it('cada atributo oculto liga o seu traco (valores de borda inclusos)', () => {
    expect(tracosPelosAtributos({ ...neutro, jogosGrandes: 65 })).toEqual(['copero'])
    expect(tracosPelosAtributos({ ...neutro, lideranca: 57 })).toEqual(['lider'])
    expect(tracosPelosAtributos({ ...neutro, regularidade: 41 })).toEqual(['irregular'])
    expect(tracosPelosAtributos({ ...neutro, propensaoALesao: 53 })).toEqual(['canela_vidro'])
    expect(tracosPelosAtributos({ ...neutro, jogosGrandes: 64, lideranca: 56, regularidade: 42, propensaoALesao: 52 })).toEqual([])
  })

  it('no maximo 2 tracos, na ordem de prioridade', () => {
    expect(tracosPelosAtributos({ jogosGrandes: 90, lideranca: 90, regularidade: 10, propensaoALesao: 90 })).toEqual(['copero', 'lider'])
  })
})
