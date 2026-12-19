// Rodada do campeonato: como cada jogo vira placar.
//  * IA x IA: formula rapida (`jogoRapido`), deterministica pela seed do jogo.
//  * Jogo do tecnico ao vivo: a tela roda o motor e manda o resultado (`registroDoMotor`).
//  * Jogo entre dois amigos, ou de quem nao jogou: motor completo SEM comandos, cada time com a
//    sua Prancheta e o Auxiliar Tecnico (`jogarPelaPrancheta`). Sem comandos o jogo e o mesmo em
//    qualquer navegador, entao os dois amigos assistem a mesma partida.
// Depois da rodada, a moral de todos muda pelo resultado (`moralDepoisDoJogo`; o banco repete a conta).
import { regiaoDaUf } from '../cidades'
import { lerRegiao } from '../estadio/cenario'
import { bonusMandante, sortearClima } from '../estadio/clima'
import { completarComABase, contextoDoAmistoso, forcaEstimada, lerPrancheta, montarTime, uniformesDoJogo, type Prancheta } from '../motor/amistoso'
import { escalarNaFormacao, melhorFormacao } from '../motor/escalacao'
import { simularPartida } from '../motor/partida'
import { jogoRapido } from '../motor/rapido'
import type { Comando, JogadorPartida, Lado, ResultadoPartida, TimePartida } from '../motor/tipos'
import type { Arquetipo, Clube, Divisao, GolDaPartida, Partida, ResultadoParaGravar } from '../../tipos/dominio'
import { classificar, type LinhaClassificacao } from './classificacao'

// ---------------------------------------------------------------- moral

/** Moral depois do jogo (proposta de Claude, para o dono conferir): vitoria sobe, derrota desce. */
export const MORAL_RESULTADO = { vitoria: 4, empate: 0, derrota: -6 } as const

/** O Paizao: depois de uma derrota a moral cai so a metade (Secao 3, item 3). */
export function moralDepoisDoJogo(moral: number, golsPro: number, golsContra: number, arquetipo: Arquetipo | null): number {
  let delta: number = golsPro > golsContra ? MORAL_RESULTADO.vitoria : golsPro === golsContra ? MORAL_RESULTADO.empate : MORAL_RESULTADO.derrota
  if (delta < 0 && arquetipo === 'paizao') delta = Math.trunc(delta / 2)
  return Math.max(0, Math.min(100, moral + delta))
}

// ---------------------------------------------------------------- clima do jogo

/** Jogo a noite? (sai do mesmo sorteio de clima da transmissao, pela seed e pelo estadio do mandante) */
export function jogoNoturno(seed: number, mandante: Clube): boolean {
  return sortearClima(seed, lerRegiao(regiaoDaUf(mandante.estado)), mandante.estadio.iluminacao).horario === 'noite'
}

// ---------------------------------------------------------------- IA x IA

/** Placar de um IA x IA pela formula rapida (os 11 que a escalacao automatica poria em campo). */
export function jogarIAxIA(partida: Pick<Partida, 'seed'>, mandante: Clube, visitante: Clube, elencos: readonly [readonly JogadorPartida[], readonly JogadorPartida[]]): ResultadoParaGravar {
  const time = (c: Clube, elenco: readonly JogadorPartida[]) => {
    const completo = completarComABase(c.id, elenco)
    const formacao = melhorFormacao(completo)
    return { clubeId: c.id, formacao, titulares: escalarNaFormacao(completo, formacao).titulares, moral: c.moral }
  }
  const times = [time(mandante, elencos[0]), time(visitante, elencos[1])] as const
  const r = jogoRapido([times[0], times[1]], partida.seed, bonusMandante())
  const nomes = new Map([...times[0].titulares, ...times[1].titulares].map((j) => [j.id, j.nome]))
  return {
    golsMandante: r.placar[0],
    golsVisitante: r.placar[1],
    gols: r.gols.map((g) => ({ minuto: g.minuto, time: g.time, jogadorId: g.jogadorId, nome: nomes.get(g.jogadorId) ?? '', assistenciaId: g.assistenciaId })),
    noturno: jogoNoturno(partida.seed, mandante),
    automatico: true,
    mvpNome: null,
    mvpNota: null,
    comandos: [],
  }
}

// ---------------------------------------------------------------- motor completo

/** Gols do motor no formato guardado no banco. */
export function golsDoMotor(r: ResultadoPartida): GolDaPartida[] {
  const nomes = new Map(r.desempenhos.map((d) => [d.id, d.nome]))
  return r.eventos
    .filter((e) => e.tipo === 'gol' && e.time !== null && e.jogadorId !== null)
    .map((e) => ({ minuto: e.minuto + e.acrescimo, time: e.time as Lado, jogadorId: e.jogadorId as string, nome: nomes.get(e.jogadorId as string) ?? '', assistenciaId: e.outroId }))
}

/** Resultado do motor pronto para gravar (jogo ao vivo do tecnico ou jogo pela Prancheta). */
export function registroDoMotor(r: ResultadoPartida, noturno: boolean, automatico: boolean, comandos: ReadonlyArray<{ passo: number; comando: Comando }>): ResultadoParaGravar {
  return {
    golsMandante: r.placar[0],
    golsVisitante: r.placar[1],
    gols: golsDoMotor(r),
    noturno,
    automatico,
    mvpNome: r.mvp?.nome ?? null,
    mvpNota: r.mvp ? Math.round(r.mvp.nota * 10) / 10 : null,
    comandos: [...comandos],
  }
}

/** Times e contexto de um jogo valendo pontos (sem penaltis: empate e empate). */
export function montarJogoOficial(
  partida: Pick<Partida, 'seed'>,
  clubes: readonly [Clube, Clube],
  elencos: readonly [readonly JogadorPartida[], readonly JogadorPartida[]],
  pranchetas: readonly [Prancheta | null, Prancheta | null],
) {
  const uniformes = uniformesDoJogo(clubes[0], clubes[1])
  const forcas = [forcaEstimada(clubes[0].id, elencos[0]), forcaEstimada(clubes[1].id, elencos[1])]
  const times = ([0, 1] as const).map((l) =>
    montarTime(clubes[l], elencos[l], {
      prancheta: pranchetas[l],
      // Clube de tecnico joga com a Prancheta: sem comandos, o Auxiliar Tecnico troca e muda de plano
      // pelas regras dele, e o motor escolhe os penaltis como a IA
      controle: pranchetas[l] ? 'humano' : 'ia',
      forcaRival: forcas[1 - l],
      uniforme: uniformes[l],
    }),
  ) as [TimePartida, TimePartida]
  const ctx = contextoDoAmistoso(partida.seed, clubes[0], false)
  return { times, ctx, uniformes }
}

/** Jogo pela Prancheta e o Auxiliar dos dois lados (amigos x amigos, ou o tecnico que nao jogou). */
export function jogarPelaPrancheta(
  partida: Pick<Partida, 'seed'>,
  clubes: readonly [Clube, Clube],
  elencos: readonly [readonly JogadorPartida[], readonly JogadorPartida[]],
  pranchetas: readonly [Prancheta | null, Prancheta | null],
): ResultadoParaGravar {
  const { times, ctx } = montarJogoOficial(partida, clubes, elencos, pranchetas)
  return registroDoMotor(simularPartida(times, ctx), ctx.clima.horario === 'noite', true, [])
}

// ---------------------------------------------------------------- situacao da rodada

export type TipoDeJogo = 'ia' | 'tecnico' | 'amigos'

/** Quem decide o jogo: so IA, um tecnico contra a IA, ou dois amigos. */
export function tipoDeJogo(p: Pick<Partida, 'mandanteId' | 'visitanteId'>, humanos: ReadonlySet<string>): TipoDeJogo {
  const n = (humanos.has(p.mandanteId) ? 1 : 0) + (humanos.has(p.visitanteId) ? 1 : 0)
  return n === 0 ? 'ia' : n === 1 ? 'tecnico' : 'amigos'
}

export interface SituacaoDaRodada {
  rodada: number
  jogos: Partida[]
  /** Jogos com tecnico que ainda nao terminaram. */
  faltamTecnicos: Partida[]
  /** IA x IA ainda sem placar (o navegador de quem fecha a rodada calcula). */
  faltamIA: Partida[]
  /** Todo jogo com tecnico ja terminou: a rodada pode ser fechada. */
  prontaParaFechar: boolean
}

export function situacaoDaRodada(partidas: readonly Partida[], rodada: number, humanos: ReadonlySet<string>): SituacaoDaRodada {
  const jogos = partidas.filter((p) => p.rodada === rodada)
  const abertos = jogos.filter((p) => p.status !== 'encerrada')
  const faltamTecnicos = abertos.filter((p) => tipoDeJogo(p, humanos) !== 'ia')
  return {
    rodada,
    jogos,
    faltamTecnicos,
    faltamIA: abertos.filter((p) => tipoDeJogo(p, humanos) === 'ia'),
    prontaParaFechar: jogos.length > 0 && faltamTecnicos.length === 0,
  }
}

/** Proximo jogo do clube na temporada (o da rodada atual, se ainda nao jogou; senao o seguinte). */
export function proximoJogo(partidas: readonly Partida[], clubeId: string): Partida | null {
  return (
    partidas
      .filter((p) => p.status !== 'encerrada' && (p.mandanteId === clubeId || p.visitanteId === clubeId))
      .sort((a, b) => a.rodada - b.rodada)[0] ?? null
  )
}

// ---------------------------------------------------------------- regras do registro (iguais as do banco)

/** Mensagens iguais as das funcoes registrar_partida e concluir_rodada do banco. */
export const MSG_TEMPORADA = {
  entrar: 'Entre com seu apelido antes de jogar.',
  jogoNaoEncontrado: 'Jogo não encontrado.',
  jogoDaIA: 'Jogo da IA: o placar sai quando a rodada fecha.',
  soTecnicos: 'Só os técnicos do jogo registram o resultado.',
  amigosPelaPrancheta: 'Jogo entre amigos é pela Prancheta (a partida ao vivo entre amigos ainda não chegou).',
  jaTerminou: 'Este jogo já terminou.',
  foraDaRodada: 'Este jogo não é da rodada atual.',
  resultadoInvalido: 'Resultado inválido.',
  soQuemJoga: 'Só quem joga nesta liga fecha a rodada.',
  semTemporada: 'A temporada não está em andamento.',
  rodadaFutura: 'Esta rodada ainda não começou.',
  jogoDeOutraRodada: 'Resultado de um jogo que não é desta rodada.',
  jogoDeTecnico: 'Jogo de técnico não entra no fechamento da rodada.',
  faltamJogos: 'Ainda faltam jogos nesta rodada.',
  soTecnicoPrancheta: 'Só o técnico do clube mexe na prancheta.',
} as const

export const MAX_GOLS_NO_JOGO = 30
export const MAX_COMANDOS_NO_JOGO = 300

/** O resultado faz sentido? (temporada_resultado_valido no banco) */
export function resultadoValido(r: ResultadoParaGravar): boolean {
  const gols = (n: number) => Number.isInteger(n) && n >= 0 && n <= MAX_GOLS_NO_JOGO
  return (
    gols(r.golsMandante) &&
    gols(r.golsVisitante) &&
    Array.isArray(r.gols) &&
    r.gols.length === r.golsMandante + r.golsVisitante &&
    Array.isArray(r.comandos) &&
    r.comandos.length <= MAX_COMANDOS_NO_JOGO &&
    (r.mvpNota === null || (r.mvpNota >= 0 && r.mvpNota <= 10))
  )
}

// ---------------------------------------------------------------- jogos da rodada sem tecnico no comando

/**
 * Prancheta que vale no jogo sem comandos: a do banco (a mesma em todo navegador). Clube da IA, ou
 * tecnico que nunca salvou a prancheta, joga com a tatica que a IA escolhe para o elenco.
 */
export function pranchetaDoClube(c: Clube): Prancheta | null {
  return c.donoId && c.prancheta ? lerPrancheta(c.prancheta) : null
}

/** Placar de todos os IA x IA que faltam (o navegador de quem fecha a rodada calcula). */
export function resultadosDaIA(
  jogos: readonly Partida[],
  clube: (id: string) => Clube | undefined,
  elenco: (clubeId: string) => readonly JogadorPartida[],
): Array<{ partidaId: string; resultado: ResultadoParaGravar }> {
  return jogos.flatMap((p) => {
    const m = clube(p.mandanteId)
    const v = clube(p.visitanteId)
    if (!m || !v) return []
    return [{ partidaId: p.id, resultado: jogarIAxIA(p, m, v, [elenco(m.id), elenco(v.id)]) }]
  })
}

/** Jogo de tecnico sem ninguem no comando (amigos x amigos, ou quem nao vai jogar ao vivo). */
export function jogoPelaPranchetaDe(p: Partida, clube: (id: string) => Clube | undefined, elenco: (clubeId: string) => readonly JogadorPartida[]): ResultadoParaGravar | null {
  const m = clube(p.mandanteId)
  const v = clube(p.visitanteId)
  if (!m || !v) return null
  return jogarPelaPrancheta(p, [m, v], [elenco(m.id), elenco(v.id)], [pranchetaDoClube(m), pranchetaDoClube(v)])
}

// ---------------------------------------------------------------- tabela

/** Classificacao de uma divisao com os jogos ja encerrados (os outros ainda nao contam). */
export function tabelaDaDivisao(clubes: readonly Clube[], partidas: readonly Partida[], divisao: Divisao): LinhaClassificacao[] {
  const daDivisao = clubes.filter((c) => c.divisao === divisao)
  const nomes = new Map(daDivisao.map((c) => [c.id, c.nome]))
  return classificar(
    daDivisao.map((c) => c.id),
    partidas.filter((p) => p.divisao === divisao && p.status === 'encerrada'),
    (id) => nomes.get(id) ?? '',
  )
}

/** Posicao do clube na tabela da sua divisao (1 = lider), ou null antes do 1o jogo da divisao. */
export function posicaoNaTabela(clube: Clube, clubes: readonly Clube[], partidas: readonly Partida[]): number | null {
  if (!partidas.some((p) => p.divisao === clube.divisao && p.status === 'encerrada')) return null
  const i = tabelaDaDivisao(clubes, partidas, clube.divisao).findIndex((l) => l.clubeId === clube.id)
  return i < 0 ? null : i + 1
}

/** Ultima rodada do calendario da divisao (0 sem jogos). */
export function ultimaRodada(partidas: readonly Partida[], divisao?: Divisao): number {
  return partidas.reduce((max, p) => (divisao && p.divisao !== divisao ? max : Math.max(max, p.rodada)), 0)
}
