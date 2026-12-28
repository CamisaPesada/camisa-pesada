// TEMPORADA INTEIRA COM 6 TECNICOS E A VIRADA (pedido do dono em 2026-12-28: "uma temporada inteira com 6
// tecnicos... incluindo a transicao de uma temporada para outra. Questao de funcionalidade e de economia" e "bem
// enfatico em relacao a economia": o campeao da Serie C ganha $ 6M; da para montar time para a Serie B?).
// Liga nova de Carreira com as copas no banco de TESTE: 3 tecnicos montam o elenco barato e 3 o mais forte que
// cabe na verba; jogam todas as rodadas (Series, copas, fases finais, classicos ao vivo, penaltis), mexem no
// Mercado Aberto (comprar, vender, renovar, responder propostas da IA), viram a temporada e jogam 2 rodadas da
// seguinte. ECONOMIA: depois de cada rodada e de cada negocio o caixa de cada tecnico precisa andar exatamente o
// que o extrato lancou (nada some, nada aparece); no fim sai o diagnostico (quanto cada um juntou, de onde veio,
// e quanto custa um elenco da Serie B). So roda pela automacao carga.yml com CARGA_TESTE=temporada.
import { describe, expect, test } from 'vitest'
import type { Clube, LancamentoExtrato } from '../../src/tipos/dominio'
import {
  abrirSedes,
  cadaUm,
  corridas,
  jogarRodada,
  ligaComMercadoFechado,
  medidas,
  medir,
  medirOuRecusa,
  milhoes,
  publicarResumo,
  tabelaDeTempos,
  URL_BANCO,
  type Bot,
  type Contexto,
  type Sede,
  apagarLigaDoTeste,
} from './comum'

/** Uma diferenca entre o que o caixa andou e o que o extrato lancou. */
interface Diferenca {
  tecnico: string
  momento: string
  andou: number
  lancado: number
  tipos: string
}

interface Livro {
  caixa: number
  vistos: Set<string>
}

const livros = new Map<string, Livro>()
const diferencas: Diferenca[] = []
const conferencias: string[] = []
const checagensDaVirada: Array<{ item: string; ok: boolean; detalhe: string }> = []
const linhaDoCaixa: Array<{ momento: string; caixas: number[] }> = []
const extratos = new Map<string, LancamentoExtrato[]>()
let diagnostico = ''

/** Caixa x extrato: o quanto o caixa andou desde a ultima foto tem que ser a soma dos lancamentos novos. */
async function conferirCaixa(b: Bot, clube: Clube, temporadas: readonly number[], momento: string): Promise<void> {
  const linhas = (await Promise.all(temporadas.map((t) => medir('Estadio & Caixa: extrato', () => b.repo.listarExtrato(clube.id, t))))).flat()
  extratos.set(clube.id, linhas)
  const livro = livros.get(clube.id)
  if (!livro) {
    livros.set(clube.id, { caixa: clube.caixa, vistos: new Set(linhas.map((l) => l.id)) })
    return
  }
  const novos = linhas.filter((l) => !livro.vistos.has(l.id))
  const lancado = novos.reduce((s, l) => s + l.valor, 0)
  const andou = clube.caixa - livro.caixa
  conferencias.push(momento)
  if (Math.abs(andou - lancado) > 1) {
    const tipos = [...new Set(novos.map((l) => l.tipo))].join(', ') || 'nenhum lancamento'
    diferencas.push({ tecnico: b.apelido, momento, andou, lancado, tipos })
  }
  livro.caixa = clube.caixa
  for (const l of novos) livro.vistos.add(l.id)
}

async function clubeAtual(b: Bot, ligaId: string): Promise<Clube> {
  const cs = await medir('Sede: lista de clubes', () => b.repo.listarClubes(ligaId))
  return cs.find((c) => c.id === b.clube!.id)!
}

function temporadasAte(t: number): number[] {
  return Array.from({ length: t }, (_, i) => i + 1)
}

async function conferirTodos(ctx: Contexto, sedes: readonly Sede[], momento: string): Promise<void> {
  const t = sedes[0].l.temporadaAtual
  await cadaUm(ctx.bots, (b) => conferirCaixa(b, sedes[b.n].cs.find((c) => c.id === b.clube!.id)!, temporadasAte(t), momento))
  linhaDoCaixa.push({ momento, caixas: ctx.bots.map((b) => sedes[b.n].cs.find((c) => c.id === b.clube!.id)!.caixa) })
}

const MINIMO: Record<string, number> = { GOL: 2, ZAG: 3, LAT: 2, VOL: 2, MEI: 2, ATA: 2 }

/** Mercado Aberto antes da bola rolar: cada tecnico compra um livre barato, vende quem sobra e renova um contrato. */
async function mexerNoMercado(ctx: Contexto, sedes: readonly Sede[], quando: string): Promise<void> {
  const t = sedes[0].l.temporadaAtual
  await cadaUm(ctx.bots, async (b) => {
    const { js, cs } = sedes[b.n]
    const meu = cs.find((c) => c.id === b.clube!.id)!
    const elenco = js.filter((j) => j.clubeId === meu.id)
    // Comprar: o livre mais barato que cabe com folga
    // cada tecnico mira um livre diferente (o n-esimo mais barato): todos compram ao mesmo tempo
    const livre = js.filter((j) => !j.clubeId && j.precoBase <= meu.caixa * 0.25).sort((x, y) => x.precoBase - y.precoBase || x.id.localeCompare(y.id))[b.n]
    if (livre) {
      const ok = await medirOuRecusa('Mercado Aberto: comprar livre', /caixa|vermelho|Leilão da Dívida|já tem clube|fecha|não está à venda/i, () => b.repo.mercadoComprar(livre.id))
      if (ok !== null) await conferirCaixa(b, await clubeAtual(b, ctx.liga.id), temporadasAte(t), `${quando}: comprar livre`)
    }
    // Vender para a IA: o pior de uma posicao que sobra, sem trava de revenda
    const porPos = (pos: string) => elenco.filter((j) => j.posicao === pos).length
    const vendivel = elenco
      .filter((j) => porPos(j.posicao) > MINIMO[j.posicao] && !(j.travaRevenda && j.travaRevenda > 0))
      .sort((x, y) => x.overall - y.overall)[0]
    if (vendivel && elenco.length + (livre ? 1 : 0) > 19) {
      const ok = await medirOuRecusa('Mercado Aberto: vender para a IA', /caixa|nenhum clube|18|mínimo|travad/i, () => b.repo.mercadoVender(vendivel.id))
      if (ok !== null) await conferirCaixa(b, await clubeAtual(b, ctx.liga.id), temporadasAte(t), `${quando}: vender para a IA`)
    }
    // Renovar: o titular de menor reputacao com contrato terminando primeiro
    const renovar = elenco.filter((j) => j.contratoAte != null).sort((x, y) => (x.contratoAte ?? 0) - (y.contratoAte ?? 0) || (x.reputacao ?? 1) - (y.reputacao ?? 1) || y.overall - x.overall)[0]
    if (renovar) {
      const ok = await medirOuRecusa('Mercado Aberto: renovar contrato', /renova|caixa|vermelho/i, () => b.repo.renovarContrato(renovar.id))
      if (ok !== null) await conferirCaixa(b, await clubeAtual(b, ctx.liga.id), temporadasAte(t), `${quando}: renovar contrato`)
    }
  })
}

let propostasRespondidas = 0

/** Propostas da IA: os tecnicos pares aceitam, os impares recusam (o caixa e conferido depois). */
async function responderPropostas(ctx: Contexto, temporada: number, quando: string): Promise<void> {
  await cadaUm(ctx.bots, async (b) => {
    const abertas = (await medir('Sininho: propostas da IA', () => b.repo.listarPropostasIA(ctx.liga.id))).filter((p) => p.status === 'aberta')
    for (const p of abertas) {
      const aceitar = b.n % 2 === 0
      const ok = await medirOuRecusa('Mercado Aberto: responder proposta da IA', /expir|não está mais|desist|fecha|18|mínimo/i, () => b.repo.responderPropostaIA(p.id, aceitar))
      if (ok === null) continue
      propostasRespondidas++
      await conferirCaixa(b, await clubeAtual(b, ctx.liga.id), temporadasAte(temporada), `${quando}: proposta da IA ${aceitar ? 'aceita' : 'recusada'}`)
    }
  })
}

/** Joga rodadas ate a temporada acabar (ou ate o limite); devolve quantas rodadas fechou. */
async function jogarAte(ctx: Contexto, temporada: number, limite: number): Promise<{ rodadas: number; comTecnico: number; sedes: Sede[] }> {
  let rodadas = 0
  let comTecnico = 0
  for (;;) {
    const sedes = await abrirSedes(ctx)
    const l = sedes[0].l
    await conferirTodos(ctx, sedes, `T${l.temporadaAtual} antes da rodada ${l.rodadaAtual}`)
    if (l.temporadaAtual !== temporada || (l.status !== 'temporada' && l.status !== 'mata_mata') || rodadas >= limite) return { rodadas, comTecnico, sedes }
    if (l.rodadaAtual === 4 || l.rodadaAtual === 14) await mexerNoMercado(ctx, sedes, `T${temporada} R${l.rodadaAtual} Mercado Aberto`)
    await responderPropostas(ctx, temporada, `T${temporada} R${l.rodadaAtual}`)
    // Depois de mexer no mercado a Sede e lida de novo (elencos mudaram)
    const atual = l.rodadaAtual === 4 || l.rodadaAtual === 14 ? await abrirSedes(ctx) : sedes
    const antes = l.rodadaAtual
    if ((await jogarRodada(ctx, atual)) > 0) comTecnico++
    rodadas++
    const depois = await medir('Liga: consultar status', () => ctx.bots[0].repo.carregarLiga(ctx.liga.id))
    expect(depois && (depois.rodadaAtual !== antes || depois.status !== l.status || depois.temporadaAtual !== l.temporadaAtual), `a rodada ${antes} nao fechou`).toBe(true)
    expect(rodadas, 'rodadas demais na temporada').toBeLessThan(120)
  }
}

/** Soma do extrato da temporada por tipo de lancamento. */
function porTipo(linhas: readonly LancamentoExtrato[], temporada: number): Map<string, number> {
  const m = new Map<string, number>()
  for (const l of linhas.filter((x) => x.temporada === temporada)) m.set(l.tipo, (m.get(l.tipo) ?? 0) + l.valor)
  return m
}

const mediana = (v: readonly number[]) => {
  const o = [...v].sort((a, b) => a - b)
  return o.length ? o[Math.floor(o.length / 2)] : 0
}

/** Quanto custa um elenco da Serie B: o valor dos 18 melhores de cada clube da IA e os titulares (11 melhores). */
function diagnosticoDaSerieB(sede: Sede, ctx: Contexto): string {
  const serieB = sede.cs.filter((c) => c.divisao === 'B' && !c.donoId)
  const resumoDe = (clubeId: string) => {
    const elenco = sede.js.filter((j) => j.clubeId === clubeId).sort((a, b) => b.overall - a.overall)
    const titulares = elenco.slice(0, 11)
    return {
      valor18: elenco.slice(0, 18).reduce((s, j) => s + j.precoBase, 0),
      ovrTitulares: titulares.reduce((s, j) => s + j.overall, 0) / Math.max(1, titulares.length),
      folha: elenco.reduce((s, j) => s + j.salario, 0),
    }
  }
  const bs = serieB.map((c) => resumoDe(c.id))
  const ovrB = mediana(bs.map((x) => x.ovrTitulares))
  // Preco de mercado de um titular no nivel medio da Serie B (OVR da mediana +-1) e de um reserva barato (OVR 55-60)
  const precoDe = (min: number, max: number) => mediana(sede.js.filter((j) => j.overall >= min && j.overall <= max).map((j) => j.precoBase))
  const titularB = precoDe(Math.round(ovrB) - 1, Math.round(ovrB) + 1)
  const reserva = precoDe(55, 60)
  const timeB = 11 * titularB + 7 * reserva
  const linhas = ctx.bots.map((b) => {
    const meu = sede.cs.find((c) => c.id === b.clube!.id)!
    const r = resumoDe(meu.id)
    return `| ${b.apelido} (${b.estrategia}) | Serie ${meu.divisao} | ${milhoes(meu.caixa)} | ${r.ovrTitulares.toFixed(1)} | ${milhoes(r.valor18)} | ${milhoes(r.folha)} |`
  })
  return [
    '#### Diagnostico: da para montar time de Serie B?',
    '',
    `- Clubes da IA na Serie B: ${serieB.length}. Titulares (11 melhores) com OVR medio de ${ovrB.toFixed(1)} (mediana dos clubes).`,
    `- Valor dos 18 melhores de um clube da Serie B: mediana ${milhoes(mediana(bs.map((x) => x.valor18)))}, o mais barato ${milhoes(Math.min(...bs.map((x) => x.valor18)))}.`,
    `- Folha por rodada de um clube da Serie B: mediana ${milhoes(mediana(bs.map((x) => x.folha)))}.`,
    `- Para ter 11 titulares no nivel medio da Serie B (OVR ~${Math.round(ovrB)}, ~${milhoes(titularB)} cada) e 7 reservas baratos (OVR 55-60, ~${milhoes(reserva)}): ~${milhoes(timeB)}.`,
    '',
    '| Tecnico | Divisao agora | Caixa | OVR dos titulares | Valor dos 18 melhores | Folha por rodada |',
    '|---|---|---|---|---|---|',
    ...linhas,
  ].join('\n')
}

function relatorioDaEconomia(ctx: Contexto | null): string {
  if (!ctx) return ''
  const tipos = new Set<string>()
  const porBot = ctx.bots.map((b) => {
    const m = porTipo(extratos.get(b.clube!.id) ?? [], 1)
    for (const k of m.keys()) tipos.add(k)
    return m
  })
  const ordem = [...tipos].sort()
  const tabela = [
    `| Tipo (temporada 1) | ${ctx.bots.map((b) => `${b.apelido} (${b.estrategia})`).join(' | ')} |`,
    `|---|${ctx.bots.map(() => '---').join('|')}|`,
    ...ordem.map((t) => `| ${t} | ${porBot.map((m) => milhoes(m.get(t) ?? 0)).join(' | ')} |`),
    `| **Saldo da temporada** | ${porBot.map((m) => `**${milhoes([...m.values()].reduce((s, v) => s + v, 0))}**`).join(' | ')} |`,
  ]
  const caixa = linhaDoCaixa.filter((_, i) => i % 3 === 0 || i === linhaDoCaixa.length - 1).map((l) => `| ${l.momento} | ${l.caixas.map(milhoes).join(' | ')} |`)
  return [
    '### Economia',
    '',
    `Conferencias caixa x extrato: ${conferencias.length}. Diferencas: **${diferencas.length}**. Propostas da IA respondidas: ${propostasRespondidas}.`,
    diferencas.length ? ['', '| Tecnico | Momento | Caixa andou | Extrato lancou | Lancamentos |', '|---|---|---|---|---|', ...diferencas.slice(0, 40).map((d) => `| ${d.tecnico} | ${d.momento} | ${milhoes(d.andou)} | ${milhoes(d.lancado)} | ${d.tipos} |`)].join('\n') : '',
    '',
    '#### Receitas e despesas por tipo',
    '',
    ...tabela,
    '',
    '#### Caixa ao longo da temporada',
    '',
    `| Momento | ${ctx.bots.map((b) => b.apelido).join(' | ')} |`,
    `|---|${ctx.bots.map(() => '---').join('|')}|`,
    ...caixa,
    '',
    diagnostico,
    '',
    '### Virada de temporada',
    '',
    '| Conferencia | Situacao | Detalhe |',
    '|---|---|---|',
    ...checagensDaVirada.map((c) => `| ${c.item} | ${c.ok ? 'ok' : 'FALHOU'} | ${c.detalhe} |`),
  ].join('\n')
}

describe.skipIf(!URL_BANCO.startsWith('https://') || process.env.CARGA_TESTE !== 'temporada')('temporada inteira: 6 tecnicos e a virada', () => {
  test('liga nova, temporada 1 inteira, virada e 2 rodadas da temporada 2', async () => {
    let ctx: Contexto | null = null
    let rodadas1 = 0
    let rodadasComTecnico = 0
    let trofeus = ''
    try {
      ctx = await ligaComMercadoFechado(['barato', 'barato', 'barato', 'forte', 'forte', 'forte'])
      const c = ctx

      // Temporada 1 inteira
      const t1 = await jogarAte(c, 1, 200)
      rodadas1 = t1.rodadas
      rodadasComTecnico = t1.comTecnico
      const fim = t1.sedes
      expect(fim[0].l.status, 'a temporada 1 terminou').toBe('entre_temporadas')
      const ts = await medir('Sala de Trofeus', () => c.bots[0].repo.listarTrofeus(c.liga.id))
      const nossos = new Set(c.bots.map((b) => b.clube!.id))
      trofeus = ts
        .filter((t) => nossos.has(t.clubeId))
        .map((t) => `${c.bots.find((b) => b.clube!.id === t.clubeId)!.apelido}: ${t.tipo}${t.divisao ? ` (${t.divisao})` : ''}`)
        .join('; ')
      // Mercado Aberto entre as temporadas tambem mexe no caixa
      await responderPropostas(c, 1, 'Entre temporadas')

      // Virada: foto antes (idade, moral, caixa), todos prontos e o criador comeca a temporada 2
      const antes = await abrirSedes(c)
      await conferirTodos(c, antes, 'Fim da temporada 1')
      const idadeAntes = new Map(antes[0].js.filter((j) => j.clubeId && nossos.has(j.clubeId)).map((j) => [j.id, j.idade]))
      const caixaAntes = new Map(c.bots.map((b) => [b.clube!.id, antes[0].cs.find((x) => x.id === b.clube!.id)!.caixa]))
      const divisaoAntes = new Map(c.bots.map((b) => [b.clube!.id, antes[0].cs.find((x) => x.id === b.clube!.id)!.divisao]))
      await cadaUm(c.bots, (b) => medir('Virada: estou pronto', () => b.repo.confirmarVirada(c.liga.id)))
      const nova = await medir('Virada: comecar a temporada 2 (criador)', () => c.bots[0].repo.virarTemporada(c.liga.id))
      const depois = await abrirSedes(c)
      await conferirTodos(c, depois, 'Virada para a temporada 2')
      const l2 = depois[0].l
      checagensDaVirada.push({ item: 'Temporada nova', ok: nova === 2 && l2.temporadaAtual === 2, detalhe: `virarTemporada devolveu ${nova}; liga na temporada ${l2.temporadaAtual}, status ${l2.status}` })
      const mesmos = depois[0].js.filter((j) => idadeAntes.has(j.id))
      const idadeErrada = mesmos.filter((j) => j.idade !== idadeAntes.get(j.id)! + 1)
      checagensDaVirada.push({ item: 'Todos fizeram +1 ano', ok: mesmos.length > 0 && idadeErrada.length === 0, detalhe: `${mesmos.length} jogadores conferidos, ${idadeErrada.length} com a idade errada` })
      const saiu = idadeAntes.size - mesmos.length
      checagensDaVirada.push({ item: 'Saidas (aposentadoria, fim de contrato)', ok: true, detalhe: `${saiu} jogadores dos 6 elencos sairam na virada` })
      for (const b of c.bots) {
        const meu = depois[0].cs.find((x) => x.id === b.clube!.id)!
        const elenco = depois[0].js.filter((j) => j.clubeId === meu.id)
        const cai = divisaoAntes.get(meu.id) !== meu.divisao ? `Serie ${divisaoAntes.get(meu.id)} -> ${meu.divisao}` : `fica na Serie ${meu.divisao}`
        checagensDaVirada.push({
          item: `${b.apelido}: moral, elenco e caixa`,
          ok: (meu.moral === 70 || meu.moral === 30) && elenco.length >= 18,
          detalhe: `moral ${meu.moral}, elenco ${elenco.length}, caixa ${milhoes(caixaAntes.get(meu.id)!)} -> ${milhoes(meu.caixa)}, ${cai}`,
        })
      }
      checagensDaVirada.push({ item: 'Calendario novo', ok: depois[0].ps.length > 0 && depois[0].ps.every((p) => p.temporada === 2), detalhe: `${depois[0].ps.length} jogos na temporada 2` })
      diagnostico = diagnosticoDaSerieB(depois[0], c)

      // Duas rodadas da temporada 2
      const t2 = await jogarAte(c, 2, 2)
      checagensDaVirada.push({ item: 'Temporada 2 andando', ok: t2.rodadas === 2, detalhe: `${t2.rodadas} rodadas fechadas, liga na rodada ${t2.sedes[0].l.rodadaAtual}` })

      for (const b of c.bots) expect(b.eventos, `tempo real do ${b.apelido}`).toBeGreaterThan(0)
    } finally {
      for (const parar of ctx?.pararOuvir ?? []) parar()
      publicarResumo(
        [
          tabelaDeTempos('Temporada inteira com 6 tecnicos e a virada (banco de TESTE)'),
          '',
          `Rodadas da temporada 1: ${rodadas1} (${rodadasComTecnico} com jogo de tecnico). Recusas de regra: ${corridas.length}.`,
          `Trofeus dos tecnicos: ${trofeus || 'nenhum'}`,
          `Eventos de tempo real recebidos por tecnico: ${ctx?.bots.map((b) => b.eventos).join(', ') ?? ''}`,
          '',
          relatorioDaEconomia(ctx),
        ].join('\n'),
      )
      await apagarLigaDoTeste(ctx)
    }
    expect(medidas.filter((m) => m.erro)).toEqual([])
    expect(diferencas).toEqual([])
    expect(checagensDaVirada.filter((c) => !c.ok)).toEqual([])
  })
})
