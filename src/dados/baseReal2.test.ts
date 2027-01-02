// Banco v2 dos jogadores (ligas novas, 2027-01-01): arquivos coerentes e temporadas simuladas com a
// formula rapida IA x IA, comparando com a base v1 (gols, mando, favoritos e equilibrio por Serie).
import { describe, expect, it } from 'vitest'
import { comBase, fichaDaLista, type FichaAtributos, type VersaoBase } from '../lib/atributos'
import { montarBanco, type ArquivoAtributos } from '../lib/bancoDeDados'
import type { BaseReal } from '../lib/baseReal'
import { lerCodigoLado, type ArquivoLados } from '../lib/ladoNatural'
import { montarLigaReal, type LigaRealMontada } from '../lib/ligaReal'
import { escalarNaFormacao, melhorFormacao, type JogadorDisponivel } from '../lib/motor/escalacao'
import { fichaEvoluida } from '../lib/motor/jogador'
import { jogoRapido, type TimeRapido } from '../lib/motor/rapido'
import textoAtributos from './atributosReais.json?raw'
import textoAtributos2 from './atributosReais2.json?raw'
import textoBase from './baseReal.json?raw'
import textoBase2 from './baseReal2.json?raw'
import textoLados2 from './ladosReais2.json?raw'

const base2 = JSON.parse(textoBase2) as BaseReal
const atributos2 = JSON.parse(textoAtributos2) as ArquivoAtributos
const lados2 = JSON.parse(textoLados2) as ArquivoLados

function montar(versao: VersaoBase) {
  const base = versao === 2 ? base2 : (JSON.parse(textoBase) as BaseReal)
  const atributos = versao === 2 ? atributos2 : (JSON.parse(textoAtributos) as ArquivoAtributos)
  return comBase(versao, () => {
    const banco = montarBanco(base, atributos)
    return { liga: montarLigaReal(banco), atributos }
  })
}

interface Resumo {
  gols: number
  mandante: number
  empates: number
  /** Correlacao (Spearman) entre a forca do elenco e os pontos. */
  favoritos: number
  /** Pontos do campeao e do lanterna (media das temporadas). */
  campeao: number
  lanterna: number
  forca: number
}

function spearman(a: readonly number[], b: readonly number[]): number {
  const rank = (v: readonly number[]) => {
    const o = v.map((x, i) => ({ x, i })).sort((p, q) => p.x - q.x)
    const r: number[] = []
    o.forEach((p, k) => (r[p.i] = k))
    return r
  }
  const ra = rank(a)
  const rb = rank(b)
  const n = a.length
  const d = ra.reduce((s, x, i) => s + (x - rb[i]) ** 2, 0)
  return 1 - (6 * d) / (n * (n * n - 1))
}

function simular(versao: VersaoBase, liga: LigaRealMontada, atributos: ArquivoAtributos, temporadas: number): Record<string, Resumo> {
  return comBase(versao, () => {
    const fichas = new Map<string, FichaAtributos>(Object.entries(atributos.jogadores).map(([id, r]) => [id, fichaDaLista(r.a)]))
    const times = new Map<string, TimeRapido & { forca: number }>()
    for (const c of liga.clubes) {
      const elenco: JogadorDisponivel[] = liga.jogadores
        .filter((j) => j.clubeReal === c.realId)
        .map((j) => {
          const ficha = fichas.get(j.realId)
          if (!ficha) throw new Error(`sem ficha: ${j.realId}`)
          const lado = versao === 2 ? lerCodigoLado(lados2.jogadores[j.realId])?.lado : undefined
          return { id: j.realId, nome: j.nome, posicao: j.posicao, ficha: fichaEvoluida(ficha, j.posicao, j.overall), tracos: j.tracos, energia: 100, ...(lado ? { lado } : {}) }
        })
      const formacao = melhorFormacao(elenco)
      const { titulares, total } = escalarNaFormacao(elenco, formacao)
      times.set(c.realId, { clubeId: c.realId, formacao, titulares, moral: 70, forca: total / 11 })
    }
    const saida: Record<string, Resumo> = {}
    for (const divisao of ['A', 'B', 'C'] as const) {
      const ids = liga.clubes.filter((c) => c.divisao === divisao).map((c) => c.realId)
      const r: Resumo = { gols: 0, mandante: 0, empates: 0, favoritos: 0, campeao: 0, lanterna: 0, forca: 0 }
      let jogos = 0
      for (let t = 0; t < temporadas; t++) {
        const pontos = new Map(ids.map((id) => [id, 0]))
        for (const m of ids) {
          for (const v of ids) {
            if (m === v) continue
            const mt = times.get(m)
            const vt = times.get(v)
            if (!mt || !vt) continue
            const { placar } = jogoRapido([mt, vt], jogos * 7919 + t, 0.02)
            jogos++
            r.gols += placar[0] + placar[1]
            if (placar[0] > placar[1]) r.mandante++
            if (placar[0] === placar[1]) r.empates++
            pontos.set(m, (pontos.get(m) ?? 0) + (placar[0] > placar[1] ? 3 : placar[0] === placar[1] ? 1 : 0))
            pontos.set(v, (pontos.get(v) ?? 0) + (placar[1] > placar[0] ? 3 : placar[0] === placar[1] ? 1 : 0))
          }
        }
        const pts = ids.map((id) => pontos.get(id) ?? 0)
        r.favoritos += spearman(ids.map((id) => times.get(id)?.forca ?? 0), pts) / temporadas
        r.campeao += Math.max(...pts) / temporadas
        r.lanterna += Math.min(...pts) / temporadas
      }
      r.gols /= jogos
      r.mandante /= jogos
      r.empates /= jogos
      r.forca = ids.reduce((s, id) => s + (times.get(id)?.forca ?? 0), 0) / ids.length
      saida[divisao] = r
    }
    return saida
  })
}

describe('banco v2 dos jogadores (ligas novas)', () => {
  it('todo jogador v2 das Series tem ficha e id com prefixo; lados so de quem existe', () => {
    const brasil = new Set(base2.clubes.filter((c) => c.divisao !== null && ['A', 'B', 'C'].includes(c.divisao)).map((c) => c.id))
    const daSerie = base2.jogadores.filter((j) => brasil.has(j.clubeId))
    expect(daSerie.length).toBeGreaterThan(1500)
    for (const j of daSerie) {
      expect(j.id.startsWith('v2-'), j.id).toBe(true)
      expect(atributos2.jogadores[j.id], j.id).toBeDefined()
    }
    const ids = new Set(base2.jogadores.map((j) => j.id))
    expect(ids.size).toBe(base2.jogadores.length)
    for (const id of Object.keys(lados2.jogadores)) expect(ids.has(id), id).toBe(true)
  })

  it('cada clube das Series tem de 23 a 40 jogadores e pelo menos 2 goleiros', () => {
    const { liga } = montar(2)
    for (const c of liga.clubes) {
      const el = liga.jogadores.filter((j) => j.clubeReal === c.realId)
      expect(el.length, c.nome).toBeGreaterThanOrEqual(23)
      expect(el.length, c.nome).toBeLessThanOrEqual(40)
      expect(el.filter((j) => j.posicao === 'GOL').length, c.nome).toBeGreaterThanOrEqual(2)
    }
  })

  it('temporadas simuladas: gols, mando e favoritos parecidos com a base de hoje', { timeout: 120_000 }, () => {
    const v1 = montar(1)
    const v2 = montar(2)
    const r1 = simular(1, v1.liga, v1.atributos, 4)
    const r2 = simular(2, v2.liga, v2.atributos, 4)
    const f = (x: number) => x.toFixed(2)
    for (const d of ['A', 'B', 'C']) {
      const a = r1[d]
      const b = r2[d]
      console.log(`Serie ${d} | forca ${f(a.forca)} -> ${f(b.forca)} | gols/jogo ${f(a.gols)} -> ${f(b.gols)} | mandante ${f(a.mandante)} -> ${f(b.mandante)} | empates ${f(a.empates)} -> ${f(b.empates)} | favoritos ${f(a.favoritos)} -> ${f(b.favoritos)} | campeao ${a.campeao.toFixed(0)} -> ${b.campeao.toFixed(0)} | lanterna ${a.lanterna.toFixed(0)} -> ${b.lanterna.toFixed(0)}`)
      expect(Math.abs(b.gols - a.gols), d).toBeLessThan(0.4) // a Serie C v2 e mais equilibrada: menos goleada (3,18 -> ~2,8, como entre iguais)
      expect(Math.abs(b.mandante - a.mandante), d).toBeLessThan(0.06)
      expect(b.favoritos, d).toBeGreaterThan(0.3)
    }
  })
})
