// Temporada no MODO LOCAL de teste: espelha as funcoes temporada_gerar_calendario, registrar_partida
// e concluir_rodada do supabase_schema.sql (mesmas regras e mensagens), sobre o banco do navegador.
// Diferenca conhecida: no modo local o jogador da venda forcada fica livre na hora (sem o Leilao da
// Divida entre os amigos, que so existe no banco online).
import { folhaSalarial, processarRodadaFinanceira } from '../lib/financas'
import { hashSeed } from '../lib/prng'
import { calendarioDaTemporada } from '../lib/temporada/calendario'
import { MSG_TEMPORADA, moralDepoisDoJogo, resultadoValido } from '../lib/temporada/rodada'
import type { Clube, Jogador, LancamentoExtrato, Liga, Partida, ResultadoParaGravar } from '../tipos/dominio'
import { gerarId } from './repositorio'

export interface BaseTemporadaLocal {
  ligas: Liga[]
  clubes: Clube[]
  jogadores: Jogador[]
  partidas?: Partida[]
  extrato?: Array<LancamentoExtrato & { clubeId: string }>
  /** "ligaId:temporada:rodada" das rodadas que ja tiveram as contas fechadas. */
  financasRodadas?: string[]
}

/** Calendario da temporada atual (uma vez so) e a rodada 1 aberta. */
export function gerarCalendario(base: BaseTemporadaLocal, liga: Liga): number {
  const partidas = (base.partidas ??= [])
  if (partidas.some((p) => p.ligaId === liga.id && p.temporada === liga.temporadaAtual)) return 0
  const clubes = base.clubes.filter((c) => c.ligaId === liga.id)
  const jogos = calendarioDaTemporada(clubes, liga.seed, liga.formato)
  for (const j of jogos) {
    partidas.push({
      id: gerarId(),
      ligaId: liga.id,
      temporada: liga.temporadaAtual,
      rodada: j.rodada,
      divisao: j.divisao,
      mandanteId: j.mandanteId,
      visitanteId: j.visitanteId,
      seed: hashSeed(liga.seed, 'partida', liga.temporadaAtual, j.divisao, j.rodada, j.mandanteId),
      status: 'agendada',
      golsMandante: 0,
      golsVisitante: 0,
      gols: [],
      noturno: false,
      automatico: false,
      mvpNome: null,
      mvpNota: null,
    })
  }
  liga.rodadaAtual = Math.max(liga.rodadaAtual, 1)
  return jogos.length
}

function gravarResultado(p: Partida, r: ResultadoParaGravar, mandante: Clube | undefined): void {
  p.status = 'encerrada'
  p.golsMandante = r.golsMandante
  p.golsVisitante = r.golsVisitante
  p.gols = r.gols.map((g) => ({ ...g }))
  p.automatico = r.automatico
  p.noturno = r.noturno && (mandante?.estadio.iluminacao ?? 1) >= 2
  p.mvpNome = r.mvpNome?.slice(0, 60) ?? null
  p.mvpNota = r.mvpNota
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
  if (uid !== donoM && uid !== donoV && !(liga?.criadorId === uid && r.automatico)) throw new Error(MSG_TEMPORADA.soTecnicos)
  if (donoM && donoV && !r.automatico) throw new Error(MSG_TEMPORADA.amigosPelaPrancheta)
  if (p.status === 'encerrada') throw new Error(MSG_TEMPORADA.jaTerminou)
  if (!liga || liga.status !== 'temporada' || p.temporada !== liga.temporadaAtual || p.rodada !== liga.rodadaAtual) throw new Error(MSG_TEMPORADA.foraDaRodada)
  if (!resultadoValido(r)) throw new Error(MSG_TEMPORADA.resultadoInvalido)
  gravarResultado(p, r, mandante)
  return { ...p }
}

/** Fecha as contas da rodada dos clubes dos tecnicos (processar_financas_rodada no banco). */
function fecharContas(base: BaseTemporadaLocal, liga: Liga, rodada: number): void {
  const chave = `${liga.id}:${liga.temporadaAtual}:${rodada}`
  const feitas = (base.financasRodadas ??= [])
  if (feitas.includes(chave)) return
  feitas.push(chave)
  const extrato = (base.extrato ??= [])
  for (const clube of base.clubes.filter((c) => c.ligaId === liga.id && c.donoId)) {
    const jogo = base.partidas?.find((p) => p.ligaId === liga.id && p.temporada === liga.temporadaAtual && p.rodada === rodada && (p.mandanteId === clube.id || p.visitanteId === clube.id))
    const elenco = base.jogadores.filter((j) => j.clubeId === clube.id)
    const r = processarRodadaFinanceira(
      { caixa: clube.caixa, moral: clube.moral, emprestimo: clube.emprestimo ?? null, rodadasNoVermelho: clube.rodadasNoVermelho ?? 0 },
      {
        divisao: clube.divisao,
        emCasa: jogo?.mandanteId === clube.id,
        noturno: jogo?.noturno ?? false,
        niveis: clube.estadio,
        obra: clube.obra ?? null,
        folhaSalarial: folhaSalarial(elenco.map((j) => j.salario), clube.arquetipo),
        elenco: elenco.map((j) => ({ id: j.id, nome: j.nome, posicao: j.posicao, precoBase: j.precoBase })),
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
      const j = base.jogadores.find((x) => x.id === r.vendido?.id)
      if (j) j.clubeId = null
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
    if (p.status !== 'encerrada') gravarResultado(p, { ...resultado, automatico: true, mvpNome: null, mvpNota: null }, clube(p.mandanteId))
  }
  if (daRodada.some((p) => p.status !== 'encerrada')) throw new Error(MSG_TEMPORADA.faltamJogos)
  for (const p of daRodada) {
    const m = clube(p.mandanteId)
    const v = clube(p.visitanteId)
    if (m) m.moral = moralDepoisDoJogo(m.moral, p.golsMandante, p.golsVisitante, m.arquetipo)
    if (v) v.moral = moralDepoisDoJogo(v.moral, p.golsVisitante, p.golsMandante, v.arquetipo)
  }
  fecharContas(base, liga, rodada)
  liga.rodadaAtual = rodada + 1
  return liga.rodadaAtual
}
