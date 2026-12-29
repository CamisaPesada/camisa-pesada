// Rodada do campeonato: como cada jogo vira placar.
//  * IA x IA: formula rapida (`jogoRapido`), deterministica pela seed do jogo.
//  * Jogo do tecnico ao vivo: a tela roda o motor e manda o resultado (`registroDoMotor`).
//  * Jogo entre dois amigos, ou de quem nao jogou: motor completo SEM comandos, cada time com a
//    sua Prancheta e o Auxiliar Tecnico (`jogarPelaPrancheta`). Sem comandos o jogo e o mesmo em
//    qualquer navegador, entao os dois amigos assistem a mesma partida.
// Depois da rodada, a moral de todos muda pelo resultado (`moralDepoisDoJogo`; o banco repete a conta).
import { regiaoDaUf } from '../cidades'
import { lerRegiao } from '../estadio/cenario'
import { bonusMandante, efeitoDaArquibancada, sortearClima } from '../estadio/clima'
import { completarComABase, contextoDoAmistoso, forcaEstimada, lerPrancheta, montarTime, pouparNaPrancheta, uniformesDoJogo, type Prancheta } from '../motor/amistoso'
import { escalarPoupando, melhorFormacao } from '../motor/escalacao'
import { simularPartida } from '../motor/partida'
import { jogoRapido } from '../motor/rapido'
import type { Comando, ContextoPartida, JogadorPartida, Lado, ResultadoPartida, TimePartida } from '../motor/tipos'
import { criarRng, hashSeed } from '../prng'
import { JOGOS_MANTO_SAGRADO, JOGOS_PRESSAO_ARQUIBANCADA, MORAL_MANTO_SAGRADO, MORAL_PRESSAO_ARQUIBANCADA, SEM_SITUACAO, decisaoDoJogo, importanciaDoJogo, situacaoAntesDoJogo, tabelaPontosCorridos, type SituacaoAntesDoJogo } from './fases'
import type { Arquetipo, Clube, Divisao, DivisaoDoJogo, GolDaPartida, Partida, ResultadoParaGravar } from '../../tipos/dominio'
import { campoNeutro } from '../competicoes'
import type { LinhaClassificacao } from './classificacao'
import { condicaoDoMotor, condicaoDoRapido } from './condicao'
import { aplicarPreJogo, dadosPreJogoDe, SEM_ROLAGENS, type ExtrasDoPreJogo } from './preJogo'

// ---------------------------------------------------------------- moral

/**
 * Moral depois do jogo (revisao de 2026-12-25, pedido do dono depois da auditoria: antes era +4/-6 sem
 * volta e a liga rachava ao meio, metade com moral zero). Antes do resultado a moral anda 15% do caminho
 * de volta para 70 (o normal); depois vitoria +4, empate 0, derrota -4 (Paizao -2). Equilibrio: quem
 * ganha muito fica em ~80-85, quem perde muito em ~55-60. Na virada todos voltam a 70 (`MORAL_NORMAL`).
 */
export const MORAL_RESULTADO = { vitoria: 4, empate: 0, derrota: -4 } as const
export const MORAL_NORMAL = 70
/** Volta ao normal em porcentagem inteira (conta inteira, igual no banco: trunca para o lado do 70). */
export const MORAL_VOLTA_AO_NORMAL = 15

/** O Paizao: depois de uma derrota a moral cai so a metade (Secao 3, item 3). O banco repete em `temporada_moral_depois`. */
export function moralDepoisDoJogo(moral: number, golsPro: number, golsContra: number, arquetipo: Arquetipo | null): number {
  let delta: number = golsPro > golsContra ? MORAL_RESULTADO.vitoria : golsPro === golsContra ? MORAL_RESULTADO.empate : MORAL_RESULTADO.derrota
  if (delta < 0 && arquetipo === 'paizao') delta = Math.trunc(delta / 2)
  const voltou = moral + Math.trunc(((MORAL_NORMAL - moral) * MORAL_VOLTA_AO_NORMAL) / 100)
  return Math.max(0, Math.min(100, voltou + delta))
}

// ---------------------------------------------------------------- clima do jogo

/** Jogo a noite? (sai do mesmo sorteio de clima da transmissao, pela seed e pelo estadio do mandante) */
export function jogoNoturno(seed: number, mandante: Clube): boolean {
  return sortearClima(seed, lerRegiao(regiaoDaUf(mandante.estado)), mandante.estadio.iluminacao).horario === 'noite'
}

// ---------------------------------------------------------------- IA x IA

/** Placar de um IA x IA pela formula rapida (os 11 que a escalacao automatica poria em campo). */
export function jogarIAxIA(
  partida: Pick<Partida, 'seed'> & Partial<Pick<Partida, 'fase'>>,
  mandante: Clube,
  visitante: Clube,
  elencos: readonly [readonly JogadorPartida[], readonly JogadorPartida[]],
  decisao: ContextoPartida['decisao'] = null,
): ResultadoParaGravar {
  const time = (c: Clube, elenco: readonly JogadorPartida[]) => {
    const completo = completarComABase(c.id, elenco)
    const formacao = melhorFormacao(completo)
    // A IA poupa quem esta cansado (abaixo de 70) quando tem reserva descansado na posicao
    return { clubeId: c.id, formacao, titulares: escalarPoupando(completo, formacao).titulares, moral: c.moral }
  }
  const times = [time(mandante, elencos[0]), time(visitante, elencos[1])] as const
  // Final da Copa e Mundial em campo neutro: sem o bonus do mandante
  const r = jogoRapido([times[0], times[1]], partida.seed, campoNeutro(partida) ? 0 : bonusMandante([efeitoDaArquibancada(mandante.estadio.arquibancada)]))
  const nomes = new Map([...times[0].titulares, ...times[1].titulares].map((j) => [j.id, j.nome]))
  const empate = (p: readonly [number, number]) => !!decisao && p[0] + decisao.agregado[0] === p[1] + decisao.agregado[1]
  const placar: [number, number] = [r.placar[0], r.placar[1]]
  const golsDoJogo = [...r.gols]
  // Jogo unico empatado: prorrogacao rapida (os gols dos primeiros 30' de um 2o jogo rapido, com a seed propria)
  if (decisao?.prorrogacao && empate(placar)) {
    const extra = jogoRapido([times[0], times[1]], hashSeed(partida.seed, 'prorrogacao'), campoNeutro(partida) ? 0 : bonusMandante([efeitoDaArquibancada(mandante.estadio.arquibancada)]))
    for (const g of extra.gols.filter((x) => x.minuto <= MINUTOS_PRORROGACAO)) {
      placar[g.time]++
      golsDoJogo.push({ ...g, minuto: 90 + g.minuto })
    }
  }
  // Ainda empatado (no jogo ou no placar somado da volta): penaltis
  const empatado = decisao?.penaltis && empate(placar)
  return {
    golsMandante: placar[0],
    golsVisitante: placar[1],
    penaltis: empatado ? penaltisDaIA(partida.seed, [times[0].titulares, times[1].titulares]) : null,
    gols: golsDoJogo.map((g) => ({ minuto: g.minuto, time: g.time, jogadorId: g.jogadorId, nome: nomes.get(g.jogadorId) ?? '', assistenciaId: g.assistenciaId })),
    noturno: jogoNoturno(partida.seed, mandante),
    automatico: true,
    mvpNome: null,
    mvpNota: null,
    comandos: [],
    // So quem e da liga (o Garoto da Base nao tem ficha): o banco tambem confere o clube
    condicao: condicaoDoRapido(r, [...times[0].titulares, ...times[1].titulares].filter((j) => !j.id.startsWith('base-'))),
  }
}

/** Minutos da prorrogacao (2 x 15'). */
const MINUTOS_PRORROGACAO = 30

/** Numeros da disputa de penaltis rapida (IA x IA): chance de gol de cada cobranca. */
export const PENALTIS_RAPIDOS = { base: 0.75, pesoBatedor: 1 / 200, pesoGoleiro: 1 / 250, minimo: 0.5, maximo: 0.92, cobrancas: 5, limite: 40 } as const

/**
 * Disputa de penaltis sem tela (IA x IA): os 5 melhores batedores de cada lado contra o goleiro rival,
 * 5 cobrancas e depois alternadas ate alguem errar. Sempre tem vencedor (Regra R2: pela seed do jogo).
 */
export function penaltisDaIA(seed: number, titulares: readonly [readonly JogadorPartida[], readonly JogadorPartida[]]): [number, number] {
  const P = PENALTIS_RAPIDOS
  const rng = criarRng(hashSeed(seed, 'penaltis-rapidos'))
  const batedores = titulares.map((t) => [...t].filter((j) => j.posicao !== 'GOL').sort((a, b) => b.ficha.cobrancaDePenalti - a.ficha.cobrancaDePenalti || a.id.localeCompare(b.id)))
  const goleiro = titulares.map((t) => t.find((j) => j.posicao === 'GOL')?.ficha.defesaDePenalti ?? 40)
  const chance = (l: 0 | 1, i: number) => {
    const lista = batedores[l]
    const cobranca = lista.length ? lista[i % Math.min(lista.length, 11)].ficha.cobrancaDePenalti : 40
    return Math.min(P.maximo, Math.max(P.minimo, P.base + (cobranca - 60) * P.pesoBatedor - (goleiro[1 - l] - 60) * P.pesoGoleiro))
  }
  const placar: [number, number] = [0, 0]
  for (let i = 0; i < P.cobrancas; i++) {
    for (const l of [0, 1] as const) {
      if (rng.chance(chance(l, i))) placar[l]++
      // Acabou antes: quem esta atras nao alcanca mais com as cobrancas que restam
      const restam0 = P.cobrancas - (i + 1)
      const restam1 = P.cobrancas - (l === 1 ? i + 1 : i)
      if (placar[0] + restam0 < placar[1] || placar[1] + restam1 < placar[0]) return placar
    }
  }
  for (let i = P.cobrancas; i < P.limite; i++) {
    const a = rng.chance(chance(0, i))
    const b = rng.chance(chance(1, i))
    if (a) placar[0]++
    if (b) placar[1]++
    if (a !== b) return placar
  }
  // Ninguem errou em 40 cobrancas (quase impossivel): o mandante (melhor campanha) leva por um
  placar[0]++
  return placar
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
    penaltis: r.penaltis ? [r.penaltis[0], r.penaltis[1]] : null,
    gols: golsDoMotor(r),
    noturno,
    automatico,
    mvpNome: r.mvp?.nome ?? null,
    mvpNota: r.mvp ? Math.round(r.mvp.nota * 10) / 10 : null,
    comandos: [...comandos],
    condicao: condicaoDoMotor(r),
  }
}

/** Times e contexto de um jogo valendo pontos (sem penaltis: empate e empate). */
export function montarJogoOficial(
  partida: Pick<Partida, 'seed'> & Partial<Pick<Partida, 'fase'>>,
  clubes: readonly [Clube, Clube],
  elencos: readonly [readonly JogadorPartida[], readonly JogadorPartida[]],
  pranchetas: readonly [Prancheta | null, Prancheta | null],
  decisao: ContextoPartida['decisao'] = null,
  preJogo: ExtrasDoPreJogo | null = null,
  situacao: SituacaoAntesDoJogo = SEM_SITUACAO,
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
  // Volta do mata-mata: penaltis se o placar somado empatar (sem prorrogacao)
  const ctx: ContextoPartida = { ...contextoDoAmistoso(partida.seed, clubes[0], false), decisao, importancia: importanciaDoJogo({ fase: partida.fase ?? 'pontos_corridos' }), naZonaDeRebaixamento: [situacao.zona[0], situacao.zona[1]] }
  // Final da Copa (Relampago ou da Carreira) e Mundial em campo neutro
  if (campoNeutro(partida)) ctx.bonusMandante = 0
  // Mistica da campanha: Manto Sagrado (visitante) e Pressao da Arquibancada (mandante)
  const mistica: string[] = []
  if (situacao.manto[1]) {
    times[1] = { ...times[1], moral: Math.min(100, times[1].moral + MORAL_MANTO_SAGRADO) }
    mistica.push(`Manto Sagrado: ${clubes[1].nome} chega com ${JOGOS_MANTO_SAGRADO}+ vitórias seguidas fora de casa (+${MORAL_MANTO_SAGRADO} de moral).`)
  }
  if (situacao.pressao[0]) {
    times[0] = { ...times[0], moral: Math.max(0, times[0].moral + MORAL_PRESSAO_ARQUIBANCADA) }
    mistica.push(`Pressão da Arquibancada: a torcida do ${clubes[0].nome} cobra depois de ${JOGOS_PRESSAO_ARQUIBANCADA} derrotas seguidas em casa (${MORAL_PRESSAO_ARQUIBANCADA} de moral até vencer em casa).`)
  }
  if (!preJogo) return { times, ctx, uniformes, avisos: mistica, rolagens: SEM_ROLAGENS }
  // Marco 6: viagem, carta de estrada, rituais, coletiva, classico e idolos (iguais nos dois navegadores)
  const r = aplicarPreJogo(times, ctx, dadosPreJogoDe(partida.seed, clubes, preJogo, campoNeutro(partida)))
  return { times: r.times, ctx: r.ctx, uniformes, avisos: [...mistica, ...r.avisos], rolagens: r.rolagens }
}

/** Jogo pela Prancheta e o Auxiliar dos dois lados (amigos x amigos, ou o tecnico que nao jogou). */
export function jogarPelaPrancheta(
  partida: Pick<Partida, 'seed'> & Partial<Pick<Partida, 'fase'>>,
  clubes: readonly [Clube, Clube],
  elencos: readonly [readonly JogadorPartida[], readonly JogadorPartida[]],
  pranchetas: readonly [Prancheta | null, Prancheta | null],
  decisao: ContextoPartida['decisao'] = null,
  preJogo: ExtrasDoPreJogo | null = null,
  situacao: SituacaoAntesDoJogo = SEM_SITUACAO,
): ResultadoParaGravar {
  // O Auxiliar poupa os titulares cansados (abaixo de 70) quando tem reserva descansado na posicao
  const poupadas = ([0, 1] as const).map((l) => {
    const p = pranchetas[l]
    return p ? pouparNaPrancheta(clubes[l].id, elencos[l], p).prancheta : null
  }) as [Prancheta | null, Prancheta | null]
  const { times, ctx } = montarJogoOficial(partida, clubes, elencos, poupadas, decisao, preJogo, situacao)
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
  amigosPelaPrancheta: 'Jogo entre amigos é ao vivo (os dois entram em campo) ou pela Prancheta.',
  classicoRolando: 'O clássico está rolando ao vivo agora: espere os técnicos terminarem.',
  jaTerminou: 'Este jogo já terminou.',
  foraDaRodada: 'Este jogo não é da rodada atual.',
  resultadoInvalido: 'Resultado inválido.',
  rodadaNaoComecou: 'A rodada ainda não começou: todos clicam em "Estou pronto" na Sala da Rodada.',
  tecnicoNaSala: 'O técnico deste jogo está na Sala da Rodada: só ele joga o próprio jogo.',
  rivalNaSala: 'Seu rival está na Sala da Rodada: joguem o clássico ao vivo.',
  placaresNaoBateram: 'Os placares dos dois navegadores não bateram: o criador da liga grava este jogo pela Prancheta.',
  pranchetaTravada: 'A rodada já começou: a prancheta fica travada até o clássico acabar. No jogo, mude o time pela Prancheta ao vivo.',
  soQuemJoga: 'Só quem joga nesta liga fecha a rodada.',
  semTemporada: 'A temporada não está em andamento.',
  rodadaFutura: 'Esta rodada ainda não começou.',
  jogoDeOutraRodada: 'Resultado de um jogo que não é desta rodada.',
  jogoDeTecnico: 'Jogo de técnico não entra no fechamento da rodada.',
  faltamJogos: 'Ainda faltam jogos nesta rodada.',
  soTecnicoPrancheta: 'Só o técnico do clube mexe na prancheta.',
  faltamPenaltis: 'Empate no placar somado: o jogo de volta precisa dos pênaltis.',
  semFimDeTemporada: 'A temporada ainda não terminou.',
  soCriadorVira: 'Só o criador da liga começa a temporada nova.',
  aposentarSoNoFim: 'A aposentadoria é decidida no fim da temporada.',
  aposentarSoVeterano: 'Só jogadores de 34 anos ou mais podem se aposentar.',
  aposentarSoSeu: 'Só o técnico do clube decide quem se aposenta.',
} as const

/** Sala da Rodada (marcar_pronto_rodada e comecar_rodada_sem_quem_falta no banco: mesmas mensagens). */
export const MSG_SALA = {
  semClube: 'Você não comanda um clube nesta liga.',
  semLiga: 'Liga não encontrada.',
  semRodada: 'Não há rodada aberta agora.',
  semJogo: 'Seu clube não tem jogo para jogar nesta rodada.',
  jaComecou: 'A rodada já começou.',
  soCriador: 'Só o criador da liga começa a rodada sem quem falta.',
  prontoAntes: 'Clique em "Estou pronto" antes de começar sem quem falta.',
  espereUmMinuto: 'Espere pelo menos 1 minuto de Sala aberta antes de começar sem quem falta.',
} as const

/** Contagem 3, 2, 1 quando ha mais de um tecnico na sala (sozinho, comeca na hora). */
export const ESPERA_SALA_MS = 4000
/** O criador pode comecar sem quem falta depois de 1 minuto de sala aberta. */
export const ESPERA_SEM_QUEM_FALTA_MS = 60_000

/** Placar plausivel (auditoria OT-01). 12 era pouco: num jogo muito desigual o motor passa disso (0 x 13). */
export const MAX_GOLS_NO_JOGO = 30
export const MAX_COMANDOS_NO_JOGO = 300
export const MAX_PENALTIS = 40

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
    (r.mvpNota === null || (r.mvpNota >= 0 && r.mvpNota <= 10)) &&
    (r.penaltis === null || (r.penaltis.length === 2 && r.penaltis.every((n) => Number.isInteger(n) && n >= 0 && n <= MAX_PENALTIS) && r.penaltis[0] !== r.penaltis[1]))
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
  elenco: (clubeId: string, competicao?: DivisaoDoJogo) => readonly JogadorPartida[],
  todas: readonly Partida[] = jogos,
): Array<{ partidaId: string; resultado: ResultadoParaGravar }> {
  return jogos.flatMap((p) => {
    const m = clube(p.mandanteId)
    const v = clube(p.visitanteId)
    if (!m || !v) return []
    return [{ partidaId: p.id, resultado: jogarIAxIA(p, m, v, [elenco(m.id, p.divisao), elenco(v.id, p.divisao)], decisaoDoJogo(p, todas)) }]
  })
}

/** Jogo de tecnico sem ninguem no comando (amigos x amigos, ou quem nao vai jogar ao vivo). */
export function jogoPelaPranchetaDe(
  p: Partida,
  clube: (id: string) => Clube | undefined,
  elenco: (clubeId: string, competicao?: DivisaoDoJogo) => readonly JogadorPartida[],
  todas: readonly Partida[] = [p],
  preJogo: ExtrasDoPreJogo | null = null,
): ResultadoParaGravar | null {
  const m = clube(p.mandanteId)
  const v = clube(p.visitanteId)
  if (!m || !v) return null
  return jogarPelaPrancheta(p, [m, v], [elenco(m.id, p.divisao), elenco(v.id, p.divisao)], [pranchetaDoClube(m), pranchetaDoClube(v)], decisaoDoJogo(p, todas), preJogo, situacaoAntesDoJogo(p, todas))
}

// ---------------------------------------------------------------- tabela

/** Classificacao dos pontos corridos de uma divisao com os jogos ja encerrados (as fases finais nao contam). */
export function tabelaDaDivisao(clubes: readonly Clube[], partidas: readonly Partida[], divisao: Divisao): LinhaClassificacao[] {
  const daDivisao = clubes.filter((c) => c.divisao === divisao)
  const nomes = new Map(daDivisao.map((c) => [c.id, c.nome]))
  return tabelaPontosCorridos(
    daDivisao.map((c) => c.id),
    partidas.filter((p) => p.divisao === divisao),
    (id) => nomes.get(id) ?? '',
  )
}

/** Posicao do clube na tabela da sua divisao (1 = lider), ou null antes do 1o jogo da divisao. */
export function posicaoNaTabela(clube: Clube, clubes: readonly Clube[], partidas: readonly Partida[]): number | null {
  if (clube.divisao === 'X') return null
  if (!partidas.some((p) => p.divisao === clube.divisao && p.fase === 'pontos_corridos' && p.status === 'encerrada')) return null
  const i = tabelaDaDivisao(clubes, partidas, clube.divisao).findIndex((l) => l.clubeId === clube.id)
  return i < 0 ? null : i + 1
}

/** Ultima rodada do calendario da divisao (0 sem jogos). */
export function ultimaRodada(partidas: readonly Partida[], divisao?: Divisao): number {
  return partidas.reduce((max, p) => (divisao && p.divisao !== divisao ? max : Math.max(max, p.rodada)), 0)
}
