import { describe, expect, it } from 'vitest'
import { coresDosGoleiros, paraTela, quadroNoCampo2D } from './desenhoPartida'
import { distanciaCor } from './motor/amistoso'
import { criarMotor } from './motor/partida'
import { contextoDeTeste, timeDeTeste } from './motor/paraTestes'
import { Transmissao, type InfoJogador } from './transmissao/coreografia'

const motor = () => criarMotor([timeDeTeste('AAA', 65), timeDeTeste('BBB', 65)], contextoDeTeste(7))

describe('desenho da partida', () => {
  it('o campo de TV deita o comprimento na horizontal: o gol do visitante fica a direita', () => {
    expect(paraTela({ x: 50, y: 0 }).x).toBeLessThan(paraTela({ x: 50, y: 100 }).x)
    expect(paraTela({ x: 0, y: 50 }).y).toBeLessThan(paraTela({ x: 100, y: 50 }).y)
  })

  it('o campo 2D de reserva mostra o mesmo quadro da transmissao, dentro do campo', () => {
    const m = motor()
    const info = new Map<string, InfoJogador>()
    for (const l of [0, 1] as const) for (const p of m.emCampo(l)) info.set(p.id, { id: p.id, time: l, velocidade: 60 })
    const tv = new Transmissao(info, { emCampo: [m.emCampo(0), m.emCampo(1)], taticas: [m.tatica(0), m.tatica(1)], disputa: false })
    const q = quadroNoCampo2D(tv.quadro())
    expect(q.jogadores).toHaveLength(22)
    for (const j of q.jogadores) {
      expect(j.x).toBeGreaterThanOrEqual(0)
      expect(j.x).toBeLessThanOrEqual(100)
      expect(j.y).toBeGreaterThanOrEqual(0)
      expect(j.y).toBeLessThanOrEqual(100)
    }
    // Saida de bola: a bola no meio e o mandante no campo da esquerda
    expect(q.bola.x).toBeCloseTo(50, 0)
    expect(q.bola.y).toBeCloseTo(50, 0)
    const mandante = q.jogadores.filter((j) => j.time === 0)
    expect(mandante.every((j) => j.y <= 51)).toBe(true)
    expect(q.alturaBola).toBe(0)
  })

  it('os goleiros vestem uma cor diferente dos dois times', () => {
    const cores: [[string, string], [string, string]] = [['#f2c230', '#1a1a1a'], ['#1565c0', '#ffffff']]
    for (const c of coresDosGoleiros(cores)) {
      for (const time of cores) expect(distanciaCor(c, time[0])).toBeGreaterThan(60)
    }
  })
})
