import { describe, expect, it } from 'vitest'
import { formatoDoJogo, seloDoRotulo } from './seloCompeticao'

// Razao de contraste da WCAG 2 entre duas cores #rrggbb
function contraste(a: string, b: string): number {
  const lum = (hex: string) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  }
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}

describe('selo da competicao', () => {
  it('separa o torneio do resto do rotulo', () => {
    expect(seloDoRotulo('Série C • Rodada 7')).toMatchObject({ estilo: { nome: 'SÉRIE C' }, detalhe: 'Rodada 7' })
    expect(seloDoRotulo('Copa do Brasil • 2ª fase')).toMatchObject({ estilo: { nome: 'COPA DO BRASIL' }, detalhe: '2ª fase' })
    expect(seloDoRotulo('Mundial de Clubes • Final')).toMatchObject({ estilo: { nome: 'MUNDIAL' }, detalhe: 'Final' })
    expect(seloDoRotulo('Copa • Grupo A, rodada 2')).toMatchObject({ estilo: { nome: 'COPA' }, detalhe: 'Grupo A, rodada 2' })
    expect(seloDoRotulo('Amistoso')).toMatchObject({ estilo: { nome: 'AMISTOSO' }, detalhe: '' })
  })

  it('cada torneio com cor propria e leitura boa (WCAG AA)', () => {
    const rotulos = ['Série A', 'Série B', 'Série C', 'Copa do Brasil', 'Libertadores', 'Sul-Americana', 'Recopa', 'Mundial de Clubes', 'Copa', 'Amistoso']
    const fundos = new Set(rotulos.map((r) => seloDoRotulo(r).estilo.fundo))
    expect(fundos.size).toBe(rotulos.length)
    for (const r of rotulos) {
      const { fundo, tinta } = seloDoRotulo(r).estilo
      expect(contraste(fundo, tinta), r).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('diz "jogo unico" so no mata-mata de jogo unico', () => {
    expect(formatoDoJogo({ divisao: 'CB', fase: 'oitavas' })).toBe('jogo único')
    expect(formatoDoJogo({ divisao: 'LIB', fase: 'grupos' })).toBeNull()
    expect(formatoDoJogo({ divisao: 'C', fase: 'pontos_corridos' })).toBeNull()
    expect(formatoDoJogo({ divisao: 'A', fase: 'semifinal' })).toBeNull()
  })
})
