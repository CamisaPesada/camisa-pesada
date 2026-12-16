import { describe, expect, it } from 'vitest'
import type { DadosIdentidade } from '../tipos/dominio'
import { gerarEscudo } from './escudo'
import { edicaoLivre, escudoValido, mudouDeCidade, normalizarIdentidade, problemaNaIdentidade, situacaoEdicao } from './identidadeClube'

const escudo = gerarEscudo({ moldura: 'classico', padrao: 'liso', primaria: 13, secundaria: 1, detalhe: 8, anel: 9, simbolo: 'galo', sigla: 'CPS' })
const certo: DadosIdentidade = {
  nome: 'Clube Pesado F.C.',
  sigla: 'cps',
  estado: 'sp',
  cidade: 'Campinas',
  lat: -22.91,
  lng: -47.06,
  fundacao: 1923,
  lema: 'Raça, suor e barro',
  nomeEstadio: 'Alçapão do Barro',
  escudo,
  receitaEscudo: { moldura: 'classico', padrao: 'liso', primaria: 13, secundaria: 1, detalhe: 8, anel: 9, simbolo: 'galo', retoques: '-'.repeat(1024) },
  uniformeTitular: { padrao: 'listras_verticais', cores: ['#1838a8', '#f4f4f4', '#f8d030'], gola: 'polo', manga: 'curta', patrocinio: ' Padaria ', calcao: 1, meiao: 0 },
  uniformeReserva: { padrao: 'liso', cores: ['#f4f4f4', '#1838a8', '#f8d030'], gola: 'v', manga: 'longa', patrocinio: '' },
}
const nenhuma = new Set<string>()
const problema = (mudanca: Partial<DadosIdentidade>, siglas = nenhuma) => problemaNaIdentidade({ ...certo, ...mudanca }, siglas, 2026)

describe('Identidade do clube (mesmas regras do banco)', () => {
  it('identidade completa passa e e normalizada', () => {
    expect(problema({})).toBeNull()
    const n = normalizarIdentidade({ ...certo, nome: '  Clube Pesado F.C. ' })
    expect([n.nome, n.sigla, n.estado]).toEqual(['Clube Pesado F.C.', 'CPS', 'SP'])
    expect(n.uniformeTitular.patrocinio).toBe('Padaria')
  })

  it('uniformes conferidos (padrao, cores em hex, gola, manga, patrocinio, calcao e meiao)', () => {
    const t = certo.uniformeTitular
    expect(problema({ uniformeTitular: { ...t, cores: ['azul', '#f4f4f4', '#f8d030'] } })).toMatch(/Uniforme inválido/)
    expect(problema({ uniformeReserva: { ...t, patrocinio: 'x'.repeat(25) } })).toMatch(/Uniforme inválido/)
    expect(problema({ uniformeTitular: { ...t, calcao: 3 as 0 } })).toMatch(/Uniforme inválido/)
    expect(problema({ uniformeTitular: { ...t, padrao: 'xadrez' as 'liso' } })).toMatch(/Uniforme inválido/)
  })

  it('nome entre 3 e 28 caracteres', () => {
    expect(problema({ nome: 'CP' })).toMatch(/entre 3 e 28/)
    expect(problema({ nome: 'x'.repeat(29) })).toMatch(/entre 3 e 28/)
    expect(problema({ nome: 'x'.repeat(28) })).toBeNull()
  })

  it('sigla de 3 letras e unica na liga', () => {
    expect(problema({ sigla: 'C1S' })).toMatch(/3 letras/)
    expect(problema({ sigla: 'CPSS' })).toMatch(/3 letras/)
    expect(problema({}, new Set(['CPS']))).toMatch(/CPS já existe/)
  })

  it('cidade precisa vir da lista (estado e coordenadas no Brasil)', () => {
    expect(problema({ estado: 'São Paulo' })).toMatch(/cidade da lista/)
    expect(problema({ cidade: '' })).toMatch(/cidade da lista/)
    expect(problema({ lat: 48.85, lng: 2.35 })).toMatch(/cidade da lista/)
  })

  it('fundacao entre 1850 e o ano atual', () => {
    expect(problema({ fundacao: 1849 })).toMatch(/entre 1850 e 2026/)
    expect(problema({ fundacao: 2027 })).toMatch(/entre 1850 e 2026/)
    expect(problema({ fundacao: 1923.5 })).toMatch(/entre 1850/)
    expect(problema({ fundacao: 1850 })).toBeNull()
    expect(problema({ fundacao: 2026 })).toBeNull()
  })

  it('lema opcional de ate 40 caracteres e estadio de 3 a 32', () => {
    expect(problema({ lema: '' })).toBeNull()
    expect(problema({ lema: 'x'.repeat(41) })).toMatch(/no máximo 40/)
    expect(problema({ nomeEstadio: 'Al' })).toMatch(/entre 3 e 32/)
    expect(problema({ nomeEstadio: 'x'.repeat(33) })).toMatch(/entre 3 e 32/)
  })

  it('escudo so no formato leve', () => {
    expect(escudoValido(escudo)).toBe(true)
    expect(escudoValido({ versao: 1, pixels: 'a'.repeat(576) })).toBe(true)
    expect(escudoValido({ versao: 2, pixels: 'a'.repeat(1023) })).toBe(false)
    expect(escudoValido({ versao: 2, pixels: 'z'.repeat(1024) })).toBe(false)
    expect(escudoValido({ versao: 2, pixels: 'a'.repeat(1024), extra: 1 } as never)).toBe(false)
    expect(escudoValido(null)).toBe(false)
    expect(problema({ escudo: { versao: 2, pixels: '' } })).toMatch(/Escudo inválido/)
  })
})

describe('Quando pode mudar a identidade', () => {
  it('livre no lobby e no mercado inicial', () => {
    expect(edicaoLivre({ status: 'lobby', rodadaAtual: 0 })).toBe(true)
    expect(edicaoLivre({ status: 'mercado', rodadaAtual: 0 })).toBe(true)
    // pre-temporada (Mercado fechado, 1a rodada ainda nao jogada): continua livre
    expect(edicaoLivre({ status: 'temporada', rodadaAtual: 0 })).toBe(true)
    expect(edicaoLivre({ status: 'temporada', rodadaAtual: 1 })).toBe(false)
    expect(situacaoEdicao({ identidadeEditadaTemporada: 1 }, { status: 'mercado', temporadaAtual: 1, rodadaAtual: 0 })).toEqual({ pode: true, livre: true })
  })

  it('com o campeonato rolando: 1 vez por temporada', () => {
    expect(situacaoEdicao({ identidadeEditadaTemporada: null }, { status: 'temporada', temporadaAtual: 1, rodadaAtual: 1 })).toEqual({ pode: true, livre: false })
    const gasta = situacaoEdicao({ identidadeEditadaTemporada: 1 }, { status: 'mata_mata', temporadaAtual: 1, rodadaAtual: 20 })
    expect(gasta.pode).toBe(false)
    expect(situacaoEdicao({ identidadeEditadaTemporada: 1 }, { status: 'temporada', temporadaAtual: 2, rodadaAtual: 1 }).pode).toBe(true)
  })

  it('mudanca de cidade e detectada', () => {
    expect(mudouDeCidade({ estado: 'SP', cidade: 'Campinas' }, { estado: 'sp', cidade: ' Campinas ' })).toBe(false)
    expect(mudouDeCidade({ estado: 'SP', cidade: 'Campinas' }, { estado: 'SP', cidade: 'Santos' })).toBe(true)
  })
})
