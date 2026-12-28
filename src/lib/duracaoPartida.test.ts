import { describe, expect, it } from 'vitest'
import { DURACAO_PADRAO, lerDuracao, minutosPorPassoDoJogo } from './duracaoPartida'

describe('duracao da partida na liga', () => {
  it('le a duracao do config e cai no padrao fora dos limites', () => {
    expect(lerDuracao({ modo: 'carreira', duracao: { bot: 5, amigos: 4 } })).toEqual({ bot: 5, amigos: 4 })
    expect(lerDuracao({ modo: 'carreira' })).toEqual(DURACAO_PADRAO)
    expect(lerDuracao(null)).toEqual(DURACAO_PADRAO)
    expect(lerDuracao({ duracao: { bot: 1, amigos: 8 } })).toEqual(DURACAO_PADRAO)
    expect(lerDuracao({ duracao: { bot: 3.5, amigos: '6' } })).toEqual(DURACAO_PADRAO)
  })
})

describe('ritmo do motor de um jogo gravado (F5)', () => {
  it('jogo novo na Forma A; gravado antes dela termina no ritmo antigo; gravado depois continua no seu', () => {
    expect(minutosPorPassoDoJogo({ passo: 0 })).toBe(2)
    expect(minutosPorPassoDoJogo({ passo: 0 }, 1)).toBe(1)
    expect(minutosPorPassoDoJogo({ passo: 37 })).toBe(1)
    expect(minutosPorPassoDoJogo({ passo: 37, passoMinutos: 2 })).toBe(2)
    expect(minutosPorPassoDoJogo({ passo: 37, passoMinutos: 1 }, 2)).toBe(1)
  })
})
