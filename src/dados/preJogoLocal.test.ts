import { describe, expect, it } from 'vitest'
import { MSG_PRE_JOGO } from '../lib/temporada/preJogo'
import type { Clube, Jogador, Liga, Partida } from '../tipos/dominio'
import { escolherLegadoLocal, preparosDoJogoLocal, responderEventoLocal, salvarPreparoLocal } from './preJogoLocal'
import type { BaseTemporadaLocal } from './temporadaLocal'

const M = 1_000_000

function base(comecou: boolean, status: Liga['status'] = 'temporada'): BaseTemporadaLocal {
  const liga = { id: 'L', status, temporadaAtual: 1, rodadaAtual: 2, seed: 7, criadorId: 'u1' } as unknown as Liga
  const clube = (id: string, dono: string | null, lat: number, lng: number) =>
    ({ id, ligaId: 'L', donoId: dono, divisao: 'C', caixa: 5 * M, nome: `Clube ${id}`, sigla: id.toUpperCase(), lat, lng, formacao: '4-3-3' }) as unknown as Clube
  const clubes = [clube('rec', 'u1', -8.05, -34.88), clube('sao', 'u2', -23.55, -46.63), clube('ia', null, -8.1, -34.9)]
  const partida = (id: string, m: string, v: string, rodada: number) =>
    ({ id, ligaId: 'L', temporada: 1, rodada, divisao: 'C', fase: 'pontos_corridos', mandanteId: m, visitanteId: v, status: 'agendada' }) as unknown as Partida
  const jogadores = [
    { id: 'idolo', ligaId: 'L', clubeId: 'rec', nome: 'Velho Ídolo', posicao: 'ATA', idade: 35, vaiAposentar: true, temporadasNoClube: 3, clubeDaContagem: 'rec' },
    { id: 'novato', ligaId: 'L', clubeId: 'rec', nome: 'Chegou Agora', posicao: 'ZAG', idade: 35, vaiAposentar: true, temporadasNoClube: 0 },
  ] as unknown as Jogador[]
  return {
    ligas: [liga],
    clubes,
    jogadores,
    partidas: [partida('p1', 'rec', 'sao', 2), partida('p0', 'rec', 'ia', 1)],
    salasRodada: [{ ligaId: 'L', temporada: 1, rodada: 2, abertaEm: 0, comecaEm: comecou ? 1 : null, prontos: [] }],
    preparos: [{ partidaId: 'p0', clubeId: 'rec', ligaId: 'L', temporada: 1, transporte: null, ritual: 'caldeirao', coletiva: null }],
  }
}

describe('pre-jogo no modo local (igual ao banco)', () => {
  it('salva, esconde do rival ate o apito e respeita as regras', () => {
    const b = base(false)
    salvarPreparoLocal(b, 'p1', { transporte: 'fretado', ritual: 'treino_secreto', coletiva: 'provocador' }, 'u2')
    salvarPreparoLocal(b, 'p1', { transporte: null, ritual: 'bicho_dobrado', coletiva: 'respeitoso' }, 'u1')
    // Cada um ve so o seu; o mandante ve que o rival fechou os portoes
    const doMandante = preparosDoJogoLocal(b, 'p1', 'u1')
    expect(doMandante.visitante).toBeNull()
    expect(doMandante.mandante?.ritual).toBe('bicho_dobrado')
    expect(doMandante.rivalFormacao).toBeNull()
    expect(doMandante.rituaisUsados).toEqual(['caldeirao'])
    expect(preparosDoJogoLocal(b, 'p1', 'u2').rivalFormacao).toBe('4-3-3')
    expect(() => salvarPreparoLocal(b, 'p1', { transporte: 'onibus', ritual: null, coletiva: null }, 'u1')).toThrow(MSG_PRE_JOGO.transporte)
    expect(() => salvarPreparoLocal(b, 'p1', { transporte: null, ritual: 'caldeirao', coletiva: null }, 'u1')).toThrow(MSG_PRE_JOGO.ritualUsado)
    expect(() => salvarPreparoLocal(b, 'p1', { transporte: null, ritual: 'caldeirao', coletiva: null }, 'u2')).toThrow(MSG_PRE_JOGO.caldeirao)
    expect(() => salvarPreparoLocal(b, 'p1', { transporte: null, ritual: null, coletiva: null }, 'u3')).toThrow(MSG_PRE_JOGO.soTecnicos)
  })

  it('depois do apito os dois lados aparecem e nada mais muda', () => {
    const b = base(false)
    salvarPreparoLocal(b, 'p1', { transporte: 'onibus', ritual: null, coletiva: 'mind_games' }, 'u2')
    b.salasRodada = [{ ligaId: 'L', temporada: 1, rodada: 2, abertaEm: 0, comecaEm: 1, prontos: [] }]
    const p = preparosDoJogoLocal(b, 'p1', 'u1')
    expect(p.aberto).toBe(true)
    expect(p.visitante).toEqual({ transporte: 'onibus', ritual: null, coletiva: 'mind_games', evento: null })
    expect(() => salvarPreparoLocal(b, 'p1', { transporte: null, ritual: null, coletiva: null }, 'u2')).toThrow(MSG_PRE_JOGO.fechado)
  })

  it('evento do pre-jogo: festa so do mandante com caixa, junto do preparo e fechado no apito', () => {
    const b = base(false)
    salvarPreparoLocal(b, 'p1', { transporte: null, ritual: 'bicho_dobrado', coletiva: null }, 'u1')
    responderEventoLocal(b, 'p1', 'festa_torcida', true, 'u1')
    expect(preparosDoJogoLocal(b, 'p1', 'u1').mandante).toEqual({ transporte: null, ritual: 'bicho_dobrado', coletiva: null, evento: { id: 'festa_torcida', aceito: true } })
    expect(() => responderEventoLocal(b, 'p1', 'festa_torcida', true, 'u2')).toThrow(MSG_PRE_JOGO.festaSoMandante)
    expect(() => responderEventoLocal(b, 'p1', 'churrasco', true, 'u3')).toThrow(MSG_PRE_JOGO.soTecnicos)
    responderEventoLocal(b, 'p1', 'churrasco', false, 'u2')
    expect(preparosDoJogoLocal(b, 'p1', 'u2').visitante?.evento).toEqual({ id: 'churrasco', aceito: false })
    const pobre = base(false)
    const rec = pobre.clubes.find((c) => c.id === 'rec')
    if (rec) rec.caixa = 0
    expect(() => responderEventoLocal(pobre, 'p1', 'festa_torcida', true, 'u1')).toThrow(MSG_PRE_JOGO.semCaixaFesta)
    responderEventoLocal(pobre, 'p1', 'festa_torcida', false, 'u1')
    b.salasRodada = [{ ligaId: 'L', temporada: 1, rodada: 2, abertaEm: 0, comecaEm: 1, prontos: [] }]
    expect(() => responderEventoLocal(b, 'p1', 'festa_torcida', false, 'u1')).toThrow(MSG_PRE_JOGO.fechado)
  })

  it('legado so para o idolo, no fim da temporada', () => {
    const b = base(true, 'entre_temporadas')
    escolherLegadoLocal(b, 'idolo', 'auxiliar_tecnico', 'u1')
    expect(b.jogadores.find((j) => j.id === 'idolo')?.legadoEscolha).toBe('auxiliar_tecnico')
    expect(() => escolherLegadoLocal(b, 'novato', 'camisa_aposentada', 'u1')).toThrow(MSG_PRE_JOGO.legadoSemIdolo)
    expect(() => escolherLegadoLocal(b, 'idolo', 'camisa_aposentada', 'u2')).toThrow(MSG_PRE_JOGO.legadoSoSeu)
    const durante = base(true)
    expect(() => escolherLegadoLocal(durante, 'idolo', 'camisa_aposentada', 'u1')).toThrow(MSG_PRE_JOGO.legadoFechado)
  })
})
