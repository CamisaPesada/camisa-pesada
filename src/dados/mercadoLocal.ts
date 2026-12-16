// Mercado Inicial no MODO LOCAL de teste: a mesma maquina de estados das funcoes RPC do
// supabase_schema.sql (abrir_mercado, marcar_interesse, avancar_mercado, dar_lance...), escrita
// com as regras puras de src/lib/mercado.ts. O relogio e o do navegador (no Supabase, o do banco).
import { ELENCO_MINIMO } from '../lib/economia'
import {
  apurarInteresses,
  cabeNoCaixa,
  completarElencosIA,
  escolherParaCompletar,
  mercadoPodeFechar,
  MSG_MERCADO,
  podeDarLance,
  podeMarcar,
  prazoAposLance,
  precoCompraDireta,
  proximoLance,
  RODADA_PARA_COMPLETAR,
  TEMPO_MERCADO,
  todosConfirmaram,
  type ComPreco,
} from '../lib/mercado'
import type { Clube, Divisao, EstadoMercado, Jogador, LanceLeilao, LeilaoMercado, Liga, RodadaMercado } from '../tipos/dominio'
import { gerarId } from './repositorio'

export interface MercadoLocal {
  rodadas: RodadaMercado[]
  interesses: Array<{ rodadaId: string; clubeId: string; jogadorId: string }>
  confirmacoes: Array<{ rodadaId: string; clubeId: string }>
  leiloes: LeilaoMercado[]
  lances: LanceLeilao[]
}

export interface BaseMercadoLocal {
  ligas: Liga[]
  clubes: Clube[]
  jogadores: Jogador[]
  mercado?: MercadoLocal
}

const ORDEM_DIVISAO: Record<Divisao, number> = { A: 0, B: 1, C: 2 }

function mercadoDe(base: BaseMercadoLocal): MercadoLocal {
  base.mercado ??= { rodadas: [], interesses: [], confirmacoes: [], leiloes: [], lances: [] }
  return base.mercado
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

const tamanhoElenco = (base: BaseMercadoLocal, clubeId: string): number => base.jogadores.filter((j) => j.clubeId === clubeId).length

function disponiveis(base: BaseMercadoLocal, ligaId: string): Jogador[] {
  return base.jogadores.filter((j) => j.ligaId === ligaId && !ehHumano(base, j.clubeId))
}

const comPreco = (js: readonly Jogador[]): ComPreco[] => js.map((j) => ({ id: j.id, preco: j.precoBase }))

function cabe(base: BaseMercadoLocal, clube: Clube, custo: number, novos: string[]): boolean {
  return cabeNoCaixa(clube.caixa, tamanhoElenco(base, clube.id), custo, novos, comPreco(disponiveis(base, clube.ligaId)))
}

function transferir(base: BaseMercadoLocal, jogador: Jogador, comprador: Clube, preco: number): void {
  const vendedor = base.clubes.find((c) => c.id === jogador.clubeId)
  jogador.clubeId = comprador.id
  comprador.caixa -= preco
  if (vendedor) vendedor.caixa += preco
}

function selecaoAberta(rodada: RodadaMercado | null, agora: number): rodada is RodadaMercado {
  return rodada !== null && rodada.status === 'selecao' && rodada.terminaEm !== null && agora < Date.parse(rodada.terminaEm)
}

function novaRodada(base: BaseMercadoLocal, liga: Liga, agora: number): void {
  const m = mercadoDe(base)
  const numero = Math.max(0, ...m.rodadas.filter((r) => r.ligaId === liga.id && r.temporada === liga.temporadaAtual).map((r) => r.numero)) + 1
  m.rodadas.push({
    id: gerarId(),
    ligaId: liga.id,
    temporada: liga.temporadaAtual,
    numero,
    status: 'selecao',
    terminaEm: new Date(agora + TEMPO_MERCADO.selecao * 1000).toISOString(),
    resumo: null,
  })
}

function fechar(base: BaseMercadoLocal, liga: Liga): void {
  const clubesIA = base.clubes
    .filter((c) => c.ligaId === liga.id && c.donoId === null)
    .map((c) => ({ id: c.id, divisao: c.divisao, vaga: c.vaga, elenco: base.jogadores.filter((j) => j.clubeId === c.id) }))
  const livres = base.jogadores.filter((j) => j.ligaId === liga.id && j.clubeId === null)
  for (const [jogadorId, clubeId] of completarElencosIA(clubesIA, livres)) {
    const j = base.jogadores.find((x) => x.id === jogadorId)
    if (j) j.clubeId = clubeId
  }
  for (const r of mercadoDe(base).rodadas) if (r.ligaId === liga.id) r.status = 'concluida'
  liga.status = 'temporada'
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
  novaRodada(base, liga, agora)
}

export function marcarInteresse(base: BaseMercadoLocal, jogadorId: string, marcar: boolean, perfilId: string | null, agora: number): void {
  const jogador = base.jogadores.find((j) => j.id === jogadorId)
  if (!jogador) throw new Error(MSG_MERCADO.indisponivel)
  const clube = meuClube(base, jogador.ligaId, perfilId)
  const rodada = rodadaAtual(base, jogador.ligaId)
  if (!selecaoAberta(rodada, agora)) throw new Error(MSG_MERCADO.rodadaFechada)
  const m = mercadoDe(base)
  if (m.confirmacoes.some((c) => c.rodadaId === rodada.id && c.clubeId === clube.id)) throw new Error(MSG_MERCADO.jaConfirmou)
  const meus = m.interesses.filter((i) => i.rodadaId === rodada.id && i.clubeId === clube.id)
  if (!marcar) {
    m.interesses = m.interesses.filter((i) => !(i.rodadaId === rodada.id && i.clubeId === clube.id && i.jogadorId === jogadorId))
    return
  }
  if (ehHumano(base, jogador.clubeId)) throw new Error(MSG_MERCADO.indisponivel)
  const marcados = comPreco(base.jogadores.filter((j) => meus.some((i) => i.jogadorId === j.id)))
  const novo = { id: jogador.id, preco: jogador.precoBase }
  if (!podeMarcar(clube.caixa, tamanhoElenco(base, clube.id), marcados, novo, comPreco(disponiveis(base, clube.ligaId)))) {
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
    if (!rodada) return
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
        if (!cabe(base, comprador, valor, [j.id])) continue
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
        if (lider && j && cabe(base, lider, ativo.lanceAtual, [j.id])) {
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
        proximo.terminaEm = new Date(agora + TEMPO_MERCADO.leilaoAbertura * 1000).toISOString()
        return
      }
      rodada.status = 'concluida'
      const situacao = humanos.map((h) => ({ elenco: tamanhoElenco(base, h.id), encerrou: h.encerrouCompras }))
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
  if (!selecaoAberta(rodada, agora)) throw new Error(MSG_MERCADO.rodadaFechada)
  const m = mercadoDe(base)
  if (!m.confirmacoes.some((c) => c.rodadaId === rodada.id && c.clubeId === clube.id)) m.confirmacoes.push({ rodadaId: rodada.id, clubeId: clube.id })
  avancarMercado(base, ligaId, agora)
}

export function darLance(base: BaseMercadoLocal, leilaoId: string, valor: number, perfilId: string | null, agora: number): void {
  const leilao = mercadoDe(base).leiloes.find((l) => l.id === leilaoId)
  if (!leilao) throw new Error(MSG_MERCADO.leilaoFechado)
  const rodada = mercadoDe(base).rodadas.find((r) => r.id === leilao.rodadaId)
  const clube = perfilId ? base.clubes.find((c) => c.ligaId === rodada?.ligaId && c.donoId === perfilId) : undefined
  if (!clube || !leilao.interessados.includes(clube.id)) throw new Error(MSG_MERCADO.naoInteressado)
  if (leilao.status !== 'ativo' || leilao.terminaEm === null || agora >= Date.parse(leilao.terminaEm)) throw new Error(MSG_MERCADO.leilaoFechado)
  if (leilao.liderClubeId === clube.id) throw new Error(MSG_MERCADO.jaLidera)
  const jogador = base.jogadores.find((j) => j.id === leilao.jogadorId)
  if (!jogador) throw new Error(MSG_MERCADO.indisponivel)
  if (valor !== proximoLance(leilao, jogador.precoBase, clube.arquetipo)) throw new Error(MSG_MERCADO.lanceMudou)
  if (!podeDarLance(clube.caixa, tamanhoElenco(base, clube.id), valor, jogador.id, comPreco(disponiveis(base, clube.ligaId)))) {
    throw new Error(MSG_MERCADO.trava)
  }
  leilao.lanceAtual = valor
  leilao.liderClubeId = clube.id
  leilao.terminaEm = new Date(prazoAposLance(Date.parse(leilao.terminaEm), agora)).toISOString()
  mercadoDe(base).lances.push({ id: gerarId(), leilaoId, clubeId: clube.id, valor, criadoEm: new Date(agora).toISOString() })
}

export function encerrarCompras(base: BaseMercadoLocal, ligaId: string, perfilId: string | null, agora: number): void {
  const clube = meuClube(base, ligaId, perfilId)
  if (ligaDe(base, ligaId).status !== 'mercado') throw new Error(MSG_MERCADO.rodadaFechada)
  if (tamanhoElenco(base, clube.id) < ELENCO_MINIMO) throw new Error(MSG_MERCADO.elencoIncompleto)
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
    .sort((a, b) => ORDEM_DIVISAO[a.divisao] - ORDEM_DIVISAO[b.divisao] || a.vaga - b.vaga)
  for (const clube of humanos) {
    const opcoes = disponiveis(base, ligaId).filter((j) => j.clubeId !== clube.id)
    const elenco = base.jogadores.filter((j) => j.clubeId === clube.id)
    for (const escolhido of escolherParaCompletar(elenco, opcoes, 'barato')) {
      const j = base.jogadores.find((x) => x.id === escolhido.id)
      if (!j || !cabe(base, clube, j.precoBase, [j.id])) break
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
    lances: m.lances.filter((l) => ids.has(l.leilaoId)).sort((a, b) => (a.criadoEm < b.criadoEm ? 1 : -1)).slice(0, 30),
    confirmados: rodada ? m.confirmacoes.filter((c) => c.rodadaId === rodada.id).map((c) => c.clubeId) : [],
    meusInteresses: rodada && meu ? m.interesses.filter((i) => i.rodadaId === rodada.id && i.clubeId === meu.id).map((i) => i.jogadorId) : [],
  }
}
