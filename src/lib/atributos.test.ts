import { describe, expect, it } from 'vitest'
import { ATRIBUTOS_OCULTOS, ATRIBUTOS_VISIVEIS_NA_FICHA, FUNCOES, atributosPrincipais, type Funcao } from './atributos'

describe('atributos principais que o usuario ve', () => {
  const funcoes = Object.keys(FUNCOES) as Funcao[]

  it('toda funcao mostra 6 atributos distintos, sem ocultos, todos com peso na funcao', () => {
    for (const f of funcoes) {
      const lista = atributosPrincipais(f)
      expect(lista).toHaveLength(ATRIBUTOS_VISIVEIS_NA_FICHA)
      expect(new Set(lista).size).toBe(lista.length)
      for (const a of lista) {
        expect((ATRIBUTOS_OCULTOS as readonly string[]).includes(a)).toBe(false)
        expect(FUNCOES[f].pesos[a] ?? 0).toBeGreaterThan(0)
      }
    }
  })

  it('vem do maior peso para o menor e nenhum atributo de fora pesa mais que os mostrados', () => {
    for (const f of funcoes) {
      const pesos = FUNCOES[f].pesos
      const lista = atributosPrincipais(f)
      const mostrados = lista.map((a) => pesos[a] ?? 0)
      expect([...mostrados].sort((x, y) => y - x)).toEqual(mostrados)
      const menorMostrado = Math.min(...mostrados)
      for (const [a, p] of Object.entries(pesos)) if (!lista.includes(a as never)) expect(p ?? 0).toBeLessThanOrEqual(menorMostrado)
    }
  })

  it('mostra o que importa em cada funcao', () => {
    expect(atributosPrincipais('centroavante')[0]).toBe('finalizacao')
    expect(atributosPrincipais('goleiro-tradicional')).toContain('reflexos')
    expect(atributosPrincipais('zagueiro-classico')).toEqual(expect.arrayContaining(['cabeceio', 'desarme', 'marcacao']))
    expect(atributosPrincipais('meia-armador')).toEqual(expect.arrayContaining(['passeCurto', 'visaoDeJogo']))
  })
})
