// Formula rapida dos jogos IA x IA (Secao 9: "jogos IA x IA sao resolvidos por formula rapida,
// sem travar o jogo"). Leve de memoria e processamento: uma forca por setor por time, gols por
// sorteio de Poisson, autores e cartoes ponderados pelos atributos. Mesma escala do motor ao vivo
// (o teste de calibracao compara os dois com os mesmos times).
import { FORMACOES, type Formacao } from '../prancheta'
import { criarRng, hashSeed, type Rng } from '../prng'
import { forcaDoTime } from './escalacao'
import type { JogadorPartida, Lado } from './tipos'

export const BALANCEAMENTO_RAPIDO = {
  /** Gols esperados de cada time entre forcas iguais (mandante ja recebe o bonus de casa). */
  golsBase: 1.4,
  /** A cada ponto de forca de diferenca, os gols esperados multiplicam por e^beta. */
  beta: 0.075,
  amarelosPorTime: 2.1,
  vermelhoPorJogo: 0.12,
  lesoesPorJogo: 0.15,
}

export interface TimeRapido {
  clubeId: string
  formacao: Formacao
  titulares: readonly JogadorPartida[]
  /** 0 a 100 (70 = normal). */
  moral: number
}

export interface GolRapido {
  time: Lado
  minuto: number
  jogadorId: string
  assistenciaId: string | null
}

export interface ResultadoRapido {
  placar: [number, number]
  gols: GolRapido[]
  cartoes: Array<{ jogadorId: string; tipo: 'amarelo' | 'vermelho' }>
  lesoes: Array<{ jogadorId: string; rodadas: number }>
  /** Gols esperados usados no sorteio (para testes e para a Gazeta falar em zebra). */
  esperados: [number, number]
}

function poisson(rng: Rng, lambda: number): number {
  const limite = Math.exp(-lambda)
  let k = 0
  let p = 1
  do {
    k++
    p *= rng.proximo()
  } while (p > limite && k < 15)
  return k - 1
}

function sortearPeso<T>(rng: Rng, itens: readonly T[], peso: (x: T) => number): T {
  const total = itens.reduce((s, i) => s + Math.max(0, peso(i)), 0)
  let alvo = rng.proximo() * total
  for (const i of itens) {
    alvo -= Math.max(0, peso(i))
    if (alvo < 0) return i
  }
  return itens[itens.length - 1]
}

const PESO_GOL: Record<string, number> = { ATA: 1, MEI: 0.45, VOL: 0.13, LAT: 0.09, ZAG: 0.09, GOL: 0 }
const PESO_ASSIST: Record<string, number> = { ATA: 0.6, MEI: 1, VOL: 0.35, LAT: 0.5, ZAG: 0.08, GOL: 0.01 }

/** Gols esperados de cada lado (mandante = indice 0). */
export function golsEsperados(forcas: [number, number], bonusMandante: number, moral: [number, number] = [70, 70]): [number, number] {
  const R = BALANCEAMENTO_RAPIDO
  const f0 = forcas[0] * (1 + bonusMandante) + (moral[0] - 70) / 10 * 1.5
  const f1 = forcas[1] + (moral[1] - 70) / 10 * 1.5
  return [R.golsBase * Math.exp(R.beta * (f0 - f1)), R.golsBase * Math.exp(R.beta * (f1 - f0))]
}

/** Joga um IA x IA em microssegundos (deterministico pela seed da partida). */
export function jogoRapido(times: [TimeRapido, TimeRapido], seed: number, bonusMandante: number): ResultadoRapido {
  const rng = criarRng(hashSeed(seed, 'rapido'))
  const forcas: [number, number] = [forcaDoTime(times[0].titulares, times[0].formacao), forcaDoTime(times[1].titulares, times[1].formacao)]
  const esperados = golsEsperados(forcas, bonusMandante, [times[0].moral, times[1].moral])
  const placar: [number, number] = [poisson(rng, esperados[0]), poisson(rng, esperados[1])]
  const gols: GolRapido[] = []
  for (const l of [0, 1] as const) {
    const jogs = times[l].titulares
    if (jogs.length === 0) continue
    const vagas = FORMACOES[times[l].formacao]
    const posDe = (j: JogadorPartida) => vagas[jogs.indexOf(j)]?.posicao ?? j.posicao
    for (let g = 0; g < placar[l]; g++) {
      const autor = sortearPeso(rng, jogs, (j) => PESO_GOL[posDe(j)] * (j.ficha.finalizacao / 60) ** 3)
      const temAssist = rng.chance(0.7)
      const assist = temAssist ? sortearPeso(rng, jogs, (j) => (j === autor ? 0 : PESO_ASSIST[posDe(j)] * (j.ficha.passeCurto / 60) ** 2)) : null
      gols.push({ time: l, minuto: rng.inteiro(1, 93), jogadorId: autor.id, assistenciaId: assist?.id ?? null })
    }
  }
  gols.sort((a, b) => a.minuto - b.minuto)
  const R = BALANCEAMENTO_RAPIDO
  const cartoes: ResultadoRapido['cartoes'] = []
  const lesoes: ResultadoRapido['lesoes'] = []
  for (const l of [0, 1] as const) {
    const jogs = times[l].titulares.filter((j) => j.posicao !== 'GOL')
    if (jogs.length === 0) continue
    const n = poisson(rng, R.amarelosPorTime)
    const ja = new Set<string>()
    for (let i = 0; i < n; i++) {
      const j = sortearPeso(rng, jogs, (x) => (ja.has(x.id) ? 0 : (x.ficha.agressividade / 60) ** 2))
      ja.add(j.id)
      cartoes.push({ jogadorId: j.id, tipo: 'amarelo' })
    }
    if (rng.chance(R.vermelhoPorJogo / 2)) {
      const j = sortearPeso(rng, jogs, (x) => (x.ficha.agressividade / 60) ** 3)
      const i = cartoes.findIndex((c) => c.jogadorId === j.id)
      if (i >= 0) cartoes.splice(i, 1)
      cartoes.push({ jogadorId: j.id, tipo: 'vermelho' })
    }
    if (rng.chance(R.lesoesPorJogo / 2)) {
      const j = sortearPeso(rng, jogs, (x) => x.ficha.propensaoALesao)
      lesoes.push({ jogadorId: j.id, rodadas: rng.chance(0.6) ? rng.inteiro(1, 2) : rng.inteiro(3, 6) })
    }
  }
  return { placar, gols, cartoes, lesoes, esperados }
}
