import { describe, expect, it } from 'vitest'
import { UF_POR_SIGLA } from './geografia'
import { divisaoEVagaDoIndice, gerarClubesIA, gerarIdentidadeProvisoria } from './clubesIA'
import { CLUBES_POR_DIVISAO, DIVISOES, TOTAL_CLUBES } from './divisoes'
import { TAMANHO_ESCUDO } from './escudo'

describe('Clubes IA (Secao 2)', () => {
  const clubes = gerarClubesIA(123)

  it('preenche 20 vagas na A, 20 na B e 24 na C (64 clubes)', () => {
    expect(TOTAL_CLUBES).toBe(64)
    expect(clubes).toHaveLength(TOTAL_CLUBES)
    for (const divisao of DIVISOES) {
      const vagas = clubes.filter((c) => c.divisao === divisao).map((c) => c.vaga).sort((a, b) => a - b)
      expect(vagas).toEqual(Array.from({ length: CLUBES_POR_DIVISAO[divisao] }, (_, i) => i + 1))
    }
  })

  it('aumentar a Serie C nao muda os clubes das Series A e B de uma mesma seed', () => {
    // As 40 primeiras posicoes (A e B) continuam na mesma ordem: a seed antiga gera os mesmos clubes
    expect(divisaoEVagaDoIndice(0)).toEqual({ divisao: 'A', vaga: 1 })
    expect(divisaoEVagaDoIndice(39)).toEqual({ divisao: 'B', vaga: 20 })
    expect(divisaoEVagaDoIndice(40)).toEqual({ divisao: 'C', vaga: 1 })
    expect(divisaoEVagaDoIndice(63)).toEqual({ divisao: 'C', vaga: 24 })
    expect(() => divisaoEVagaDoIndice(64)).toThrow()
  })

  it('siglas e nomes unicos, siglas de 3 letras', () => {
    expect(new Set(clubes.map((c) => c.sigla)).size).toBe(TOTAL_CLUBES)
    expect(new Set(clubes.map((c) => c.nome)).size).toBe(TOTAL_CLUBES)
    for (const c of clubes) expect(c.sigla).toMatch(/^[A-Z]{3}$/)
  })

  it('cidades-sede nao se repetem', () => {
    expect(new Set(clubes.map((c) => `${c.cidade}/${c.estado}`)).size).toBe(TOTAL_CLUBES)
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
    expect(new Set(assinaturas).size).toBe(TOTAL_CLUBES)
  })

  it('nomes, siglas e uniformes unicos em qualquer seed (200 ligas)', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const lista = gerarClubesIA(seed)
      expect(new Set(lista.map((c) => c.sigla)).size).toBe(TOTAL_CLUBES)
      expect(new Set(lista.map((c) => c.nome)).size).toBe(TOTAL_CLUBES)
      expect(new Set(lista.map((c) => `${c.uniformeTitular.padrao}|${c.uniformeTitular.cores.join()}`)).size).toBe(TOTAL_CLUBES)
    }
    // 200 ligas x 64 clubes (com escudos) levam ~5s: prazo proprio para nao falhar por lentidao (ver APRENDIZADOS)
  }, 30_000)

  it('deterministico pela seed da liga', () => {
    expect(gerarClubesIA(123)).toEqual(clubes)
    expect(gerarClubesIA(124)).not.toEqual(clubes)
  })

  it('identidade provisoria do humano e deterministica', () => {
    expect(gerarIdentidadeProvisoria(5, 'ZEC')).toEqual(gerarIdentidadeProvisoria(5, 'ZEC'))
  })
})
