import { describe, expect, it } from 'vitest'
import {
  BONUS_ARQUETIPO,
  INFO_ARQUETIPO,
  LISTA_ARQUETIPOS,
  MSG_ARQ_CLUBE,
  MSG_ARQ_DEFINITIVO,
  MSG_ARQ_DONO,
  MSG_ARQ_INVALIDO,
  incrementoMinimoLance,
  lerArquetipo,
  precoCompraDireta,
  problemaNoArquetipo,
  salarioComArquetipo,
  veOcultos,
} from './arquetipos'
import { INCREMENTO_LANCE } from './economia'

describe('Arquetipos do tecnico', () => {
  it('tem os 4 contratos com clausulas e todos ja valem', () => {
    expect(LISTA_ARQUETIPOS).toEqual(['estrategista', 'negociador', 'paizao', 'olheiro'])
    for (const a of LISTA_ARQUETIPOS) expect(INFO_ARQUETIPO[a].clausulas.length).toBeGreaterThan(0)
    expect(LISTA_ARQUETIPOS.filter((a) => INFO_ARQUETIPO[a].jaVale)).toEqual(['estrategista', 'negociador', 'paizao', 'olheiro'])
  })

  it('o contrato do Negociador mostra os numeros aprovados pelo dono', () => {
    const texto = INFO_ARQUETIPO.negociador.clausulas.join(' ')
    expect(texto).toContain('10% menor')
    expect(texto).toContain('95% do preço base')
    expect(texto).toContain('+$ 0,25M')
  })

  it('Negociador: salario 10% menor, compra direta a 95% e lance de $ 0,25M', () => {
    expect(salarioComArquetipo(90_000, 'negociador')).toBe(81_000)
    expect(salarioComArquetipo(90_000, 'olheiro')).toBe(90_000)
    expect(precoCompraDireta(6_000_000, 'negociador')).toBe(5_700_000)
    expect(precoCompraDireta(6_000_000, null)).toBe(6_000_000)
    expect(incrementoMinimoLance(INCREMENTO_LANCE, 'negociador')).toBe(BONUS_ARQUETIPO.incrementoLance)
    expect(incrementoMinimoLance(INCREMENTO_LANCE, 'paizao')).toBe(INCREMENTO_LANCE)
    // o lance do Negociador e menor que o de todo mundo, mas nunca de graca
    expect(BONUS_ARQUETIPO.incrementoLance).toBeLessThan(INCREMENTO_LANCE)
    expect(BONUS_ARQUETIPO.incrementoLance).toBeGreaterThan(0)
  })

  it('so o Olheiro ve os ocultos', () => {
    expect(LISTA_ARQUETIPOS.filter(veOcultos)).toEqual(['olheiro'])
    expect(veOcultos(null)).toBe(false)
  })

  it('le o arquetipo de fora com seguranca', () => {
    expect(lerArquetipo('paizao')).toBe('paizao')
    expect(lerArquetipo('presidente')).toBeNull()
    expect(lerArquetipo(undefined)).toBeNull()
  })

  it('o contrato e definitivo e so o dono assina (mesmas regras do banco)', () => {
    const livre = { donoId: 'eu', arquetipo: null }
    expect(problemaNoArquetipo(livre, 'eu', 'olheiro')).toBeNull()
    expect(problemaNoArquetipo({ ...livre, arquetipo: 'olheiro' }, 'eu', 'olheiro')).toBeNull()
    expect(problemaNoArquetipo({ ...livre, arquetipo: 'olheiro' }, 'eu', 'paizao')).toBe(MSG_ARQ_DEFINITIVO)
    expect(problemaNoArquetipo(livre, 'outro', 'olheiro')).toBe(MSG_ARQ_DONO)
    expect(problemaNoArquetipo({ donoId: null, arquetipo: null }, 'eu', 'olheiro')).toBe(MSG_ARQ_DONO)
    expect(problemaNoArquetipo(livre, 'eu', 'presidente')).toBe(MSG_ARQ_INVALIDO)
    expect(problemaNoArquetipo(undefined, 'eu', 'olheiro')).toBe(MSG_ARQ_CLUBE)
    expect(problemaNoArquetipo(livre, null, 'olheiro')).toBe(MSG_ARQ_CLUBE)
  })
})
