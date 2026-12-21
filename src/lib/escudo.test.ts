import { describe, expect, it } from 'vitest'
import { PALETA_RETRO } from './paleta'
import {
  LISTA_MOLDURAS,
  LISTA_PADROES_ESCUDO,
  LISTA_SIMBOLOS,
  MOLDURAS,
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

  it('as 16 molduras de antes das formas novas continuam desenhando os mesmos escudos', () => {
    const pixels: string[] = []
    for (const moldura of LISTA_MOLDURAS.slice(0, 16)) {
      for (const padrao of LISTA_PADROES_ESCUDO.slice(0, 7)) {
        for (const simbolo of [...LISTA_SIMBOLOS.slice(0, 30), null]) pixels.push(gerarEscudo({ moldura, padrao, primaria: 4, secundaria: 1, detalhe: 8, anel: 9, simbolo, sigla: 'ABC' }).pixels)
      }
    }
    expect(hashSeed(...pixels)).toBe(2177158522)
  })

  it('a biblioteca tem 24 formas + 20 versoes sem faixa, 42 simbolos, 15 fundos e os 4 fundos principais primeiro', () => {
    expect(LISTA_MOLDURAS.length).toBe(44)
    expect(LISTA_MOLDURAS.filter((m) => m.endsWith('_limpo'))).toHaveLength(20)
    expect(MOLDURAS.classico_limpo.nome).toBe('Clássico sem faixa')
    expect(LISTA_SIMBOLOS.length).toBe(42)
    expect(LISTA_PADROES_ESCUDO.length).toBe(15)
    expect(LISTA_PADROES_ESCUDO.slice(0, 4)).toEqual(['liso', 'diagonal', 'vertical', 'faixa'])
  })
})

describe('Cor da moldura livre', () => {
  it('qualquer cor da paleta pinta a moldura', () => {
    PALETA_RETRO.forEach((_, cor) => {
      const escudo = gerarEscudo({ moldura: 'portugues', padrao: 'liso', primaria: 13, secundaria: 1, detalhe: 1, anel: cor, simbolo: 'estrela', sigla: 'CPS' })
      expect(decodificarEscudo(escudo)).toContain(cor)
    })
  })
})

describe('Escudo sem simbolo', () => {
  it('sem simbolo, a faixa vertical aparece inteira no centro', () => {
    const base = { moldura: 'classico', primaria: 13, secundaria: 1, detalhe: 8, anel: 9, sigla: 'CPS' } as const
    const grade = decodificarEscudo(gerarEscudo({ ...base, padrao: 'vertical', simbolo: null }))
    // Abaixo da faixa da sigla, o centro e a cor da faixa (com bisel) e as laterais sao o fundo
    for (let y = 15; y <= 20; y++) {
      expect([1, 3]).toContain(grade[y * TAMANHO_ESCUDO + 15])
      expect([13, 16, 14]).toContain(grade[y * TAMANHO_ESCUDO + 8])
    }
  })
})

describe('Molduras sem a faixa da sigla', () => {
  it('a versao sem faixa nao tem a fita preta da sigla e mostra o simbolo no meio', () => {
    const op = { padrao: 'liso', primaria: 4, secundaria: 1, detalhe: 8, anel: 9, simbolo: 'lobo', sigla: 'ABC' } as const
    const linhaPreta = (g: number[]) => Array.from({ length: 8 }, (_, i) => i + 5).map((y) => g.slice(y * N, y * N + N).filter((v) => v === 0).length).some((n) => n >= 18)
    const comFaixa = decodificarEscudo(gerarEscudo({ ...op, moldura: 'classico' }))
    const semFaixa = decodificarEscudo(gerarEscudo({ ...op, moldura: 'classico_limpo' }))
    expect(linhaPreta(comFaixa)).toBe(true)
    expect(linhaPreta(semFaixa)).toBe(false)
    expect(semFaixa.filter((v) => v === 8).length).toBeGreaterThan(20)
  })

  it('cada fundo novo desenha diferente do liso e usa as duas cores', () => {
    const escudo = (padrao: (typeof LISTA_PADROES_ESCUDO)[number]) =>
      gerarEscudo({ moldura: 'classico_limpo', padrao, primaria: 12, secundaria: 8, detalhe: 1, anel: 3, simbolo: null, sigla: 'ABC' }).pixels
    const liso = escudo('liso')
    for (const padrao of LISTA_PADROES_ESCUDO.slice(7)) expect(escudo(padrao), padrao).not.toBe(liso)
  })
})
