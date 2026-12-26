import { describe, expect, it } from 'vitest'
import { DURACAO_PADRAO, lerDuracao, RITMO_DA_LIGA, ritmoDaLiga, type RelogioDaLiga, minutosPorPassoDoJogo } from './duracaoPartida'

describe('duracao da partida na liga', () => {
  it('le a duracao do config e cai no padrao fora dos limites', () => {
    expect(lerDuracao({ modo: 'carreira', duracao: { bot: 5, amigos: 4 } })).toEqual({ bot: 5, amigos: 4 })
    expect(lerDuracao({ modo: 'carreira' })).toEqual(DURACAO_PADRAO)
    expect(lerDuracao(null)).toEqual(DURACAO_PADRAO)
    expect(lerDuracao({ duracao: { bot: 1, amigos: 8 } })).toEqual(DURACAO_PADRAO)
    expect(lerDuracao({ duracao: { bot: 3.5, amigos: '6' } })).toEqual(DURACAO_PADRAO)
  })

  it('no apito o ritmo e o tempo do jogo no 1x dividido pela duracao', () => {
    const r = (min: number) => ritmoDaLiga({ alvo: min * 60, decorrido: 0, animacao1x: 0 }, 0)
    const jogo1x = RITMO_DA_LIGA.segundos1xPorMinuto * RITMO_DA_LIGA.minutosDoJogo
    expect(r(2)).toBeCloseTo(jogo1x / 120)
    expect(r(7)).toBeCloseTo(jogo1x / 420)
    expect(r(2)).toBeGreaterThan(r(5))
  })

  it('atrasado acelera, adiantado desacelera, sempre dentro dos limites', () => {
    const base: RelogioDaLiga = { alvo: 180, decorrido: 90, animacao1x: 45 * 12 }
    const noPrazo = ritmoDaLiga(base, 45)
    expect(ritmoDaLiga({ ...base, decorrido: 120 }, 45)).toBeGreaterThan(noPrazo)
    expect(ritmoDaLiga({ ...base, decorrido: 60 }, 45)).toBeLessThan(noPrazo)
    expect(ritmoDaLiga({ ...base, decorrido: 500 }, 45)).toBe(RITMO_DA_LIGA.ritmoMaximo)
    expect(ritmoDaLiga({ ...base, decorrido: 0 }, 93)).toBeGreaterThanOrEqual(RITMO_DA_LIGA.ritmoMinimo)
  })

  it('jogo simulado com minutos de duracao variada termina perto do alvo', () => {
    // Minutos de 6 a 20 s no 1x (lances curtos e longos), recalculando o ritmo a cada minuto
    for (const alvoMin of [2, 3, 5, 7]) {
      const relogio: RelogioDaLiga = { alvo: alvoMin * 60, decorrido: 0, animacao1x: 0 }
      for (let m = 0; m < 94; m++) {
        const ritmo = ritmoDaLiga(relogio, m)
        const animacao = 6 + ((m * 7) % 15)
        relogio.decorrido += animacao / ritmo
        relogio.animacao1x += animacao
        // Um replay de gol de 8 s no 1x, de vez em quando
        if (m % 30 === 29) relogio.decorrido += 8 / RITMO_DA_LIGA.ritmoDoReplay
      }
      expect(Math.abs(relogio.decorrido - relogio.alvo) / relogio.alvo, `alvo ${alvoMin} min: ${relogio.decorrido.toFixed(0)} s`).toBeLessThan(0.06)
    }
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
