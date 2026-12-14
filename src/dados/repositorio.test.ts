import { afterEach, describe, expect, it, vi } from 'vitest'
import { comDebounce, gerarCodigoLiga, gerarId } from './repositorio'

describe('Utilitarios do repositorio', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('codigo de liga: 6 caracteres sem letras ambiguas (O/0, I/1)', () => {
    for (let i = 0; i < 200; i++) expect(gerarCodigoLiga()).toMatch(/^[A-HJ-NP-Z2-9]{6}$/)
  })

  it('gerarId devolve UUID v4', () => {
    expect(gerarId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })

  it('debounce junta rajadas em uma unica chamada', () => {
    vi.useFakeTimers()
    const fn = vi.fn()
    const d = comDebounce(fn, 100)
    d.disparar()
    d.disparar()
    d.disparar()
    vi.advanceTimersByTime(99)
    expect(fn).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('cancelar impede a chamada pendente', () => {
    vi.useFakeTimers()
    const fn = vi.fn()
    const d = comDebounce(fn, 100)
    d.disparar()
    d.cancelar()
    vi.advanceTimersByTime(500)
    expect(fn).not.toHaveBeenCalled()
  })
})
