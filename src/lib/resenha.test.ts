import { describe, expect, it } from 'vitest'
import { criarLimite, FRASES, golNovo, jogosQueTerminaram, lerMensagemDaMesa, listaDeNomes, REACOES, textoDaFrase } from './resenha'
import { SPRITES_RESENHA, PALETA_RESENHA } from './spritesResenha'

describe('resenha ao vivo', () => {
  it('so passa o que esta nas listas (nenhum texto livre chega na tela do amigo)', () => {
    const base = { v: 1, clubeId: 'c1', perfilId: 'p1' }
    expect(lerMensagemDaMesa({ ...base, tipo: 'reacao', id: 'risada' })).toEqual({ ...base, tipo: 'reacao', id: 'risada' })
    expect(lerMensagemDaMesa({ ...base, tipo: 'frase', id: 'fregues' })).toEqual({ ...base, tipo: 'frase', id: 'fregues' })
    expect(textoDaFrase('fregues')).toBe('Freguês!')
    // Cutucar o sininho (troca): so o clube e quem mandou, nada de texto
    expect(lerMensagemDaMesa({ ...base, tipo: 'cutucar', texto: 'oi' })).toEqual({ ...base, tipo: 'cutucar' })
    expect(lerMensagemDaMesa({ v: 1, perfilId: 'p1', tipo: 'cutucar' })).toBeNull()
    // Frase ou reacao fora da lista, texto livre, versao errada, lixo
    expect(lerMensagemDaMesa({ ...base, tipo: 'frase', id: 'xingamento' })).toBeNull()
    expect(lerMensagemDaMesa({ ...base, tipo: 'frase', id: 'fregues', texto: 'qualquer coisa' })).toEqual({ ...base, tipo: 'frase', id: 'fregues' })
    expect(lerMensagemDaMesa({ ...base, v: 2, tipo: 'reacao', id: 'risada' })).toBeNull()
    expect(lerMensagemDaMesa({ ...base, tipo: 'reacao', id: 'risada', perfilId: '' })).toBeNull()
    expect(lerMensagemDaMesa('oi')).toBeNull()
    expect(lerMensagemDaMesa(null)).toBeNull()
  })

  it('gol do Plantao: placar, lado e minuto conferidos', () => {
    const gol = { v: 1, tipo: 'gol', partidaId: 'j1', placar: [1, 0], lado: 0, minuto: 23, jogadorId: 'a', perfilId: 'p1' }
    expect(lerMensagemDaMesa(gol)).toEqual(gol)
    expect(lerMensagemDaMesa({ ...gol, placar: [1] })).toBeNull()
    expect(lerMensagemDaMesa({ ...gol, placar: [-1, 0] })).toBeNull()
    expect(lerMensagemDaMesa({ ...gol, lado: 2 })).toBeNull()
    expect(lerMensagemDaMesa({ ...gol, minuto: 500 })).toBeNull()
    expect(lerMensagemDaMesa({ ...gol, jogadorId: null })).toEqual({ ...gol, jogadorId: null })
    // So o placar que cresceu vira noticia (os dois tecnicos do jogo mandam o mesmo gol)
    expect(golNovo(undefined, [1, 0])).toBe(true)
    expect(golNovo(1, [1, 0])).toBe(false)
    expect(golNovo(1, [1, 1])).toBe(true)
  })

  it('limite de quem recebe: 5 por tecnico a cada 10 s', () => {
    const cabe = criarLimite(5, 10_000)
    for (let i = 0; i < 5; i++) expect(cabe('p1', 1000 + i)).toBe(true)
    expect(cabe('p1', 2000)).toBe(false)
    expect(cabe('p2', 2000)).toBe(true)
    expect(cabe('p1', 11_500)).toBe(true)
  })

  it('nomes em lista e sprites 12x12 com as cores da paleta', () => {
    expect(listaDeNomes([])).toBe('')
    expect(listaDeNomes(['Zé'])).toBe('Zé')
    expect(listaDeNomes(['Zé', 'Bia'])).toBe('Zé e Bia')
    expect(listaDeNomes(['Zé', 'Bia', 'Tião'])).toBe('Zé, Bia e Tião')
    expect(new Set(FRASES.map((f) => f.id)).size).toBe(FRASES.length)
    for (const r of REACOES) {
      const linhas = SPRITES_RESENHA[r.id]
      expect(linhas, r.id).toHaveLength(12)
      for (const l of linhas) {
        expect(l, r.id).toHaveLength(12)
        for (const c of l) expect(c === '.' || c in PALETA_RESENHA, `${r.id}: ${c}`).toBe(true)
      }
    }
  })

  it('Fim de jogo: so o que terminou com a tela aberta (sem enxurrada ao abrir a Sede nem ao virar a rodada)', () => {
    const j = (id: string, status: string) => ({ id, status })
    // Carregando (lista vazia) ou fora da temporada: nada muda
    expect(jogosQueTerminaram(null, 3, [])).toEqual({ marca: null, terminaram: [] })
    expect(jogosQueTerminaram(null, null, [j('a', 'encerrada')])).toEqual({ marca: null, terminaram: [] })
    // Primeira olhada: os amigos ja tinham jogado; so marca o ponto de partida
    const r1 = jogosQueTerminaram(null, 3, [j('a', 'encerrada'), j('b', 'agendada'), j('c', 'agendada')])
    expect(r1.terminaram).toEqual([])
    // O jogo b terminou com a tela aberta
    const r2 = jogosQueTerminaram(r1.marca, 3, [j('a', 'encerrada'), j('b', 'encerrada'), j('c', 'agendada')])
    expect(r2.terminaram).toEqual(['b'])
    // A mesma lista de novo nao repete
    expect(jogosQueTerminaram(r2.marca, 3, [j('a', 'encerrada'), j('b', 'encerrada'), j('c', 'agendada')]).terminaram).toEqual([])
    // Rodada nova: recomeca a conta (um jogo ja encerrado dela nao vira noticia)
    const r3 = jogosQueTerminaram(r2.marca, 4, [j('d', 'encerrada'), j('e', 'agendada')])
    expect(r3.terminaram).toEqual([])
    expect(jogosQueTerminaram(r3.marca, 4, [j('d', 'encerrada'), j('e', 'encerrada')]).terminaram).toEqual(['e'])
  })
})
