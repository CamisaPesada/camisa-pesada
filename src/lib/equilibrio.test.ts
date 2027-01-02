// Testes que travam o equilibrio do jogo (decisao do dono em 2026-12-21): o tecnico pesa e a carreira C -> B -> A
// fica "nao tao facil, mas tambem nao impossivel". Se uma mudanca no motor ou na economia quebrar as faixas, este
// teste avisa antes de chegar aos amigos.
import { describe, expect, it } from 'vitest'
import { carregarBanco } from '../dados/bancoReal'
import { ORCAMENTO_PADRAO } from './economia'
import { bilheteria, cotaTv, premiacao } from './financas'
import { simularPartida } from './motor/partida'
import { ligaRealParaCriar } from './ligaPrecificada'
import { contextoDeTeste, timeDeTeste } from './motor/paraTestes'
import { treinarNaRodada, treinoDaIA, treinoInicial } from './motor/planoDeJogo'
import { jogoRapido, type TimeRapido } from './motor/rapido'
import { melhorResposta, TATICA_PADRAO, type Tatica } from './motor/tatica'
import type { TimePartida } from './motor/tipos'
import { ENTROSAMENTO } from './temporada/entrosamento'
import { criarRng, hashSeed } from './prng'

// ------------------------------------------------------------------ 1. quanto vale um tecnico bom
/** Tecnico bom: le o counter do rival, treinou o plano 12 rodadas e mantem moral e entrosamento altos. */
function timeDoTecnicoBom(forca: number): TimePartida {
  let tatica: Tatica = { ...TATICA_PADRAO }
  for (let i = 0; i < 6; i++) {
    const m = melhorResposta(tatica, TATICA_PADRAO)
    if (!m) break
    tatica = { ...tatica, ...m }
  }
  let treino = treinoInicial()
  for (let i = 0; i < 12; i++) treino = treinarNaRodada(treino, tatica, null)
  // Entrosamento: 40 no fechar do Mercado + 4 por rodada (ENTROSAMENTO); 80 depois de 10 rodadas
  return { ...timeDeTeste('BOM', forca, { tatica, moral: 82, entrosamento: 80 }), treino }
}
/** Mesmo elenco, sem as escolhas: plano padrao, treino de IA, moral e entrosamento medios. */
const timeSemTecnico = (sigla: string, forca: number): TimePartida => ({ ...timeDeTeste(sigla, forca, { entrosamento: ENTROSAMENTO.ia }), treino: treinoDaIA(TATICA_PADRAO) })

/** Pontos por jogo do primeiro time (metade dos jogos em casa, metade fora), sempre com as mesmas seeds. */
function pontosPorJogo(meu: TimePartida, rival: TimePartida, jogos: number): number {
  let pontos = 0
  for (let i = 0; i < jogos; i++) {
    const emCasa = i % 2 === 0
    const r = simularPartida(emCasa ? [meu, rival] : [rival, meu], contextoDeTeste(7100 + i))
    const eu = emCasa ? 0 : 1
    pontos += r.vencedor === eu ? 3 : r.vencedor === null ? 1 : 0
  }
  return pontos / jogos
}

describe('equilibrio: o tecnico pesa', () => {
  it('um tecnico bom vale de +4 a +8 de forca no elenco', () => {
    const jogos = 240
    const base = pontosPorJogo(timeSemTecnico('BOM', 65), timeSemTecnico('RIV', 65), jogos)
    const contraMais4 = pontosPorJogo(timeDoTecnicoBom(65), timeSemTecnico('RIV', 69), jogos)
    const contraMais8 = pontosPorJogo(timeDoTecnicoBom(65), timeSemTecnico('RIV', 73), jogos)
    const resumo = `sem tecnico 65x65 ${base.toFixed(2)} | bom 65x69 ${contraMais4.toFixed(2)} | bom 65x73 ${contraMais8.toFixed(2)}`
    // Vale pelo menos +4: com 4 de forca a menos, o tecnico bom ainda faz mais pontos que o time sem tecnico no jogo igual
    expect(contraMais4, resumo).toBeGreaterThan(base)
    // Vale no maximo +8: com 8 a menos, ja faz menos
    expect(contraMais8, resumo).toBeLessThan(base)
  })
})

// ------------------------------------------------------------------ 2. carreira C -> B -> A com dinheiro
type Div = 'A' | 'B' | 'C'
interface Faixas {
  sobeNaPrimeira: number
  chegaNaA: number
  temporadasNaA: number
}

async function simularCarreiras(bonusTecnico: number, carreiras: number): Promise<Faixas> {
  const banco = await carregarBanco(2) // ligas novas: banco v2 com o orcamento padrao
  // A e B como ficam depois de 1 ou 2 viradas: no mega patch os menores da Serie A (nivel 12) sao mais fracos que
  // os grandes da B (Internacional, Botafogo) e trocam de divisao logo; as 20 mais fortes das duas ficam na A
  const aeB = [...banco.clubesDoGrupo.A, ...banco.clubesDoGrupo.B].map((c) => banco.forca(c.id)).sort((x, y) => y - x)
  const reais: Record<Div, number[]> = {
    A: aeB.slice(0, 20),
    B: aeB.slice(20),
    C: banco.clubesDoGrupo.C.map((c) => banco.forca(c.id)),
  }
  const cache = new Map<number, TimeRapido>()
  const time = (forca: number): TimeRapido => {
    const k = Math.round(forca)
    let t = cache.get(k)
    if (!t) {
      const base = timeDeTeste(`F${k}`, k)
      t = { clubeId: `F${k}`, formacao: base.planos[0].formacao, titulares: base.titulares, moral: 70 }
      cache.set(k, t)
    }
    return t
  }
  // Elenco: 11 titulares de OVR >= o (4-4-2) + 7 reservas, os mais baratos do mercado de uma liga de verdade
  // (Preco v2, momento da temporada 1); entre dois OVR inteiros, interpolado.
  const mercado = ligaRealParaCriar(banco, 7919, null).jogadores
  const XI: Record<string, number> = { GOL: 1, ZAG: 2, LAT: 2, VOL: 2, MEI: 2, ATA: 2 }
  const custoDoTime = (minimo: number): number => {
    const usados = new Set<string>()
    let custo = 0
    const pegar = (filtro: (j: (typeof mercado)[number]) => boolean, n: number) => {
      for (const j of mercado.filter((x) => !usados.has(x.realId) && filtro(x)).sort((x, y) => x.precoBase - y.precoBase).slice(0, n)) {
        usados.add(j.realId)
        custo += j.precoBase
      }
    }
    for (const [pos, n] of Object.entries(XI)) pegar((j) => j.posicao === pos && j.overall >= minimo, n)
    pegar(() => true, 7)
    return custo
  }
  const custos = new Map<number, number>()
  const custoInteiro = (o: number): number => {
    let c = custos.get(o)
    if (c === undefined) custos.set(o, (c = custoDoTime(o)))
    return c
  }
  const ovrDoValor = (v: number) => {
    let o = 50
    while (o < 90 && custoInteiro(o + 1) <= v) o++
    const [baixo, alto] = [custoInteiro(o), custoInteiro(o + 1)]
    return o + (alto > baixo ? Math.min(1, Math.max(0, (v - baixo) / (alto - baixo))) : 0)
  }
  const rng = criarRng(hashSeed('equilibrio-carreira', bonusTecnico))
  let seed = 1
  const liga = (forcas: number[], turnos: number) => {
    const pts = forcas.map(() => rng.proximo() * 0.001) // desempate por sorteio
    const ts = forcas.map(time)
    for (let turno = 0; turno < turnos; turno++)
      for (let i = 0; i < ts.length; i++)
        for (let j = i + 1; j < ts.length; j++) {
          const [a, b] = turno % 2 === 0 ? [i, j] : [j, i]
          const r = jogoRapido([ts[a], ts[b]], seed++, 0.02)
          if (r.placar[0] > r.placar[1]) pts[a] += 3
          else if (r.placar[0] < r.placar[1]) pts[b] += 3
          else {
            pts[a]++
            pts[b]++
          }
        }
    return pts
  }
  const posicao = (pts: number[], k: number) => 1 + pts.filter((p, i) => i !== k && p > pts[k]).length
  const NIVEL_ESTADIO: Record<Div, number> = { C: 1, B: 2, A: 3 }
  let sobeNaPrimeira = 0
  let chegaNaA = 0
  let temporadasNaA = 0
  for (let c = 0; c < carreiras; c++) {
    let div: Div = 'C'
    // O tecnico gasta quase tudo no elenco e guarda $ 3M
    let valor = ORCAMENTO_PADRAO - 3_000_000
    let caixa = 3_000_000
    let chegou = false
    for (let temporada = 0; temporada < 8; temporada++) {
      const forcas = [ovrDoValor(valor) + bonusTecnico, ...[...reais[div]].sort((a, b) => a - b).slice(1)]
      let pos: number
      let rodadas: number
      let sobe = false
      let cai = false
      if (div === 'C') {
        const pts = liga(forcas, 1)
        pos = posicao(pts, 0)
        rodadas = 23
        if (pos <= 8) {
          // 2a fase: grupos de 4 (1o, 4o, 5o, 8o x 2o, 3o, 6o, 7o), ida e volta
          const ordem = forcas.map((_, i) => i).sort((a, b) => pts[b] - pts[a]).slice(0, 8)
          const k = ordem.indexOf(0) % 4
          const grupo = k === 0 || k === 3 ? [0, 3, 4, 7] : [1, 2, 5, 6]
          const p2 = liga(grupo.map((g) => forcas[ordem[g]]), 2)
          const noGrupo = posicao(p2, grupo.findIndex((g) => ordem[g] === 0))
          sobe = noGrupo <= 2
          pos = sobe ? noGrupo : 3
          rodadas = 29
        }
        if (temporada === 0 && sobe) sobeNaPrimeira++
      } else {
        pos = posicao(liga(forcas, 2), 0)
        rodadas = 38
        if (div === 'B') sobe = pos <= 4
        else {
          cai = pos > 16
          temporadasNaA++
        }
      }
      for (let r = 0; r < rodadas; r++) caixa += cotaTv(div) + (r % 2 === 0 ? bilheteria(div, NIVEL_ESTADIO[div], null) : 0) - 0.015 * valor
      caixa += premiacao(div, pos)
      // Reinveste 70% do que sobrar acima de $ 5M no elenco (o resto vai para obras e imprevistos)
      if (caixa > 5_000_000) {
        valor += (caixa - 5_000_000) * 0.7
        caixa = 5_000_000
      }
      div = sobe ? (div === 'C' ? 'B' : 'A') : cai ? 'B' : div
      if (div === 'A') chegou = true
    }
    if (chegou) chegaNaA++
  }
  return { sobeNaPrimeira: sobeNaPrimeira / carreiras, chegaNaA: chegaNaA / carreiras, temporadasNaA: temporadasNaA / carreiras }
}

describe('equilibrio: carreira C -> B -> A com o orcamento padrao', () => {
  it('Serie C facil, mas nao tanto; Serie A possivel e sem garantia para o tecnico passivo', async () => {
    const carreiras = 20
    const passivo = await simularCarreiras(0, carreiras)
    const medio = await simularCarreiras(3, carreiras)
    const bom = await simularCarreiras(6, carreiras)
    const fmt = (f: Faixas) => `sobe na 1a ${Math.round(f.sobeNaPrimeira * 100)}%, chega na A ${Math.round(f.chegaNaA * 100)}%, temporadas na A ${f.temporadasNaA.toFixed(1)}`
    const resumo = `passivo: ${fmt(passivo)} | medio: ${fmt(medio)} | bom: ${fmt(bom)}`
    // Serie C facil (pedido do dono), mas nem o tecnico passivo sobe sempre de primeira
    expect(passivo.sobeNaPrimeira, resumo).toBeGreaterThanOrEqual(0.6)
    expect(passivo.sobeNaPrimeira, resumo).toBeLessThan(1)
    expect(bom.sobeNaPrimeira, resumo).toBeGreaterThanOrEqual(0.9)
    // A Serie A e alcancavel para todos em 8 temporadas
    expect(passivo.chegaNaA, resumo).toBeGreaterThanOrEqual(0.8)
    // Ficar na A depende do tecnico: o passivo passa pouco tempo la, o bom se firma
    expect(passivo.temporadasNaA, resumo).toBeLessThan(3)
    expect(medio.temporadasNaA, resumo).toBeGreaterThan(passivo.temporadasNaA + 1)
    expect(bom.temporadasNaA, resumo).toBeGreaterThanOrEqual(4)
  })
})
