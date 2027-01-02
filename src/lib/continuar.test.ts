import { describe, expect, it } from 'vitest'
import type { Clube, LigaResumo, Partida } from '../tipos/dominio'
import { iniciais, numeroDaCredencial } from './cracha'
import { resumoParaContinuar } from './continuar'
import { SETORES_DA_LUZ, brilhoDasLampadas, comLampadasApagadas, lampadas } from './palcoDeAbertura'

const clube = (id: string, donoId: string | null) => ({ id, donoId, nome: id }) as unknown as Clube
const liga = (status: LigaResumo['status'], rodadaAtual = 3) => ({ id: 'L', status, rodadaAtual, temporadaAtual: 1 }) as unknown as LigaResumo
const jogo = (rodada: number, m: string, v: string, status: Partida['status'] = 'agendada') =>
  ({ rodada, mandanteId: m, visitanteId: v, status, divisao: 'C', fase: 'pontos_corridos', grupo: null }) as unknown as Partida

describe('cartao Continuar', () => {
  const clubes = [clube('meu', 'eu'), clube('rival', null), clube('outro', null)]
  it('sem clube no Lobby pede a vaga', () => {
    expect(resumoParaContinuar(liga('lobby'), [clube('x', null)], [], 'eu').chamada).toBe('Escolha a sua vaga no Lobby')
  })
  it('proximo jogo em aberto, com mando e a vez do tecnico', () => {
    const r = resumoParaContinuar(liga('temporada', 3), clubes, [jogo(2, 'meu', 'outro', 'encerrada'), jogo(3, 'rival', 'meu'), jogo(4, 'meu', 'rival')], 'eu')
    expect(r.proximo?.adversario.id).toBe('rival')
    expect(r.proximo?.emCasa).toBe(false)
    expect(r.suaVez).toBe(true)
    expect(r.proximo?.rotulo).toBe('Série C • Rodada 2')
  })
  it('rodada ainda nao aberta nao e a vez do tecnico', () => {
    expect(resumoParaContinuar(liga('temporada', 2), clubes, [jogo(3, 'meu', 'rival')], 'eu').suaVez).toBe(false)
  })
})

describe('cracha', () => {
  it('numero fixo por apelido, sem diferenca de maiusculas', () => {
    expect(numeroDaCredencial('Professor Zeca')).toBe(numeroDaCredencial('  professor zeca '))
    expect(numeroDaCredencial('Zeca')).toMatch(/^\d{4}$/)
  })
  it('iniciais', () => {
    expect(iniciais('')).toBe('?')
    expect(iniciais('dan')).toBe('DA')
    expect(iniciais('Professor Zeca Silva')).toBe('PS')
  })
})

describe('palco', () => {
  const w = 10
  const h = 70
  const px = new Uint8ClampedArray(w * h * 4)
  px.set([255, 248, 208, 255], (50 * w + 4) * 4)
  it('acha, apaga e faz o halo das lampadas', () => {
    expect(lampadas(px, w)).toEqual([50 * w + 4])
    expect(Array.from(comLampadasApagadas(px, w).slice((50 * w + 4) * 4, (50 * w + 4) * 4 + 3))).toEqual([74, 80, 96])
    const halo = brilhoDasLampadas(px, w, h)
    expect(halo[(50 * w + 5) * 4 + 3]).toBe(120)
    expect(halo[(50 * w + 7) * 4 + 3]).toBe(28)
    expect(halo[(50 * w + 4) * 4 + 3]).toBe(0)
  })
  it('a luz sai do meio para as pontas', () => {
    expect(SETORES_DA_LUZ.map((s) => s.atrasoMs)).toEqual([290, 170, 0, 170, 290])
  })
})
