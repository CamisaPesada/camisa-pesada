// Confere o arquivo gerado por `ferramentas/gerarAtributos.ts` (atributos congelados: nunca editar a mao).
import { describe, expect, it } from 'vitest'
import { ATRIBUTOS, ATRIBUTOS_OCULTOS, fichaDaLista, ovr } from '../lib/atributos'
import { BALANCEAMENTO_ATRIBUTOS } from '../lib/geradorAtributos'
import type { BaseReal } from '../lib/baseReal'
import textoAtributos from './atributosReais.json?raw'
import textoBase from './baseReal.json?raw'

interface Arquivo {
  versao: number
  ordem: string[]
  jogadores: Record<string, { a: number[]; peRuim: number }>
}
const arquivo = JSON.parse(textoAtributos) as Arquivo
const base = JSON.parse(textoBase) as BaseReal
const divisaoDo = new Map(base.clubes.map((c) => [c.id, c.divisao]))

describe('atributos congelados dos jogadores reais', () => {
  it('seguem a ordem oficial dos 43 atributos', () => {
    expect(arquivo.versao).toBe(1)
    expect(arquivo.ordem).toEqual([...ATRIBUTOS])
  })

  it('todo jogador da base tem ficha; quem saiu da base guarda a dele para as ligas antigas', () => {
    expect(base.jogadores.filter((j) => !arquivo.jogadores[j.id]).map((j) => j.id)).toEqual([])
    // As fichas de quem saiu vem depois das da base (o arquivo e montado nessa ordem)
    const ids = Object.keys(arquivo.jogadores)
    expect(ids.slice(0, base.jogadores.length)).toEqual(base.jogadores.map((j) => j.id))
  })

  it('toda ficha tem 43 atributos de 1 a 99 e pe ruim de 1 a 5', () => {
    for (const [id, f] of Object.entries(arquivo.jogadores)) {
      expect(f.a.length, id).toBe(43)
      expect(f.a.every((v) => Number.isInteger(v) && v >= 1 && v <= 99), id).toBe(true)
      expect(Number.isInteger(f.peRuim) && f.peRuim >= 1 && f.peRuim <= 5, id).toBe(true)
    }
  })

  it('nenhum atributo visivel chega ao teto suave (craque nao sai com tudo no maximo)', () => {
    const ocultos = new Set<number>(ATRIBUTOS_OCULTOS.map((o) => ATRIBUTOS.indexOf(o)))
    for (const [id, f] of Object.entries(arquivo.jogadores)) {
      const maior = Math.max(...f.a.filter((_, i) => !ocultos.has(i)))
      expect(maior, id).toBeLessThan(BALANCEAMENTO_ATRIBUTOS.tetoSuave.teto)
    }
  })

  it('a forca media cai da Serie A para a B e da B para a C', () => {
    const media = (divisao: string): number => {
      const ovrs = base.jogadores
        .filter((j) => divisaoDo.get(j.clubeId) === divisao)
        .map((j) => ovr(fichaDaLista(arquivo.jogadores[j.id].a), j.posicao))
      return ovrs.reduce((s, x) => s + x, 0) / ovrs.length
    }
    expect(media('A')).toBeGreaterThan(media('B') + 3)
    expect(media('B')).toBeGreaterThan(media('C') + 3)
  })
})
