import { describe, expect, it } from 'vitest'
import type { Arquetipo } from '../tipos/dominio'
import { desenharRetratoArquetipo, TAMANHO_RETRATO_ARQUETIPO } from './retratoArquetipo'

const LISTA: Arquetipo[] = ['estrategista', 'negociador', 'paizao', 'olheiro']
const PIXELS = TAMANHO_RETRATO_ARQUETIPO * TAMANHO_RETRATO_ARQUETIPO

function opacos(dados: Uint8ClampedArray): number {
  let n = 0
  for (let i = 0; i < PIXELS; i++) if (dados[i * 4 + 3] === 255) n++
  return n
}

describe('Retratos dos arquetipos', () => {
  it.each(LISTA)('%s tem 48x48, desenho cheio e contorno escuro', (a) => {
    const dados = desenharRetratoArquetipo(a)
    expect(dados).toHaveLength(PIXELS * 4)
    // busto ocupa boa parte do quadro, sem ser um bloco cheio
    expect(opacos(dados)).toBeGreaterThan(PIXELS * 0.35)
    expect(opacos(dados)).toBeLessThan(PIXELS * 0.85)
    // so pixels totalmente opacos ou totalmente transparentes (nada de borrao)
    for (let i = 0; i < PIXELS; i++) expect([0, 255]).toContain(dados[i * 4 + 3])
    // tem o contorno #14121a
    let contorno = 0
    for (let i = 0; i < PIXELS; i++) if (dados[i * 4] === 0x14 && dados[i * 4 + 1] === 0x12 && dados[i * 4 + 2] === 0x1a) contorno++
    expect(contorno).toBeGreaterThan(60)
  })

  it('e deterministico e cada tecnico e diferente', () => {
    const desenhos = LISTA.map((a) => Array.from(desenharRetratoArquetipo(a)).join(','))
    expect(new Set(desenhos).size).toBe(4)
    expect(Array.from(desenharRetratoArquetipo('olheiro')).join(',')).toBe(desenhos[3])
  })
})
