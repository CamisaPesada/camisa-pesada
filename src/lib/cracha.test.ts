import { describe, expect, it } from 'vitest'
import { CONTRASTE_MINIMO_TEXTO, razaoContraste } from './contraste'
import { PAPEL_CRACHA, TINTA_CRACHA, faixaDoCracha, iniciais, numeroDaCredencial } from './cracha'
import { PALETA_RETRO } from './paleta'

describe('cracha do tecnico', () => {
  it('numero fixo por apelido, sem diferenca de maiusculas', () => {
    expect(numeroDaCredencial('Dan')).toBe(numeroDaCredencial(' dan '))
    expect(numeroDaCredencial('Dan')).toMatch(/^\d{4}$/)
  })

  it('iniciais', () => {
    expect(iniciais('')).toBe('?')
    expect(iniciais('Dan')).toBe('DA')
    expect(iniciais('Professor Zeca')).toBe('PZ')
  })

  it('faixa sempre legivel em qualquer cor da paleta do jogo (e em cor invalida)', () => {
    for (const cor of [...PALETA_RETRO, '#777777', '#808080', 'vermelho']) {
      const { fundo, texto } = faixaDoCracha(cor)
      expect(razaoContraste(fundo, texto)).toBeGreaterThanOrEqual(CONTRASTE_MINIMO_TEXTO)
    }
  })

  it('vermelho com papel, amarelo com tinta', () => {
    expect(faixaDoCracha('#b01818').texto).toBe(PAPEL_CRACHA)
    expect(faixaDoCracha('#f8d030').texto).toBe(TINTA_CRACHA)
  })
})
