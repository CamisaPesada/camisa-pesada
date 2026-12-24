import { describe, expect, it } from 'vitest'
import { compararTroca, rendimentoNaVaga } from './comparaTroca'
import { forcaNaVaga } from './motor/partida'
import { jogadorDeTeste } from './motor/paraTestes'

describe('comparar a troca na vaga', () => {
  it('natural: o numero da vaga e o OVR, sem desconto', () => {
    const j = jogadorDeTeste('a', 'VOL', 70)
    const r = rendimentoNaVaga(j, 'VOL')
    expect(r.familiaridade).toBe('natural')
    expect(r.naVaga).toBe(r.normal)
    expect(r.diferenca).toBe(0)
    expect(r.fator).toBe(1)
  })

  it('fora da posicao: mostra o normal, a forca antes do desconto e o numero do campinho', () => {
    const j = jogadorDeTeste('b', 'ATA', 72)
    const r = rendimentoNaVaga(j, 'ZAG')
    expect(r.fator).toBeLessThan(1)
    expect(r.naVaga).toBe(Math.round(forcaNaVaga(j, 'ZAG')))
    expect(r.normal).toBe(Math.round(forcaNaVaga(j, 'ATA')))
    expect(r.semDesconto).toBeGreaterThanOrEqual(r.naVaga)
    expect(r.diferenca).toBe(r.naVaga - r.normal)
    expect(r.diferenca).toBeLessThan(0)
  })

  it('saldo e os 6 atributos da funcao da vaga, lado a lado', () => {
    const sai = jogadorDeTeste('s', 'MEI', 64)
    const entra = jogadorDeTeste('e', 'MEI', 74)
    const c = compararTroca(sai, entra, 'MEI')
    expect(c.saldo).toBe(c.entra.naVaga - c.sai.naVaga)
    expect(c.saldo).toBeGreaterThan(0)
    expect(c.atributos).toHaveLength(6)
    expect(c.nomeFuncao.length).toBeGreaterThan(0)
  })
})
