import { describe, expect, it } from 'vitest'
import type { Posicao } from '../tipos/dominio'
import { ELENCO_MINIMO, precoBasePorOvr } from './economia'
import { lerUniforme } from './uniforme'
import {
  aparenciaDoJogador,
  apurarInteresses,
  FILTRO_VITRINE_PADRAO,
  alternarPosicaoFiltro,
  duracaoSelecao,
  filtrarVitrine,
  filtrosAtivos,
  UNIFORME_TREINO,
  cabeNoCaixa,
  completarElencosIA,
  escolherParaCompletar,
  incrementoLance,
  mercadoPodeFechar,
  podeDarLance,
  podeMarcar,
  testadorDeMarcacao,
  posicaoQueMaisFalta,
  prazoAposLance,
  precoCompraDireta,
  proximoLance,
  reservaDoElenco,
  resolverLancesAutomaticos,
  arredondarTeto,
  tetoAutomaticoValido,
  elencoCompleto,
  faltasPorPosicao,
  MINIMO_POSICAO,
  PRECO_RESERVA_FALTANDO,
  segundosRestantes,
  situacaoLargada,
  TEMPO_MERCADO,
  todosConfirmaram,
  type JogadorParaCompletar,
} from './mercado'

const M = 1_000_000
/** n disponiveis em cada posicao, todos pelo mesmo preco. */
const disp = (n: number, preco: number) =>
  (['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'ATA'] as const).flatMap((posicao) => Array.from({ length: n }, (_, i) => ({ id: `${posicao}${i}`, preco, posicao })))
/** Elenco pronto com os minimos: 2 GOL, 3 ZAG, 2 LAT, 2 VOL, 2 MEI, 2 ATA (13) + extras. */
const MINIMOS: Posicao[] = ['GOL', 'GOL', 'ZAG', 'ZAG', 'ZAG', 'LAT', 'LAT', 'VOL', 'VOL', 'MEI', 'MEI', 'ATA', 'ATA']
const atacantes = (n: number): Posicao[] => Array.from({ length: n }, () => 'ATA')

describe('precos e lances', () => {
  it('compra direta pelo Preco Base; o Negociador paga 95% em multiplos de $ 50 mil', () => {
    expect(precoCompraDireta(10 * M, null)).toBe(10 * M)
    expect(precoCompraDireta(10 * M, 'olheiro')).toBe(10 * M)
    expect(precoCompraDireta(10 * M, 'negociador')).toBe(9_500_000)
    expect(precoCompraDireta(1_500_000, 'negociador') % 50_000).toBe(0)
  })

  it('lance abre pelo Preco Base e depois sobe $ 0,5M ($ 0,25M para o Negociador)', () => {
    expect(proximoLance({ lanceAtual: 6 * M, liderClubeId: null }, 6 * M, null)).toBe(6 * M)
    expect(proximoLance({ lanceAtual: 6 * M, liderClubeId: 'x' }, 6 * M, null)).toBe(6_500_000)
    expect(proximoLance({ lanceAtual: 6 * M, liderClubeId: 'x' }, 6 * M, 'negociador')).toBe(6_250_000)
    expect(incrementoLance('paizao')).toBe(500_000)
  })

  it('cada lance devolve o relogio para pelo menos 8 segundos, sem encurtar', () => {
    expect(prazoAposLance(20_000, 18_000)).toBe(26_000)
    expect(prazoAposLance(40_000, 18_000)).toBe(40_000)
    expect(TEMPO_MERCADO.leilaoAbertura).toBe(15)
    expect(TEMPO_MERCADO.selecao).toBe(300)
  })
})

describe('minimos por posicao', () => {
  it('sao 13 obrigatorios (2-3-2-2-2-2) e o elenco completo precisa de 18 com os minimos', () => {
    expect(Object.values(MINIMO_POSICAO).reduce((a, b) => a + b, 0)).toBe(13)
    expect(faltasPorPosicao(['GOL', 'ZAG', 'ATA', 'ATA', 'ATA'])).toEqual({ GOL: 1, ZAG: 2, LAT: 2, VOL: 2, MEI: 2, ATA: 0 })
    expect(elencoCompleto([...MINIMOS, ...atacantes(5)])).toBe(true)
    // 18 jogadores, mas so 1 goleiro: nao pode
    expect(elencoCompleto([...MINIMOS.slice(1), ...atacantes(6)])).toBe(false)
    // minimos cumpridos, mas so 17
    expect(elencoCompleto([...MINIMOS, ...atacantes(4)])).toBe(false)
  })
})

describe('trava anti-falencia', () => {
  it('reserva guarda os minimos de cada posicao e depois as vagas livres mais baratas', () => {
    const d = [
      { id: 'g1', preco: 3 * M, posicao: 'GOL' as const },
      { id: 'g2', preco: 4 * M, posicao: 'GOL' as const },
      { id: 'a1', preco: 1 * M, posicao: 'ATA' as const },
      { id: 'a2', preco: 1 * M, posicao: 'ATA' as const },
    ]
    // elenco com tudo menos os 2 goleiros, 16 jogadores: precisa dos 2 goleiros (nao dos atacantes baratos)
    const semGoleiro: Posicao[] = [...MINIMOS.slice(2), ...atacantes(5)]
    expect(semGoleiro.length).toBe(16)
    expect(reservaDoElenco(semGoleiro, [], d)).toBe(7 * M)
    // pagando o g1 agora, falta so 1 goleiro (o g2)
    expect(reservaDoElenco(semGoleiro, [d[0]], d)).toBe(4 * M)
    // elenco completo: nada a guardar
    expect(reservaDoElenco([...MINIMOS, ...atacantes(5)], [], d)).toBe(0)
    // 17 com os minimos: 1 vaga livre pelo mais barato de qualquer posicao
    expect(reservaDoElenco([...MINIMOS, ...atacantes(4)], [], d)).toBe(1 * M)
    // faltando jogadores da posicao, cada vaga vale o menor preco da escala
    expect(reservaDoElenco([...MINIMOS.slice(5), ...atacantes(8)], [], d)).toBe(7 * M + 3 * PRECO_RESERVA_FALTANDO)
    expect(PRECO_RESERVA_FALTANDO).toBe(precoBasePorOvr(50))
  })

  it('com $ 70M e elenco vazio da para um craque de $ 45M se o resto couber', () => {
    const baratos = disp(20, 1_200_000)
    const craque = { id: 'craque', preco: 45 * M, posicao: 'ATA' as const }
    expect(cabeNoCaixa(70 * M, [], 45 * M, [craque], baratos)).toBe(true) // 45 + 17 x 1,2 = 65,4
    expect(cabeNoCaixa(70 * M, [], 50 * M, [{ ...craque, preco: 50 * M }], baratos)).toBe(false) // 50 + 20,4 = 70,4
  })

  it('marcacao soma todos os marcados (pior caso: compra todos)', () => {
    const baratos = disp(20, 1 * M)
    const marcados = [{ id: 'x', preco: 30 * M, posicao: 'MEI' as const }]
    expect(podeMarcar(70 * M, [], marcados, { id: 'y', preco: 20 * M, posicao: 'ATA' }, baratos)).toBe(true) // 50 + 16
    expect(podeMarcar(70 * M, [], marcados, { id: 'y', preco: 25 * M, posicao: 'ATA' }, baratos)).toBe(false) // 55 + 16
    // remarcar o mesmo jogador nao conta duas vezes
    expect(podeMarcar(70 * M, [], marcados, { id: 'x', preco: 30 * M, posicao: 'MEI' }, baratos)).toBe(true)
  })

  it('o testador da vitrine responde igual a podeMarcar para cada jogador (pode e nao pode)', () => {
    const vitrine = [...disp(30, 1 * M), ...disp(10, 9 * M).map((d) => ({ ...d, id: `caro-${d.id}` })), { id: 'craque', preco: 45 * M, posicao: 'ATA' as const }]
    const marcados = [{ id: 'craque', preco: 45 * M, posicao: 'ATA' as const }]
    const elenco: Posicao[] = ['ZAG', 'LAT']
    const testa = testadorDeMarcacao(66 * M, elenco, marcados, vitrine)
    const respostas = vitrine.map((j) => testa(j))
    expect(respostas).toEqual(vitrine.map((j) => podeMarcar(66 * M, elenco, marcados, j, vitrine)))
    expect(respostas).toContain(true)
    expect(respostas).toContain(false)
  })

  it('o 4o atacante pode travar se faltar dinheiro para os goleiros', () => {
    const d = [...disp(10, 1 * M).filter((j) => j.posicao !== 'GOL'), { id: 'g1', preco: 8 * M, posicao: 'GOL' as const }, { id: 'g2', preco: 8 * M, posicao: 'GOL' as const }]
    const elenco: Posicao[] = MINIMOS.slice(2) // 11, sem goleiro
    const atacante = { id: 'ata', preco: 4 * M, posicao: 'ATA' as const }
    // 4 + goleiros 16 + 4 vagas livres x 1 = 24
    expect(podeMarcar(24 * M, elenco, [], atacante, d)).toBe(true)
    expect(podeMarcar(23 * M, elenco, [], atacante, d)).toBe(false)
    // o goleiro custa o dobro, mas cabe com menos caixa porque ele mesmo cumpre um minimo: 8 + 8 + 5 x 1
    expect(podeMarcar(21 * M, elenco, [], { id: 'g1', preco: 8 * M, posicao: 'GOL' }, d)).toBe(true)
    expect(podeMarcar(20 * M, elenco, [], { id: 'g1', preco: 8 * M, posicao: 'GOL' }, d)).toBe(false)
  })

  it('lance respeita a reserva do resto do elenco', () => {
    const baratos = disp(20, 1 * M)
    const j = { id: 'j', preco: 5 * M, posicao: 'ATA' as const }
    expect(podeDarLance(20 * M, [...MINIMOS, ...atacantes(4)], 20 * M, j, baratos)).toBe(true) // ultima vaga
    expect(podeDarLance(20 * M, [...MINIMOS, ...atacantes(3)], 20 * M, j, baratos)).toBe(false) // falta 1 depois
    expect(podeDarLance(20 * M, [...MINIMOS, ...atacantes(5)], 20 * M, j, baratos)).toBe(true)
    expect(ELENCO_MINIMO).toBe(18)
  })
})

describe('lance automatico', () => {
  const base = 10 * M
  it('o maior teto vence pelo incremento minimo e para quando ninguem mais pode cobrir', () => {
    const lances = resolverLancesAutomaticos(
      { lanceAtual: base, liderClubeId: null },
      base,
      [
        { clubeId: 'A', teto: 11 * M, arquetipo: null, definidoEm: 1 },
        { clubeId: 'B', teto: 12 * M, arquetipo: null, definidoEm: 2 },
      ],
      () => true,
    )
    // B abre (maior teto), A cobre 10,5, B vai a 11 e A (teto 11) nao pode passar de 11,5
    expect(lances).toEqual([
      { clubeId: 'B', valor: 10 * M },
      { clubeId: 'A', valor: 10_500_000 },
      { clubeId: 'B', valor: 11 * M },
    ])
  })

  it('nao cobre o proprio lance, respeita a trava e, no empate, quem definiu antes cobre primeiro', () => {
    expect(resolverLancesAutomaticos({ lanceAtual: 12 * M, liderClubeId: 'A' }, base, [{ clubeId: 'A', teto: 20 * M, arquetipo: null, definidoEm: 1 }], () => true)).toEqual([])
    expect(
      resolverLancesAutomaticos({ lanceAtual: 12 * M, liderClubeId: 'H' }, base, [{ clubeId: 'A', teto: 20 * M, arquetipo: null, definidoEm: 1 }], (_, v) => v <= 12 * M),
    ).toEqual([])
    const empate = resolverLancesAutomaticos(
      { lanceAtual: 12 * M, liderClubeId: 'H' },
      base,
      [
        { clubeId: 'B', teto: 13 * M, arquetipo: null, definidoEm: 5 },
        { clubeId: 'A', teto: 13 * M, arquetipo: null, definidoEm: 9 },
      ],
      () => true,
    )
    expect(empate.at(0)).toEqual({ clubeId: 'B', valor: 12_500_000 })
    expect(empate.at(-1)?.valor).toBeLessThanOrEqual(13 * M)
  })

  it('teto arredondado em $ 50 mil e precisa cobrir o proximo lance', () => {
    expect(arredondarTeto(12_345_678)).toBe(12_300_000)
    expect(arredondarTeto(-5)).toBe(0)
    expect(tetoAutomaticoValido({ status: 'fila', lanceAtual: base, liderClubeId: null }, base, base)).toBe(true)
    expect(tetoAutomaticoValido({ status: 'fila', lanceAtual: base, liderClubeId: null }, base, base - 50_000)).toBe(false)
    expect(tetoAutomaticoValido({ status: 'ativo', lanceAtual: 12 * M, liderClubeId: 'X' }, base, 12 * M)).toBe(false)
    expect(tetoAutomaticoValido({ status: 'ativo', lanceAtual: 12 * M, liderClubeId: 'X' }, base, 12_050_000)).toBe(true)
  })

  it('o Negociador cobre com $ 0,25M', () => {
    const lances = resolverLancesAutomaticos(
      { lanceAtual: 12 * M, liderClubeId: 'H' },
      base,
      [{ clubeId: 'N', teto: 12_250_000, arquetipo: 'negociador', definidoEm: 1 }],
      () => true,
    )
    expect(lances).toEqual([{ clubeId: 'N', valor: 12_250_000 }])
  })
})

describe('apuracao', () => {
  it('1 interessado compra direto, 2 ou mais vao para a fila (o mais caro primeiro)', () => {
    const precos: Record<string, number> = { j1: 5 * M, j2: 9 * M, j3: 2 * M, j4: 9 * M }
    const a = apurarInteresses(
      [
        { clubeId: 'B', jogadorId: 'j1' },
        { clubeId: 'A', jogadorId: 'j2' },
        { clubeId: 'B', jogadorId: 'j2' },
        { clubeId: 'A', jogadorId: 'j3' },
        { clubeId: 'C', jogadorId: 'j4' },
        { clubeId: 'A', jogadorId: 'j4' },
        { clubeId: 'A', jogadorId: 'j3' },
      ],
      (id) => precos[id],
    )
    expect(a.diretas).toEqual([
      { jogadorId: 'j1', clubeId: 'B' },
      { jogadorId: 'j3', clubeId: 'A' },
    ])
    expect(a.disputas).toEqual([
      { jogadorId: 'j2', interessados: ['A', 'B'] },
      { jogadorId: 'j4', interessados: ['A', 'C'] },
    ])
  })

  it('sem interesse: nada acontece', () => {
    expect(apurarInteresses([], () => 0)).toEqual({ diretas: [], disputas: [] })
  })
})

describe('fim da rodada e do Mercado', () => {
  it('a rodada fecha cedo quando todos que ainda compram confirmaram', () => {
    const h = [
      { clubeId: 'A', encerrou: false },
      { clubeId: 'B', encerrou: true },
    ]
    expect(todosConfirmaram(h, new Set(['A']))).toBe(true)
    expect(todosConfirmaram(h, new Set())).toBe(false)
  })

  it('o Mercado so fecha com todos completos, e encerrados ou numa rodada sem interesse', () => {
    expect(mercadoPodeFechar([{ completo: true, encerrou: true }, { completo: true, encerrou: true }], false)).toBe(true)
    expect(mercadoPodeFechar([{ completo: true, encerrou: false }, { completo: true, encerrou: true }], false)).toBe(false)
    expect(mercadoPodeFechar([{ completo: true, encerrou: false }, { completo: true, encerrou: false }], true)).toBe(true)
    expect(mercadoPodeFechar([{ completo: false, encerrou: false }], true)).toBe(false)
  })

  it('com o Mercado pausado o relogio fica parado', () => {
    const agora = Date.parse('2026-12-16T12:00:30Z')
    expect(segundosRestantes('2026-12-16T12:01:00Z', agora, '2026-12-16T12:00:10Z')).toBe(50)
    expect(segundosRestantes('2026-12-16T12:01:00Z', agora, null)).toBe(30)
  })
})

describe('completar elencos', () => {
  const j = (id: string, posicao: JogadorParaCompletar['posicao'], overall: number): JogadorParaCompletar => ({
    id,
    posicao,
    overall,
    precoBase: precoBasePorOvr(overall),
  })

  it('posicao que mais falta segue a composicao 2-4-3-3-3-3', () => {
    expect(posicaoQueMaisFalta({})).toBe('ZAG')
    expect(posicaoQueMaisFalta({ ZAG: 4 })).toBe('LAT')
    expect(posicaoQueMaisFalta({ GOL: 2, ZAG: 4, LAT: 3, VOL: 3, MEI: 3, ATA: 3 })).toBeNull()
  })

  it('IA pega o melhor OVR da posicao que mais falta; o Completar pega o mais barato', () => {
    const elenco = Array.from({ length: 17 }, () => ({ posicao: 'ATA' as const }))
    const livres = [j('g1', 'GOL', 60), j('g2', 'GOL', 70), j('z1', 'ZAG', 80)]
    expect(escolherParaCompletar(elenco, livres, 'melhor').map((x) => x.id)).toEqual(['z1'])
    const semZag = Array.from({ length: 17 }, (_, i) => ({ posicao: (i < 4 ? 'ZAG' : 'ATA') as 'ZAG' | 'ATA' }))
    // falta LAT, VOL e MEI (3) antes de GOL (2), mas sem ninguem livre nelas vai o goleiro
    expect(escolherParaCompletar(semZag, livres, 'melhor').map((x) => x.id)).toEqual(['g2'])
    // o Completar passa dos 18 para cumprir os minimos (os 2 goleiros), mas nao leva zagueiro sobrando
    expect(escolherParaCompletar(semZag, livres, 'barato').map((x) => x.id)).toEqual(['g1', 'g2'])
  })

  it('o Completar cumpre todos os minimos pelo mais barato, mesmo com 18 ou mais', () => {
    const elenco = Array.from({ length: 20 }, () => ({ posicao: 'ATA' as const }))
    const livres = (['GOL', 'ZAG', 'LAT', 'VOL', 'MEI'] as const).flatMap((p) => [j(`${p}caro`, p, 80), j(`${p}a`, p, 55), j(`${p}b`, p, 56), j(`${p}c`, p, 57)])
    const ids = escolherParaCompletar(elenco, livres, 'barato').map((x) => x.id)
    expect(ids).toHaveLength(11)
    expect(ids).not.toContain('GOLcaro')
    expect(ids.filter((id) => id.startsWith('ZAG'))).toEqual(['ZAGa', 'ZAGb', 'ZAGc'])
    expect(elencoCompleto([...elenco.map((x) => x.posicao), ...escolherParaCompletar(elenco, livres, 'barato').map((x) => x.posicao)])).toBe(true)
  })

  it('para nos 18 e aceita posicao qualquer quando a que falta acabou', () => {
    const livres = Array.from({ length: 30 }, (_, i) => j(`a${String(i).padStart(2, '0')}`, 'ATA', 60 + (i % 7)))
    const escolhidos = escolherParaCompletar([], livres, 'melhor')
    expect(escolhidos).toHaveLength(ELENCO_MINIMO)
    expect(escolhidos[0].overall).toBe(66)
  })

  it('IA completa na ordem Serie A -> C e o mais forte escolhe antes', () => {
    const livres = [j('craque', 'ZAG', 85), j('bom', 'ZAG', 75), j('ok', 'ZAG', 65)]
    const cheio = Array.from({ length: 17 }, () => ({ posicao: 'ATA' as const }))
    const destino = completarElencosIA(
      [
        { id: 'C1', divisao: 'C', vaga: 1, elenco: cheio },
        { id: 'A2', divisao: 'A', vaga: 2, elenco: cheio },
        { id: 'A1', divisao: 'A', vaga: 1, elenco: cheio },
        { id: 'B1', divisao: 'B', vaga: 1, elenco: Array.from({ length: 18 }, () => ({ posicao: 'ATA' as const })) },
      ],
      livres,
    )
    expect(Object.fromEntries(destino)).toEqual({ craque: 'A1', bom: 'A2', ok: 'C1' })
  })
})

describe('relogio do servidor', () => {
  it('conta para cima e nunca fica negativo', () => {
    const agora = Date.parse('2026-12-16T12:00:00Z')
    expect(segundosRestantes('2026-12-16T12:00:07.200Z', agora)).toBe(8)
    expect(segundosRestantes('2026-12-16T11:59:00Z', agora)).toBe(0)
    expect(segundosRestantes(null, agora)).toBe(0)
  })
})

describe('largada do Mercado', () => {
  it('so abre com tecnicos e todas as Forjas prontas', () => {
    expect(situacaoLargada([{ nome: 'IA', donoId: null, forjaConcluida: false }])).toMatchObject({ pode: false, pendentes: [] })
    expect(
      situacaoLargada([
        { nome: 'Bia FC', donoId: 'b', forjaConcluida: true },
        { nome: 'Edu FC', donoId: 'e', forjaConcluida: false },
      ]),
    ).toEqual({ pode: false, motivo: 'Todos os técnicos precisam terminar a Forja do Clube antes de abrir o Mercado.', pendentes: ['Edu FC'] })
    expect(situacaoLargada([{ nome: 'Bia FC', donoId: 'b', forjaConcluida: true }])).toEqual({ pode: true, motivo: null, pendentes: [] })
  })
})

describe('vitrine do Mercado', () => {
  const lista = [
    { id: 'j1', nome: 'Léo Jardim', posicao: 'GOL' as const, overall: 80, precoBase: 18_000_000, clubeId: 'vasco' },
    { id: 'j2', nome: 'Leonardo', posicao: 'ATA' as const, overall: 70, precoBase: 6_000_000, clubeId: null },
    { id: 'j3', nome: 'Bruno', posicao: 'ATA' as const, overall: 70, precoBase: 6_500_000, clubeId: 'remo' },
    { id: 'j0', nome: 'Caio', posicao: 'ZAG' as const, overall: 70, precoBase: 6_500_000, clubeId: 'remo' },
  ]
  const divisao = (id: string) => (id === 'vasco' ? 'A' : id === 'remo' ? 'B' : null)

  it('filtra por posicao, origem e nome sem acento', () => {
    expect(filtrarVitrine(lista, { ...FILTRO_VITRINE_PADRAO, posicoes: ['ATA'] }, divisao).map((j) => j.id)).toEqual(['j3', 'j2'])
    expect(filtrarVitrine(lista, { ...FILTRO_VITRINE_PADRAO, posicoes: ['ATA', 'GOL'] }, divisao).map((j) => j.id)).toEqual(['j1', 'j3', 'j2'])
    expect(filtrarVitrine(lista, { ...FILTRO_VITRINE_PADRAO, origem: 'livres' }, divisao).map((j) => j.id)).toEqual(['j2'])
    expect(filtrarVitrine(lista, { ...FILTRO_VITRINE_PADRAO, origem: 'A' }, divisao).map((j) => j.id)).toEqual(['j1'])
    expect(filtrarVitrine(lista, { ...FILTRO_VITRINE_PADRAO, origem: 'C' }, divisao)).toEqual([])
    expect(filtrarVitrine(lista, { ...FILTRO_VITRINE_PADRAO, busca: '  LEO ' }, divisao).map((j) => j.id)).toEqual(['j1', 'j2'])
  })

  it('filtra por faixa de OVR, faixa de preco e por quem cabe no caixa (pode e nao pode)', () => {
    const ids = (f: Partial<typeof FILTRO_VITRINE_PADRAO>, cabe?: (j: (typeof lista)[number]) => boolean) =>
      filtrarVitrine(lista, { ...FILTRO_VITRINE_PADRAO, ...f }, divisao, new Set(), new Set(), cabe).map((j) => j.id)
    expect(ids({ ovrMin: 75 })).toEqual(['j1'])
    expect(ids({ ovrMax: 70 })).toEqual(['j0', 'j3', 'j2'])
    expect(ids({ ovrMin: 71, ovrMax: 79 })).toEqual([])
    expect(ids({ precoMax: 6_000_000 })).toEqual(['j2'])
    expect(ids({ precoMin: 6_500_000, precoMax: 6_500_000 })).toEqual(['j0', 'j3'])
    const soBaratos = (j: (typeof lista)[number]) => j.precoBase < 10_000_000
    expect(ids({ soQueCabe: true }, soBaratos)).toEqual(['j0', 'j3', 'j2'])
    expect(ids({ soQueCabe: false }, soBaratos)).toEqual(['j1', 'j0', 'j3', 'j2'])
  })

  it('posicoes se juntam no filtro, TODOS limpa e conta os filtros ligados', () => {
    expect(alternarPosicaoFiltro([], 'ZAG')).toEqual(['ZAG'])
    expect(alternarPosicaoFiltro(['ZAG'], 'LAT')).toEqual(['ZAG', 'LAT'])
    expect(alternarPosicaoFiltro(['ZAG', 'LAT'], 'ZAG')).toEqual(['LAT'])
    expect(alternarPosicaoFiltro(['ZAG', 'LAT'], 'TODOS')).toEqual([])
    expect(filtrosAtivos(FILTRO_VITRINE_PADRAO)).toBe(0)
    expect(filtrosAtivos({ ...FILTRO_VITRINE_PADRAO, ovrMin: 60, precoMax: 5_000_000, posicoes: ['GOL'], soQueCabe: true })).toBe(4)
  })

  it('1a rodada de selecao dura 15 minutos e as outras 5', () => {
    expect(duracaoSelecao(1)).toBe(900)
    expect(duracaoSelecao(2)).toBe(300)
    expect(duracaoSelecao(7)).toBe(300)
  })

  it('ordena com desempate estavel e mostra so os marcados quando pedido', () => {
    expect(filtrarVitrine(lista, FILTRO_VITRINE_PADRAO, divisao).map((j) => j.id)).toEqual(['j1', 'j0', 'j3', 'j2'])
    expect(filtrarVitrine(lista, { ...FILTRO_VITRINE_PADRAO, ordem: 'preco' }, divisao).map((j) => j.id)).toEqual(['j1', 'j0', 'j3', 'j2'])
    expect(filtrarVitrine(lista, { ...FILTRO_VITRINE_PADRAO, ordem: 'barato' }, divisao).map((j) => j.id)).toEqual(['j2', 'j0', 'j3', 'j1'])
    expect(filtrarVitrine(lista, { ...FILTRO_VITRINE_PADRAO, soMarcados: true }, divisao, new Set(['j2'])).map((j) => j.id)).toEqual(['j2'])
    expect(filtrarVitrine(lista, { ...FILTRO_VITRINE_PADRAO, soObservados: true }, divisao, new Set(), new Set(['j1'])).map((j) => j.id)).toEqual(['j1'])
  })

  it('jogador livre veste o uniforme de treino e cada atleta tem sempre o mesmo rosto', () => {
    expect(lerUniforme(UNIFORME_TREINO)).toEqual(UNIFORME_TREINO)
    expect(aparenciaDoJogador('j1')).toEqual(aparenciaDoJogador('j1'))
  })
})

describe('ritmo do Mercado (item 29)', () => {
  it('Normal e igual ao de antes; Rapido e Calmo mudam os tempos', async () => {
    const { temposDoMercado, ritmoMercadoDaLiga, duracaoSelecao, TEMPO_MERCADO } = await import('./mercado')
    expect(temposDoMercado()).toMatchObject({ selecaoPrimeira: TEMPO_MERCADO.selecaoPrimeira, selecao: TEMPO_MERCADO.selecao, leilaoAbertura: TEMPO_MERCADO.leilaoAbertura, leilaoReset: TEMPO_MERCADO.leilaoReset })
    expect(temposDoMercado('rapido')).toMatchObject({ selecaoPrimeira: 480, selecao: 180, leilaoAbertura: 10, leilaoReset: 6 })
    expect(temposDoMercado('calmo')).toMatchObject({ selecaoPrimeira: 1200, selecao: 480, leilaoAbertura: 20, leilaoReset: 12 })
    expect(duracaoSelecao(1, 'calmo')).toBe(1200)
    expect(duracaoSelecao(2, 'rapido')).toBe(180)
    expect(ritmoMercadoDaLiga({ mercado: 'rapido' })).toBe('rapido')
    expect(ritmoMercadoDaLiga({ mercado: 'turbo' })).toBe('normal')
    expect(ritmoMercadoDaLiga(null)).toBe('normal')
  })
})
