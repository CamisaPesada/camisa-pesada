import { describe, expect, it } from 'vitest'
import type { Evento, MomentoEspecial } from '../motor/tipos'
import { tituloDoEvento, type ContextoTitulo } from './tituloEvento'

const TODOS: readonly MomentoEspecial[] = ['festa', 'sinalizadores', 'bubassauro', 'fumaca_some', 'churrasco', 'intoxicacao', 'romario', 'apagao', 'apagao_escolha', 'luz_volta', 'caramelo', 'bencao', 'caramelo_sai', 'bencao_trave']

const ctx: ContextoTitulo = {
  nomes: ['Tubarões', 'Gaviões'],
  nomeDoJogador: (id) => (id === 'a' ? 'Zé Rato' : id === 'b' ? 'Biro' : null),
  escolhaApagao: 'esfriar',
}
const ev = (especial: MomentoEspecial, extra: Partial<Evento> = {}): Evento => ({ minuto: 10, acrescimo: 0, tipo: 'especial', time: 0, jogadorId: null, outroId: null, texto: '', bola: { x: 50, y: 50 }, especial, ...extra })

describe('titulo dos eventos especiais na tela', () => {
  it('todo momento especial tem titulo, icone, cor e o efeito em 1 linha', () => {
    for (const m of TODOS) {
      const t = tituloDoEvento(ev(m), ctx)
      expect(t, m).not.toBeNull()
      expect(t?.titulo.length, m).toBeGreaterThan(3)
      expect(t?.detalhe.length, m).toBeGreaterThan(10)
      expect(t?.cores.destaque, m).toMatch(/^#[0-9a-f]{6}$/)
    }
    expect(tituloDoEvento({ ...ev('festa'), especial: undefined }, ctx)).toBeNull()
  })

  it('Bencao do Caramelo: avisa quem ganhou a Bencao e quantas bolas o rival perde', () => {
    const t = tituloDoEvento(ev('bencao'), ctx)
    expect(t?.titulo).toBe('Bênção do Caramelo')
    expect(t?.detalhe).toContain('Tubarões')
    expect(t?.detalhe).toContain('2 próximas bolas do Gaviões')
    expect(tituloDoEvento(ev('bencao_trave', { tipo: 'trave', time: 1, bencaoRestante: 1 }), ctx)?.detalhe).toContain('resta 1 bola salva')
    expect(tituloDoEvento(ev('bencao_trave', { tipo: 'trave', time: 1, bencaoRestante: 0 }), ctx)?.detalhe).toContain('a Bênção acabou')
  })

  it('intoxicacao e Romario mostram os nomes; o apagao mostra a escolha do tecnico', () => {
    expect(tituloDoEvento(ev('intoxicacao', { jogadorId: 'a', outroId: 'b' }), ctx)?.detalhe).toMatch(/^Zé Rato e Biro: -30 de energia/)
    expect(tituloDoEvento(ev('romario', { jogadorId: 'a' }), ctx)?.detalhe).toContain('finalização 99')
    expect(tituloDoEvento(ev('apagao_escolha'), ctx)?.titulo).toBe('Esfriar o jogo')
    expect(tituloDoEvento(ev('apagao_escolha'), { ...ctx, escolhaApagao: 'pressionar' })?.detalhe).toContain('30% de vermelho')
  })
})
