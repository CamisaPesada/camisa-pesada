import { describe, expect, it } from 'vitest'
import { CONTRATOS, contratoAteNaChegada, contratosNaVirada, duracaoDoContrato, ehUltimoAno, luvasDoContrato, respostaDaRenovacao, temporadasRestantes } from './contratos'
import type { Posicao } from '../tipos/dominio'

describe('contratos com prazo', () => {
  it('duram de 1 a 4 temporadas (veterano ate 2), deterministicos pela seed, e todas as duracoes aparecem', () => {
    const vistas = new Set<number>()
    for (let i = 0; i < 400; i++) {
      const d = duracaoDoContrato(7919, `j${i}`, 25, 1)
      expect(d).toBe(duracaoDoContrato(7919, `j${i}`, 25, 1))
      expect(d).toBeGreaterThanOrEqual(CONTRATOS.minimo)
      expect(d).toBeLessThanOrEqual(CONTRATOS.maximo)
      vistas.add(d)
      expect(duracaoDoContrato(7919, `j${i}`, 34, 1)).toBeLessThanOrEqual(CONTRATOS.maximoVeterano)
    }
    expect([...vistas].sort()).toEqual([1, 2, 3, 4])
  })

  it('o ultimo ano e a temporada em que o contrato acaba (sem prazo nunca)', () => {
    const ate = contratoAteNaChegada(1, 'x', 25, 3)
    expect(ate).toBeGreaterThanOrEqual(3)
    expect(ehUltimoAno(3, 3)).toBe(true)
    expect(ehUltimoAno(4, 3)).toBe(false)
    expect(ehUltimoAno(null, 3)).toBe(false)
    expect(temporadasRestantes(5, 3)).toBe(3)
    expect(temporadasRestantes(null, 3)).toBeNull()
  })

  it('o craque olha o tamanho do clube: recusa a Serie C com 4+ estrelas, pede luvas em dobro com 3', () => {
    expect(respostaDaRenovacao(5, 'C')).toBe('recusa')
    expect(respostaDaRenovacao(4, 'C')).toBe('recusa')
    expect(respostaDaRenovacao(3, 'C')).toBe('luvasDobradas')
    expect(respostaDaRenovacao(2, 'C')).toBe('aceita')
    expect(respostaDaRenovacao(5, 'A')).toBe('luvasDobradas')
    expect(respostaDaRenovacao(4, 'A')).toBe('aceita')
    expect(luvasDoContrato(10_000_000, 'aceita')).toBe(2_000_000)
    expect(luvasDoContrato(10_000_000, 'luvasDobradas')).toBe(4_000_000)
  })

  it('na virada sai quem tem contrato acabando, menos quem deixaria o elenco incompleto', () => {
    const pos: Posicao[] = ['GOL', 'GOL', 'ZAG', 'ZAG', 'ZAG', 'LAT', 'LAT', 'VOL', 'VOL', 'MEI', 'MEI', 'ATA', 'ATA', 'MEI', 'ATA', 'ZAG', 'VOL', 'LAT', 'GOL']
    const elenco = pos.map((posicao, i) => ({ id: `j${String(i).padStart(2, '0')}`, posicao, overall: 60 + i, contratoAte: i < 3 ? 2 : 5 }))
    // 19 jogadores: 1 pode sair; os 3 que vencem sao 2 GOL e 1 ZAG (o de menor OVR sai primeiro)
    const r = contratosNaVirada(elenco, 2)
    expect(r.saem).toEqual(['j00'])
    expect(r.ficamMaisUm.sort()).toEqual(['j01', 'j02'])
    const folgado = [...elenco, ...['GOL', 'MEI', 'ATA'].map((posicao, i) => ({ id: `k${i}`, posicao: posicao as Posicao, overall: 50, contratoAte: 9 }))]
    expect(contratosNaVirada(folgado, 2).saem).toEqual(['j00', 'j01', 'j02'])
  })
})
