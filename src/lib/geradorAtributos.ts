// Gerador dos 43 atributos dos jogadores reais (Secao 9 do CLAUDE.md). Roda UMA vez por jogador
// (ferramentas/gerarAtributos.ts) e o resultado fica congelado em src/dados/atributosReais.json.
//
// Como funciona:
// 1. Forca-alvo (OVR): a forca inicial da especificacao do dono (forca.ts: nivel e divisao do clube,
//    destaque, estrela, nivel do pais), levada para a escala de OVR da economia e ajustada pela idade.
// 2. Perfil: cada atributo parte do alvo e sobe ou desce conforme o peso dele nas funcoes da posicao,
//    as 2 caracteristicas do jogador, a idade e a altura, com uma variacao pequena sorteada.
// 3. Ajuste fino: todos os atributos visiveis sao deslocados juntos ate o OVR (melhor funcao da
//    posicao) bater com o alvo. Assim as caracteristicas mudam o ESTILO, nao a forca.
// 4. Ocultos (potencial, regularidade, jogos grandes, propensao a lesao) e nota do pe ruim.
// Sorteio deterministico pela identidade do jogador (Regra R2): o mesmo jogador gera a mesma ficha.

import type { Posicao } from '../tipos/dominio.ts'
import {
  ATRIBUTOS_FISICOS,
  ATRIBUTOS_GOLEIRO,
  ATRIBUTOS_MENTAIS,
  ATRIBUTOS_TECNICOS,
  ATRIBUTO_MAXIMO,
  ATRIBUTO_MINIMO,
  FUNCOES,
  FUNCOES_DA_POSICAO,
  ovr,
  type AtributoVisivel,
  type FichaAtributos,
} from './atributos.ts'
import type { Caracteristica, Pe } from './baseReal.ts'
import {
  BALANCEAMENTO_FORCA,
  baseDaDivisao,
  multiplicadorDoPais,
  nivelAjustado,
  type DadosClubeForca,
  type DivisaoClube,
} from './forca.ts'
import { criarRng, hashSeed, type Rng } from './prng.ts'

export interface EntradaGerador {
  id: string
  posicao: Posicao
  /** Idade no inicio da temporada. */
  idade: number
  caracteristicas: readonly Caracteristica[]
  pe: Pe | null
  alturaCm: number | null
  destaque: boolean
  estrela: boolean
  /** 0 a 10 (patch); null se desconhecido. */
  potencial: number | null
  clube: {
    nivel: number | null
    reputacao: number | null
    /** Divisao brasileira (1 = Serie A) ou null para clube estrangeiro. */
    divisao: DivisaoClube
    /** Codigo FIFA do pais do clube. */
    pais: string
  }
}

export interface FichaGerada {
  atributos: FichaAtributos
  /** Nota do pe ruim, de 1 (so usa o pe bom) a 5 (ambidestro). */
  peRuim: number
}

/** Todos os numeros do balanceamento do gerador (ajuste aqui, nunca nas funcoes). */
export const BALANCEAMENTO_ATRIBUTOS = {
  /** OVR = ovrBase + forca inicial (escala do Brasfoot) x ovrPorForca. */
  ovrBase: 45,
  ovrPorForca: 0.75,
  ovrMinimo: 40,
  /** Variacao individual sorteada do alvo (de -N a +N), para o elenco nao sair todo igual. */
  variacaoIndividual: 2,
  ovrMaximo: 94,
  /** Nivel do futebol de cada pais (1 a 20), entrada da forca inicial. */
  nivelPais: { BRA: 20, ARG: 19, URU: 16, COL: 16, ECU: 16, PAR: 15, CHI: 14, PER: 13, BOL: 12, VEN: 12 } as Readonly<Record<string, number>>,
  nivelPaisPadrao: 12,
  /** Clube sem nivel conhecido: nivel pela divisao. */
  nivelPorDivisao: { 1: 15, 2: 12, 3: 10, outra: 10 },
  reputacaoPadrao: 1,
  /** Ajuste do alvo pela idade: jovens ainda nao chegaram ao auge; veteranos ja cairam. */
  ajusteIdadeJovem: { 17: -9, 18: -8, 19: -6, 20: -4, 21: -2 } as Readonly<Record<number, number>>,
  idadeAteJovemMaximo: 16,
  ajusteIdadeAte16: -10,
  idadeInicioDeclinio: 33,
  declinioPorAno: 1,
  /** Distancia do alvo pelo peso do atributo nas funcoes da posicao (0 = a posicao nao usa). */
  perfilPorPeso: [-20, -9, -4, 0, 3, 5] as const,
  /** Atributos de goleiro em jogador de linha (e de linha em goleiro) ficam bem abaixo. */
  perfilForaDoOficioGoleiro: -45,
  perfilForaDoOficioLinha: -32,
  bonusCaracteristica1: { principal: 12, secundario: 7 },
  bonusCaracteristica2: { principal: 9, secundario: 5 },
  variacao: 4,
  jovemAte: 21,
  jovemFisico: 3,
  jovemMental: -5,
  veteranoDesde: 30,
  veteranoVelocidadePorAno: -2,
  veteranoResistenciaPorAno: -1,
  veteranoMental: 4,
  alturaAlta: 188,
  alturaBaixa: 172,
  bonusAltura: 4,
  /** Rodadas de ajuste fino para o OVR bater com o alvo (atributos podem bater no teto/piso). */
  rodadasDeAjuste: 8,
  /**
   * Teto suave dos atributos visiveis: ate o joelho o valor fica como esta; acima dele vai sendo
   * comprimido e nunca alcanca o teto. Sem isso os craques saiam com varios atributos em 99 (corte
   * seco), sem diferenca entre um craque e um otimo jogador (decisao do dono em 2026-12-15).
   */
  tetoSuave: { joelho: 84, teto: 97 },
  /** Potencial (0 a 100): quanto o jogador ainda cresce ate o auge (idadeAuge). */
  idadeAuge: 27,
  crescimentoPorAnoBase: 0.8,
  crescimentoPorAnoPotencial: 0.25,
  potencialPadraoPatch: 4,
  potencialSorteioMax: 3,
  /** Ocultos: valor base + bonus + variacao sorteada (de -variacao a +variacao). */
  regularidade: { base: 50, destaque: 10, auge: 5, augeDe: 26, augeAte: 32, variacao: 15 },
  jogosGrandes: { base: 45, estrela: 20, destaque: 8, porReputacao: 3, variacao: 12 },
  propensaoALesao: { base: 30, aPartirDe: 28, porAno: 3, variacaoMenos: 15, variacaoMais: 20 },
  /** Chances do pe ruim de 1 a 5 (somam 100) para quem nao e ambidestro. */
  chancesPeRuim: [10, 35, 40, 12, 3] as const,
} as const

type Balanceamento = typeof BALANCEAMENTO_ATRIBUTOS

// Atributos que cada caracteristica reforca: o 1o e o principal, os demais secundarios.
const REFORCO: Readonly<Record<Caracteristica, readonly AtributoVisivel[]>> = {
  colocacao: ['colocacao', 'posicionamento'],
  'defesa-penalti': ['defesaDePenalti', 'concentracao'],
  reflexo: ['reflexos', 'agilidade'],
  'saida-gol': ['saidaDoGol', 'jogoAereo'],
  armacao: ['visaoDeJogo', 'passeLongo', 'tecnica'],
  cabeceio: ['cabeceio', 'impulsao', 'jogoAereo'],
  cruzamento: ['cruzamento', 'escanteio'],
  desarme: ['desarme', 'antecipacao'],
  drible: ['drible', 'agilidade', 'dominio'],
  finalizacao: ['finalizacao', 'compostura', 'chuteDeLonge'],
  marcacao: ['marcacao', 'posicionamento', 'concentracao'],
  passe: ['passeCurto', 'passeLongo', 'visaoDeJogo'],
  resistencia: ['resistencia', 'raca'],
  velocidade: ['velocidade', 'aceleracao'],
}

const VISIVEIS: readonly AtributoVisivel[] = [...ATRIBUTOS_GOLEIRO, ...ATRIBUTOS_TECNICOS, ...ATRIBUTOS_FISICOS, ...ATRIBUTOS_MENTAIS]
const DE_GOLEIRO: ReadonlySet<AtributoVisivel> = new Set(ATRIBUTOS_GOLEIRO)

const limitar = (v: number): number => Math.min(ATRIBUTO_MAXIMO, Math.max(ATRIBUTO_MINIMO, Math.round(v)))

/** Gerador de UM jogador (mesmo id = mesmos sorteios). */
export function rngDoJogador(id: string): Rng {
  return criarRng(hashSeed('atributos-reais', id))
}

/** Dados do clube na forma da especificacao de forca (preenche o que falta). */
export function clubeParaForca(clube: EntradaGerador['clube'], cfg: Balanceamento = BALANCEAMENTO_ATRIBUTOS): DadosClubeForca {
  const porDivisao = cfg.nivelPorDivisao
  const nivelPadrao = clube.divisao === 1 ? porDivisao[1] : clube.divisao === 2 ? porDivisao[2] : clube.divisao === 3 ? porDivisao[3] : porDivisao.outra
  return {
    nivel: clube.nivel ?? nivelPadrao,
    reputacao: clube.reputacao ?? cfg.reputacaoPadrao,
    divisao: clube.divisao,
    nivelPais: cfg.nivelPais[clube.pais] ?? cfg.nivelPaisPadrao,
  }
}

/** Ajuste do OVR-alvo pela idade. */
export function ajusteDeIdade(idade: number, cfg: Balanceamento = BALANCEAMENTO_ATRIBUTOS): number {
  if (idade <= cfg.idadeAteJovemMaximo) return cfg.ajusteIdadeAte16
  const jovem = cfg.ajusteIdadeJovem[idade]
  if (jovem !== undefined) return jovem
  if (idade >= cfg.idadeInicioDeclinio) return -(idade - cfg.idadeInicioDeclinio + 1) * cfg.declinioPorAno
  return 0
}

/**
 * OVR-alvo. Ordem dos sorteios (contrato, Regra R2.4): base, destaque (so se for), estrela (so se for),
 * os mesmos da forca inicial da especificacao, e por fim a variacao individual.
 */
export function ovrAlvo(e: EntradaGerador, rng: Rng, cfg: Balanceamento = BALANCEAMENTO_ATRIBUTOS): number {
  const clube = clubeParaForca(e.clube, cfg)
  const f = BALANCEAMENTO_FORCA
  let bruta = nivelAjustado(clube.nivel) + baseDaDivisao(clube) + rng.inteiro(0, f.sorteioBaseMax)
  if (e.destaque) bruta += f.destaque.bonus + rng.inteiro(0, f.destaque.sorteioMax)
  if (e.estrela) bruta += f.estrela.bonus + rng.inteiro(0, f.estrela.sorteioMax)
  const forca = bruta * multiplicadorDoPais(clube)
  const alvo =
    Math.round(cfg.ovrBase + forca * cfg.ovrPorForca) + ajusteDeIdade(e.idade, cfg) + rng.inteiro(-cfg.variacaoIndividual, cfg.variacaoIndividual)
  return Math.min(cfg.ovrMaximo, Math.max(cfg.ovrMinimo, alvo))
}

/** Maior peso de cada atributo entre as funcoes da posicao (0 = nenhuma funcao usa). */
function pesosDaPosicao(posicao: Posicao): Map<AtributoVisivel, number> {
  const pesos = new Map<AtributoVisivel, number>()
  for (const funcao of FUNCOES_DA_POSICAO[posicao]) {
    for (const [a, p] of Object.entries(FUNCOES[funcao].pesos) as [AtributoVisivel, number][]) pesos.set(a, Math.max(pesos.get(a) ?? 0, p))
  }
  return pesos
}

export function gerarAtributos(e: EntradaGerador, cfg: Balanceamento = BALANCEAMENTO_ATRIBUTOS): FichaGerada {
  const rng = rngDoJogador(e.id)
  const alvo = ovrAlvo(e, rng, cfg)
  const goleiro = e.posicao === 'GOL'
  const pesos = pesosDaPosicao(e.posicao)

  // 2. Perfil
  const bruto = new Map<AtributoVisivel, number>()
  for (const a of VISIVEIS) {
    const peso = pesos.get(a) ?? 0
    let v = alvo + cfg.perfilPorPeso[peso]
    if (peso === 0 && DE_GOLEIRO.has(a) && !goleiro) v = alvo + cfg.perfilForaDoOficioGoleiro
    if (peso === 0 && !DE_GOLEIRO.has(a) && goleiro && (ATRIBUTOS_TECNICOS as readonly string[]).includes(a)) v = alvo + cfg.perfilForaDoOficioLinha
    bruto.set(a, v + rng.inteiro(-cfg.variacao, cfg.variacao))
  }
  const somar = (a: AtributoVisivel, n: number): void => {
    bruto.set(a, (bruto.get(a) ?? 0) + n)
  }
  e.caracteristicas.slice(0, 2).forEach((c, i) => {
    const bonus = i === 0 ? cfg.bonusCaracteristica1 : cfg.bonusCaracteristica2
    REFORCO[c].forEach((a, k) => somar(a, k === 0 ? bonus.principal : bonus.secundario))
  })
  if (e.idade <= cfg.jovemAte) {
    for (const a of ['velocidade', 'aceleracao', 'agilidade'] as const) somar(a, cfg.jovemFisico)
    for (const a of ['compostura', 'decisaoTatica', 'lideranca', 'posicionamento'] as const) somar(a, cfg.jovemMental)
  }
  if (e.idade >= cfg.veteranoDesde) {
    const anos = e.idade - cfg.veteranoDesde + 1
    for (const a of ['velocidade', 'aceleracao'] as const) somar(a, anos * cfg.veteranoVelocidadePorAno)
    somar('resistencia', anos * cfg.veteranoResistenciaPorAno)
    for (const a of ['compostura', 'visaoDeJogo', 'lideranca', 'decisaoTatica'] as const) somar(a, cfg.veteranoMental)
  }
  if (e.alturaCm !== null && e.alturaCm >= cfg.alturaAlta) {
    for (const a of ['cabeceio', 'jogoAereo', 'impulsao', 'forcaFisica'] as const) somar(a, cfg.bonusAltura)
    somar('agilidade', -cfg.bonusAltura)
  } else if (e.alturaCm !== null && e.alturaCm <= cfg.alturaBaixa) {
    for (const a of ['agilidade', 'equilibrio', 'aceleracao'] as const) somar(a, cfg.bonusAltura)
    for (const a of ['cabeceio', 'jogoAereo', 'forcaFisica'] as const) somar(a, -cfg.bonusAltura)
  }

  // 4. Ocultos e pe ruim (sorteados antes do ajuste fino para a ordem dos sorteios nao depender dele)
  const crescimento =
    Math.max(0, cfg.idadeAuge - e.idade) *
    (cfg.crescimentoPorAnoBase + (e.potencial ?? cfg.potencialPadraoPatch) * cfg.crescimentoPorAnoPotencial)
  const reputacao = e.clube.reputacao ?? cfg.reputacaoPadrao
  const r = cfg.regularidade
  const g = cfg.jogosGrandes
  const l = cfg.propensaoALesao
  const ocultos = {
    potencial: limitar(alvo + crescimento + rng.inteiro(0, cfg.potencialSorteioMax)),
    regularidade: limitar(
      r.base + (e.destaque ? r.destaque : 0) + (e.idade >= r.augeDe && e.idade <= r.augeAte ? r.auge : 0) + rng.inteiro(-r.variacao, r.variacao),
    ),
    jogosGrandes: limitar(g.base + (e.estrela ? g.estrela : 0) + (e.destaque ? g.destaque : 0) + reputacao * g.porReputacao + rng.inteiro(-g.variacao, g.variacao)),
    propensaoALesao: limitar(l.base + Math.max(0, e.idade - l.aPartirDe) * l.porAno + rng.inteiro(-l.variacaoMenos, l.variacaoMais)),
  }
  const peRuim = e.pe === 'ambos' ? 5 : sortearPeRuim(rng, cfg.chancesPeRuim)

  // 3. Ajuste fino: desloca todos os visiveis juntos ate o OVR bater com o alvo
  let deslocamento = 0
  let ficha = montarFicha(bruto, deslocamento, ocultos, cfg)
  for (let i = 0; i < cfg.rodadasDeAjuste; i++) {
    const diferenca = alvo - ovr(ficha, e.posicao)
    if (diferenca === 0) break
    deslocamento += diferenca
    ficha = montarFicha(bruto, deslocamento, ocultos, cfg)
  }
  // Potencial e o teto: nunca abaixo da forca atual
  ficha.potencial = Math.max(ficha.potencial, ovr(ficha, e.posicao))
  return { atributos: ficha, peRuim }
}

/** Aplica o teto suave: acima do joelho, o que passa vai sendo comprimido rumo ao teto (sem alcanca-lo). */
export function comTetoSuave(v: number, cfg: Balanceamento = BALANCEAMENTO_ATRIBUTOS): number {
  const { joelho, teto } = cfg.tetoSuave
  if (v <= joelho) return v
  const faixa = teto - joelho
  return joelho + faixa * (1 - Math.exp(-(v - joelho) / faixa))
}

function montarFicha(
  bruto: ReadonlyMap<AtributoVisivel, number>,
  deslocamento: number,
  ocultos: Pick<FichaAtributos, 'potencial' | 'regularidade' | 'jogosGrandes' | 'propensaoALesao'>,
  cfg: Balanceamento,
): FichaAtributos {
  const ficha = { ...ocultos } as FichaAtributos
  for (const [a, v] of bruto) ficha[a] = Math.min(cfg.tetoSuave.teto - 1, limitar(comTetoSuave(v + deslocamento, cfg)))
  return ficha
}

function sortearPeRuim(rng: Rng, chances: readonly number[]): number {
  let sorteio = rng.inteiro(1, 100)
  for (let nota = 1; nota <= chances.length; nota++) {
    sorteio -= chances[nota - 1]
    if (sorteio <= 0) return nota
  }
  return chances.length
}
