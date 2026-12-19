import { describe, expect, it } from 'vitest'
import type { Clube, Uniforme } from '../../tipos/dominio'
import { uniformesDoJogo } from './amistoso'

const kit = (padrao: Uniforme['padrao'], c0: string, c1: string): Uniforme => ({ padrao, cores: [c0, c1, '#1a1c2c'], gola: 'redonda', manga: 'curta', patrocinio: '', calcao: 0, meiao: 0 })
const clube = (titular: Uniforme, reserva: Uniforme) => ({ uniformeTitular: titular, uniformeReserva: reserva }) as unknown as Clube

describe('uniformes do jogo (choque de camisas)', () => {
  it('listras com as mesmas duas cores trocadas chocam: o visitante joga de reserva', () => {
    const casa = clube(kit('listras_verticais', '#f4f4f4', '#3b5dc9'), kit('liso', '#1a1c2c', '#f4f4f4'))
    const fora = clube(kit('listras_verticais', '#3b5dc9', '#f4f4f4'), kit('liso', '#b13e53', '#f4f4f4'))
    const [, visitante] = uniformesDoJogo(casa, fora)
    expect(visitante.cores[0]).toBe('#b13e53')
  })

  it('camisas bem diferentes: cada um com o titular', () => {
    const casa = clube(kit('liso', '#b13e53', '#f4f4f4'), kit('liso', '#f4f4f4', '#b13e53'))
    const fora = clube(kit('listras_verticais', '#38b764', '#f4f4f4'), kit('liso', '#1a1c2c', '#f4f4f4'))
    const [, visitante] = uniformesDoJogo(casa, fora)
    expect(visitante.cores[0]).toBe('#38b764')
  })

  it('se o reserva tambem choca, fica o que mais se distingue pela cor principal', () => {
    const casa = clube(kit('liso', '#f4f4f4', '#1a1c2c'), kit('liso', '#1a1c2c', '#f4f4f4'))
    const fora = clube(kit('liso', '#eeeeee', '#1a1c2c'), kit('liso', '#e8e8e0', '#1a1c2c'))
    const [, visitante] = uniformesDoJogo(casa, fora)
    expect(['#eeeeee', '#e8e8e0']).toContain(visitante.cores[0])
  })
})
