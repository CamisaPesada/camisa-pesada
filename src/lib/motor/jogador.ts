// Jogador no motor de partidas: ficha de atributos (real congelada ou sintetica para ficticios),
// familiaridade com a posicao em que foi escalado (Secao 9 do CLAUDE.md) e fator do dia (forma).
import type { Posicao } from '../../tipos/dominio'
import {
  ATRIBUTOS_GOLEIRO,
  ATRIBUTOS_TECNICOS,
  ATRIBUTOS_FISICOS,
  ATRIBUTOS_MENTAIS,
  ATRIBUTO_MAXIMO,
  ATRIBUTO_MINIMO,
  FUNCOES_DA_POSICAO,
  pesosDaFuncao,
  melhorFuncao,
  ovr,
  type AtributoVisivel,
  type FichaAtributos,
} from '../atributos'
import { criarRng, hashSeed } from '../prng'

// ---------------------------------------------------------------- familiaridade

export type Familiaridade = 'natural' | 'competente' | 'improvisado' | 'incompetente' | 'fora_do_oficio'

/** Fator aplicado a todos os atributos do jogador na partida (Secao 9: 100 / 95 / 85 / 70%). */
export const FATOR_FAMILIARIDADE: Readonly<Record<Familiaridade, number>> = {
  natural: 1,
  competente: 0.95,
  improvisado: 0.85,
  incompetente: 0.7,
  /** Goleiro na linha ou jogador de linha no gol. */
  fora_do_oficio: 0.45,
}

export const NOME_FAMILIARIDADE: Readonly<Record<Familiaridade, string>> = {
  natural: 'Natural',
  competente: 'Competente',
  improvisado: 'Improvisado',
  incompetente: 'Incompetente',
  fora_do_oficio: 'Fora do ofício',
}

type Linha = Exclude<Posicao, 'GOL'>
const TABELA: Readonly<Record<Linha, Readonly<Record<Linha, Familiaridade>>>> = {
  ZAG: { ZAG: 'natural', LAT: 'competente', VOL: 'competente', MEI: 'improvisado', ATA: 'incompetente' },
  LAT: { ZAG: 'improvisado', LAT: 'natural', VOL: 'improvisado', MEI: 'competente', ATA: 'improvisado' },
  VOL: { ZAG: 'competente', LAT: 'improvisado', VOL: 'natural', MEI: 'competente', ATA: 'incompetente' },
  MEI: { ZAG: 'incompetente', LAT: 'improvisado', VOL: 'competente', MEI: 'natural', ATA: 'competente' },
  ATA: { ZAG: 'incompetente', LAT: 'improvisado', VOL: 'incompetente', MEI: 'competente', ATA: 'natural' },
}
const ORDEM: readonly Familiaridade[] = ['natural', 'competente', 'improvisado', 'incompetente', 'fora_do_oficio']

/** Base v2: lateral, ala ou ponta de um lado so, escalado no lado oposto, rende 5% menos. */
export const FATOR_LADO_ERRADO = 0.95

/** Lado da vaga pelo desenho da formacao (x de 0 a 100; meio do campo nao tem lado). */
export function ladoDaVaga(vaga: { x: number }): 'E' | 'D' | null {
  if (vaga.x < 40) return 'E'
  if (vaga.x > 60) return 'D'
  return null
}

/** So o lado de campo (1 ou 0,95): jogador sem lado (base v1, goleiro, meio) nunca perde. */
export function fatorDoLado(j: { lado?: 'E' | 'D' | 'ED' }, vaga: { x: number } | undefined): number {
  const lado = vaga ? ladoDaVaga(vaga) : null
  return j.lado && j.lado !== 'ED' && lado && lado !== j.lado ? FATOR_LADO_ERRADO : 1
}

/** Fator do jogador na vaga: familiaridade da posicao e, na base v2, o lado de campo. */
export function fatorDaVaga(j: { posicao: Posicao; ficha: FichaAtributos; lado?: 'E' | 'D' | 'ED' }, vaga: { posicao: Posicao; x: number }): number {
  return FATOR_FAMILIARIDADE[familiaridade(j.posicao, vaga.posicao, j.ficha)] * fatorDoLado(j, vaga)
}

/** Quanto a forca na funcao da outra posicao pode ficar abaixo do OVR para subir uma categoria. */
export const MARGEM_PARA_SUBIR_CATEGORIA = 2

/**
 * Familiaridade do jogador escalado numa posicao. Os proprios atributos podem subir uma categoria
 * (nunca alem de Competente): quem tem forca quase igual na funcao da outra posicao se adapta melhor.
 */
export function familiaridade(natural: Posicao, vaga: Posicao, ficha?: FichaAtributos): Familiaridade {
  if (natural === vaga) return 'natural'
  if (natural === 'GOL' || vaga === 'GOL') return 'fora_do_oficio'
  const base = TABELA[natural][vaga]
  if (!ficha || base === 'competente') return base
  const naOutra = melhorFuncao(ficha, vaga).forca
  if (naOutra >= ovr(ficha, natural) - MARGEM_PARA_SUBIR_CATEGORIA) return ORDEM[Math.max(1, ORDEM.indexOf(base) - 1)]
  return base
}

// ---------------------------------------------------------------- ficha sintetica

const VISIVEIS: readonly AtributoVisivel[] = [...ATRIBUTOS_GOLEIRO, ...ATRIBUTOS_TECNICOS, ...ATRIBUTOS_FISICOS, ...ATRIBUTOS_MENTAIS]
const DE_GOLEIRO: ReadonlySet<AtributoVisivel> = new Set(ATRIBUTOS_GOLEIRO)
/** Mesmo perfil do gerador dos jogadores reais (peso 0..5 da funcao -> distancia do OVR). */
const PERFIL_POR_PESO = [-20, -9, -4, 0, 3, 5] as const
const limitar = (v: number) => Math.min(ATRIBUTO_MAXIMO, Math.max(ATRIBUTO_MINIMO, Math.round(v)))

/**
 * Ficha de 43 atributos para jogadores sem ficha congelada (ficticios, importados, base): o perfil
 * segue os pesos das funcoes da posicao e e deslocado ate o OVR calculado bater com o OVR do jogador.
 * Deterministica pelo id (Regra R2): o mesmo jogador tem sempre a mesma ficha.
 */
export function fichaSintetica(id: string, posicao: Posicao, overall: number): FichaAtributos {
  const rng = criarRng(hashSeed('ficha-sintetica', id))
  const pesos = new Map<AtributoVisivel, number>()
  for (const f of FUNCOES_DA_POSICAO[posicao]) {
    for (const [a, p] of Object.entries(pesosDaFuncao(f)) as [AtributoVisivel, number][]) pesos.set(a, Math.max(pesos.get(a) ?? 0, p))
  }
  const goleiro = posicao === 'GOL'
  const bruto = VISIVEIS.map((a) => {
    const peso = pesos.get(a) ?? 0
    let v = overall + PERFIL_POR_PESO[peso]
    if (peso === 0 && DE_GOLEIRO.has(a) && !goleiro) v = overall - 40
    if (peso === 0 && !DE_GOLEIRO.has(a) && goleiro && (ATRIBUTOS_TECNICOS as readonly string[]).includes(a)) v = overall - 25
    return v + rng.inteiro(-4, 4)
  })
  const ocultos = {
    potencial: limitar(overall + rng.inteiro(0, 8)),
    regularidade: limitar(50 + rng.inteiro(-15, 15)),
    jogosGrandes: limitar(45 + rng.inteiro(-12, 12)),
    propensaoALesao: limitar(30 + rng.inteiro(-10, 15)),
  }
  const montar = (desloc: number): FichaAtributos => {
    const ficha = { ...ocultos } as FichaAtributos
    VISIVEIS.forEach((a, i) => {
      ficha[a] = limitar(bruto[i] + desloc)
    })
    return ficha
  }
  let desloc = 0
  let ficha = montar(desloc)
  for (let i = 0; i < 6; i++) {
    const dif = overall - ovr(ficha, posicao)
    if (dif === 0) break
    desloc += dif
    ficha = montar(desloc)
  }
  return ficha
}

// ---------------------------------------------------------------- forma do dia

/**
 * Forma do dia (-1 a +1): jogadores regulares oscilam pouco; os Irregulares/Boemios oscilam muito.
 * Sorteada pela seed da partida e pelo id do jogador (todos os amigos veem a mesma forma).
 */
export function formaDoDia(seedPartida: number, jogadorId: string, regularidade: number, irregular: boolean): number {
  const rng = criarRng(hashSeed(seedPartida, 'forma', jogadorId))
  const amplitude = (1.15 - regularidade / 100) * (irregular ? 1.8 : 1)
  return Math.max(-1, Math.min(1, rng.normal(0, 0.45) * amplitude))
}

/** Pontos de atributo que a forma do dia vale no extremo (+1 ou -1). */
export const PONTOS_POR_FORMA = 5

/**
 * Ficha real depois da evolucao (virada de temporada): o OVR guardado na liga mudou e a ficha
 * congelada (Regra R2.9) nao muda. Os atributos visiveis andam a diferenca, para o jogador render em
 * campo o OVR novo; os ocultos ficam como estao.
 */
export function fichaEvoluida(ficha: FichaAtributos, posicao: Posicao, overallNaLiga: number): FichaAtributos {
  const delta = overallNaLiga - ovr(ficha, posicao)
  if (delta === 0) return ficha
  const nova = { ...ficha }
  for (const a of VISIVEIS) nova[a] = Math.max(ATRIBUTO_MINIMO, Math.min(ATRIBUTO_MAXIMO, ficha[a] + delta))
  return nova
}

