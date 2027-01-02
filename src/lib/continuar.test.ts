import { describe, expect, it } from 'vitest'
import type { Clube, LigaResumo, Partida } from '../tipos/dominio'
import { resumoParaContinuar } from './continuar'

const clube = (id: string, donoId: string | null) => ({ id, donoId, nome: id }) as unknown as Clube
const liga = (status: LigaResumo['status'], rodadaAtual = 3) => ({ id: 'L', status, rodadaAtual, temporadaAtual: 1 }) as unknown as LigaResumo
const jogo = (rodada: number, m: string, v: string, status: Partida['status'] = 'agendada') =>
  ({ rodada, mandanteId: m, visitanteId: v, status, divisao: 'C', fase: 'pontos_corridos', grupo: null }) as unknown as Partida

describe('cracha da liga (Suas credenciais)', () => {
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
