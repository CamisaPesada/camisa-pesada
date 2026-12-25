import { describe, expect, it } from 'vitest'
import { luvasDaRenovacao, compradorIA, elencoContinuaCompleto, precoCompraIA, precoVendaIA, salarioRenovado, trocaValida, valorDaMulta, cartasDaPeneira, NIVEIS_PENEIRA } from '../lib/mercadoAberto'
import type { Clube, Jogador, Liga, Posicao } from '../tipos/dominio'
import {
  abrirPeneiraLocal,
  cancelarTrocaLocal,
  comprarNoMercadoAberto,
  escolherNaPeneiraLocal,
  pagarMultaLocal,
  proporTrocaLocal,
  renovarContratoLocal,
  responderTrocaLocal,
  venderParaIA,
  type BaseMercadoAbertoLocal,
} from './mercadoAbertoLocal'

const M = 1_000_000
const ELENCO: Posicao[] = ['GOL', 'GOL', 'GOL', 'ZAG', 'ZAG', 'ZAG', 'ZAG', 'LAT', 'LAT', 'LAT', 'VOL', 'VOL', 'VOL', 'MEI', 'MEI', 'MEI', 'ATA', 'ATA', 'ATA']

function base(): BaseMercadoAbertoLocal {
  const liga = { id: 'L', status: 'temporada', temporadaAtual: 1, rodadaAtual: 3, seed: 7 } as unknown as Liga
  const clube = (id: string, dono: string | null, arquetipo: string | null = null) =>
    ({ id, ligaId: 'L', donoId: dono, divisao: 'C', caixa: 30 * M, nome: `Clube ${id}`, arquetipo }) as unknown as Clube
  const clubes = [clube('dan', 'u1', 'negociador'), clube('edu', 'u2'), clube('ia1', null), clube('ia2', null)]
  const jogadores: Jogador[] = []
  for (const c of clubes) {
    ELENCO.forEach((posicao, i) => jogadores.push({ id: `${c.id}-${posicao}-${i}`, ligaId: 'L', clubeId: c.id, nome: `${c.id} ${posicao} ${i}`, posicao, overall: 60, potencial: 65, idade: 25, tracos: [], precoBase: 2 * M, salario: 30_000, valorMercado: 2 * M, origem: 'ia', realId: null }))
  }
  jogadores.push({ id: 'livre', ligaId: 'L', clubeId: null, nome: 'Livre Bom', posicao: 'ATA', overall: 70, potencial: 72, idade: 27, tracos: [], precoBase: 6 * M, salario: 90_000, valorMercado: 6 * M, origem: 'ia', realId: null })
  return { ligas: [liga], clubes, jogadores }
}
const nunca = () => false
const caixa = (b: BaseMercadoAbertoLocal, id: string) => b.clubes.find((c) => c.id === id)?.caixa

describe('regras do mercado aberto', () => {
  it('precos', () => {
    expect(precoCompraIA(2 * M, null)).toBe(2.5 * M)
    expect(precoCompraIA(2 * M, 'negociador')).toBe(2.4 * M)
    expect(precoVendaIA(2 * M)).toBe(1.6 * M)
    expect(valorDaMulta(2 * M)).toBe(5 * M)
    expect(salarioRenovado(30_000)).toBe(39_000)
  })
  it('elenco completo e comprador da IA', () => {
    expect(elencoContinuaCompleto(ELENCO, ['ATA'])).toBe(true)
    expect(elencoContinuaCompleto(ELENCO.slice(0, 18), ['ATA'])).toBe(false)
    expect(compradorIA([{ id: 'b', divisao: 'C', caixa: 9 * M, posicoes: ['ATA', 'ATA'] }, { id: 'a', divisao: 'C', caixa: 9 * M, posicoes: ['ATA'] }], 'C', 'ATA', M)).toBe('a')
    expect(compradorIA([{ id: 'a', divisao: 'B', caixa: 9 * M, posicoes: [] }], 'C', 'ATA', M)).toBeNull()
    expect(trocaValida([], [], 0)).toBe(false)
    expect(trocaValida(['a'], ['a'], 0)).toBe(false)
    expect(trocaValida(['a'], [], -5 * M)).toBe(true)
  })
  it('peneira: 3 jovens deterministicos na faixa do nivel', () => {
    const cartas = cartasDaPeneira(7, 1, 'dan', 'elite')
    expect(cartas).toEqual(cartasDaPeneira(7, 1, 'dan', 'elite'))
    for (const c of cartas) {
      expect(c.idade).toBeGreaterThanOrEqual(17)
      expect(c.idade).toBeLessThanOrEqual(19)
      expect(c.overall).toBeGreaterThanOrEqual(NIVEIS_PENEIRA.elite.ovr[0])
      expect(c.potencial).toBeGreaterThan(c.overall)
    }
  })
})

describe('modo local do mercado aberto (igual ao banco)', () => {
  it('compra livre, da IA e vende para a IA', () => {
    const b = base()
    comprarNoMercadoAberto(b, 'livre', 'u1', nunca)
    expect(caixa(b, 'dan')).toBe(30 * M - 5.7 * M)
    comprarNoMercadoAberto(b, 'ia1-ATA-16', 'u1', nunca)
    expect(caixa(b, 'ia1')).toBe(30 * M + 2.4 * M)
    expect(() => comprarNoMercadoAberto(b, 'ia1-ATA-17', 'u1', nunca)).toThrow(/não vende/)
    expect(() => comprarNoMercadoAberto(b, 'edu-ATA-16', 'u1', nunca)).toThrow(/não está à venda/)
    expect(venderParaIA(b, 'dan-ATA-16', 'u1', nunca)).toBe('ia1')
  })
  it('fecha enquanto a bola rola', () => {
    const b = base()
    b.partidas = [{ ligaId: 'L', temporada: 1, rodada: 3, status: 'agendada', mandanteId: 'dan', visitanteId: 'ia1' } as never]
    expect(() => comprarNoMercadoAberto(b, 'livre', 'u1', () => true)).toThrow(/bola rola/)
  })
  it('multa e renovacao', () => {
    const b = base()
    const antes = caixa(b, 'edu')
    const valor = b.jogadores.find((j) => j.id === 'edu-MEI-13')?.valorMercado ?? 0
    renovarContratoLocal(b, 'edu-MEI-13', 'u2')
    // Luvas de 20% do valor de mercado saem do caixa na hora
    expect((antes ?? 0) - (caixa(b, 'edu') ?? 0)).toBe(luvasDaRenovacao(valor))
    expect(luvasDaRenovacao(valor)).toBeGreaterThan(0)
    // devolve as luvas para o resto do teste conferir o caixa da multa como antes
    const edu = b.clubes.find((c) => c.id === 'edu')
    if (edu && antes !== undefined) edu.caixa = antes
    expect(() => pagarMultaLocal(b, 'edu-MEI-13', 'u1', nunca)).toThrow(/protegido/)
    pagarMultaLocal(b, 'edu-MEI-14', 'u1', nunca)
    expect(caixa(b, 'edu')).toBe(35 * M)
    expect(b.jogadores.find((j) => j.id === 'edu-MEI-14')?.clubeId).toBe('dan')
    expect(() => pagarMultaLocal(b, 'edu-ATA-16', 'u1', nunca)).toThrow(/abaixo de 18/)
  })
  it('trocas: propor, aceitar, cancelar', () => {
    const b = base()
    const id = proporTrocaLocal(b, 'edu', ['dan-ZAG-3'], ['edu-ZAG-3'], M, 'u1', nunca)
    expect(() => responderTrocaLocal(b, id, true, 'u1', nunca)).toThrow(/esperando/)
    responderTrocaLocal(b, id, true, 'u2', nunca)
    expect(b.jogadores.find((j) => j.id === 'dan-ZAG-3')?.clubeId).toBe('edu')
    expect(caixa(b, 'edu')).toBe(31 * M)
    const outra = proporTrocaLocal(b, 'edu', ['dan-VOL-10'], [], 0, 'u1', nunca)
    expect(() => cancelarTrocaLocal(b, outra, 'u2')).toThrow()
    cancelarTrocaLocal(b, outra, 'u1')
  })
  it('na Copa Relampago nao ha renovacao nem Peneira; a multa vale', () => {
    const b = base()
    b.ligas = b.ligas.map((l) => ({ ...l, modo: 'copa' as const }))
    expect(() => renovarContratoLocal(b, 'edu-MEI-13', 'u2')).toThrow(/Copa Relâmpago/)
    expect(() => abrirPeneiraLocal(b, 'L', 'boa', 'u1', nunca)).toThrow(/Copa Relâmpago/)
    pagarMultaLocal(b, 'edu-MEI-13', 'u1', nunca)
    expect(b.jogadores.find((j) => j.id === 'edu-MEI-13')?.clubeId).toBe('dan')
  })
  it('peneira: 1 por temporada, escolhe 1', () => {
    const b = base()
    const p = abrirPeneiraLocal(b, 'L', 'boa', 'u1', nunca)
    expect(p.cartas).toHaveLength(3)
    expect(caixa(b, 'dan')).toBe(28.5 * M)
    expect(() => abrirPeneiraLocal(b, 'L', 'basica', 'u1', nunca)).toThrow(/já foi feita/)
    const novo = escolherNaPeneiraLocal(b, 'L', 1, 'u1')
    expect(b.jogadores.find((j) => j.id === novo)?.origem).toBe('base')
    expect(() => escolherNaPeneiraLocal(b, 'L', 2, 'u1')).toThrow(/já subiu/)
  })
})
