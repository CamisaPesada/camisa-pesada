import { describe, expect, it } from 'vitest'
import { caminhoDaRota, lerRota, type Rota } from './rota'

describe('Rotas por hash (sobrevivem ao F5)', () => {
  it('le cada tela', () => {
    expect(lerRota('')).toEqual({ tela: 'entrada' })
    expect(lerRota('#/')).toEqual({ tela: 'entrada' })
    expect(lerRota('#/liga/abc')).toEqual({ tela: 'lobby', ligaId: 'abc', aba: 'vagas' })
    expect(lerRota('#/liga/abc/jogadores')).toEqual({ tela: 'lobby', ligaId: 'abc', aba: 'jogadores' })
    expect(lerRota('#/sede/abc/mercado')).toEqual({ tela: 'sede', ligaId: 'abc', aba: 'mercado' })
    expect(lerRota('#/forja/abc/c9')).toEqual({ tela: 'forja', ligaId: 'abc', clubeId: 'c9' })
    expect(lerRota('#/banco')).toEqual({ tela: 'banco', clubeId: null, jogadorId: null })
    expect(lerRota('#/banco/flamengo/flamengo-pedro')).toEqual({ tela: 'banco', clubeId: 'flamengo', jogadorId: 'flamengo-pedro' })
    expect(lerRota('#/prancheta/abc')).toEqual({ tela: 'prancheta', ligaId: 'abc' })
    expect(lerRota('#/amistoso/abc/c7/123/fora')).toEqual({ tela: 'amistoso', ligaId: 'abc', rivalId: 'c7', seed: 123, mando: 'fora', soPenaltis: false })
    expect(lerRota('#/amistoso/abc/c7/123')).toEqual({ tela: 'amistoso', ligaId: 'abc', rivalId: 'c7', seed: 123, mando: 'casa', soPenaltis: false })
    expect(lerRota('#/amistoso/abc/c7/123/casa/penaltis')).toEqual({ tela: 'amistoso', ligaId: 'abc', rivalId: 'c7', seed: 123, mando: 'casa', soPenaltis: true })
    expect(lerRota('#/jogo/abc/p1')).toEqual({ tela: 'jogo', ligaId: 'abc', partidaId: 'p1' })
    expect(lerRota('#/jogo/abc')).toEqual({ tela: 'entrada' })
  })

  it('endereco invalido cai num lugar seguro', () => {
    expect(lerRota('#/qualquer/coisa')).toEqual({ tela: 'entrada' })
    expect(lerRota('#/sede/abc/inexistente')).toEqual({ tela: 'sede', ligaId: 'abc', aba: 'time' })
    expect(lerRota('#/liga')).toEqual({ tela: 'entrada' })
    expect(lerRota('#/forja/abc')).toEqual({ tela: 'entrada' })
    expect(lerRota('#/amistoso/abc/c7/xyz')).toEqual({ tela: 'entrada' })
  })

  it('ida e volta: caminhoDaRota e lerRota sao inversos', () => {
    const rotas: Rota[] = [
      { tela: 'entrada' },
      { tela: 'lobby', ligaId: 'x1', aba: 'vagas' },
      { tela: 'lobby', ligaId: 'x1', aba: 'jogadores' },
      { tela: 'sede', ligaId: 'x1', aba: 'estadio' },
      { tela: 'forja', ligaId: 'x1', clubeId: 'c2' },
      { tela: 'banco', clubeId: null, jogadorId: null },
      { tela: 'prancheta', ligaId: 'x1' },
      { tela: 'amistoso', ligaId: 'x1', rivalId: 'c3', seed: 99, mando: 'casa', soPenaltis: false },
      { tela: 'amistoso', ligaId: 'x1', rivalId: 'c3', seed: 99, mando: 'fora', soPenaltis: true },
      { tela: 'banco', clubeId: 'arg-boca-juniors', jogadorId: null },
      { tela: 'banco', clubeId: 'flamengo', jogadorId: 'flamengo-de-arrascaeta' },
      { tela: 'jogo', ligaId: 'x1', partidaId: 'p9' },
    ]
    for (const r of rotas) expect(lerRota(caminhoDaRota(r))).toEqual(r)
  })
})
