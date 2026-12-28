import { describe, expect, it } from 'vitest'
import type { Clube, Jogador, LigaResumo, Partida, Trofeu } from '../tipos/dominio'
import {
  CONQUISTAS,
  conquistasDoTecnico,
  efeitosAtivos,
  evolucaoDaVirada,
  fotografar,
  frasePelaSeed,
  juntarConquistas,
  lerFoto,
  maestriaDoTreino,
  movimentoNaTabela,
  pontosAte,
  resumoDaRodada,
} from './rpg'

const clube = (id: string, extra: Partial<Clube> = {}): Clube =>
  ({ id, nome: `Clube ${id}`, sigla: id, divisao: 'C', moral: 70, entrosamento: 50, caixa: 5_000_000, rodadasNoVermelho: 0, emprestimo: null, obra: null, ...extra }) as unknown as Clube
const jogador = (id: string, extra: Partial<Jogador> = {}): Jogador => ({ id, nome: `J ${id}`, posicao: 'MEI', overall: 60, idade: 22, ...extra }) as unknown as Jogador
let n = 0
const jogo = (rodada: number, m: string, v: string, gm: number, gv: number, extra: Partial<Partida> = {}): Partida =>
  ({ id: `p${++n}`, temporada: 1, rodada, divisao: 'C', fase: 'pontos_corridos', mandanteId: m, visitanteId: v, golsMandante: gm, golsVisitante: gv, status: 'encerrada', penaltis: null, gols: [], ...extra }) as unknown as Partida
const liga = (extra: Partial<LigaResumo> = {}) => ({ rodadaAtual: 5, temporadaAtual: 1, modo: 'carreira', status: 'temporada', ...extra }) as unknown as LigaResumo

describe('efeitos ativos', () => {
  it('clube normal nao tem efeito nenhum', () => {
    expect(efeitosAtivos(clube('A'), [jogador('1')], liga(), [])).toEqual([])
  })
  it('moral e entrosamento viram efeito com o numero que vale em campo', () => {
    const e = efeitosAtivos(clube('A', { moral: 85, entrosamento: 30 }), [], liga(), [])
    expect(e.find((x) => x.id === 'moral')?.efeito).toContain('+1,5')
    expect(e.find((x) => x.id === 'moral')?.tom).toBe('bom')
    expect(e.find((x) => x.id === 'entrosamento')?.efeito).toContain('-2')
    expect(e.find((x) => x.id === 'entrosamento')?.tom).toBe('ruim')
  })
  it('DM, suspensos, pendurados, cansados, vermelho, banco e obra', () => {
    const elenco = [
      jogador('1', { lesaoRodadas: 3 }),
      jogador('2', { lesaoRodadas: 1 }),
      jogador('3', { suspensoRodadas: 1, amarelosAcumulados: 2 }),
      jogador('4', { amarelosAcumulados: 2 }),
      jogador('5', { energia: 60 }),
    ]
    const c = clube('A', { caixa: -1, rodadasNoVermelho: 1, emprestimo: { plano: 'curto', valor: 1, total: 1, parcela: 1_000_000, parcelasRestantes: 4, saldo: 1 }, obra: { setor: 'arquibancada', rodadasRestantes: 2 } })
    const e = efeitosAtivos(c, elenco, liga(), [])
    const ids = e.map((x) => x.id)
    expect(ids).toEqual(['dm', 'suspenso', 'pendurado', 'cansado', 'vermelho', 'banco', 'obra'])
    expect(e.find((x) => x.id === 'dm')?.duracao).toContain('3 rodadas')
    expect(e.find((x) => x.id === 'pendurado')?.efeito).toContain('1 jogador')
    expect(e.find((x) => x.id === 'vermelho')?.duracao).toContain('2 rodadas')
    expect(e.find((x) => x.id === 'obra')?.efeito).toContain('25%')
  })
  it('Manto Sagrado depois de 4 vitorias seguidas fora; nada na Copa', () => {
    const jogos = [1, 2, 3, 4].map((r) => jogo(r, `X${r}`, 'A', 0, 1))
    expect(efeitosAtivos(clube('A'), [], liga(), jogos).map((x) => x.id)).toContain('manto')
    expect(efeitosAtivos(clube('A'), [], liga({ modo: 'copa' }), jogos).map((x) => x.id)).not.toContain('manto')
  })
})

describe('foto da Sede, resumo da rodada e subiu de nivel', () => {
  const elenco = [jogador('1', { overall: 60 }), jogador('2', { overall: 70 })]
  it('a foto volta igual do texto e texto estranho vira null', () => {
    const f = fotografar(liga(), clube('A'), elenco, [], 3)
    expect(lerFoto(JSON.stringify(f))).toEqual(f)
    expect(lerFoto('{')).toBeNull()
    expect(lerFoto('{"versao":2}')).toBeNull()
    expect(lerFoto(null)).toBeNull()
  })
  it('so resume quando a rodada fecha, com os jogos novos e o que mudou', () => {
    const j1 = jogo(4, 'A', 'B', 2, 1)
    const antes = fotografar(liga({ rodadaAtual: 4 }), clube('A', { moral: 70, caixa: 1_000_000 }), elenco, [], 10)
    const mesmaRodada = fotografar(liga({ rodadaAtual: 4 }), clube('A'), elenco, [j1], 8)
    expect(resumoDaRodada(antes, mesmaRodada, 'A', [j1])).toBeNull()
    const agora = fotografar(liga({ rodadaAtual: 5 }), clube('A', { moral: 74, caixa: 2_500_000 }), elenco, [j1], 8)
    const r = resumoDaRodada(antes, agora, 'A', [j1])
    expect(r?.jogos).toHaveLength(1)
    expect(r?.jogos[0]).toMatchObject({ golsPro: 2, golsContra: 1, resultado: 'vitoria', emCasa: true, rivalId: 'B' })
    expect(r?.caixa).toBe(1_500_000)
    expect(r?.moral).toEqual([70, 74])
    expect(r?.posicao).toEqual([10, 8])
    expect(r?.ate).toBe(4)
    // Jogo ja visto na foto nao repete
    expect(resumoDaRodada(agora, fotografar(liga({ rodadaAtual: 6 }), clube('A'), elenco, [j1], 8), 'A', [j1])?.jogos).toHaveLength(0)
  })
  it('penaltis decidem o resultado do mata-mata; o fim da temporada tambem fecha', () => {
    const final = jogo(30, 'B', 'A', 1, 1, { fase: 'final', penaltis: [3, 4] })
    const antes = fotografar(liga({ rodadaAtual: 30 }), clube('A'), elenco, [], 1)
    const agora = fotografar(liga({ rodadaAtual: 30, status: 'entre_temporadas' }), clube('A'), elenco, [final], 1)
    expect(resumoDaRodada(antes, agora, 'A', [final])?.jogos[0].resultado).toBe('vitoria')
  })
  it('temporada nova nao resume rodada; mostra quem mudou de OVR, quem mais subiu primeiro', () => {
    const antes = fotografar(liga({ temporadaAtual: 1 }), clube('A'), [...elenco, jogador('3', { overall: 50 })], [], 1)
    const novo = [jogador('1', { overall: 63 }), jogador('2', { overall: 69 }), jogador('3', { overall: 50 }), jogador('4', { overall: 55 })]
    const agora = fotografar(liga({ temporadaAtual: 2, rodadaAtual: 1 }), clube('A'), novo, [], null)
    expect(resumoDaRodada(antes, agora, 'A', [])).toBeNull()
    const ev = evolucaoDaVirada(antes, 2, novo)
    expect(ev?.map((e) => [e.id, e.antes, e.depois])).toEqual([
      ['1', 60, 63],
      ['2', 70, 69],
    ])
    expect(evolucaoDaVirada(antes, 1, novo)).toBeNull()
    expect(evolucaoDaVirada(null, 2, novo)).toBeNull()
  })
})

describe('conquistas do tecnico', () => {
  const clubes = [clube('A'), clube('B'), clube('GRANDE', { divisao: 'A' })]
  it('pelos jogos: primeira vitoria, goleada, muralha, embalado, virada e matador de gigantes', () => {
    const jogos = [
      jogo(1, 'A', 'B', 4, 0),
      jogo(2, 'B', 'A', 0, 1),
      jogo(3, 'A', 'B', 2, 0),
      jogo(4, 'A', 'B', 2, 1, { gols: [{ minuto: 10, time: 1, jogadorId: 'x', nome: 'x', assistenciaId: null }, { minuto: 50, time: 0, jogadorId: 'y', nome: 'y', assistenciaId: null }, { minuto: 80, time: 0, jogadorId: 'y', nome: 'y', assistenciaId: null }] }),
      jogo(5, 'GRANDE', 'A', 0, 1, { divisao: 'CB' } as Partial<Partida>),
    ]
    expect(conquistasDoTecnico('A', [], jogos, clubes)).toEqual(['primeira_vitoria', 'goleada', 'muralha', 'embalado', 'virada', 'gigante'])
    expect(conquistasDoTecnico('B', [], jogos, clubes)).toEqual([])
  })
  it('pelos trofeus: acesso, rei do acesso, campeao e copeiro', () => {
    const t = (tipo: Trofeu['tipo'], divisao: Trofeu['divisao'], temporada: number) => ({ id: `${tipo}${temporada}`, ligaId: 'l', clubeId: 'A', temporada, tipo, divisao, descricao: '' })
    expect(conquistasDoTecnico('A', [t('acesso', 'C', 1)], [], clubes)).toEqual(['acesso'])
    expect(conquistasDoTecnico('A', [t('acesso', 'C', 1), t('acesso', 'B', 2), t('campeao', 'CB', 2)], [], clubes)).toEqual(['acesso', 'rei_do_acesso', 'campeao', 'copeiro'])
  })
  it('uma vez ganha, fica; ordem sempre a da lista', () => {
    expect(juntarConquistas(['campeao'], ['primeira_vitoria', 'campeao'])).toEqual(['primeira_vitoria', 'campeao'])
    expect(juntarConquistas(['inventada'], [])).toEqual([])
    expect(Object.keys(CONQUISTAS).length).toBeGreaterThanOrEqual(8)
  })
})

describe('maestria do treino', () => {
  it('faixas de 50 (inicio) a 95 (teto)', () => {
    expect(maestriaDoTreino(25)).toMatchObject({ nivel: 'destreinado', proximo: 25 })
    expect(maestriaDoTreino(50)).toMatchObject({ nivel: 'aprendiz', proximo: 15 })
    expect(maestriaDoTreino(66)).toMatchObject({ nivel: 'treinado', proximo: 14 })
    expect(maestriaDoTreino(80)).toMatchObject({ nivel: 'mestre', proximo: 10 })
    expect(maestriaDoTreino(95)).toMatchObject({ nivel: 'lenda', proximo: null })
  })
})

describe('tabela com setas', () => {
  it('compara a tabela antes e depois da ultima rodada', () => {
    const jogos = [jogo(1, 'A', 'B', 1, 0), jogo(1, 'C', 'D', 0, 0), jogo(2, 'B', 'C', 3, 0), jogo(2, 'D', 'A', 0, 0)]
    const mov = movimentoNaTabela(['A', 'B', 'C', 'D'], jogos)
    // Depois da 1a: A, C, D, B. Depois da 2a: A 4, B 3, D 2, C 1
    expect(mov.get('A')).toBeUndefined()
    expect(mov.get('B')).toBe(2)
    expect(mov.get('C')).toBe(-2)
    expect(mov.get('D')).toBeUndefined()
    expect(movimentoNaTabela(['A', 'B'], [jogo(1, 'A', 'B', 1, 0)]).size).toBe(0)
  })
  it('pontos ate uma posicao', () => {
    const linhas = [
      { clubeId: 'A', pontos: 10 },
      { clubeId: 'B', pontos: 7 },
      { clubeId: 'C', pontos: 3 },
    ]
    expect(pontosAte(linhas, 'C', 1)).toBe(7)
    expect(pontosAte(linhas, 'A', 2)).toBe(-3)
    expect(pontosAte(linhas, 'X', 1)).toBeNull()
  })
})

describe('frases', () => {
  it('a mesma seed da a mesma frase, inclusive negativa', () => {
    expect(frasePelaSeed(7, ['a', 'b', 'c'])).toBe('b')
    expect(frasePelaSeed(-7, ['a', 'b', 'c'])).toBe('b')
  })
})
