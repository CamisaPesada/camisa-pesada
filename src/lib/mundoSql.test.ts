import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import base from '../dados/baseReal.json'
import atributos from '../dados/atributosReais.json'
import mundoBase from '../dados/mundoReal.json'
import mundoAtributos from '../dados/mundoAtributos.json'
import { montarBanco, type ArquivoAtributos } from './bancoDeDados'
import type { BaseReal } from './baseReal'
import { PAISES_AFRICA_MUNDIAL, PAISES_ASIA_MUNDIAL, PAISES_CONMEBOL, PAISES_EUROPA_MUNDIAL } from './competicoes'
import { montarMundo } from './mundo'
import { sqlDoMundo, vagasIniciais } from './mundoSql'

const ARQUIVO = 'supabase_mundo.sql'
const real = montarBanco(base as unknown as BaseReal, atributos as unknown as ArquivoAtributos)
const mundo = montarBanco(mundoBase as unknown as BaseReal, mundoAtributos as unknown as ArquivoAtributos)
const { clubes, jogadores } = montarMundo([real, mundo])
const vagas = vagasIniciais(
  real.base.clubes.filter((c) => c.pais === 'BRA'),
  clubes,
)

describe('Tabela mundial', () => {
  it('todo clube tem elenco para jogar, sede, estadio e escudo; ids e ordens sao unicos', () => {
    expect(new Set(clubes.map((c) => c.realId)).size).toBe(clubes.length)
    expect(new Set(clubes.map((c) => c.ordem)).size).toBe(clubes.length)
    for (const c of clubes) {
      expect(c.cidade, c.realId).not.toBe('Exterior')
      expect(c.sigla).toMatch(/^[A-Z]{3}$/)
      expect(c.estado).toMatch(/^[A-Z]{3}$/)
      expect(jogadores.filter((j) => j.clubeReal === c.realId).length, c.realId).toBeGreaterThanOrEqual(16)
    }
    expect(new Set(jogadores.map((j) => j.realId)).size).toBe(jogadores.length)
  })

  it('cada copa tem clubes suficientes de cada regiao', () => {
    const dePais = (paises: readonly string[]) => clubes.filter((c) => paises.includes(c.pais)).length
    expect(dePais(PAISES_CONMEBOL)).toBeGreaterThanOrEqual(51)
    expect(dePais(PAISES_EUROPA_MUNDIAL)).toBeGreaterThanOrEqual(3)
    expect(dePais(['MEX'])).toBeGreaterThanOrEqual(1)
    expect(dePais(PAISES_ASIA_MUNDIAL)).toBeGreaterThanOrEqual(1)
    expect(dePais(PAISES_AFRICA_MUNDIAL)).toBeGreaterThanOrEqual(1)
  })

  it('vagas da 1a temporada: 8 brasileiros na Libertadores, 6 na Sul-Americana e a Recopa', () => {
    const br = new Set(real.base.clubes.filter((c) => c.pais === 'BRA').map((c) => c.id))
    expect(vagas.filter((v) => v.copa === 'LIB' && br.has(v.realId))).toHaveLength(8)
    expect(vagas.filter((v) => v.copa === 'SUL' && br.has(v.realId))).toHaveLength(6)
    expect(vagas.filter((v) => v.copa === 'REC').map((v) => v.realId)).toEqual(['arg-lanus', 'flamengo'])
    const doMundo = new Set(clubes.map((c) => c.realId))
    for (const v of vagas) expect(br.has(v.realId) || doMundo.has(v.realId), v.realId).toBe(true)
  })

  it('o supabase_mundo.sql esta igual aos dados (ATUALIZAR_MUNDO=1 grava de novo)', () => {
    const sql = sqlDoMundo(clubes, jogadores, vagas)
    if (process.env.ATUALIZAR_MUNDO === '1') writeFileSync(ARQUIVO, sql)
    expect(existsSync(ARQUIVO)).toBe(true)
    expect(readFileSync(ARQUIVO, 'utf8')).toBe(sql)
  })
})
