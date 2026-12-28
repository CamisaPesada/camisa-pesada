// Temporada inteira no modo local: pontos corridos, 2a fase da C, mata-mata do G4, trofeus,
// premiacao e virada (o mesmo roteiro de testes/banco/teste_fim_temporada.sql).
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DIVISOES } from '../lib/divisoes'
import { hashSeed } from '../lib/prng'
import { decisaoDoJogo } from '../lib/temporada/fases'
import type { Clube, Divisao, Jogador, Liga, Partida, Posicao, ResultadoParaGravar } from '../tipos/dominio'
import { comecarRodadaSemQuemFalta, concluirRodada, confirmarVirada, gerarCalendario, marcarAposentadoria, marcarProntoRodada, registrarPartida, salaDaRodada, virarTemporada, type BaseTemporadaLocal } from './temporadaLocal'

const M = 1_000_000
const POS: Posicao[] = ['GOL', 'GOL', 'ZAG', 'ZAG', 'ZAG', 'LAT', 'LAT', 'VOL', 'VOL', 'MEI', 'MEI', 'ATA', 'ATA', 'MEI', 'ATA', 'ZAG', 'VOL', 'LAT']
const TAMANHO: Record<Divisao, number> = { A: 20, B: 20, C: 24 }

function clube(id: string, divisao: Divisao, vaga: number, donoId: string | null): Clube {
  return {
    id, ligaId: 'L', donoId, donoApelido: null, ehIa: donoId === null, divisao, vaga, realId: null, forcaReal: null,
    nome: id, sigla: id.slice(0, 3), estado: 'SP', cidade: 'Campinas', lat: 0, lng: 0, fundacao: 2026, lema: '', nomeEstadio: '',
    escudo: { versao: 2, pixels: '' }, uniformeTitular: {} as Clube['uniformeTitular'], uniformeReserva: {} as Clube['uniformeReserva'],
    arquetipo: null, forjaConcluida: true, identidadeEditadaTemporada: null, receitaEscudo: null,
    estadio: { arquibancada: 1, gramado: 1, ct: 1, iluminacao: 1 }, caixa: donoId ? 20 * M : 0, moral: 70, entrosamento: 30,
    formacao: '4-4-2', postura: 'equilibrado', mantoSagrado: false, pressaoArquibancada: false, rituaisUsados: [], encerrouCompras: false,
    obra: null, emprestimo: null, rodadasNoVermelho: 0,
  }
}

function jogador(id: string, clubeId: string | null, posicao: Posicao, overall: number, idade: number): Jogador {
  return { id, ligaId: 'L', clubeId, realId: null, nome: id, posicao, overall, potencial: overall + 5, idade, tracos: [], precoBase: M, salario: 0, valorMercado: M, origem: 'importado' }
}

function montar(): BaseTemporadaLocal {
  const liga: Liga = { id: 'L', codigo: 'FIM234', nome: 'Liga', criadorId: 'fabi', formato: 'turno_unico', modo: 'carreira',
    copa: null,
    orcamentoInicial: 70 * M, status: 'temporada', temporadaAtual: 1, rodadaAtual: 0, seed: 31, criadoEm: '' }
  const clubes: Clube[] = []
  for (const d of DIVISOES) for (let v = 1; v <= TAMANHO[d]; v++) clubes.push(clube(`${d}${String(v).padStart(2, '0')}`, d, v, null))
  // Os dois tecnicos na Serie C: FAB (forte) e LAN (fraco)
  Object.assign(clubes.find((c) => c.id === 'C01')!, { id: 'FAB', nome: 'FAB', donoId: 'fabi', ehIa: false, caixa: 20 * M })
  Object.assign(clubes.find((c) => c.id === 'C02')!, { id: 'LAN', nome: 'LAN', donoId: 'lu', ehIa: false, caixa: 20 * M })
  const jogadores: Jogador[] = []
  for (const c of clubes) {
    POS.forEach((p, i) => {
      // 0: veterano de 38 (a IA aposenta); 1: veterano de 35 bom (a IA mantem); o resto, 20 a 30 anos
      const idade = i === 0 ? 38 : i === 1 ? 35 : 20 + (i % 11)
      jogadores.push(jogador(`${c.id}-${i}`, c.id, p, i === 1 ? 72 : 65, idade))
    })
  }
  for (let i = 0; i < 120; i++) jogadores.push(jogador(`livre-${i}`, null, POS[i % POS.length], 50 + (i % 20), 24))
  return { ligas: [liga], clubes, jogadores, partidas: [], extrato: [], financasRodadas: [], trofeus: [] }
}

/** Placar inventado: FAB sempre ganha, LAN sempre perde; o resto pelo hash. Volta empatada no somado leva penaltis. */
function resultado(p: Partida, todas: readonly Partida[]): ResultadoParaGravar {
  const h = hashSeed('placar', p.id)
  let gm = h % 3
  let gv = (h >>> 3) % 3
  if (p.mandanteId === 'FAB' || p.visitanteId === 'LAN') [gm, gv] = [3, 0]
  if (p.visitanteId === 'FAB' || p.mandanteId === 'LAN') [gm, gv] = [0, 3]
  const d = decisaoDoJogo(p, todas)
  const penaltis: [number, number] | null = d && gm + d.agregado[0] === gv + d.agregado[1] ? (h % 2 ? [5, 4] : [3, 4]) : null
  const gols = [...Array.from({ length: gm }, (_, i) => ({ minuto: 10 + i, time: 0 as const, jogadorId: `${p.mandanteId}-11`, nome: 'Camisa 9', assistenciaId: null })), ...Array.from({ length: gv }, (_, i) => ({ minuto: 50 + i, time: 1 as const, jogadorId: `${p.visitanteId}-11`, nome: 'Camisa 9', assistenciaId: null }))]
  return { golsMandante: gm, golsVisitante: gv, penaltis, gols, noturno: false, automatico: true, mvpNome: null, mvpNota: null, comandos: [] }
}

function jogarTemporada(b: BaseTemporadaLocal): void {
  const liga = b.ligas[0]
  for (let volta = 0; liga.status === 'temporada' && volta < 100; volta++) {
    const rodada = liga.rodadaAtual
    const todas = () => b.partidas!.filter((p) => p.temporada === liga.temporadaAtual)
    const daRodada = todas().filter((p) => p.rodada === rodada)
    const tecnico = (p: Partida) => ['FAB', 'LAN'].includes(p.mandanteId) || ['FAB', 'LAN'].includes(p.visitanteId)
    // Sala da Rodada: cada tecnico com jogo clica em "Estou pronto"; o teste nao espera a contagem
    const pendentes = salaDaRodada(b, 'L', 'fabi')!.pendentes
    if (pendentes.includes('FAB')) marcarProntoRodada(b, 'L', true, 'fabi')
    if (pendentes.includes('LAN')) marcarProntoRodada(b, 'L', true, 'lu')
    const sala = b.salasRodada?.find((x) => x.temporada === liga.temporadaAtual && x.rodada === rodada)
    // 16 min depois do comeco: o criador grava pela Prancheta o jogo de quem esta pronto e nao jogou (folga de 15 min)
    if (sala?.comecaEm) sala.comecaEm = Date.now() - 16 * 60_000
    for (const p of daRodada.filter(tecnico)) registrarPartida(b, p.id, resultado(p, todas()), 'fabi')
    concluirRodada(b, 'L', rodada, daRodada.filter((p) => !tecnico(p)).map((p) => ({ partidaId: p.id, resultado: resultado(p, todas()) })), 'fabi')
  }
}

const c = (b: BaseTemporadaLocal, id: string) => b.clubes.find((x) => x.id === id)!

describe('fim de temporada no modo local', () => {
  it('fases finais, trofeus, premiacao, aposentadorias e a virada com acesso, rebaixamento e castigo', () => {
    const b = montar()
    const liga = b.ligas[0]
    gerarCalendario(b, liga)
    expect(() => marcarAposentadoria(b, 'FAB-1', true, 'fabi')).toThrow('fim da temporada')
    jogarTemporada(b)

    expect(liga.status).toBe('entre_temporadas')
    const partidas = b.partidas!
    expect(partidas.every((p) => p.status === 'encerrada')).toBe(true)
    expect(partidas.filter((p) => p.fase === 'segunda_fase')).toHaveLength(24)
    expect(partidas.filter((p) => p.fase === 'semifinal')).toHaveLength(8)
    expect(partidas.filter((p) => p.fase === 'final')).toHaveLength(6)
    // Volta empatada no somado sempre tem penaltis
    for (const p of partidas.filter((x) => decisaoDoJogo(x, partidas))) {
      const d = decisaoDoJogo(p, partidas)!
      expect(p.penaltis !== null).toBe(p.golsMandante + d.agregado[0] === p.golsVisitante + d.agregado[1])
    }

    const trofeus = b.trofeus!
    for (const tipo of ['campeao', 'vice', 'terceiro', 'quarto'] as const) expect(trofeus.filter((t) => t.tipo === tipo)).toHaveLength(3)
    expect(trofeus.filter((t) => t.tipo === 'acesso')).toHaveLength(8)
    expect(trofeus.find((t) => t.clubeId === 'FAB' && t.tipo === 'campeao')?.descricao).toBe('Campeão da Série C')
    expect(b.extrato!.some((e) => e.clubeId === 'FAB' && e.tipo === 'premiacao' && e.valor === 6 * M)).toBe(true)

    // Aposentadoria: so o tecnico do clube, so 34+
    expect(() => marcarAposentadoria(b, 'FAB-1', true, 'lu')).toThrow('técnico do clube')
    expect(() => marcarAposentadoria(b, 'FAB-5', true, 'fabi')).toThrow('34 anos')
    marcarAposentadoria(b, 'FAB-1', true, 'fabi')
    confirmarVirada(b, 'L', 'fabi')
    expect(c(b, 'FAB').prontoTemporada).toBe(2)
    expect(() => virarTemporada(b, 'L', 'lu')).toThrow('criador')

    const caixaLan = c(b, 'LAN').caixa
    const quemSobeDaB = trofeus.filter((t) => t.tipo === 'acesso' && t.divisao === 'B').map((t) => t.clubeId)
    expect(virarTemporada(b, 'L', 'fabi')).toBe(2)

    expect(liga).toMatchObject({ status: 'temporada', temporadaAtual: 2, rodadaAtual: 1 })
    expect(partidas.filter((p) => p.temporada === 2 && p.fase === 'pontos_corridos')).toHaveLength(partidas.filter((p) => p.temporada === 1 && p.fase === 'pontos_corridos').length)
    // Acesso e rebaixamento: divisoes do mesmo tamanho e vagas sem repeticao
    for (const d of DIVISOES) {
      const vagas = b.clubes.filter((x) => x.divisao === d).map((x) => x.vaga)
      expect(vagas).toHaveLength(TAMANHO[d])
      expect(new Set(vagas).size).toBe(TAMANHO[d])
    }
    expect(c(b, 'FAB').divisao).toBe('B')
    for (const id of quemSobeDaB) expect(c(b, id).divisao).toBe('A')
    // Serie D: LAN fica na C, perde 30% do caixa e a moral cai para 30
    expect(c(b, 'LAN').divisao).toBe('C')
    expect(c(b, 'LAN').caixa).toBe(caixaLan - Math.round((caixaLan * 0.3) / 50_000) * 50_000)
    expect(c(b, 'LAN').moral).toBe(30)
    // Temporada nova: a moral dos outros volta a 70
    expect(b.clubes.filter((x) => x.id !== 'LAN' && x.moral !== 70)).toHaveLength(0)
    expect(b.extrato!.some((e) => e.clubeId === 'LAN' && e.tipo === 'castigo')).toBe(true)
    // Aposentadorias e envelhecimento
    const ids = new Set(b.jogadores.map((j) => j.id))
    expect(ids.has('FAB-1')).toBe(false)
    expect(ids.has('FAB-0')).toBe(true)
    expect(ids.has('LAN-1')).toBe(true)
    expect(ids.has('A05-0')).toBe(false)
    expect(ids.has('A05-1')).toBe(true)
    expect(b.jogadores.find((j) => j.id === 'FAB-0')?.idade).toBe(39)
    expect(b.jogadores.find((j) => j.id === 'FAB-0')!.overall).toBeLessThan(65)
    expect(b.jogadores.every((j) => !j.vaiAposentar)).toBe(true)
    // A IA completou os elencos com os livres
    for (const x of b.clubes.filter((y) => !y.donoId)) expect(b.jogadores.filter((j) => j.clubeId === x.id).length).toBeGreaterThanOrEqual(18)
    expect(b.clubes.every((x) => x.prontoTemporada === null)).toBe(true)
  })
})

describe('Sala da Rodada no modo local (Hora marcada para todos)', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('so comeca com todos prontos, com contagem, e o criador comeca sem quem falta depois de 1 minuto', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2027-01-10T20:00:00Z'))
    const b = montar()
    const liga = b.ligas[0]
    gerarCalendario(b, liga)
    const sala = () => salaDaRodada(b, 'L', 'fabi')!
    expect(sala().pendentes.sort()).toEqual(['FAB', 'LAN'])
    const jogoDaFabi = b.partidas!.find((p) => p.rodada === 1 && [p.mandanteId, p.visitanteId].includes('FAB'))!
    const r = resultado(jogoDaFabi, b.partidas!)
    expect(() => registrarPartida(b, jogoDaFabi.id, r, 'fabi')).toThrow('ainda não começou')
    expect(() => comecarRodadaSemQuemFalta(b, 'L', 'fabi')).toThrow('Estou pronto')
    expect(() => marcarProntoRodada(b, 'L', true, 'estranho')).toThrow('não comanda')
    marcarProntoRodada(b, 'L', true, 'fabi')
    marcarProntoRodada(b, 'L', true, 'fabi')
    expect(sala().prontos).toEqual(['FAB'])
    expect(() => comecarRodadaSemQuemFalta(b, 'L', 'lu')).toThrow('Só o criador')
    expect(() => comecarRodadaSemQuemFalta(b, 'L', 'fabi')).toThrow('1 minuto')
    // A Lu chega: todos prontos, contagem de 4 s
    marcarProntoRodada(b, 'L', true, 'lu')
    expect(sala().comecou).toBe(false)
    expect(() => marcarProntoRodada(b, 'L', false, 'lu')).toThrow('já começou')
    vi.advanceTimersByTime(4000)
    expect(sala().comecou).toBe(true)
    registrarPartida(b, jogoDaFabi.id, r, 'fabi')

    // Rodada seguinte: a Lu some; depois de 1 minuto a Fabi (pronta) comeca sem ela
    const todas = b.partidas!.filter((p) => p.rodada === 1)
    // A Lu esta na sala: so ela joga o proprio jogo; 15 min depois do comeco o criador grava por ela (auditoria OT-03)
    const daLu = todas.filter((x) => x.status !== 'encerrada' && [x.mandanteId, x.visitanteId].includes('LAN'))
    expect(() => registrarPartida(b, daLu[0].id, resultado(daLu[0], b.partidas!), 'fabi')).toThrow('Sala da Rodada')
    vi.advanceTimersByTime(16 * 60_000)
    for (const p of daLu) registrarPartida(b, p.id, resultado(p, b.partidas!), 'fabi')
    expect((b.avisos ?? []).some((a) => a.clubeId === 'LAN' && a.tipo === 'jogo_por_voce')).toBe(true)
    const tecnico = (p: Partida) => ['FAB', 'LAN'].includes(p.mandanteId) || ['FAB', 'LAN'].includes(p.visitanteId)
    concluirRodada(b, 'L', 1, todas.filter((p) => !tecnico(p)).map((p) => ({ partidaId: p.id, resultado: resultado(p, b.partidas!) })), 'fabi')
    expect(sala().rodada).toBe(2)
    expect(sala().prontos).toEqual([])
    marcarProntoRodada(b, 'L', true, 'fabi')
    vi.advanceTimersByTime(60_000)
    comecarRodadaSemQuemFalta(b, 'L', 'fabi')
    vi.advanceTimersByTime(4000)
    expect(sala().comecou).toBe(true)
  })
})
