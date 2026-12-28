import { describe, expect, it } from 'vitest'
import type { Acao } from '../motor/tipos'
import { MOMENTOS, momentoDoRoteiro, ritmosDosMomentos, suavizarRitmo, type RelogioDosMomentos } from './momentos'

const passe = { a: 'passe', de: 1, para: 2 } as unknown as Acao

describe('momentoDoRoteiro', () => {
  it('gol, chute no gol, penalti e expulsao sao quentes; o resto nao', () => {
    expect(momentoDoRoteiro([passe])).toBe('resto')
    expect(momentoDoRoteiro([passe, { a: 'chute', resultado: 'fora' } as unknown as Acao])).toBe('resto')
    expect(momentoDoRoteiro([{ a: 'chute', resultado: 'bloqueio' } as unknown as Acao])).toBe('resto')
    expect(momentoDoRoteiro([{ a: 'chute', resultado: 'defesa' } as unknown as Acao])).toBe('quente')
    expect(momentoDoRoteiro([{ a: 'chute', resultado: 'trave' } as unknown as Acao])).toBe('quente')
    expect(momentoDoRoteiro([{ a: 'gol' } as unknown as Acao])).toBe('quente')
    expect(momentoDoRoteiro([{ a: 'apito', motivo: 'penalti' } as unknown as Acao])).toBe('quente')
    expect(momentoDoRoteiro([{ a: 'apito', motivo: 'falta' } as unknown as Acao])).toBe('resto')
    expect(momentoDoRoteiro([{ a: 'cartao', cor: 'vermelho' } as unknown as Acao])).toBe('quente')
    expect(momentoDoRoteiro([{ a: 'cartao', cor: 'amarelo' } as unknown as Acao])).toBe('resto')
  })
})

const relogio = (alvo: number, decorrido = 0, quente1x = 0, resto1x = 0): RelogioDosMomentos => ({ alvo, decorrido, quente1x, resto1x })

describe('ritmosDosMomentos', () => {
  it('liga de 4 a 7 min: lance quente no ritmo de gente (1x) e o resto pagando a conta', () => {
    for (const min of [4, 5, 6, 7]) {
      const r = ritmosDosMomentos(relogio(min * 60), 0)
      expect(r.quente).toBe(1)
      expect(r.resto).toBeGreaterThanOrEqual(MOMENTOS.restoMinimo)
      expect(r.resto).toBeLessThanOrEqual(MOMENTOS.restoConfortavel)
    }
  })

  it('liga de 3 min: o quente acelera so um pouco para as bolinhas ficarem legiveis', () => {
    const r = ritmosDosMomentos(relogio(180), 0)
    expect(r.quente).toBeGreaterThan(1)
    expect(r.quente).toBeLessThanOrEqual(MOMENTOS.quenteMaximo)
    expect(r.resto).toBeLessThanOrEqual(MOMENTOS.restoConfortavel + 1e-9)
  })

  it('liga de 2 min: os dois no limite, mas nunca acima do maximo', () => {
    const r = ritmosDosMomentos(relogio(120), 0)
    expect(r.quente).toBeLessThanOrEqual(MOMENTOS.quenteMaximo)
    expect(r.resto).toBeLessThanOrEqual(MOMENTOS.restoMaximo)
  })

  it('a conta fecha: com os ritmos de cada momento, o jogo termina na duracao escolhida', () => {
    for (const min of [3, 4, 5, 7]) {
      const r = ritmosDosMomentos(relogio(min * 60), 0)
      const tempo = (MOMENTOS.quentePorMinuto * 94) / r.quente + (MOMENTOS.restoPorMinuto * 94) / r.resto
      expect(Math.abs(tempo - min * 60)).toBeLessThan(1)
    }
  })

  it('atrasado (replay, janela aberta) o resto acelera; adiantado desacelera', () => {
    const certo = ritmosDosMomentos(relogio(300, 150, 47 * 1.6, 47 * 6.4), 47)
    const atrasado = ritmosDosMomentos(relogio(300, 200, 47 * 1.6, 47 * 6.4), 47)
    const adiantado = ritmosDosMomentos(relogio(300, 110, 47 * 1.6, 47 * 6.4), 47)
    expect(atrasado.resto).toBeGreaterThan(certo.resto)
    expect(adiantado.resto).toBeLessThan(certo.resto)
  })

  it('jogo com muitos lances quentes mede o proprio jogo e continua fechando a conta', () => {
    const r = ritmosDosMomentos(relogio(240, 120, 47 * 3.2, 47 * 5), 47)
    const tempo = (3.2 * 47) / r.quente + (5 * 47) / r.resto
    expect(Math.abs(tempo - 120)).toBeLessThan(1)
  })

  it('tempo acabou: os dois no maximo', () => {
    expect(ritmosDosMomentos(relogio(180, 200), 80)).toEqual({ quente: MOMENTOS.quenteMaximo, resto: MOMENTOS.restoMaximo })
  })
})

describe('suavizarRitmo', () => {
  it('chega perto do alvo em ~0,45 s sem pular de uma vez', () => {
    let r = 1
    r = suavizarRitmo(r, 8, 1 / 60)
    expect(r).toBeGreaterThan(1)
    expect(r).toBeLessThan(2)
    for (let i = 0; i < 27; i++) r = suavizarRitmo(r, 8, 1 / 60)
    expect(r).toBeGreaterThan(7.6)
  })
})
