// Confere o arquivo gerado por `ferramentas/montarBaseReal.ts` (nunca editar a mao: Regra R2.8).
import { describe, expect, it } from 'vitest'
import { CLUBES_POR_DIVISAO, DIVISOES } from '../lib/divisoes'
import { CARACTERISTICAS, idadeEm, nascimentoPelaIdadeDoPatch, REGRAS_BASE_REAL, SIGLAS_DE_PAISES, type BaseReal } from '../lib/baseReal'
import { POSICOES } from '../tipos/dominio'
import texto from './baseReal.json?raw'

const base = JSON.parse(texto) as BaseReal
const ESCUDOS_BRASILEIROS_MINIMOS = 64
const ESCUDOS_ESTRANGEIROS_MINIMOS = 60
const brasileiros = base.clubes.filter((c) => c.pais === 'BRA')
const jogadoresDo = (clubeId: string) => base.jogadores.filter((j) => j.clubeId === clubeId)

describe('base real', () => {
  it('foi lida (arquivo nao vazio) e tem creditos da Wikipedia e da CBF', () => {
    expect(texto.length).toBeGreaterThan(1000)
    expect(base.versao).toBe(1)
    expect(base.creditos.join(' ')).toContain('CC BY-SA 4.0')
    expect(base.creditos.join(' ')).toContain('cbf.com.br')
    expect(base.creditos.join(' ')).toContain('autorizacao do autor')
  })

  it('escudos reais em pixel art: validos e na maioria dos clubes brasileiros', () => {
    const comEscudo = brasileiros.filter((c) => c.escudo !== null)
    // todos os brasileiros tem escudo real; nos estrangeiros alguns faltam na Wikipedia (escudo do jogo)
    expect(comEscudo.length).toBeGreaterThanOrEqual(ESCUDOS_BRASILEIROS_MINIMOS)
    expect(base.clubes.filter((c) => c.pais !== 'BRA' && c.escudo !== null).length).toBeGreaterThanOrEqual(ESCUDOS_ESTRANGEIROS_MINIMOS)
    expect(base.clubes.every((c) => c.escudo === null || (c.escudo.versao === 2 && /^[a-x.]{1024}$/.test(c.escudo.pixels)))).toBe(true)
    // escudo de verdade: desenho ocupando boa parte da grade, nao uma mancha
    expect(comEscudo.every((c) => c.escudo !== null && c.escudo.pixels.replaceAll('.', '').length > 300)).toBe(true)
  })

  it('tem os 64 clubes brasileiros nas divisoes certas', () => {
    for (const d of DIVISOES) expect(brasileiros.filter((c) => c.divisao === d)).toHaveLength(CLUBES_POR_DIVISAO[d])
    expect(brasileiros.every((c) => c.uf && /^[A-Z]{2}$/.test(c.uf))).toBe(true)
  })

  it('clubes estrangeiros jogam alguma copa e nao tem divisao brasileira', () => {
    const estrangeiros = base.clubes.filter((c) => c.pais !== 'BRA')
    expect(estrangeiros.length).toBeGreaterThanOrEqual(70)
    expect(estrangeiros.every((c) => c.divisao === null && c.copas.length > 0)).toBe(true)
  })

  it('ids e siglas sao unicos', () => {
    expect(new Set(base.clubes.map((c) => c.id)).size).toBe(base.clubes.length)
    expect(new Set(base.clubes.map((c) => c.sigla)).size).toBe(base.clubes.length)
    expect(base.clubes.every((c) => /^[A-Z]{3}$/.test(c.sigla))).toBe(true)
    expect(base.clubes.filter((c) => SIGLAS_DE_PAISES.includes(c.sigla))).toEqual([])
    expect(new Set(base.jogadores.map((j) => j.id)).size).toBe(base.jogadores.length)
  })

  it('clubes brasileiros tem elenco cheio (15 ou mais; os clubes da CBF tem os menores elencos)', () => {
    for (const c of brasileiros) expect(jogadoresDo(c.id).length, c.nome).toBeGreaterThanOrEqual(15)
  })

  it('todo clube tem elenco jogavel (11 ou mais, com goleiro)', () => {
    for (const c of base.clubes) {
      const elenco = jogadoresDo(c.id)
      expect(elenco.length, c.nome).toBeGreaterThanOrEqual(11)
      expect(elenco.some((j) => j.posicao === 'GOL'), c.nome).toBe(true)
    }
  })

  it('dados dos clubes vindos do patch estao nas faixas certas', () => {
    for (const c of base.clubes) {
      if (c.cores) expect(c.cores.primaria + c.cores.secundaria, c.nome).toMatch(/^#[0-9a-f]{6}#[0-9a-f]{6}$/)
      if (c.nivel !== null) expect(c.nivel >= 1 && c.nivel <= 20, c.nome).toBe(true)
      if (c.reputacao !== null) expect(c.reputacao >= 0 && c.reputacao <= 5, c.nome).toBe(true)
      if (c.estadio) expect(c.estadio.nome.length, c.nome).toBeGreaterThanOrEqual(2)
    }
    expect(brasileiros.every((c) => c.cores !== null && c.nivel !== null)).toBe(true)
  })

  it('cada pessoa esta em um clube so (mesmo artigo da Wikipedia ou mesmo nome e data exata)', () => {
    const porArtigo = new Map<string, string>()
    const porNomeEData = new Map<string, string>()
    for (const j of base.jogadores) {
      if (j.artigo) {
        expect(porArtigo.get(j.artigo) ?? j.clubeId, `${j.artigo} em dois clubes`).toBe(j.clubeId)
        porArtigo.set(j.artigo, j.clubeId)
      }
      // So data exata: a tirada da idade do patch (sempre 1o de julho) pode coincidir entre homonimos
      const ano = Number(j.nascimento.slice(0, 4))
      if (j.estimados.includes('nascimento') || j.nascimento === nascimentoPelaIdadeDoPatch(REGRAS_BASE_REAL.anoDasIdadesDoPatch - ano)) continue
      const chave = `${j.nome}|${j.nascimento}`
      expect(porNomeEData.get(chave) ?? j.clubeId, `${chave} em dois clubes`).toBe(j.clubeId)
      porNomeEData.set(chave, j.clubeId)
    }
  })

  it('todo jogador tem dados validos', () => {
    const clubes = new Set(base.clubes.map((c) => c.id))
    for (const j of base.jogadores) {
      expect(clubes.has(j.clubeId), j.id).toBe(true)
      expect(POSICOES.includes(j.posicao), j.id).toBe(true)
      expect(j.posicoesSecundarias.every((p) => POSICOES.includes(p) && p !== j.posicao), j.id).toBe(true)
      expect(j.nome, j.id).not.toMatch(/[[\]{}|=<>]|\d+px/)
      expect(j.nome.length, j.id).toBeGreaterThanOrEqual(2)
      expect(j.nascimento, j.id).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      const idade = idadeEm(j.nascimento, base.referenciaIdade)
      expect(idade >= 15 && idade <= 48, `${j.id} tem ${idade} anos`).toBe(true)
      expect(j.nacionalidade, j.id).toMatch(/^[A-Z]{3}$/)
      if (j.alturaCm !== null) expect(j.alturaCm >= 150 && j.alturaCm <= 215, j.id).toBe(true)
      if (j.potencial !== null) expect(Number.isInteger(j.potencial) && j.potencial >= 0 && j.potencial <= 10, j.id).toBe(true)
      expect(j.caracteristicas.length <= 2 && j.caracteristicas.every((c) => CARACTERISTICAS.includes(c)), j.id).toBe(true)
    }
  })

  it('a maior parte dos dados veio das fontes (estimativas sao minoria)', () => {
    const estimados = (campo: string) => base.jogadores.filter((j) => (j.estimados as string[]).includes(campo)).length
    // Posicao: a Wikipedia em espanhol e a CBF quase nunca dizem volante x meia ou lateral x zagueiro.
    expect(estimados('posicao') / base.jogadores.length).toBeLessThan(0.5)
    expect(estimados('nascimento') / base.jogadores.length).toBeLessThan(0.2)
    expect(estimados('nacionalidade') / base.jogadores.length).toBeLessThan(0.2)
  })

  it('titulares (destaque) sao um time, nao o elenco inteiro: no maximo 16 por clube brasileiro', () => {
    // Regressao: o Status do patch marcava 37 de 39 no Amazonas; agora vem das sumulas da CBF (45% dos jogos)
    for (const c of brasileiros) {
      const titulares = jogadoresDo(c.id).filter((j) => j.destaque).length
      expect(titulares, c.nome).toBeLessThanOrEqual(16)
    }
  })
})
