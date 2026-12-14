import { describe, expect, it } from 'vitest'
import {
  ELENCO_MINIMO,
  arredondarDinheiro,
  bloqueadoPelaTrava,
  multaRescisoria,
  precoBasePorOvr,
  reservaObrigatoria,
  salarioPorRodada,
} from './economia'

describe('Preco Base pelo OVR (Secao 4 do CLAUDE.md)', () => {
  it('bate exatamente nas ancoras da constituicao', () => {
    expect(precoBasePorOvr(55)).toBe(1_500_000)
    expect(precoBasePorOvr(70)).toBe(6_000_000)
    expect(precoBasePorOvr(80)).toBe(18_000_000)
    expect(precoBasePorOvr(88)).toBe(40_000_000)
    expect(precoBasePorOvr(92)).toBe(55_000_000)
  })

  it('cresce sempre com o OVR (nunca fica mais barato)', () => {
    for (let ovr = 50; ovr < 95; ovr++) {
      expect(precoBasePorOvr(ovr + 1)).toBeGreaterThanOrEqual(precoBasePorOvr(ovr))
    }
  })

  it('limita OVR fora da escala 50-95', () => {
    expect(precoBasePorOvr(10)).toBe(precoBasePorOvr(50))
    expect(precoBasePorOvr(120)).toBe(precoBasePorOvr(95))
  })

  it('dinheiro e sempre inteiro e multiplo de $ 50 mil', () => {
    for (let ovr = 50; ovr <= 95; ovr++) {
      const preco = precoBasePorOvr(ovr)
      expect(Number.isInteger(preco)).toBe(true)
      expect(preco % 50_000).toBe(0)
    }
    expect(arredondarDinheiro(1_234_567)).toBe(1_250_000)
  })
})

describe('Salario e multa', () => {
  it('salario = 1,5% do preco base, inteiro', () => {
    expect(salarioPorRodada(6_000_000)).toBe(90_000)
    expect(Number.isInteger(salarioPorRodada(1_550_000))).toBe(true)
  })

  it('salario minimo de $ 10 mil', () => {
    expect(salarioPorRodada(100_000)).toBe(10_000)
  })

  it('multa rescisoria = 2,5x o valor de mercado', () => {
    expect(multaRescisoria(18_000_000)).toBe(45_000_000)
  })
})

describe('Trava Anti-Falencia (Secao 5)', () => {
  const baratos = Array.from({ length: 30 }, () => 1_000_000)

  it('reserva obrigatoria soma os mais baratos ate completar 18', () => {
    expect(reservaObrigatoria(0, baratos)).toBe(18 * 1_000_000)
    expect(reservaObrigatoria(10, [5_000_000, 1_000_000, 2_000_000, ...baratos])).toBe(8 * 1_000_000)
    expect(reservaObrigatoria(ELENCO_MINIMO, baratos)).toBe(0)
  })

  it('bloqueia compra que impede completar o elenco', () => {
    const precos = [...baratos, 40_000_000].sort((a, b) => a - b)
    // Com 17 vagas restantes depois da compra, precisa guardar 17M
    expect(bloqueadoPelaTrava(50_000_000, 0, 40_000_000, precos)).toBe(true)
    expect(bloqueadoPelaTrava(60_000_000, 0, 40_000_000, precos)).toBe(false)
  })

  it('com elenco completo so exige ter o dinheiro do proprio jogador', () => {
    expect(bloqueadoPelaTrava(10_000_000, 18, 10_000_000, baratos)).toBe(false)
    expect(bloqueadoPelaTrava(9_000_000, 18, 10_000_000, baratos)).toBe(true)
  })
})
