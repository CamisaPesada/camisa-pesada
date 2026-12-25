import { describe, expect, it } from 'vitest'
import { desenharMapaDaLiga, desenharMapaViagem, MAPA_ALTURA, MAPA_LARGURA, pixelDoMapa, pontoDaRota, rotaDaViagem } from './mapaBrasil'

const SAO_PAULO = { lat: -23.55, lng: -46.63 }
const MANAUS = { lat: -3.12, lng: -60.02 }

describe('mapa do Brasil (estilo mapa de fases)', () => {
  it('a rota sai da sede do visitante, chega no estadio e anda de pixel em pixel', () => {
    for (const veiculo of ['onibus', 'aviao', 'jatinho'] as const) {
      const rota = rotaDaViagem(MANAUS, SAO_PAULO, veiculo)
      expect(rota[0]).toEqual(pixelDoMapa(MANAUS.lat, MANAUS.lng))
      expect(rota[rota.length - 1]).toEqual(pixelDoMapa(SAO_PAULO.lat, SAO_PAULO.lng))
      for (let i = 1; i < rota.length; i++) {
        expect(Math.abs(rota[i][0] - rota[i - 1][0])).toBeLessThanOrEqual(1)
        expect(Math.abs(rota[i][1] - rota[i - 1][1])).toBeLessThanOrEqual(1)
      }
    }
  })

  it('o voo faz um arco mais alto que a estrada do onibus', () => {
    // Rio Branco -> Recife: de oeste para leste, o arco sobe acima das duas pontas
    const alturaMinima = (v: 'onibus' | 'aviao') => Math.min(...rotaDaViagem({ lat: -9.97, lng: -67.81 }, { lat: -8.05, lng: -34.9 }, v).map(([, y]) => y))
    expect(alturaMinima('aviao')).toBeLessThan(alturaMinima('onibus'))
  })

  it('o veiculo anda pela rota e vira para o lado da viagem', () => {
    const rota = rotaDaViagem(SAO_PAULO, MANAUS, 'aviao')
    expect(pontoDaRota(rota, 0)).toMatchObject({ x: rota[0][0], y: rota[0][1] })
    expect(pontoDaRota(rota, 1)).toMatchObject({ x: rota[rota.length - 1][0] })
    expect(pontoDaRota(rota, 0.5).paraEsquerda).toBe(true) // Manaus fica a oeste
    expect(pontoDaRota(rotaDaViagem(MANAUS, SAO_PAULO, 'aviao'), 0.5).paraEsquerda).toBe(false)
  })

  it('o quadro anda com o tempo e o mapa da liga tem o tamanho certo', () => {
    const inicio = desenharMapaViagem(SAO_PAULO, MANAUS, 'onibus', 0)
    const meio = desenharMapaViagem(SAO_PAULO, MANAUS, 'onibus', 0.5)
    expect(inicio.length).toBe(MAPA_LARGURA * MAPA_ALTURA * 4)
    expect(inicio).not.toEqual(meio)
    // Desenhar de novo da o mesmo quadro (a base e copiada, nunca alterada)
    expect(desenharMapaViagem(SAO_PAULO, MANAUS, 'onibus', 0)).toEqual(inicio)
    const liga = desenharMapaDaLiga([{ id: 'a', ...SAO_PAULO, cor: '#e02020', destaque: 'meu' }], [])
    expect(liga.length).toBe(MAPA_LARGURA * MAPA_ALTURA * 4)
  })
})
