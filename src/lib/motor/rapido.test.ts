import { describe, expect, it } from 'vitest'
import { simularPartida } from './partida'
import { contextoDeTeste, timeDeTeste } from './paraTestes'
import { golsEsperados, jogoRapido, type TimeRapido } from './rapido'
import type { TimePartida } from './tipos'

const rapido = (t: TimePartida): TimeRapido => ({ clubeId: t.clubeId, formacao: t.planos[0].formacao, titulares: t.titulares, moral: t.moral })

describe('formula rapida IA x IA', () => {
  it('deterministica e com autores dos gols do time certo', () => {
    const a = timeDeTeste('AAA', 66)
    const b = timeDeTeste('BBB', 64)
    const r = jogoRapido([rapido(a), rapido(b)], 77, 0.02)
    expect(jogoRapido([rapido(a), rapido(b)], 77, 0.02)).toEqual(r)
    expect(r.gols.filter((g) => g.time === 0)).toHaveLength(r.placar[0])
    for (const g of r.gols) {
      const time = g.time === 0 ? a : b
      expect(time.titulares.some((j) => j.id === g.jogadorId)).toBe(true)
      if (g.assistenciaId) expect(g.assistenciaId).not.toBe(g.jogadorId)
    }
  })

  it('mandante e o time forte esperam mais gols', () => {
    const [m, v] = golsEsperados([65, 65], 0.02)
    expect(m).toBeGreaterThan(v)
    const [forte, fraco] = golsEsperados([72, 65], 0)
    expect(forte).toBeGreaterThan(fraco * 1.5)
  })

  it('e rapida: 1000 jogos em menos de meio segundo', () => {
    const times: [TimeRapido, TimeRapido] = [rapido(timeDeTeste('AAA', 65)), rapido(timeDeTeste('BBB', 65))]
    const t0 = performance.now()
    for (let s = 0; s < 1000; s++) jogoRapido(times, s, 0.02)
    expect(performance.now() - t0).toBeLessThan(500)
  })

  it('mesma escala do motor ao vivo: taxas de vitoria parecidas com os mesmos times', { timeout: 60_000 }, () => {
    for (const [o0, o1] of [[65, 65], [70, 65], [60, 70]]) {
      const a = timeDeTeste('AAA', o0)
      const b = timeDeTeste('BBB', o1)
      let vm = 0
      let vr = 0
      let gm = 0
      let gr = 0
      const N = 250
      for (let s = 0; s < N; s++) {
        const m = simularPartida([a, b], contextoDeTeste(3000 + s)).placar
        const r = jogoRapido([rapido(a), rapido(b)], 3000 + s, 0.02).placar
        vm += Number(m[0] > m[1]) / N
        vr += Number(r[0] > r[1]) / N
        gm += (m[0] + m[1]) / N
        gr += (r[0] + r[1]) / N
      }
      expect(Math.abs(vm - vr)).toBeLessThan(0.13)
      expect(Math.abs(gm - gr)).toBeLessThan(0.7)
    }
  })
})
