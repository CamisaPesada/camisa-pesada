import { describe, expect, it } from 'vitest'
import type { QuadroTransmissao } from './coreografia'
import { COMPRIMENTO } from './geometria'
import { espelharQuadro, ladosTrocados, sentidoNaTela } from './ladoDoCampo'
import { blocoDoTime } from './radar'

const jogador = (id: string, time: 0 | 1, x: number, z = 30) => ({ id, time, x, z, dir: (time === 0 ? 1 : -1) as 1 | -1, anim: 'parado' as const, passada: 0, goleiro: false, energia: 100, amarelos: 0, lesionado: false, emAlta: false })

const quadro: QuadroTransmissao = {
  jogadores: [jogador('a1', 0, 20), jogador('a2', 0, 30), jogador('a3', 0, 45), jogador('b1', 1, 85), jogador('b2', 1, 75), jogador('b3', 1, 60)],
  bola: { x: 10, z: 34, y: 0 },
  arbitro: { x: 50, z: 30, dir: 1, passada: 0 },
  portador: null,
  balao: { texto: 'Falta!', x: 40, z: 20 },
  cartao: null,
  grito: null,
  placa: null,
  foco: { x: 12, z: 34 },
  penalti: { marca: COMPRIMENTO - 11, gol: COMPRIMENTO },
}

describe('troca de lado no 2o tempo (item 12)', () => {
  it('so o 2o tempo e o 2o tempo da prorrogacao trocam (a disputa de penaltis nao)', () => {
    expect(ladosTrocados('primeiro_tempo')).toBe(false)
    expect(ladosTrocados('intervalo')).toBe(false)
    expect(ladosTrocados('segundo_tempo')).toBe(true)
    expect(ladosTrocados('prorrogacao_1')).toBe(false)
    expect(ladosTrocados('prorrogacao_2')).toBe(true)
    expect(ladosTrocados('penaltis')).toBe(false)
    expect(sentidoNaTela(0, false)).toBe('DIREITA')
    expect(sentidoNaTela(0, true)).toBe('ESQUERDA')
    expect(sentidoNaTela(1, true)).toBe('DIREITA')
  })

  it('espelha o comprimento (bola, jogadores, arbitro, balao, camera e penalti) sem mexer no original', () => {
    const e = espelharQuadro(quadro)
    expect(e.trocado).toBe(true)
    expect(e.bola.x).toBe(COMPRIMENTO - 10)
    expect(e.jogadores[0]).toMatchObject({ x: COMPRIMENTO - 20, z: 30, dir: -1 })
    expect(e.arbitro.dir).toBe(-1)
    expect(e.balao?.x).toBe(COMPRIMENTO - 40)
    expect(e.foco.x).toBe(COMPRIMENTO - 12)
    expect(e.penalti).toEqual({ marca: 11, gol: 0 })
    expect(quadro.bola.x).toBe(10)
    expect(quadro.trocado).toBeUndefined()
  })

  it('a Visao Tatica mede a linha do mandante a partir do gol da direita no 2o tempo', () => {
    const antes = blocoDoTime(quadro, 0)
    const depois = blocoDoTime(espelharQuadro(quadro), 0)
    expect(depois?.linhaDoGol).toBeCloseTo(antes?.linhaDoGol ?? -1)
    expect(depois?.comprimento).toBeCloseTo(antes?.comprimento ?? -1)
  })
})
