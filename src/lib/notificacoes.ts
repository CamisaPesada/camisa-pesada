// Sininho (pedido do dono em 2026-12-28: "caixa de entrada... sininho... no jogo todo"): junta numa
// lista so o que pede a atencao do tecnico na liga. Cada aviso tem um id estavel; os lidos ficam no
// navegador (localStorage), entao o numero no sininho so conta o que e novo.
import type { AvisoClube } from '../dados/contratosLocal'
import type { DeOlho } from '../dados/mercadoAbertoLocal'
import { ehUltimoAno } from './contratos'
import { elencoContinuaCompleto, type PropostaTroca } from './mercadoAberto'
import type { PropostaIA } from './propostasIA'
import type { LeilaoDividaInfo, Partida, Posicao } from '../tipos/dominio'

/** Parte da tela que o toque no aviso mostra (rola ate ela e brilha; `useFocoPedido`). */
export type FocoPedido = 'proximo_jogo' | 'gazeta' | 'propostas_ia' | 'leilao' | 'trocas_pendentes' | `jogador:${string}`

export type TipoNotificacao = 'troca' | 'proposta_ia' | 'contrato' | 'de_olho' | 'leilao' | 'jogo' | 'gazeta' | 'multa' | 'aviso'

/** Para onde o toque no aviso leva. */
export type DestinoNotificacao = 'mercado_elenco' | 'mercado_trocas' | 'mercado_comprar' | 'sede_time' | null

export interface Notificacao {
  id: string
  tipo: TipoNotificacao
  titulo: string
  texto: string
  destino: DestinoNotificacao
  /** O que brilha na tela depois do toque (o card do jogo, a Gazeta, a proposta, o jogador). */
  foco?: FocoPedido
  /** Fica no alto da lista (pede resposta). */
  urgente: boolean
}

export interface EntradaNotificacoes {
  temporada: number
  rodada: number
  /** A liga esta jogando o campeonato (ha rodada e Gazeta). */
  emTemporada: boolean
  copa: boolean
  clubeId: string
  nomeDoClube: (id: string) => string
  elenco: ReadonlyArray<{ id: string; nome: string; posicao?: Posicao; contratoAte?: number | null }>
  propostasTroca: readonly PropostaTroca[]
  propostasIA: readonly PropostaIA[]
  avisos: readonly AvisoClube[]
  deOlho: readonly DeOlho[]
  leiloes: readonly LeilaoDividaInfo[]
  nomeDoJogador: (id: string) => string
  partidas: readonly Partida[]
}

const TIPO_DO_AVISO: Readonly<Record<AvisoClube['tipo'], TipoNotificacao>> = {
  contrato_saiu: 'contrato',
  contrato_ficou: 'contrato',
  multa: 'multa',
  troca: 'troca',
  proposta_ia: 'proposta_ia',
  jogo_por_voce: 'jogo',
}

const TITULO_DO_AVISO: Readonly<Record<AvisoClube['tipo'], string>> = {
  contrato_saiu: 'Contrato acabou',
  contrato_ficou: 'Ficou mais um ano',
  multa: 'Multa rescisória',
  troca: 'Troca respondida',
  proposta_ia: 'Proposta da IA',
  jogo_por_voce: 'Jogo gravado sem você',
}

export function montarNotificacoes(e: EntradaNotificacoes): Notificacao[] {
  const lista: Notificacao[] = []
  const meuJogo = e.emTemporada ? e.partidas.find((p) => p.temporada === e.temporada && p.rodada === e.rodada && (p.mandanteId === e.clubeId || p.visitanteId === e.clubeId) && p.status !== 'encerrada') : undefined
  if (meuJogo) {
    const rival = meuJogo.mandanteId === e.clubeId ? meuJogo.visitanteId : meuJogo.mandanteId
    lista.push({ id: `jogo:${e.temporada}:${e.rodada}`, tipo: 'jogo', titulo: 'Seu jogo está esperando', texto: `Rodada ${e.rodada}: ${meuJogo.mandanteId === e.clubeId ? 'em casa contra' : 'fora contra'} ${e.nomeDoClube(rival)}.`, destino: 'sede_time', foco: 'proximo_jogo', urgente: true })
  }
  for (const p of e.propostasTroca) {
    if (p.status === 'pendente' && p.paraClubeId === e.clubeId) {
      lista.push({ id: `troca:${p.id}`, tipo: 'troca', titulo: 'Proposta de troca', texto: `${e.nomeDoClube(p.deClubeId)} quer trocar com você. Responda na aba Trocas.`, destino: 'mercado_trocas', foco: 'trocas_pendentes', urgente: true })
    }
  }
  for (const p of e.propostasIA) {
    if (p.status === 'aberta' && p.clubeId === e.clubeId) {
      lista.push({ id: `ia:${p.id}`, tipo: 'proposta_ia', titulo: 'Proposta da IA', texto: `${e.nomeDoClube(p.compradorId)} quer ${p.jogadorNome}. Vale até a próxima rodada fechar.`, destino: 'mercado_elenco', foco: 'propostas_ia', urgente: true })
    }
  }
  for (const l of e.leiloes) {
    if (l.status === 'aberto') {
      const meu = l.vendedorId === e.clubeId
      lista.push({
        id: `leilao:${l.id}`,
        tipo: 'leilao',
        titulo: 'Leilão da Dívida',
        texto: meu ? `O banco pôs ${e.nomeDoJogador(l.jogadorId)} do seu clube em leilão (caixa no vermelho).` : `${e.nomeDoJogador(l.jogadorId)}, do ${e.nomeDoClube(l.vendedorId)}, está em leilão entre os amigos.`,
        destino: 'mercado_comprar',
        foco: 'leilao',
        urgente: !meu && l.liderClubeId !== e.clubeId,
      })
    }
  }
  if (!e.copa) {
    const acabando = e.elenco.filter((j) => ehUltimoAno(j.contratoAte, e.temporada))
    if (acabando.length > 0) {
      const nomes = acabando.slice(0, 3).map((j) => j.nome).join(', ')
      // Auditoria E3: no elenco minimo quem acaba fica mais 1 temporada (o elenco envelhece e a folha sobe sem o
      // tecnico perceber); o aviso diz isso e o caminho
      const posicoes = e.elenco.flatMap((j) => (j.posicao ? [j.posicao] : []))
      const noMinimo = posicoes.length === e.elenco.length && !elencoContinuaCompleto(posicoes, acabando.flatMap((j) => (j.posicao ? [j.posicao] : [])))
      lista.push({
        id: `contrato:${e.temporada}:${acabando.map((j) => j.id).sort().join(',')}`,
        tipo: 'contrato',
        titulo: acabando.length === 1 ? 'Contrato no último ano' : `${acabando.length} contratos no último ano`,
        texto: noMinimo
          ? `${nomes}${acabando.length > 3 ? ' e outros' : ''}: você está no mínimo de 18 ou da posição, então quem não puder sair fica mais 1 temporada (mais velho e com o mesmo salário). Renove, contrate ou aceite uma proposta da IA.`
          : `${nomes}${acabando.length > 3 ? ' e outros' : ''}: renove ou sai de graça na virada.`,
        destino: 'mercado_elenco',
        foco: `jogador:${acabando[0].id}`,
        urgente: false,
      })
    }
  }
  for (const o of e.deOlho) {
    if (!o.meu) lista.push({ id: `olho:${o.jogadorId}:${o.tecnico}`, tipo: 'de_olho', titulo: 'De olho no seu jogador', texto: `${o.tecnico} (${o.clubeNome}) está de olho em ${o.jogadorNome}.`, destino: 'mercado_elenco', foco: `jogador:${o.jogadorId}`, urgente: false })
  }
  for (const a of e.avisos) {
    if (a.clubeId === e.clubeId) lista.push({ id: `aviso:${a.id}`, tipo: TIPO_DO_AVISO[a.tipo] ?? 'aviso', titulo: TITULO_DO_AVISO[a.tipo] ?? 'Aviso', texto: a.texto, destino: a.tipo === 'troca' ? 'mercado_trocas' : 'mercado_elenco', urgente: false })
  }
  // A Gazeta sai depois de cada rodada fechada (a edicao da rodada anterior)
  if (e.emTemporada && e.rodada > 1) {
    lista.push({ id: `gazeta:${e.temporada}:${e.rodada - 1}`, tipo: 'gazeta', titulo: 'A Gazeta saiu', texto: `Edição da rodada ${e.rodada - 1}: manchetes, zebras e a tabela.`, destino: 'sede_time', foco: 'gazeta', urgente: false })
  }
  return [...lista.filter((n) => n.urgente), ...lista.filter((n) => !n.urgente)]
}

export function contarNaoLidas(lista: readonly Notificacao[], lidas: ReadonlySet<string>): number {
  return lista.filter((n) => !lidas.has(n.id)).length
}

// ---- Lidos no navegador ----
const CHAVE_LIDAS = 'camisa:sininho:'
/** Guarda no maximo os ultimos 200 ids por liga. */
const MAX_LIDAS = 200

export function lerLidas(ligaId: string): Set<string> {
  try {
    const bruto = localStorage.getItem(CHAVE_LIDAS + ligaId)
    const ids: unknown = bruto ? JSON.parse(bruto) : []
    return new Set(Array.isArray(ids) ? ids.filter((x): x is string => typeof x === 'string') : [])
  } catch {
    return new Set()
  }
}

export function gravarLidas(ligaId: string, lidas: ReadonlySet<string>): void {
  try {
    localStorage.setItem(CHAVE_LIDAS + ligaId, JSON.stringify([...lidas].slice(-MAX_LIDAS)))
  } catch {
    // Navegador sem espaco ou em modo privado: o sininho so volta a contar tudo
  }
}

// ---- Pedido de aba do Mercado Aberto (o toque no aviso abre a aba certa) ----
export const ABA_DO_MERCADO = 'camisa:aba-do-mercado'
const CHAVE_ABA = 'camisa:aba-do-mercado'
export type AbaPedida = 'comprar' | 'elenco' | 'trocas'
const ABAS_PEDIDAS: readonly AbaPedida[] = ['comprar', 'elenco', 'trocas']

export function pedirAbaDoMercado(aba: AbaPedida): void {
  try {
    sessionStorage.setItem(CHAVE_ABA, aba)
  } catch {
    return
  }
  window.dispatchEvent(new Event(ABA_DO_MERCADO))
}

/** Le e apaga o pedido (vale uma vez). */
export function lerAbaPedida(): AbaPedida | null {
  try {
    const aba = sessionStorage.getItem(CHAVE_ABA)
    sessionStorage.removeItem(CHAVE_ABA)
    return ABAS_PEDIDAS.includes(aba as AbaPedida) ? (aba as AbaPedida) : null
  } catch {
    return null
  }
}
