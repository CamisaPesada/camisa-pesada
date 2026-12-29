// Temporada no MODO LOCAL de teste: espelha as funcoes temporada_gerar_calendario, registrar_partida
// e concluir_rodada do supabase_schema.sql (mesmas regras e mensagens), sobre o banco do navegador.
// O Leilao da Divida (leilaoDividaLocal.ts) e o Vai e vem da IA (lib/mercadoIA.ts) tambem rodam aqui.
import { copaDaRodada, divisaoDasContas, ehClubeDaLiga, proximaRodadaDaLiga, rodadaDaLiga, serieDoClube, serieParaPreco } from '../lib/competicoes'
import { avancarCopas, fecharContasDaCopa, jogosDoInicioDasCopas } from './copasLocal'
import { DIVISOES } from '../lib/divisoes'
import { lerPrancheta } from '../lib/motor/amistoso'
import { lerTreino, treinarNaRodada } from '../lib/motor/planoDeJogo'
import { caixaDaIAComSobra, folhaSalarial, premiacao, processarRodadaFinanceira, sobraDaIA } from '../lib/financas'
import { completarElencosIA } from '../lib/mercado'
import { negociosDaIA } from '../lib/mercadoIA'
import { avisarClube, contratosNaViradaLocal, propostasIADaRodada, sincronizarContratos, type BaseContratosLocal } from './contratosLocal'
import { hashSeed } from '../lib/prng'
import { calendarioDaTemporada } from '../lib/temporada/calendario'
import { jogosDaProximaFaseCopa, jogosDosGrupos, podioDaCopa, sortearGrupos } from '../lib/copa'
import { divisaoConcluida, jogosDaProximaFase, penaltisDoRegistro, resultadoDaDivisao, trocasDaVirada, type JogoDeFase, type ResultadoDaDivisao } from '../lib/temporada/fases'
import { ESPERA_SALA_MS, ESPERA_SEM_QUEM_FALTA_MS, MORAL_NORMAL, MSG_SALA, MSG_TEMPORADA, moralDepoisDoJogo, resultadoValido } from '../lib/temporada/rodada'
import { aplicarCondicaoDaRodada, CONDICAO_DA_VIRADA, condicaoValida } from '../lib/temporada/condicao'
import { negociacaoDepoisDaRodada } from './mercadoAbertoLocal'
import { castigoSerieD, iaAposenta, jogadorDepoisDaVirada, jovensDaBaseIA, podeAposentar, REGRAS_VIRADA } from '../lib/temporada/virada'
import { contratoDaBase } from '../lib/mercadoAberto'
import { precificarNaTemporada, reputacaoNaVirada, reputacaoPeloOvr } from '../lib/precoJogador'
import { custosDoPreJogo, distanciaKm, novasRivalidades, podeTerLegado, saoRivais, temporadasNoClubeAtual, type PreparoDoClube } from '../lib/temporada/preJogo'
import type { Clube, IdoloLegado, Jogador, LancamentoExtrato, Liga, Partida, ResultadoParaGravar, Rivalidade, SalaDaRodada, TipoTrofeu, TransferenciaIA, Trofeu } from '../tipos/dominio'
import { abrirLeilaoDividaLocal, fecharLeiloesDividaLocal, type LeilaoDividaLocal } from './leilaoDividaLocal'
import { jogoAoVivoRolando, jogoFoiAoVivo, type JogoAoVivoLocal } from './aoVivoLocal'
import { entrosamentoDepoisDaRodada } from '../lib/temporada/entrosamento'
import { gerarId } from './repositorio'

export interface BaseTemporadaLocal {
  /** Leiloes da Divida (bancos antigos nao tem). */
  leiloesDivida?: LeilaoDividaLocal[]
  /** Vai e vem da IA (bancos antigos nao tem). */
  transferenciasIA?: Array<TransferenciaIA & { ligaId: string }>
  ligas: Liga[]
  clubes: Clube[]
  jogadores: Jogador[]
  partidas?: Partida[]
  extrato?: Array<LancamentoExtrato & { clubeId: string }>
  /** "ligaId:temporada:rodada" das rodadas que ja tiveram as contas fechadas. */
  financasRodadas?: string[]
  trofeus?: Trofeu[]
  /** Salas da Rodada (Hora marcada para todos; bancos antigos nao tem: rodada sem sala ja comecou). */
  salasRodada?: SalaLocal[]
  /** Jogos ao vivo entre amigos (ordens e fronteiras de cada lado; aoVivoLocal.ts). */
  aoVivo?: JogoAoVivoLocal[]
  /** Pre-jogo RPG (Marco 6; bancos antigos nao tem): escolhas secretas de cada clube por partida. */
  preparos?: PreparoLocal[]
  rivalidades?: Array<Rivalidade & { ligaId: string }>
  legado?: Array<IdoloLegado & { ligaId: string }>
  /** Lances do Mercado Inicial (disputas de leilao viram rivalidade). */
  mercado?: { lances: ReadonlyArray<{ leilaoId: string; clubeId: string }> }
  /** Propostas da IA, observacoes e avisos do sininho (contratosLocal.ts; bancos antigos nao tem). */
  propostasIA?: BaseContratosLocal['propostasIA']
  observacoes?: BaseContratosLocal['observacoes']
  avisos?: BaseContratosLocal['avisos']
}

export interface PreparoLocal extends PreparoDoClube {
  partidaId: string
  clubeId: string
  ligaId: string
  temporada: number
}

export interface SalaLocal {
  ligaId: string
  temporada: number
  rodada: number
  abertaEm: number
  comecaEm: number | null
  prontos: string[]
}

/** Calendario da temporada atual (uma vez so) e a rodada 1 aberta. */
export function gerarCalendario(base: BaseTemporadaLocal, liga: Liga): number {
  const partidas = (base.partidas ??= [])
  if (partidas.some((p) => p.ligaId === liga.id && p.temporada === liga.temporadaAtual)) return 0
  const clubes = base.clubes.filter((c) => c.ligaId === liga.id)
  if (liga.modo === 'copa') {
    // Copa Relampago: grupos em potes e turno unico (copa_gerar_calendario no banco)
    const grupos = sortearGrupos(clubes.map((c) => ({ id: c.id, vaga: c.vaga, humano: !!c.donoId, forca: c.forcaReal ?? 0 })), liga.seed)
    const jogosCopa = jogosDosGrupos(grupos)
    for (const j of jogosCopa) partidas.push(novaPartida(liga, j))
    liga.rodadaAtual = Math.max(liga.rodadaAtual, 1)
    abrirSala(base, liga)
    return jogosCopa.length
  }
  // Com as copas da Carreira, as rodadas das Series pulam as rodadas de copa (rodadaDaLiga)
  const comCopas = !!liga.copas
  const jogos = calendarioDaTemporada(clubes.filter(ehClubeDaLiga), liga.seed, liga.formato)
  for (const j of jogos) partidas.push(novaPartida(liga, { ...j, rodada: rodadaDaLiga(j.rodada, liga.formato, comCopas), fase: 'pontos_corridos', grupo: null }))
  const copas = jogosDoInicioDasCopas(base, liga)
  for (const j of copas) partidas.push(novaPartida(liga, j))
  const rodadas = daTemporada(base, liga).map((p) => p.rodada)
  liga.rodadaAtual = Math.max(liga.rodadaAtual, rodadas.length > 0 ? Math.min(...rodadas) : 1)
  abrirSala(base, liga)
  return jogos.length + copas.length
}

/** A rodada e de copa (as Series descansam): contas e negocios da IA mudam (copas_eh_rodada_de_copa). */
const ehRodadaDeCopa = (liga: Liga, rodada: number) => copaDaRodada(rodada, liga.formato, !!liga.copas) !== null

function novaPartida(liga: Liga, j: JogoDeFase): Partida {
  return {
    id: gerarId(),
    ligaId: liga.id,
    temporada: liga.temporadaAtual,
    rodada: j.rodada,
    divisao: j.divisao,
    fase: j.fase,
    grupo: j.grupo,
    mandanteId: j.mandanteId,
    visitanteId: j.visitanteId,
    seed: hashSeed(liga.seed, 'partida', liga.temporadaAtual, j.divisao, j.rodada, j.mandanteId),
    status: 'agendada',
    golsMandante: 0,
    golsVisitante: 0,
    penaltis: null,
    gols: [],
    noturno: false,
    automatico: false,
    mvpNome: null,
    mvpNota: null,
  }
}

const daTemporada = (base: BaseTemporadaLocal, liga: Liga) => (base.partidas ?? []).filter((p) => p.ligaId === liga.id && p.temporada === liga.temporadaAtual)

function gravarResultado(p: Partida, r: ResultadoParaGravar, mandante: Clube | undefined, penaltis: [number, number] | null): void {
  p.status = 'encerrada'
  p.golsMandante = r.golsMandante
  p.golsVisitante = r.golsVisitante
  p.penaltis = penaltis
  p.gols = r.gols.map((g) => ({ ...g }))
  p.automatico = r.automatico
  p.noturno = r.noturno && (mandante?.estadio.iluminacao ?? 1) >= 2
  p.mvpNome = r.mvpNome?.slice(0, 60) ?? null
  p.mvpNota = r.mvpNota
  if (r.condicao) p.condicao = r.condicao.map((c) => ({ ...c }))
}

export function registrarPartida(base: BaseTemporadaLocal, partidaId: string, r: ResultadoParaGravar, uid: string | null): Partida {
  if (!uid) throw new Error(MSG_TEMPORADA.entrar)
  const p = base.partidas?.find((x) => x.id === partidaId)
  if (!p) throw new Error(MSG_TEMPORADA.jogoNaoEncontrado)
  const liga = base.ligas.find((l) => l.id === p.ligaId)
  const mandante = base.clubes.find((c) => c.id === p.mandanteId)
  const visitante = base.clubes.find((c) => c.id === p.visitanteId)
  const donoM = mandante?.donoId ?? null
  const donoV = visitante?.donoId ?? null
  if (!donoM && !donoV) throw new Error(MSG_TEMPORADA.jogoDaIA)
  const lado: 0 | 1 | null = uid === donoM ? 0 : uid === donoV ? 1 : null
  if (lado === null && !(liga?.criadorId === uid && r.automatico)) throw new Error(MSG_TEMPORADA.soTecnicos)
  if (donoM && donoV && !r.automatico && !jogoFoiAoVivo(base, partidaId)) throw new Error(MSG_TEMPORADA.amigosPelaPrancheta)
  if (donoM && donoV && r.automatico && jogoAoVivoRolando(base, partidaId)) throw new Error(MSG_TEMPORADA.classicoRolando)
  if (p.status === 'encerrada') throw new Error(MSG_TEMPORADA.jaTerminou)
  if (!liga || liga.status !== 'temporada' || p.temporada !== liga.temporadaAtual || p.rodada !== liga.rodadaAtual) throw new Error(MSG_TEMPORADA.foraDaRodada)
  const agora = Date.now()
  if (!rodadaComecou(base, liga, agora)) throw new Error(MSG_TEMPORADA.rodadaNaoComecou)
  if (!resultadoValido(r) || (r.condicao !== undefined && !condicaoValida(r.condicao))) throw new Error(MSG_TEMPORADA.resultadoInvalido)
  // Quem esta pronto na sala joga o proprio jogo (registrar_partida, auditoria OT-03/04)
  const sala = salaDe(base, liga)
  const pronto = (clubeId: string) => !!sala?.prontos.includes(clubeId)
  const folga = !!sala && sala.comecaEm !== null && sala.comecaEm < agora - FOLGA_DO_PRONTO_MS
  const vivo = base.aoVivo?.find((x) => x.partidaId === partidaId)
  const conflito = vivo?.proposto?.lado === -1
  if (lado === null && !conflito && !folga && ((donoM && pronto(p.mandanteId)) || (donoV && pronto(p.visitanteId)))) throw new Error(MSG_TEMPORADA.tecnicoNaSala)
  if (lado !== null && r.automatico && donoM && donoV && !conflito && !folga && pronto(lado === 0 ? p.visitanteId : p.mandanteId)) throw new Error(MSG_TEMPORADA.rivalNaSala)
  // Classico ao vivo: vale quando os dois navegadores mandam o mesmo placar
  let ausenteOutro = false
  if (donoM && donoV && !r.automatico && vivo && lado !== null) {
    if (conflito) throw new Error(MSG_TEMPORADA.placaresNaoBateram)
    const outro = lado === 0 ? 1 : 0
    const chave = JSON.stringify([r.golsMandante, r.golsVisitante, r.penaltis ?? null])
    ausenteOutro = vivo.ausentes[outro]
    const prop = vivo.proposto
    if (ausenteOutro) {
      // o Auxiliar jogou pelo outro: vale sozinho
    } else if (prop && prop.lado !== lado) {
      if (prop.chave !== chave) {
        vivo.proposto = { ...prop, lado: -1 }
        return { ...p }
      }
    } else if (!(prop && prop.lado === lado && prop.em < agora - ESPERA_DO_PLACAR_MS && (vivo.sinal[outro] ?? 0) < agora - SEM_SINAL_DEPOIS_DO_FIM_MS)) {
      vivo.proposto = { chave, lado, em: prop?.lado === lado ? prop.em : agora }
      return { ...p }
    }
  }
  const pen = penaltisDoRegistro(p, daTemporada(base, liga), [r.golsMandante, r.golsVisitante], r.penaltis)
  if (!pen.ok) throw new Error(MSG_TEMPORADA.faltamPenaltis)
  gravarResultado(p, r, mandante, pen.penaltis)
  // Quem nao estava ve no sininho
  const avisar = (clubeId: string, como: string) =>
    avisarClube(base, clubeId, 'jogo_por_voce', `Seu jogo da rodada ${p.rodada} foi gravado ${como}: ${mandante?.sigla ?? ''} ${p.golsMandante} x ${p.golsVisitante} ${visitante?.sigla ?? ''}.`)
  if (lado === null) {
    if (donoM) avisar(p.mandanteId, 'pelo criador da liga, pela Prancheta')
    if (donoV) avisar(p.visitanteId, 'pelo criador da liga, pela Prancheta')
  } else if (donoM && donoV && (r.automatico || ausenteOutro)) {
    avisar(lado === 0 ? p.visitanteId : p.mandanteId, r.automatico ? 'pelo seu rival, pela Prancheta' : 'ao vivo, com o Auxiliar no seu lugar')
  }
  return { ...p }
}

/** 15 min depois do comeco da rodada, o pronto que nao jogou conta como ausente (o criador joga por ele). */
const FOLGA_DO_PRONTO_MS = 15 * 60_000
/** Classico ao vivo: o placar sozinho vale se o outro sumiu (60 s esperando e 45 s sem sinal). */
const ESPERA_DO_PLACAR_MS = 60_000
const SEM_SINAL_DEPOIS_DO_FIM_MS = 45_000

// ---------------------------------------------------------------- Sala da Rodada
// (rodada_sala_abrir, marcar_pronto_rodada, comecar_rodada_sem_quem_falta e sala_da_rodada no banco)

const salaDe = (base: BaseTemporadaLocal, liga: Liga) =>
  base.salasRodada?.find((s) => s.ligaId === liga.id && s.temporada === liga.temporadaAtual && s.rodada === liga.rodadaAtual)

/** A sala abre sozinha quando a liga muda de rodada. */
function abrirSala(base: BaseTemporadaLocal, liga: Liga): void {
  if (liga.status !== 'temporada' || liga.rodadaAtual < 1 || salaDe(base, liga)) return
  ;(base.salasRodada ??= []).push({ ligaId: liga.id, temporada: liga.temporadaAtual, rodada: liga.rodadaAtual, abertaEm: Date.now(), comecaEm: null, prontos: [] })
}

/** Clubes de tecnico com jogo para jogar na rodada atual (quem a sala espera). */
function pendentesDaRodada(base: BaseTemporadaLocal, liga: Liga): string[] {
  if (liga.status !== 'temporada') return []
  const humanos = new Set(base.clubes.filter((c) => c.ligaId === liga.id && c.donoId).map((c) => c.id))
  const ids = new Set<string>()
  for (const p of daTemporada(base, liga)) {
    if (p.rodada !== liga.rodadaAtual || p.status === 'encerrada') continue
    for (const c of [p.mandanteId, p.visitanteId]) if (humanos.has(c)) ids.add(c)
  }
  return [...ids]
}

/** Sala sem registro (rodada aberta antes desta regra) conta como comecada. */
/** salvar_prancheta: com a rodada comecada, o classico ainda aberto trava a Prancheta (auditoria OT-05). */
export function pranchetaTravada(base: BaseTemporadaLocal, clubeId: string): boolean {
  const clube = base.clubes.find((c) => c.id === clubeId)
  const liga = clube ? base.ligas.find((l) => l.id === clube.ligaId) : undefined
  if (!liga || liga.status !== 'temporada') return false
  const dono = (id: string) => !!base.clubes.find((c) => c.id === id)?.donoId
  const classico = (base.partidas ?? []).some(
    (p) => p.ligaId === liga.id && p.temporada === liga.temporadaAtual && p.rodada === liga.rodadaAtual && p.status !== 'encerrada'
      && (p.mandanteId === clubeId || p.visitanteId === clubeId) && dono(p.mandanteId) && dono(p.visitanteId),
  )
  return classico && rodadaComecou(base, liga, Date.now())
}

/** A rodada atual ja comecou (ao vivo entre amigos so entra depois disso). */
export function rodadaJaComecou(base: BaseTemporadaLocal, liga: Liga): boolean {
  return rodadaComecou(base, liga, Date.now())
}

function rodadaComecou(base: BaseTemporadaLocal, liga: Liga, agora: number): boolean {
  const sala = salaDe(base, liga)
  return !sala || (sala.comecaEm !== null && sala.comecaEm <= agora)
}

function marcarInicio(base: BaseTemporadaLocal, liga: Liga, sala: SalaLocal): void {
  if (sala.comecaEm !== null) return
  sala.comecaEm = Date.now() + (pendentesDaRodada(base, liga).length > 1 ? ESPERA_SALA_MS : 0)
}

export function salaDaRodada(base: BaseTemporadaLocal, ligaId: string, uid: string | null): SalaDaRodada | null {
  const liga = base.ligas.find((l) => l.id === ligaId)
  if (!uid || !liga) return null
  const sala = salaDe(base, liga)
  const agora = Date.now()
  return {
    temporada: liga.temporadaAtual,
    rodada: liga.rodadaAtual,
    agora: new Date(agora).toISOString(),
    abertaEm: sala ? new Date(sala.abertaEm).toISOString() : null,
    comecaEm: sala?.comecaEm != null ? new Date(sala.comecaEm).toISOString() : null,
    comecou: rodadaComecou(base, liga, agora),
    pendentes: pendentesDaRodada(base, liga),
    prontos: [...(sala?.prontos ?? [])],
  }
}

export function marcarProntoRodada(base: BaseTemporadaLocal, ligaId: string, pronto: boolean, uid: string | null): void {
  const liga = base.ligas.find((l) => l.id === ligaId)
  const meu = base.clubes.find((c) => c.ligaId === ligaId && uid !== null && c.donoId === uid)
  if (!uid || !liga || !meu) throw new Error(MSG_SALA.semClube)
  if (liga.status !== 'temporada' || liga.rodadaAtual < 1) throw new Error(MSG_SALA.semRodada)
  const pendentes = pendentesDaRodada(base, liga)
  if (!pendentes.includes(meu.id)) throw new Error(MSG_SALA.semJogo)
  abrirSala(base, liga)
  const sala = salaDe(base, liga)
  if (!sala) throw new Error(MSG_SALA.semRodada)
  if (sala.comecaEm !== null) {
    if (pronto) return
    throw new Error(MSG_SALA.jaComecou)
  }
  sala.prontos = pronto ? [...new Set([...sala.prontos, meu.id])] : sala.prontos.filter((id) => id !== meu.id)
  if (pendentes.every((id) => sala.prontos.includes(id))) marcarInicio(base, liga, sala)
}

export function comecarRodadaSemQuemFalta(base: BaseTemporadaLocal, ligaId: string, uid: string | null): void {
  const liga = base.ligas.find((l) => l.id === ligaId)
  if (!uid || !liga) throw new Error(MSG_SALA.semLiga)
  if (liga.criadorId !== uid) throw new Error(MSG_SALA.soCriador)
  if (liga.status !== 'temporada' || liga.rodadaAtual < 1) throw new Error(MSG_SALA.semRodada)
  const sala = salaDe(base, liga)
  if (!sala || sala.comecaEm !== null) throw new Error(MSG_SALA.jaComecou)
  const meu = base.clubes.find((c) => c.ligaId === ligaId && c.donoId === uid)
  if (meu && pendentesDaRodada(base, liga).includes(meu.id) && !sala.prontos.includes(meu.id)) throw new Error(MSG_SALA.prontoAntes)
  if (Date.now() < sala.abertaEm + ESPERA_SEM_QUEM_FALTA_MS) throw new Error(MSG_SALA.espereUmMinuto)
  marcarInicio(base, liga, sala)
}

/** Fecha as contas da rodada dos clubes dos tecnicos (processar_financas_rodada no banco). */
function fecharContas(base: BaseTemporadaLocal, liga: Liga, rodada: number): void {
  const chave = `${liga.id}:${liga.temporadaAtual}:${rodada}`
  const feitas = (base.financasRodadas ??= [])
  if (feitas.includes(chave)) return
  feitas.push(chave)
  // Fecha os Leiloes da Divida abertos nas rodadas anteriores (antes das contas, como no banco)
  fecharLeiloesDividaLocal(base, liga, rodada)
  // Rodada de copa: so quem joga recebe e paga (sem parcela, juros nem obra)
  if (ehRodadaDeCopa(liga, rodada)) {
    fecharContasDaCopa(base, liga, rodada)
    return
  }
  const extrato = (base.extrato ??= [])
  // Clubes da IA: 25% da cota de TV fica no caixa, ate o teto (para poderem comprar no Mercado Aberto)
  for (const ia of base.clubes.filter((c) => c.ligaId === liga.id && !c.donoId)) {
    if (ia.divisao === 'A' || ia.divisao === 'B' || ia.divisao === 'C') ia.caixa = caixaDaIAComSobra(ia.caixa, sobraDaIA(ia.divisao), ia.divisao)
  }
  for (const clube of base.clubes.filter((c) => c.ligaId === liga.id && c.donoId)) {
    const jogo = base.partidas?.find((p) => p.ligaId === liga.id && p.temporada === liga.temporadaAtual && p.rodada === rodada && (p.mandanteId === clube.id || p.visitanteId === clube.id))
    const elenco = base.jogadores.filter((j) => j.clubeId === clube.id)
    const rival = jogo ? base.clubes.find((c) => c.id === (jogo.mandanteId === clube.id ? jogo.visitanteId : jogo.mandanteId)) : undefined
    const mandante = jogo?.mandanteId === clube.id ? clube : rival
    const visitante = jogo?.mandanteId === clube.id ? rival : clube
    const custosPreJogo =
      jogo && mandante && visitante
        ? custosDoPreJogo({
            visitante: jogo.visitanteId === clube.id,
            km: distanciaKm(mandante, visitante),
            divisao: divisaoDasContas(jogo.divisao, serieDoClube(clube.divisao)),
            preparo: base.preparos?.find((x) => x.partidaId === jogo.id && x.clubeId === clube.id) ?? null,
          })
        : []
    const r = processarRodadaFinanceira(
      { caixa: clube.caixa, moral: clube.moral, emprestimo: clube.emprestimo ?? null, rodadasNoVermelho: clube.rodadasNoVermelho ?? 0 },
      {
        divisao: serieDoClube(clube.divisao),
        emCasa: jogo?.mandanteId === clube.id,
        noturno: jogo?.noturno ?? false,
        niveis: clube.estadio,
        obra: clube.obra ?? null,
        folhaSalarial: folhaSalarial(elenco.map((j) => j.salario), clube.arquetipo),
        elenco: elenco.map((j) => ({ id: j.id, nome: j.nome, posicao: j.posicao, precoBase: j.precoBase })),
        classico: !!jogo && saoRivais((base.rivalidades ?? []).filter((x) => x.ligaId === liga.id), jogo.mandanteId, jogo.visitanteId),
        custosPreJogo,
        economia: liga.economia,
        ingresso: clube.ingresso,
      },
    )
    clube.caixa = r.situacao.caixa
    clube.moral = r.situacao.moral
    clube.emprestimo = r.situacao.emprestimo
    clube.rodadasNoVermelho = r.situacao.rodadasNoVermelho
    for (const l of r.lancamentos) {
      extrato.push({ id: gerarId(), clubeId: clube.id, temporada: liga.temporadaAtual, rodada, tipo: l.tipo, descricao: l.descricao, valor: l.valor, criadoEm: new Date().toISOString() })
    }
    if (r.vendido) {
      // O banco adiantou 75% e o jogador sai do elenco para o Leilao da Divida entre os amigos
      const j = base.jogadores.find((x) => x.id === r.vendido?.id)
      if (j) {
        j.clubeId = null
        abrirLeilaoDividaLocal(base, liga, rodada, j, clube.id)
      }
    }
    // A obra anda uma rodada; acabando, o setor sobe 1 nivel
    if (clube.obra) {
      const restantes = clube.obra.rodadasRestantes - 1
      if (restantes <= 0) {
        clube.estadio = { ...clube.estadio, [clube.obra.setor]: Math.min(5, clube.estadio[clube.obra.setor] + 1) }
        clube.obra = null
      } else clube.obra = { ...clube.obra, rodadasRestantes: restantes }
    }
  }
}

/** Vai e vem da IA depois da rodada (mercado_ia_rodada no banco; regras em lib/mercadoIA.ts). */
function negociarIA(base: BaseTemporadaLocal, liga: Liga, rodada: number): void {
  // So os clubes da IA das Series (o estrangeiro das copas nao compra nem vende)
  const ias = base.clubes.filter((c) => c.ligaId === liga.id && !c.donoId).filter(ehClubeDaLiga)
  const negocios = negociosDaIA(
    liga.seed,
    liga.temporadaAtual,
    rodada,
    ias.map((c) => ({
      id: c.id,
      divisao: c.divisao,
      caixa: c.caixa,
      jogadores: base.jogadores.filter((j) => j.clubeId === c.id).map((j) => ({ id: j.id, nome: j.nome, posicao: j.posicao, overall: j.overall, idade: j.idade, precoBase: j.precoBase })),
    })),
  )
  for (const n of negocios) {
    const j = base.jogadores.find((x) => x.id === n.jogadorId)
    const de = base.clubes.find((c) => c.id === n.deId)
    const para = base.clubes.find((c) => c.id === n.paraId)
    if (!j || !de || !para) continue
    j.clubeId = para.id
    para.caixa -= n.valor
    de.caixa += n.valor
    ;(base.transferenciasIA ??= []).push({ id: gerarId(), ligaId: liga.id, temporada: liga.temporadaAtual, rodada, jogadorId: j.id, jogadorNome: j.nome, posicao: j.posicao, overall: j.overall, deId: de.id, paraId: para.id, valor: n.valor })
  }
}

export function concluirRodada(
  base: BaseTemporadaLocal,
  ligaId: string,
  rodada: number,
  resultados: ReadonlyArray<{ partidaId: string; resultado: ResultadoParaGravar }>,
  uid: string | null,
): number {
  const liga = base.ligas.find((l) => l.id === ligaId)
  const membro = !!uid && !!liga && (liga.criadorId === uid || base.clubes.some((c) => c.ligaId === ligaId && c.donoId === uid))
  if (!membro || !liga) throw new Error(MSG_TEMPORADA.soQuemJoga)
  if (liga.status !== 'temporada') throw new Error(MSG_TEMPORADA.semTemporada)
  if (rodada < liga.rodadaAtual) return liga.rodadaAtual
  if (rodada > liga.rodadaAtual) throw new Error(MSG_TEMPORADA.rodadaFutura)
  const daRodada = (base.partidas ?? []).filter((p) => p.ligaId === ligaId && p.temporada === liga.temporadaAtual && p.rodada === rodada)
  const clube = (id: string) => base.clubes.find((c) => c.id === id)
  for (const { partidaId, resultado } of resultados) {
    const p = daRodada.find((x) => x.id === partidaId)
    if (!p) throw new Error(MSG_TEMPORADA.jogoDeOutraRodada)
    if (clube(p.mandanteId)?.donoId || clube(p.visitanteId)?.donoId) throw new Error(MSG_TEMPORADA.jogoDeTecnico)
    if (!resultadoValido(resultado)) throw new Error(MSG_TEMPORADA.resultadoInvalido)
    const pen = penaltisDoRegistro(p, daTemporada(base, liga), [resultado.golsMandante, resultado.golsVisitante], resultado.penaltis)
    if (!pen.ok) throw new Error(MSG_TEMPORADA.faltamPenaltis)
    if (p.status !== 'encerrada') gravarResultado(p, { ...resultado, automatico: true, mvpNome: null, mvpNota: null }, clube(p.mandanteId), pen.penaltis)
  }
  if (daRodada.some((p) => p.status !== 'encerrada')) throw new Error(MSG_TEMPORADA.faltamJogos)
  for (const p of daRodada) {
    const m = clube(p.mandanteId)
    const v = clube(p.visitanteId)
    if (m) m.moral = moralDepoisDoJogo(m.moral, p.golsMandante, p.golsVisitante, m.arquetipo)
    if (v) v.moral = moralDepoisDoJogo(v.moral, p.golsVisitante, p.golsMandante, v.arquetipo)
  }
  // Entrosamento do clube de tecnico: +4 se jogou, -3 por jogador que chegou (concluir_rodada no banco)
  for (const c of base.clubes) {
    if (c.ligaId !== ligaId || !c.donoId) continue
    const jogou = daRodada.some((p) => p.mandanteId === c.id || p.visitanteId === c.id)
    c.entrosamento = entrosamentoDepoisDaRodada(c.entrosamento, jogou, c.chegadasJanela ?? 0)
    c.chegadasJanela = 0
  }
  // Estilo da casa: cada clube de tecnico treina o Plano A da Prancheta (treino_depois_da_rodada); na
  // rodada de copa so treina quem jogou (quem descansa nao ganha nem perde treino)
  const deCopa = ehRodadaDeCopa(liga, rodada)
  for (const c of base.clubes) {
    if (c.ligaId !== ligaId || !c.donoId) continue
    if (deCopa && !daRodada.some((p) => p.mandanteId === c.id || p.visitanteId === c.id)) continue
    const planoA = lerPrancheta(c.prancheta).planos[0]
    c.treino = treinarNaRodada(lerTreino(c.treino), planoA, c.arquetipo)
  }
  // Energia, lesoes e suspensoes passam para a proxima rodada
  aplicarCondicaoDaRodada(
    base.jogadores.filter((j) => j.ligaId === ligaId),
    base.clubes.filter((c) => c.ligaId === ligaId),
    daRodada,
  )
  // Negociacao: o livre encalha mais uma rodada e a trava contra revenda anda
  negociacaoDepoisDaRodada(base.jogadores, ligaId)
  // Copa Relampago: sem financas por rodada nem vai e vem da IA (torneio curto)
  if (liga.modo !== 'copa') {
    fecharContas(base, liga, rodada)
    if (!deCopa) {
      negociarIA(base, liga, rodada)
      // Propostas da IA pelos jogadores dos tecnicos (propostas_ia_rodada no banco)
      sincronizarContratos(base)
      propostasIADaRodada(base, liga, rodada)
    }
  }
  liga.rodadaAtual = rodada + 1
  avancarFases(base, liga)
  atualizarRivalidades(base, liga)
  // Rodadas sem nenhum jogo (copa de que ninguem da liga participa mais) sao puladas
  const seguintes = daTemporada(base, liga).filter((p) => p.rodada >= liga.rodadaAtual).map((p) => p.rodada)
  if (liga.status === 'temporada' && seguintes.length > 0) liga.rodadaAtual = Math.min(...seguintes)
  abrirSala(base, liga)
  return liga.rodadaAtual
}

/** Confrontos de mata-mata e disputas de leilao viram classicos (rivalidades_atualizar no banco). */
function atualizarRivalidades(base: BaseTemporadaLocal, liga: Liga): void {
  const humanos = new Set(base.clubes.filter((c) => c.ligaId === liga.id && c.donoId).map((c) => c.id))
  const daLiga = (base.rivalidades ??= []).filter((r) => r.ligaId === liga.id)
  const partidas = (base.partidas ?? []).filter((p) => p.ligaId === liga.id)
  const clubesDaLiga = new Set(base.clubes.filter((c) => c.ligaId === liga.id).map((c) => c.id))
  const lances = (base.mercado?.lances ?? []).filter((l) => clubesDaLiga.has(l.clubeId))
  for (const r of novasRivalidades(partidas, lances, humanos, daLiga)) base.rivalidades.push({ ...r, ligaId: liga.id })
}

// ---------------------------------------------------------------- fases finais e fim de temporada
// (temporada_proxima_fase, temporada_premiar_divisao e temporada_virar no banco)

const NOMES_PODIO: readonly TipoTrofeu[] = ['campeao', 'vice', 'terceiro', 'quarto']
const DESCRICAO_TROFEU: Readonly<Record<TipoTrofeu, string>> = {
  campeao: 'Campeão',
  vice: 'Vice-campeão',
  terceiro: '3º lugar',
  quarto: '4º lugar',
  acesso: 'Acesso',
}

function resultadosDaTemporada(base: BaseTemporadaLocal, liga: Liga): ResultadoDaDivisao[] {
  const clubes = base.clubes.filter((c) => c.ligaId === liga.id)
  const nomes = new Map(clubes.map((c) => [c.id, c.nome]))
  const partidas = daTemporada(base, liga)
  return DIVISOES.map((d) =>
    resultadoDaDivisao(
      d,
      clubes.filter((c) => c.divisao === d).map((c) => c.id),
      partidas,
      (id) => nomes.get(id) ?? '',
      liga.mataMataAB !== false,
    ),
  )
}

/** Depois de fechar a rodada: fases novas, premiacao de quem terminou e o fim da temporada. */
function avancarFases(base: BaseTemporadaLocal, liga: Liga): void {
  const clubes = base.clubes.filter((c) => c.ligaId === liga.id)
  const nomes = new Map(clubes.map((c) => [c.id, c.nome]))
  const trofeus = (base.trofeus ??= [])
  if (liga.modo === 'copa') {
    // Copa Relampago: proxima fase; terminada a final, trofeus e a copa encerrada (sem premiacao)
    for (const j of jogosDaProximaFaseCopa(daTemporada(base, liga), (id) => nomes.get(id) ?? '')) base.partidas?.push(novaPartida(liga, j))
    const podio = podioDaCopa(daTemporada(base, liga))
    if (podio && !trofeus.some((t) => t.ligaId === liga.id && t.temporada === liga.temporadaAtual)) {
      trofeus.push({ id: gerarId(), ligaId: liga.id, clubeId: podio.campeao, temporada: liga.temporadaAtual, tipo: 'campeao', divisao: 'A', descricao: `Campeão da ${liga.nome}` })
      trofeus.push({ id: gerarId(), ligaId: liga.id, clubeId: podio.vice, temporada: liga.temporadaAtual, tipo: 'vice', divisao: 'A', descricao: `Vice-campeão da ${liga.nome}` })
      liga.status = 'encerrada'
    }
    return
  }
  const proxima = (r: number) => proximaRodadaDaLiga(r, liga.formato, !!liga.copas)
  for (const d of DIVISOES) {
    const partidas = daTemporada(base, liga)
    const ids = clubes.filter((c) => c.divisao === d).map((c) => c.id)
    for (const j of jogosDaProximaFase(d, ids, partidas, (id) => nomes.get(id) ?? '', proxima, liga.mataMataAB !== false)) base.partidas?.push(novaPartida(liga, j))
    const jaPremiada = trofeus.some((t) => t.ligaId === liga.id && t.temporada === liga.temporadaAtual && t.divisao === d)
    if (jaPremiada || !partidas.some((p) => p.divisao === d) || !divisaoConcluida(d, partidas, liga.mataMataAB !== false)) continue
    const r = resultadoDaDivisao(d, ids, partidas, (id) => nomes.get(id) ?? '', liga.mataMataAB !== false)
    const trofeu = (clubeId: string, tipo: TipoTrofeu) =>
      trofeus.push({ id: gerarId(), ligaId: liga.id, clubeId, temporada: liga.temporadaAtual, tipo, divisao: d, descricao: `${DESCRICAO_TROFEU[tipo]} da Série ${d}` })
    r.podio.forEach((clubeId, i) => {
      trofeu(clubeId, NOMES_PODIO[i])
      const c = clubes.find((x) => x.id === clubeId)
      if (!c?.donoId) return
      const valor = premiacao(d, i + 1, liga.economia)
      c.caixa += valor
      ;(base.extrato ??= []).push({ id: gerarId(), clubeId, temporada: liga.temporadaAtual, rodada: null, tipo: 'premiacao', descricao: `Premiação: ${i + 1}º lugar`, valor, criadoEm: new Date().toISOString() })
    })
    for (const clubeId of r.sobem) trofeu(clubeId, 'acesso')
  }
  // Copas da Carreira: etapas novas, Mundial, trofeus e premios (antes de ver se a temporada acabou)
  avancarCopas(base, liga, (j) => base.partidas?.push(novaPartida(liga, j)))
  const partidas = daTemporada(base, liga)
  if (DIVISOES.every((d) => divisaoConcluida(d, partidas, liga.mataMataAB !== false)) && partidas.every((p) => p.status === 'encerrada')) liga.status = 'entre_temporadas'
}

/** O tecnico marca (ou desmarca) um veterano do proprio elenco para se aposentar na virada. */
export function marcarAposentadoria(base: BaseTemporadaLocal, jogadorId: string, aposentar: boolean, uid: string | null): void {
  if (!uid) throw new Error(MSG_TEMPORADA.entrar)
  const j = base.jogadores.find((x) => x.id === jogadorId)
  const clube = j?.clubeId ? base.clubes.find((c) => c.id === j.clubeId) : undefined
  const liga = clube ? base.ligas.find((l) => l.id === clube.ligaId) : undefined
  if (!j || !clube || clube.donoId !== uid) throw new Error(MSG_TEMPORADA.aposentarSoSeu)
  if (liga?.status !== 'entre_temporadas') throw new Error(MSG_TEMPORADA.aposentarSoNoFim)
  if (!podeAposentar(j.idade)) throw new Error(MSG_TEMPORADA.aposentarSoVeterano)
  j.vaiAposentar = aposentar
  if (!aposentar) j.legadoEscolha = null
}

/** O tecnico avisa que esta pronto para a temporada nova. */
export function confirmarVirada(base: BaseTemporadaLocal, ligaId: string, uid: string | null): void {
  const liga = base.ligas.find((l) => l.id === ligaId)
  const clube = base.clubes.find((c) => c.ligaId === ligaId && c.donoId === uid)
  if (!uid || !liga || !clube) throw new Error(MSG_TEMPORADA.soQuemJoga)
  if (liga.status !== 'entre_temporadas') throw new Error(MSG_TEMPORADA.semFimDeTemporada)
  clube.prontoTemporada = liga.temporadaAtual + 1
}

/** Sorteio da evolucao do jogador na virada (Regra R2: seed da liga, temporada e jogador). */
export function sorteioDaEvolucao(seedLiga: number, temporada: number, jogadorId: string): number {
  return hashSeed(seedLiga, 'evolucao', temporada, jogadorId) / 4294967296
}

/** Virada: aposentadorias, +1 ano e evolucao, IA completa os elencos, acesso/rebaixamento, castigo e calendario novo. */
export function virarTemporada(base: BaseTemporadaLocal, ligaId: string, uid: string | null): number {
  const liga = base.ligas.find((l) => l.id === ligaId)
  if (!liga || !uid || liga.criadorId !== uid) throw new Error(MSG_TEMPORADA.soCriadorVira)
  if (liga.status !== 'entre_temporadas') throw new Error(MSG_TEMPORADA.semFimDeTemporada)
  const clubes = base.clubes.filter((c) => c.ligaId === ligaId)
  const porId = new Map(clubes.map((c) => [c.id, c]))
  const resultados = resultadosDaTemporada(base, liga)

  // Os Leiloes da Divida ainda abertos fecham antes da virada (a IA nao pega quem esta em leilao)
  fecharLeiloesDividaLocal(base, liga, null)

  // Legado de Idolos (4 temporadas ou mais no clube, contando a que terminou)
  for (const j of base.jogadores.filter((x) => x.ligaId === ligaId && x.legadoEscolha && podeTerLegado(x))) {
    const c = j.clubeId ? porId.get(j.clubeId) : undefined
    if (!c?.donoId || !j.legadoEscolha) continue
    ;(base.legado ??= []).push({
      id: gerarId(),
      ligaId,
      clubeId: c.id,
      nome: j.nome,
      posicao: j.posicao,
      numeroCamisa: null,
      temporadas: temporadasNoClubeAtual(j) + 1,
      tipo: j.legadoEscolha,
      temporada: liga.temporadaAtual,
    })
  }

  // Aposentadorias: as marcadas pelos tecnicos e as da IA
  const sai = new Set(
    base.jogadores
      .filter((j) => j.ligaId === ligaId)
      .filter((j) => {
        const c = j.clubeId ? porId.get(j.clubeId) : undefined
        return c?.donoId ? !!j.vaiAposentar && podeAposentar(j.idade) : iaAposenta(j.idade, j.overall)
      })
      .map((j) => j.id),
  )
  base.jogadores = base.jogadores.filter((j) => !sai.has(j.id))

  // Contratos que acabam saem de graca (contratos_na_virada no banco)
  contratosNaViradaLocal(base, liga)

  // +1 ano e evolucao
  for (const j of base.jogadores.filter((x) => x.ligaId === ligaId)) {
    const temporadas = j.clubeId ? temporadasNoClubeAtual(j) + 1 : 0
    // Jovens do clube de tecnico: os jogos da temporada mexem na evolucao (IA: so a idade)
    const jogos = j.clubeId && porId.get(j.clubeId)?.donoId ? (j.jogosTemporada ?? 0) : null
    const jogosNaTemporada = j.jogosTemporada ?? 0
    const reputacaoAntes = j.reputacao ?? reputacaoPeloOvr(j.overall)
    Object.assign(j, jogadorDepoisDaVirada(j, sorteioDaEvolucao(liga.seed, liga.temporadaAtual, j.id), jogos), CONDICAO_DA_VIRADA)
    // Reputacao anda com o desempenho (lib/precoJogador; o banco faz o mesmo em virar_temporada)
    j.reputacao = reputacaoNaVirada({ reputacao: reputacaoAntes, overall: j.overall, idade: j.idade, jogos: jogosNaTemporada })
    j.jogosTemporada = 0
    j.vaiAposentar = false
    j.legadoEscolha = null
    j.temporadasNoClube = temporadas
    j.clubeDaContagem = j.clubeId ?? undefined
  }

  // Acesso e rebaixamento: quem cai troca de divisao e de vaga com quem sobe
  for (const t of trocasDaVirada(resultados)) {
    const desce = porId.get(t.desce)
    const sobe = porId.get(t.sobe)
    if (!desce || !sobe) continue
    const vaga = desce.vaga
    desce.divisao = t.para
    desce.vaga = sobe.vaga
    sobe.divisao = t.de
    sobe.vaga = vaga
  }

  // Temporada nova: a moral de todos volta ao normal (revisao de 2026-12-25); o castigo da Serie D vem depois
  for (const c of porId.values()) c.moral = MORAL_NORMAL

  // Serie D: ficam na C; o clube de tecnico paga o castigo
  for (const id of resultados.flatMap((r) => r.serieD)) {
    const c = porId.get(id)
    if (!c?.donoId) continue
    const multa = castigoSerieD(c.caixa)
    c.caixa -= multa
    c.moral = REGRAS_VIRADA.castigoMoral
    if (multa > 0) {
      ;(base.extrato ??= []).push({ id: gerarId(), clubeId: c.id, temporada: liga.temporadaAtual, rodada: null, tipo: 'castigo', descricao: 'Castigo da Série D (30% do caixa)', valor: -multa, criadoEm: new Date().toISOString() })
    }
  }

  // Base da IA: cada clube da IA das Series sobe garotos da base (posicao mais carente, OVR pela divisao
  // nova); o estrangeiro das copas nao (o elenco dele vem da tabela mundial)
  for (const c of clubes.filter((x) => !x.donoId).filter(ehClubeDaLiga)) {
    const posicoes = base.jogadores.filter((j) => j.clubeId === c.id).map((j) => j.posicao)
    for (const g of jovensDaBaseIA(liga.seed, liga.temporadaAtual, c.id, c.divisao, posicoes)) {
      base.jogadores.push({
        id: gerarId(), ligaId, clubeId: c.id, nome: g.nome, posicao: g.posicao, overall: g.overall, potencial: g.potencial, idade: g.idade, tracos: g.tracos,
        ...contratoDaBase(g.overall, g.idade, c.divisao), origem: 'base', realId: null,
      })
    }
  }

  // A IA completa os elencos com os livres (o mais forte escolhe antes)
  const livres = base.jogadores.filter((j) => j.ligaId === ligaId && j.clubeId === null)
  const destino = completarElencosIA(
    clubes
      .filter((c) => !c.donoId)
      .filter(ehClubeDaLiga)
      .map((c) => ({ id: c.id, divisao: c.divisao, vaga: c.vaga, elenco: base.jogadores.filter((j) => j.clubeId === c.id) })),
    livres,
  )
  for (const j of livres) {
    const novo = destino.get(j.id)
    if (novo) j.clubeId = novo
  }

  // Preco da temporada nova (lib/precoJogador; o banco faz o mesmo no fim de virar_temporada): momento
  // novo, reputacao ja andada e vitrine do clube em que cada um esta agora
  const temporadaNova = liga.temporadaAtual + 1
  for (const j of base.jogadores.filter((x) => x.ligaId === ligaId)) {
    const c = j.clubeId ? porId.get(j.clubeId) : undefined
    Object.assign(j, precificarNaTemporada(liga.seed, temporadaNova, j, c ? serieParaPreco(c.divisao) : null))
  }

  for (const c of clubes) c.prontoTemporada = null
  liga.temporadaAtual += 1
  liga.rodadaAtual = 0
  liga.status = 'temporada'
  gerarCalendario(base, liga)
  return liga.temporadaAtual
}
