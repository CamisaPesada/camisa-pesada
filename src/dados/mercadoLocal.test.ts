// Mesmo roteiro e mesmos numeros de testes/banco/teste_mercado.sql: o modo local tem que
// se comportar igual as funcoes do banco.
import { describe, expect, it } from 'vitest'
import type { Clube, Jogador, Liga, Posicao } from '../tipos/dominio'
import {
  abrirMercado,
  avancarMercado,
  comecarSemQuemFalta,
  completarEEncerrar,
  confirmarAlvos,
  darLance,
  definirLanceAutomatico,
  encerrarCompras,
  estadoMercado,
  marcarInteresse,
  marcarPronto,
  pausarMercado,
  retomarMercado,
  type BaseMercadoLocal,
} from './mercadoLocal'

const M = 1_000_000
const POS: Posicao[] = ['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'ATA']
const T0 = Date.parse('2026-12-16T12:00:00Z')

function clube(id: string, divisao: Clube['divisao'], vaga: number, donoId: string | null): Clube {
  return {
    id, ligaId: 'L', donoId, donoApelido: null, ehIa: donoId === null, divisao, vaga, realId: null, forcaReal: null,
    nome: id, sigla: id, estado: 'SP', cidade: 'Campinas', lat: 0, lng: 0, fundacao: 2026, lema: '', nomeEstadio: '',
    escudo: { versao: 2, pixels: '' }, uniformeTitular: {} as Clube['uniformeTitular'], uniformeReserva: {} as Clube['uniformeReserva'],
    arquetipo: null, forjaConcluida: true, identidadeEditadaTemporada: null, receitaEscudo: null,
    estadio: { arquibancada: 1, gramado: 1, ct: 1, iluminacao: 1 }, caixa: donoId ? 70 * M : 0, moral: 70, entrosamento: 30,
    formacao: '4-4-2', postura: 'equilibrado', mantoSagrado: false, pressaoArquibancada: false, rituaisUsados: [], encerrouCompras: false,
  obra: null, emprestimo: null, rodadasNoVermelho: 0,
  }
}

function jogador(id: string, clubeId: string | null, posicao: Posicao, overall: number, precoBase: number): Jogador {
  return {
    id, ligaId: 'L', clubeId, realId: null, nome: id, posicao, overall, potencial: overall, idade: 25, tracos: [],
    precoBase, salario: 0, valorMercado: precoBase, origem: 'importado',
  }
}

function montar(): BaseMercadoLocal {
  const liga: Liga = {
    id: 'L', codigo: 'MER234', nome: 'Liga', criadorId: 'fabi', formato: 'turno_unico', modo: 'carreira',
    copa: null,
    orcamentoInicial: 70 * M,
    status: 'lobby', temporadaAtual: 1, rodadaAtual: 0, seed: 9, criadoEm: '',
  }
  const jogadores: Jogador[] = []
  for (let g = 1; g <= 60; g++) jogadores.push(jogador(`livre-${String(g).padStart(2, '0')}`, null, POS[g % 6], 50, 900_000))
  jogadores.push(jogador('meia-um', null, 'MEI', 70, 6 * M), jogador('meia-dois', null, 'MEI', 70, 6 * M))
  for (let g = 1; g <= 17; g++) jogadores.push(jogador(`ia-${String(g).padStart(2, '0')}`, 'MIA', POS[g % 6], 60, 2_500_000))
  jogadores.push(jogador('craque', 'MIA', 'ATA', 88, 45 * M))
  return {
    ligas: [liga],
    clubes: [clube('FAB', 'C', 1, 'fabi'), clube('GIL', 'C', 2, 'gil'), clube('MCC', 'C', 3, null), clube('MIA', 'A', 1, null)],
    jogadores,
  }
}

const c = (b: BaseMercadoLocal, id: string) => b.clubes.find((x) => x.id === id)!
const j = (b: BaseMercadoLocal, id: string) => b.jogadores.find((x) => x.id === id)!
const elenco = (b: BaseMercadoLocal, id: string) => b.jogadores.filter((x) => x.clubeId === id)

describe('Mercado no modo local (mesmo roteiro do banco)', () => {
  it('Sala, pausa, apuracao, leilao com lance automatico, Negociador e fechamento com a IA completando', () => {
    const b = montar()
    c(b, 'FAB').forjaConcluida = false
    expect(() => abrirMercado(b, 'L', 'gil', T0)).toThrow('Só o criador')
    expect(() => abrirMercado(b, 'L', 'fabi', T0)).toThrow('terminar a Forja')
    c(b, 'FAB').forjaConcluida = true
    abrirMercado(b, 'L', 'fabi', T0)
    expect(b.ligas[0].status).toBe('mercado')
    expect(estadoMercado(b, 'L', 'fabi', T0).rodada).toMatchObject({ numero: 1, status: 'espera', terminaEm: null })

    // Sala do Mercado
    expect(() => marcarInteresse(b, 'craque', true, 'fabi', T0)).toThrow('ainda não começou')
    expect(() => pausarMercado(b, 'L', 'fabi', T0)).toThrow('ainda não começou')
    expect(() => comecarSemQuemFalta(b, 'L', 'fabi', T0)).toThrow('Estou pronto')
    expect(() => comecarSemQuemFalta(b, 'L', 'gil', T0)).toThrow('Só o criador')
    marcarPronto(b, 'L', true, 'gil', T0)
    marcarPronto(b, 'L', false, 'gil', T0)
    expect(estadoMercado(b, 'L', 'fabi', T0).confirmados).toEqual([])
    marcarPronto(b, 'L', true, 'fabi', T0)
    expect(estadoMercado(b, 'L', 'fabi', T0).confirmados).toEqual(['FAB'])
    expect(() => comecarSemQuemFalta(b, 'L', 'fabi', T0 + 59_000)).toThrow('1 minuto')
    comecarSemQuemFalta(b, 'L', 'fabi', T0 + 61_000)
    const S = T0 + 64_000 // fim da contagem 3, 2, 1
    expect(estadoMercado(b, 'L', 'fabi', S).rodada).toMatchObject({
      status: 'selecao',
      comecaEm: '2026-12-16T12:01:04.000Z',
      terminaEm: '2026-12-16T12:16:04.000Z', // 1a rodada: 15 minutos
    })
    expect(estadoMercado(b, 'L', 'fabi', S).confirmados).toEqual([])
    expect(() => marcarInteresse(b, 'craque', true, 'fabi', S - 1000)).toThrow('ainda não começou')
    expect(() => marcarPronto(b, 'L', true, 'gil', S)).toThrow('Sala do Mercado já fechou')

    // trava anti-falencia na marcacao (com os minimos por posicao)
    marcarInteresse(b, 'craque', true, 'fabi', S)
    marcarInteresse(b, 'meia-um', true, 'fabi', S)
    expect(() => marcarInteresse(b, 'meia-dois', true, 'fabi', S)).toThrow('Trava anti-falência')
    marcarInteresse(b, 'meia-um', false, 'fabi', S)
    marcarInteresse(b, 'craque', true, 'gil', S)
    marcarInteresse(b, 'meia-um', true, 'gil', S)
    expect(estadoMercado(b, 'L', 'gil', S).meusInteresses.sort()).toEqual(['craque', 'meia-um'])
    expect(estadoMercado(b, 'L', 'fabi', S).meusInteresses).toEqual(['craque'])

    // pausa: ninguem marca, o prazo vencido nao fecha e o tempo que faltava volta igual
    expect(() => retomarMercado(b, 'L', 'fabi', S)).toThrow('não está pausado')
    pausarMercado(b, 'L', 'fabi', S + 10_000)
    expect(() => pausarMercado(b, 'L', 'fabi', S + 10_000)).toThrow('já está pausado')
    expect(() => retomarMercado(b, 'L', 'gil', S + 10_000)).toThrow('Só o criador')
    expect(() => marcarInteresse(b, 'livre-01', true, 'gil', S + 10_000)).toThrow('pausado')
    avancarMercado(b, 'L', S + 400_000)
    expect(estadoMercado(b, 'L', 'fabi', S + 400_000).rodada?.status).toBe('selecao')
    retomarMercado(b, 'L', 'fabi', S + 70_000)
    // 60 s pausado: o prazo anda 60 s
    expect(estadoMercado(b, 'L', 'fabi', S + 70_000).rodada).toMatchObject({ pausadaEm: null, terminaEm: '2026-12-16T12:17:04.000Z' })

    // nada avanca antes do tempo e sem todos confirmarem
    const R = S + 71_000
    avancarMercado(b, 'L', R)
    confirmarAlvos(b, 'L', 'fabi', R)
    expect(estadoMercado(b, 'L', 'fabi', R).rodada?.status).toBe('selecao')
    expect(() => marcarInteresse(b, 'meia-dois', true, 'fabi', R)).toThrow('já confirmou')

    // todos confirmaram: compra direta e leilao aberto pelo Preco Base
    confirmarAlvos(b, 'L', 'gil', R + 1000)
    expect(j(b, 'meia-um').clubeId).toBe('GIL')
    expect(c(b, 'GIL').caixa).toBe(64 * M)
    const [leilao] = estadoMercado(b, 'L', 'fabi', R + 1000).leiloes
    expect(leilao).toMatchObject({ status: 'ativo', liderClubeId: null, lanceAtual: 45 * M })
    expect(Date.parse(leilao.terminaEm ?? '')).toBe(R + 1000 + 15_000)

    // lances
    expect(() => darLance(b, leilao.id, 46 * M, 'fabi', R + 2000)).toThrow('cobriu antes')
    darLance(b, leilao.id, 45 * M, 'fabi', R + 2000)
    expect(() => darLance(b, leilao.id, 45_500_000, 'fabi', R + 2000)).toThrow('já está ganhando')
    darLance(b, leilao.id, 45_500_000, 'gil', R + 12_000)
    expect(Date.parse(leilao.terminaEm ?? '')).toBe(R + 20_000)

    // lance automatico: teto secreto, cobre pelo incremento minimo
    expect(() => definirLanceAutomatico(b, leilao.id, 45_500_000, 'fabi', R + 13_000)).toThrow('maior que o lance atual')
    definirLanceAutomatico(b, leilao.id, 46_500_000, 'fabi', R + 13_000)
    expect(leilao).toMatchObject({ lanceAtual: 46 * M, liderClubeId: 'FAB' })
    expect(Date.parse(leilao.terminaEm ?? '')).toBe(R + 21_000)
    const estadoFabi = estadoMercado(b, 'L', 'fabi', R + 13_000)
    expect(estadoFabi.lances[0]).toMatchObject({ clubeId: 'FAB', valor: 46 * M, automatico: true })
    expect(estadoFabi.meusAutomaticos).toEqual({ [leilao.id]: 46_500_000 })
    expect(estadoMercado(b, 'L', 'gil', R + 13_000).meusAutomaticos).toEqual({})
    definirLanceAutomatico(b, leilao.id, 46_400_000, 'gil', R + 13_000)
    expect(estadoMercado(b, 'L', 'gil', R + 13_000).lances).toHaveLength(3)
    pausarMercado(b, 'L', 'fabi', R + 14_000)
    expect(() => darLance(b, leilao.id, 46_500_000, 'gil', R + 14_000)).toThrow('pausado')
    retomarMercado(b, 'L', 'fabi', R + 14_000)
    avancarMercado(b, 'L', R + 20_000)
    expect(leilao.status).toBe('ativo')

    // martelo
    avancarMercado(b, 'L', R + 21_000)
    expect(j(b, 'craque').clubeId).toBe('FAB')
    expect(c(b, 'FAB').caixa).toBe(24 * M)
    expect(c(b, 'MIA').caixa).toBe(46 * M)
    expect(c(b, 'GIL').caixa).toBe(64 * M)
    expect(estadoMercado(b, 'L', 'fabi', R + 21_000).rodada).toMatchObject({ numero: 2, status: 'selecao' })
    // da 2a rodada em diante, 5 minutos
    expect(Date.parse(estadoMercado(b, 'L', 'fabi', R + 21_000).rodada?.terminaEm ?? '')).toBe(R + 21_000 + 300_000)
    expect(() => encerrarCompras(b, 'L', 'fabi', R + 21_000)).toThrow('18 jogadores ou mais')

    // Negociador
    c(b, 'FAB').arquetipo = 'negociador'
    marcarInteresse(b, 'meia-dois', true, 'fabi', R + 22_000)
    confirmarAlvos(b, 'L', 'fabi', R + 22_000)
    confirmarAlvos(b, 'L', 'gil', R + 22_000)
    expect(c(b, 'FAB').caixa).toBe(18_300_000)
    expect(estadoMercado(b, 'L', 'fabi', R + 22_000).rodada?.numero).toBe(3)

    // completar e encerrar: minimos por posicao primeiro
    expect(() => completarEEncerrar(b, 'L', 'gil')).toThrow('Só o criador')
    completarEEncerrar(b, 'L', 'fabi')
    expect(b.ligas[0].status).toBe('temporada')
    expect(elenco(b, 'FAB')).toHaveLength(18)
    expect(elenco(b, 'GIL')).toHaveLength(18)
    expect(c(b, 'FAB').caixa).toBe(18_300_000 - 16 * 900_000)
    expect(elenco(b, 'MIA')).toHaveLength(18)
    expect(elenco(b, 'FAB').filter((x) => x.posicao === 'GOL')).toHaveLength(2)
    expect(elenco(b, 'FAB').filter((x) => x.posicao === 'ZAG').length).toBeGreaterThanOrEqual(3)
    expect(() => marcarInteresse(b, 'livre-60', true, 'fabi', R + 23_000)).toThrow('já fechou')
  })

  it('sem lance em 15s o jogador volta; com todos completos, uma rodada sem interesse fecha o Mercado', () => {
    const b = montar()
    abrirMercado(b, 'L', 'fabi', T0)
    // todos prontos: a rodada comeca sozinha depois da contagem
    marcarPronto(b, 'L', true, 'fabi', T0)
    marcarPronto(b, 'L', true, 'gil', T0)
    const S = T0 + 3000
    marcarInteresse(b, 'craque', true, 'fabi', S)
    marcarInteresse(b, 'craque', true, 'gil', S)
    // os 15 minutos da 1a rodada acabam sem confirmacao: apura do mesmo jeito
    avancarMercado(b, 'L', S + 900_000)
    avancarMercado(b, 'L', S + 915_000)
    expect(j(b, 'craque').clubeId).toBe('MIA')
    const r2 = estadoMercado(b, 'L', 'fabi', S + 915_000).rodada
    expect(r2?.numero).toBe(2)

    // os dois compram 18 livres cada (3 por posicao, compra direta), depois uma rodada vazia fecha
    const livres = b.jogadores.filter((x) => x.clubeId === null && x.precoBase === 900_000)
    livres.slice(0, 18).forEach((x) => marcarInteresse(b, x.id, true, 'fabi', S + 916_000))
    livres.slice(18, 36).forEach((x) => marcarInteresse(b, x.id, true, 'gil', S + 916_000))
    confirmarAlvos(b, 'L', 'fabi', S + 916_000)
    confirmarAlvos(b, 'L', 'gil', S + 916_000)
    expect(elenco(b, 'FAB')).toHaveLength(18)
    expect(b.ligas[0].status).toBe('mercado')
    encerrarCompras(b, 'L', 'fabi', S + 917_000)
    expect(b.ligas[0].status).toBe('mercado')
    avancarMercado(b, 'L', S + 917_000 + 300_000)
    expect(b.ligas[0].status).toBe('temporada')
    // a IA da Serie C (sem elenco) foi completada com os livres que sobraram
    expect(elenco(b, 'MCC')).toHaveLength(18)
  })

  it('18 jogadores sem os minimos nao encerram as compras', () => {
    const b = montar()
    abrirMercado(b, 'L', 'fabi', T0)
    for (const x of b.jogadores.filter((y) => y.clubeId === null && y.posicao !== 'GOL').slice(0, 18)) x.clubeId = 'FAB'
    expect(elenco(b, 'FAB')).toHaveLength(18)
    expect(() => encerrarCompras(b, 'L', 'fabi', T0)).toThrow('mínimos por posição')
  })
})
