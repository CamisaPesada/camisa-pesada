import { describe, expect, it } from 'vitest'
import { chavePulsos, lerPulsosUsados, marcarPulsoUsado } from './pulso'

describe('botoes que pulsam so na primeira vez', () => {
  it('cada liga tem a sua lista', () => {
    expect(chavePulsos('L1')).not.toBe(chavePulsos('L2'))
  })

  it('pulsa ate ser usado; depois para (pode e nao pode)', () => {
    expect(lerPulsosUsados(null).has('ir_sede')).toBe(false)
    const salvo = marcarPulsoUsado(null, 'ir_sede')
    expect(lerPulsosUsados(salvo).has('ir_sede')).toBe(true)
    expect(lerPulsosUsados(salvo).has('ir_mercado')).toBe(false)
    expect(lerPulsosUsados(marcarPulsoUsado(salvo, 'ir_sede'))).toEqual(new Set(['ir_sede']))
  })

  it('lista estragada no navegador nao quebra a tela', () => {
    expect(lerPulsosUsados('{oops')).toEqual(new Set())
    expect(lerPulsosUsados('{"a":1}')).toEqual(new Set())
    expect(lerPulsosUsados('["a", 3]')).toEqual(new Set(['a']))
  })
})
