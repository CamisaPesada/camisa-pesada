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

  it('dado da mesa: o titulo leva o d100 que fez o momento acontecer, e nunca um dado que nao bate', () => {
    const r = (valor: number, ate: number) => ({ valor, de: 1, ate })
    const rolagens = { evento: { valor: 40, de: 34, ate: 53 }, sub: { sinalizadores: r(7, 20), bubassauro: r(50, 20), intoxicacao: r(3, 15), romario: r(9, 10), bencao: r(12, 15) } }
    const com = { ...ctx, rolagens }
    expect(tituloDoEvento(ev('churrasco'), com)?.dado).toEqual(rolagens.evento)
    expect(tituloDoEvento(ev('sinalizadores'), com)?.dado).toEqual(r(7, 20))
    expect(tituloDoEvento(ev('bencao'), com)?.dado).toEqual(r(12, 15))
    // Consequencias nao tem dado proprio
    expect(tituloDoEvento(ev('fumaca_some'), com)?.dado).toBeUndefined()
    // O Laboratorio forca o Bubassauro: o dado (50 > 20) nao concorda, entao nao aparece
    expect(tituloDoEvento(ev('bubassauro'), com)?.dado).toBeUndefined()
    // Sem rolagens (jogo antigo, Laboratorio), titulo igual ao de antes
    expect(tituloDoEvento(ev('sinalizadores'), ctx)?.dado).toBeUndefined()
  })
})
