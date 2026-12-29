// Economia da temporada (decisoes do dono em 2026-12-16, Secao 4 do CLAUDE.md).
// Tudo e POR RODADA: em turno unico a temporada tem menos rodadas, entao o estadio maximo leva
// mais temporadas. Dinheiro sempre inteiro (Regra R2.6). O motor de rodadas (Marco 5) chama
// processarRodadaFinanceira depois de cada jogo; o banco repete as mesmas contas em SQL
// (processar_financas_rodada) e o teste de banco confere que os dois batem.
import { arredondarDinheiro, INCREMENTO_LANCE } from './economia'
import { MINIMO_POSICAO } from './mercado'
import { NIVEL_MAXIMO_ESTADIO, problemaNaObra, publicoMaximo, type ObraEmAndamento } from './estadio/obras'
import { incrementoMinimoLance, salarioComArquetipo } from './arquetipos'
import { SETORES_ESTADIO, nivelSeguro, type SetorEstadio } from './estadio/comum'
import type { Arquetipo, Divisao, EmprestimoClube, NivelEstadio, PlanoEmprestimo, Posicao, PrecoIngresso, StatusLiga, VersaoEconomia } from '../tipos/dominio'

const M = 1_000_000

/** Cota de TV por rodada disputada (a Serie A recebe o dobro da B, que recebe o dobro da C). */
export const COTA_TV_RODADA: Readonly<Record<Divisao, number>> = { C: 1 * M, B: 2 * M, A: 4 * M }

// ---------------------------------------------------------------- economia 2 (ligas novas)
// Grupo 3 do teste dos amigos (2026-12-29; o dono pediu $ 54M no comeco e "ganhar mais durante o
// campeonato"). Medido na simulacao C -> B -> A de financas.test.ts: com $ 54M o elenco inicial fica perto
// de OVR 63 (era 66 com $ 63M), o caixa da Serie C nunca fica negativo e o estadio maximo continua na 2a
// temporada da Serie A em turno e returno (em turno unico chega na 4a, era na 6a). A cota sobe mais embaixo,
// onde o dinheiro aperta, para o topo nao inflar. As ligas antigas continuam com a economia 1.
export type { VersaoEconomia } from '../tipos/dominio'

/** Ligas criadas a partir de agora (ligas.config.economia = 2). */
export const ECONOMIA_DAS_LIGAS_NOVAS: VersaoEconomia = 2

/** Economia da liga pelo config do banco (sem o campo = 1, as ligas antigas). */
export function economiaDaLiga(config: unknown): VersaoEconomia {
  const o = (config && typeof config === 'object' ? config : {}) as Record<string, unknown>
  return o.economia === 2 ? 2 : 1
}

/** Cota de TV da economia 2: C +30%, B +25%, A +12,5%. */
export const COTA_TV_RODADA_V2: Readonly<Record<Divisao, number>> = { C: 1_300_000, B: 2_500_000, A: 4_500_000 }

/** Cota de TV da divisao pela economia da liga (a do jogo diurno, sem o bonus da iluminacao). */
export function cotaDaDivisao(divisao: Divisao, economia: VersaoEconomia = 1): number {
  return (economia === 2 ? COTA_TV_RODADA_V2 : COTA_TV_RODADA)[divisao]
}

/**
 * Sobra do clube da IA por rodada: 25% da cota de TV da divisao (o resto paga os salarios dele).
 * Revisao de 2026-12-25: antes a IA so tinha o dinheiro que ganhava vendendo aos tecnicos e quase nunca
 * podia comprar quem o tecnico queria vender. O banco repete em processar_financas_rodada.
 */
export function sobraDaIA(divisao: Divisao): number {
  return COTA_TV_RODADA[divisao] / 4
}

/**
 * Auditoria E4 (2026-12-28): a IA guardava metade da cota e chegava a $ 705M na Serie A; agora guarda 25% e
 * para de juntar ao chegar a 30 cotas da divisao (~3 temporadas do que guarda: A $ 120M, B $ 60M, C $ 30M).
 * Quem ja passou do teto (vendas aos tecnicos) nao perde nada. O banco repete em processar_financas_rodada.
 */
export const TETO_DA_IA_EM_COTAS = 30

export function caixaDaIAComSobra(caixa: number, sobra: number, divisao: Divisao): number {
  const teto = COTA_TV_RODADA[divisao] * TETO_DA_IA_EM_COTAS
  return caixa >= teto ? caixa : Math.min(caixa + sobra, teto)
}

/** Bilheteria (so nos jogos em casa) = publico maximo x ocupacao x ingresso. */
export const OCUPACAO_ESTADIO: Readonly<Record<Divisao, number>> = { C: 0.6, B: 0.7, A: 0.8 }
export const PRECO_INGRESSO: Readonly<Record<Divisao, number>> = { C: 30, B: 50, A: 80 }

/**
 * Preco do ingresso (item 26 do teste dos amigos, 2026-12-29; numeros propostos por Claude para o dono
 * conferir): o tecnico escolhe na aba Estadio & Caixa. Popular enche o estadio e anima o elenco (+2 de moral
 * a cada jogo em casa, quando a rodada fecha) mas rende ~12% menos; Caro rende ~5% mais com o time bem e
 * esvazia o estadio na fase ruim (moral abaixo de 50: so metade do publico de sempre, ~30% a menos de renda).
 * O classico continua dobrando a bilheteria. Vale em todas as ligas (o padrao Normal e o de sempre).
 */
export const INGRESSOS: readonly PrecoIngresso[] = ['popular', 'normal', 'caro']
// Fatores em % inteiros: a conta do publico e do preco sai igual no navegador e no banco (financas_bilheteria)
export const INGRESSO: Readonly<Record<PrecoIngresso, { nome: string; precoPct: number; ocupacaoPct: number; ocupacaoNaFaseRuimPct: number; moralEmCasa: number }>> = {
  popular: { nome: 'Popular', precoPct: 70, ocupacaoPct: 125, ocupacaoNaFaseRuimPct: 125, moralEmCasa: 2 },
  normal: { nome: 'Normal', precoPct: 100, ocupacaoPct: 100, ocupacaoNaFaseRuimPct: 100, moralEmCasa: 0 },
  caro: { nome: 'Caro', precoPct: 140, ocupacaoPct: 75, ocupacaoNaFaseRuimPct: 50, moralEmCasa: 0 },
}
/** Ocupacao da divisao em milesimos (60%, 70%, 80%). */
const OCUPACAO_MILESIMOS: Readonly<Record<Divisao, number>> = { C: 600, B: 700, A: 800 }
/** Abaixo desta moral o time esta em fase ruim (o ingresso caro esvazia o estadio). */
export const MORAL_FASE_RUIM = 50

export const MSG_INGRESSO_INVALIDO = 'Preço de ingresso inválido.'

/** Ingresso do clube (qualquer valor estranho vale como o Normal). */
export const ingressoDoClube = (i: unknown): PrecoIngresso => (i === 'popular' || i === 'caro' ? i : 'normal')

/** Iluminacao: jogo noturno sob refletores rende +5% de cota de TV por nivel acima do 1. */
export const BONUS_COTA_NOTURNA_POR_NIVEL = 0.05

/** Premiacao do fim da temporada para 1o, 2o, 3o e 4o de cada divisao. */
export const PREMIACAO: Readonly<Record<Divisao, readonly [number, number, number, number]>> = {
  C: [6 * M, 4 * M, 2 * M, 2 * M],
  B: [12 * M, 8 * M, 5 * M, 3 * M],
  A: [40 * M, 25 * M, 15 * M, 10 * M],
}

/** Custo da obra para CHEGAR ao nivel (indice = nivel de destino, 2 a 5). Total: $ 175M. */
export const CUSTO_OBRA: Readonly<Record<SetorEstadio, readonly number[]>> = {
  arquibancada: [0, 0, 3 * M, 8 * M, 18 * M, 35 * M],
  gramado: [0, 0, 2 * M, 5 * M, 10 * M, 20 * M],
  ct: [0, 0, 2 * M, 5 * M, 10 * M, 20 * M],
  iluminacao: [0, 0, 2 * M, 5 * M, 10 * M, 20 * M],
}

export type { PlanoEmprestimo } from '../tipos/dominio'
export const PLANOS_EMPRESTIMO: readonly PlanoEmprestimo[] = ['curto', 'medio', 'longo']

/** Os 3 planos do Banco: prazo em rodadas e juros totais sobre o valor pego. */
export const PLANO: Readonly<Record<PlanoEmprestimo, { nome: string; parcelas: number; juros: number }>> = {
  curto: { nome: 'Curto', parcelas: 5, juros: 0.05 },
  medio: { nome: 'Médio', parcelas: 10, juros: 0.12 },
  longo: { nome: 'Longo', parcelas: 20, juros: 0.3 },
  // Emprestimo de socorro (item 27, economia 2): so no vermelho, para fugir da venda forcada; juros maiores
  socorro: { nome: 'Socorro', parcelas: 10, juros: 0.2 },
}

/** Limite do emprestimo = 10 rodadas de cota de TV da divisao (20 na economia 2). Um emprestimo por vez. */
export const RODADAS_DE_COTA_NO_LIMITE = 10
export const RODADAS_DE_COTA_NO_LIMITE_V2 = 20
/** Socorro: o valor que tira o clube do vermelho + esta folga (em passos de $ 0,5M). */
export const FOLGA_DO_SOCORRO = 2 * M
export const EMPRESTIMO_MINIMO = 1 * M
export const PASSO_EMPRESTIMO = 500_000

/** No vermelho: juros de atraso por rodada sobre o valor negativo. */
export const JUROS_ATRASO = 0.03
/** Rodadas seguidas no vermelho ate o banco vender um jogador (e de novo a cada 3). */
export const RODADAS_ATE_VENDA_FORCADA = 3
/** O banco adianta esta fracao do Preco Base (e o lance minimo do Leilao da Divida). */
export const FATOR_VENDA_FORCADA = 0.75
/** Sem ninguem para vender (so os 18 e os minimos), a moral cai isto por rodada no vermelho. */
export const QUEDA_MORAL_SEM_VENDA = 5
/** A venda forcada nunca deixa o elenco abaixo disto. */
export const ELENCO_MINIMO_VENDA = 18

export const MSG_FINANCAS = {
  vermelho: 'Caixa no vermelho: sem compras, obras ou empréstimo até sair do vermelho.',
  semDinheiroObra: 'Caixa insuficiente para esta obra.',
  jaTemEmprestimo: 'Já existe um empréstimo em aberto: é um por vez.',
  semEmprestimo: 'Não há empréstimo em aberto.',
  foraDaTemporada: 'O Banco só abre com a temporada em andamento (nunca antes nem durante o Mercado Inicial).',
  valorInvalido: 'Valor inválido para o empréstimo.',
  acimaDoLimite: 'Acima do limite do Banco para a sua divisão.',
  semDinheiroQuitar: 'Caixa insuficiente para quitar o empréstimo agora.',
  socorroSoNoVermelho: 'O empréstimo de socorro é só para quem está no vermelho.',
  socorroNaoExiste: 'O empréstimo de socorro só existe nas ligas novas.',
  acimaDoSocorro: 'Acima do socorro: ele cobre o que falta para sair do vermelho + $ 2M.',
} as const

export type Emprestimo = EmprestimoClube

// ---------------------------------------------------------------- receitas

export function cotaTv(divisao: Divisao, noturno = false, nivelIluminacao = 1, economia: VersaoEconomia = 1): number {
  const base = cotaDaDivisao(divisao, economia)
  if (!noturno) return base
  const bonus = Math.max(0, nivelSeguro(nivelIluminacao) - 1) * BONUS_COTA_NOTURNA_POR_NIVEL
  return Math.round((base * (1 + bonus)) / 1_000) * 1_000
}

/** Ingresso e moral do mandante (sem nada = ingresso Normal, que nao olha a moral). */
export interface IngressoDoJogo {
  ingresso?: PrecoIngresso
  moral?: number
}

/** Ocupacao do estadio em milesimos (nunca passa de 1000 = estadio cheio). */
export function ocupacaoDoEstadio(divisao: Divisao, i: IngressoDoJogo = {}): number {
  const t = INGRESSO[i.ingresso ?? 'normal']
  const fator = (i.moral ?? 70) < MORAL_FASE_RUIM ? t.ocupacaoNaFaseRuimPct : t.ocupacaoPct
  return Math.min(1000, (OCUPACAO_MILESIMOS[divisao] * fator) / 100)
}

export function publicoPagante(divisao: Divisao, nivelArquibancada: number, obra: ObraEmAndamento | null, i: IngressoDoJogo = {}): number {
  return Math.round((publicoMaximo(nivelArquibancada, obra) * ocupacaoDoEstadio(divisao, i)) / 1000)
}

/** Preco do ingresso em $ (o da divisao vezes o preco escolhido). */
export function precoDoIngresso(divisao: Divisao, ingresso: PrecoIngresso = 'normal'): number {
  return Math.round((PRECO_INGRESSO[divisao] * INGRESSO[ingresso].precoPct) / 100)
}

/** Renda de um jogo em casa (arredondada para mil, sempre inteira). */
export function bilheteria(divisao: Divisao, nivelArquibancada: number, obra: ObraEmAndamento | null, i: IngressoDoJogo = {}): number {
  const renda = publicoPagante(divisao, nivelArquibancada, obra, i) * precoDoIngresso(divisao, i.ingresso)
  return Math.round(renda / 1_000) * 1_000
}

/** Premiacao da economia 2: +25% (arredondada a $ 0,5M ou $ 1M). */
export const PREMIACAO_V2: Readonly<Record<Divisao, readonly [number, number, number, number]>> = {
  C: [7.5 * M, 5 * M, 2.5 * M, 2.5 * M],
  B: [15 * M, 10 * M, 6 * M, 4 * M],
  A: [50 * M, 30 * M, 20 * M, 12 * M],
}

/** Premio do fim da temporada pela colocacao final (so do 1o ao 4o). */
export function premiacao(divisao: Divisao, colocacao: number, economia: VersaoEconomia = 1): number {
  const tabela = economia === 2 ? PREMIACAO_V2 : PREMIACAO
  return colocacao >= 1 && colocacao <= 4 ? tabela[divisao][colocacao - 1] : 0
}

// ---------------------------------------------------------------- obras

/** Custo da proxima obra do setor (null = ja esta no nivel maximo). */
export function custoProximaObra(niveis: NivelEstadio, setor: SetorEstadio): number | null {
  const atual = nivelSeguro(niveis[setor])
  if (atual >= NIVEL_MAXIMO_ESTADIO) return null
  return CUSTO_OBRA[setor][atual + 1]
}

/** Quanto falta gastar para deixar os 4 setores no nivel maximo. */
export function custoAteOMaximo(niveis: NivelEstadio): number {
  let total = 0
  for (const setor of SETORES_ESTADIO) {
    for (let n = nivelSeguro(niveis[setor]) + 1; n <= NIVEL_MAXIMO_ESTADIO; n++) total += CUSTO_OBRA[setor][n]
  }
  return total
}

/**
 * Motivo para NAO poder comecar a obra agora (null = pode): as regras do estadio
 * (campeonato rolando, uma por vez, nivel maximo) + caixa fora do vermelho e suficiente.
 */
export function problemaParaComecarObra(
  status: StatusLiga,
  niveis: NivelEstadio,
  obra: ObraEmAndamento | null,
  setor: SetorEstadio,
  caixa: number,
): string | null {
  const regra = problemaNaObra(status, niveis, obra, setor)
  if (regra) return regra
  if (noVermelho(caixa)) return MSG_FINANCAS.vermelho
  const custo = custoProximaObra(niveis, setor)
  if (custo === null || caixa < custo) return MSG_FINANCAS.semDinheiroObra
  return null
}

// ---------------------------------------------------------------- banco

export function noVermelho(caixa: number): boolean {
  return caixa < 0
}

export function limiteEmprestimo(divisao: Divisao, economia: VersaoEconomia = 1): number {
  return cotaDaDivisao(divisao, economia) * (economia === 2 ? RODADAS_DE_COTA_NO_LIMITE_V2 : RODADAS_DE_COTA_NO_LIMITE)
}

/** Socorro: cobre o que falta para sair do vermelho + $ 2M, em passos de $ 0,5M (0 = fora do vermelho). */
export function limiteSocorro(caixa: number): number {
  if (!noVermelho(caixa)) return 0
  return Math.ceil((-caixa + FOLGA_DO_SOCORRO) / PASSO_EMPRESTIMO) * PASSO_EMPRESTIMO
}

/** Valores que o Banco oferece (de $ 1M ate o limite, de $ 0,5M em $ 0,5M). */
export function valoresEmprestimo(divisao: Divisao, economia: VersaoEconomia = 1): number[] {
  const valores: number[] = []
  for (let v = EMPRESTIMO_MINIMO; v <= limiteEmprestimo(divisao, economia); v += PASSO_EMPRESTIMO) valores.push(v)
  return valores
}

/** Monta o contrato: total com juros (arredondado) e parcela fixa (a ultima fecha a conta). */
export function simularEmprestimo(valor: number, plano: PlanoEmprestimo): Emprestimo {
  const { parcelas, juros } = PLANO[plano]
  const total = arredondarDinheiro(valor * (1 + juros))
  const parcela = Math.ceil(total / parcelas / 1_000) * 1_000
  return { plano, valor, total, parcela, parcelasRestantes: parcelas, saldo: total }
}

/** Motivo para NAO poder pegar o emprestimo (null = pode). */
export function problemaNoEmprestimo(opcoes: {
  temporadaEmAndamento: boolean
  caixa: number
  divisao: Divisao
  emprestimo: Emprestimo | null
  valor: number
  /** Sem plano = um dos 3 planos normais. */
  plano?: PlanoEmprestimo
  economia?: VersaoEconomia
}): string | null {
  const socorro = opcoes.plano === 'socorro'
  if (!opcoes.temporadaEmAndamento) return MSG_FINANCAS.foraDaTemporada
  if (socorro && opcoes.economia !== 2) return MSG_FINANCAS.socorroNaoExiste
  if (socorro && !noVermelho(opcoes.caixa)) return MSG_FINANCAS.socorroSoNoVermelho
  if (!socorro && noVermelho(opcoes.caixa)) return MSG_FINANCAS.vermelho
  if (opcoes.emprestimo) return MSG_FINANCAS.jaTemEmprestimo
  if (!Number.isInteger(opcoes.valor) || opcoes.valor < EMPRESTIMO_MINIMO || opcoes.valor % PASSO_EMPRESTIMO !== 0) {
    return MSG_FINANCAS.valorInvalido
  }
  if (socorro) return opcoes.valor > limiteSocorro(opcoes.caixa) ? MSG_FINANCAS.acimaDoSocorro : null
  if (opcoes.valor > limiteEmprestimo(opcoes.divisao, opcoes.economia)) return MSG_FINANCAS.acimaDoLimite
  return null
}

/** Paga uma parcela (a ultima e o que sobrou do saldo). */
export function pagarParcela(e: Emprestimo): { pago: number; emprestimo: Emprestimo | null } {
  const pago = e.parcelasRestantes <= 1 ? e.saldo : Math.min(e.parcela, e.saldo)
  const saldo = e.saldo - pago
  const parcelasRestantes = e.parcelasRestantes - 1
  return { pago, emprestimo: saldo <= 0 || parcelasRestantes <= 0 ? null : { ...e, saldo, parcelasRestantes } }
}

// ---------------------------------------------------------------- vermelho e venda forcada

export interface JogadorDoElenco {
  id: string
  nome: string
  posicao: Posicao
  precoBase: number
}

/**
 * Quem o banco leva ao Leilao da Divida quando o caixa fica 3 rodadas seguidas no vermelho: o mais caro que nao
 * quebra os minimos por posicao nem deixa o elenco abaixo de 18. Null = ninguem pode sair.
 */
export function jogadorParaVendaForcada(elenco: readonly JogadorDoElenco[]): JogadorDoElenco | null {
  if (elenco.length <= ELENCO_MINIMO_VENDA) return null
  const porPosicao = new Map<Posicao, number>()
  for (const j of elenco) porPosicao.set(j.posicao, (porPosicao.get(j.posicao) ?? 0) + 1)
  let escolhido: JogadorDoElenco | null = null
  for (const j of elenco) {
    if ((porPosicao.get(j.posicao) ?? 0) <= MINIMO_POSICAO[j.posicao]) continue
    // Mais caro primeiro; no empate, o id decide (mesmo resultado no navegador e no banco)
    if (!escolhido || j.precoBase > escolhido.precoBase || (j.precoBase === escolhido.precoBase && j.id < escolhido.id)) escolhido = j
  }
  return escolhido
}

export function valorVendaForcada(precoBase: number): number {
  return arredondarDinheiro(precoBase * FATOR_VENDA_FORCADA)
}

// ---------------------------------------------------------------- leilao da divida
// Decisao do dono em 2026-12-16: o jogador da venda forcada vai a leilao ENTRE OS AMIGOS.
// O banco adianta 75% do Preco Base ao clube endividado na hora; o leilao fica aberto ate a
// proxima rodada; o maior lance leva e o que passar dos 75% tambem vai para o clube endividado.
// Sem lances (ou se o vencedor nao tiver mais o dinheiro): o jogador fica livre no mercado.

/** Lance minimo do Leilao da Divida: o mesmo valor que o banco adiantou (75% do Preco Base). */
export function precoMinimoLeilaoDivida(precoBase: number): number {
  return valorVendaForcada(precoBase)
}

export const MSG_LEILAO_DIVIDA = {
  naoEncontrado: 'Leilão não encontrado.',
  soTecnico: 'Só o técnico do clube dá lance.',
  encerrado: 'Este leilão da dívida já terminou.',
  vendedor: 'O clube endividado não pode dar lance no próprio jogador.',
  foraDaTemporada: 'O leilão da dívida só corre com a temporada em andamento (ou entre as temporadas).',
  vermelho: 'Caixa no vermelho: sem lances até sair do vermelho.',
  jaLidera: 'Você já tem o maior lance.',
  abaixoDoMinimo: 'Lance abaixo do mínimo.',
  valorInvalido: 'O lance precisa ser em múltiplos de $ 50 mil.',
  semCaixa: 'Caixa insuficiente para este lance.',
} as const

export interface LeilaoDivida {
  vendedorId: string
  precoMinimo: number
  /** 0 = ninguem deu lance ainda. */
  lanceAtual: number
  liderClubeId: string | null
  aberto: boolean
}

/** Menor lance aceito agora: o minimo (sem lances) ou o lance atual + incremento do tecnico. */
export function lanceMinimoDivida(l: LeilaoDivida, arquetipo: Arquetipo | null): number {
  return l.liderClubeId === null ? l.precoMinimo : l.lanceAtual + incrementoMinimoLance(INCREMENTO_LANCE, arquetipo)
}

/** Por que este clube nao pode dar este lance (null = pode). */
export function problemaNoLanceDivida(p: {
  leilao: LeilaoDivida
  clubeId: string
  arquetipo: Arquetipo | null
  temporadaEmAndamento: boolean
  caixa: number
  valor: number
}): string | null {
  const { leilao, clubeId, valor } = p
  if (!leilao.aberto) return MSG_LEILAO_DIVIDA.encerrado
  if (!p.temporadaEmAndamento) return MSG_LEILAO_DIVIDA.foraDaTemporada
  if (clubeId === leilao.vendedorId) return MSG_LEILAO_DIVIDA.vendedor
  if (noVermelho(p.caixa)) return MSG_LEILAO_DIVIDA.vermelho
  if (leilao.liderClubeId === clubeId) return MSG_LEILAO_DIVIDA.jaLidera
  if (!Number.isInteger(valor) || valor % 50_000 !== 0) return MSG_LEILAO_DIVIDA.valorInvalido
  if (valor < lanceMinimoDivida(leilao, p.arquetipo)) return MSG_LEILAO_DIVIDA.abaixoDoMinimo
  if (valor > p.caixa) return MSG_LEILAO_DIVIDA.semCaixa
  return null
}

export type FimLeilaoDivida =
  | { resultado: 'vendido'; compradorId: string; pagoPeloComprador: number; diferencaParaVendedor: number }
  | { resultado: 'livre' }

/**
 * Fecha o leilao na rodada seguinte: o lider paga o lance e o clube endividado recebe o que passou
 * do minimo (o minimo o banco ja tinha adiantado). Sem lider, ou se o lider nao tem mais o
 * dinheiro, o jogador fica livre no mercado.
 */
export function resolverLeilaoDivida(l: LeilaoDivida, caixaDoLider: number): FimLeilaoDivida {
  if (l.liderClubeId === null || l.lanceAtual <= 0 || caixaDoLider < l.lanceAtual) return { resultado: 'livre' }
  return {
    resultado: 'vendido',
    compradorId: l.liderClubeId,
    pagoPeloComprador: l.lanceAtual,
    diferencaParaVendedor: Math.max(0, l.lanceAtual - l.precoMinimo),
  }
}

// ---------------------------------------------------------------- a rodada

/** Folha da rodada: soma dos salarios do elenco (o Negociador paga 10% menos no total). */
export function folhaSalarial(salarios: readonly number[], arquetipo: Arquetipo | null): number {
  return salarioComArquetipo(salarios.reduce((a, b) => a + b, 0), arquetipo)
}

export type TipoLancamento = 'cota_tv' | 'bilheteria' | 'premiacao' | 'salarios' | 'viagem' | 'ritual' | 'parcela' | 'juros' | 'venda_forcada'

export interface Lancamento {
  tipo: TipoLancamento
  descricao: string
  /** Positivo = entrada, negativo = saida. */
  valor: number
}

export interface SituacaoFinanceira {
  caixa: number
  moral: number
  emprestimo: Emprestimo | null
  rodadasNoVermelho: number
}

export interface DadosDaRodada {
  divisao: Divisao
  emCasa: boolean
  noturno: boolean
  niveis: NivelEstadio
  obra: ObraEmAndamento | null
  /** Folha da rodada ja com o bonus do Negociador. */
  folhaSalarial: number
  elenco: readonly JogadorDoElenco[]
  /** Classico (rivalidade): a bilheteria dobra (Secao 6). */
  classico?: boolean
  /** Viagem e Bicho Dobrado da rodada (custosDoPreJogo), ja com o valor positivo a pagar. */
  custosPreJogo?: ReadonlyArray<{ tipo: 'viagem' | 'ritual'; descricao: string; valor: number }>
  /** Economia da liga (sem nada = 1, as ligas antigas). */
  economia?: VersaoEconomia
  /** Preco do ingresso do clube nos jogos em casa (sem nada = Normal). */
  ingresso?: PrecoIngresso
}

export interface ResultadoRodada {
  situacao: SituacaoFinanceira
  lancamentos: Lancamento[]
  /** Jogador que o banco tirou do elenco nesta rodada (vai ao Leilao da Divida). */
  vendido: JogadorDoElenco | null
}

/** Classico em casa: a bilheteria dobra. */
export const FATOR_BILHETERIA_CLASSICO = 2

/**
 * Fecha as contas de uma rodada: + cota de TV, + bilheteria (em casa), - salarios, - parcela.
 * Se o caixa terminar negativo: - juros de atraso e, a cada 3 rodadas seguidas, venda forcada
 * (ou queda de moral quando ninguem pode sair). Saindo do vermelho, a contagem zera.
 */
export function processarRodadaFinanceira(s: SituacaoFinanceira, d: DadosDaRodada): ResultadoRodada {
  const lancamentos: Lancamento[] = []
  let caixa = s.caixa
  let moral = s.moral
  let emprestimo = s.emprestimo
  let vendido: JogadorDoElenco | null = null
  const lancar = (l: Lancamento) => {
    if (l.valor === 0) return
    lancamentos.push(l)
    caixa += l.valor
  }
  lancar({ tipo: 'cota_tv', descricao: d.noturno ? 'Cota de TV (jogo noturno)' : 'Cota de TV', valor: cotaTv(d.divisao, d.noturno, d.niveis.iluminacao, d.economia) })
  if (d.emCasa) {
    const renda = bilheteria(d.divisao, d.niveis.arquibancada, d.obra, { ingresso: d.ingresso, moral: s.moral }) * (d.classico ? FATOR_BILHETERIA_CLASSICO : 1)
    lancar({ tipo: 'bilheteria', descricao: d.classico ? 'Bilheteria (clássico)' : 'Bilheteria', valor: renda })
    // Ingresso popular: estadio cheio anima o elenco
    moral = Math.min(100, moral + INGRESSO[d.ingresso ?? 'normal'].moralEmCasa)
  }
  lancar({ tipo: 'salarios', descricao: 'Salários da rodada', valor: -d.folhaSalarial })
  for (const c of d.custosPreJogo ?? []) lancar({ tipo: c.tipo, descricao: c.descricao, valor: -c.valor })
  if (emprestimo) {
    const total = PLANO[emprestimo.plano].parcelas
    const numero = total - emprestimo.parcelasRestantes + 1
    const r = pagarParcela(emprestimo)
    lancar({ tipo: 'parcela', descricao: `Parcela ${numero}/${total} do empréstimo`, valor: -r.pago })
    emprestimo = r.emprestimo
  }
  let rodadasNoVermelho = 0
  if (noVermelho(caixa)) {
    lancar({ tipo: 'juros', descricao: 'Juros de atraso (3%)', valor: -Math.ceil((-caixa * JUROS_ATRASO) / 1_000) * 1_000 })
    rodadasNoVermelho = s.rodadasNoVermelho + 1
    const vendivel = jogadorParaVendaForcada(d.elenco)
    if (!vendivel) {
      moral = Math.max(0, moral - QUEDA_MORAL_SEM_VENDA)
    } else if (rodadasNoVermelho % RODADAS_ATE_VENDA_FORCADA === 0) {
      vendido = vendivel
      lancar({ tipo: 'venda_forcada', descricao: `Venda forçada pelo banco (vai a leilão): ${vendivel.nome}`, valor: valorVendaForcada(vendivel.precoBase) })
      if (!noVermelho(caixa)) rodadasNoVermelho = 0
    }
  }
  return { situacao: { caixa, moral, emprestimo, rodadasNoVermelho }, lancamentos, vendido }
}

/** Rodadas no vermelho que faltam para o banco vender alguem (0 = fora do vermelho). */
export function rodadasAteVendaForcada(rodadasNoVermelho: number): number {
  if (rodadasNoVermelho <= 0) return 0
  return RODADAS_ATE_VENDA_FORCADA - (rodadasNoVermelho % RODADAS_ATE_VENDA_FORCADA)
}

// ---------------------------------------------------------------- telas

export interface PrevisaoRodada {
  cota: number
  bilheteria: number
  salarios: number
  parcela: number
  /** Saldo de uma rodada em casa e de uma fora (sem obras, premios nem vendas). */
  saldoEmCasa: number
  saldoFora: number
}

/** O que entra e sai numa rodada comum, para o tecnico planejar obras e emprestimos. */
export function previsaoDaRodada(
  divisao: Divisao,
  niveis: NivelEstadio,
  obra: ObraEmAndamento | null,
  folha: number,
  emprestimo: Emprestimo | null,
  economia: VersaoEconomia = 1,
  ingresso: IngressoDoJogo = {},
): PrevisaoRodada {
  const cota = cotaTv(divisao, false, 1, economia)
  const renda = bilheteria(divisao, niveis.arquibancada, obra, ingresso)
  const parcela = emprestimo ? Math.min(emprestimo.parcela, emprestimo.saldo) : 0
  const saldoFora = cota - folha - parcela
  return { cota, bilheteria: renda, salarios: folha, parcela, saldoEmCasa: saldoFora + renda, saldoFora }
}

/** Grupos do extrato da temporada, na ordem em que aparecem na tela. */
const GRUPOS_EXTRATO: ReadonlyArray<{ rotulo: string; tipos: readonly string[] }> = [
  { rotulo: 'Orçamento inicial da diretoria', tipos: ['orcamento_inicial'] },
  { rotulo: 'Mercado (compras e vendas)', tipos: ['compra', 'venda', 'leilao', 'multa_rescisoria', 'troca', 'luvas'] },
  { rotulo: 'Cota de TV', tipos: ['cota_tv'] },
  { rotulo: 'Bilheteria', tipos: ['bilheteria'] },
  { rotulo: 'Premiação', tipos: ['premiacao'] },
  { rotulo: 'Salários', tipos: ['salarios'] },
  { rotulo: 'Obras do estádio', tipos: ['estadio'] },
  { rotulo: 'Empréstimos recebidos', tipos: ['emprestimo'] },
  { rotulo: 'Parcelas e quitação', tipos: ['parcela', 'quitacao'] },
  { rotulo: 'Juros de atraso', tipos: ['juros'] },
  { rotulo: 'Vendas forçadas pelo banco', tipos: ['venda_forcada'] },
  { rotulo: 'Viagens e rituais', tipos: ['viagem', 'ritual'] },
  { rotulo: 'Peneira da Base', tipos: ['peneira'] },
  { rotulo: 'Outros', tipos: ['outros'] },
]

/** Soma o extrato por grupo (so os grupos com movimento). Tipo desconhecido cai em "Outros". */
export function resumoDoExtrato(linhas: ReadonlyArray<{ tipo: string; valor: number }>): Array<{ rotulo: string; valor: number }> {
  const somas = new Map<string, number>()
  for (const l of linhas) {
    const grupo = GRUPOS_EXTRATO.find((g) => g.tipos.includes(l.tipo)) ?? GRUPOS_EXTRATO[GRUPOS_EXTRATO.length - 1]
    somas.set(grupo.rotulo, (somas.get(grupo.rotulo) ?? 0) + l.valor)
  }
  return GRUPOS_EXTRATO.filter((g) => somas.has(g.rotulo)).map((g) => ({ rotulo: g.rotulo, valor: somas.get(g.rotulo) ?? 0 }))
}
