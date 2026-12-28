import { describe, expect, it } from 'vitest'
import type { Acao } from '../motor/tipos'
import { MOMENTOS, momentoDoRoteiro, ritmosDosMomentos, suavizarRitmo, temShowEspecial, type RelogioDosMomentos } from './momentos'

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

  it('o show do cachorro caramelo (e do apagao e da festa) e um momento do jogo', () => {
    const show = [passe, { a: 'pausa', motivo: 'caramelo', segundos: 12, de: 0, ate: 0.4 } as unknown as Acao]
    expect(temShowEspecial(show)).toBe(true)
    expect(momentoDoRoteiro(show)).toBe('quente')
    expect(temShowEspecial([passe])).toBe(false)
  })
})

const relogio = (alvo: number, decorrido = 0, quente1x = 0, resto1x = 0): RelogioDosMomentos => ({ alvo, decorrido, quente1x, resto1x })

describe('ritmosDosMomentos', () => {
  it('o resto anda no maximo ao dobro do lance quente (liga de 3 min ~2,5x e ~5x)', () => {
    const tres = ritmosDosMomentos(relogio(180), 0)
    expect(tres.quente).toBeGreaterThan(2.3)
    expect(tres.quente).toBeLessThan(2.7)
    expect(tres.resto).toBeCloseTo(tres.quente * MOMENTOS.proporcao, 9)
    for (const min of [2, 3, 4, 5, 6, 7]) {
      const r = ritmosDosMomentos(relogio(min * 60), 0)
      expect(r.quente).toBeGreaterThanOrEqual(MOMENTOS.quenteMinimo)
      expect(r.resto).toBeLessThanOrEqual(r.quente * MOMENTOS.proporcao + 1e-9)
      expect(r.resto).toBeGreaterThanOrEqual(MOMENTOS.restoMinimo)
    }
  })

  it('com tempo sobrando (jogo adiantado): quente no 1x e o resto desacelera', () => {
    const r = ritmosDosMomentos(relogio(7 * 60, 100, 47 * 1.6, 47 * 6.4), 47)
    expect(r.quente).toBe(1)
    expect(r.resto).toBeLessThan(MOMENTOS.proporcao)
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

  it('tempo acabou: os dois no maximo do resto', () => {
    expect(ritmosDosMomentos(relogio(180, 200), 80)).toEqual({ quente: MOMENTOS.restoMaximo, resto: MOMENTOS.restoMaximo })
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

describe('jogo simulado com a transmissao por momentos', () => {
  it('termina perto da duracao escolhida, com 4 a 13 lances quentes e replays de gol', () => {
    // 47 passos de 2 minutos; quentes de ~20 s no 1x, o resto de 8 a 18 s; recalcula a cada passo
    for (const alvoMin of [2, 3, 4, 5, 7]) {
      for (const quentes of [4, 8, 13]) {
        const r: RelogioDosMomentos = { alvo: alvoMin * 60, decorrido: 0, quente1x: 0, resto1x: 0 }
        for (let p = 0; p < 47; p++) {
          const ritmos = ritmosDosMomentos(r, p * 2)
          const quente = p % Math.floor(47 / quentes) === 3
          const animacao = quente ? 20 : 8 + ((p * 7) % 11)
          r.decorrido += animacao / (quente ? ritmos.quente : ritmos.resto)
          if (quente) r.quente1x += animacao
          else r.resto1x += animacao
          // replay de gol de 8 s no 1x em alguns lances quentes
          if (quente && p % 2 === 1) r.decorrido += 8 / MOMENTOS.ritmoDoReplay
        }
        expect(Math.abs(r.decorrido - r.alvo) / r.alvo, `${alvoMin} min, ${quentes} quentes: ${r.decorrido.toFixed(0)} s`).toBeLessThan(0.08)
      }
    }
  })
})
