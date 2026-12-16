import { describe, expect, it } from 'vitest'
import { ELENCO_MINIMO, precoBasePorOvr } from './economia'
import { lerUniforme } from './uniforme'
import {
  aparenciaDoJogador,
  apurarInteresses,
  FILTRO_VITRINE_PADRAO,
  filtrarVitrine,
  UNIFORME_TREINO,
  cabeNoCaixa,
  completarElencosIA,
  escolherParaCompletar,
  incrementoLance,
  mercadoPodeFechar,
  podeDarLance,
  podeMarcar,
  posicaoQueMaisFalta,
  prazoAposLance,
  precoCompraDireta,
  proximoLance,
  reservaDasVagas,
  segundosRestantes,
  situacaoLargada,
  TEMPO_MERCADO,
  todosConfirmaram,
  type JogadorParaCompletar,
} from './mercado'

const M = 1_000_000
const disp = (n: number, preco: number) => Array.from({ length: n }, (_, i) => ({ id: `d${i}`, preco }))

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

describe('trava anti-falencia', () => {
  it('reserva soma as vagas mais baratas sem contar quem ja esta sendo pago', () => {
    const d = [
      { id: 'a', preco: 1 * M },
      { id: 'b', preco: 2 * M },
      { id: 'c', preco: 3 * M },
    ]
    expect(reservaDasVagas(2, d)).toBe(3 * M)
    expect(reservaDasVagas(2, d, new Set(['a']))).toBe(5 * M)
    expect(reservaDasVagas(0, d)).toBe(0)
    // faltando jogadores, usa o menor preco da escala
    expect(reservaDasVagas(4, d)).toBe(6 * M + precoBasePorOvr(50))
  })

  it('com $ 70M e elenco vazio da para um craque de $ 45M se o resto couber', () => {
    const baratos = disp(40, 1_200_000)
    expect(cabeNoCaixa(70 * M, 0, 45 * M, ['craque'], baratos)).toBe(true) // 45 + 17 x 1,2 = 65,4
    expect(cabeNoCaixa(70 * M, 0, 50 * M, ['craque'], baratos)).toBe(false) // 50 + 20,4 = 70,4
  })

  it('marcacao soma todos os marcados (pior caso: compra todos)', () => {
    const baratos = disp(40, 1 * M)
    const marcados = [{ id: 'x', preco: 30 * M }]
    expect(podeMarcar(70 * M, 0, marcados, { id: 'y', preco: 20 * M }, baratos)).toBe(true) // 50 + 16
    expect(podeMarcar(70 * M, 0, marcados, { id: 'y', preco: 25 * M }, baratos)).toBe(false) // 55 + 16
    // remarcar o mesmo jogador nao conta duas vezes
    expect(podeMarcar(70 * M, 0, marcados, { id: 'x', preco: 30 * M }, baratos)).toBe(true)
  })

  it('lance respeita a reserva do resto do elenco', () => {
    const baratos = disp(40, 1 * M)
    expect(podeDarLance(20 * M, 17, 20 * M, 'j', baratos)).toBe(true) // ultima vaga
    expect(podeDarLance(20 * M, 16, 20 * M, 'j', baratos)).toBe(false) // falta 1 depois
    expect(podeDarLance(20 * M, ELENCO_MINIMO, 20 * M, 'j', baratos)).toBe(true)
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

  it('o Mercado so fecha com todos em 18+, e encerrados ou numa rodada sem interesse', () => {
    expect(mercadoPodeFechar([{ elenco: 18, encerrou: true }, { elenco: 20, encerrou: true }], false)).toBe(true)
    expect(mercadoPodeFechar([{ elenco: 18, encerrou: false }, { elenco: 20, encerrou: true }], false)).toBe(false)
    expect(mercadoPodeFechar([{ elenco: 18, encerrou: false }, { elenco: 20, encerrou: false }], true)).toBe(true)
    expect(mercadoPodeFechar([{ elenco: 17, encerrou: false }], true)).toBe(false)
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
    expect(escolherParaCompletar(semZag, livres, 'barato').map((x) => x.id)).toEqual(['g1'])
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
    expect(filtrarVitrine(lista, { ...FILTRO_VITRINE_PADRAO, posicao: 'ATA' }, divisao).map((j) => j.id)).toEqual(['j3', 'j2'])
    expect(filtrarVitrine(lista, { ...FILTRO_VITRINE_PADRAO, origem: 'livres' }, divisao).map((j) => j.id)).toEqual(['j2'])
    expect(filtrarVitrine(lista, { ...FILTRO_VITRINE_PADRAO, origem: 'A' }, divisao).map((j) => j.id)).toEqual(['j1'])
    expect(filtrarVitrine(lista, { ...FILTRO_VITRINE_PADRAO, origem: 'C' }, divisao)).toEqual([])
    expect(filtrarVitrine(lista, { ...FILTRO_VITRINE_PADRAO, busca: '  LEO ' }, divisao).map((j) => j.id)).toEqual(['j1', 'j2'])
  })

  it('ordena com desempate estavel e mostra so os marcados quando pedido', () => {
    expect(filtrarVitrine(lista, FILTRO_VITRINE_PADRAO, divisao).map((j) => j.id)).toEqual(['j1', 'j0', 'j3', 'j2'])
    expect(filtrarVitrine(lista, { ...FILTRO_VITRINE_PADRAO, ordem: 'preco' }, divisao).map((j) => j.id)).toEqual(['j1', 'j0', 'j3', 'j2'])
    expect(filtrarVitrine(lista, { ...FILTRO_VITRINE_PADRAO, soMarcados: true }, divisao, new Set(['j2'])).map((j) => j.id)).toEqual(['j2'])
  })

  it('jogador livre veste o uniforme de treino e cada atleta tem sempre o mesmo rosto', () => {
    expect(lerUniforme(UNIFORME_TREINO)).toEqual(UNIFORME_TREINO)
    expect(aparenciaDoJogador('j1')).toEqual(aparenciaDoJogador('j1'))
  })
})
