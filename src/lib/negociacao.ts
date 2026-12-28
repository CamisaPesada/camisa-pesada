// Negociacao no Mercado Aberto (Fase 2 do plano do mundo, aprovada pelo dono em 2026-12-27; inspirada no que
// o dono viu no Brasfoot: contraproposta, craque que recusa clube pequeno, pechincha). So no Mercado Aberto:
// o Mercado Inicial e a multa entre amigos nao mudam. O banco faz as MESMAS contas (supabase_schema.sql,
// mercado_aberto_*) e o modo local repete em src/dados/mercadoAbertoLocal.ts. Tudo sai de colunas que a tela
// tambem ve (momento, reputacao, lesao, rodadas livre), entao o preco mostrado e o cobrado sao o mesmo.
//  * Pedido do clube da IA pela carencia do elenco: o ultimo da posicao (fica no minimo) sai por 200% a 250%
//    do Preco Base, o melhor da posicao por 150% a 200%, o veterano ou reserva que sobra por 80% a 98%, o resto
//    por 120% a 150%. Dentro da faixa, o momento do jogador decide (quem vive boa fase pede mais).
//  * Proposta: a IA aceita qualquer valor a partir de um minimo escondido (4% a 10% abaixo do pedido, pelo
//    momento); perto do pedido (80% ou mais) e com caixa para o minimo, ela faz contraproposta; abaixo disso,
//    recusa. 3 propostas sem acordo na mesma rodada e a IA para de negociar aquele jogador ate a proxima.
//  * Pechinchar: 1 vez por jogador e por rodada, no d100: 1-15 o clube se ofende (+10%), 16-60 nada, 61-90 -5%,
//    91-100 -12% (vale para aquela rodada).
//  * Craque de clube da Serie A: reputacao 2 estrelas acima da do clube que compra (C 1, B 2, A 3) pede salario
//    dobrado; 3 ou mais acima, recusa.
//  * Lesionado sai mais barato (10% + 5% por rodada de DM, ate 40%); livre encalhado tambem (a partir da 3a
//    rodada sem clube, 4% por rodada, ate 30%).
//  * Trava contra revenda: quem chega pelo Mercado Aberto so pode ser vendido para a IA depois de 5 rodadas.
//  * Renovacao: o jogador pede de -12% a +15% no salario (pelo momento), alem das luvas.
import { arredondarDinheiro } from './economia'
import { MINIMO_POSICAO, precoCompraDireta } from './mercado'
import type { Arquetipo, Divisao, Posicao } from '../tipos/dominio'

export const REGRAS_NEGOCIACAO = {
  /** Faixas do pedido da IA, em % do Preco Base. */
  faixas: {
    carenciaForte: [200, 250],
    carencia: [150, 200],
    normal: [120, 150],
    sobra: [80, 98],
  } as const,
  /** Elenco ideal por posicao (o mesmo da base da IA): acima disso a posicao sobra. */
  ideal: { GOL: 3, ZAG: 5, LAT: 4, VOL: 4, MEI: 4, ATA: 4 } as Readonly<Record<Posicao, number>>,
  idadeVeterano: 31,
  /** Margem escondida da IA: 4% a 10% abaixo do pedido. */
  margemMinima: 4,
  margemFaixa: 7,
  /** A partir de quanto do pedido a IA faz contraproposta (%). */
  contraproposta: 80,
  tentativasPorRodada: 3,
  /** d100 da pechincha: ate o numero, o fator no pedido (%). */
  pechincha: [
    { ate: 15, fator: 110, texto: 'O clube se ofendeu: o pedido subiu 10% nesta rodada.' },
    { ate: 60, fator: 100, texto: 'Conversa sem efeito: o pedido continua o mesmo.' },
    { ate: 90, fator: 95, texto: 'Boa conversa: o pedido caiu 5% nesta rodada.' },
    { ate: 100, fator: 88, texto: 'Pechincha de mestre: o pedido caiu 12% nesta rodada.' },
  ] as const,
  /** Diferenca de estrelas entre o craque e o clube que compra. */
  salarioDobradoCom: 2,
  recusaCom: 3,
  lesao: { base: 10, porRodada: 5, maximo: 40 },
  encalhado: { aPartirDe: 3, porRodada: 4, maximo: 30 },
  travaRevendaRodadas: 5,
  renovacao: { minimo: -12, maximo: 15 },
} as const

export type SituacaoNaIA = 'carenciaForte' | 'carencia' | 'normal' | 'sobra'

export const NOME_SITUACAO: Readonly<Record<SituacaoNaIA, string>> = {
  carenciaForte: 'último da posição no elenco',
  carencia: 'o melhor da posição no elenco',
  normal: 'peça do elenco',
  sobra: 'sobra no elenco',
}

export const MSG_NEGOCIACAO = {
  soDaIA: 'Proposta e pechincha valem para jogadores de clubes da IA.',
  fechada: 'O clube da IA cansou de negociar este jogador: tente na próxima rodada.',
  jaPechinchou: 'Você já pechinchou este jogador nesta rodada.',
  recusaEstrela: 'O craque não quer jogar nesta divisão: recusou a proposta.',
  ofertaInvalida: 'Proposta inválida.',
  travaRevenda: 'Chegou há pouco pelo Mercado Aberto: só pode ser vendido para a IA depois de 5 rodadas.',
} as const

interface JogadorDoElenco {
  id: string
  posicao: Posicao
  overall: number
  idade: number
}

/** Onde o jogador esta no elenco do clube da IA que vende (o elenco inclui ele). */
export function situacaoNaIA(jogador: JogadorDoElenco, elenco: readonly JogadorDoElenco[]): SituacaoNaIA {
  const mesma = elenco.filter((j) => j.posicao === jogador.posicao).sort((a, b) => b.overall - a.overall || (a.id < b.id ? -1 : 1))
  const minimo = MINIMO_POSICAO[jogador.posicao]
  if (mesma.length - 1 <= minimo) return 'carenciaForte'
  const lugar = mesma.findIndex((j) => j.id === jogador.id)
  if (lugar === 0) return 'carencia'
  if (mesma.length > REGRAS_NEGOCIACAO.ideal[jogador.posicao] && (jogador.idade >= REGRAS_NEGOCIACAO.idadeVeterano || lugar >= minimo)) return 'sobra'
  return 'normal'
}

const limitarMomento = (m: number) => Math.min(112, Math.max(90, Math.round(m)))

/** % do Preco Base que a IA pede: a faixa da situacao, e o momento (90 a 112) decide onde nela. */
export function fatorDoPedido(situacao: SituacaoNaIA, momento: number): number {
  const [de, ate] = REGRAS_NEGOCIACAO.faixas[situacao]
  return de + Math.round(((ate - de) * (limitarMomento(momento) - 90)) / 22)
}

/** Desconto de quem esta no DM (%). */
export function descontoLesao(lesaoRodadas: number): number {
  const r = REGRAS_NEGOCIACAO.lesao
  return lesaoRodadas > 0 ? Math.min(r.maximo, r.base + r.porRodada * lesaoRodadas) : 0
}

/** Desconto do livre encalhado (%). */
export function descontoEncalhado(rodadasLivre: number): number {
  const r = REGRAS_NEGOCIACAO.encalhado
  return rodadasLivre >= r.aPartirDe ? Math.min(r.maximo, r.porRodada * (rodadasLivre - r.aPartirDe + 1)) : 0
}

/** Preco x 3 porcentagens, numa divisao so (a mesma conta inteira de negociacao_aplicar no banco). */
const aplicar = (preco: number, p1: number, p2 = 100, p3 = 100) => Math.max(50_000, Math.round((preco * p1 * p2 * p3) / 50_000_000_000) * 50_000)

export interface EntradaPedido {
  precoBase: number
  situacao: SituacaoNaIA
  momento: number
  lesaoRodadas: number
  /** Fator da pechincha desta rodada (%), ou null. */
  pechincha: number | null
  arquetipo: Arquetipo | null
}

function pedidoBruto(e: EntradaPedido, pechincha: number): number {
  return precoCompraDireta(aplicar(e.precoBase, fatorDoPedido(e.situacao, e.momento), 100 - descontoLesao(e.lesaoRodadas), pechincha), e.arquetipo)
}

/**
 * O piso escondido da IA (auditoria E1): o minimo do pedido sem a pechincha boa. A pechincha baixa o pedido
 * ate esse piso, nunca abaixo, e a IA nunca aceita menos que ele (antes pechincha e minimo somavam ate -22%).
 */
export function pisoDaIA(e: EntradaPedido): number {
  return minimoAceito(pedidoBruto(e, Math.max(e.pechincha ?? 100, 100)), e.momento)
}

/** O pedido do clube da IA (o Negociador paga 95%), nunca abaixo do piso escondido. */
export function pedidoDaIA(e: EntradaPedido): number {
  return Math.max(pedidoBruto(e, e.pechincha ?? 100), pisoDaIA(e))
}

/** O livre sai pelo Preco Base, mais barato se estiver no DM ou encalhado (o Negociador paga 95%). */
export function precoDoLivre(e: { precoBase: number; lesaoRodadas: number; rodadasLivre: number; arquetipo: Arquetipo | null }): number {
  return precoCompraDireta(aplicar(e.precoBase, 100 - descontoLesao(e.lesaoRodadas), 100 - descontoEncalhado(e.rodadasLivre)), e.arquetipo)
}

/** Vender para a IA: 80% do Preco Base, menos o desconto do DM. */
export function vendaParaIA(precoBase: number, lesaoRodadas: number): number {
  return aplicar(precoBase, 80, 100 - descontoLesao(lesaoRodadas))
}

/** A menor proposta que a IA aceita (a margem sai do momento: 4% a 10%). */
export function minimoAceito(pedido: number, momento: number): number {
  const margem = REGRAS_NEGOCIACAO.margemMinima + (limitarMomento(momento) % REGRAS_NEGOCIACAO.margemFaixa)
  return aplicar(pedido, 100 - margem)
}

export type RespostaOferta =
  | { resultado: 'aceita'; valor: number }
  | { resultado: 'contraproposta'; valor: number }
  | { resultado: 'recusa' }
  | { resultado: 'fechada' }

/**
 * Resposta da IA a uma proposta. `tentativas` = propostas sem acordo ja feitas nesta rodada por este clube
 * por este jogador. A contraproposta fica entre a oferta e o pedido, nunca abaixo do minimo: oferecer
 * exatamente ela fecha o negocio.
 */
export function responderOferta(e: { pedido: number; minimo: number; oferta: number; caixa: number; tentativas: number }): RespostaOferta {
  if (e.tentativas >= REGRAS_NEGOCIACAO.tentativasPorRodada) return { resultado: 'fechada' }
  if (e.oferta >= e.minimo) return { resultado: 'aceita', valor: e.oferta }
  if (e.oferta * 100 >= e.pedido * REGRAS_NEGOCIACAO.contraproposta && e.caixa >= e.minimo) {
    return { resultado: 'contraproposta', valor: Math.max(e.minimo, arredondarDinheiro((e.oferta + e.pedido) / 2)) }
  }
  return { resultado: 'recusa' }
}

/** O que o d100 da pechincha faz. */
export function resultadoDaPechincha(dado: number): { fator: number; texto: string } {
  const faixa = REGRAS_NEGOCIACAO.pechincha.find((f) => dado <= f.ate) ?? REGRAS_NEGOCIACAO.pechincha[REGRAS_NEGOCIACAO.pechincha.length - 1]
  return { fator: faixa.fator, texto: faixa.texto }
}

/** Estrelas do clube de tecnico pela divisao (C 1, B 2, A 3). */
export function reputacaoDoClube(divisao: Divisao): number {
  return divisao === 'A' ? 3 : divisao === 'B' ? 2 : 1
}

export type ExigenciaDaEstrela = 'normal' | 'salarioDobrado' | 'recusa'

/** Craque de clube da Serie A da IA olha a reputacao de quem compra. */
export function exigenciaDaEstrela(reputacaoJogador: number, divisaoVendedor: Divisao | null, divisaoComprador: Divisao): ExigenciaDaEstrela {
  if (divisaoVendedor !== 'A') return 'normal'
  const diferenca = reputacaoJogador - reputacaoDoClube(divisaoComprador)
  if (diferenca >= REGRAS_NEGOCIACAO.recusaCom) return 'recusa'
  if (diferenca >= REGRAS_NEGOCIACAO.salarioDobradoCom) return 'salarioDobrado'
  return 'normal'
}

/** Quanto o jogador pede de aumento (ou aceita de reducao) para renovar, em %. */
export function pedidoDeRenovacao(momento: number): number {
  const r = REGRAS_NEGOCIACAO.renovacao
  return r.minimo + Math.round(((r.maximo - r.minimo) * (limitarMomento(momento) - 90)) / 22)
}

/** Salario depois da renovacao, em multiplos de $ 1 mil (minimo $ 10 mil). */
export function salarioDaRenovacao(salario: number, momento: number): number {
  return Math.max(10_000, Math.round((salario * (100 + pedidoDeRenovacao(momento))) / 100 / 1_000) * 1_000)
}

/** O que a IA respondeu, com as propostas sem acordo ja feitas nesta rodada. */
export type ResultadoProposta = RespostaOferta & { tentativas: number }

export interface ResultadoPechincha {
  dado: number
  fator: number
  /** O pedido novo, ja com a pechincha. */
  pedido: number
}

/** As conversas do clube do tecnico com um jogador nesta rodada. */
export interface NegociacaoDoJogador {
  jogadorId: string
  tentativas: number
  pechincha: number | null
  dado: number | null
}

interface JogadorNoMercado extends JogadorDoElenco {
  precoBase: number
  momento?: number
  lesaoRodadas?: number
  rodadasLivre?: number
}

/**
 * Quanto o tecnico paga agora (a mesma conta de negociacao_pedido no banco): livre pelo Preco Base com os
 * descontos do DM e do encalhado; do clube da IA pelo pedido da carencia (`elencoDoVendedor` inclui ele).
 */
export function precoNoMercadoAberto(
  j: JogadorNoMercado,
  elencoDoVendedor: readonly JogadorDoElenco[] | null,
  pechincha: number | null,
  arquetipo: Arquetipo | null,
): number {
  if (!elencoDoVendedor) return precoDoLivre({ precoBase: j.precoBase, lesaoRodadas: j.lesaoRodadas ?? 0, rodadasLivre: j.rodadasLivre ?? 0, arquetipo })
  return pedidoDaIA(entradaDoPedido(j, elencoDoVendedor, pechincha, arquetipo))
}

/** A menor proposta que a IA aceita agora: o minimo do pedido, nunca abaixo do piso escondido. */
export function minimoNoMercadoAberto(j: JogadorNoMercado, elencoDoVendedor: readonly JogadorDoElenco[], pechincha: number | null, arquetipo: Arquetipo | null): number {
  const e = entradaDoPedido(j, elencoDoVendedor, pechincha, arquetipo)
  return Math.max(minimoAceito(pedidoDaIA(e), e.momento), pisoDaIA(e))
}

function entradaDoPedido(j: JogadorNoMercado, elencoDoVendedor: readonly JogadorDoElenco[], pechincha: number | null, arquetipo: Arquetipo | null): EntradaPedido {
  return { precoBase: j.precoBase, situacao: situacaoNaIA(j, elencoDoVendedor), momento: j.momento ?? 100, lesaoRodadas: j.lesaoRodadas ?? 0, pechincha, arquetipo }
}
