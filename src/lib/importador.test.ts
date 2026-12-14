import { describe, expect, it } from 'vitest'
import { EXEMPLO_CSV, lerCsv, lerJson, lerTextoJogadores, normalizarPosicao } from './importador'

describe('normalizarPosicao', () => {
  it('aceita siglas, nomes por extenso, acentos e ingles', () => {
    expect(normalizarPosicao('GOL')).toBe('GOL')
    expect(normalizarPosicao('goleiro')).toBe('GOL')
    expect(normalizarPosicao('GK')).toBe('GOL')
    expect(normalizarPosicao('Zagueiro')).toBe('ZAG')
    expect(normalizarPosicao('lateral')).toBe('LAT')
    expect(normalizarPosicao('Volante')).toBe('VOL')
    expect(normalizarPosicao('meia')).toBe('MEI')
    expect(normalizarPosicao('atacante')).toBe('ATA')
    expect(normalizarPosicao('XYZ')).toBeNull()
  })
})

describe('lerCsv', () => {
  it('le o exemplo oficial sem erros', () => {
    const r = lerCsv(EXEMPLO_CSV)
    expect(r.erros).toEqual([])
    expect(r.validos.length).toBeGreaterThan(0)
  })

  it('aceita ; , TAB e | como separador', () => {
    for (const sep of [';', ',', '\t', '|']) {
      const r = lerCsv(`nome${sep}posicao${sep}overall\nZé Tanque${sep}ZAG${sep}78`)
      expect(r.validos).toEqual([{ nome: 'Zé Tanque', posicao: 'ZAG', overall: 78 }])
    }
  })

  it('funciona sem cabecalho e com colunas em outra ordem', () => {
    expect(lerCsv('Muralha;GOL;81').validos).toEqual([{ nome: 'Muralha', posicao: 'GOL', overall: 81 }])
    const r = lerCsv('overall;nome;posicao\n84;Pedrinho Raio;ATA')
    expect(r.validos).toEqual([{ nome: 'Pedrinho Raio', posicao: 'ATA', overall: 84 }])
  })

  it('respeita aspas com virgula dentro do nome', () => {
    const r = lerCsv('nome,posicao,overall\n"Silva, Jr.",MEI,70')
    expect(r.validos[0].nome).toBe('Silva, Jr.')
  })

  it('aceita overall com virgula decimal e arredonda', () => {
    expect(lerCsv('Fulano;MEI;72,6').validos[0].overall).toBe(73)
  })

  it('aponta a linha exata de cada erro', () => {
    const r = lerCsv('nome;posicao;overall\nOk;ZAG;70\nRuim;XYZ;70\nFraco;MEI;30\nX;MEI;70\nSemNumero;ATA;abc')
    expect(r.validos).toHaveLength(1)
    expect(r.erros.map((e) => e.linha)).toEqual([3, 4, 5, 6])
    expect(r.erros[0].motivo).toMatch(/Posição/)
    expect(r.erros[1].motivo).toMatch(/fora da escala/)
  })

  it('recusa jogador repetido (mesmo nome e posicao, ignorando acentos)', () => {
    const r = lerCsv('Zé;ZAG;70\nZe;ZAG;75\nZé;ATA;80')
    expect(r.validos).toHaveLength(2)
    expect(r.erros[0].motivo).toMatch(/repetido/)
  })

  it('ignora BOM do Excel e linhas em branco', () => {
    const r = lerCsv('﻿nome;posicao;overall\r\n\r\nAna;LAT;66\r\n')
    expect(r.validos).toEqual([{ nome: 'Ana', posicao: 'LAT', overall: 66 }])
    expect(r.erros).toEqual([])
  })
})

describe('lerJson', () => {
  it('le lista simples e objeto { jogadores: [...] }', () => {
    expect(lerJson('[{"nome":"Ana","posicao":"LAT","overall":66}]').validos).toHaveLength(1)
    expect(lerJson('{"jogadores":[{"name":"Bob","position":"ST","ovr":80}]}').validos).toEqual([
      { nome: 'Bob', posicao: 'ATA', overall: 80 },
    ])
  })

  it('JSON quebrado vira erro amigavel, sem travar', () => {
    const r = lerJson('[{"nome": }')
    expect(r.validos).toEqual([])
    expect(r.erros[0].motivo).toMatch(/JSON inválido/)
  })
})

describe('lerTextoJogadores', () => {
  it('detecta JSON ou CSV sozinho', () => {
    expect(lerTextoJogadores('  [{"nome":"Ana","posicao":"LAT","overall":66}]').validos).toHaveLength(1)
    expect(lerTextoJogadores('Ana;LAT;66').validos).toHaveLength(1)
  })
})
