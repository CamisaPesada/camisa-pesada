import { describe, expect, it } from 'vitest'
import { CamadaEspecial, efeitoDoLaboratorio, SEM_EFEITO } from './camadaEspecial'

describe('camada dos eventos especiais', () => {
  it('fumaca e escuro entram mesmo com o jogo pausado (dt de jogo = 0)', () => {
    const camada = new CamadaEspecial()
    camada.definir({ ...SEM_EFEITO, escuro: true })
    camada.atualizar(0, 1000)
    expect(camada.ativa()).toBe(false)
    for (let ms = 1016; ms < 2000; ms += 16) camada.atualizar(0, ms)
    expect(camada.ativa()).toBe(true)
  })

  it('o cachorro anda no tempo do jogo: pausado, fica parado', () => {
    const camada = new CamadaEspecial()
    camada.definir({ ...SEM_EFEITO, caramelo: true })
    camada.atualizar(0, 0)
    const antes = camada.posicaoCaramelo()
    for (let ms = 16; ms < 1000; ms += 16) camada.atualizar(0, ms)
    expect(camada.posicaoCaramelo()).toEqual(antes)
    camada.atualizar(0.5, 1016)
    expect(camada.posicaoCaramelo()).not.toEqual(antes)
  })

  it('laboratorio: bencao na trave do tecnico e Bubassauro com fumaca', () => {
    expect(efeitoDoLaboratorio('bencao', 1).golDaBencao).toBeGreaterThan(50)
    expect(efeitoDoLaboratorio('bencao', 0).golDaBencao).toBe(0)
    expect(efeitoDoLaboratorio('bubassauro', 0)).toMatchObject({ fumaca: true, bubassauro: true })
  })
})
