import { describe, expect, it } from 'vitest'
import { formatarSaldo, montarQuadroDecisivo } from './fatores'
import { simularPartida } from './partida'
import { contextoDeTeste, timeDeTeste } from './paraTestes'
import type { FatoresDoJogo } from './tipos'

const zero: FatoresDoJogo = { elenco: 0, mando: 0, moral: 0, plano: 0, counter: 0, cartas: 0, rituais: 0, trocas: 0 }

describe('O que decidiu o jogo', () => {
  it('ordena pela maior diferenca, esconde o que nao pesou e soma as escolhas do tecnico', () => {
    const casa = { ...zero, elenco: 66, mando: 1.3, moral: 3, counter: -1 }
    const fora = { ...zero, elenco: 68, moral: 0.5, counter: 2 }
    const q = montarQuadroDecisivo([casa, fora], 0)
    expect(q.linhas.map((l) => l.fator)).toEqual(['counter', 'moral', 'elenco', 'mando'])
    expect(q.maisPesou?.fator).toBe('counter')
    expect(q.maisPesou?.saldo).toBe(-3)
    expect(q.saldoTecnico).toBe(-0.5)
    const visto = montarQuadroDecisivo([casa, fora], 1)
    expect(visto.linhas[0]).toEqual({ fator: 'counter', meu: 2, rival: -1, saldo: 3 })
  })

  it('formata com virgula e sinal', () => {
    expect(formatarSaldo(2.14)).toBe('+2,1')
    expect(formatarSaldo(-0.5)).toBe('−0,5')
    expect(formatarSaldo(0)).toBe('0,0')
  })

  it('o motor mede os fatores sem mudar o jogo: moral alta aparece e o elenco bate com a forca', () => {
    const r = simularPartida([timeDeTeste('AAA', 70, { moral: 90 }), timeDeTeste('BBB', 60)], contextoDeTeste(3))
    const [a, b] = r.fatores
    expect(a.elenco).toBeGreaterThan(b.elenco + 6)
    expect(a.moral).toBeGreaterThan(b.moral + 1.5)
    expect(a.mando).toBeGreaterThan(0)
    expect(b.mando).toBe(0)
    const deNovo = simularPartida([timeDeTeste('AAA', 70, { moral: 90 }), timeDeTeste('BBB', 60)], contextoDeTeste(3))
    expect(deNovo.fatores).toEqual(r.fatores)
  })
})
