// Mercado Inicial por rodadas + Leilao ao vivo (Secao 5 do CLAUDE.md; decisoes do dono em 2026-12-16).
// Regras PURAS e testadas. O modo local (repoLocal) usa estas funcoes direto; as funcoes RPC do
// supabase_schema.sql (marcar_interesse, avancar_mercado, dar_lance...) repetem as MESMAS regras
// em SQL. Mudou uma regra aqui? Mude la tambem (os testes de banco conferem os numeros redondos).
import { POSICOES, type Arquetipo, type Divisao, type Posicao, type RitmoMercado, type Uniforme } from '../tipos/dominio'
export type { RitmoMercado }
import { BONUS_ARQUETIPO } from './arquetipos'
import { sortearAparencia, type Aparencia } from './boneco'
import { semAcentos } from './formatacao'
import { PALETA_RETRO } from './paleta'
import { criarRng, hashSeed } from './prng'
import { arredondarDinheiro, ELENCO_MINIMO, INCREMENTO_LANCE, OVR_MINIMO, precoBasePorOvr } from './economia'

/** Tempos do Mercado (em segundos), todos medidos pelo relogio do SERVIDOR. */
export const TEMPO_MERCADO = {
  /** Selecao Oculta: a 1a rodada dura 15 minutos (tempo de montar o time com calma). */
  selecaoPrimeira: 900,
  /** Selecao Oculta: da 2a rodada em diante, 5 minutos (ou acaba antes, se todos confirmarem). */
  selecao: 300,
  /** Leilao: relogio inicial. */
  leilaoAbertura: 15,
  /** Leilao: a cada lance o relogio volta para pelo menos 8 segundos. */
  leilaoReset: 8,
  /** Martelo (som) nos ultimos segundos. */
  martelo: 3,
} as const

/**
 * Ritmo do Mercado escolhido na criacao da liga (item 29 do teste dos amigos, 2026-12-29;
 * `ligas.config.mercado`; sem o campo = Normal, os tempos de sempre). O banco repete em `mercado_tempos`.
 */
export const RITMOS_MERCADO: Readonly<Record<RitmoMercado, { selecaoPrimeira: number; selecao: number; leilaoAbertura: number; leilaoReset: number }>> = {
  rapido: { selecaoPrimeira: 480, selecao: 180, leilaoAbertura: 10, leilaoReset: 6 },
  normal: { selecaoPrimeira: TEMPO_MERCADO.selecaoPrimeira, selecao: TEMPO_MERCADO.selecao, leilaoAbertura: TEMPO_MERCADO.leilaoAbertura, leilaoReset: TEMPO_MERCADO.leilaoReset },
  calmo: { selecaoPrimeira: 1200, selecao: 480, leilaoAbertura: 20, leilaoReset: 12 },
}
export const NOME_RITMO_MERCADO: Readonly<Record<RitmoMercado, string>> = { rapido: 'Rápido', normal: 'Normal', calmo: 'Calmo' }

/** Tempos do Mercado da liga (o martelo e sempre nos ultimos 3 segundos). */
export function temposDoMercado(ritmo?: RitmoMercado | null) {
  return { ...RITMOS_MERCADO[ritmo ?? 'normal'], martelo: TEMPO_MERCADO.martelo }
}

/** Le o ritmo do config da liga (valor estranho = Normal). */
export function ritmoMercadoDaLiga(config: unknown): RitmoMercado {
  const v = typeof config === 'object' && config !== null ? (config as Record<string, unknown>).mercado : undefined
  return v === 'rapido' || v === 'calmo' ? v : 'normal'
}

/** Duracao (segundos) da Selecao Oculta da rodada N: 15 minutos na 1a, 5 nas demais (no ritmo Normal). */
export function duracaoSelecao(numeroRodada: number, ritmo?: RitmoMercado | null): number {
  const t = temposDoMercado(ritmo)
  return numeroRodada <= 1 ? t.selecaoPrimeira : t.selecao
}

/** A partir desta rodada o criador pode "Completar e encerrar o Mercado". */
export const RODADA_PARA_COMPLETAR = 3

/** Composicao alvo de um elenco de 18 da IA (a IA completa sempre a posicao que mais falta). */
export const COMPOSICAO_ELENCO: Readonly<Record<Posicao, number>> = { GOL: 2, ZAG: 4, LAT: 3, VOL: 3, MEI: 3, ATA: 3 }

/**
 * Minimo por posicao de todo elenco humano (decisao do dono em 2026-12-16, como no futebol real):
 * 13 obrigatorios; as outras vagas ate 18 sao livres. Sem maximo.
 */
export const MINIMO_POSICAO: Readonly<Record<Posicao, number>> = { GOL: 2, ZAG: 3, LAT: 2, VOL: 2, MEI: 2, ATA: 2 }

/** Sala do Mercado: contagem 3, 2, 1 antes da 1a rodada e espera minima para comecar sem quem falta. */
export const SALA_MERCADO = { contagem: 3, esperaParaComecarSemTodos: 60 } as const

/** Preco usado quando faltam jogadores disponiveis para a reserva (OVR minimo da escala). */
export const PRECO_RESERVA_FALTANDO = precoBasePorOvr(OVR_MINIMO)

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
  trava: 'Trava anti-falência: sem caixa para este jogador e para completar os 18 com os mínimos por posição.',
  naoInteressado: 'Só quem marcou interesse neste jogador dá lances.',
  leilaoFechado: 'Este leilão já terminou.',
  jaLidera: 'Você já está ganhando este leilão.',
  lanceMudou: 'Outro técnico cobriu antes de você. Confira o novo valor.',
  elencoIncompleto: `Você só pode encerrar as compras com ${ELENCO_MINIMO} jogadores ou mais e os mínimos por posição cumpridos.`,
  naoComecou: 'A rodada ainda não começou: espere todos ficarem prontos.',
  pausado: 'O Mercado está pausado pelo criador da liga.',
  soCriadorPausa: 'Só o criador da liga pausa e retoma o Mercado.',
  naoEstaPausado: 'O Mercado não está pausado.',
  jaPausado: 'O Mercado já está pausado.',
  salaFechada: 'A Sala do Mercado já fechou: a 1ª rodada começou.',
  cedoParaComecar: 'Espere pelo menos 1 minuto na Sala antes de começar sem quem falta.',
  criadorPronto: 'Clique em "Estou pronto" antes de começar sem quem falta.',
  tetoInvalido: 'O teto do lance automático precisa ser maior que o lance atual.',
  cedoParaCompletar: `O criador só pode completar e encerrar a partir da ${RODADA_PARA_COMPLETAR}ª rodada.`,
} as const

/** Item com preco e posicao (jogador disponivel no Mercado). */
export interface ComPreco {
  id: string
  preco: number
  posicao: Posicao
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

/** Quantos jogadores ainda faltam em cada posicao para cumprir os minimos. */
export function faltasPorPosicao(posicoes: readonly Posicao[]): Record<Posicao, number> {
  const falta = { ...MINIMO_POSICAO } as Record<Posicao, number>
  for (const p of posicoes) falta[p] = Math.max(0, falta[p] - 1)
  return falta
}

/** Elenco pronto para o campeonato: 18 ou mais e os minimos por posicao cumpridos. */
export function elencoCompleto(posicoes: readonly Posicao[]): boolean {
  const falta = faltasPorPosicao(posicoes)
  return posicoes.length >= ELENCO_MINIMO && (Object.values(falta) as number[]).every((f) => f === 0)
}

const porPreco = (a: ComPreco, b: ComPreco) => a.preco - b.preco || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

/**
 * Reserva obrigatoria (trava anti-falencia): dinheiro para cumprir os minimos de cada posicao com os
 * mais baratos daquela posicao e, depois, completar ate 18 com os mais baratos que sobrarem. `elenco`
 * sao as posicoes de quem ja e do clube; `novos` sao os que ele esta pagando agora (contam no elenco e
 * saem da lista). Faltando jogadores disponiveis, cada vaga vale o menor preco da escala.
 */
export function reservaDoElenco(elenco: readonly Posicao[], novos: readonly ComPreco[], disponiveis: readonly ComPreco[]): number {
  return reservaOrdenada(elenco, novos, [...disponiveis].sort(porPreco))
}

/** Mesma conta de `reservaDoElenco`, com os disponiveis ja ordenados por preco (sem ordenar de novo). */
function reservaOrdenada(elenco: readonly Posicao[], novos: readonly ComPreco[], ordenados: readonly ComPreco[]): number {
  const fora = new Set(novos.map((n) => n.id))
  const falta = faltasPorPosicao([...elenco, ...novos.map((n) => n.posicao)])
  const restantes = ordenados.filter((d) => !fora.has(d.id))
  const usados = new Set<string>()
  let total = 0
  let obrigatorias = 0
  for (const p of POSICOES) {
    let precisa = falta[p]
    obrigatorias += precisa
    for (const d of restantes) {
      if (precisa === 0) break
      if (d.posicao !== p) continue
      total += d.preco
      usados.add(d.id)
      precisa--
    }
    total += precisa * PRECO_RESERVA_FALTANDO
  }
  let livres = Math.max(0, ELENCO_MINIMO - elenco.length - novos.length - obrigatorias)
  for (const d of restantes) {
    if (livres === 0) break
    if (usados.has(d.id)) continue
    total += d.preco
    livres--
  }
  return total + livres * PRECO_RESERVA_FALTANDO
}

/** Trava anti-falencia: o clube paga `custo` pelos `novos` e ainda cabe a reserva do resto do elenco. */
export function cabeNoCaixa(caixa: number, elenco: readonly Posicao[], custo: number, novos: readonly ComPreco[], disponiveis: readonly ComPreco[]): boolean {
  return caixa - custo >= reservaDoElenco(elenco, novos, disponiveis)
}

/** Pode marcar mais este jogador? Soma o Preco Base de todos os marcados (pior caso: compra todos). */
export function podeMarcar(caixa: number, elenco: readonly Posicao[], marcados: readonly ComPreco[], novo: ComPreco, disponiveis: readonly ComPreco[]): boolean {
  const todos = [...marcados.filter((m) => m.id !== novo.id), novo]
  return cabeNoCaixa(caixa, elenco, todos.reduce((s, m) => s + m.preco, 0), todos, disponiveis)
}

/**
 * `podeMarcar` para a vitrine inteira de uma vez (filtro "So quem cabe no caixa" e cadeados dos cards):
 * ordena os disponiveis uma unica vez em vez de uma vez por jogador.
 */
export function testadorDeMarcacao(
  caixa: number,
  elenco: readonly Posicao[],
  marcados: readonly ComPreco[],
  disponiveis: readonly ComPreco[],
): (novo: ComPreco) => boolean {
  const ordenados = [...disponiveis].sort(porPreco)
  return (novo) => {
    const todos = [...marcados.filter((m) => m.id !== novo.id), novo]
    return caixa - todos.reduce((s, m) => s + m.preco, 0) >= reservaOrdenada(elenco, todos, ordenados)
  }
}

/** Pode dar este lance? O valor sai do caixa e a reserva do resto do elenco continua garantida. */
export function podeDarLance(caixa: number, elenco: readonly Posicao[], valor: number, jogador: ComPreco, disponiveis: readonly ComPreco[]): boolean {
  return cabeNoCaixa(caixa, elenco, valor, [jogador], disponiveis)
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

/** Novo prazo do leilao depois de um lance: nunca menos de 8 segundos a partir de agora (no ritmo Normal). */
export function prazoAposLance(terminaEmMs: number, agoraMs: number, ritmo?: RitmoMercado | null): number {
  return Math.max(terminaEmMs, agoraMs + temposDoMercado(ritmo).leilaoReset * 1000)
}

export interface SituacaoHumano {
  /** 18 ou mais e os minimos por posicao cumpridos (elencoCompleto). */
  completo: boolean
  encerrou: boolean
}

/** Rodada de selecao fecha antes do tempo quando todos os que ainda compram confirmaram. */
export function todosConfirmaram(humanos: ReadonlyArray<{ clubeId: string; encerrou: boolean }>, confirmados: ReadonlySet<string>): boolean {
  return humanos.every((h) => h.encerrou || confirmados.has(h.clubeId))
}

/** O Mercado fecha quando todos estao completos e (todos encerraram ou a rodada terminou sem nenhum interesse). */
export function mercadoPodeFechar(humanos: readonly SituacaoHumano[], rodadaSemInteresse: boolean): boolean {
  if (!humanos.every((h) => h.completo)) return false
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
function indiceDaFalta(
  contagem: Readonly<Partial<Record<Posicao, number>>>,
  restantes: readonly JogadorParaCompletar[],
  alvo: Readonly<Record<Posicao, number>>,
  soQuemFalta = false,
): number {
  const posicoes = POSICOES.map((p, ordem) => ({ p, ordem, falta: alvo[p] - (contagem[p] ?? 0) }))
    .filter((x) => x.falta > 0)
    .sort((a, b) => b.falta - a.falta || a.ordem - b.ordem)
  for (const { p } of posicoes) {
    const idx = restantes.findIndex((j) => j.posicao === p)
    if (idx >= 0) return idx
  }
  return soQuemFalta ? -1 : 0
}

/**
 * Escolhe jogadores para completar um elenco: a cada vaga, a posicao que mais falta (sem ninguem livre
 * nas posicoes que faltam: o primeiro da lista). 'melhor' (IA) = maior OVR na composicao 2-4-3-3-3-3 ate 18;
 * 'barato' (Completar do criador) = menor preco, primeiro os minimos por posicao e depois a composicao,
 * ate o elenco ficar completo (18 e os minimos; passou dos 18, so as posicoes abaixo do minimo).
 * Empates pelo id. Nao altera as listas recebidas. (Mesma regra de mercado_escolher no banco.)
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
  const faltaMinimo = () => criterio === 'barato' && POSICOES.some((p) => (contagem[p] ?? 0) < MINIMO_POSICAO[p])
  let total = elenco.length
  while ((total < ELENCO_MINIMO || faltaMinimo()) && restantes.length > 0) {
    // 'barato': primeiro os minimos (passou dos 18, so eles; sem ninguem livre neles, para);
    // depois, e sempre na IA, a composicao 2-4-3-3-3-3
    let idx = criterio === 'barato' ? indiceDaFalta(contagem, restantes, MINIMO_POSICAO, true) : -1
    if (idx < 0 && total >= ELENCO_MINIMO) break
    if (idx < 0) idx = indiceDaFalta(contagem, restantes, COMPOSICAO_ELENCO)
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

/**
 * Segundos que faltam (nunca negativo), arredondados para cima, pelo relogio do servidor.
 * Com o Mercado pausado, o relogio fica parado no instante da pausa.
 */
export function segundosRestantes(terminaEmIso: string | null, agoraServidorMs: number, pausadoEmIso: string | null = null): number {
  if (!terminaEmIso) return 0
  const agora = pausadoEmIso ? Math.min(agoraServidorMs, Date.parse(pausadoEmIso)) : agoraServidorMs
  return Math.max(0, Math.ceil((Date.parse(terminaEmIso) - agora) / 1000))
}

/** Lance automatico de um interessado: teto secreto e a ordem em que foi definido (desempate). */
export interface LanceAutomatico {
  clubeId: string
  teto: number
  arquetipo: Arquetipo | null
  /** Momento (ms) em que o teto foi definido: no empate de teto, quem definiu antes cobre primeiro. */
  definidoEm: number
}

/**
 * Lance automatico ("cobrir ate $ X"): enquanto algum interessado que NAO esta ganhando tiver teto
 * para o proximo lance (e a trava deixar), o de maior teto cobre pelo incremento minimo. Devolve os
 * lances na ordem (o banco e o modo local gravam um por um, como lances normais).
 */
export function resolverLancesAutomaticos(
  leilao: { lanceAtual: number; liderClubeId: string | null },
  precoBase: number,
  automaticos: readonly LanceAutomatico[],
  podePagar: (clubeId: string, valor: number) => boolean,
): Array<{ clubeId: string; valor: number }> {
  const lances: Array<{ clubeId: string; valor: number }> = []
  let atual = { ...leilao }
  for (let passo = 0; passo < 1000; passo++) {
    const candidatos = automaticos
      .filter((a) => a.clubeId !== atual.liderClubeId)
      .map((a) => ({ a, valor: proximoLance(atual, precoBase, a.arquetipo) }))
      .filter(({ a, valor }) => valor <= a.teto && podePagar(a.clubeId, valor))
      .sort((x, y) => y.a.teto - x.a.teto || x.a.definidoEm - y.a.definidoEm || (x.a.clubeId < y.a.clubeId ? -1 : 1))
    const vez = candidatos[0]
    if (!vez) break
    lances.push({ clubeId: vez.a.clubeId, valor: vez.valor })
    atual = { lanceAtual: vez.valor, liderClubeId: vez.a.clubeId }
  }
  return lances
}

/** Teto do lance automatico: arredondado para baixo em $ 50 mil (0 ou negativo = cancelar). */
export function arredondarTeto(teto: number): number {
  return Math.max(0, Math.floor(teto / 50_000) * 50_000)
}

/**
 * O teto cobre pelo menos o proximo lance? Sem lider (ou na fila), precisa alcancar o Preco Base;
 * com lider, passar do lance atual. (Mesma regra de definir_lance_automatico no banco.)
 */
export function tetoAutomaticoValido(
  leilao: { status: 'fila' | 'ativo' | 'encerrado'; lanceAtual: number; liderClubeId: string | null },
  precoBase: number,
  teto: number,
): boolean {
  if (leilao.status === 'fila' || leilao.liderClubeId === null) return teto >= precoBase
  return teto > leilao.lanceAtual
}

/** Origem do jogador na vitrine: livre ou o clube da IA de cada serie. */
export type OrigemVitrine = 'todos' | 'livres' | Divisao

export interface FiltroVitrine {
  /** Posicoes escolhidas (pode juntar varias, ex.: ZAG + LAT); vazio = todas. */
  posicoes: readonly Posicao[]
  origem: OrigemVitrine
  /** Parte do nome (sem diferenciar acentos e maiusculas). */
  busca: string
  /** Faixa de OVR (inclusive); null = sem limite. */
  ovrMin: number | null
  ovrMax: number | null
  /** Faixa de Preco Base em reais (inclusive); null = sem limite. */
  precoMin: number | null
  precoMax: number | null
  /** So quem cabe no caixa agora (respeitando a trava anti-falencia). */
  soQueCabe: boolean
  ordem: 'ovr' | 'preco' | 'barato'
  /** So os marcados por mim nesta rodada. */
  soMarcados: boolean
  /** So a minha lista de observacao (estrela). */
  soObservados: boolean
}

export const FILTRO_VITRINE_PADRAO: FiltroVitrine = {
  posicoes: [],
  origem: 'todos',
  busca: '',
  ovrMin: null,
  ovrMax: null,
  precoMin: null,
  precoMax: null,
  soQueCabe: false,
  ordem: 'ovr',
  soMarcados: false,
  soObservados: false,
}

/** Liga/desliga uma posicao no filtro (o botao TODOS limpa a escolha). */
export function alternarPosicaoFiltro(posicoes: readonly Posicao[], p: Posicao | 'TODOS'): Posicao[] {
  if (p === 'TODOS') return []
  return posicoes.includes(p) ? posicoes.filter((x) => x !== p) : [...posicoes, p]
}

/** Quantos filtros (alem da posicao e da ordem) estao ligados: mostra o botao "Limpar filtros". */
export function filtrosAtivos(f: FiltroVitrine): number {
  return (
    [f.ovrMin, f.ovrMax, f.precoMin, f.precoMax].filter((v) => v !== null).length +
    (f.origem !== 'todos' ? 1 : 0) +
    (f.busca.trim() !== '' ? 1 : 0) +
    (f.soQueCabe ? 1 : 0) +
    (f.posicoes.length > 0 ? 1 : 0)
  )
}

interface ItemVitrine {
  id: string
  nome: string
  posicao: Posicao
  overall: number
  precoBase: number
  clubeId: string | null
}

/**
 * Vitrine do Mercado: aplica os filtros e ordena (OVR ou preco do maior para o menor, ou "mais barato
 * primeiro"; empate pelo id, para a lista nao pular de lugar quando chega um aviso do banco).
 * `cabe` diz se o jogador cabe no caixa (trava anti-falencia); sem ela, "so quem cabe" nao filtra.
 */
export function filtrarVitrine<T extends ItemVitrine>(
  lista: readonly T[],
  filtro: FiltroVitrine,
  divisaoDoClube: (clubeId: string) => Divisao | null,
  marcados: ReadonlySet<string> = new Set(),
  observados: ReadonlySet<string> = new Set(),
  cabe?: (j: T) => boolean,
): T[] {
  const busca = semAcentos(filtro.busca.trim().toLowerCase())
  const { ovrMin, ovrMax, precoMin, precoMax } = filtro
  return lista
    .filter((j) => filtro.posicoes.length === 0 || filtro.posicoes.includes(j.posicao))
    .filter((j) => (ovrMin === null || j.overall >= ovrMin) && (ovrMax === null || j.overall <= ovrMax))
    .filter((j) => (precoMin === null || j.precoBase >= precoMin) && (precoMax === null || j.precoBase <= precoMax))
    .filter((j) => !filtro.soQueCabe || !cabe || cabe(j))
    .filter((j) => {
      if (filtro.origem === 'todos') return true
      if (filtro.origem === 'livres') return j.clubeId === null
      return j.clubeId !== null && divisaoDoClube(j.clubeId) === filtro.origem
    })
    .filter((j) => busca === '' || semAcentos(j.nome.toLowerCase()).includes(busca))
    .filter((j) => !filtro.soMarcados || marcados.has(j.id))
    .filter((j) => !filtro.soObservados || observados.has(j.id))
    .sort((a, b) => {
      const dif =
        filtro.ordem === 'ovr'
          ? b.overall - a.overall || b.precoBase - a.precoBase
          : filtro.ordem === 'preco'
            ? b.precoBase - a.precoBase || b.overall - a.overall
            : a.precoBase - b.precoBase || b.overall - a.overall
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
