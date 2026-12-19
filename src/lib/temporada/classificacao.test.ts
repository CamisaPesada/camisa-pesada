import { describe, expect, it } from 'vitest'
import { artilharia, classificar, lerGols, type PlacarDoJogo } from './classificacao'

const j = (rodada: number, m: string, v: string, gm: number, gv: number): PlacarDoJogo => ({ rodada, mandanteId: m, visitanteId: v, golsMandante: gm, golsVisitante: gv })
const nome = (id: string) => id

describe('classificacao', () => {
  it('soma pontos, jogos, gols, saldo, aproveitamento e os ultimos resultados', () => {
    const t = classificar(['A', 'B', 'C'], [j(1, 'A', 'B', 2, 0), j(2, 'B', 'C', 1, 1), j(3, 'C', 'A', 3, 1)], nome)
    expect(t.map((l) => l.clubeId)).toEqual(['C', 'A', 'B'])
    const c = t[0]
    expect(c).toMatchObject({ pontos: 4, jogos: 2, vitorias: 1, empates: 1, derrotas: 0, golsPro: 4, golsContra: 2, saldo: 2, aproveitamento: 67 })
    expect(c.ultimos).toEqual(['E', 'V'])
    expect(t[2]).toMatchObject({ pontos: 1, derrotas: 1 })
  })

  it('quem ainda nao jogou aparece com zero e jogos de fora da divisao sao ignorados', () => {
    const t = classificar(['A', 'B'], [j(1, 'A', 'X', 9, 0)], nome)
    expect(t.every((l) => l.jogos === 0)).toBe(true)
    expect(t.map((l) => l.clubeId)).toEqual(['A', 'B'])
  })

  it('desempate: vitorias antes do saldo', () => {
    // A: 1V 0E 1D (3 pts, saldo -3); B: 0V 3E (3 pts, saldo 0)
    const t = classificar(['A', 'B', 'C', 'D'], [j(1, 'A', 'C', 1, 0), j(2, 'A', 'D', 0, 4), j(1, 'B', 'D', 0, 0), j(2, 'B', 'C', 1, 1), j(3, 'C', 'B', 2, 2)], nome)
    expect(t.findIndex((l) => l.clubeId === 'A')).toBeLessThan(t.findIndex((l) => l.clubeId === 'B'))
  })

  it('desempate: saldo, depois gols marcados', () => {
    const t = classificar(['A', 'B', 'C', 'D'], [j(1, 'A', 'C', 3, 1), j(1, 'B', 'D', 2, 0)], nome)
    expect(t.map((l) => l.clubeId).slice(0, 2)).toEqual(['A', 'B'])
  })

  it('confronto direto entre 2 empatados em tudo', () => {
    // B ganhou de A; os dois tem 3 pts, 1 vitoria, saldo 0, 2 gols pro
    const jogos = [j(1, 'B', 'A', 2, 1), j(2, 'A', 'C', 1, 0), j(3, 'D', 'B', 1, 0)]
    const t = classificar(['A', 'B', 'C', 'D'], jogos, nome)
    const ia = t.findIndex((l) => l.clubeId === 'A')
    const ib = t.findIndex((l) => l.clubeId === 'B')
    expect(t[ia].pontos).toBe(t[ib].pontos)
    expect(ib).toBeLessThan(ia)
  })

  it('sem nada que desempate, a ordem alfabetica decide (estavel)', () => {
    const t = classificar(['Zeta', 'Alfa'], [], nome)
    expect(t.map((l) => l.clubeId)).toEqual(['Alfa', 'Zeta'])
  })

  it('ultimos: guarda so os 5 mais recentes', () => {
    const jogos = Array.from({ length: 7 }, (_, i) => j(i + 1, 'A', 'B', i % 2, 0))
    const a = classificar(['A', 'B'], jogos, nome).find((l) => l.clubeId === 'A')!
    expect(a.ultimos).toEqual(['E', 'V', 'E', 'V', 'E'])
  })
})

describe('artilharia', () => {
  it('soma os gols por jogador, com o clube de quem marcou', () => {
    const lista = artilharia([
      { mandanteId: 'A', visitanteId: 'B', gols: [{ minuto: 10, time: 0, jogadorId: 'j1', nome: 'Zico', assistenciaId: null }, { minuto: 20, time: 1, jogadorId: 'j2', nome: 'Ademir', assistenciaId: 'j3' }] },
      { mandanteId: 'C', visitanteId: 'A', gols: [{ minuto: 5, time: 1, jogadorId: 'j1', nome: 'Zico', assistenciaId: null }] },
    ])
    expect(lista[0]).toEqual({ jogadorId: 'j1', nome: 'Zico', clubeId: 'A', gols: 2 })
    expect(lista[1]).toMatchObject({ jogadorId: 'j2', clubeId: 'B', gols: 1 })
  })

  it('le a lista do banco ignorando itens estranhos', () => {
    expect(lerGols([{ minuto: 12.4, time: 1, jogadorId: 'x', nome: 'Fulano', assistenciaId: 5 }, { time: 2 }, 'lixo', null])).toEqual([
      { minuto: 12, time: 1, jogadorId: 'x', nome: 'Fulano', assistenciaId: null },
    ])
    expect(lerGols('nada')).toEqual([])
  })
})
