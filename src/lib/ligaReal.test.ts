import { describe, expect, it } from 'vitest'
import type { Clube } from '../tipos/dominio'
import { proximoClubeASair, tracosPelosAtributos } from './ligaReal'

type Vaga = Pick<Clube, 'divisao' | 'vaga' | 'donoId' | 'realId' | 'forcaReal'>
const vaga = (v: number, forca: number | null, extra: Partial<Vaga> = {}): Vaga => ({
  divisao: 'C', vaga: v, donoId: null, realId: forca === null ? null : `real-${v}`, forcaReal: forca, ...extra,
})

describe('proximoClubeASair', () => {
  it('escolhe o clube real mais fraco da Serie C ainda da IA', () => {
    const clubes = [vaga(1, 70), vaga(2, 60), vaga(3, 65)]
    expect(proximoClubeASair(clubes)?.vaga).toBe(2)
  })

  it('no empate de forca sai a maior vaga', () => {
    expect(proximoClubeASair([vaga(1, 60), vaga(2, 60), vaga(3, 70)])?.vaga).toBe(2)
  })

  it('ignora clubes de amigos, ficticios e de outras divisoes', () => {
    const clubes = [
      vaga(1, 50, { donoId: 'amigo' }),
      vaga(2, null),
      vaga(3, 40, { divisao: 'B' }),
      vaga(4, 66),
      vaga(5, 64),
    ]
    expect(proximoClubeASair(clubes)?.vaga).toBe(5)
  })

  it('devolve null quando nao sobra clube real na Serie C', () => {
    expect(proximoClubeASair([vaga(1, null), vaga(2, 60, { donoId: 'amigo' })])).toBeNull()
  })
})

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
