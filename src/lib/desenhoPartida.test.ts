import { describe, expect, it } from 'vitest'
import { bolaDaDisputa, coresDosGoleiros, paraTela, posicoesDaDisputa, posicoesNaTela } from './desenhoPartida'
import { distanciaCor } from './motor/amistoso'
import { criarMotor } from './motor/partida'
import { contextoDeTeste, timeDeTeste } from './motor/paraTestes'

const motor = () => criarMotor([timeDeTeste('AAA', 65), timeDeTeste('BBB', 65)], contextoDeTeste(7))

describe('desenho da partida', () => {
  it('o campo de TV deita o comprimento na horizontal: o gol do visitante fica a direita', () => {
    expect(paraTela({ x: 50, y: 0 }).x).toBeLessThan(paraTela({ x: 50, y: 100 }).x)
    expect(paraTela({ x: 0, y: 50 }).y).toBeLessThan(paraTela({ x: 100, y: 50 }).y)
  })

  it('os 22 aparecem dentro do campo e so um de cada lado vai na bola', () => {
    const m = motor()
    const lista = posicoesNaTela([m.emCampo(0), m.emCampo(1)], { x: 50, y: 50 }, 0, 3)
    expect(lista).toHaveLength(22)
    for (const j of lista) {
      expect(j.x).toBeGreaterThanOrEqual(0)
      expect(j.x).toBeLessThanOrEqual(100)
      expect(j.y).toBeGreaterThanOrEqual(0)
      expect(j.y).toBeLessThanOrEqual(100)
    }
    expect(lista.filter((j) => j.goleiro)).toHaveLength(2)
  })

  it('na disputa o batedor fica na marca, o goleiro rival na linha e o resto no meio-campo', () => {
    const m = motor()
    const times = [m.emCampo(0), m.emCampo(1)] as const
    const batedor = times[0].find((p) => p.vaga.posicao === 'ATA')!
    const lista = posicoesDaDisputa(times, batedor.id, 0, 1)
    expect(lista).toHaveLength(22)
    const naMarca = lista.find((j) => j.id === batedor.id)!
    expect(naMarca.y).toBeGreaterThan(80)
    const goleiroRival = lista.find((j) => j.time === 1 && j.goleiro)!
    expect(goleiroRival.y).toBeGreaterThan(95)
    const outros = lista.filter((j) => !j.goleiro && j.id !== batedor.id)
    expect(outros).toHaveLength(19)
    for (const j of outros) expect(Math.abs(j.y - 50)).toBeLessThan(5)
  })

  it('a bola da disputa vai para o canto chutado (esquerda do batedor = alto da tela)', () => {
    expect(bolaDaDisputa(null).y).toBeLessThan(95)
    expect(bolaDaDisputa({ zona: 'esq_baixa', resultado: 'gol' }).x).toBeLessThan(50)
    expect(bolaDaDisputa({ zona: 'dir_alta', resultado: 'gol' }).x).toBeGreaterThan(50)
    expect(Math.abs(bolaDaDisputa({ zona: 'dir_alta', resultado: 'fora' }).x - 50)).toBeGreaterThan(6)
  })

  it('os goleiros vestem uma cor diferente dos dois times', () => {
    const cores: [[string, string], [string, string]] = [['#f2c230', '#1a1a1a'], ['#1565c0', '#ffffff']]
    for (const c of coresDosGoleiros(cores)) {
      for (const time of cores) expect(distanciaCor(c, time[0])).toBeGreaterThan(60)
    }
  })
})
