// Mercado Inicial por rodadas + Leilao ao vivo (Secao 5 do CLAUDE.md; decisoes do dono em 2026-12-16).
// Regras PURAS e testadas. O modo local (repoLocal) usa estas funcoes direto; as funcoes RPC do
// supabase_schema.sql (marcar_interesse, avancar_mercado, dar_lance...) repetem as MESMAS regras
// em SQL. Mudou uma regra aqui? Mude la tambem (os testes de banco conferem os numeros redondos).
import type { Arquetipo, Divisao, Posicao, Uniforme } from '../tipos/dominio'
import { BONUS_ARQUETIPO } from './arquetipos'
import { sortearAparencia, type Aparencia } from './boneco'
import { semAcentos } from './formatacao'
import { PALETA_RETRO } from './paleta'
import { criarRng, hashSeed } from './prng'
import { arredondarDinheiro, ELENCO_MINIMO, INCREMENTO_LANCE, OVR_MINIMO, precoBasePorOvr } from './economia'

/** Tempos do Mercado (em segundos), todos medidos pelo relogio do SERVIDOR. */
export const TEMPO_MERCADO = {
  /** Selecao Oculta: cada rodada dura 5 minutos (ou acaba antes, se todos confirmarem). */
  selecao: 300,
  /** Leilao: relogio inicial. */
  leilaoAbertura: 15,
  /** Leilao: a cada lance o relogio volta para pelo menos 8 segundos. */
  leilaoReset: 8,
  /** Martelo (som) nos ultimos segundos. */
  martelo: 3,
} as const

/** A partir desta rodada o criador pode "Completar e encerrar o Mercado". */
export const RODADA_PARA_COMPLETAR = 3

/** Composicao alvo de um elenco de 18 (para a IA e o "Completar" escolherem a posicao que mais falta). */
export const COMPOSICAO_ELENCO: Readonly<Record<Posicao, number>> = { GOL: 2, ZAG: 4, LAT: 3, VOL: 3, MEI: 3, ATA: 3 }

export const MSG_MERCADO = {
  soCriador: 'Só o criador da liga abre o Mercado.',
  soCriadorCompletar: 'Só o criador da liga pode completar e encerrar o Mercado.',
  naoEstaNoLobby: 'O Mercado já foi aberto.',
  naoParticipa: 'Você não participa desta liga.',
  vagasFechadas: 'A liga já começou: as vagas foram fechadas.',
  semTecnicos: 'Ninguém assumiu uma vaga ainda: chame os amigos antes de abrir o Mercado.',
  forjaPendente: 'Todos os técnicos precisam terminar a Forja do Clube antes de abrir o Mercado.',
  semClube: 'Você não comanda um clube nesta liga.',
  rodadaFechada: 'Esta rodada de seleção já fechou.',
  jaConfirmou: 'Você já confirmou os alvos desta rodada.',
  indisponivel: 'Este jogador não está mais disponível.',
  trava: 'Trava anti-falência: sem caixa para este jogador e para completar os 18.',
  naoInteressado: 'Só quem marcou interesse neste jogador dá lances.',
  leilaoFechado: 'Este leilão já terminou.',
  jaLidera: 'Você já está ganhando este leilão.',
  lanceMudou: 'Outro técnico cobriu antes de você. Confira o novo valor.',
  elencoIncompleto: `Você só pode encerrar as compras com ${ELENCO_MINIMO} jogadores ou mais.`,
  cedoParaCompletar: `O criador só pode completar e encerrar a partir da ${RODADA_PARA_COMPLETAR}ª rodada.`,
} as const

/** Item com preco (jogador disponivel). */
export interface ComPreco {
  id: string
  preco: number
}

/** O criador pode abrir o Mercado? (mesmas regras de abrir_mercado no banco) */
export function situacaoLargada(clubes: ReadonlyArray<{ nome: string; donoId: string | null; forjaConcluida: boolean }>): {
  pode: boolean
  motivo: string | null
  pendentes: string[]
} {
  const humanos = clubes.filter((c) => c.donoId !== null)
  const pendentes = humanos.filter((c) => !c.forjaConcluida).map((c) => c.nome)
  if (humanos.length === 0) return { pode: false, motivo: MSG_MERCADO.semTecnicos, pendentes }
  if (pendentes.length > 0) return { pode: false, motivo: MSG_MERCADO.forjaPendente, pendentes }
  return { pode: true, motivo: null, pendentes }
}

/** Dono do jogador para o Mercado: clube humano nao vende; livre e clube da IA vendem. */
export function disponivelNoMercado(clubeId: string | null, clubeEhHumano: (id: string) => boolean): boolean {
  return clubeId === null || !clubeEhHumano(clubeId)
}

/** Compra direta (so um interessado): Preco Base; o Negociador paga 95% (dinheiro inteiro). */
export function precoCompraDireta(precoBase: number, arquetipo: Arquetipo | null): number {
  return arquetipo === 'negociador' ? arredondarDinheiro(precoBase * BONUS_ARQUETIPO.fatorCompraDireta) : precoBase
}

/** Incremento minimo do lance: $ 0,5M (o Negociador cobre com $ 0,25M). */
export function incrementoLance(arquetipo: Arquetipo | null): number {
  return arquetipo === 'negociador' ? BONUS_ARQUETIPO.incrementoLance : INCREMENTO_LANCE
}

/** Valor do proximo lance deste tecnico: abre pelo Preco Base; depois, lance atual + incremento. */
export function proximoLance(leilao: { lanceAtual: number; liderClubeId: string | null }, precoBase: number, arquetipo: Arquetipo | null): number {
  return leilao.liderClubeId === null ? precoBase : leilao.lanceAtual + incrementoLance(arquetipo)
}

/**
 * Reserva obrigatoria para completar o elenco: as `vagas` mais baratas entre os disponiveis
 * (sem contar os ids de `excluir`, que ja estao sendo pagos). Faltando jogadores, usa o
 * menor preco da escala.
 */
export function reservaDasVagas(vagas: number, disponiveis: readonly ComPreco[], excluir: ReadonlySet<string> = new Set()): number {
  if (vagas <= 0) return 0
  const precos = disponiveis.filter((d) => !excluir.has(d.id)).map((d) => d.preco).sort((a, b) => a - b)
  let total = 0
  for (let i = 0; i < vagas; i++) total += precos[i] ?? precoBasePorOvr(OVR_MINIMO)
  return total
}

/**
 * Trava anti-falencia: o clube paga `custo` por `novos` jogadores (ids em `excluir`) e ainda precisa
 * caber a reserva para completar os 18 com os mais baratos que sobram.
 */
export function cabeNoCaixa(caixa: number, elenco: number, custo: number, novos: readonly string[], disponiveis: readonly ComPreco[]): boolean {
  const vagas = Math.max(0, ELENCO_MINIMO - elenco - novos.length)
  return caixa - custo >= reservaDasVagas(vagas, disponiveis, new Set(novos))
}

/** Pode marcar mais este jogador? Soma o Preco Base de todos os marcados (pior caso: compra todos). */
export function podeMarcar(
  caixa: number,
  elenco: number,
  marcados: readonly ComPreco[],
  novo: ComPreco,
  disponiveis: readonly ComPreco[],
): boolean {
  const todos = [...marcados.filter((m) => m.id !== novo.id), novo]
  const custo = todos.reduce((s, m) => s + m.preco, 0)
  return cabeNoCaixa(caixa, elenco, custo, todos.map((m) => m.id), disponiveis)
}

/** Pode dar este lance? O valor sai do caixa e a reserva do resto do elenco continua garantida. */
export function podeDarLance(caixa: number, elenco: number, valor: number, jogadorId: string, disponiveis: readonly ComPreco[]): boolean {
  return cabeNoCaixa(caixa, elenco, valor, [jogadorId], disponiveis)
}

export interface Interesse {
  clubeId: string
  jogadorId: string
}

export interface CompraDireta {
  jogadorId: string
  clubeId: string
}

export interface Disputa {
  jogadorId: string
  /** Clubes interessados, em ordem de id (deterministico). */
  interessados: string[]
}

export interface Apuracao {
  diretas: CompraDireta[]
  /** Fila do leilao: o mais caro primeiro (empate: id do jogador). */
  disputas: Disputa[]
}

/** Apuracao instantanea: 1 interessado = compra direta; 2 ou mais = fila do leilao. */
export function apurarInteresses(interesses: readonly Interesse[], precoBase: (jogadorId: string) => number): Apuracao {
  const porJogador = new Map<string, Set<string>>()
  for (const i of interesses) {
    const set = porJogador.get(i.jogadorId) ?? new Set<string>()
    set.add(i.clubeId)
    porJogador.set(i.jogadorId, set)
  }
  const ids = [...porJogador.keys()].sort()
  const diretas: CompraDireta[] = []
  const disputas: Disputa[] = []
  for (const jogadorId of ids) {
    const clubes = [...(porJogador.get(jogadorId) ?? [])].sort()
    if (clubes.length === 1) diretas.push({ jogadorId, clubeId: clubes[0] })
    else disputas.push({ jogadorId, interessados: clubes })
  }
  disputas.sort((a, b) => precoBase(b.jogadorId) - precoBase(a.jogadorId) || (a.jogadorId < b.jogadorId ? -1 : 1))
  return { diretas, disputas }
}

/** Novo prazo do leilao depois de um lance: nunca menos de 8 segundos a partir de agora. */
export function prazoAposLance(terminaEmMs: number, agoraMs: number): number {
  return Math.max(terminaEmMs, agoraMs + TEMPO_MERCADO.leilaoReset * 1000)
}

export interface SituacaoHumano {
  elenco: number
  encerrou: boolean
}

/** Rodada de selecao fecha antes do tempo quando todos os que ainda compram confirmaram. */
export function todosConfirmaram(humanos: ReadonlyArray<{ clubeId: string; encerrou: boolean }>, confirmados: ReadonlySet<string>): boolean {
  return humanos.every((h) => h.encerrou || confirmados.has(h.clubeId))
}

/** O Mercado fecha quando todos tem 18+ e (todos encerraram ou a rodada terminou sem nenhum interesse). */
export function mercadoPodeFechar(humanos: readonly SituacaoHumano[], rodadaSemInteresse: boolean): boolean {
  if (!humanos.every((h) => h.elenco >= ELENCO_MINIMO)) return false
  return rodadaSemInteresse || humanos.every((h) => h.encerrou)
}

export interface JogadorParaCompletar {
  id: string
  posicao: Posicao
  overall: number
  precoBase: number
}

/** Posicao que mais falta na composicao alvo (empate: ordem GOL, ZAG, LAT, VOL, MEI, ATA). */
export function posicaoQueMaisFalta(contagem: Readonly<Partial<Record<Posicao, number>>>): Posicao | null {
  let melhor: Posicao | null = null
  let maiorFalta = 0
  for (const p of Object.keys(COMPOSICAO_ELENCO) as Posicao[]) {
    const falta = COMPOSICAO_ELENCO[p] - (contagem[p] ?? 0)
    if (falta > maiorFalta) {
      maiorFalta = falta
      melhor = p
    }
  }
  return melhor
}

/** Primeiro jogador (lista ja ordenada) da posicao com mais falta que ainda tem gente livre; sem falta: o primeiro. */
function indiceDaFalta(contagem: Readonly<Partial<Record<Posicao, number>>>, restantes: readonly JogadorParaCompletar[]): number {
  const posicoes = (Object.keys(COMPOSICAO_ELENCO) as Posicao[])
    .map((p, ordem) => ({ p, ordem, falta: COMPOSICAO_ELENCO[p] - (contagem[p] ?? 0) }))
    .filter((x) => x.falta > 0)
    .sort((a, b) => b.falta - a.falta || a.ordem - b.ordem)
  for (const { p } of posicoes) {
    const idx = restantes.findIndex((j) => j.posicao === p)
    if (idx >= 0) return idx
  }
  return 0
}

/**
 * Escolhe jogadores para completar um elenco ate 18: a cada vaga, a posicao que mais falta
 * (sem ninguem livre nas posicoes que faltam: o primeiro da lista). `criterio` 'melhor' = maior OVR (IA); 'barato' = menor
 * preco (Completar do criador). Empates pelo id. Nao altera as listas recebidas.
 */
export function escolherParaCompletar(
  elenco: readonly Pick<JogadorParaCompletar, 'posicao'>[],
  livres: readonly JogadorParaCompletar[],
  criterio: 'melhor' | 'barato',
): JogadorParaCompletar[] {
  const contagem: Partial<Record<Posicao, number>> = {}
  for (const j of elenco) contagem[j.posicao] = (contagem[j.posicao] ?? 0) + 1
  const restantes = [...livres].sort((a, b) =>
    criterio === 'melhor'
      ? b.overall - a.overall || (a.id < b.id ? -1 : 1)
      : a.precoBase - b.precoBase || (a.id < b.id ? -1 : 1),
  )
  const escolhidos: JogadorParaCompletar[] = []
  let total = elenco.length
  while (total < ELENCO_MINIMO && restantes.length > 0) {
    const idx = indiceDaFalta(contagem, restantes)
    const [j] = restantes.splice(idx, 1)
    escolhidos.push(j)
    contagem[j.posicao] = (contagem[j.posicao] ?? 0) + 1
    total++
  }
  return escolhidos
}

export interface ClubeIAParaCompletar {
  id: string
  divisao: Divisao
  vaga: number
  elenco: ReadonlyArray<Pick<JogadorParaCompletar, 'posicao'>>
}

/**
 * Fim do Mercado Inicial: a IA completa ate 18 com os livres que sobraram, na ordem
 * Serie A -> B -> C e pela vaga (o mais forte escolhe antes). Retorna jogadorId -> clubeId.
 */
export function completarElencosIA(clubes: readonly ClubeIAParaCompletar[], livres: readonly JogadorParaCompletar[]): Map<string, string> {
  const ordem: Record<Divisao, number> = { A: 0, B: 1, C: 2 }
  const fila = [...clubes].sort((a, b) => ordem[a.divisao] - ordem[b.divisao] || a.vaga - b.vaga)
  let disponiveis = [...livres]
  const destino = new Map<string, string>()
  for (const c of fila) {
    if (c.elenco.length >= ELENCO_MINIMO) continue
    const escolhidos = escolherParaCompletar(c.elenco, disponiveis, 'melhor')
    const usados = new Set(escolhidos.map((j) => j.id))
    for (const j of escolhidos) destino.set(j.id, c.id)
    disponiveis = disponiveis.filter((j) => !usados.has(j.id))
  }
  return destino
}

/** Segundos que faltam (nunca negativo), arredondados para cima, pelo relogio do servidor. */
export function segundosRestantes(terminaEmIso: string | null, agoraServidorMs: number): number {
  if (!terminaEmIso) return 0
  return Math.max(0, Math.ceil((Date.parse(terminaEmIso) - agoraServidorMs) / 1000))
}

/** Origem do jogador na vitrine: livre ou o clube da IA de cada serie. */
export type OrigemVitrine = 'todos' | 'livres' | Divisao

export interface FiltroVitrine {
  posicao: Posicao | 'TODOS'
  origem: OrigemVitrine
  /** Parte do nome (sem diferenciar acentos e maiusculas). */
  busca: string
  ordem: 'ovr' | 'preco'
  /** So os marcados por mim nesta rodada. */
  soMarcados: boolean
}

export const FILTRO_VITRINE_PADRAO: FiltroVitrine = { posicao: 'TODOS', origem: 'todos', busca: '', ordem: 'ovr', soMarcados: false }

interface ItemVitrine {
  id: string
  nome: string
  posicao: Posicao
  overall: number
  precoBase: number
  clubeId: string | null
}

/**
 * Vitrine do Mercado: aplica os filtros e ordena (OVR ou preco, do maior para o menor; empate pelo id,
 * para a lista nao pular de lugar quando chega um aviso do banco).
 */
export function filtrarVitrine<T extends ItemVitrine>(
  lista: readonly T[],
  filtro: FiltroVitrine,
  divisaoDoClube: (clubeId: string) => Divisao | null,
  marcados: ReadonlySet<string> = new Set(),
): T[] {
  const busca = semAcentos(filtro.busca.trim().toLowerCase())
  return lista
    .filter((j) => filtro.posicao === 'TODOS' || j.posicao === filtro.posicao)
    .filter((j) => {
      if (filtro.origem === 'todos') return true
      if (filtro.origem === 'livres') return j.clubeId === null
      return j.clubeId !== null && divisaoDoClube(j.clubeId) === filtro.origem
    })
    .filter((j) => busca === '' || semAcentos(j.nome.toLowerCase()).includes(busca))
    .filter((j) => !filtro.soMarcados || marcados.has(j.id))
    .sort((a, b) => {
      const dif = filtro.ordem === 'ovr' ? b.overall - a.overall || b.precoBase - a.precoBase : b.precoBase - a.precoBase || b.overall - a.overall
      return dif !== 0 ? dif : a.id < b.id ? -1 : a.id > b.id ? 1 : 0
    })
}

/** Uniforme de treino (cinza e branco) para quem esta livre, sem clube, no Palco do Leilao. */
export const UNIFORME_TREINO: Uniforme = {
  padrao: 'liso',
  cores: [PALETA_RETRO[3], PALETA_RETRO[2], PALETA_RETRO[0]],
  gola: 'redonda',
  manga: 'curta',
  patrocinio: '',
  calcao: 1,
  meiao: 1,
}

/** Rosto e cabelo do jogador no Palco: sempre os mesmos para o mesmo atleta (sem Math.random, R2.1). */
export function aparenciaDoJogador(jogadorId: string): Aparencia {
  return sortearAparencia(criarRng(hashSeed('aparencia-jogador', jogadorId)))
}
