// Mercado Inicial no MODO LOCAL de teste: a mesma maquina de estados das funcoes RPC do
// supabase_schema.sql (abrir_mercado, marcar_interesse, avancar_mercado, dar_lance...), escrita
// com as regras puras de src/lib/mercado.ts. O relogio e o do navegador (no Supabase, o do banco).
import { ehClubeDaLiga } from '../lib/competicoes'
import {
  apurarInteresses,
  arredondarTeto,
  cabeNoCaixa,
  completarElencosIA,
  duracaoSelecao,
  elencoCompleto,
  escolherParaCompletar,
  mercadoPodeFechar,
  MSG_MERCADO,
  podeDarLance,
  podeMarcar,
  prazoAposLance,
  precoCompraDireta,
  proximoLance,
  resolverLancesAutomaticos,
  RODADA_PARA_COMPLETAR,
  SALA_MERCADO,
  temposDoMercado,
  tetoAutomaticoValido,
  todosConfirmaram,
  type ComPreco,
} from '../lib/mercado'
import type { Clube, Divisao, EstadoMercado, Jogador, LanceLeilao, LeilaoMercado, Liga, Partida, Posicao, RodadaMercado } from '../tipos/dominio'
import { gerarId } from './repositorio'
import { ENTROSAMENTO } from '../lib/temporada/entrosamento'
import { gerarCalendario } from './temporadaLocal'

export interface MercadoLocal {
  rodadas: RodadaMercado[]
  interesses: Array<{ rodadaId: string; clubeId: string; jogadorId: string }>
  confirmacoes: Array<{ rodadaId: string; clubeId: string }>
  leiloes: LeilaoMercado[]
  lances: LanceLeilao[]
  /** Tetos secretos de lance automatico (bancos antigos nao tem). */
  automaticos?: Array<{ leilaoId: string; clubeId: string; teto: number; definidoEm: number }>
}

export interface BaseMercadoLocal {
  ligas: Liga[]
  clubes: Clube[]
  jogadores: Jogador[]
  mercado?: MercadoLocal
  /** Calendario da temporada (nasce quando o Mercado fecha). */
  partidas?: Partida[]
}

const ORDEM_DIVISAO: Record<Divisao, number> = { A: 0, B: 1, C: 2 }

function mercadoDe(base: BaseMercadoLocal): MercadoLocal & { automaticos: NonNullable<MercadoLocal['automaticos']> } {
  base.mercado ??= { rodadas: [], interesses: [], confirmacoes: [], leiloes: [], lances: [] }
  base.mercado.automaticos ??= []
  return base.mercado as MercadoLocal & { automaticos: NonNullable<MercadoLocal['automaticos']> }
}

function ligaDe(base: BaseMercadoLocal, ligaId: string): Liga {
  const liga = base.ligas.find((l) => l.id === ligaId)
  if (!liga) throw new Error('Liga não encontrada.')
  return liga
}

function meuClube(base: BaseMercadoLocal, ligaId: string, perfilId: string | null): Clube {
  const clube = perfilId ? base.clubes.find((c) => c.ligaId === ligaId && c.donoId === perfilId) : undefined
  if (!clube) throw new Error(MSG_MERCADO.semClube)
  return clube
}

function rodadaAtual(base: BaseMercadoLocal, ligaId: string): RodadaMercado | null {
  const doLiga = mercadoDe(base).rodadas.filter((r) => r.ligaId === ligaId)
  return doLiga.sort((a, b) => b.temporada - a.temporada || b.numero - a.numero)[0] ?? null
}

const ehHumano = (base: BaseMercadoLocal, clubeId: string | null): boolean =>
  clubeId !== null && base.clubes.some((c) => c.id === clubeId && c.donoId !== null)

const posicoesDoElenco = (base: BaseMercadoLocal, clubeId: string): Posicao[] =>
  base.jogadores.filter((j) => j.clubeId === clubeId).map((j) => j.posicao)

function disponiveis(base: BaseMercadoLocal, ligaId: string): Jogador[] {
  return base.jogadores.filter((j) => j.ligaId === ligaId && !ehHumano(base, j.clubeId))
}

const comPreco = (j: Jogador): ComPreco => ({ id: j.id, preco: j.precoBase, posicao: j.posicao })

function cabe(base: BaseMercadoLocal, clube: Clube, custo: number, novos: Jogador[]): boolean {
  return cabeNoCaixa(clube.caixa, posicoesDoElenco(base, clube.id), custo, novos.map(comPreco), disponiveis(base, clube.ligaId).map(comPreco))
}

function transferir(base: BaseMercadoLocal, jogador: Jogador, comprador: Clube, preco: number): void {
  const vendedor = base.clubes.find((c) => c.id === jogador.clubeId)
  jogador.clubeId = comprador.id
  comprador.caixa -= preco
  if (vendedor) vendedor.caixa += preco
}

const iso = (ms: number) => new Date(ms).toISOString()

/** A rodada aceita marcacoes e confirmacoes agora? (mesma ordem de mercado_checar_selecao no banco) */
function checarSelecao(rodada: RodadaMercado | null, agora: number): asserts rodada is RodadaMercado {
  if (!rodada) throw new Error(MSG_MERCADO.rodadaFechada)
  if (rodada.status === 'espera') throw new Error(MSG_MERCADO.naoComecou)
  if (rodada.status !== 'selecao') throw new Error(MSG_MERCADO.rodadaFechada)
  if (rodada.pausadaEm) throw new Error(MSG_MERCADO.pausado)
  if (rodada.comecaEm && agora < Date.parse(rodada.comecaEm)) throw new Error(MSG_MERCADO.naoComecou)
  if (rodada.terminaEm === null || agora >= Date.parse(rodada.terminaEm)) throw new Error(MSG_MERCADO.rodadaFechada)
}

const rodadaDoLeilao = (base: BaseMercadoLocal, leilao: LeilaoMercado) => mercadoDe(base).rodadas.find((r) => r.id === leilao.rodadaId) ?? null

function novaRodada(base: BaseMercadoLocal, liga: Liga, agora: number): void {
  const m = mercadoDe(base)
  const numero = Math.max(0, ...m.rodadas.filter((r) => r.ligaId === liga.id && r.temporada === liga.temporadaAtual).map((r) => r.numero)) + 1
  m.rodadas.push({
    id: gerarId(),
    ligaId: liga.id,
    temporada: liga.temporadaAtual,
    numero,
    status: 'selecao',
    abertaEm: iso(agora),
    comecaEm: iso(agora),
    terminaEm: iso(agora + duracaoSelecao(numero, liga.ritmoMercado) * 1000),
    pausadaEm: null,
    resumo: null,
  })
}

/** Sala do Mercado -> 1a rodada: contagem 3, 2, 1 igual para todos e 15 minutos; os prontos da Sala saem. */
/** Ritmo do Mercado da liga do leilao (item 29). */
function ritmoDoLeilao(base: BaseMercadoLocal, leilao: LeilaoMercado) {
  const ligaId = rodadaDoLeilao(base, leilao)?.ligaId
  return base.ligas.find((l) => l.id === ligaId)?.ritmoMercado
}

function iniciarSala(base: BaseMercadoLocal, rodada: RodadaMercado, agora: number): void {
  const m = mercadoDe(base)
  const ritmo = base.ligas.find((l) => l.id === rodada.ligaId)?.ritmoMercado
  m.confirmacoes = m.confirmacoes.filter((c) => c.rodadaId !== rodada.id)
  rodada.status = 'selecao'
  rodada.comecaEm = iso(agora + SALA_MERCADO.contagem * 1000)
  rodada.terminaEm = iso(agora + (SALA_MERCADO.contagem + duracaoSelecao(rodada.numero, ritmo)) * 1000)
}

/** Lances automaticos: o banco cobre pelos tetos secretos, sempre respeitando a trava. */
function resolverAutomaticos(base: BaseMercadoLocal, leilao: LeilaoMercado, agora: number): void {
  if (leilao.status !== 'ativo' || leilao.terminaEm === null || agora >= Date.parse(leilao.terminaEm)) return
  const m = mercadoDe(base)
  const jogador = base.jogadores.find((j) => j.id === leilao.jogadorId)
  if (!jogador) return
  const automaticos = m.automaticos
    .filter((a) => a.leilaoId === leilao.id)
    .map((a) => ({ ...a, arquetipo: base.clubes.find((c) => c.id === a.clubeId)?.arquetipo ?? null }))
  const podePagar = (clubeId: string, valor: number) => {
    const clube = base.clubes.find((c) => c.id === clubeId)
    return clube !== undefined && cabe(base, clube, valor, [jogador])
  }
  const ritmo = ritmoDoLeilao(base, leilao)
  for (const lance of resolverLancesAutomaticos(leilao, jogador.precoBase, automaticos, podePagar)) {
    leilao.lanceAtual = lance.valor
    leilao.liderClubeId = lance.clubeId
    leilao.terminaEm = iso(prazoAposLance(Date.parse(leilao.terminaEm), agora, ritmo))
    m.lances.push({ id: gerarId(), leilaoId: leilao.id, clubeId: lance.clubeId, valor: lance.valor, criadoEm: iso(agora), automatico: true })
  }
}

function fechar(base: BaseMercadoLocal, liga: Liga): void {
  const clubesIA = base.clubes
    .filter((c) => c.ligaId === liga.id && c.donoId === null)
    .filter(ehClubeDaLiga)
    .map((c) => ({ id: c.id, divisao: c.divisao, vaga: c.vaga, elenco: base.jogadores.filter((j) => j.clubeId === c.id) }))
  const livres = base.jogadores.filter((j) => j.ligaId === liga.id && j.clubeId === null)
  for (const [jogadorId, clubeId] of completarElencosIA(clubesIA, livres)) {
    const j = base.jogadores.find((x) => x.id === jogadorId)
    if (j) j.clubeId = clubeId
  }
  for (const r of mercadoDe(base).rodadas) if (r.ligaId === liga.id) r.status = 'concluida'
  // Time recem-montado no leilao: o clube de tecnico comeca com o entrosamento inicial
  for (const c of base.clubes) if (c.ligaId === liga.id && c.donoId) { c.entrosamento = ENTROSAMENTO.inicioTecnico; c.chegadasJanela = 0 }
  liga.status = 'temporada'
  // Com o Mercado fechado, o calendario nasce e a rodada 1 comeca (temporada_gerar_calendario no banco)
  gerarCalendario(base, liga)
}

export function abrirMercado(base: BaseMercadoLocal, ligaId: string, perfilId: string | null, agora: number): void {
  const liga = ligaDe(base, ligaId)
  if (liga.criadorId !== perfilId) throw new Error(MSG_MERCADO.soCriador)
  if (liga.status !== 'lobby') throw new Error(MSG_MERCADO.naoEstaNoLobby)
  const humanos = base.clubes.filter((c) => c.ligaId === ligaId && c.donoId !== null)
  if (humanos.length === 0) throw new Error(MSG_MERCADO.semTecnicos)
  if (humanos.some((c) => !c.forjaConcluida)) throw new Error(MSG_MERCADO.forjaPendente)
  liga.status = 'mercado'
  for (const c of humanos) c.encerrouCompras = false
  // a liga entra na Sala do Mercado: rodada 1 sem relogio ate todos ficarem prontos
  mercadoDe(base).rodadas.push({
    id: gerarId(),
    ligaId,
    temporada: liga.temporadaAtual,
    numero: 1,
    status: 'espera',
    abertaEm: iso(agora),
    comecaEm: null,
    terminaEm: null,
    pausadaEm: null,
    resumo: null,
  })
}

export function marcarPronto(base: BaseMercadoLocal, ligaId: string, pronto: boolean, perfilId: string | null, agora: number): void {
  const clube = meuClube(base, ligaId, perfilId)
  const rodada = rodadaAtual(base, ligaId)
  if (!rodada || rodada.status !== 'espera') throw new Error(MSG_MERCADO.salaFechada)
  const m = mercadoDe(base)
  m.confirmacoes = m.confirmacoes.filter((c) => !(c.rodadaId === rodada.id && c.clubeId === clube.id))
  if (pronto) m.confirmacoes.push({ rodadaId: rodada.id, clubeId: clube.id })
  const prontos = new Set(m.confirmacoes.filter((c) => c.rodadaId === rodada.id).map((c) => c.clubeId))
  const humanos = base.clubes.filter((c) => c.ligaId === ligaId && c.donoId !== null)
  if (humanos.every((h) => prontos.has(h.id))) iniciarSala(base, rodada, agora)
}

export function comecarSemQuemFalta(base: BaseMercadoLocal, ligaId: string, perfilId: string | null, agora: number): void {
  const liga = ligaDe(base, ligaId)
  if (liga.criadorId !== perfilId) throw new Error(MSG_MERCADO.soCriador)
  const rodada = rodadaAtual(base, ligaId)
  if (liga.status !== 'mercado' || !rodada || rodada.status !== 'espera') throw new Error(MSG_MERCADO.salaFechada)
  const meu = meuClube(base, ligaId, perfilId)
  if (!mercadoDe(base).confirmacoes.some((c) => c.rodadaId === rodada.id && c.clubeId === meu.id)) throw new Error(MSG_MERCADO.criadorPronto)
  if (agora < Date.parse(rodada.abertaEm) + SALA_MERCADO.esperaParaComecarSemTodos * 1000) throw new Error(MSG_MERCADO.cedoParaComecar)
  iniciarSala(base, rodada, agora)
}

export function pausarMercado(base: BaseMercadoLocal, ligaId: string, perfilId: string | null, agora: number): void {
  const liga = ligaDe(base, ligaId)
  if (liga.criadorId !== perfilId) throw new Error(MSG_MERCADO.soCriadorPausa)
  const rodada = rodadaAtual(base, ligaId)
  if (liga.status !== 'mercado' || !rodada || (rodada.status !== 'selecao' && rodada.status !== 'leilao')) throw new Error(MSG_MERCADO.naoComecou)
  if (rodada.pausadaEm) throw new Error(MSG_MERCADO.jaPausado)
  rodada.pausadaEm = iso(agora)
}

export function retomarMercado(base: BaseMercadoLocal, ligaId: string, perfilId: string | null, agora: number): void {
  const liga = ligaDe(base, ligaId)
  if (liga.criadorId !== perfilId) throw new Error(MSG_MERCADO.soCriadorPausa)
  const rodada = rodadaAtual(base, ligaId)
  if (!rodada?.pausadaEm) throw new Error(MSG_MERCADO.naoEstaPausado)
  const inicio = Date.parse(rodada.pausadaEm)
  const pausa = agora - inicio
  const somar = (t: string | null) => (t === null ? null : iso(Date.parse(t) + pausa))
  // a contagem 3, 2, 1 so anda se a pausa caiu durante ela
  if (rodada.comecaEm && Date.parse(rodada.comecaEm) > inicio) rodada.comecaEm = somar(rodada.comecaEm)
  rodada.terminaEm = somar(rodada.terminaEm)
  rodada.pausadaEm = null
  for (const l of mercadoDe(base).leiloes) if (l.rodadaId === rodada.id && l.status === 'ativo') l.terminaEm = somar(l.terminaEm)
}

export function marcarInteresse(base: BaseMercadoLocal, jogadorId: string, marcar: boolean, perfilId: string | null, agora: number): void {
  const jogador = base.jogadores.find((j) => j.id === jogadorId)
  if (!jogador) throw new Error(MSG_MERCADO.indisponivel)
  const clube = meuClube(base, jogador.ligaId, perfilId)
  const rodada = rodadaAtual(base, jogador.ligaId)
  checarSelecao(rodada, agora)
  const m = mercadoDe(base)
  if (m.confirmacoes.some((c) => c.rodadaId === rodada.id && c.clubeId === clube.id)) throw new Error(MSG_MERCADO.jaConfirmou)
  const meus = m.interesses.filter((i) => i.rodadaId === rodada.id && i.clubeId === clube.id)
  if (!marcar) {
    m.interesses = m.interesses.filter((i) => !(i.rodadaId === rodada.id && i.clubeId === clube.id && i.jogadorId === jogadorId))
    return
  }
  if (ehHumano(base, jogador.clubeId)) throw new Error(MSG_MERCADO.indisponivel)
  const marcados = base.jogadores.filter((j) => meus.some((i) => i.jogadorId === j.id)).map(comPreco)
  if (!podeMarcar(clube.caixa, posicoesDoElenco(base, clube.id), marcados, comPreco(jogador), disponiveis(base, clube.ligaId).map(comPreco))) {
    throw new Error(MSG_MERCADO.trava)
  }
  if (!meus.some((i) => i.jogadorId === jogadorId)) m.interesses.push({ rodadaId: rodada.id, clubeId: clube.id, jogadorId })
}

/** Maquina de estados (mesma ordem de avancar_mercado no banco). Idempotente. */
export function avancarMercado(base: BaseMercadoLocal, ligaId: string, agora: number): void {
  const liga = ligaDe(base, ligaId)
  const m = mercadoDe(base)
  for (let passo = 0; passo < 500 && liga.status === 'mercado'; passo++) {
    const rodada = rodadaAtual(base, ligaId)
    if (!rodada || rodada.status === 'espera' || rodada.pausadaEm) return
    const humanos = base.clubes.filter((c) => c.ligaId === ligaId && c.donoId !== null)

    if (rodada.status === 'selecao') {
      const confirmados = new Set(m.confirmacoes.filter((c) => c.rodadaId === rodada.id).map((c) => c.clubeId))
      const fimDoTempo = rodada.terminaEm !== null && agora >= Date.parse(rodada.terminaEm)
      const todos = todosConfirmaram(humanos.map((h) => ({ clubeId: h.id, encerrou: h.encerrouCompras })), confirmados)
      if (!fimDoTempo && !todos) return
      const interesses = m.interesses.filter((i) => i.rodadaId === rodada.id)
      const preco = (id: string) => base.jogadores.find((j) => j.id === id)?.precoBase ?? 0
      const apuracao = apurarInteresses(interesses, preco)
      let diretas = 0
      for (const d of apuracao.diretas) {
        const j = base.jogadores.find((x) => x.id === d.jogadorId)
        const comprador = base.clubes.find((c) => c.id === d.clubeId)
        if (!j || !comprador || ehHumano(base, j.clubeId)) continue
        const valor = precoCompraDireta(j.precoBase, comprador.arquetipo)
        if (!cabe(base, comprador, valor, [j])) continue
        transferir(base, j, comprador, valor)
        diretas++
      }
      apuracao.disputas.forEach((d, i) => {
        m.leiloes.push({
          id: gerarId(),
          rodadaId: rodada.id,
          jogadorId: d.jogadorId,
          ordem: i + 1,
          status: 'fila',
          interessados: d.interessados,
          lanceAtual: preco(d.jogadorId),
          liderClubeId: null,
          terminaEm: null,
          vencedorClubeId: null,
        })
      })
      rodada.status = 'leilao'
      rodada.resumo = { interesses: interesses.length, diretas, disputas: apuracao.disputas.length }
      continue
    }

    if (rodada.status === 'leilao') {
      const daRodada = m.leiloes.filter((l) => l.rodadaId === rodada.id).sort((a, b) => a.ordem - b.ordem)
      const ativo = daRodada.find((l) => l.status === 'ativo')
      if (ativo) {
        if (ativo.terminaEm !== null && agora < Date.parse(ativo.terminaEm)) return
        const lider = base.clubes.find((c) => c.id === ativo.liderClubeId)
        const j = base.jogadores.find((x) => x.id === ativo.jogadorId)
        if (lider && j && cabe(base, lider, ativo.lanceAtual, [j])) {
          transferir(base, j, lider, ativo.lanceAtual)
          ativo.vencedorClubeId = lider.id
        }
        ativo.status = 'encerrado'
        continue
      }
      const proximo = daRodada.find((l) => l.status === 'fila')
      if (proximo) {
        proximo.status = 'ativo'
        proximo.liderClubeId = null
        proximo.lanceAtual = base.jogadores.find((j) => j.id === proximo.jogadorId)?.precoBase ?? proximo.lanceAtual
        proximo.terminaEm = iso(agora + temposDoMercado(ritmoDoLeilao(base, proximo)).leilaoAbertura * 1000)
        // quem deixou lance automatico ja cobre (abre pelo Preco Base)
        resolverAutomaticos(base, proximo, agora)
        return
      }
      rodada.status = 'concluida'
      const situacao = humanos.map((h) => ({ completo: elencoCompleto(posicoesDoElenco(base, h.id)), encerrou: h.encerrouCompras }))
      if (mercadoPodeFechar(situacao, (rodada.resumo?.interesses ?? 0) === 0)) fechar(base, liga)
      else novaRodada(base, liga, agora)
      return
    }
    return
  }
}

export function confirmarAlvos(base: BaseMercadoLocal, ligaId: string, perfilId: string | null, agora: number): void {
  const clube = meuClube(base, ligaId, perfilId)
  const rodada = rodadaAtual(base, ligaId)
  checarSelecao(rodada, agora)
  const m = mercadoDe(base)
  if (!m.confirmacoes.some((c) => c.rodadaId === rodada.id && c.clubeId === clube.id)) m.confirmacoes.push({ rodadaId: rodada.id, clubeId: clube.id })
  avancarMercado(base, ligaId, agora)
}

export function darLance(base: BaseMercadoLocal, leilaoId: string, valor: number, perfilId: string | null, agora: number): void {
  const leilao = mercadoDe(base).leiloes.find((l) => l.id === leilaoId)
  if (!leilao) throw new Error(MSG_MERCADO.leilaoFechado)
  const rodada = rodadaDoLeilao(base, leilao)
  const clube = perfilId ? base.clubes.find((c) => c.ligaId === rodada?.ligaId && c.donoId === perfilId) : undefined
  if (!clube || !leilao.interessados.includes(clube.id)) throw new Error(MSG_MERCADO.naoInteressado)
  if (rodada?.pausadaEm) throw new Error(MSG_MERCADO.pausado)
  if (leilao.status !== 'ativo' || leilao.terminaEm === null || agora >= Date.parse(leilao.terminaEm)) throw new Error(MSG_MERCADO.leilaoFechado)
  if (leilao.liderClubeId === clube.id) throw new Error(MSG_MERCADO.jaLidera)
  const jogador = base.jogadores.find((j) => j.id === leilao.jogadorId)
  if (!jogador) throw new Error(MSG_MERCADO.indisponivel)
  if (valor !== proximoLance(leilao, jogador.precoBase, clube.arquetipo)) throw new Error(MSG_MERCADO.lanceMudou)
  if (!podeDarLance(clube.caixa, posicoesDoElenco(base, clube.id), valor, comPreco(jogador), disponiveis(base, clube.ligaId).map(comPreco))) {
    throw new Error(MSG_MERCADO.trava)
  }
  leilao.lanceAtual = valor
  leilao.liderClubeId = clube.id
  leilao.terminaEm = iso(prazoAposLance(Date.parse(leilao.terminaEm), agora, ritmoDoLeilao(base, leilao)))
  mercadoDe(base).lances.push({ id: gerarId(), leilaoId, clubeId: clube.id, valor, criadoEm: iso(agora), automatico: false })
  resolverAutomaticos(base, leilao, agora)
}

/** Lance automatico: "cobrir ate $ X" (teto secreto). 0 ou null cancela. */
export function definirLanceAutomatico(base: BaseMercadoLocal, leilaoId: string, teto: number | null, perfilId: string | null, agora: number): void {
  const m = mercadoDe(base)
  const leilao = m.leiloes.find((l) => l.id === leilaoId)
  if (!leilao) throw new Error(MSG_MERCADO.leilaoFechado)
  const rodada = rodadaDoLeilao(base, leilao)
  const clube = perfilId ? base.clubes.find((c) => c.ligaId === rodada?.ligaId && c.donoId === perfilId) : undefined
  if (!clube || !leilao.interessados.includes(clube.id)) throw new Error(MSG_MERCADO.naoInteressado)
  if (leilao.status === 'encerrado' || (leilao.status === 'ativo' && (leilao.terminaEm === null || agora >= Date.parse(leilao.terminaEm)))) {
    throw new Error(MSG_MERCADO.leilaoFechado)
  }
  if (rodada?.pausadaEm) throw new Error(MSG_MERCADO.pausado)
  const valor = arredondarTeto(teto ?? 0)
  m.automaticos = m.automaticos.filter((a) => !(a.leilaoId === leilaoId && a.clubeId === clube.id))
  if (valor === 0) return
  const precoBase = base.jogadores.find((j) => j.id === leilao.jogadorId)?.precoBase ?? 0
  if (!tetoAutomaticoValido(leilao, precoBase, valor)) throw new Error(MSG_MERCADO.tetoInvalido)
  m.automaticos.push({ leilaoId, clubeId: clube.id, teto: valor, definidoEm: agora })
  resolverAutomaticos(base, leilao, agora)
}

export function encerrarCompras(base: BaseMercadoLocal, ligaId: string, perfilId: string | null, agora: number): void {
  const clube = meuClube(base, ligaId, perfilId)
  if (ligaDe(base, ligaId).status !== 'mercado') throw new Error(MSG_MERCADO.rodadaFechada)
  if (!elencoCompleto(posicoesDoElenco(base, clube.id))) throw new Error(MSG_MERCADO.elencoIncompleto)
  clube.encerrouCompras = true
  avancarMercado(base, ligaId, agora)
}

export function completarEEncerrar(base: BaseMercadoLocal, ligaId: string, perfilId: string | null): void {
  const liga = ligaDe(base, ligaId)
  if (liga.criadorId !== perfilId) throw new Error(MSG_MERCADO.soCriadorCompletar)
  if (liga.status !== 'mercado') throw new Error(MSG_MERCADO.rodadaFechada)
  if ((rodadaAtual(base, ligaId)?.numero ?? 0) < RODADA_PARA_COMPLETAR) throw new Error(MSG_MERCADO.cedoParaCompletar)
  for (const l of mercadoDe(base).leiloes) {
    const r = mercadoDe(base).rodadas.find((x) => x.id === l.rodadaId)
    if (r?.ligaId === ligaId && l.status !== 'encerrado') l.status = 'encerrado'
  }
  const humanos = base.clubes
    .filter((c) => c.ligaId === ligaId && c.donoId !== null)
    .filter(ehClubeDaLiga)
    .sort((a, b) => ORDEM_DIVISAO[a.divisao] - ORDEM_DIVISAO[b.divisao] || a.vaga - b.vaga)
  for (const clube of humanos) {
    const opcoes = disponiveis(base, ligaId).filter((j) => j.clubeId !== clube.id)
    const elenco = base.jogadores.filter((j) => j.clubeId === clube.id)
    for (const escolhido of escolherParaCompletar(elenco, opcoes, 'barato')) {
      const j = base.jogadores.find((x) => x.id === escolhido.id)
      if (!j || !cabe(base, clube, j.precoBase, [j])) break
      transferir(base, j, clube, j.precoBase)
    }
  }
  fechar(base, liga)
}

export function estadoMercado(base: BaseMercadoLocal, ligaId: string, perfilId: string | null, agora: number): EstadoMercado {
  const rodada = rodadaAtual(base, ligaId)
  const m = mercadoDe(base)
  const meu = perfilId ? base.clubes.find((c) => c.ligaId === ligaId && c.donoId === perfilId) : undefined
  // Rodada atual E a anterior (mesma regra do estado_mercado no banco): o resultado do ultimo
  // leilao continua visivel depois que a rodada seguinte abre
  const numeroDa = new Map(
    m.rodadas.filter((r) => r.ligaId === ligaId && rodada && r.temporada === rodada.temporada && r.numero >= rodada.numero - 1).map((r) => [r.id, r.numero]),
  )
  const leiloes = m.leiloes
    .filter((l) => numeroDa.has(l.rodadaId))
    .sort((a, b) => (numeroDa.get(a.rodadaId) ?? 0) - (numeroDa.get(b.rodadaId) ?? 0) || a.ordem - b.ordem)
  const ids = new Set(leiloes.map((l) => l.id))
  return {
    agora: new Date(agora).toISOString(),
    rodada,
    leiloes,
    lances: m.lances
      .filter((l) => ids.has(l.leilaoId))
      .sort((a, b) => (a.criadoEm < b.criadoEm ? 1 : a.criadoEm > b.criadoEm ? -1 : b.valor - a.valor))
      .slice(0, 30),
    confirmados: rodada ? m.confirmacoes.filter((c) => c.rodadaId === rodada.id).map((c) => c.clubeId) : [],
    meusInteresses: rodada && meu ? m.interesses.filter((i) => i.rodadaId === rodada.id && i.clubeId === meu.id).map((i) => i.jogadorId) : [],
    meusAutomaticos: Object.fromEntries(
      meu && rodada
        ? m.automaticos
            .filter((a) => a.clubeId === meu.id && leiloes.some((l) => l.id === a.leilaoId && l.rodadaId === rodada.id))
            .map((a) => [a.leilaoId, a.teto])
        : [],
    ),
  }
}
