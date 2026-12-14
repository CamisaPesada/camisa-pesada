import { describe, expect, it } from 'vitest'
import {
  CLUBES_POR_DIVISAO,
  DIVISAO_DE_ENTRADA,
  DIVISOES,
  SERIE_C,
  TOTAL_CLUBES,
  VAGAS_HUMANAS,
  divisaoAbaixo,
  divisaoAcima,
  faixaVerde,
  faixaVermelha,
  formatoDivisao,
  legendaFaixaVerde,
  legendaFaixaVermelha,
  rodadasPrimeiraFase,
} from './divisoes'

describe('Divisoes da liga (Secao 2)', () => {
  it('Series A e B com 20 clubes e Serie C com 24 (formato real de 2027): 64 clubes; amigos entram na C', () => {
    expect(DIVISOES).toEqual(['A', 'B', 'C'])
    expect(CLUBES_POR_DIVISAO).toEqual({ A: 20, B: 20, C: 24 })
    expect(TOTAL_CLUBES).toBe(64)
    expect(DIVISAO_DE_ENTRADA).toBe('C')
    expect(VAGAS_HUMANAS).toBe(24)
  })

  it('vizinhas de acesso e rebaixamento', () => {
    expect(divisaoAcima('A')).toBeNull()
    expect(divisaoAcima('B')).toBe('A')
    expect(divisaoAcima('C')).toBe('B')
    expect(divisaoAbaixo('A')).toBe('B')
    expect(divisaoAbaixo('B')).toBe('C')
    expect(divisaoAbaixo('C')).toBeNull()
  })

  it('A e B: pontos corridos + G4; C: formato real', () => {
    expect(formatoDivisao('A')).toBe('pontos_corridos_g4')
    expect(formatoDivisao('B')).toBe('pontos_corridos_g4')
    expect(formatoDivisao('C')).toBe('serie_c_real')
  })

  it('rodadas: A e B seguem a liga (19 ou 38); a C e sempre turno unico (23)', () => {
    expect(rodadasPrimeiraFase('A', 'turno_unico')).toBe(19)
    expect(rodadasPrimeiraFase('B', 'turno_returno')).toBe(38)
    expect(rodadasPrimeiraFase('C', 'turno_unico')).toBe(23)
    expect(rodadasPrimeiraFase('C', 'turno_returno')).toBe(23)
  })

  it('Serie C: 8 para a 2a fase em 2 grupos de 4, 2 sobem por grupo (4 no total) e 2 caem para a D', () => {
    expect(SERIE_C.classificadosSegundaFase).toBe(8)
    expect(SERIE_C.gruposSegundaFase.flat().sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(SERIE_C.gruposSegundaFase.map((g) => g.length)).toEqual([4, 4])
    expect(SERIE_C.sobemPorGrupo * SERIE_C.gruposSegundaFase.length).toBe(4)
    expect(SERIE_C.rebaixadosSerieD).toBe(2)
  })

  it('faixas e legendas da tabela', () => {
    expect([faixaVerde('A'), faixaVerde('B'), faixaVerde('C')]).toEqual([4, 4, 8])
    expect([faixaVermelha('A'), faixaVermelha('B'), faixaVermelha('C')]).toEqual([4, 4, 2])
    expect(legendaFaixaVerde('A')).toBe('Mata-Mata do título')
    expect(legendaFaixaVerde('B')).toBe('Mata-Mata + acesso à Série A')
    expect(legendaFaixaVerde('C')).toBe('2ª fase em grupos, valendo o acesso à Série B')
    expect(legendaFaixaVermelha('A')).toBe('rebaixamento para a Série B')
    expect(legendaFaixaVermelha('C')).toBe('rebaixamento para a Série D')
  })
})
