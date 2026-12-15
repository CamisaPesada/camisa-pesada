import { describe, expect, it } from 'vitest'
import baseReal from '../dados/baseReal.json'
import { acharCidade, CIDADES_FORJA, cidadesDoEstado, regiaoDaUf } from './cidades'
import { UFS } from './geografia'

describe('Cidades da Forja', () => {
  it('cada estado tem a capital certa e pelo menos 3 cidades para escolher', () => {
    for (const uf of UFS) {
      const lista = cidadesDoEstado(uf.sigla)
      expect(lista.length, uf.sigla).toBeGreaterThanOrEqual(3)
      expect(lista[0].capital, uf.sigla).toBe(true)
      expect(lista[0].nome, uf.sigla).toBe(uf.capital.nome)
      expect(lista.filter((c) => c.capital)).toHaveLength(1)
    }
  })

  it('so capitais e cidades medias (nao todos os municipios)', () => {
    expect(CIDADES_FORJA.length).toBeGreaterThan(150)
    expect(CIDADES_FORJA.length).toBeLessThan(300)
  })

  it('coordenadas dentro do Brasil e sem cidade repetida', () => {
    const vistas = new Set<string>()
    for (const c of CIDADES_FORJA) {
      expect(c.lat).toBeGreaterThan(-34)
      expect(c.lat).toBeLessThan(5.5)
      expect(c.lng).toBeGreaterThan(-74)
      expect(c.lng).toBeLessThan(-34)
      const chave = `${c.uf}|${c.nome}`
      expect(vistas.has(chave), chave).toBe(false)
      vistas.add(chave)
    }
  })

  it('a cidade de todo clube real brasileiro esta na lista (pode fundar um rival na mesma cidade)', () => {
    for (const clube of baseReal.clubes) {
      if (clube.pais !== 'BRA' || !clube.uf) continue
      const nomeIbge = clube.sede.cidade.replace('del-Rei', 'del Rei')
      expect(acharCidade(clube.uf, clube.sede.cidade) ?? acharCidade(clube.uf, nomeIbge), `${clube.nome}: ${clube.sede.cidade}`).not.toBeNull()
    }
  })

  it('regiao vem do estado', () => {
    expect(regiaoDaUf('AM')).toBe('Norte')
    expect(regiaoDaUf('PE')).toBe('Nordeste')
    expect(regiaoDaUf('GO')).toBe('Centro-Oeste')
    expect(regiaoDaUf('MG')).toBe('Sudeste')
    expect(regiaoDaUf('RS')).toBe('Sul')
    expect(regiaoDaUf('XX')).toBeNull()
  })
})
