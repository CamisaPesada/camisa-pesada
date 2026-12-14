import { describe, expect, it } from 'vitest'
import { OVR_MAXIMO, OVR_MINIMO, precoBasePorOvr, salarioPorRodada } from './economia'
import { gerarElencoFicticio, prepararJogadores } from './jogadores'

describe('Elenco Ficticio de Teste (120 atletas)', () => {
  const elenco = gerarElencoFicticio(2026)

  it('tem exatamente 120 atletas com a distribuicao por posicao', () => {
    expect(elenco).toHaveLength(120)
    const porPosicao = Object.fromEntries(['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'ATA'].map((p) => [p, elenco.filter((j) => j.posicao === p).length]))
    expect(porPosicao).toEqual({ GOL: 12, ZAG: 24, LAT: 20, VOL: 18, MEI: 22, ATA: 24 })
  })

  it('nomes unicos e OVR dentro da escala', () => {
    expect(new Set(elenco.map((j) => j.nome)).size).toBe(120)
    for (const j of elenco) {
      expect(j.overall).toBeGreaterThanOrEqual(OVR_MINIMO)
      expect(j.overall).toBeLessThanOrEqual(OVR_MAXIMO)
    }
  })

  it('e deterministico: mesma seed, mesmo elenco', () => {
    expect(gerarElencoFicticio(2026)).toEqual(elenco)
    expect(gerarElencoFicticio(2027)).not.toEqual(elenco)
  })
})

describe('prepararJogadores', () => {
  const importados = gerarElencoFicticio(1).slice(0, 30)
  const prontos = prepararJogadores(42, importados, 'ficticio')

  it('calcula preco, salario e valor de mercado pelo OVR', () => {
    for (const j of prontos) {
      expect(j.precoBase).toBe(precoBasePorOvr(j.overall))
      expect(j.salario).toBe(salarioPorRodada(j.precoBase))
      expect(j.valorMercado).toBe(j.precoBase)
    }
  })

  it('idade, potencial e tracos coerentes', () => {
    for (const j of prontos) {
      expect(j.idade).toBeGreaterThanOrEqual(16)
      expect(j.idade).toBeLessThanOrEqual(40)
      expect(j.potencial).toBeGreaterThanOrEqual(j.overall)
      expect(j.potencial).toBeLessThanOrEqual(OVR_MAXIMO)
      expect(j.tracos.length).toBeLessThanOrEqual(2)
      expect(new Set(j.tracos).size).toBe(j.tracos.length)
    }
  })

  it('mesma liga + mesma lista = mesmos jogadores em qualquer navegador', () => {
    expect(prepararJogadores(42, importados, 'ficticio')).toEqual(prontos)
  })
})
