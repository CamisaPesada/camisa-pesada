import { describe, expect, it } from 'vitest'
import { MSG_AMIGOS_JOGANDO, MSG_JA_COMECOU, codigoConfere, saidaDaLiga } from './saidaLiga'

const liga = (status: 'lobby' | 'mercado' | 'temporada') => ({ criadorId: 'criador', status, codigo: 'ABC234' })
const clubes = [{ donoId: 'criador' }, { donoId: 'amigo' }, { donoId: null }]

describe('saidaDaLiga', () => {
  it('o criador apaga a liga no lobby, mesmo com amigos dentro', () => {
    expect(saidaDaLiga(liga('lobby'), clubes, 'criador')).toEqual({ acao: 'apagar', bloqueio: null })
  })

  it('com a liga rolando, o criador so apaga se estiver sozinho', () => {
    expect(saidaDaLiga(liga('temporada'), clubes, 'criador')).toEqual({ acao: 'apagar', bloqueio: MSG_AMIGOS_JOGANDO })
    expect(saidaDaLiga(liga('temporada'), [{ donoId: 'criador' }, { donoId: null }], 'criador')).toEqual({ acao: 'apagar', bloqueio: null })
    // criador sem clube e sem amigos (liga de teste abandonada)
    expect(saidaDaLiga(liga('mercado'), [{ donoId: null }], 'criador')).toEqual({ acao: 'apagar', bloqueio: null })
  })

  it('o amigo sai so enquanto a liga esta no lobby', () => {
    expect(saidaDaLiga(liga('lobby'), clubes, 'amigo')).toEqual({ acao: 'sair', bloqueio: null })
    expect(saidaDaLiga(liga('mercado'), clubes, 'amigo')).toEqual({ acao: 'sair', bloqueio: MSG_JA_COMECOU })
  })

  it('quem nao participa nao ve botao', () => {
    expect(saidaDaLiga(liga('lobby'), clubes, 'visitante')).toBeNull()
  })

  it('codigo confere sem diferenca de maiusculas e espacos', () => {
    expect(codigoConfere({ codigo: 'ABC234' }, ' abc234 ')).toBe(true)
    expect(codigoConfere({ codigo: 'ABC234' }, 'ABC23')).toBe(false)
  })
})
