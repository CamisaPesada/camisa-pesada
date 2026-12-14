import { describe, expect, it } from 'vitest'
import { criarRng, hashSeed, novaSeedAleatoria } from './prng'

describe('PRNG com seed (Regra R2)', () => {
  it('mesma seed gera exatamente a mesma sequencia', () => {
    const a = criarRng(12345)
    const b = criarRng(12345)
    const seqA = Array.from({ length: 50 }, () => a.proximo())
    const seqB = Array.from({ length: 50 }, () => b.proximo())
    expect(seqA).toEqual(seqB)
  })

  it('seeds diferentes geram sequencias diferentes', () => {
    expect(criarRng(1).proximo()).not.toBe(criarRng(2).proximo())
  })

  it('proximo() fica sempre em [0, 1)', () => {
    const r = criarRng(7)
    for (let i = 0; i < 5000; i++) {
      const v = r.proximo()
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })

  it('inteiro(min, max) respeita os limites e alcanca as pontas', () => {
    const r = criarRng(99)
    const vistos = new Set<number>()
    for (let i = 0; i < 2000; i++) {
      const v = r.inteiro(3, 6)
      expect(Number.isInteger(v)).toBe(true)
      expect(v).toBeGreaterThanOrEqual(3)
      expect(v).toBeLessThanOrEqual(6)
      vistos.add(v)
    }
    expect([...vistos].sort()).toEqual([3, 4, 5, 6])
  })

  it('embaralhar nao perde nem duplica itens e nao altera a original', () => {
    const original = [1, 2, 3, 4, 5, 6, 7, 8]
    const copia = criarRng(5).embaralhar(original)
    expect([...copia].sort((a, b) => a - b)).toEqual(original)
    expect(original).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
  })

  it('hashSeed e estavel, sensivel a ordem e devolve uint32', () => {
    expect(hashSeed('liga', 1, 'jogador')).toBe(hashSeed('liga', 1, 'jogador'))
    expect(hashSeed('a', 'b')).not.toBe(hashSeed('b', 'a'))
    const h = hashSeed('qualquer coisa', 42)
    expect(Number.isInteger(h)).toBe(true)
    expect(h).toBeGreaterThanOrEqual(0)
    expect(h).toBeLessThanOrEqual(0xffffffff)
  })

  it('novaSeedAleatoria devolve inteiro de 32 bits', () => {
    const s = novaSeedAleatoria()
    expect(Number.isInteger(s)).toBe(true)
    expect(s).toBeGreaterThanOrEqual(0)
    expect(s).toBeLessThanOrEqual(0xffffffff)
  })
})
