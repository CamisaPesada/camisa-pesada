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
  })

  it('endereco invalido cai num lugar seguro', () => {
    expect(lerRota('#/qualquer/coisa')).toEqual({ tela: 'entrada' })
    expect(lerRota('#/sede/abc/inexistente')).toEqual({ tela: 'sede', ligaId: 'abc', aba: 'time' })
    expect(lerRota('#/liga')).toEqual({ tela: 'entrada' })
    expect(lerRota('#/forja/abc')).toEqual({ tela: 'entrada' })
  })

  it('ida e volta: caminhoDaRota e lerRota sao inversos', () => {
    const rotas: Rota[] = [
      { tela: 'entrada' },
      { tela: 'lobby', ligaId: 'x1', aba: 'vagas' },
      { tela: 'lobby', ligaId: 'x1', aba: 'jogadores' },
      { tela: 'sede', ligaId: 'x1', aba: 'estadio' },
      { tela: 'forja', ligaId: 'x1', clubeId: 'c2' },
      { tela: 'banco', clubeId: null, jogadorId: null },
      { tela: 'banco', clubeId: 'arg-boca-juniors', jogadorId: null },
      { tela: 'banco', clubeId: 'flamengo', jogadorId: 'flamengo-de-arrascaeta' },
    ]
    for (const r of rotas) expect(lerRota(caminhoDaRota(r))).toEqual(r)
  })
})
