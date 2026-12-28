// Mercado durante e entre temporadas (Marco 6, proposta de Claude para o dono conferir; Secao 5 da
// constituicao). O banco faz as MESMAS contas (supabase_schema.sql, secao 11l) e o modo local repete
// em src/dados/mercadoAbertoLocal.ts.
//  * Janela: com a temporada em andamento ou entre temporadas; fecha enquanto a bola rola (rodada
//    comecada com jogo de tecnico ainda aberto).
//  * Livres: Preco Base (o Negociador paga 95%). Jogador no Leilao da Divida so sai pelo leilao.
//  * Clube da IA vende pelo pedido da carencia, com proposta e pechincha (lib/negociacao.ts, Fase 2),
//    se continuar com 18 e os minimos.
//  * Vender para a IA: 80% do Preco Base (menos o desconto do DM); compra o clube da IA da mesma divisao com menos jogadores
//    na posicao (que tenha caixa). Quem vende continua com 18 e os minimos.
//  * Multa rescisoria: 2,5x o valor de mercado, a vista, para tirar o jogador de um amigo. O dono
//    protege o jogador renovando o contrato (luvas e o salario pelo momento, lib/negociacao) ate o fim da temporada; quem chega pela
//    multa tambem fica protegido na temporada. O elenco do amigo nunca fica abaixo de 18 e dos minimos.
//  * Trocas diretas: jogadores + dinheiro entre amigos (ate 5 de cada lado); o outro aceita ou recusa.
//  * Peneira da Base: 1 vez por temporada; o investimento abre 3 cartas de jovens (17 a 19 anos) e o
//    tecnico escolhe 1 para subir ao elenco.
import { arredondarDinheiro, multaRescisoria } from './economia'
import { precificarGaroto, type Precificado } from './precoJogador'
import { gerarNome } from './jogadores'
import { MINIMO_POSICAO } from './mercado'
import { criarRng, hashSeed } from './prng'
import { sortearTracos } from './tracos'
import type { Divisao, Posicao, TracoRPG } from '../tipos/dominio'

export const REGRAS_MERCADO_ABERTO = {
  /** Vender para a IA (o desconto do DM sai em lib/negociacao: vendaParaIA). O pedido da IA e o salario da
   *  renovacao sairam daqui na Fase 2 (2026-12-27): agora dependem da carencia e do momento (lib/negociacao). */
  fatorVendaIA: 0.8,
  /** Luvas pagas na hora ao renovar (fracao do valor de mercado; revisao de 2026-12-25: antes so o salario subia e proteger o craque da multa de 2,5x saia barato). */
  luvasRenovacao: 0.2,
  elencoMinimo: 18,
  maxJogadoresNaTroca: 5,
  maxDinheiroNaTroca: 200_000_000,
  /** O dinheiro da troca vai ate 2,5x o Preco Base dos jogadores envolvidos (auditoria E5: antes $ 200M por qualquer
   *  jogador abria espaco para um amigo passar dinheiro ao outro). */
  dinheiroPorValorNaTroca: 2.5,
  maxPropostasPendentes: 3,
} as const

export type NivelPeneira = 'basica' | 'boa' | 'elite'

/** Faixas da Peneira: quanto mais investe, melhores os garotos (OVR e quanto ainda crescem). */
export const NIVEIS_PENEIRA: Readonly<Record<NivelPeneira, { nome: string; custo: number; ovr: readonly [number, number]; crescimento: readonly [number, number] }>> = {
  basica: { nome: 'Peneira de bairro', custo: 500_000, ovr: [46, 54], crescimento: [10, 18] },
  boa: { nome: 'Peneira regional', custo: 1_500_000, ovr: [50, 58], crescimento: [12, 22] },
  elite: { nome: 'Peneira com olheiros', custo: 4_000_000, ovr: [54, 62], crescimento: [14, 26] },
}
export const LISTA_NIVEIS_PENEIRA: readonly NivelPeneira[] = ['basica', 'boa', 'elite']

export const MSG_MERCADO_ABERTO = {
  fechado: 'O Mercado fecha enquanto a bola rola: volte quando a rodada terminar.',
  semTemporada: 'O Mercado durante a temporada abre depois do Mercado Inicial.',
  soTecnico: 'Só técnicos com clube compram e vendem.',
  noVermelho: 'Caixa no vermelho: o banco não deixa comprar.',
  semCaixa: 'Caixa insuficiente.',
  naoDisponivel: 'Este jogador não está à venda aqui.',
  noLeilaoDivida: 'Este jogador está no Leilão da Dívida: só sai por lá.',
  iaFicariaIncompleta: 'O clube da IA não vende: ficaria abaixo de 18 ou sem o mínimo da posição.',
  elencoFicariaIncompleto: 'Seu elenco ficaria abaixo de 18 ou sem o mínimo da posição.',
  rivalFicariaIncompleto: 'O elenco dele ficaria abaixo de 18 ou sem o mínimo da posição.',
  naoESeu: 'Este jogador não é do seu clube.',
  nenhumaIA: 'Nenhum clube da IA da sua divisão tem caixa para essa compra agora.',
  protegido: 'Contrato renovado: este jogador está protegido da multa até o fim da temporada.',
  jaProtegido: 'Este contrato já foi renovado nesta temporada.',
  multaSoDeAmigo: 'A multa rescisória vale para jogadores de outros técnicos.',
  trocaInvalida: 'Troca inválida: confira os jogadores e o dinheiro.',
  trocaDinheiroDemais: 'O dinheiro da troca vai até 2,5x o valor dos jogadores envolvidos.',
  trocaSoEntreAmigos: 'Trocas diretas são entre técnicos.',
  propostasDemais: 'Você já tem 3 propostas esperando resposta.',
  propostaNaoExiste: 'Esta proposta não está mais esperando resposta.',
  trocaMudou: 'Algum jogador da proposta mudou de clube: a troca não vale mais.',
  semCaixaTroca: 'Quem paga a troca não tem caixa para ela.',
  peneiraFeita: 'A Peneira da Base já foi feita nesta temporada.',
  naCopa: 'Na Copa Relâmpago não há renovação de contrato nem Peneira da Base.',
  peneiraNaoAberta: 'Abra a Peneira da Base antes de escolher.',
  peneiraEscolhida: 'O garoto da Peneira desta temporada já subiu.',
  nivelInvalido: 'Escolha um tipo de peneira.',
} as const

export function valorDaMulta(valorMercado: number): number {
  return multaRescisoria(valorMercado)
}

/** Luvas da renovacao, pagas a vista (arredondadas a $ 50 mil, como a multa). */
export function luvasDaRenovacao(valorMercado: number): number {
  return arredondarDinheiro(valorMercado * REGRAS_MERCADO_ABERTO.luvasRenovacao)
}

/** O elenco continua com 18 e os minimos por posicao depois de sair e entrar quem esta na lista. */
export function elencoContinuaCompleto(posicoes: readonly Posicao[], saem: readonly Posicao[], entram: readonly Posicao[] = []): boolean {
  const depois = [...posicoes]
  for (const p of saem) {
    const i = depois.indexOf(p)
    if (i < 0) return false
    depois.splice(i, 1)
  }
  depois.push(...entram)
  if (depois.length < REGRAS_MERCADO_ABERTO.elencoMinimo) return false
  return (Object.entries(MINIMO_POSICAO) as Array<[Posicao, number]>).every(([p, m]) => depois.filter((x) => x === p).length >= m)
}

/** Quem compra o jogador que o tecnico vende: o clube da IA da divisao com menos gente na posicao. */
export function compradorIA(
  clubes: ReadonlyArray<{ id: string; divisao: Divisao; caixa: number; posicoes: readonly Posicao[] }>,
  divisao: Divisao,
  posicao: Posicao,
  preco: number,
): string | null {
  const candidatos = clubes
    .filter((c) => c.divisao === divisao && c.caixa >= preco)
    .sort((a, b) => a.posicoes.filter((p) => p === posicao).length - b.posicoes.filter((p) => p === posicao).length || a.posicoes.length - b.posicoes.length || (a.id < b.id ? -1 : 1))
  return candidatos[0]?.id ?? null
}

export interface CartaPeneira {
  nome: string
  posicao: Posicao
  idade: number
  overall: number
  potencial: number
  tracos: TracoRPG[]
}

const POSICOES_PENEIRA: readonly Posicao[] = ['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'ATA']

/** As 3 cartas da Peneira (modo local; o banco sorteia as dele em `peneira_abrir`). */
export function cartasDaPeneira(seedLiga: number, temporada: number, clubeId: string, nivel: NivelPeneira): CartaPeneira[] {
  const n = NIVEIS_PENEIRA[nivel]
  return [0, 1, 2].map((i) => {
    const rng = criarRng(hashSeed(seedLiga, 'peneira', temporada, clubeId, i))
    const overall = rng.inteiro(n.ovr[0], n.ovr[1])
    const idade = rng.inteiro(17, 19)
    return {
      nome: gerarNome(rng),
      posicao: rng.escolher(POSICOES_PENEIRA),
      idade,
      overall,
      potencial: Math.min(92, overall + rng.inteiro(n.crescimento[0], n.crescimento[1])),
      tracos: sortearTracos(rng, idade),
    }
  })
}

/** Preco e salario do garoto que sobe da base (lib/precoJogador: idade e vitrine do clube, fama neutra). */
export function contratoDaBase(overall: number, idade: number, divisao: Divisao | null): Precificado {
  return precificarGaroto(overall, idade, divisao)
}

export interface PropostaTroca {
  id: string
  ligaId: string
  deClubeId: string
  paraClubeId: string
  oferecidos: string[]
  pedidos: string[]
  /** Positivo: quem propoe paga; negativo: quem propoe recebe. */
  dinheiro: number
  status: 'pendente' | 'aceita' | 'recusada' | 'cancelada'
  criadaEm: string
}

/** Forma valida de uma proposta (o banco confere igual em `troca_propor`). */
/** Teto do dinheiro numa troca: 2,5x o Preco Base dos jogadores envolvidos (nunca acima de $ 200M). */
export function dinheiroMaximoNaTroca(valorDosJogadores: number): number {
  return Math.min(REGRAS_MERCADO_ABERTO.maxDinheiroNaTroca, Math.floor(valorDosJogadores * REGRAS_MERCADO_ABERTO.dinheiroPorValorNaTroca))
}

export function trocaValida(oferecidos: readonly string[], pedidos: readonly string[], dinheiro: number, valorDosJogadores = Infinity): boolean {
  const max = REGRAS_MERCADO_ABERTO.maxJogadoresNaTroca
  if (oferecidos.length > max || pedidos.length > max) return false
  if (new Set([...oferecidos, ...pedidos]).size !== oferecidos.length + pedidos.length) return false
  if (!Number.isInteger(dinheiro) || Math.abs(dinheiro) > dinheiroMaximoNaTroca(valorDosJogadores)) return false
  // Precisa de pelo menos um jogador (troca so de dinheiro nao existe)
  return oferecidos.length + pedidos.length > 0
}

export interface PeneiraDoClube {
  temporada: number
  nivel: NivelPeneira
  investimento: number
  cartas: CartaPeneira[]
  escolhida: number | null
}
