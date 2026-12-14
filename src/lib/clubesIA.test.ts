import { describe, expect, it } from 'vitest'
import { UF_POR_SIGLA } from './geografia'
import { VAGAS_POR_DIVISAO, gerarClubesIA, gerarIdentidadeProvisoria } from './clubesIA'
import { TAMANHO_ESCUDO } from './escudo'

describe('Clubes IA (Secao 2)', () => {
  const clubes = gerarClubesIA(123)

  it('preenche 20 vagas na Serie A e 20 na Serie B', () => {
    expect(clubes).toHaveLength(2 * VAGAS_POR_DIVISAO)
    for (const divisao of ['A', 'B'] as const) {
      const vagas = clubes.filter((c) => c.divisao === divisao).map((c) => c.vaga).sort((a, b) => a - b)
      expect(vagas).toEqual(Array.from({ length: 20 }, (_, i) => i + 1))
    }
  })

  it('siglas e nomes unicos, siglas de 3 letras', () => {
    expect(new Set(clubes.map((c) => c.sigla)).size).toBe(40)
    expect(new Set(clubes.map((c) => c.nome)).size).toBe(40)
    for (const c of clubes) expect(c.sigla).toMatch(/^[A-Z]{3}$/)
  })

  it('estados reais, coordenadas no Brasil e escudo 32x32', () => {
    for (const c of clubes) {
      expect(UF_POR_SIGLA[c.estado]).toBeDefined()
      expect(c.lat).toBeGreaterThan(-34)
      expect(c.lat).toBeLessThan(6)
      expect(c.lng).toBeGreaterThan(-74)
      expect(c.lng).toBeLessThan(-34)
      expect(c.escudo.versao).toBe(2)
      expect(c.escudo.pixels).toHaveLength(TAMANHO_ESCUDO * TAMANHO_ESCUDO)
    }
  })

  it('uniformes titulares distintos entre os clubes', () => {
    const assinaturas = clubes.map((c) => `${c.uniformeTitular.padrao}|${c.uniformeTitular.cores.join()}`)
    expect(new Set(assinaturas).size).toBe(40)
  })

  it('deterministico pela seed da liga', () => {
    expect(gerarClubesIA(123)).toEqual(clubes)
    expect(gerarClubesIA(124)).not.toEqual(clubes)
  })

  it('identidade provisoria do humano e deterministica', () => {
    expect(gerarIdentidadeProvisoria(5, 'ZEC')).toEqual(gerarIdentidadeProvisoria(5, 'ZEC'))
  })
})
