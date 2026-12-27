import { describe, expect, it } from 'vitest'
import { contratacaoQueNaoRendeu, edicaoDaGazeta } from './gazeta'
import type { ClubeDaLiga, LigaResumo, Partida } from '../tipos/dominio'

const clube = (id: string, donoId: string | null = null) =>
  ({ id, nome: `Clube ${id}`, sigla: id, divisao: 'C', donoId, donoApelido: donoId ? 'Zé' : null, cidade: 'Campinas', nomeEstadio: 'Arena' }) as ClubeDaLiga
const liga = { id: 'L', nome: 'Liga dos Amigos', temporadaAtual: 1, rodadaAtual: 2, status: 'temporada' } as LigaResumo

function jogo(rodada: number, m: string, v: string, gm: number, gv: number): Partida {
  return {
    id: `${rodada}${m}${v}`, ligaId: 'L', temporada: 1, rodada, divisao: 'C', fase: 'pontos_corridos', grupo: null, mandanteId: m, visitanteId: v, seed: 1,
    status: 'encerrada', golsMandante: gm, golsVisitante: gv, penaltis: null,
    gols: Array.from({ length: gm }, (_, i) => ({ minuto: 10 + i, time: 0 as const, jogadorId: 'a', nome: 'Artilheiro', assistenciaId: null })),
    noturno: false, automatico: false, mvpNome: 'Artilheiro', mvpNota: 8.2,
  }
}

describe('A Gazeta da Rodada', () => {
  const clubes = [clube('EU', 'eu'), clube('B'), clube('C'), clube('D')]

  it('sem jogos: edicao de pre-temporada com o novo comandante', () => {
    const e = edicaoDaGazeta(clubes[0], liga, clubes, [], [])
    expect(e.edicao).toBe('Edição de pré-temporada')
    expect(e.manchete.titulo).toContain('NOVO COMANDANTE: ZÉ')
  })

  it('manchete do jogo do tecnico, tabela e artilharia; a mesma edicao a cada leitura', () => {
    const partidas = [jogo(1, 'EU', 'B', 4, 0), jogo(1, 'C', 'D', 1, 1)]
    const e = edicaoDaGazeta(clubes[0], liga, clubes, partidas, [])
    expect(e.edicao).toBe('Edição da rodada 1')
    expect(e.manchete.titulo).toBe('CLUBE EU ATROPELA O CLUBE B!')
    expect(e.manchete.texto).toContain('Gols de Artilheiro (4)')
    expect(e.tabela[0]).toEqual({ clubeId: 'EU', pontos: 3, jogos: 1 })
    expect(e.notas.join(' ')).toContain('Artilharia: Artilheiro')
    expect(edicaoDaGazeta(clubes[0], liga, clubes, partidas, [])).toEqual(e)
  })
})

describe('Contratacao cara que ainda nao rendeu', () => {
  const j = (id: string, posicao: 'ATA' | 'MEI' | 'ZAG', precoBase: number, jogosNoClube: number) =>
    ({ id, nome: `Jogador ${id}`, posicao, precoBase, jogosNoClube }) as unknown as Parameters<typeof contratacaoQueNaoRendeu>[0][number]

  it('cobra o atacante mais caro sem gol depois de 4 jogos', () => {
    const elenco = [j('a', 'ATA', 12_000_000, 5), j('b', 'ATA', 20_000_000, 5), j('c', 'ZAG', 30_000_000, 9), j('d', 'MEI', 25_000_000, 2)]
    expect(contratacaoQueNaoRendeu(elenco, new Map([['b', 1]]))?.id).toBe('a')
    expect(contratacaoQueNaoRendeu(elenco, new Map([['a', 1], ['b', 2]]))).toBeNull()
  })
})
