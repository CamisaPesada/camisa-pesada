// Passo 5: a liga montada com os clubes e jogadores REAIS (src/lib/ligaReal.ts) sobre os arquivos de dados.
import { describe, expect, it } from 'vitest'
import { montarBanco, type ArquivoAtributos } from '../lib/bancoDeDados'
import type { BaseReal } from '../lib/baseReal'
import { CLUBES_POR_DIVISAO, DIVISOES } from '../lib/divisoes'
import { CLUBE_DO_ESPECIAL, ESTADIOS_ESPECIAIS, NIVEIS_ESPECIAIS } from '../lib/estadio/clubesReais'
import { LIMITES_JOGADOR_NO_BANCO, montarLigaReal, proximoClubeASair, TRACOS_MAXIMOS } from '../lib/ligaReal'
import type { TracoRPG } from '../tipos/dominio'
import textoAtributos from './atributosReais.json?raw'
import textoBase from './baseReal.json?raw'

const banco = montarBanco(JSON.parse(textoBase) as BaseReal, JSON.parse(textoAtributos) as ArquivoAtributos)
const liga = montarLigaReal(banco)
const brasileiros = banco.base.clubes.filter((c) => c.pais === 'BRA')

describe('liga com os clubes reais', () => {
  it('tem os 64 clubes brasileiros nas divisoes certas, vagas 1..N da mais forte para a mais fraca', () => {
    expect(liga.clubes).toHaveLength(brasileiros.length)
    for (const d of DIVISOES) {
      const daDivisao = liga.clubes.filter((c) => c.divisao === d)
      expect(daDivisao.map((c) => c.vaga)).toEqual(Array.from({ length: CLUBES_POR_DIVISAO[d] }, (_, i) => i + 1))
      const forcas = daDivisao.map((c) => c.forcaReal)
      expect(forcas).toEqual([...forcas].sort((a, b) => b - a))
    }
  })

  it('cada clube real tem o seu estadio (niveis 1 a 5) e os 7 especiais estao na liga', () => {
    for (const c of liga.clubes) for (const v of Object.values(c.estadio)) expect(v, c.nome).toBeGreaterThanOrEqual(1)
    for (const c of liga.clubes) for (const v of Object.values(c.estadio)) expect(v, c.nome).toBeLessThanOrEqual(5)
    for (const e of ESTADIOS_ESPECIAIS) {
      const dono = liga.clubes.find((c) => c.realId === CLUBE_DO_ESPECIAL[e])
      expect(dono?.estadio, e).toEqual(NIVEIS_ESPECIAIS[e])
    }
  })

  it('clubes cabem nas regras do banco (sigla, UF, cidade com coordenadas, forca)', () => {
    expect(new Set(liga.clubes.map((c) => c.sigla)).size).toBe(liga.clubes.length)
    for (const c of liga.clubes) {
      expect(c.sigla, c.nome).toMatch(/^[A-Z]{3}$/)
      expect(c.estado, c.nome).toMatch(/^[A-Z]{2}$/)
      expect(c.cidade.length, c.nome).toBeGreaterThan(1)
      // Brasil: latitude de +5 a -34, longitude de -34 a -74
      expect(c.lat, c.nome).toBeGreaterThan(-34)
      expect(c.lat, c.nome).toBeLessThan(6)
      expect(c.lng, c.nome).toBeGreaterThan(-74)
      expect(c.lng, c.nome).toBeLessThan(-34)
      expect(c.forcaReal, c.nome).toBeGreaterThanOrEqual(1)
      expect(c.escudo.pixels).toHaveLength(1024)
    }
  })

  it('todo jogador dos clubes brasileiros entra no seu clube, dentro dos limites do banco', () => {
    const ids = new Set(liga.clubes.map((c) => c.realId))
    const esperados = banco.base.jogadores.filter((j) => ids.has(j.clubeId))
    expect(liga.jogadores).toHaveLength(esperados.length)
    expect(new Set(liga.jogadores.map((j) => j.realId)).size).toBe(liga.jogadores.length)
    const { overallMin, overallMax, idadeMin, idadeMax } = LIMITES_JOGADOR_NO_BANCO
    for (const j of liga.jogadores) {
      expect(ids.has(j.clubeReal)).toBe(true)
      expect(j.origem).toBe('real')
      expect(j.overall).toBeGreaterThanOrEqual(overallMin)
      expect(j.overall).toBeLessThanOrEqual(overallMax)
      expect(j.potencial).toBeGreaterThanOrEqual(j.overall)
      expect(j.potencial).toBeLessThanOrEqual(overallMax)
      expect(j.idade).toBeGreaterThanOrEqual(idadeMin)
      expect(j.idade).toBeLessThanOrEqual(idadeMax)
      expect(j.tracos.length).toBeLessThanOrEqual(TRACOS_MAXIMOS)
      expect(j.precoBase).toBeGreaterThan(0)
    }
  })

  it('cada Traco RPG aparece em 4% a 16% dos jogadores (vem dos atributos ocultos)', () => {
    const contagem = new Map<TracoRPG, number>()
    for (const j of liga.jogadores) for (const t of j.tracos) contagem.set(t, (contagem.get(t) ?? 0) + 1)
    for (const t of ['copero', 'lider', 'irregular', 'canela_vidro'] as const) {
      const fracao = (contagem.get(t) ?? 0) / liga.jogadores.length
      expect(fracao, t).toBeGreaterThan(0.04)
      expect(fracao, t).toBeLessThan(0.16)
    }
  })

  it('e a mesma liga toda vez (nada sorteado fora dos dados congelados)', () => {
    expect(montarLigaReal(banco)).toEqual(liga)
  })

  it('o primeiro amigo entra no lugar do clube real mais fraco da Serie C', () => {
    const clubes = liga.clubes.map((c) => ({ ...c, donoId: null as string | null, realId: c.realId as string | null, forcaReal: c.forcaReal as number | null }))
    const sai = proximoClubeASair(clubes)
    const serieC = liga.clubes.filter((c) => c.divisao === 'C')
    expect(sai?.forcaReal).toBe(Math.min(...serieC.map((c) => c.forcaReal)))
    expect(sai?.divisao).toBe('C')
  })
})
