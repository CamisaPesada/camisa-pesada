import { describe, expect, it } from 'vitest'
import { PRANCHETA_PADRAO } from './amistoso'
import { forcaDaMinhaPrancheta, forcaDoTitular, forcaEstimadaDoRival } from './forcaDoTime'
import { timeDeTeste } from './paraTestes'

describe('Forca do time titular (teste dos amigos em 2026-12-29)', () => {
  const elencoDe = (sigla: string, ovr: number) => {
    const t = timeDeTeste(sigla, ovr)
    return { t, elenco: [...t.titulares, ...t.reservas] }
  }

  it('fica perto do OVR de quem joga na posicao e e igual toda vez', () => {
    const { t } = elencoDe('AAA', 70)
    const f = forcaDoTitular(t.titulares, t.planos[0].formacao)
    expect(f).toBeGreaterThan(55)
    expect(f).toBeLessThan(85)
    expect(forcaDoTitular(t.titulares, t.planos[0].formacao)).toBe(f)
  })

  it('elenco mais forte tem titular mais forte, na minha Prancheta e na estimativa do rival', () => {
    const fraco = elencoDe('FRA', 58)
    const forte = elencoDe('FOR', 76)
    expect(forcaDaMinhaPrancheta('c1', forte.elenco, PRANCHETA_PADRAO)).toBeGreaterThan(forcaDaMinhaPrancheta('c2', fraco.elenco, PRANCHETA_PADRAO))
    expect(forcaEstimadaDoRival('c3', forte.elenco)).toBeGreaterThan(forcaEstimadaDoRival('c4', fraco.elenco))
  })

  it('vaga vazia pesa (time incompleto e mais fraco)', () => {
    const { t } = elencoDe('VAZ', 70)
    expect(forcaDoTitular(t.titulares.slice(0, 9), t.planos[0].formacao)).toBeLessThan(forcaDoTitular(t.titulares, t.planos[0].formacao))
  })
})
