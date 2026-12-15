import { describe, expect, it } from 'vitest'
import { ATRIBUTOS } from './atributos'
import type { BaseReal, ClubeReal, JogadorReal } from './baseReal'
import {
  buscarJogadores,
  corDaPaleta,
  escudoDoClubeReal,
  forcaDoTime,
  grupoDoClube,
  linhaDoJogador,
  montarBanco,
  ordenarElenco,
  type ArquivoAtributos,
} from './bancoDeDados'

const clube = (id: string, extra: Partial<ClubeReal> = {}): ClubeReal => ({
  id, nome: id, sigla: id.slice(0, 3).toUpperCase(), pais: 'BRA', uf: 'RJ', divisao: 'A', copas: [], fonte: '',
  cores: { primaria: '#b01818', secundaria: '#101018' }, estadio: null, nivel: 18, reputacao: 4, escudo: null,
  sede: { cidade: 'Rio de Janeiro', lat: -22.91, lng: -43.17 }, ...extra,
})
const jogador = (id: string, clubeId: string, nome: string, posicao: JogadorReal['posicao'], extra: Partial<JogadorReal> = {}): JogadorReal => ({
  id, clubeId, nome, nomeCompleto: null, posicao, posicoesSecundarias: [], nascimento: '1997-06-20', nacionalidade: 'BRA',
  pe: 'direito', alturaCm: null, numero: null, fonte: 'wikipedia-pt', artigo: null, caracteristicas: [], estrela: false,
  destaque: false, potencial: null, estimados: [], ...extra,
})
// Ficha com todos os atributos iguais: o OVR e esse valor em qualquer funcao
const ficha = (v: number) => ({ a: ATRIBUTOS.map(() => v), peRuim: 3 })

const base: BaseReal = {
  versao: 1, coletadaEm: '2026-12-15', referenciaIdade: '2027-01-01', creditos: [],
  clubes: [clube('flamengo'), clube('arg-boca', { pais: 'ARG', divisao: null, uf: null }), clube('remo', { divisao: 'B' })],
  jogadores: [
    jogador('fla-pedro', 'flamengo', 'Pedro', 'ATA', { nomeCompleto: 'Pedro Guilherme Abreu dos Santos' }),
    jogador('fla-rossi', 'flamengo', 'Rossi', 'GOL'),
    jogador('fla-arrascaeta', 'flamengo', 'De Arrascaeta', 'MEI'),
    jogador('boca-paredes', 'arg-boca', 'Leandro Paredes', 'VOL'),
    jogador('remo-pedro', 'remo', 'Pedro Rocha', 'ATA'),
  ],
}
const atributos: ArquivoAtributos = {
  versao: 1, ordem: [...ATRIBUTOS],
  jogadores: { 'fla-pedro': ficha(84), 'fla-rossi': ficha(80), 'fla-arrascaeta': ficha(90), 'boca-paredes': ficha(82), 'remo-pedro': ficha(70) },
}

describe('Banco de Dados', () => {
  it('separa os clubes em Series A, B, C e estrangeiros', () => {
    expect(grupoDoClube({ pais: 'BRA', divisao: 'C' })).toBe('C')
    expect(grupoDoClube({ pais: 'ARG', divisao: null })).toBe('estrangeiros')
    const banco = montarBanco(base, atributos)
    expect(banco.clubesDoGrupo.A.map((c) => c.id)).toEqual(['flamengo'])
    expect(banco.clubesDoGrupo.B.map((c) => c.id)).toEqual(['remo'])
    expect(banco.clubesDoGrupo.estrangeiros.map((c) => c.id)).toEqual(['arg-boca'])
  })

  it('a linha do jogador vem dos atributos: OVR, funcao, 6 principais, idade e valor', () => {
    const l = linhaDoJogador(base.jogadores[0], atributos, base.referenciaIdade)
    expect(l.ovr).toBe(84)
    expect(l.principais).toHaveLength(6)
    expect(l.principais.every((p) => p.valor === 84)).toBe(true)
    expect(l.idade).toBe(29)
    expect(l.valor).toBeGreaterThan(0)
    // os 4 ocultos ficam prontos para a Visao do Olheiro
    expect(l.ocultos.map((o) => o.atributo)).toEqual(['potencial', 'regularidade', 'jogosGrandes', 'propensaoALesao'])
    expect(() => linhaDoJogador(jogador('sem-ficha', 'flamengo', 'X', 'ATA'), atributos, base.referenciaIdade)).toThrow()
  })

  it('forca do time e a media dos 11 melhores', () => {
    expect(forcaDoTime([{ ovr: 90 }, { ovr: 80 }])).toBe(85)
    expect(forcaDoTime([])).toBe(0)
    expect(forcaDoTime(Array.from({ length: 15 }, (_, i) => ({ ovr: i < 11 ? 80 : 40 })))).toBe(80)
  })

  it('ordena o elenco por OVR ou por posicao', () => {
    const banco = montarBanco(base, atributos)
    expect(ordenarElenco(banco.elenco('flamengo'), 'ovr').map((l) => l.jogador.nome)).toEqual(['De Arrascaeta', 'Pedro', 'Rossi'])
    expect(ordenarElenco(banco.elenco('flamengo'), 'posicao').map((l) => l.jogador.posicao)).toEqual(['GOL', 'MEI', 'ATA'])
  })

  it('busca por apelido, nome completo e clube, sem acento, com todas as palavras', () => {
    const banco = montarBanco(base, atributos)
    const nome = (id: string) => banco.clube(id)?.nome ?? ''
    expect(buscarJogadores('pedro', banco.linhas, nome).map((l) => l.jogador.id)).toEqual(['fla-pedro', 'remo-pedro'])
    expect(buscarJogadores('PEDRO remo', banco.linhas, nome).map((l) => l.jogador.id)).toEqual(['remo-pedro'])
    expect(buscarJogadores('guilherme abreu', banco.linhas, nome).map((l) => l.jogador.id)).toEqual(['fla-pedro'])
    expect(buscarJogadores('p', banco.linhas, nome)).toEqual([])
  })

  it('escudo: usa o real quando existe; sem ele, gera um generico fixo com as cores do clube', () => {
    const real = { versao: 2 as const, pixels: '.'.repeat(1024) }
    expect(escudoDoClubeReal(clube('x', { escudo: real }))).toBe(real)
    const a = escudoDoClubeReal(clube('flamengo'))
    expect(a).toEqual(escudoDoClubeReal(clube('flamengo')))
    expect(a.pixels).toHaveLength(1024)
    expect(corDaPaleta('#b01818')).toBe(4)
  })
})
