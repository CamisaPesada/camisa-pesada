import { describe, expect, it } from 'vitest'
import { gritoDoComando } from './grito'

describe('grito do tecnico', () => {
  it('cada ordem tatica vira uma frase curta; a troca e a prelecao nao gritam', () => {
    expect(gritoDoComando({ tipo: 'tatica', time: 0, tatica: { postura: 'ofensivo' } })).toBe('Vamos pra cima!')
    expect(gritoDoComando({ tipo: 'tatica', time: 0, tatica: { formacao: '4-3-3' } })).toBe('Muda pro 4-3-3!')
    expect(gritoDoComando({ tipo: 'plano', time: 1, plano: 1 })).toBe('Plano B!')
    expect(gritoDoComando({ tipo: 'carta', time: 0, carta: 'chuveirinho' })).toBe('Bola na área!')
    expect(gritoDoComando({ tipo: 'substituir', time: 0, sai: 'a', entra: 'b' })).toBeNull()
    expect(gritoDoComando({ tipo: 'prelecao', time: 0, prelecao: 'elogiar' })).toBeNull()
  })

  it('nenhuma frase passa de 28 letras (cabe no balao do celular)', () => {
    const posturas = ['retranca', 'defensivo', 'equilibrado', 'ofensivo', 'tudo_ou_nada'] as const
    for (const p of posturas) expect((gritoDoComando({ tipo: 'tatica', time: 0, tatica: { postura: p } }) ?? '').length).toBeLessThanOrEqual(28)
    for (const c of ['blitz', 'cera', 'chuveirinho', 'anular_craque'] as const) expect((gritoDoComando({ tipo: 'carta', time: 0, carta: c }) ?? '').length).toBeLessThanOrEqual(28)
  })
})
