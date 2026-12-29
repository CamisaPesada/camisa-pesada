import { describe, expect, it } from 'vitest'
import type { Partida } from '../tipos/dominio'
import { etapaEnquantoEspera, rodadaDosTecnicos, textoDosQueFaltam } from './rodadaEmAndamento'

const partida = (id: string, rodada: number, m: string, v: string, status: Partida['status'] = 'agendada') =>
  ({ id, rodada, mandanteId: m, visitanteId: v, status }) as Partida

describe('caminho depois do apito', () => {
  const humanos = new Set(['EU', 'ZE', 'LU'])
  const jogos = [
    partida('a', 4, 'EU', 'IA1'),
    partida('b', 4, 'ZE', 'IA2'),
    partida('c', 4, 'IA3', 'LU', 'encerrada'),
    partida('d', 4, 'IA4', 'IA5'),
    partida('e', 4, 'IA6', 'IA7'),
    partida('f', 5, 'EU', 'ZE'),
  ]

  it('o seu jogo primeiro, depois os que faltam e os terminados; IA x IA so contados', () => {
    const r = rodadaDosTecnicos(jogos, 4, humanos, 'EU')
    expect(r.jogos.map((j) => j.partida.id)).toEqual(['a', 'b', 'c'])
    expect(r.jogos[0].meu).toBe(true)
    expect(r.faltam).toBe(1)
    expect(r.daIA).toBe(2)
    expect(etapaEnquantoEspera(r)).toBe('meu_jogo')
  })

  it('no pos-jogo o proprio jogo conta como terminado antes de o banco gravar', () => {
    const r = rodadaDosTecnicos(jogos, 4, humanos, 'EU', true)
    expect(r.jogos[0].terminou).toBe(true)
    expect(etapaEnquantoEspera(r)).toBe('amigos')
  })

  it('todos os tecnicos jogaram: etapa do resultado', () => {
    const todos = jogos.map((p) => (p.rodada === 4 && p.id !== 'd' && p.id !== 'e' ? { ...p, status: 'encerrada' as const } : p))
    const r = rodadaDosTecnicos(todos, 4, humanos, 'EU')
    expect(r.faltam).toBe(0)
    expect(etapaEnquantoEspera(r)).toBe('resultado')
  })

  it('clube sem jogo na rodada ve so os dos amigos', () => {
    const r = rodadaDosTecnicos(jogos.filter((p) => p.id !== 'a'), 4, humanos, 'EU')
    expect(r.jogos.some((j) => j.meu)).toBe(false)
    expect(etapaEnquantoEspera(r)).toBe('amigos')
  })

  it('texto do que falta', () => {
    expect(textoDosQueFaltam(1)).toBe('falta 1 jogo de técnico')
    expect(textoDosQueFaltam(3)).toBe('faltam 3 jogos de técnico')
  })
})
