import { describe, expect, it } from 'vitest'
import type { Posicao } from '../../tipos/dominio'
import { FORMACOES, LISTA_FORMACOES } from '../prancheta'
import { RESERVAS_NO_BANCO, escalarNaFormacao, rendimento, forcaDoTime, melhorFormacao, type JogadorDisponivel } from './escalacao'
import { jogadorDeTeste } from './paraTestes'

const elenco = (nivelado = false): JogadorDisponivel[] => {
  const posicoes: Posicao[] = ['GOL', 'GOL', 'ZAG', 'ZAG', 'ZAG', 'ZAG', 'LAT', 'LAT', 'LAT', 'VOL', 'VOL', 'VOL', 'MEI', 'MEI', 'MEI', 'MEI', 'ATA', 'ATA', 'ATA', 'ATA', 'ATA']
  return posicoes.map((p, i) => jogadorDeTeste(`E${i}`, p, nivelado ? 65 : 60 + (i % 7)))
}

describe('escalacao automatica', () => {
  it('elenco parelho: 11 titulares cada um na sua posicao natural', () => {
    for (const f of LISTA_FORMACOES) {
      const { titulares, reservas } = escalarNaFormacao(elenco(true), f)
      expect(titulares).toHaveLength(11)
      FORMACOES[f].forEach((v, i) => expect(titulares[i].posicao).toBe(v.posicao))
      expect(reservas.length).toBeLessThanOrEqual(RESERVAS_NO_BANCO)
      expect(reservas[0].posicao).toBe('GOL')
      expect(new Set([...titulares, ...reservas].map((j) => j.id)).size).toBe(titulares.length + reservas.length)
    }
  })

  it('lesionado ou suspenso fica fora', () => {
    const e = elenco()
    const craque = { ...e[16], ficha: { ...e[16].ficha, finalizacao: 99 }, indisponivel: true }
    e[16] = craque
    const { titulares, reservas } = escalarNaFormacao(e, '4-3-3')
    expect([...titulares, ...reservas].some((j) => j.id === craque.id)).toBe(false)
  })

  it('um improvisado so joga se render mais que o natural da posicao', () => {
    const e = elenco()
    for (const f of LISTA_FORMACOES) {
      const { titulares, reservas } = escalarNaFormacao(e, f)
      FORMACOES[f].forEach((v, i) => {
        if (titulares[i].posicao === v.posicao) return
        for (const r of reservas.filter((j) => j.posicao === v.posicao)) expect(rendimento(titulares[i], v.posicao)).toBeGreaterThanOrEqual(rendimento(r, v.posicao))
      })
    }
  })

  it('o mais forte joga (entre dois da mesma posicao)', () => {
    const e = elenco()
    e.push(jogadorDeTeste('CRAQUE', 'ATA', 85))
    expect(escalarNaFormacao(e, '4-4-2').titulares.some((j) => j.id === 'CRAQUE')).toBe(true)
  })

  it('sem laterais, a IA prefere esquemas com 3 zagueiros', () => {
    const e = elenco().filter((j) => j.posicao !== 'LAT')
    const f = melhorFormacao(e)
    expect(FORMACOES[f].filter((v) => v.posicao === 'LAT').length).toBeLessThanOrEqual(2)
    expect(forcaDoTime(escalarNaFormacao(e, f).titulares, f)).toBeGreaterThan(forcaDoTime(escalarNaFormacao(e, '4-4-2').titulares, '4-4-2') - 0.01)
  })

  it('forca do time cai com jogador cansado ou faltando', () => {
    const { titulares } = escalarNaFormacao(elenco(), '4-4-2')
    const cheio = forcaDoTime(titulares, '4-4-2')
    expect(forcaDoTime(titulares.map((j) => ({ ...j, energia: 50 })), '4-4-2')).toBeLessThan(cheio)
    expect(forcaDoTime(titulares.slice(0, 10), '4-4-2')).toBeLessThan(cheio)
  })
})
