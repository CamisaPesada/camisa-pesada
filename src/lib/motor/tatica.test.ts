import { describe, expect, it } from 'vitest'
import { TATICA_PADRAO, lerPlano, lerTatica, posturaVizinha } from './tatica'

describe('tatica', () => {
  it('lerTatica devolve o padrao para valores estranhos e mantem os validos', () => {
    expect(lerTatica(null)).toEqual(TATICA_PADRAO)
    expect(lerTatica({ formacao: '9-9-9', postura: 'ofensivo', estilo: 42 })).toEqual({ ...TATICA_PADRAO, postura: 'ofensivo' })
  })

  it('posturaVizinha anda um passo e para nas pontas', () => {
    expect(posturaVizinha('equilibrado', 1)).toBe('ofensivo')
    expect(posturaVizinha('tudo_ou_nada', 1)).toBe('tudo_ou_nada')
    expect(posturaVizinha('retranca', -1)).toBe('retranca')
  })

  it('lerPlano avisa os riscos que o elenco cria', () => {
    const fraco = { passe: 55, velocidade: 55, aereo: 55, resistencia: 55 }
    const posse = lerPlano({ ...TATICA_PADRAO, estilo: 'posse', marcacao: 'pressao_alta' }, fraco)
    expect(posse.riscos.some((r) => r.includes('Passe'))).toBe(true)
    expect(posse.riscos.some((r) => r.includes('Resistência'))).toBe(true)
    expect(lerPlano(TATICA_PADRAO, { passe: 70, velocidade: 70, aereo: 70, resistencia: 70 }).fortes.length).toBeGreaterThan(0)
  })
})
