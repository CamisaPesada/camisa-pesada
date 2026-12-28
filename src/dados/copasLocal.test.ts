// Copas da Carreira no modo local: a liga real com a tabela mundial joga uma temporada inteira com a
// Copa do Brasil, a Libertadores, a Sul-Americana, a Recopa e o Mundial, e vira para a temporada 2
// (o mesmo roteiro de testes/banco/teste_copas.sql).
import { describe, expect, it } from 'vitest'
import base from './baseReal.json'
import atributos from './atributosReais.json'
import mundoBase from './mundoReal.json'
import mundoAtributos from './mundoAtributos.json'
import { montarBanco, type ArquivoAtributos } from '../lib/bancoDeDados'
import type { BaseReal } from '../lib/baseReal'
import { COMPETICOES, copaDaRodada, ehCompeticaoCopa, rodadaDaCopa, rodadasDoAno } from '../lib/competicoes'
import { ligaRealParaCriar } from '../lib/ligaPrecificada'
import { montarMundo } from '../lib/mundo'
import { vagasIniciais } from '../lib/mundoSql'
import { hashSeed } from '../lib/prng'
import { decisaoDoJogo, tabelaPontosCorridos } from '../lib/temporada/fases'
import type { Clube, Jogador, Liga, Partida, ResultadoParaGravar } from '../tipos/dominio'
import { definirMundoLocal } from './mundoLocal'
import { concluirRodada, confirmarVirada, gerarCalendario, marcarProntoRodada, registrarPartida, salaDaRodada, virarTemporada, type BaseTemporadaLocal } from './temporadaLocal'

const M = 1_000_000
const real = montarBanco(base as unknown as BaseReal, atributos as unknown as ArquivoAtributos)
const deFora = montarBanco(mundoBase as unknown as BaseReal, mundoAtributos as unknown as ArquivoAtributos)
const mundo = montarMundo([real, deFora])
definirMundoLocal({ ...mundo, vagas: vagasIniciais(real.base.clubes.filter((c) => c.pais === 'BRA'), mundo.clubes) })

function montar(): BaseTemporadaLocal {
  const liga: Liga = {
    id: 'L', codigo: 'CPS234', nome: 'Liga das Copas', criadorId: 'duda', formato: 'turno_returno', modo: 'carreira', copa: null, copas: true,
    orcamentoInicial: 63 * M, status: 'temporada', temporadaAtual: 1, rodadaAtual: 0, seed: 987654321, criadoEm: '',
  }
  const montada = ligaRealParaCriar(real, liga.seed, null)
  const clubes: Clube[] = montada.clubes.map((c, i) => ({
    ...c, id: `c${i}`, ligaId: 'L', donoId: null, donoApelido: null, ehIa: true, arquetipo: null, forjaConcluida: false,
    identidadeEditadaTemporada: null, receitaEscudo: null, caixa: 0, moral: 70, entrosamento: 30, formacao: '4-4-2', postura: 'equilibrado',
    mantoSagrado: false, pressaoArquibancada: false, rituaisUsados: [], encerrouCompras: false, obra: null, emprestimo: null, rodadasNoVermelho: 0,
  }))
  // Os dois tecnicos assumem 2 clubes da Serie C (o clube do amigo nao tem id real)
  const daC = clubes.filter((c) => c.divisao === 'C')
  Object.assign(daC[0], { donoId: 'duda', ehIa: false, realId: null, caixa: 20 * M, nome: 'Duda FC' })
  Object.assign(daC[1], { donoId: 'zeca', ehIa: false, realId: null, caixa: 20 * M, nome: 'Zeca FC' })
  const idDoReal = new Map(montada.clubes.map((c, i) => [c.realId, `c${i}`]))
  const jogadores: Jogador[] = montada.jogadores.map(({ clubeReal, ...j }, i) => ({ ...j, id: `j${i}`, ligaId: 'L', clubeId: idDoReal.get(clubeReal) ?? null }))
  return { ligas: [liga], clubes, jogadores, partidas: [], extrato: [], financasRodadas: [], trofeus: [] }
}

const TECNICOS = new Set(['duda', 'zeca'])

function resultado(p: Partida, todas: readonly Partida[]): ResultadoParaGravar {
  const h = hashSeed('placar-copas', p.id)
  const gm = h % 4
  const gv = (h >>> 4) % 3
  const d = decisaoDoJogo(p, todas)
  const penaltis: [number, number] | null = d && gm + d.agregado[0] === gv + d.agregado[1] ? (h % 2 ? [5, 4] : [3, 4]) : null
  const gol = (time: 0 | 1, clubeId: string, i: number) => ({ minuto: 10 + i + time * 40, time, jogadorId: `${clubeId}-9`, nome: 'Camisa 9', assistenciaId: null })
  const gols = [...Array.from({ length: gm }, (_, i) => gol(0, p.mandanteId, i)), ...Array.from({ length: gv }, (_, i) => gol(1, p.visitanteId, i))]
  return { golsMandante: gm, golsVisitante: gv, penaltis, gols, noturno: false, automatico: true, mvpNome: null, mvpNota: null, comandos: [] }
}

function jogarTemporada(b: BaseTemporadaLocal): number[] {
  const liga = b.ligas[0]
  const jogadas: number[] = []
  const dono = new Map(b.clubes.map((c) => [c.id, c.donoId]))
  for (let volta = 0; liga.status === 'temporada' && volta < 200; volta++) {
    const rodada = liga.rodadaAtual
    jogadas.push(rodada)
    const todas = () => b.partidas!.filter((p) => p.temporada === liga.temporadaAtual)
    const daRodada = todas().filter((p) => p.rodada === rodada)
    const tecnico = (p: Partida) => !!dono.get(p.mandanteId) || !!dono.get(p.visitanteId)
    const pendentes = salaDaRodada(b, 'L', 'duda')!.pendentes
    for (const c of b.clubes.filter((x) => x.donoId && pendentes.includes(x.id))) marcarProntoRodada(b, 'L', true, c.donoId)
    const sala = b.salasRodada?.find((x) => x.temporada === liga.temporadaAtual && x.rodada === rodada)
    // 16 min depois do comeco: o criador grava pela Prancheta o jogo de quem esta pronto e nao jogou (folga de 15 min)
    if (sala?.comecaEm) sala.comecaEm = Date.now() - 16 * 60_000
    for (const p of daRodada.filter(tecnico)) registrarPartida(b, p.id, resultado(p, todas()), 'duda')
    concluirRodada(b, 'L', rodada, daRodada.filter((p) => !tecnico(p)).map((p) => ({ partidaId: p.id, resultado: resultado(p, todas()) })), 'duda')
  }
  return jogadas
}

/** Ninguem joga 2 vezes na mesma rodada. */
function semJogoDuplo(partidas: readonly Partida[]): boolean {
  const vistos = new Set<string>()
  for (const p of partidas) {
    for (const c of [p.mandanteId, p.visitanteId]) {
      const k = `${p.temporada}:${p.rodada}:${c}`
      if (vistos.has(k)) return false
      vistos.add(k)
    }
  }
  return true
}

describe('copas da Carreira no modo local', () => {
  const b = montar()
  const liga = b.ligas[0]
  const f = liga.formato
  gerarCalendario(b, liga)
  const t1 = () => b.partidas!.filter((p) => p.temporada === 1)
  const daCopa = (copa: string, t = 1) => b.partidas!.filter((p) => p.temporada === t && p.divisao === copa)

  it('sorteia as copas junto com o calendario das Series, sem jogo das Series nas rodadas de copa', () => {
    const series = t1().filter((p) => !ehCompeticaoCopa(p.divisao))
    expect(series).toHaveLength(1036)
    expect(series.every((p) => copaDaRodada(p.rodada, f, true) === null)).toBe(true)
    expect(Math.max(...series.filter((p) => p.divisao === 'A').map((p) => p.rodada))).toBe(55)
    const cb = daCopa('CB')
    expect(cb).toHaveLength(32)
    expect(cb.every((p) => p.rodada === rodadaDaCopa('CB', 1, f))).toBe(true)
    expect(new Set(cb.flatMap((p) => [p.mandanteId, p.visitanteId])).size).toBe(64)
    for (const copa of ['LIB', 'SUL']) {
      const g = daCopa(copa)
      expect(g).toHaveLength(96)
      expect(new Set(g.map((p) => p.rodada))).toEqual(new Set([1, 2, 3, 4, 5, 6].map((e) => rodadaDaCopa('CONT', e, f))))
      for (let grupo = 1; grupo <= 8; grupo++) expect(new Set(g.filter((p) => p.grupo === grupo).flatMap((p) => [p.mandanteId, p.visitanteId])).size).toBe(4)
    }
    const porId = new Map(b.clubes.map((c) => [c.id, c]))
    const rec = daCopa('REC')
    expect(rec).toHaveLength(1)
    expect(rec[0].rodada).toBe(3)
    expect(porId.get(rec[0].mandanteId)?.realId).toBe('flamengo')
    expect(porId.get(rec[0].visitanteId)?.realId).toBe('arg-lanus')
    expect(semJogoDuplo(t1())).toBe(true)
  })

  it('traz os estrangeiros das copas com elenco e preco', () => {
    const deFora = b.clubes.filter((c) => c.divisao === 'X')
    expect(deFora.length).toBeGreaterThanOrEqual(50)
    for (const c of deFora) {
      const elenco = b.jogadores.filter((j) => j.clubeId === c.id)
      expect(elenco.length).toBeGreaterThanOrEqual(16)
      expect(elenco.every((j) => j.precoBase > 0 && j.salario > 0 && j.vitrine === 110)).toBe(true)
    }
    // Nenhum jogador repetido na liga
    const reais = b.jogadores.filter((j) => j.realId).map((j) => j.realId)
    expect(new Set(reais).size).toBe(reais.length)
  })

  it('joga a temporada inteira: mata-mata, Mundial, trofeus, cotas e premios so para os tecnicos', () => {
    const jogadas = jogarTemporada(b)
    expect(liga.status).toBe('entre_temporadas')
    expect(t1().every((p) => p.status === 'encerrada')).toBe(true)
    expect(daCopa('CB')).toHaveLength(63)
    expect(daCopa('LIB')).toHaveLength(111)
    expect(daCopa('SUL')).toHaveLength(111)
    const mun = daCopa('MUN')
    expect(mun).toHaveLength(7)
    expect(mun.map((p) => p.rodada).sort((a, z) => a - z)).toEqual([60, 60, 60, 60, 61, 61, 62])
    expect(Math.max(...jogadas)).toBeLessThanOrEqual(rodadasDoAno(f, true))
    expect(semJogoDuplo(t1())).toBe(true)
    // Empate no mata-mata de jogo unico sempre vai para os penaltis
    expect(t1().filter((p) => ehCompeticaoCopa(p.divisao) && p.fase !== 'grupos' && p.golsMandante === p.golsVisitante).every((p) => p.penaltis !== null)).toBe(true)
    const trofeusCopa = b.trofeus!.filter((x) => ehCompeticaoCopa(x.divisao))
    expect(trofeusCopa).toHaveLength(COMPETICOES.length * 2)
    expect(trofeusCopa.map((x) => x.descricao)).toContain('Campeão do Mundial de Clubes')
    // Extrato: so os tecnicos; a cota da Copa do Brasil em cada jogo deles na copa
    const tecnicos = b.clubes.filter((c) => c.donoId && TECNICOS.has(c.donoId))
    expect(b.extrato!.every((l) => tecnicos.some((c) => c.id === l.clubeId))).toBe(true)
    for (const c of tecnicos) {
      const jogosCB = daCopa('CB').filter((p) => p.mandanteId === c.id || p.visitanteId === c.id).length
      expect(b.extrato!.filter((l) => l.clubeId === c.id && l.descricao === 'Cota da Copa do Brasil')).toHaveLength(jogosCB)
      // Rodada de copa sem jogo do clube: nada entra nem sai
      const deCopaSemJogo = jogadas.filter((r) => copaDaRodada(r, f, true) && !t1().some((p) => p.rodada === r && (p.mandanteId === c.id || p.visitanteId === c.id)))
      expect(b.extrato!.filter((l) => l.clubeId === c.id && l.rodada !== null && deCopaSemJogo.includes(l.rodada))).toHaveLength(0)
    }
    // As rodadas sem nenhum jogo (copas que acabaram, Mundial antes do fim das Series) foram puladas
    expect(jogadas.every((r) => t1().some((p) => p.rodada === r))).toBe(true)
  })

  it('vira a temporada: vagas pela Serie A e pela Copa do Brasil, Recopa dos campeoes e sem base nos estrangeiros', () => {
    const porId = new Map(b.clubes.map((c) => [c.id, c]))
    const nome = (id: string) => porId.get(id)?.nome ?? ''
    const jogosA = t1().filter((p) => p.divisao === 'A' && p.fase === 'pontos_corridos')
    const tabelaA = tabelaPontosCorridos([...new Set(jogosA.flatMap((p) => [p.mandanteId, p.visitanteId]))], jogosA, nome).map((l) => l.clubeId)
    const campeao = (copa: string) => b.trofeus!.find((x) => x.temporada === 1 && x.divisao === copa && x.tipo === 'campeao')!.clubeId
    const deForaAntes = new Set(b.clubes.filter((c) => c.divisao === 'X').map((c) => c.id))
    for (const c of b.clubes.filter((x) => x.donoId)) confirmarVirada(b, 'L', c.donoId)
    virarTemporada(b, 'L', 'duda')
    expect(liga.temporadaAtual).toBe(2)
    const t2 = b.partidas!.filter((p) => p.temporada === 2)
    expect(t2.filter((p) => !ehCompeticaoCopa(p.divisao))).toHaveLength(1036)
    expect(daCopa('CB', 2)).toHaveLength(32)
    expect(daCopa('LIB', 2)).toHaveLength(96)
    expect(daCopa('SUL', 2)).toHaveLength(96)
    expect(daCopa('CB', 2).every((p) => porId.get(p.mandanteId)?.divisao !== 'X' && porId.get(p.visitanteId)?.divisao !== 'X')).toBe(true)
    const rec = daCopa('REC', 2)
    expect(rec).toHaveLength(campeao('LIB') === campeao('SUL') ? 0 : 1)
    if (rec.length) expect([rec[0].mandanteId, rec[0].visitanteId]).toEqual([campeao('LIB'), campeao('SUL')])
    const naLib = new Set(daCopa('LIB', 2).flatMap((p) => [p.mandanteId, p.visitanteId]))
    for (const id of tabelaA.slice(0, 6)) expect(naLib.has(id)).toBe(true)
    expect(naLib.has(campeao('CB'))).toBe(true)
    const naSul = new Set(daCopa('SUL', 2).flatMap((p) => [p.mandanteId, p.visitanteId]))
    expect(tabelaA.filter((id) => naSul.has(id))).toHaveLength(6)
    expect(semJogoDuplo(t2)).toBe(true)
    // Estrangeiro nao sobe garoto da base
    expect(b.jogadores.some((j) => j.origem === 'base' && j.clubeId && deForaAntes.has(j.clubeId))).toBe(false)
  })
})
