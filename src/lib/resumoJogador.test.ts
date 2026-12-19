import { describe, expect, it } from 'vitest'
import { ATRIBUTOS, ATRIBUTOS_OCULTOS, atributosPrincipais, fichaDaLista, ovr, type AtributoVisivel } from './atributos'
import { ATRIBUTOS_NA_LISTA, SIGLA_ATRIBUTO, resumoDoJogador } from './resumoJogador'

const visiveis = ATRIBUTOS.filter((a) => !(ATRIBUTOS_OCULTOS as readonly string[]).includes(a)) as AtributoVisivel[]

describe('resumo do jogador para a Prancheta', () => {
  it('toda sigla e curta e unica', () => {
    const siglas = visiveis.map((a) => SIGLA_ATRIBUTO[a])
    expect(new Set(siglas).size).toBe(siglas.length)
    for (const s of siglas) expect(s.length).toBeLessThanOrEqual(4)
  })

  it('usa a melhor funcao, o OVR e os principais da funcao (3 na lista, nenhum oculto)', () => {
    const ficha = fichaDaLista(ATRIBUTOS.map((_, i) => 40 + ((i * 7) % 50)))
    const r = resumoDoJogador(ficha, 'ATA')
    expect(r.ovr).toBe(ovr(ficha, 'ATA'))
    expect(r.principais.map((p) => p.atributo)).toEqual(atributosPrincipais(r.funcao))
    expect(r.naLista).toHaveLength(ATRIBUTOS_NA_LISTA)
    expect(r.naLista).toEqual(r.principais.slice(0, ATRIBUTOS_NA_LISTA))
    for (const p of r.principais) {
      expect(p.valor).toBe(ficha[p.atributo])
      expect((ATRIBUTOS_OCULTOS as readonly string[]).includes(p.atributo)).toBe(false)
    }
  })
})
