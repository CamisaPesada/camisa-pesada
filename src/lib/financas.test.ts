import { contasDaRodadaDeCopa } from './financasCopa'
import { describe, expect, it } from 'vitest'
import { ORCAMENTO_PADRAO, precoBasePorOvr, salarioPorRodada } from './economia'
import { custosDoPreJogo, custoViagem, type PreparoDoClube } from './temporada/preJogo'
import { avancarObra, DURACAO_OBRA_RODADAS, type ObraEmAndamento } from './estadio/obras'
import { SETORES_ESTADIO } from './estadio/comum'
import {
  bilheteria,
  folhaSalarial,
  previsaoDaRodada,
  problemaParaComecarObra,
  resumoDoExtrato,
  COTA_TV_RODADA,
  cotaTv,
  economiaDaLiga,
  limiteSocorro,
  precoDoIngresso,
  CUSTO_OBRA,
  custoAteOMaximo,
  custoProximaObra,
  jogadorParaVendaForcada,
  lanceMinimoDivida,
  limiteEmprestimo,
  pagarParcela,
  precoMinimoLeilaoDivida,
  premiacao,
  problemaNoEmprestimo,
  problemaNoLanceDivida,
  processarRodadaFinanceira,
  resolverLeilaoDivida,
  rodadasAteVendaForcada,
  simularEmprestimo,
  valoresEmprestimo,
  valorVendaForcada,
  MSG_FINANCAS,
  MSG_LEILAO_DIVIDA,
  type LeilaoDivida,
  type DadosDaRodada,
  type JogadorDoElenco,
  type SituacaoFinanceira,
} from './financas'
import type { Divisao, FasePartida, NivelEstadio, Posicao, VersaoEconomia } from '../tipos/dominio'

const M = 1_000_000
const NIVEL_1: NivelEstadio = { arquibancada: 1, gramado: 1, ct: 1, iluminacao: 1 }

/** Elenco com os minimos (2 GOL, 3 ZAG, 2 LAT, 2 VOL, 2 MEI, 2 ATA) + extras. */
function elenco(extras: ReadonlyArray<[Posicao, number]> = []): JogadorDoElenco[] {
  const base: Array<[Posicao, number]> = [
    ['GOL', 2 * M], ['GOL', 1 * M], ['ZAG', 3 * M], ['ZAG', 2 * M], ['ZAG', 1 * M], ['LAT', 2 * M], ['LAT', 1 * M],
    ['VOL', 2 * M], ['VOL', 1 * M], ['MEI', 9 * M], ['MEI', 1 * M], ['ATA', 8 * M], ['ATA', 1 * M],
    ['ZAG', 1 * M], ['LAT', 1 * M], ['VOL', 1 * M], ['MEI', 1 * M], ['ATA', 1 * M],
  ]
  return [...base, ...extras].map(([posicao, precoBase], i) => ({ id: `j${String(i).padStart(2, '0')}`, nome: `Jogador ${i}`, posicao, precoBase }))
}

const rodada = (d: Partial<DadosDaRodada> = {}): DadosDaRodada => ({
  divisao: 'C', emCasa: false, noturno: false, niveis: NIVEL_1, obra: null, folhaSalarial: 500_000, elenco: elenco(), ...d,
})
const situacao = (s: Partial<SituacaoFinanceira> = {}): SituacaoFinanceira => ({ caixa: 0, moral: 70, emprestimo: null, rodadasNoVermelho: 0, ...s })

describe('receitas', () => {
  it('cota de TV dobra a cada divisao e o jogo noturno rende +5% por nivel de iluminacao', () => {
    expect(COTA_TV_RODADA).toEqual({ C: 1 * M, B: 2 * M, A: 4 * M })
    expect(cotaTv('A', true, 5)).toBe(4.8 * M)
    expect(cotaTv('A', false, 5)).toBe(4 * M)
    expect(cotaTv('C', true, 1)).toBe(1 * M)
  })
  it('bilheteria = publico x ocupacao x ingresso, com 25% a menos na obra da arquibancada', () => {
    expect(bilheteria('C', 1, null)).toBe(72_000) // 4.000 x 60% x $ 30
    expect(bilheteria('A', 5, null)).toBe(3_200_000) // 50.000 x 80% x $ 80
    expect(bilheteria('A', 5, { setor: 'arquibancada', rodadasRestantes: 1 })).toBe(2_400_000)
    expect(bilheteria('A', 5, { setor: 'gramado', rodadasRestantes: 1 })).toBe(3_200_000)
  })
  it('premiacao so do 1o ao 4o', () => {
    expect(premiacao('A', 1)).toBe(40 * M)
    expect(premiacao('B', 4)).toBe(3 * M)
    expect(premiacao('C', 5)).toBe(0)
    expect(premiacao('C', 0)).toBe(0)
  })
})

describe('obras', () => {
  it('custo crescente por nivel e $ 175M para levar tudo ao maximo', () => {
    expect(custoAteOMaximo(NIVEL_1)).toBe(175 * M)
    expect(custoProximaObra(NIVEL_1, 'arquibancada')).toBe(3 * M)
    expect(custoProximaObra({ ...NIVEL_1, gramado: 4 }, 'gramado')).toBe(20 * M)
    expect(custoProximaObra({ ...NIVEL_1, ct: 5 }, 'ct')).toBeNull()
    for (const s of SETORES_ESTADIO) for (let n = 3; n <= 5; n++) expect(CUSTO_OBRA[s][n]).toBeGreaterThan(CUSTO_OBRA[s][n - 1])
  })
})

describe('banco', () => {
  it('limite = 10 rodadas de cota; valores de $ 0,5M em $ 0,5M', () => {
    expect(limiteEmprestimo('C')).toBe(10 * M)
    expect(limiteEmprestimo('A')).toBe(40 * M)
    const v = valoresEmprestimo('C')
    expect(v[0]).toBe(1 * M)
    expect(v.at(-1)).toBe(10 * M)
    expect(v).toHaveLength(19)
  })
  it('3 planos: curto +5% em 5, medio +12% em 10, longo +30% em 20', () => {
    expect(simularEmprestimo(10 * M, 'curto')).toMatchObject({ total: 10.5 * M, parcela: 2.1 * M, parcelasRestantes: 5 })
    expect(simularEmprestimo(10 * M, 'medio')).toMatchObject({ total: 11.2 * M, parcela: 1.12 * M, parcelasRestantes: 10 })
    expect(simularEmprestimo(10 * M, 'longo')).toMatchObject({ total: 13 * M, parcela: 650_000, parcelasRestantes: 20 })
  })
  it('as parcelas somam exatamente o total (a ultima fecha a conta)', () => {
    for (const plano of ['curto', 'medio', 'longo'] as const) {
      let e: ReturnType<typeof simularEmprestimo> | null = simularEmprestimo(3.5 * M, plano)
      const total = e.total
      let pago = 0
      let vezes = 0
      while (e) {
        const r = pagarParcela(e)
        pago += r.pago
        vezes++
        e = r.emprestimo
      }
      expect(pago).toBe(total)
      expect(vezes).toBeLessThanOrEqual(simularEmprestimo(3.5 * M, plano).parcelasRestantes)
    }
  })
  it('pode: na temporada, caixa positivo, sem outro emprestimo e dentro do limite', () => {
    const ok = { temporadaEmAndamento: true, caixa: 0, divisao: 'C' as Divisao, emprestimo: null, valor: 5 * M }
    expect(problemaNoEmprestimo(ok)).toBeNull()
    expect(problemaNoEmprestimo({ ...ok, temporadaEmAndamento: false })).toBe(MSG_FINANCAS.foraDaTemporada)
    expect(problemaNoEmprestimo({ ...ok, caixa: -1 })).toBe(MSG_FINANCAS.vermelho)
    expect(problemaNoEmprestimo({ ...ok, emprestimo: simularEmprestimo(M, 'curto') })).toBe(MSG_FINANCAS.jaTemEmprestimo)
    expect(problemaNoEmprestimo({ ...ok, valor: 10.5 * M })).toBe(MSG_FINANCAS.acimaDoLimite)
    expect(problemaNoEmprestimo({ ...ok, valor: 1_250_000 })).toBe(MSG_FINANCAS.valorInvalido)
    expect(problemaNoEmprestimo({ ...ok, valor: 500_000 })).toBe(MSG_FINANCAS.valorInvalido)
  })
})

describe('venda forcada', () => {
  it('vende o mais caro que nao quebra os minimos nem o elenco de 18', () => {
    // 18 exatos: ninguem sai
    expect(jogadorParaVendaForcada(elenco())).toBeNull()
    // Com 1 extra, o meia de $ 9M pode sair (sobram 3 MEI); o atacante de $ 8M tambem
    const e = elenco([['GOL', 20 * M]])
    // O goleiro de $ 20M e o mais caro e ha 3 goleiros: ele sai
    expect(jogadorParaVendaForcada(e)?.precoBase).toBe(20 * M)
    expect(jogadorParaVendaForcada(elenco([['LAT', 1 * M]]))?.precoBase).toBe(9 * M)
  })
  it('nunca vende quem esta no minimo da posicao', () => {
    const soMinimos: JogadorDoElenco[] = elenco().filter((j) => j.posicao !== 'MEI').concat([
      { id: 'm1', nome: 'Craque', posicao: 'MEI', precoBase: 50 * M },
      { id: 'm2', nome: 'Meia', posicao: 'MEI', precoBase: 1 * M },
      { id: 'x1', nome: 'Extra', posicao: 'ZAG', precoBase: 1 * M },
      { id: 'x2', nome: 'Extra 2', posicao: 'ATA', precoBase: 2 * M },
    ])
    expect(soMinimos.length).toBeGreaterThan(18)
    expect(jogadorParaVendaForcada(soMinimos)?.nome).toBe('Jogador 11')
  })
  it('paga 75% do Preco Base', () => {
    expect(valorVendaForcada(20 * M)).toBe(15 * M)
  })
})

describe('rodada', () => {
  it('em casa: + cota + bilheteria - salarios - parcela', () => {
    const e = simularEmprestimo(5 * M, 'curto')
    const r = processarRodadaFinanceira(situacao({ caixa: 2 * M, emprestimo: e }), rodada({ emCasa: true }))
    expect(r.lancamentos.map((l) => l.tipo)).toEqual(['cota_tv', 'bilheteria', 'salarios', 'parcela'])
    expect(r.situacao.caixa).toBe(2 * M + 1 * M + 72_000 - 500_000 - e.parcela)
    expect(r.situacao.emprestimo?.parcelasRestantes).toBe(4)
    expect(r.lancamentos.find((l) => l.tipo === 'parcela')?.descricao).toBe('Parcela 1/5 do empréstimo')
  })
  it('fora de casa nao tem bilheteria', () => {
    const r = processarRodadaFinanceira(situacao(), rodada())
    expect(r.lancamentos.some((l) => l.tipo === 'bilheteria')).toBe(false)
  })
  it('no vermelho: juros de 3% por rodada e venda forcada na 3a rodada seguida', () => {
    const d = rodada({ folhaSalarial: 3 * M, elenco: elenco([['ATA', 20 * M]]) })
    let s = situacao({ caixa: 0 })
    const r1 = processarRodadaFinanceira(s, d) // 0 + 1 - 3 = -2M -> juros 60k
    expect(r1.situacao.caixa).toBe(-2 * M - 60_000)
    expect(r1.situacao.rodadasNoVermelho).toBe(1)
    expect(r1.vendido).toBeNull()
    expect(rodadasAteVendaForcada(1)).toBe(2)
    s = processarRodadaFinanceira(r1.situacao, d).situacao
    expect(s.rodadasNoVermelho).toBe(2)
    const r3 = processarRodadaFinanceira(s, d)
    expect(r3.vendido?.precoBase).toBe(20 * M)
    expect(r3.lancamentos.at(-1)).toMatchObject({ tipo: 'venda_forcada', valor: 15 * M })
    // A venda tirou o caixa do vermelho: a contagem zera
    expect(r3.situacao.caixa).toBeGreaterThanOrEqual(0)
    expect(r3.situacao.rodadasNoVermelho).toBe(0)
    expect(r3.situacao.moral).toBe(70)
  })
  it('sem ninguem para vender, a moral cai toda rodada no vermelho', () => {
    const r = processarRodadaFinanceira(situacao({ caixa: -5 * M, rodadasNoVermelho: 2 }), rodada())
    expect(r.vendido).toBeNull()
    expect(r.situacao.moral).toBe(65)
    expect(r.situacao.rodadasNoVermelho).toBe(3)
  })
  it('saindo do vermelho a contagem zera e a moral nao cai', () => {
    const r = processarRodadaFinanceira(situacao({ caixa: -100_000, rodadasNoVermelho: 2 }), rodada({ folhaSalarial: 0 }))
    expect(r.situacao.caixa).toBe(900_000)
    expect(r.situacao.rodadasNoVermelho).toBe(0)
    expect(r.situacao.moral).toBe(70)
  })
})

describe('simulacao C -> B -> A (meta: estadio maximo depois de 2 a 3 temporadas na Serie A)', () => {
  // Carreira realista (revista em 2026-12-21): orcamento de $ 63M, tecnico medio, 1 temporada na C,
  // 2 na B e a Serie A no meio da tabela. No comeco de cada temporada a diretoria reforca o elenco ate
  // o nivel da divisao (guardando 10 rodadas de salario) e so faz obra com o elenco no nivel; a viagem
  // de voo comercial (900 km) sai do caixa em todo jogo fora.
  const valorDoElenco = (ovr: number) => 11 * precoBasePorOvr(ovr) + 7 * precoBasePorOvr(55)
  // Copas da Carreira (Fases 3-5): o clube medio cai na 2a fase da Copa do Brasil (1 jogo em casa e 1
  // fora) e, na Serie A, meio da tabela nao vai para a Libertadores; `copasA` liga uma campanha extra
  // por temporada de Serie A (6 jogos de grupo, 3 em casa, e as oitavas fora)
  type JogoDeCopaSim = { copa: 'CB' | 'LIB'; emCasa: boolean; fase?: FasePartida }
  // O clube medio passa da 1a fase e cai na 2a (premio de $ 0,5M da 2a fase na economia 2)
  const CB_MEDIA: JogoDeCopaSim[] = [{ copa: 'CB', emCasa: true, fase: 'trinta_e_dois_avos' }, { copa: 'CB', emCasa: false, fase: 'dezesseis_avos' }]
  const LIB_GRUPOS: JogoDeCopaSim[] = [true, false, true, false, true, false, false].map((emCasa) => ({ copa: 'LIB', emCasa }))
  // Economia 1 (ligas antigas): $ 63M e o elenco de OVR 67. Economia 2 (ligas novas, 2026-12-29): $ 54M e o
  // melhor elenco que cabe guardando $ 6M (OVR ~63), com a cota, a premiacao e o premio por fase novos.
  function carreira(rodadasPorTemporada: number, copas: { cb: boolean; copasA: JogoDeCopaSim[] } = { cb: false, copasA: [] }, economia: VersaoEconomia = 1) {
    const orcamento = economia === 2 ? ORCAMENTO_PADRAO : 63 * M
    let ovrInicial = 67
    while (economia === 2 && valorDoElenco(ovrInicial) > orcamento - 6 * M) ovrInicial--
    let valor = valorDoElenco(ovrInicial)
    let caixa = orcamento - valor
    let minimoNaC = caixa
    let niveis: NivelEstadio = { ...NIVEL_1 }
    let obra: ObraEmAndamento | null = null
    const temporadas: Array<{ divisao: Divisao; rodadas: number; colocacao: number; ovrAlvo: number }> = [
      { divisao: 'C', rodadas: 29, colocacao: 2, ovrAlvo: 67 },
      { divisao: 'B', rodadas: rodadasPorTemporada, colocacao: 6, ovrAlvo: 71 },
      { divisao: 'B', rodadas: rodadasPorTemporada, colocacao: 3, ovrAlvo: 72 },
    ]
    for (let t = 1; t <= 8; t++) temporadas.push({ divisao: 'A', rodadas: rodadasPorTemporada, colocacao: 10, ovrAlvo: 77 })
    const maximoNaTemporada: number[] = []
    const elencoNoNivel: boolean[] = []
    for (const temp of temporadas) {
      const alvo = valorDoElenco(temp.ovrAlvo)
      const reforco = Math.min(Math.max(0, alvo - valor), Math.max(0, caixa - salarioPorRodada(valor) * 10))
      caixa -= reforco
      valor += reforco
      elencoNoNivel.push(valor >= alvo)
      const salario = salarioPorRodada(valor)
      for (let r = 0; r < temp.rodadas; r++) {
        const fora = r % 2 === 1
        const res = processarRodadaFinanceira(
          { caixa, moral: 70, emprestimo: null, rodadasNoVermelho: 0 },
          {
            divisao: temp.divisao, emCasa: !fora, noturno: false, niveis, obra, folhaSalarial: salario, elenco: [], economia,
            custosPreJogo: custosDoPreJogo({ visitante: fora, km: 900, divisao: temp.divisao, preparo: null }),
          },
        )
        caixa = res.situacao.caixa
        if (temp.divisao === 'C') minimoNaC = Math.min(minimoNaC, caixa)
        ;({ niveis, obra } = avancarObra(niveis, obra))
        if (!obra && valor >= alvo) {
          for (const setor of SETORES_ESTADIO) {
            const custo = custoProximaObra(niveis, setor)
            if (custo !== null && caixa - custo >= salario * 6) {
              caixa -= custo
              obra = { setor, rodadasRestantes: DURACAO_OBRA_RODADAS }
              break
            }
          }
        }
      }
      const jogosDeCopa = [...(copas.cb ? CB_MEDIA : []), ...(temp.divisao === 'A' ? copas.copasA : [])]
      for (const j of jogosDeCopa) {
        for (const l of contasDaRodadaDeCopa({
          copa: j.copa, fase: j.fase ?? 'grupos', emCasa: j.emCasa, divisao: temp.divisao, niveis, obra, folhaSalarial: salario, classico: false, economia,
          custosPreJogo: custosDoPreJogo({ visitante: !j.emCasa, km: j.copa === 'LIB' ? 2500 : 900, divisao: temp.divisao, preparo: null }),
        }))
          caixa += l.valor
      }
      caixa += premiacao(temp.divisao, temp.colocacao, economia)
      maximoNaTemporada.push(custoAteOMaximo(niveis) === 0 && !obra ? 1 : 0)
    }
    // Temporada (contando so a Serie A) em que o estadio ficou completo
    const indice = maximoNaTemporada.indexOf(1)
    return { temporadaNaA: indice < 0 ? Infinity : indice - 2, elencoNoNivelNaA: elencoNoNivel.slice(4), caixaFinal: caixa, ovrInicial, minimoNaC }
  }
  it('copas: a Copa do Brasil do clube medio quase nao mexe na meta; a Libertadores adianta, sem atropelar', () => {
    const sem = carreira(38)
    const comCB = carreira(38, { cb: true, copasA: [] })
    const comLib = carreira(38, { cb: true, copasA: LIB_GRUPOS })
    // Medido em 2026-12-27: estadio maximo na 2a temporada de A nos 3 casos; caixa final $ 761M, 775M e 873M
    expect(comCB.temporadaNaA).toBeGreaterThanOrEqual(2)
    expect(comCB.temporadaNaA).toBeLessThanOrEqual(3)
    expect(comLib.temporadaNaA).toBeGreaterThanOrEqual(1)
    expect(comLib.temporadaNaA).toBeLessThanOrEqual(comCB.temporadaNaA)
    expect(comCB.caixaFinal).toBeGreaterThan(sem.caixaFinal)
    expect(comLib.caixaFinal).toBeGreaterThan(comCB.caixaFinal)
  })
  it('turno e returno: estadio maximo na 2a ou 3a temporada da Serie A, sem largar o elenco', () => {
    const c = carreira(38)
    expect(c.temporadaNaA).toBeGreaterThanOrEqual(2)
    expect(c.temporadaNaA).toBeLessThanOrEqual(3)
    // Da 2a temporada da A em diante o elenco esta no nivel da divisao (com o tecnico, meio da tabela)
    expect(c.elencoNoNivelNaA.every(Boolean)).toBe(true)
  })
  it('turno unico: as contas sao por rodada, entao leva mais temporadas (mas chega)', () => {
    const t = carreira(19).temporadaNaA
    expect(t).toBeGreaterThan(3)
    expect(t).toBeLessThanOrEqual(8)
  })
  it('economia 2 ($ 66M com o banco v2, ganha mais jogando): meta do estadio mantida, turno unico mais rapido e a Serie C sem vermelho', () => {
    // Medido em 2026-12-29: elenco inicial OVR 63; turno e returno na 2a temporada da A (como a economia 1); turno unico
    // na 4a (era 6a); o caixa da Serie C nunca fica negativo (minimo ~$ 7M); caixa final ~$ 1,0 bilhao (era ~$ 775M)
    const tr = carreira(38, { cb: true, copasA: [] }, 2)
    const tu = carreira(19, { cb: true, copasA: [] }, 2)
    const antiga = carreira(38, { cb: true, copasA: [] }, 1)
    // Banco v2 (2027-01-01): $ 66M compram titulares de OVR ~67, no nivel dos melhores da Serie C v2 (68)
    expect(tr.ovrInicial).toBeGreaterThanOrEqual(65)
    expect(tr.ovrInicial).toBeLessThanOrEqual(67)
    expect(tr.temporadaNaA).toBeGreaterThanOrEqual(2)
    expect(tr.temporadaNaA).toBeLessThanOrEqual(3)
    expect(tr.elencoNoNivelNaA.every(Boolean)).toBe(true)
    expect(tu.temporadaNaA).toBeLessThan(carreira(19, { cb: true, copasA: [] }, 1).temporadaNaA)
    expect(tr.minimoNaC).toBeGreaterThan(0)
    // Ganha mais jogando, sem inflar demais o topo (no maximo 1,5x o caixa final da economia 1)
    expect(tr.caixaFinal).toBeGreaterThan(antiga.caixaFinal)
    expect(tr.caixaFinal).toBeLessThan(antiga.caixaFinal * 1.5)
  })
})

describe('economia 2 (ligas novas): mesmos numeros de testes/banco/teste_economia2.sql', () => {
  it('cota e premiacao maiores so na economia 2', () => {
    expect(cotaTv('C', false, 1, 2)).toBe(1_300_000)
    expect(cotaTv('B', false, 1, 2)).toBe(2_500_000)
    expect(cotaTv('A', true, 5, 2)).toBe(5_400_000)
    expect(cotaTv('A', true, 5)).toBe(4_800_000)
    expect(premiacao('C', 1, 2)).toBe(7_500_000)
    expect(premiacao('C', 4, 2)).toBe(2_500_000)
    expect(premiacao('C', 1)).toBe(6 * M)
    expect(economiaDaLiga({ modo: 'carreira', economia: 2 })).toBe(2)
    expect(economiaDaLiga({ modo: 'carreira' })).toBe(1)
    expect(economiaDaLiga(null)).toBe(1)
  })
  it('ingresso: popular enche, caro esvazia na fase ruim; contas inteiras iguais ao banco', () => {
    expect(bilheteria('C', 1, null)).toBe(72_000)
    expect(bilheteria('C', 1, null, { ingresso: 'popular', moral: 70 })).toBe(63_000)
    expect(bilheteria('C', 1, null, { ingresso: 'caro', moral: 70 })).toBe(76_000)
    expect(bilheteria('C', 1, null, { ingresso: 'caro', moral: 40 })).toBe(50_000)
    expect(bilheteria('A', 5, null, { ingresso: 'popular', moral: 70 })).toBe(2_800_000)
    expect(bilheteria('B', 2, { setor: 'arquibancada', rodadasRestantes: 1 }, { ingresso: 'popular', moral: 70 })).toBe(207_000)
    expect(precoDoIngresso('A', 'caro')).toBe(112)
  })
  it('ingresso popular: +2 de moral a cada jogo em casa', () => {
    const r = processarRodadaFinanceira(situacao({ caixa: 2 * M, moral: 70 }), rodada({ emCasa: true, ingresso: 'popular', economia: 2 }))
    expect(r.situacao.moral).toBe(72)
    expect(r.lancamentos.find((l) => l.tipo === 'cota_tv')?.valor).toBe(1_300_000)
    expect(r.lancamentos.find((l) => l.tipo === 'bilheteria')?.valor).toBe(63_000)
    const fora = processarRodadaFinanceira(situacao({ caixa: 2 * M, moral: 70 }), rodada({ emCasa: false, ingresso: 'popular', economia: 2 }))
    expect(fora.situacao.moral).toBe(70)
  })
  it('Banco: limite de 20 cotas e socorro so no vermelho (o que falta + $ 2M)', () => {
    const base = { temporadaEmAndamento: true, divisao: 'C' as const, emprestimo: null, economia: 2 as const }
    expect(limiteEmprestimo('C', 2)).toBe(26 * M)
    expect(problemaNoEmprestimo({ ...base, caixa: 1 * M, valor: 26 * M })).toBeNull()
    expect(problemaNoEmprestimo({ ...base, caixa: 1 * M, valor: 26.5 * M })).toBe(MSG_FINANCAS.acimaDoLimite)
    expect(problemaNoEmprestimo({ ...base, caixa: -3 * M, valor: 1 * M })).toBe(MSG_FINANCAS.vermelho)
    expect(limiteSocorro(-3 * M)).toBe(5 * M)
    expect(limiteSocorro(-3_200_000)).toBe(5.5 * M)
    expect(problemaNoEmprestimo({ ...base, caixa: -3 * M, valor: 5 * M, plano: 'socorro' })).toBeNull()
    expect(problemaNoEmprestimo({ ...base, caixa: -3 * M, valor: 5.5 * M, plano: 'socorro' })).toBe(MSG_FINANCAS.acimaDoSocorro)
    expect(problemaNoEmprestimo({ ...base, caixa: 1 * M, valor: 1 * M, plano: 'socorro' })).toBe(MSG_FINANCAS.socorroSoNoVermelho)
    expect(problemaNoEmprestimo({ ...base, economia: 1, caixa: -1 * M, valor: 1 * M, plano: 'socorro' })).toBe(MSG_FINANCAS.socorroNaoExiste)
    const e = simularEmprestimo(5 * M, 'socorro')
    expect([e.total, e.parcela, e.parcelasRestantes]).toEqual([6 * M, 600_000, 10])
  })
  it('Copa do Brasil: premio por fase e bilheteria 70/30; a organizacao paga o voo comercial', () => {
    const jogo = { copa: 'CB' as const, fase: 'oitavas' as const, divisao: 'C' as const, niveis: NIVEL_1, obra: null, folhaSalarial: 500_000, classico: false, custosPreJogo: [], economia: 2 as const }
    const mandante = { divisao: 'C' as const, niveis: NIVEL_1, obra: null, ingresso: { ingresso: 'popular' as const, moral: 72 } }
    const casa = contasDaRodadaDeCopa({ ...jogo, emCasa: true, ingresso: mandante.ingresso, estadioDoMandante: mandante })
    const fora = contasDaRodadaDeCopa({ ...jogo, emCasa: false, estadioDoMandante: mandante })
    expect(casa.reduce((a, l) => a + l.valor, 0)).toBe(2_044_000)
    expect(fora.reduce((a, l) => a + l.valor, 0)).toBe(2_019_000)
    expect(casa.find((l) => l.tipo === 'premiacao')?.descricao).toBe('Premiação: chegou às oitavas da Copa do Brasil')
    expect(fora.find((l) => l.tipo === 'bilheteria')?.descricao).toBe('Bilheteria do mandante (30%)')
    // Economia 1: sem premio de fase e o visitante sem bilheteria
    expect(contasDaRodadaDeCopa({ ...jogo, economia: 1, emCasa: false }).some((l) => l.tipo === 'premiacao' || l.tipo === 'bilheteria')).toBe(false)
    const fretado = custosDoPreJogo({ visitante: true, km: 2000, divisao: 'C', preparo: { transporte: 'fretado' } as PreparoDoClube, viagemPaga: true })
    expect(fretado[0].valor).toBe(custoViagem('fretado', 2000, 'C') - custoViagem('comercial', 2000, 'C'))
    expect(custosDoPreJogo({ visitante: true, km: 2000, divisao: 'C', preparo: null, viagemPaga: true })).toEqual([])
  })
})

describe('telas', () => {
  it('previsao da rodada: em casa soma a bilheteria; a parcela sai nas duas', () => {
    const e = simularEmprestimo(5 * M, 'curto')
    const p = previsaoDaRodada('C', NIVEL_1, null, 900_000, e)
    expect(p).toEqual({ cota: 1 * M, bilheteria: 72_000, salarios: 900_000, parcela: e.parcela, saldoFora: 100_000 - e.parcela, saldoEmCasa: 172_000 - e.parcela })
  })
  it('resumo do extrato por grupo, na ordem da tela', () => {
    const r = resumoDoExtrato([
      { tipo: 'salarios', valor: -500_000 },
      { tipo: 'orcamento_inicial', valor: 70 * M },
      { tipo: 'leilao', valor: -10 * M },
      { tipo: 'compra', valor: -5 * M },
      { tipo: 'cota_tv', valor: 1 * M },
      { tipo: 'cota_tv', valor: 1 * M },
      { tipo: 'desconhecido', valor: 1 },
    ])
    expect(r).toEqual([
      { rotulo: 'Orçamento inicial da diretoria', valor: 70 * M },
      { rotulo: 'Mercado (compras e vendas)', valor: -15 * M },
      { rotulo: 'Cota de TV', valor: 2 * M },
      { rotulo: 'Salários', valor: -500_000 },
      { rotulo: 'Outros', valor: 1 },
    ])
  })
  it('folha do Negociador e 10% menor; obra so com caixa', () => {
    expect(folhaSalarial([300_000, 200_000], null)).toBe(500_000)
    expect(folhaSalarial([300_000, 200_000], 'negociador')).toBe(450_000)
    expect(problemaParaComecarObra('temporada', NIVEL_1, null, 'arquibancada', 3 * M)).toBeNull()
    expect(problemaParaComecarObra('temporada', NIVEL_1, null, 'arquibancada', 2.95 * M)).toBe(MSG_FINANCAS.semDinheiroObra)
    expect(problemaParaComecarObra('temporada', NIVEL_1, null, 'arquibancada', -1)).toBe(MSG_FINANCAS.vermelho)
    expect(problemaParaComecarObra('mercado', NIVEL_1, null, 'arquibancada', 99 * M)).toMatch(/campeonato começar/)
  })
})

describe('leilao da divida', () => {
  const aberto = (o: Partial<LeilaoDivida> = {}): LeilaoDivida => ({ vendedorId: 'eva', precoMinimo: 15 * M, lanceAtual: 0, liderClubeId: null, aberto: true, ...o })
  const lance = (o: Partial<Parameters<typeof problemaNoLanceDivida>[0]> = {}) =>
    problemaNoLanceDivida({ leilao: aberto(), clubeId: 'edu', arquetipo: null, temporadaEmAndamento: true, caixa: 30 * M, valor: 15 * M, ...o })

  it('o lance minimo e o que o banco adiantou (75% do Preco Base); depois, + incremento', () => {
    expect(precoMinimoLeilaoDivida(20 * M)).toBe(15 * M)
    expect(lanceMinimoDivida(aberto(), null)).toBe(15 * M)
    expect(lanceMinimoDivida(aberto({ lanceAtual: 16 * M, liderClubeId: 'bia' }), null)).toBe(16.5 * M)
    expect(lanceMinimoDivida(aberto({ lanceAtual: 16 * M, liderClubeId: 'bia' }), 'negociador')).toBe(16.25 * M)
  })
  it('pode: amigo com caixa, no minimo ou acima', () => {
    expect(lance()).toBeNull()
    expect(lance({ valor: 18 * M })).toBeNull()
    expect(lance({ leilao: aberto({ lanceAtual: 16 * M, liderClubeId: 'bia' }), valor: 16.5 * M })).toBeNull()
  })
  it('nao pode: o proprio endividado, quem ja lidera, abaixo do minimo, sem caixa, no vermelho, encerrado', () => {
    expect(lance({ clubeId: 'eva' })).toBe(MSG_LEILAO_DIVIDA.vendedor)
    expect(lance({ leilao: aberto({ lanceAtual: 16 * M, liderClubeId: 'edu' }), valor: 20 * M })).toBe(MSG_LEILAO_DIVIDA.jaLidera)
    expect(lance({ valor: 14.95 * M })).toBe(MSG_LEILAO_DIVIDA.abaixoDoMinimo)
    expect(lance({ leilao: aberto({ lanceAtual: 16 * M, liderClubeId: 'bia' }), valor: 16.25 * M })).toBe(MSG_LEILAO_DIVIDA.abaixoDoMinimo)
    expect(lance({ valor: 15_010_000 })).toBe(MSG_LEILAO_DIVIDA.valorInvalido)
    expect(lance({ caixa: 14 * M })).toBe(MSG_LEILAO_DIVIDA.semCaixa)
    expect(lance({ caixa: -1 })).toBe(MSG_LEILAO_DIVIDA.vermelho)
    expect(lance({ leilao: aberto({ aberto: false }) })).toBe(MSG_LEILAO_DIVIDA.encerrado)
    expect(lance({ temporadaEmAndamento: false })).toBe(MSG_LEILAO_DIVIDA.foraDaTemporada)
  })
  it('fecha: o maior lance leva e o que passa do minimo vai para o endividado', () => {
    expect(resolverLeilaoDivida(aberto({ lanceAtual: 16 * M, liderClubeId: 'edu' }), 20 * M)).toEqual({
      resultado: 'vendido',
      compradorId: 'edu',
      pagoPeloComprador: 16 * M,
      diferencaParaVendedor: 1 * M,
    })
  })
  it('fecha sem lances, ou com o vencedor sem o dinheiro: o jogador fica livre', () => {
    expect(resolverLeilaoDivida(aberto(), 99 * M)).toEqual({ resultado: 'livre' })
    expect(resolverLeilaoDivida(aberto({ lanceAtual: 16 * M, liderClubeId: 'edu' }), 15 * M)).toEqual({ resultado: 'livre' })
  })
})

describe('classico e pre-jogo nas contas da rodada', () => {
  it('classico dobra a bilheteria e a viagem sai do caixa', () => {
    const s = { caixa: 10_000_000, moral: 70, emprestimo: null, rodadasNoVermelho: 0 }
    const niveis = { arquibancada: 1, gramado: 1, ct: 1, iluminacao: 1 }
    const d = { divisao: 'C' as const, emCasa: true, noturno: false, niveis, obra: null, folhaSalarial: 0, elenco: [] }
    const normal = processarRodadaFinanceira(s, d)
    const classico = processarRodadaFinanceira(s, { ...d, classico: true })
    const renda = (r: typeof normal) => r.lancamentos.find((l) => l.tipo === 'bilheteria')?.valor ?? 0
    expect(renda(classico)).toBe(2 * renda(normal))
    expect(classico.lancamentos.find((l) => l.tipo === 'bilheteria')?.descricao).toBe('Bilheteria (clássico)')
    const viajou = processarRodadaFinanceira(s, { ...d, emCasa: false, custosPreJogo: [{ tipo: 'viagem', descricao: 'Viagem', valor: 300_000 }] })
    expect(viajou.lancamentos.find((l) => l.tipo === 'viagem')?.valor).toBe(-300_000)
  })
})
