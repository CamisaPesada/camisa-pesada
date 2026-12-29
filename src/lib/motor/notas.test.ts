// Notas dos jogadores (item 17 do teste dos amigos, 2026-12-29): pelo que fez no jogo, de 4 a 10, media ~6,7.
import { describe, expect, it } from 'vitest'
import { simularPartida } from './partida'
import { contextoDeTeste, timeDeTeste } from './paraTestes'
import type { ResultadoPartida } from './tipos'

const jogos: ResultadoPartida[] = []
for (let i = 0; i < 300; i++) jogos.push(simularPartida([timeDeTeste(`A${i % 7}A`, 60 + (i % 15)), timeDeTeste(`B${i % 5}B`, 60 + ((i * 7) % 15))], contextoDeTeste(7000 + i)))
const media = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length

describe('notas dos jogadores', () => {
  const notas = jogos.flatMap((r) => r.desempenhos.map((d) => d.nota))

  it('ficam de 4 a 10, com media perto de 6,7 e espalhadas (nao tudo perto de 6)', () => {
    expect(Math.min(...notas)).toBeGreaterThanOrEqual(4)
    expect(Math.max(...notas)).toBeLessThanOrEqual(10)
    expect(media(notas)).toBeGreaterThan(6.5)
    expect(media(notas)).toBeLessThan(6.9)
    const desvio = Math.sqrt(media(notas.map((v) => (v - media(notas)) ** 2)))
    expect(desvio).toBeGreaterThan(0.5)
  })

  it('quem faz gol fica bem acima de quem nao faz, e o Craque do Jogo e quase sempre de quem nao perdeu', () => {
    const comGol = jogos.flatMap((r) => r.desempenhos.filter((d) => d.gols > 0).map((d) => d.nota))
    const semGol = jogos.flatMap((r) => r.desempenhos.filter((d) => d.gols === 0 && d.posicao === 'ATA').map((d) => d.nota))
    expect(media(comGol) - media(semGol)).toBeGreaterThan(1)
    const decididos = jogos.filter((r) => r.vencedor !== null && r.mvp)
    const doVencedor = decididos.filter((r) => r.mvp?.time === r.vencedor).length
    expect(doVencedor / decididos.length).toBeGreaterThan(0.75)
  })
})
