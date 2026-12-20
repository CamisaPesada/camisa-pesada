// Arquetipos do Tecnico (Secao 3, item 3 do CLAUDE.md; numeros aprovados pelo dono em 2026-12-15).
// Fonte unica dos numeros e dos textos: as cartas da Forja (contratos), o Manual do Cartola e,
// nos proximos marcos, o mercado, a prancheta e a partida leem daqui. A escolha e definitiva.
import type { Arquetipo } from '../tipos/dominio'

export const LISTA_ARQUETIPOS: readonly Arquetipo[] = ['estrategista', 'negociador', 'paizao', 'olheiro']

/** Bonus em numeros (cada um vale "mais ou menos um bom reforco por temporada"). */
export const BONUS_ARQUETIPO = {
  /** Estrategista: o treino do Plano A (estilo da casa, planoDeJogo.ts) sobe este tanto mais rapido por rodada. */
  ritmoEntrosamento: 2,
  /** Negociador: fracao do salario que ele paga (10% menor). */
  fatorSalario: 0.9,
  /** Negociador: fracao do Preco Base na compra direta (so ele interessado). */
  fatorCompraDireta: 0.95,
  /** Negociador: incremento minimo do lance dele no leilao (os outros usam $ 0,5M). */
  incrementoLance: 250_000,
  /** Paizao: fracao da queda de moral depois de uma derrota. */
  fatorQuedaMoral: 0.5,
  /** Paizao: rodadas a menos de recuperacao em lesao leve. */
  rodadasMenosLesaoLeve: 1,
  /** Quem nao e Olheiro descobre os tracos dos proprios jogadores depois destes jogos. */
  jogosParaDescobrirTracos: 3,
} as const

export interface InfoArquetipo {
  nome: string
  /** Frase do tecnico no contrato. */
  lema: string
  /** Bonus escritos como clausulas do contrato. */
  clausulas: string[]
  /** Texto curto do bonus (Sede e Cerimonia). */
  resumo: string
  /** Quando o bonus comeca a valer no jogo. */
  vale: string
  jaVale: boolean
  /** Cor do nome no contrato (sobre o papel, que tem a mesma cor no Dia e na Noite). */
  cor: string
  /** Fundo do retrato 3x4. */
  fundo: string
  /** O que o Eurico diz na Cerimonia de Fundacao. */
  falaEurico: string
}

const reais = (valor: number) => `$ ${(valor / 1_000_000).toFixed(2).replace('.', ',')}M`
const porcento = (fator: number) => `${Math.round((1 - fator) * 100)}%`

export const INFO_ARQUETIPO: Record<Arquetipo, InfoArquetipo> = {
  estrategista: {
    nome: 'O Estrategista',
    lema: 'Jogo se ganha na prancheta.',
    clausulas: [`O time aprende o estilo e a formação do Plano A ${BONUS_ARQUETIPO.ritmoEntrosamento}x mais rápido a cada rodada (o estilo da casa).`],
    resumo: `Treino tático ${BONUS_ARQUETIPO.ritmoEntrosamento}x mais rápido`,
    vale: 'Já vale: a cada rodada',
    jaVale: true,
    cor: '#22386e',
    fundo: '#d4e0f4',
    falaEurico: 'quero ver esse time jogando por música!',
  },
  negociador: {
    nome: 'O Negociador',
    lema: 'Todo craque tem seu preço.',
    clausulas: [
      `Folha salarial ${porcento(BONUS_ARQUETIPO.fatorSalario)} menor.`,
      `Compra sem disputa sai por ${Math.round(BONUS_ARQUETIPO.fatorCompraDireta * 100)}% do preço base.`,
      `No leilão, pode cobrir com +${reais(BONUS_ARQUETIPO.incrementoLance)}.`,
    ],
    resumo: `Salários ${porcento(BONUS_ARQUETIPO.fatorSalario)} menores e compras mais baratas`,
    vale: 'Já vale: Leilão e mercado',
    jaVale: true,
    cor: '#7a5208',
    fundo: '#f2e0a8',
    falaEurico: 'o tesoureiro já está sorrindo!',
  },
  paizao: {
    nome: 'O Paizão',
    lema: 'Aqui ninguém fica pra trás.',
    clausulas: [
      'Depois de uma derrota, a moral do elenco cai só a metade.',
      `Lesão leve recupera ${BONUS_ARQUETIPO.rodadasMenosLesaoLeve} rodada antes.`,
    ],
    resumo: 'Moral firme nas derrotas e lesão leve curta',
    vale: 'Já vale: depois de cada derrota',
    jaVale: true,
    cor: '#185a2e',
    fundo: '#d0ecd6',
    falaEurico: 'esse vestiário vai ser uma família!',
  },
  olheiro: {
    nome: 'O Olheiro',
    lema: 'Eu vi esse menino antes de todo mundo.',
    clausulas: [
      'Vê na hora os Traços RPG de todo o mercado e dos rivais.',
      'Vê Potencial, Regularidade, Jogos Grandes e Propensão a Lesão.',
    ],
    resumo: 'Vê os traços e o potencial escondido',
    vale: 'Já vale',
    jaVale: true,
    cor: '#86201c',
    fundo: '#f4d6d0',
    falaEurico: 'nenhum craque escondido escapa de você!',
  },
}

/** O Olheiro ve os Tracos RPG e os atributos ocultos de todos os jogadores. */
export function veOcultos(arquetipo: Arquetipo | null): boolean {
  return arquetipo === 'olheiro'
}

/** Salario por rodada depois do bonus do Negociador (dinheiro sempre inteiro). */
export function salarioComArquetipo(salario: number, arquetipo: Arquetipo | null): number {
  return arquetipo === 'negociador' ? Math.round(salario * BONUS_ARQUETIPO.fatorSalario) : salario
}

/** Preco da compra direta (1 interessado) depois do bonus do Negociador. */
export function precoCompraDireta(precoBase: number, arquetipo: Arquetipo | null): number {
  return arquetipo === 'negociador' ? Math.round((precoBase * BONUS_ARQUETIPO.fatorCompraDireta) / 50_000) * 50_000 : precoBase
}

/** Menor aumento de lance que o tecnico pode dar no leilao. */
export function incrementoMinimoLance(incrementoPadrao: number, arquetipo: Arquetipo | null): number {
  return arquetipo === 'negociador' ? BONUS_ARQUETIPO.incrementoLance : incrementoPadrao
}

/** Le o arquetipo vindo de fora (banco ou navegador); null se nao for um dos 4. */
export function lerArquetipo(x: unknown): Arquetipo | null {
  return LISTA_ARQUETIPOS.includes(x as Arquetipo) ? (x as Arquetipo) : null
}

export const MSG_ARQ_CLUBE = 'Clube não encontrado.'
export const MSG_ARQ_DONO = 'Só o técnico do clube assina o contrato do arquétipo.'
export const MSG_ARQ_INVALIDO = 'Arquétipo inválido: escolha um dos 4 contratos.'
export const MSG_ARQ_DEFINITIVO = 'O arquétipo é definitivo: este clube já assinou outro contrato.'

/**
 * Por que o tecnico nao pode assinar este contrato (null = pode). Mesmas regras e mensagens
 * da funcao `definir_arquetipo` do banco: so o dono, um dos 4, e nunca trocar depois.
 */
export function problemaNoArquetipo(
  clube: { donoId: string | null; arquetipo: Arquetipo | null } | undefined,
  perfilId: string | null,
  arquetipo: unknown,
): string | null {
  if (!clube || !perfilId) return MSG_ARQ_CLUBE
  if (clube.donoId !== perfilId) return MSG_ARQ_DONO
  const lido = lerArquetipo(arquetipo)
  if (!lido) return MSG_ARQ_INVALIDO
  if (clube.arquetipo !== null && clube.arquetipo !== lido) return MSG_ARQ_DEFINITIVO
  return null
}
