import { describe, expect, it } from 'vitest'
import { ovr } from '../atributos'
import type { Posicao } from '../../tipos/dominio'
import { familiaridade, fichaSintetica, formaDoDia } from './jogador'

const POSICOES: readonly Posicao[] = ['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'ATA']

describe('familiaridade', () => {
  it('natural na propria posicao e fora do oficio entre goleiro e linha', () => {
    expect(familiaridade('ATA', 'ATA')).toBe('natural')
    expect(familiaridade('GOL', 'ATA')).toBe('fora_do_oficio')
    expect(familiaridade('ZAG', 'GOL')).toBe('fora_do_oficio')
  })

  it('posicoes vizinhas rendem mais que posicoes distantes', () => {
    const ordem = ['natural', 'competente', 'improvisado', 'incompetente', 'fora_do_oficio']
    expect(ordem.indexOf(familiaridade('VOL', 'MEI'))).toBeLessThan(ordem.indexOf(familiaridade('ZAG', 'ATA')))
  })

  it('a ficha sobe uma categoria quando o jogador rende quase igual na outra posicao (nunca alem de competente)', () => {
    const base = familiaridade('ZAG', 'ATA')
    const ficha = fichaSintetica('versatil', 'ATA', 70)
    const subiu = familiaridade('ZAG', 'ATA', ficha)
    const ordem = ['natural', 'competente', 'improvisado', 'incompetente', 'fora_do_oficio']
    expect(ordem.indexOf(subiu)).toBeLessThanOrEqual(ordem.indexOf(base))
    expect(subiu).not.toBe('natural')
  })
})

describe('fichaSintetica', () => {
  it('bate o OVR pedido em todas as posicoes (+-1) e e deterministica', () => {
    for (const p of POSICOES) {
      for (const alvo of [45, 60, 72, 85]) {
        const f = fichaSintetica(`j-${p}-${alvo}`, p, alvo)
        expect(Math.abs(ovr(f, p) - alvo)).toBeLessThanOrEqual(1)
        expect(fichaSintetica(`j-${p}-${alvo}`, p, alvo)).toEqual(f)
      }
    }
  })

  it('goleiro nao sabe jogar na linha e atacante nao sabe defender penalti', () => {
    const atacante = fichaSintetica('a', 'ATA', 75)
    const goleiro = fichaSintetica('g', 'GOL', 75)
    expect(atacante.defesaDePenalti).toBeLessThan(50)
    expect(goleiro.finalizacao).toBeLessThan(atacante.finalizacao)
  })
})

describe('formaDoDia', () => {
  it('entre -1 e 1, deterministica, e irregulares oscilam mais', () => {
    let regular = 0
    let irregular = 0
    for (let s = 0; s < 400; s++) {
      const a = formaDoDia(s, 'x', 80, false)
      const b = formaDoDia(s, 'x', 40, true)
      expect(a).toBeGreaterThanOrEqual(-1)
      expect(a).toBeLessThanOrEqual(1)
      expect(formaDoDia(s, 'x', 80, false)).toBe(a)
      regular += Math.abs(a)
      irregular += Math.abs(b)
    }
    expect(irregular).toBeGreaterThan(regular * 1.8)
  })
})
