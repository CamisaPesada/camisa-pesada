import { describe, expect, it } from 'vitest'
import { DURACAO_FOGOS, avancarFogos, faiscaAcesa, fogosAcabaram, iniciarFogos, planejarFogos } from './fogos'

const CORES = ['#b01818', '#f4f4f4', '#f8d030']

const rodar = (semente: number, largura = 320, altura = 200) => {
  const estado = iniciarFogos(semente, largura, altura, CORES)
  let lancados = 0
  let estouros = 0
  let maxFaiscas = 0
  let passos = 0
  while (!fogosAcabaram(estado) && passos < 2000) {
    const r = avancarFogos(estado, 1 / 60)
    lancados += r.lancados
    estouros += r.estouros
    maxFaiscas = Math.max(maxFaiscas, estado.faiscas.length)
    passos++
  }
  return { estado, lancados, estouros, maxFaiscas, segundos: passos / 60 }
}

describe('fogos da Cerimonia', () => {
  it('mesma semente = mesmo show; outra semente = outro show', () => {
    expect(planejarFogos(7, 320, 200, CORES)).toEqual(planejarFogos(7, 320, 200, CORES))
    expect(planejarFogos(7, 320, 200, CORES)).not.toEqual(planejarFogos(8, 320, 200, CORES))
  })

  it('foguetes saem dentro da tela e estouram no terco de cima, nas cores do clube', () => {
    const plano = planejarFogos(3, 320, 200, CORES)
    expect(plano.length).toBeGreaterThanOrEqual(6)
    for (const l of plano) {
      expect(l.x).toBeGreaterThanOrEqual(0)
      expect(l.x).toBeLessThanOrEqual(320)
      expect(l.alvoY).toBeLessThan(200 * 0.4)
      for (const c of l.cores) expect(CORES).toContain(c)
    }
  })

  it('todo foguete estoura e o show acaba sozinho em poucos segundos', () => {
    const { lancados, estouros, maxFaiscas, segundos, estado } = rodar(42)
    expect(lancados).toBe(planejarFogos(42, 320, 200, CORES).length)
    expect(estouros).toBe(lancados)
    expect(maxFaiscas).toBeGreaterThan(40)
    expect(segundos).toBeLessThanOrEqual(DURACAO_FOGOS + 1)
    expect(estado.faiscas).toHaveLength(0)
  })

  it('funciona na tela pequena do celular', () => {
    const { estouros, segundos } = rodar(9, 98, 211)
    expect(estouros).toBeGreaterThan(0)
    expect(segundos).toBeLessThanOrEqual(DURACAO_FOGOS + 1)
  })

  it('aba parada (passo enorme) nao teletransporta as faiscas', () => {
    const estado = iniciarFogos(1, 320, 200, CORES)
    avancarFogos(estado, 30)
    expect(estado.tempo).toBeCloseTo(0.1)
  })

  it('faisca pisca so no fim da vida', () => {
    const estado = iniciarFogos(5, 320, 200, CORES)
    while (!estado.faiscas.some((f) => !f.foguete && !f.clarao)) avancarFogos(estado, 1 / 60)
    const f = estado.faiscas.find((x) => !x.foguete && !x.clarao)
    if (!f) throw new Error('sem faisca')
    expect([0, 0.03, 0.06, 0.09].every((t) => faiscaAcesa(f, t))).toBe(true)
    f.vida = f.vidaTotal * 0.1
    expect([0, 0.03, 0.06, 0.09].some((t) => !faiscaAcesa(f, t))).toBe(true)
  })
})
