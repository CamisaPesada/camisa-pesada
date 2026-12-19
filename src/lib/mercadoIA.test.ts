import { describe, expect, it } from 'vitest'
import { negociosDaIA, posicaoMaisFraca, REGRAS_MERCADO_IA, type ClubeNoMercadoIA, type JogadorNoMercadoIA } from './mercadoIA'
import type { Divisao, Posicao } from '../tipos/dominio'

const M = 1_000_000
const BASE: Posicao[] = ['GOL', 'GOL', 'ZAG', 'ZAG', 'ZAG', 'LAT', 'LAT', 'VOL', 'VOL', 'MEI', 'MEI', 'ATA', 'ATA', 'ZAG', 'LAT', 'VOL', 'MEI', 'ATA']

function clube(id: string, divisao: Divisao, caixa: number, extras: JogadorNoMercadoIA[] = [], ovr = 60): ClubeNoMercadoIA {
  return {
    id,
    divisao,
    caixa,
    jogadores: [...BASE.map((p, i) => ({ id: `${id}-${i}`, nome: `${id} ${i}`, posicao: p, overall: ovr, idade: 25, precoBase: M })), ...extras],
  }
}
const gol = (id: string, overall: number, idade: number, precoBase: number): JogadorNoMercadoIA => ({ id, nome: id, posicao: 'GOL', overall, idade, precoBase })

describe('vai e vem da IA (igual a mercado_ia_rodada no banco)', () => {
  it('a posicao mais fraca e a do pior titular', () => {
    const c = clube('a', 'A', 0)
    const jogadores = c.jogadores.map((j) => (j.posicao === 'LAT' ? { ...j, overall: 40 } : j))
    expect(posicaoMaisFraca(jogadores)).toEqual({ posicao: 'LAT', titular: 40 })
    // Empate: a ordem GOL, ZAG, LAT...
    expect(posicaoMaisFraca(c.jogadores).posicao).toBe('GOL')
  })

  it('o clube com caixa reforca a posicao fraca com quem pode sair', () => {
    const rico = clube('ric', 'A', 10 * M)
    const ricoFraco = { ...rico, jogadores: rico.jogadores.map((j) => (j.posicao === 'GOL' ? { ...j, overall: 50 } : j)) }
    const vendedor = clube('ven', 'C', 0, [gol('bom', 70, 26, 4 * M), gol('veterano', 75, 35, 6 * M)])
    const minimo = clube('min', 'C', 0)
    const minimoComCraque = { ...minimo, jogadores: minimo.jogadores.map((j, i) => (i === 0 ? { ...j, overall: 80 } : j)) }
    const negocios = negociosDaIA(77, 1, 3, [ricoFraco, clube('pob', 'A', 0), vendedor, minimoComCraque])
    expect(negocios).toEqual([{ jogadorId: 'bom', jogadorNome: 'bom', posicao: 'GOL', overall: 70, deId: 'ven', paraId: 'ric', valor: 4 * M }])
  })

  it('nao compra de divisao acima, sem caixa, sem ganho de 3 de OVR nem com elenco cheio', () => {
    const fracoC = clube('fra', 'C', 50 * M, [], 50)
    const forteA = clube('for', 'A', 0, [gol('craque', 90, 25, 30 * M)])
    expect(negociosDaIA(1, 1, 1, [fracoC, forteA])).toEqual([])
    const semGanho = clube('sg', 'A', 50 * M, [], 60)
    expect(negociosDaIA(1, 1, 1, [semGanho, clube('v2', 'B', 0, [gol('quase', 62, 25, M)])])).toEqual([])
    const cheio = clube('ch', 'A', 50 * M, Array.from({ length: 12 }, (_, i) => ({ id: `x${i}`, nome: 'x', posicao: 'ATA' as Posicao, overall: 60, idade: 25, precoBase: M })), 50)
    expect(cheio.jogadores.length).toBe(REGRAS_MERCADO_IA.elencoMaximo)
    expect(negociosDaIA(1, 1, 1, [cheio, clube('v3', 'B', 0, [gol('bom', 70, 25, M)])])).toEqual([])
  })

  it('no maximo 3 negocios por rodada, cada clube em 1, e sempre igual pela seed', () => {
    const compradores = Array.from({ length: 6 }, (_, i) => clube(`c${i}`, 'A', 20 * M, [], 50))
    const vendedores = Array.from({ length: 6 }, (_, i) => clube(`v${i}`, 'C', 0, [gol(`g${i}`, 70 + i, 25, 2 * M)]))
    const todos = [...compradores, ...vendedores]
    const a = negociosDaIA(9, 2, 5, todos)
    expect(a).toHaveLength(REGRAS_MERCADO_IA.negociosPorRodada)
    const envolvidos = a.flatMap((n) => [n.deId, n.paraId])
    expect(new Set(envolvidos).size).toBe(envolvidos.length)
    expect(negociosDaIA(9, 2, 5, [...todos].reverse())).toEqual(a)
    // O primeiro comprador leva o melhor goleiro disponivel
    expect(a[0].overall).toBe(75)
  })
})
