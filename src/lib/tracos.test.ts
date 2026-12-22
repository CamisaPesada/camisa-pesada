import { describe, expect, it } from 'vitest'
import { aplicarCondicaoDaRodada } from './temporada/condicao'
import { JOGOS_PARA_REVELAR_TRACOS, jogosNoClubeAtual, tracosReveladosNoJogo, visaoDosTracos } from './tracos'
import type { Clube, Jogador } from '../tipos/dominio'

const clube = (id: string, arquetipo: Clube['arquetipo'] = null) => ({ id, estadio: { arquibancada: 1, gramado: 1, ct: 1, iluminacao: 1 }, arquetipo }) as Pick<Clube, 'id' | 'estadio' | 'arquetipo'>
const jogador = (id: string, clubeId: string, extra: Partial<Jogador> = {}) => ({ id, clubeId, ligaId: 'l', nome: id, posicao: 'MEI', tracos: ['copero'], ...extra }) as Jogador
const entrou = (id: string) => ({ id, energia: 70, amarelos: 0, vermelho: false, lesao: 0 })

describe('tracos revelados em 3 jogos pelo clube', () => {
  it('o Olheiro ve tudo; os outros so o proprio elenco depois de 3 jogos; rivais e mercado escondidos', () => {
    expect(visaoDosTracos(true, false, 0)).toEqual({ revelado: true })
    expect(visaoDosTracos(false, false, 9)).toEqual({ revelado: false, faltam: null })
    expect(visaoDosTracos(false, true, 0)).toEqual({ revelado: false, faltam: 3 })
    expect(visaoDosTracos(false, true, 2)).toEqual({ revelado: false, faltam: 1 })
    expect(visaoDosTracos(false, true, JOGOS_PARA_REVELAR_TRACOS)).toEqual({ revelado: true })
  })

  it('so quem entrou em campo soma o jogo; trocar de clube zera a contagem', () => {
    const a = jogador('a', 'c1')
    const banco = jogador('b', 'c1')
    const lista = [a, banco]
    for (let r = 0; r < 3; r++) aplicarCondicaoDaRodada(lista, [clube('c1'), clube('c2')], [{ mandanteId: 'c1', visitanteId: 'c2', condicao: [entrou('a')] }])
    expect(jogosNoClubeAtual(a)).toBe(3)
    expect(jogosNoClubeAtual(banco)).toBe(0)
    a.clubeId = 'c2'
    expect(jogosNoClubeAtual(a)).toBe(0)
    aplicarCondicaoDaRodada(lista, [clube('c1'), clube('c2')], [{ mandanteId: 'c1', visitanteId: 'c2', condicao: [entrou('a')] }])
    expect(jogosNoClubeAtual(a)).toBe(1)
  })

  it('o pos-jogo anuncia quem completou agora o 3o jogo e tem traco (nada para o Olheiro)', () => {
    const desempenhos = [
      { id: 'x', time: 0, minutos: 90 },
      { id: 'y', time: 0, minutos: 0 },
      { id: 'z', time: 0, minutos: 12 },
      { id: 'w', time: 0, minutos: 90 },
    ]
    const meus = [
      { id: 'x', nome: 'X', tracos: ['lider'] as const, jogosNoClube: 2 },
      { id: 'y', nome: 'Y', tracos: ['copero'] as const, jogosNoClube: 2 },
      { id: 'z', nome: 'Z', tracos: [] as const, jogosNoClube: 2 },
      { id: 'w', nome: 'W', tracos: ['irregular'] as const, jogosNoClube: 5 },
    ]
    expect(tracosReveladosNoJogo(desempenhos, 0, meus, false).map((r) => r.id)).toEqual(['x'])
    expect(tracosReveladosNoJogo(desempenhos, 0, meus, true)).toEqual([])
  })
})
