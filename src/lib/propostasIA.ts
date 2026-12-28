// Propostas da IA pelos jogadores dos tecnicos (decisao do dono em 2026-12-28, "1 a cada 3 rodadas"):
// quando a rodada fecha, cada clube de tecnico tem 1 chance em 3 de receber uma proposta de um clube da
// IA, de 90% a 110% do Preco Base (teto de 110% na auditoria E1, antes 130%). Quem joga bem (jogos na temporada, OVR, reputacao) chama mais atencao
// e o craque em clube pequeno (reputacao 2+ estrelas acima da divisao) atrai em dobro. A proposta vale ate
// a proxima rodada fechar (o sininho avisa): aceitar, recusar ou fazer 1 contraproposta. A IA aceita a
// contraproposta ate um teto escondido (105% a 125% da proposta, nunca acima de 110% do Preco Base) e se
// tiver caixa; acima disso desiste. Veterano de 33+ no elenco minimo tambem recebe proposta (auditoria E3): se
// o tecnico vender, sobe um garoto da base na mesma posicao (o elenco nao fica incompleto).
// O banco faz as mesmas regras (supabase_schema.sql, secao 11s), com o sorteio pelo hashtext do Postgres.
import { elencoContinuaCompleto } from './mercadoAberto'
import { reputacaoDoClube } from './negociacao'
import { hashSeed } from './prng'
import type { Divisao, Posicao } from '../tipos/dominio'

export const PROPOSTAS_IA = {
  /** Chance por rodada e por clube de tecnico, em milesimos (1 a cada 3 rodadas). */
  chance: 333,
  minimoPct: 90,
  maximoPct: 110,
  /** A contraproposta nunca passa disso do Preco Base (auditoria E1). */
  tetoDoPrecoPct: 110,
  /** Veterano que pode sair mesmo no elenco minimo (repoe com um garoto da base). */
  idadeVeterano: 33,
  /** Teto escondido da contraproposta, em % da proposta. */
  tetoMinimoPct: 105,
  tetoMaximoPct: 125,
  /** Craque em clube pequeno: peso em dobro. */
  diferencaDoCraque: 2,
} as const

export interface CandidatoProposta {
  id: string
  posicao: Posicao
  overall: number
  reputacao: number
  jogosTemporada: number
  precoBase: number
  lesionado: boolean
  idade?: number
}

export interface CompradorProposta {
  id: string
  divisao: Divisao
  caixa: number
  posicoes: readonly Posicao[]
}

export interface PropostaSorteada {
  jogadorId: string
  compradorId: string
  valor: number
}

const ORDEM_DIVISAO: Record<string, number> = { A: 0, B: 1, C: 2 }

/** Peso de cada jogador no sorteio: quem joga e quem e bom chama mais atencao. */
export function pesoDaProposta(j: CandidatoProposta, divisaoDoClube: Divisao): number {
  const base = 1 + Math.max(0, j.overall - 55) / 5 + j.reputacao + Math.min(j.jogosTemporada, 20) / 5
  const craque = j.reputacao - reputacaoDoClube(divisaoDoClube) >= PROPOSTAS_IA.diferencaDoCraque
  return Math.round(base * (craque ? 2 : 1) * 100)
}

const arredondar = (v: number) => Math.round(v / 50_000) * 50_000

/** A proposta da rodada para um clube de tecnico (ou nenhuma). */
export function propostaDaRodada(
  seed: number,
  temporada: number,
  rodada: number,
  clube: { id: string; divisao: Divisao; elenco: readonly CandidatoProposta[] },
  compradores: readonly CompradorProposta[],
): PropostaSorteada | null {
  if (hashSeed(seed, 'proposta_ia', temporada, rodada, clube.id) % 1000 >= PROPOSTAS_IA.chance) return null
  const posicoes = clube.elenco.map((j) => j.posicao)
  // So quem pode sair sem deixar o elenco abaixo de 18 ou dos minimos (e sem estar no DM)
  const candidatos = [...clube.elenco]
    .filter((j) => !j.lesionado && (elencoContinuaCompleto(posicoes, [j.posicao]) || (j.idade ?? 0) >= PROPOSTAS_IA.idadeVeterano))
    .sort((a, b) => (a.id < b.id ? -1 : 1))
  if (candidatos.length === 0) return null
  const pesos = candidatos.map((j) => pesoDaProposta(j, clube.divisao))
  const total = pesos.reduce((s, p) => s + p, 0)
  let sorteio = hashSeed(seed, 'proposta_ia_jogador', temporada, rodada, clube.id) % total
  let escolhido = candidatos[candidatos.length - 1]
  for (let i = 0; i < candidatos.length; i++) {
    if (sorteio < pesos[i]) {
      escolhido = candidatos[i]
      break
    }
    sorteio -= pesos[i]
  }
  const pct = PROPOSTAS_IA.minimoPct + (hashSeed(seed, 'proposta_ia_valor', temporada, rodada, clube.id) % (PROPOSTAS_IA.maximoPct - PROPOSTAS_IA.minimoPct + 1))
  const valor = Math.max(50_000, arredondar((escolhido.precoBase * pct) / 100))
  // Comprador: clube da IA da mesma divisao ou de cima, com caixa; o de divisao mais alta primeiro, depois
  // o que tem menos gente na posicao
  const minha = ORDEM_DIVISAO[clube.divisao] ?? 2
  const comprador = compradores
    .filter((c) => (ORDEM_DIVISAO[c.divisao] ?? 9) <= minha && c.caixa >= valor)
    .sort(
      (a, b) =>
        (ORDEM_DIVISAO[a.divisao] ?? 9) - (ORDEM_DIVISAO[b.divisao] ?? 9) ||
        a.posicoes.filter((p) => p === escolhido.posicao).length - b.posicoes.filter((p) => p === escolhido.posicao).length ||
        (a.id < b.id ? -1 : 1),
    )[0]
  return comprador ? { jogadorId: escolhido.id, compradorId: comprador.id, valor } : null
}

/** Teto escondido da contraproposta (em dinheiro), nunca acima de 110% do Preco Base atual do jogador. */
export function tetoDaContraproposta(seed: number, propostaId: string, valor: number, precoBase: number): number {
  const pct = PROPOSTAS_IA.tetoMinimoPct + (hashSeed(seed, 'proposta_ia_teto', propostaId) % (PROPOSTAS_IA.tetoMaximoPct - PROPOSTAS_IA.tetoMinimoPct + 1))
  return Math.min(arredondar((valor * pct) / 100), arredondar((precoBase * PROPOSTAS_IA.tetoDoPrecoPct) / 100))
}

export type RespostaDaContraproposta = 'aceita' | 'desiste'

export function responderContraproposta(contra: number, teto: number, caixaDoComprador: number): RespostaDaContraproposta {
  return contra <= teto && contra <= caixaDoComprador ? 'aceita' : 'desiste'
}

export type StatusPropostaIA = 'aberta' | 'aceita' | 'recusada' | 'desistiu' | 'expirada' | 'cancelada'

export interface PropostaIA {
  id: string
  ligaId: string
  temporada: number
  rodada: number
  jogadorId: string
  jogadorNome: string
  posicao: Posicao
  overall: number
  clubeId: string
  compradorId: string
  valor: number
  status: StatusPropostaIA
  /** Valor da contraproposta aceita (ou tentada). */
  contra: number | null
}

export const MSG_PROPOSTA_IA = {
  naoExiste: 'Esta proposta não existe mais.',
  fechada: 'Esta proposta já foi respondida ou expirou.',
  naoEhSua: 'Esta proposta não é para o seu clube.',
  jogadorSaiu: 'Este jogador não está mais no seu elenco.',
  elencoIncompleto: 'Seu elenco ficaria abaixo de 18 ou sem o mínimo da posição.',
  semCaixa: 'O clube da IA não tem mais caixa para essa compra.',
  contraMenor: 'A contraproposta precisa ser maior que a proposta.',
} as const
