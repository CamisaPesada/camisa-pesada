import { describe, expect, it } from 'vitest'
import {
  DIVISAO_DE_ENTRADA, DIVISOES, TOTAL_CLUBES, VAGAS_HUMANAS, divisaoAbaixo, divisaoAcima, legendaG4, legendaZ4,
} from './divisoes'

describe('Divisoes da liga (Secao 2)', () => {
  it('Series A, B e C com 60 clubes; amigos entram na C', () => {
    expect(DIVISOES).toEqual(['A', 'B', 'C'])
    expect(TOTAL_CLUBES).toBe(60)
    expect(DIVISAO_DE_ENTRADA).toBe('C')
    expect(VAGAS_HUMANAS).toBe(20)
  })

  it('vizinhas de acesso e rebaixamento', () => {
    expect(divisaoAcima('A')).toBeNull()
    expect(divisaoAcima('B')).toBe('A')
    expect(divisaoAcima('C')).toBe('B')
    expect(divisaoAbaixo('A')).toBe('B')
    expect(divisaoAbaixo('B')).toBe('C')
    expect(divisaoAbaixo('C')).toBeNull()
  })

  it('legendas da tabela', () => {
    expect(legendaG4('A')).toBe('Mata-Mata do título')
    expect(legendaG4('C')).toBe('Mata-Mata + acesso à Série B')
    expect(legendaZ4('A')).toBe('rebaixamento para a Série B')
    expect(legendaZ4('C')).toBe('fim da tabela')
  })
})
