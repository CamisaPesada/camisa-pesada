// Pecas dos testes de carga (testes/carga): os tecnicos falsos, o cronometro de cada chamada, a liga nova ate o
// Mercado Inicial fechar e a rodada jogada como as telas jogam. Usadas pelo teste de 2 rodadas (carga.test.ts)
// e pelo da temporada inteira com a virada (temporada.test.ts). Tudo pelo MESMO codigo do jogo
// (src/dados/repoSupabase.ts e as regras de src/lib), so no banco de TESTE.
import { appendFileSync } from 'node:fs'
import { expect, vi } from 'vitest'
import type { Repositorio } from '../../src/dados/repositorio'
import type { Clube, Jogador, Liga, LigaResumo, Partida, Perfil } from '../../src/tipos/dominio'

export const URL_BANCO = process.env.VITE_SUPABASE_URL ?? ''
export const TECNICOS = 6
const PIN = '2323'
const LANCE = 500_000
/** Acima disto a chamada e "lenta" no resumo; o banco gratuito corta a consulta em 8 s. */
export const LENTO_MS = 3_000

interface Medida {
  etapa: string
  ms: number
  erro: string | null
}
export const medidas: Medida[] = []
/** Recusas esperadas de quem disputa (outro tecnico cobriu antes, ja esta ganhando): nao sao erro do jogo. */
export const corridas: string[] = []

export async function medir<T>(etapa: string, fn: () => Promise<T>): Promise<T> {
  const inicio = performance.now()
  try {
    const r = await fn()
    medidas.push({ etapa, ms: performance.now() - inicio, erro: null })
    return r
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    medidas.push({ etapa, ms: performance.now() - inicio, erro: msg })
    throw e
  }
}

/** Como medir, mas a recusa que bate no padrao e regra do jogo (nao erro): devolve null e anota a recusa. */
export async function medirOuRecusa<T>(etapa: string, recusaEsperada: RegExp, fn: () => Promise<T>): Promise<T | null> {
  try {
    return await medir(etapa, fn)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    if (!recusaEsperada.test(msg)) throw e
    medidas.pop()
    corridas.push(`${etapa}: ${msg}`)
    return null
  }
}

export const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms))
export const cadaUm = <T, R>(lista: readonly T[], fn: (x: T, i: number) => Promise<R>) => Promise.all(lista.map(fn))
export const milhoes = (v: number) => `$ ${(v / 1_000_000).toFixed(2)}M`

/** Como o tecnico monta o elenco no Mercado Inicial. */
export type Estrategia = 'barato' | 'forte'

export interface Bot {
  n: number
  apelido: string
  repo: Repositorio
  perfil: Perfil
  clube: Clube | null
  eventos: number
  estrategia: Estrategia
}

/** Cada tecnico com o proprio cliente do Supabase: o modulo e carregado de novo (sessao propria). */
async function novoRepo(): Promise<Repositorio> {
  vi.resetModules()
  const m = await import('../../src/dados/repoSupabase')
  return m.criarRepoSupabase()
}

export function tabelaDeTempos(titulo: string): string {
  const etapas = [...new Set(medidas.map((m) => m.etapa))]
  const linhas = etapas.map((etapa) => {
    const ms = medidas.filter((m) => m.etapa === etapa)
    const tempos = ms.map((m) => m.ms).sort((a, b) => a - b)
    const media = tempos.reduce((s, t) => s + t, 0) / tempos.length
    const max = tempos[tempos.length - 1]
    const erros = ms.filter((m) => m.erro).length
    const lentas = tempos.filter((t) => t > LENTO_MS).length
    const selo = erros > 0 ? 'ERRO' : max > LENTO_MS ? 'LENTO' : 'ok'
    return `| ${etapa} | ${ms.length} | ${(media / 1000).toFixed(2)} s | ${(max / 1000).toFixed(2)} s | ${lentas} | ${erros} | ${selo} |`
  })
  const erros = medidas.filter((m) => m.erro).map((m) => `- ${m.etapa}: ${m.erro}`)
  return [
    `### ${titulo}`,
    '',
    '| Etapa | Chamadas | Media | Maior | Acima de 3 s | Erros | Situacao |',
    '|---|---|---|---|---|---|---|',
    ...linhas,
    '',
    `Recusas esperadas (outro tecnico cobriu antes, trava sem caixa, regra do Mercado): ${corridas.length}`,
    erros.length ? ['', '**Erros:**', ...erros.slice(0, 40)].join('\n') : '',
  ].join('\n')
}

export function publicarResumo(texto: string): void {
  console.log(texto)
  const arquivo = process.env.GITHUB_STEP_SUMMARY
  if (arquivo) appendFileSync(arquivo, `${texto}\n`)
}

const COTA: Record<string, number> = { GOL: 2, ZAG: 3, LAT: 2, VOL: 2, MEI: 2, ATA: 2 }
/** O tecnico "forte" gasta ate isto nos 18 proprios (mais os 3 disputados, perto dos $ 63M). */
const VERBA_FORTE = 44_000_000

/**
 * Alvos de cada tecnico (sem repetir entre eles) + 3 disputados por todos. O "barato" pega os mais baratos de cada
 * posicao; o "forte" pega o melhor OVR que cabe na verba, guardando o minimo para as vagas que faltam.
 */
function escolherAlvos(jogadores: readonly Jogador[], humanos: ReadonlySet<string>, bots: readonly Bot[]): { proprios: string[][]; disputados: string[] } {
  const livres = jogadores.filter((j) => !j.clubeId || !humanos.has(j.clubeId)).sort((a, b) => a.precoBase - b.precoBase || a.id.localeCompare(b.id))
  const usados = new Set<string>()
  // 3 disputados de preco medio (~$ 3M a 6M): leiloes com os 6 interessados
  const disputados = livres.filter((j) => j.precoBase >= 3_000_000 && j.precoBase <= 6_000_000).slice(0, 3).map((j) => j.id)
  for (const id of disputados) usados.add(id)
  const proprios = bots.map(() => [] as string[])
  const menor = livres[0]?.precoBase ?? 0
  for (const b of bots) {
    const vagas = [...Object.entries(COTA).flatMap(([pos, qtd]) => Array.from({ length: qtd }, () => pos)), ...Array.from({ length: 5 }, () => null)]
    let verba = VERBA_FORTE
    vagas.forEach((pos, i) => {
      const resto = vagas.length - i - 1
      const candidatos = livres.filter((j) => !usados.has(j.id) && (pos === null || j.posicao === pos))
      const escolhido =
        b.estrategia === 'forte'
          ? [...candidatos].filter((j) => j.precoBase <= verba - resto * menor).sort((x, y) => y.overall - x.overall || x.precoBase - y.precoBase)[0]
          : candidatos[0]
      if (!escolhido) return
      usados.add(escolhido.id)
      verba -= escolhido.precoBase
      proprios[b.n].push(escolhido.id)
    })
  }
  return { proprios, disputados }
}

export interface Contexto {
  liga: Liga
  bots: Bot[]
  humanos: Set<string>
  pararOuvir: Array<() => void>
  totalJogadores: number
}

/** Entrar, criar a liga, Forja dos 6, Sala do Mercado, alvos, leiloes e o Mercado Inicial fechado. */
export async function ligaComMercadoFechado(estrategias: readonly Estrategia[]): Promise<Contexto> {
  const sufixo = String(Date.now()).slice(-6)
  const bots: Bot[] = []
  const pararOuvir: Array<() => void> = []
  // 1. Entrar (cada um com sessao propria, todos juntos)
  for (let n = 0; n < TECNICOS; n++) {
    bots.push({ n, apelido: `Carga${n + 1}x${sufixo}`, repo: await novoRepo(), perfil: { id: '', apelido: '' }, clube: null, eventos: 0, estrategia: estrategias[n] ?? 'barato' })
  }
  await cadaUm(bots, async (b) => {
    b.perfil = await medir('Entrar com apelido e PIN', () => b.repo.entrar(b.apelido, PIN))
  })

  // 2. O criador cria a liga (64 clubes reais e os elencos)
  const { DURACAO_PADRAO } = await import('../../src/lib/duracaoPartida')
  const liga = await medir('Criar a liga (clubes e elencos)', () =>
    bots[0].repo.criarLiga(bots[0].perfil, { nome: `Carga ${sufixo}`, formato: 'turno_unico', orcamentoInicial: 63_000_000, modo: 'carreira', copa: null, duracao: DURACAO_PADRAO }),
  )

  // 3. Os outros 5 acham a liga pelo codigo e todos abrem o Lobby juntos
  await cadaUm(bots.slice(1), (b) => medir('Buscar a liga pelo codigo', () => b.repo.buscarLigaPorCodigo(liga.codigo)))
  const clubes = await cadaUm(bots, (b) => medir('Abrir o Lobby (lista de clubes)', () => b.repo.listarClubes(liga.id)))
  const vagasC = clubes[0].filter((c) => c.divisao === 'C' && !c.donoId).sort((a, b) => a.vaga - b.vaga)

  // Tela aberta: cada tecnico ouve as mudancas da liga e do Mercado pelo tempo real
  for (const b of bots) {
    pararOuvir.push(b.repo.ouvirLiga(liga.id, () => b.eventos++))
    pararOuvir.push(b.repo.ouvirMercado(liga.id, () => b.eventos++))
  }

  // 4. Forja: assinar a vaga (passo 1) e fundar o clube (passo 8), todos ao mesmo tempo
  const { rascunhoInicial, identidadeDoRascunho } = await import('../../src/lib/forja')
  const { normalizarIdentidade } = await import('../../src/lib/identidadeClube')
  const siglas = new Set(clubes[0].map((c) => c.sigla))
  const identidades = bots.map((b) => {
    const vaga = vagasC[b.n * 4]
    const r = rascunhoInicial({ clube: vaga, seedLiga: liga.seed, perfilId: b.perfil.id, apelido: b.apelido, siglasUsadas: siglas, anoAtual: new Date().getFullYear() })
    // Sigla de 3 letras que ainda nao existe na liga (as dos clubes reais, como CAP, tambem contam)
    let sigla = ''
    for (let k = 0; !sigla || siglas.has(sigla); k++) sigla = `${String.fromCharCode(65 + ((Number(sufixo) + k) % 26))}${String.fromCharCode(65 + b.n)}${String.fromCharCode(65 + ((Number(sufixo) * 7 + k * 3 + b.n) % 26))}`
    siglas.add(sigla)
    return { vaga, dados: normalizarIdentidade(identidadeDoRascunho({ ...r, nome: `Carga ${b.n + 1} FC`, sigla, nomeEstadio: `Arena Carga ${b.n + 1}` })) }
  })
  await cadaUm(bots, async (b) => {
    const { vaga, dados } = identidades[b.n]
    await medir('Forja: assinar a vaga', () =>
      b.repo.assumirVaga(vaga.id, { nome: dados.nome, sigla: dados.sigla, estado: dados.estado, cidade: dados.cidade, lat: dados.lat, lng: dados.lng, escudo: dados.escudo, uniformeTitular: dados.uniformeTitular, uniformeReserva: dados.uniformeReserva }),
    )
    await medir('Forja: contrato do tecnico', () => b.repo.definirArquetipo(vaga.id, 'estrategista'))
    b.clube = await medir('Forja: fundar o clube', () => b.repo.salvarIdentidade(vaga.id, dados))
  })

  // 5. Sala do Mercado: o criador abre e os 6 clicam em "Estou pronto"
  await medir('Abrir o Mercado', () => bots[0].repo.abrirMercado(liga.id))
  await cadaUm(bots, (b) => medir('Sala do Mercado: estou pronto', () => b.repo.marcarPronto(liga.id, true)))
  const lerMercado = (b: Bot) => medir('Mercado: consultar (tela aberta)', () => b.repo.estadoMercado(liga.id))
  for (let i = 0; i < 40; i++) {
    const e = await lerMercado(bots[i % TECNICOS])
    if (e.rodada?.status === 'selecao' && e.rodada.comecaEm && Date.parse(e.agora) >= Date.parse(e.rodada.comecaEm)) break
    await esperar(1_000)
  }

  // 6. Selecao oculta: um tecnico abre a vitrine sozinho (para comparar) e depois os 6 juntos
  const sozinho = await medir('Mercado: abrir a vitrine (um tecnico sozinho)', () => bots[0].repo.listarJogadores(liga.id))
  const listas = await cadaUm(bots, (b) => medir('Mercado: abrir a vitrine (todos os jogadores)', () => b.repo.listarJogadores(liga.id)))
  const humanos = new Set(bots.map((b) => b.clube!.id))
  const { proprios, disputados } = escolherAlvos(listas[0], humanos, bots)
  expect(disputados.length).toBe(3)
  await cadaUm(bots, async (b) => {
    for (const id of [...disputados, ...proprios[b.n]]) await medir('Mercado: marcar alvo', () => b.repo.marcarInteresse(id, true))
    await medir('Mercado: confirmar alvos', () => b.repo.confirmarAlvos(liga.id))
  })

  // 7. Apuracao e leiloes: cada tela consulta e da lances ate o teto dela; quem ve o prazo vencido pede para avancar
  const tetos = bots.map((b) => 2 + ((b.n * 3) % 7))
  let mercadoFechou = false
  let rodadaAtual = 1
  for (let volta = 0; volta < 900 && !mercadoFechou; volta++) {
    await cadaUm(bots, async (b) => {
      await esperar(Math.floor(Math.random() * 400))
      const e = await lerMercado(b)
      const r = e.rodada
      const agora = Date.parse(e.agora)
      if (!r) return
      if (r.status === 'selecao' && r.terminaEm && agora > Date.parse(r.terminaEm)) await medir('Mercado: avancar (prazo vencido)', () => b.repo.avancarMercado(liga.id))
      const ativo = e.leiloes.find((l) => l.status === 'ativo')
      if (r.status === 'leilao' && ativo) {
        if (ativo.terminaEm && agora > Date.parse(ativo.terminaEm)) {
          await medir('Mercado: martelo (avancar o leilao)', () => b.repo.avancarMercado(liga.id))
          return
        }
        const meu = b.clube!.id
        if (ativo.liderClubeId === meu || !ativo.interessados.includes(meu)) return
        const valor = ativo.liderClubeId === null ? ativo.lanceAtual : ativo.lanceAtual + LANCE
        const doMeu = e.lances.filter((l) => l.leilaoId === ativo.id && l.clubeId === meu).length
        if (doMeu >= tetos[b.n]) return
        await medirOuRecusa('Leilao: dar lance', /cobriu antes|já está ganhando|já terminou|Trava anti-falência/i, () => b.repo.darLance(ativo.id, valor))
      }
    })
    const liga2 = await medir('Liga: consultar status', () => bots[0].repo.carregarLiga(liga.id))
    if (liga2?.status !== 'mercado') {
      mercadoFechou = true
      break
    }
    // Rodada nova do Mercado: quem ja tem os 18 encerra; a partir da 3a o criador completa e fecha
    const e = await lerMercado(bots[0])
    if (e.rodada && e.rodada.numero !== rodadaAtual && e.rodada.status === 'selecao') {
      rodadaAtual = e.rodada.numero
      // Espera a contagem da rodada nova (se houver), como a tela
      const comeca = e.rodada.comecaEm ? Date.parse(e.rodada.comecaEm) - Date.parse(e.agora) : 0
      if (comeca > 0) await esperar(comeca + 300)
      if (rodadaAtual >= 3) {
        await medir('Mercado: completar e encerrar (criador)', () => bots[0].repo.completarEEncerrarMercado(liga.id))
      } else {
        await cadaUm(bots, async (b) => {
          try {
            await medir('Mercado: encerrar minhas compras', () => b.repo.encerrarCompras(liga.id))
          } catch {
            // Sem os 18 ainda: so confirma (vazio) e espera o criador completar na 3a rodada
            medidas.pop()
            await medir('Mercado: confirmar alvos', () => b.repo.confirmarAlvos(liga.id))
          }
        })
        await medir('Mercado: avancar (prazo vencido)', () => bots[0].repo.avancarMercado(liga.id))
      }
    }
    await esperar(600)
  }
  expect(mercadoFechou).toBe(true)
  for (const b of bots) pararOuvir.push(b.repo.ouvirSalaDaRodada(liga.id, () => b.eventos++), b.repo.ouvirPartidas(liga.id, () => b.eventos++))
  return { liga, bots, humanos, pararOuvir, totalJogadores: sozinho.length }
}

export interface Sede {
  l: LigaResumo
  cs: Clube[]
  js: Jogador[]
  ps: Partida[]
}

/** Todos abrem a Sede ao mesmo tempo (liga, clubes, jogadores e o calendario). */
export function abrirSedes(ctx: Contexto): Promise<Sede[]> {
  return cadaUm(ctx.bots, async (b) => {
    const l = (await medir('Sede: carregar a liga', () => b.repo.carregarLiga(ctx.liga.id))) as LigaResumo
    const [cs, js, ps] = await Promise.all([
      medir('Sede: lista de clubes', () => b.repo.listarClubes(ctx.liga.id)),
      medir('Sede: lista de jogadores', () => b.repo.listarJogadores(ctx.liga.id)),
      medir('Sede: calendario e resultados', () => b.repo.listarPartidas(ctx.liga.id, l.temporadaAtual)),
    ])
    return { l, cs, js, ps }
  })
}

let fichasCarregadas: Awaited<ReturnType<typeof import('../../src/dados/fichasReais').carregarFichasReais>> | null = null

/**
 * Uma rodada como as telas jogam: Sala da Rodada de quem tem jogo, cada tecnico joga pela Prancheta e grava (o
 * classico entre dois tecnicos ao vivo, os dois mandando o mesmo placar) e todos fecham a rodada com os IA x IA
 * (vale quando 2 tecnicos concordam). Rodada sem jogo de tecnico: o criador simula. Devolve quantos tinham jogo.
 */
export async function jogarRodada(ctx: Contexto, sedes: readonly Sede[]): Promise<number> {
  const { carregarFichasReais } = await import('../../src/dados/fichasReais')
  const { jogadorParaPartida } = await import('../../src/lib/motor/amistoso')
  const { comPlanosDoJogo } = await import('../../src/lib/temporada/preJogo')
  const { jogoPelaPranchetaDe, resultadosDaIA, situacaoDaRodada } = await import('../../src/lib/temporada/rodada')
  fichasCarregadas ??= await carregarFichasReais()
  const fichas = fichasCarregadas
  const { liga, bots, humanos } = ctx
  const rodada = sedes[0].l.rodadaAtual
  const jogoDe = (b: Bot, s: Sede) => s.ps.find((p) => p.rodada === rodada && p.status !== 'encerrada' && (p.mandanteId === b.clube!.id || p.visitanteId === b.clube!.id))

  // Sala da Rodada: quem tem jogo nela fica pronto e espera a contagem
  const comJogo = bots.filter((b, i) => jogoDe(b, sedes[i]))
  await cadaUm(comJogo, (b) => medir('Sala da Rodada: estou pronto', () => b.repo.marcarProntoRodada(liga.id, true)))
  let comecou = comJogo.length === 0
  for (let i = 0; i < 40 && !comecou; i++) {
    const salas = await cadaUm(comJogo, (b) => medir('Sala da Rodada: consultar', () => b.repo.salaDaRodada(liga.id)))
    comecou = salas.every((s) => s?.comecou)
    if (!comecou) await esperar(1_000)
  }
  expect(comecou, `rodada ${rodada}: a Sala da Rodada nao comecou`).toBe(true)

  // Cada tecnico joga o proprio jogo pela Prancheta e grava
  await cadaUm(comJogo, async (b) => {
    const { l, cs, js, ps } = sedes[b.n]
    const porId = new Map(cs.map((c) => [c.id, c]))
    const elenco = (clubeId: string) => js.filter((j) => j.clubeId === clubeId).map((j) => jogadorParaPartida(j, fichas, 'oficial'))
    const jogo = jogoDe(b, sedes[b.n])!
    const [rivalidades, legado, preparos] = await Promise.all([
      medir('Jogo: rivalidades', () => b.repo.listarRivalidades(liga.id)),
      medir('Jogo: legado', () => b.repo.listarLegado(liga.id)),
      medir('Jogo: pre-jogo dos dois lados', () => b.repo.preparosDoJogo(jogo.id)),
    ])
    const [m, v] = [porId.get(jogo.mandanteId), porId.get(jogo.visitanteId)]
    const planos = m && v ? comPlanosDoJogo([m, v], preparos.pranchetas) : null
    const doJogo = (id: string) => (planos ? planos.find((c) => c.id === id) : undefined) ?? porId.get(id)
    const r = jogoPelaPranchetaDe(jogo, doJogo, elenco, ps, { preparos, rivalidades, legado })
    expect(r, `rodada ${l.rodadaAtual}: jogo pela Prancheta`).not.toBeNull()
    const classico = [m, v].every((c) => c && humanos.has(c.id))
    if (!classico) {
      await medir('Jogo: gravar o placar', () => b.repo.registrarPartida(jogo.id, r!))
      return
    }
    // Classico entre dois tecnicos: entram no jogo ao vivo e os dois mandam o mesmo placar (vale quando concordam)
    await medir('Classico: entrar no jogo ao vivo', () => b.repo.aoVivoEntrar(jogo.id, 'teste-carga'))
    await medir('Classico: mandar o placar (os dois concordam)', () => b.repo.registrarPartida(jogo.id, { ...r!, automatico: false }))
  })

  // Fechar a rodada: com jogo de tecnico os 6 calculam os IA x IA e conferem juntos; so da IA, o criador simula
  const quemFecha = comJogo.length > 0 ? bots : [bots[0]]
  await cadaUm(quemFecha, async (b) => {
    const { l, cs, js } = sedes[b.n]
    const ps = await medir('Sede: calendario e resultados', () => b.repo.listarPartidas(liga.id, l.temporadaAtual))
    const s = situacaoDaRodada(ps, rodada, humanos)
    expect(s.prontaParaFechar, `rodada ${rodada}: pronta para fechar`).toBe(true)
    const porId = new Map(cs.map((c) => [c.id, c]))
    const elenco = (clubeId: string) => js.filter((j) => j.clubeId === clubeId).map((j) => jogadorParaPartida(j, fichas, 'oficial'))
    const etapa = comJogo.length > 0 ? 'Rodada: fechar (IA x IA e conferencia)' : 'Rodada so da IA: simular'
    await medir(etapa, () => b.repo.concluirRodada(liga.id, rodada, resultadosDaIA(s.faltamIA, (id) => porId.get(id), elenco, ps)))
  })
  return comJogo.length
}

/** Apaga a liga do teste no fim (cada liga de carga tem ~3.400 jogadores e ~1.000 jogos; deixadas no banco
 *  de TESTE, elas o deixavam bem mais pesado que a Producao e distorciam a medicao). */
export async function apagarLigaDoTeste(ctx: Contexto | null): Promise<void> {
  if (!ctx) return
  try {
    await ctx.bots[0].repo.apagarLiga(ctx.liga.id, ctx.liga.codigo)
  } catch (e) {
    console.warn(`Nao consegui apagar a liga ${ctx.liga.codigo} do teste: ${e instanceof Error ? e.message : String(e)}`)
  }
}
