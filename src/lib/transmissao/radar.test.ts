import { describe, expect, it } from 'vitest'
import { MediaDePosicoes, blocoDoTime } from './radar'
import type { JogadorNoQuadro, QuadroTransmissao } from './coreografia'

const jogador = (id: string, x: number, z: number): JogadorNoQuadro => ({ id, time: 0, x, z, dir: 1, anim: 'parado', passada: 0, goleiro: false, energia: 100, amarelos: 0, lesionado: false, emAlta: false })
const quadro = (jogadores: JogadorNoQuadro[]): QuadroTransmissao => ({
  jogadores,
  bola: { x: 52.5, z: 34, y: 0.11 },
  arbitro: { x: 50, z: 30, dir: 1, passada: 0 },
  portador: null,
  balao: null,
  cartao: null,
  grito: null,
  placa: null,
  foco: { x: 52.5, z: 34 },
})

describe('MediaDePosicoes', () => {
  it('pesa cada posicao pelo tempo que ficou na tela', () => {
    const m = new MediaDePosicoes()
    m.somar(quadro([jogador('a', 10, 20)]), 3)
    m.somar(quadro([jogador('a', 50, 40)]), 1)
    const [a] = m.medias()
    expect(a.x).toBeCloseTo(20)
    expect(a.z).toBeCloseTo(25)
    expect(a.segundos).toBeCloseTo(4)
  })

  it('ignora quem esta fora do campo (entrando ou saindo numa troca) e quadros parados', () => {
    const m = new MediaDePosicoes()
    m.somar(quadro([jogador('a', 30, 30), jogador('b', 52, 69.5)]), 2)
    m.somar(quadro([jogador('a', 90, 30)]), 0)
    const medias = m.medias()
    expect(medias.map((x) => x.id)).toEqual(['a'])
    expect(medias[0].x).toBeCloseTo(30)
  })
})

describe('blocoDoTime', () => {
  it('mede a linha defensiva a partir do proprio gol e o tamanho do bloco, sem contar o goleiro', () => {
    const goleiro = { ...jogador('g', 2, 34), goleiro: true }
    const q = quadro([goleiro, jogador('z1', 30, 20), jogador('z2', 32, 40), jogador('a', 60, 34)])
    const b = blocoDoTime(q, 0)
    expect(b?.linhaDoGol).toBeCloseTo(30)
    expect(b?.comprimento).toBeCloseTo(30)
    const visitante = quadro(q.jogadores.map((j) => ({ ...j, time: 1 as const, x: 105 - j.x })))
    expect(blocoDoTime(visitante, 1)?.linhaDoGol).toBeCloseTo(30)
    expect(blocoDoTime(visitante, 0)).toBeNull()
  })
})
