import { describe, expect, it } from 'vitest'
import { vagaAutomatica, vagasLivres } from './vagaAutomatica'

const c = (vaga: number, divisao: 'A' | 'B' | 'C', forcaReal: number | null, donoId: string | null = null) => ({ vaga, divisao, forcaReal, donoId })

describe('vaga automatica do Lobby', () => {
  it('na Carreira entrega o clube mais fraco da Serie C ainda da IA', () => {
    const clubes = [c(1, 'C', 60), c(2, 'C', 55), c(3, 'C', 58), c(1, 'B', 40), c(1, 'A', 30)]
    expect(vagaAutomatica(clubes, 'carreira')?.vaga).toBe(2)
  })

  it('pula quem ja tem tecnico e desempata pela vaga menor', () => {
    const clubes = [c(1, 'C', 50, 'ana'), c(4, 'C', 52), c(2, 'C', 52), c(3, 'C', 70)]
    expect(vagaAutomatica(clubes, 'carreira')?.vaga).toBe(2)
    expect(vagasLivres(clubes, 'carreira').map((x) => x.vaga)).toEqual([2, 4, 3])
  })

  it('clube ficticio (sem forca real) vem antes, pela vaga', () => {
    const clubes = [c(5, 'C', null), c(3, 'C', null), c(1, 'C', 48)]
    expect(vagaAutomatica(clubes, 'carreira')?.vaga).toBe(3)
  })

  it('na Copa Relampago vale qualquer vaga da copa (divisao A)', () => {
    const clubes = [c(1, 'A', 80), c(2, 'A', 70, 'bia'), c(3, 'A', 75)]
    expect(vagaAutomatica(clubes, 'copa')?.vaga).toBe(3)
  })

  it('sem vaga livre devolve null', () => {
    expect(vagaAutomatica([c(1, 'C', 50, 'ana')], 'carreira')).toBeNull()
  })
})
