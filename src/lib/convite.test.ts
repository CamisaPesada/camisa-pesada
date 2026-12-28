import { describe, expect, it } from 'vitest'
import { linkDaSede, linkDoConvite, linkWhatsApp, textoDaConferencia, textoDeQuemFalta, textoDoConvite } from './convite'
import { lerRota } from './rota'

describe('chamar a galera', () => {
  it('o convite leva para a rota de convite com o codigo', () => {
    const link = linkDoConvite('https://camisa.app/', 'ABC123')
    expect(link).toBe('https://camisa.app/#/convite/ABC123')
    expect(lerRota(link.slice(link.indexOf('#')))).toEqual({ tela: 'convite', codigo: 'ABC123' })
    expect(lerRota('#/convite/abc123')).toEqual({ tela: 'convite', codigo: 'ABC123' })
    // Codigo estranho nao vira convite
    expect(lerRota('#/convite/<script>')).toEqual({ tela: 'entrada' })
    expect(lerRota(linkDaSede('x/', 'l1').slice(2))).toEqual({ tela: 'sede', ligaId: 'l1', aba: 'time' })
  })

  it('os recados dizem quem falta e o WhatsApp recebe o texto codificado', () => {
    expect(textoDoConvite({ nome: 'Liga do Bar', codigo: 'ABC123' }, 'L')).toContain('"Liga do Bar"')
    const recado = textoDeQuemFalta({ tipo: 'rodada', rodada: 7 }, 'Liga do Bar', ['Zé', 'Tião', 'Bia'], 'L')
    expect(recado).toBe('A rodada 7 da liga "Liga do Bar" vai começar! Só falta Zé, Tião e Bia entrar e clicar em "Estou pronto": L')
    expect(textoDeQuemFalta({ tipo: 'mercado' }, 'X', ['Zé'], 'L')).toContain('Só falta Zé entrar')
    const wa = linkWhatsApp('Bora & já?')
    expect(wa.startsWith('https://wa.me/?text=')).toBe(true)
    expect(decodeURIComponent(wa.split('text=')[1])).toBe('Bora & já?')
  })
  it('recado da rodada esperando a conferencia de outro tecnico', () => {
    expect(textoDaConferencia(7, 'Liga do Bar', ['Zé', 'Tião', 'Bia'], 'L')).toBe('A rodada 7 da liga "Liga do Bar" terminou! Só falta Zé, Tião ou Bia abrir o jogo para conferir os placares e fechar a rodada: L')
    expect(textoDaConferencia(2, 'X', [], 'L')).toContain('Só falta outro técnico abrir')
  })
})
