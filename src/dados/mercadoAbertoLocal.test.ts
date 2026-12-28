import { describe, expect, it } from 'vitest'
import { luvasDaRenovacao, compradorIA, elencoContinuaCompleto, trocaValida, valorDaMulta, cartasDaPeneira, NIVEIS_PENEIRA } from '../lib/mercadoAberto'
import type { Clube, Jogador, Liga, Posicao } from '../tipos/dominio'
import {
  abrirPeneiraLocal,
  cancelarTrocaLocal,
  comprarNoMercadoAberto,
  escolherNaPeneiraLocal,
  minhasNegociacoesLocal,
  negociacaoDepoisDaRodada,
  ofertarLocal,
  pechincharLocal,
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
    expect(valorDaMulta(2 * M)).toBe(5 * M)
  })
  it('elenco completo e comprador da IA', () => {
    expect(elencoContinuaCompleto(ELENCO, ['ATA'])).toBe(true)
    expect(elencoContinuaCompleto(ELENCO.slice(0, 18), ['ATA'])).toBe(false)
    expect(compradorIA([{ id: 'b', divisao: 'C', caixa: 9 * M, posicoes: ['ATA', 'ATA'] }, { id: 'a', divisao: 'C', caixa: 9 * M, posicoes: ['ATA'] }], 'C', 'ATA', M)).toBe('a')
    expect(compradorIA([{ id: 'a', divisao: 'B', caixa: 9 * M, posicoes: [] }], 'C', 'ATA', M)).toBeNull()
    expect(trocaValida([], [], 0)).toBe(false)
    expect(trocaValida(['a'], ['a'], 0)).toBe(false)
    expect(trocaValida(['a'], [], -5 * M)).toBe(true)
    // Auditoria E5: ate 2,5x o Preco Base dos jogadores envolvidos
    expect(trocaValida(['a'], [], 5 * M, 2 * M)).toBe(true)
    expect(trocaValida(['a'], [], -5_050_000, 2 * M)).toBe(false)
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
    // Ultimo atacante que pode sair (o clube fica no minimo): 223% no momento 100, Negociador 95%
    comprarNoMercadoAberto(b, 'ia1-ATA-16', 'u1', nunca)
    expect(caixa(b, 'ia1')).toBe(30 * M + 4.25 * M)
    expect(b.jogadores.find((j) => j.id === 'ia1-ATA-16')?.travaRevenda).toBe(5)
    expect(() => venderParaIA(b, 'ia1-ATA-16', 'u1', nunca)).toThrow(/5 rodadas/)
    expect(() => comprarNoMercadoAberto(b, 'ia1-ATA-17', 'u1', nunca)).toThrow(/não vende/)
    expect(() => comprarNoMercadoAberto(b, 'edu-ATA-16', 'u1', nunca)).toThrow(/não está à venda/)
    expect(venderParaIA(b, 'dan-ATA-16', 'u1', nunca)).toBe('ia1')
  })
  it('negociacao: proposta, contraproposta, pechincha, craque exigente e fim de rodada', () => {
    const b = base()
    // Robo 1 com 6 meias: o craque e o melhor da posicao (150% a 200%)
    b.jogadores.push(
      { ...b.jogadores[0], id: 'craque', nome: 'Craque', clubeId: 'ia1', posicao: 'MEI', overall: 75, precoBase: 10 * M, momento: 101 },
      { ...b.jogadores[0], id: 'velho', nome: 'Velho', clubeId: 'ia1', posicao: 'MEI', overall: 55, idade: 33, precoBase: M, momento: 90 },
      { ...b.jogadores[0], id: 'parado', nome: 'Parado', clubeId: null, posicao: 'ATA', precoBase: 5 * M, rodadasLivre: 5, lesaoRodadas: 1 },
    )
    b.clubes.find((c) => c.id === 'dan')!.caixa = 40 * M
    expect(ofertarLocal(b, 'craque', 10 * M, 'u1', nunca)).toEqual({ resultado: 'recusa', tentativas: 1 })
    expect(minhasNegociacoesLocal(b, 'L', 'u1')).toEqual([{ jogadorId: 'craque', tentativas: 1, pechincha: null, dado: null }])
    expect(ofertarLocal(b, 'craque', 14 * M, 'u1', nunca)).toEqual({ resultado: 'contraproposta', valor: 15.5 * M, tentativas: 2 })
    expect(ofertarLocal(b, 'craque', 15.5 * M, 'u1', nunca)).toEqual({ resultado: 'aceita', valor: 15.5 * M, tentativas: 2 })
    expect(caixa(b, 'dan')).toBe(24.5 * M)
    expect(minhasNegociacoesLocal(b, 'L', 'u1')).toEqual([])
    // Pechincha: o dado da seed, 1 vez por rodada
    const p = pechincharLocal(b, 'velho', 'u1', nunca)
    expect(p.dado).toBeGreaterThanOrEqual(1)
    expect(p.dado).toBeLessThanOrEqual(100)
    expect(pechincharLocal.bind(null, b, 'velho', 'u1', nunca)).toThrow(/já pechinchou/)
    expect(() => ofertarLocal(b, 'parado', M, 'u1', nunca)).toThrow(/clubes da IA/)
    // Livre encalhado e no DM: 5M x 85% x 88% = 3,75M; Negociador 3,55M
    comprarNoMercadoAberto(b, 'parado', 'u1', nunca)
    expect(caixa(b, 'dan')).toBe(24.5 * M - 3.55 * M)
    expect(b.jogadores.find((j) => j.id === 'parado')?.rodadasLivre).toBe(0)
    // Craque de 5 estrelas de clube da Serie A recusa a Serie C
    b.clubes.find((c) => c.id === 'ia2')!.divisao = 'A'
    b.jogadores.find((j) => j.id === 'ia2-ATA-16')!.reputacao = 5
    expect(() => comprarNoMercadoAberto(b, 'ia2-ATA-16', 'u1', nunca)).toThrow(/recusou/)
    // Fim da rodada: a trava anda e o livre encalha
    b.jogadores.push({ ...b.jogadores[0], id: 'sozinho', clubeId: null })
    negociacaoDepoisDaRodada(b.jogadores, 'L')
    expect(b.jogadores.find((j) => j.id === 'craque')?.travaRevenda).toBe(4)
    expect(b.jogadores.find((j) => j.id === 'sozinho')?.rodadasLivre).toBe(1)
  })
  it('fecha enquanto a bola rola', () => {
    const b = base()
    b.partidas = [{ ligaId: 'L', temporada: 1, rodada: 3, status: 'agendada', mandanteId: 'dan', visitanteId: 'ia1' } as never]
    expect(() => comprarNoMercadoAberto(b, 'livre', 'u1', () => true)).toThrow(/bola rola/)
  })
  it('multa e renovacao', () => {
    const b = base()
    b.jogadores.find((j) => j.id === 'edu-MEI-13')!.momento = 112
    const antes = caixa(b, 'edu')
    const valor = b.jogadores.find((j) => j.id === 'edu-MEI-13')?.valorMercado ?? 0
    renovarContratoLocal(b, 'edu-MEI-13', 'u2')
    // No momento 112 o jogador pede +15% para renovar: 30 mil -> 34,5 mil, em multiplos de 1 mil = 35 mil (igual ao banco)
    expect(b.jogadores.find((j) => j.id === 'edu-MEI-13')?.salario).toBe(35_000)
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
