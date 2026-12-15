import { describe, expect, it } from 'vitest'
import { PALETA_RETRO } from './paleta'
import {
  LISTA_MOLDURAS,
  LISTA_PADROES_ESCUDO,
  LISTA_SIMBOLOS,
  SIMBOLOS,
  TAMANHO_ESCUDO,
  TAMANHO_SIMBOLO,
  codificarEscudo,
  decodificarEscudo,
  escudoParaRgba,
  gerarEscudo,
  sortearEscudo,
} from './escudo'
import { criarRng, hashSeed } from './prng'

const N = TAMANHO_ESCUDO

describe('Formato JSON do escudo (Regra R1.7)', () => {
  it('codificar e decodificar sao inversos', () => {
    const grade = Array.from({ length: N * N }, (_, i) => (i % 7 === 0 ? -1 : i % 24))
    const escudo = codificarEscudo(grade)
    expect(escudo.versao).toBe(2)
    expect(escudo.pixels).toHaveLength(N * N)
    expect(decodificarEscudo(escudo)).toEqual(grade)
  })

  it('usa so caracteres validos', () => {
    const escudo = codificarEscudo(new Array(N * N).fill(3))
    expect(escudo.pixels).toMatch(/^[.a-x]+$/)
  })

  it('versao 1 (24x24) continua sendo lida e e ampliada para 32x32', () => {
    const legado = { versao: 1 as const, pixels: 'b'.repeat(24 * 24) }
    const grade = decodificarEscudo(legado)
    expect(grade).toHaveLength(N * N)
    expect(grade.every((v) => v === 1)).toBe(true)
  })

  it('escudo vazio ou nulo vira tudo transparente, sem quebrar', () => {
    expect(decodificarEscudo(null).every((v) => v === -1)).toBe(true)
    expect(decodificarEscudo({ versao: 2, pixels: '' }).every((v) => v === -1)).toBe(true)
  })

  it('RGBA tem o tamanho certo e respeita a transparencia', () => {
    const grade = new Array(N * N).fill(-1)
    grade[0] = 4
    const rgba = escudoParaRgba(codificarEscudo(grade))
    expect(rgba).toHaveLength(N * N * 4)
    expect(Array.from(rgba.slice(0, 4))).toEqual([0xb0, 0x18, 0x18, 255])
    expect(rgba[7]).toBe(0)
  })
})

describe('Gerador de escudos', () => {
  it('simbolos tem exatamente 15x15', () => {
    for (const id of LISTA_SIMBOLOS) {
      expect(SIMBOLOS[id].linhas).toHaveLength(TAMANHO_SIMBOLO)
      for (const linha of SIMBOLOS[id].linhas) expect(linha).toHaveLength(TAMANHO_SIMBOLO)
    }
  })

  it('todas as combinacoes de moldura, padrao e simbolo geram escudos validos', () => {
    for (const moldura of LISTA_MOLDURAS) {
      for (const padrao of LISTA_PADROES_ESCUDO) {
        for (const simbolo of LISTA_SIMBOLOS) {
          const e = gerarEscudo({ moldura, padrao, primaria: 4, secundaria: 1, detalhe: 8, anel: 9, simbolo, sigla: 'ABC' })
          const grade = decodificarEscudo(e)
          const usados = grade.filter((v) => v >= 0)
          expect(usados.length).toBeGreaterThan(N * N * 0.4)
          expect(usados.every((v) => v < PALETA_RETRO.length)).toBe(true)
        }
      }
    }
  })

  it('mesmas opcoes = mesmo escudo', () => {
    const op = { moldura: 'classico', padrao: 'listras', primaria: 4, secundaria: 1, detalhe: 8, anel: 9, simbolo: 'lobo', sigla: 'ZEC' } as const
    expect(gerarEscudo(op)).toEqual(gerarEscudo(op))
  })
})

describe('Escudos sorteados estaveis (Regra R2)', () => {
  it('a biblioteca nova de molduras e simbolos nao muda os escudos ja sorteados', () => {
    // Resumo dos 300 primeiros escudos sorteados antes do Marco 2 (molduras e simbolos originais)
    const pixels: string[] = []
    for (let i = 0; i < 300; i++) {
      pixels.push(sortearEscudo(criarRng(hashSeed('escudo', i)), i % 24, (i * 7) % 24, 1, 'ABC').pixels)
    }
    expect(hashSeed(...pixels)).toBe(347025468)
  })

  it('a biblioteca tem cerca de 16 molduras e 30 simbolos', () => {
    expect(LISTA_MOLDURAS.length).toBe(16)
    expect(LISTA_SIMBOLOS.length).toBe(30)
  })
})
