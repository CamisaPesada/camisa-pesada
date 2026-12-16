// Mesmo roteiro e mesmos numeros de testes/banco/teste_mercado.sql: o modo local tem que
// se comportar igual as funcoes do banco.
import { describe, expect, it } from 'vitest'
import type { Clube, Jogador, Liga, Posicao } from '../tipos/dominio'
import {
  abrirMercado,
  avancarMercado,
  completarEEncerrar,
  confirmarAlvos,
  darLance,
  encerrarCompras,
  estadoMercado,
  marcarInteresse,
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
    id: 'L', codigo: 'MER234', nome: 'Liga', criadorId: 'fabi', formato: 'turno_unico', orcamentoInicial: 70 * M,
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
  it('abre, apura, leiloa, aplica o Negociador e fecha com a IA completando', () => {
    const b = montar()
    c(b, 'FAB').forjaConcluida = false
    expect(() => abrirMercado(b, 'L', 'gil', T0)).toThrow('Só o criador')
    expect(() => abrirMercado(b, 'L', 'fabi', T0)).toThrow('terminar a Forja')
    c(b, 'FAB').forjaConcluida = true
    abrirMercado(b, 'L', 'fabi', T0)
    expect(b.ligas[0].status).toBe('mercado')
    expect(estadoMercado(b, 'L', 'fabi', T0).rodada).toMatchObject({ numero: 1, status: 'selecao', terminaEm: '2026-12-16T12:05:00.000Z' })

    // trava anti-falencia na marcacao
    marcarInteresse(b, 'craque', true, 'fabi', T0)
    marcarInteresse(b, 'meia-um', true, 'fabi', T0)
    expect(() => marcarInteresse(b, 'meia-dois', true, 'fabi', T0)).toThrow('Trava anti-falência')
    marcarInteresse(b, 'meia-um', false, 'fabi', T0)
    marcarInteresse(b, 'craque', true, 'gil', T0)
    marcarInteresse(b, 'meia-um', true, 'gil', T0)
    expect(estadoMercado(b, 'L', 'gil', T0).meusInteresses.sort()).toEqual(['craque', 'meia-um'])
    expect(estadoMercado(b, 'L', 'fabi', T0).meusInteresses).toEqual(['craque'])

    // nada avanca antes do tempo e sem todos confirmarem
    avancarMercado(b, 'L', T0 + 1000)
    confirmarAlvos(b, 'L', 'fabi', T0 + 1000)
    expect(estadoMercado(b, 'L', 'fabi', T0).rodada?.status).toBe('selecao')
    expect(() => marcarInteresse(b, 'meia-dois', true, 'fabi', T0 + 1000)).toThrow('já confirmou')

    // todos confirmaram: compra direta e leilao aberto pelo Preco Base
    confirmarAlvos(b, 'L', 'gil', T0 + 2000)
    expect(j(b, 'meia-um').clubeId).toBe('GIL')
    expect(c(b, 'GIL').caixa).toBe(64 * M)
    const [leilao] = estadoMercado(b, 'L', 'fabi', T0 + 2000).leiloes
    expect(leilao).toMatchObject({ status: 'ativo', liderClubeId: null, lanceAtual: 45 * M, terminaEm: '2026-12-16T12:00:17.000Z' })

    // lances
    expect(() => darLance(b, leilao.id, 46 * M, 'fabi', T0 + 3000)).toThrow('cobriu antes')
    darLance(b, leilao.id, 45 * M, 'fabi', T0 + 3000)
    expect(() => darLance(b, leilao.id, 45_500_000, 'fabi', T0 + 3000)).toThrow('já está ganhando')
    darLance(b, leilao.id, 45_500_000, 'gil', T0 + 12_000)
    expect(leilao.terminaEm).toBe('2026-12-16T12:00:20.000Z')
    avancarMercado(b, 'L', T0 + 19_000)
    expect(leilao.status).toBe('ativo')

    // martelo
    avancarMercado(b, 'L', T0 + 20_000)
    expect(j(b, 'craque').clubeId).toBe('GIL')
    expect(c(b, 'GIL').caixa).toBe(18_500_000)
    expect(c(b, 'MIA').caixa).toBe(45_500_000)
    expect(c(b, 'FAB').caixa).toBe(70 * M)
    expect(estadoMercado(b, 'L', 'fabi', T0 + 20_000).rodada).toMatchObject({ numero: 2, status: 'selecao' })
    expect(() => encerrarCompras(b, 'L', 'gil', T0 + 20_000)).toThrow('18 jogadores ou mais')

    // Negociador
    c(b, 'FAB').arquetipo = 'negociador'
    marcarInteresse(b, 'meia-dois', true, 'fabi', T0 + 21_000)
    confirmarAlvos(b, 'L', 'fabi', T0 + 21_000)
    confirmarAlvos(b, 'L', 'gil', T0 + 21_000)
    expect(c(b, 'FAB').caixa).toBe(64_300_000)
    expect(estadoMercado(b, 'L', 'fabi', T0 + 21_000).rodada?.numero).toBe(3)

    // completar e encerrar
    expect(() => completarEEncerrar(b, 'L', 'gil')).toThrow('Só o criador')
    completarEEncerrar(b, 'L', 'fabi')
    expect(b.ligas[0].status).toBe('temporada')
    expect(elenco(b, 'FAB')).toHaveLength(18)
    expect(elenco(b, 'GIL')).toHaveLength(18)
    expect(c(b, 'FAB').caixa).toBe(64_300_000 - 17 * 900_000)
    expect(elenco(b, 'MIA')).toHaveLength(18)
    expect(elenco(b, 'FAB').filter((x) => x.posicao === 'GOL')).toHaveLength(2)
    expect(() => marcarInteresse(b, 'livre-60', true, 'fabi', T0 + 22_000)).toThrow('já fechou')
  })

  it('sem lance em 15s o jogador volta; com todos em 18+, uma rodada sem interesse fecha o Mercado', () => {
    const b = montar()
    abrirMercado(b, 'L', 'fabi', T0)
    marcarInteresse(b, 'craque', true, 'fabi', T0)
    marcarInteresse(b, 'craque', true, 'gil', T0)
    // o tempo da selecao acaba sem confirmacao: apura do mesmo jeito
    avancarMercado(b, 'L', T0 + 300_000)
    avancarMercado(b, 'L', T0 + 315_000)
    expect(j(b, 'craque').clubeId).toBe('MIA')
    const r2 = estadoMercado(b, 'L', 'fabi', T0 + 315_000).rodada
    expect(r2?.numero).toBe(2)

    // os dois compram 18 livres cada (compra direta), depois uma rodada vazia fecha
    const livres = b.jogadores.filter((x) => x.clubeId === null && x.precoBase === 900_000)
    livres.slice(0, 18).forEach((x) => marcarInteresse(b, x.id, true, 'fabi', T0 + 316_000))
    livres.slice(18, 36).forEach((x) => marcarInteresse(b, x.id, true, 'gil', T0 + 316_000))
    confirmarAlvos(b, 'L', 'fabi', T0 + 316_000)
    confirmarAlvos(b, 'L', 'gil', T0 + 316_000)
    expect(elenco(b, 'FAB')).toHaveLength(18)
    expect(b.ligas[0].status).toBe('mercado')
    encerrarCompras(b, 'L', 'fabi', T0 + 317_000)
    expect(b.ligas[0].status).toBe('mercado')
    avancarMercado(b, 'L', T0 + 317_000 + 300_000)
    expect(b.ligas[0].status).toBe('temporada')
    // a IA da Serie C (sem elenco) foi completada com os livres que sobraram
    expect(elenco(b, 'MCC')).toHaveLength(18)
  })
})
