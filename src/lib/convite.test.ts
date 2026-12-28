import { describe, expect, it } from 'vitest'
import { linkDoConvite, linkWhatsApp, textoDoConvite } from './convite'
import { lerRota } from './rota'

describe('chamar a galera', () => {
  it('o convite leva para a rota de convite com o codigo', () => {
    const link = linkDoConvite('https://camisa.app/', 'ABC123')
    expect(link).toBe('https://camisa.app/#/convite/ABC123')
    expect(lerRota(link.slice(link.indexOf('#')))).toEqual({ tela: 'convite', codigo: 'ABC123' })
    expect(lerRota('#/convite/abc123')).toEqual({ tela: 'convite', codigo: 'ABC123' })
    // Codigo estranho nao vira convite
    expect(lerRota('#/convite/<script>')).toEqual({ tela: 'entrada' })
  })

  it('o convite cita a liga e o WhatsApp recebe o texto codificado', () => {
    expect(textoDoConvite({ nome: 'Liga do Bar', codigo: 'ABC123' }, 'L')).toContain('"Liga do Bar"')
    const wa = linkWhatsApp('Bora & já?')
    expect(wa.startsWith('https://wa.me/?text=')).toBe(true)
    expect(decodeURIComponent(wa.split('text=')[1])).toBe('Bora & já?')
  })
})
