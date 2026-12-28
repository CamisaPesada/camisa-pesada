// TESTE DE CARGA: 6 TECNICOS AO MESMO TEMPO (pedido do dono em 2026-12-28: "teste se o jogo esta pronto para
// receber 5 ou 6 usuarios simultaneos... se ele trava, se ha demoras"; versao enxuta escolhida por ele).
// Seis tecnicos falsos, cada um com a propria sessao no Supabase, fazem pelo MESMO codigo do jogo
// (src/dados/repoSupabase.ts e as regras de src/lib) o caminho de uma liga nova: entrar, criar a liga, assumir as
// vagas, forjar, Sala do Mercado, marcar alvos, leiloes disputados pelos 6, fechar o Mercado, Sala da Rodada,
// jogar pela Prancheta e fechar 2 rodadas com a conferencia dos placares. Enquanto esperam, consultam o
// banco como as telas abertas fazem. Cada chamada e cronometrada e o resumo vai para a pagina da automacao.
// So roda no banco de TESTE, pela automacao .github/workflows/carga.yml; sem as chaves, e pulado.
import { appendFileSync } from 'node:fs'
import { describe, expect, test, vi } from 'vitest'
import type { Repositorio } from '../../src/dados/repositorio'
import type { Clube, Jogador, LigaResumo, Partida, Perfil } from '../../src/tipos/dominio'

const URL_BANCO = process.env.VITE_SUPABASE_URL ?? ''
const TECNICOS = 6
const PIN = '2323'
const LANCE = 500_000
/** Acima disto a chamada e "lenta" no resumo; o banco gratuito corta a consulta em 8 s. */
const LENTO_MS = 3_000

interface Medida {
  etapa: string
  ms: number
  erro: string | null
}
const medidas: Medida[] = []
/** Recusas esperadas de quem disputa (outro tecnico cobriu antes, ja esta ganhando): nao sao erro do jogo. */
const corridas: string[] = []
let totalJogadores = 0

async function medir<T>(etapa: string, fn: () => Promise<T>): Promise<T> {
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

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms))
const cadaUm = <T, R>(lista: readonly T[], fn: (x: T, i: number) => Promise<R>) => Promise.all(lista.map(fn))

interface Bot {
  n: number
  apelido: string
  repo: Repositorio
  perfil: Perfil
  clube: Clube | null
  eventos: number
}

/** Cada tecnico com o proprio cliente do Supabase: o modulo e carregado de novo (sessao propria). */
async function novoRepo(): Promise<Repositorio> {
  vi.resetModules()
  const m = await import('../../src/dados/repoSupabase')
  return m.criarRepoSupabase()
}

function resumo(): string {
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
    '### Teste de carga: 6 tecnicos ao mesmo tempo (banco de TESTE)',
    '',
    '| Etapa | Chamadas | Media | Maior | Acima de 3 s | Erros | Situacao |',
    '|---|---|---|---|---|---|---|',
    ...linhas,
    '',
    `Jogadores na liga (linhas da vitrine): ${totalJogadores}`,
    `Recusas esperadas na disputa dos leiloes (outro tecnico cobriu antes ou trava sem caixa): ${corridas.length}`,
    erros.length ? ['', '**Erros:**', ...erros.slice(0, 40)].join('\n') : '',
  ].join('\n')
}

function publicarResumo(texto: string): void {
  console.log(texto)
  const arquivo = process.env.GITHUB_STEP_SUMMARY
  if (arquivo) appendFileSync(arquivo, `${texto}\n`)
}

/** Os mais baratos de cada posicao para cada tecnico (sem repetir entre eles) + alguns disputados por todos. */
function escolherAlvos(jogadores: readonly Jogador[], humanos: ReadonlySet<string>, bots: readonly Bot[]): { proprios: string[][]; disputados: string[] } {
  const livres = jogadores.filter((j) => !j.clubeId || !humanos.has(j.clubeId)).sort((a, b) => a.precoBase - b.precoBase || a.id.localeCompare(b.id))
  const usados = new Set<string>()
  // 3 disputados de preco medio (~$ 3M a 6M): leiloes com os 6 interessados
  const disputados = livres.filter((j) => j.precoBase >= 3_000_000 && j.precoBase <= 6_000_000).slice(0, 3).map((j) => j.id)
  for (const id of disputados) usados.add(id)
  const cota: Record<string, number> = { GOL: 2, ZAG: 3, LAT: 2, VOL: 2, MEI: 2, ATA: 2 }
  const proprios = bots.map(() => [] as string[])
  for (let b = 0; b < bots.length; b++) {
    for (const [pos, qtd] of Object.entries(cota)) {
      const lista = livres.filter((j) => j.posicao === pos && !usados.has(j.id)).slice(0, qtd)
      for (const j of lista) {
        usados.add(j.id)
        proprios[b].push(j.id)
      }
    }
    // 5 vagas livres: os mais baratos que sobraram
    for (const j of livres.filter((x) => !usados.has(x.id)).slice(0, 5)) {
      usados.add(j.id)
      proprios[b].push(j.id)
    }
  }
  return { proprios, disputados }
}

describe.skipIf(!URL_BANCO.startsWith('https://'))('carga: 6 tecnicos ao mesmo tempo', () => {
  test('liga nova do Lobby ao fim da 2a rodada', async () => {
    const sufixo = String(Date.now()).slice(-6)
    const bots: Bot[] = []
    const pararOuvir: Array<() => void> = []
    try {
      // 1. Entrar (cada um com sessao propria, todos juntos)
      for (let n = 0; n < TECNICOS; n++) {
        bots.push({ n, apelido: `Carga${n + 1}x${sufixo}`, repo: await novoRepo(), perfil: { id: '', apelido: '' }, clube: null, eventos: 0 })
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
        const sigla = `C${String.fromCharCode(65 + b.n)}${String.fromCharCode(65 + ((Number(sufixo) + b.n) % 26))}`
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
      totalJogadores = sozinho.length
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
            try {
              await medir('Leilao: dar lance', () => b.repo.darLance(ativo.id, valor))
            } catch (erro) {
              const msg = erro instanceof Error ? erro.message : String(erro)
              if (/cobriu antes|já está ganhando|já terminou|Trava anti-falência/i.test(msg)) {
                medidas.pop()
                corridas.push(msg)
              } else throw erro
            }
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

      // 8. Duas rodadas do campeonato
      const { carregarFichasReais } = await import('../../src/dados/fichasReais')
      const { jogadorParaPartida } = await import('../../src/lib/motor/amistoso')
      const { comPlanosDoJogo } = await import('../../src/lib/temporada/preJogo')
      const { jogoPelaPranchetaDe, resultadosDaIA, situacaoDaRodada } = await import('../../src/lib/temporada/rodada')
      const fichas = await carregarFichasReais()
      for (const b of bots) pararOuvir.push(b.repo.ouvirSalaDaRodada(liga.id, () => b.eventos++), b.repo.ouvirPartidas(liga.id, () => b.eventos++))

      for (let rodada = 1; rodada <= 2; rodada++) {
        // Todos abrem a Sede ao mesmo tempo
        const sedes = await cadaUm(bots, async (b) => {
          const l = (await medir('Sede: carregar a liga', () => b.repo.carregarLiga(liga.id))) as LigaResumo
          const [cs, js, ps] = await Promise.all([
            medir('Sede: lista de clubes', () => b.repo.listarClubes(liga.id)),
            medir('Sede: lista de jogadores', () => b.repo.listarJogadores(liga.id)),
            medir('Sede: calendario e resultados', () => b.repo.listarPartidas(liga.id, l.temporadaAtual)),
          ])
          return { l, cs, js, ps }
        })
        expect(sedes[0].l.rodadaAtual).toBe(rodada)

        // Sala da Rodada: quem tem jogo nela (rodada de copa: so quem joga a copa) fica pronto e espera a contagem
        const comJogo = bots.filter((b, i) =>
          sedes[i].ps.some((p: Partida) => p.rodada === rodada && (p.mandanteId === b.clube!.id || p.visitanteId === b.clube!.id)),
        )
        await cadaUm(comJogo, (b) => medir('Sala da Rodada: estou pronto', () => b.repo.marcarProntoRodada(liga.id, true)))
        let comecou = comJogo.length === 0
        for (let i = 0; i < 40 && !comecou; i++) {
          const salas = await cadaUm(comJogo, (b) => medir('Sala da Rodada: consultar', () => b.repo.salaDaRodada(liga.id)))
          comecou = salas.every((s) => s?.comecou)
          if (!comecou) await esperar(1_000)
        }
        expect(comecou).toBe(true)

        // Cada tecnico joga o proprio jogo pela Prancheta e grava (no classico os dois gravam o mesmo placar)
        await cadaUm(bots, async (b, i) => {
          const { l, cs, js, ps } = sedes[i]
          const porId = new Map(cs.map((c) => [c.id, c]))
          const elenco = (clubeId: string) => js.filter((j) => j.clubeId === clubeId).map((j) => jogadorParaPartida(j, fichas, 'oficial'))
          const jogo = ps.find((p: Partida) => p.rodada === l.rodadaAtual && (p.mandanteId === b.clube!.id || p.visitanteId === b.clube!.id))
          if (!jogo) return
          const [rivalidades, legado, preparos] = await Promise.all([
            medir('Jogo: rivalidades', () => b.repo.listarRivalidades(liga.id)),
            medir('Jogo: legado', () => b.repo.listarLegado(liga.id)),
            medir('Jogo: pre-jogo dos dois lados', () => b.repo.preparosDoJogo(jogo.id)),
          ])
          const [m, v] = [porId.get(jogo.mandanteId), porId.get(jogo.visitanteId)]
          const planos = m && v ? comPlanosDoJogo([m, v], preparos.pranchetas) : null
          const doJogo = (id: string) => (planos ? planos.find((c) => c.id === id) : undefined) ?? porId.get(id)
          const r = jogoPelaPranchetaDe(jogo, doJogo, elenco, ps, { preparos, rivalidades, legado })
          expect(r).not.toBeNull()
          const classico = [m, v].every((c) => bots.some((o) => o.clube!.id === c?.id))
          if (!classico) {
            await medir('Jogo: gravar o placar', () => b.repo.registrarPartida(jogo.id, r!))
            return
          }
          // Classico entre dois tecnicos: entram no jogo ao vivo e os dois mandam o mesmo placar (vale quando concordam)
          await medir('Classico: entrar no jogo ao vivo', () => b.repo.aoVivoEntrar(jogo.id, 'teste-carga'))
          await medir('Classico: mandar o placar (os dois concordam)', () => b.repo.registrarPartida(jogo.id, { ...r!, automatico: false }))
        })

        // Fechar a rodada: os 6 calculam os IA x IA e conferem juntos (vale quando 2 tecnicos concordam)
        await cadaUm(bots, async (b, i) => {
          const { l, cs, js } = sedes[i]
          const ps = await medir('Sede: calendario e resultados', () => b.repo.listarPartidas(liga.id, l.temporadaAtual))
          const s = situacaoDaRodada(ps, l.rodadaAtual, humanos)
          expect(s.prontaParaFechar).toBe(true)
          const porId = new Map(cs.map((c) => [c.id, c]))
          const elenco = (clubeId: string) => js.filter((j) => j.clubeId === clubeId).map((j) => jogadorParaPartida(j, fichas, 'oficial'))
          await medir('Rodada: fechar (IA x IA e conferencia)', () => b.repo.concluirRodada(liga.id, l.rodadaAtual, resultadosDaIA(s.faltamIA, (id) => porId.get(id), elenco, ps)))
        })
        const depois = await medir('Liga: consultar status', () => bots[0].repo.carregarLiga(liga.id))
        expect(depois?.rodadaAtual).toBe(rodada + 1)
      }

      // O tempo real chegou para todos
      for (const b of bots) expect(b.eventos, `tempo real do ${b.apelido}`).toBeGreaterThan(0)
    } finally {
      for (const parar of pararOuvir) parar()
      publicarResumo(`${resumo()}\n\nEventos de tempo real recebidos por tecnico: ${bots.map((b) => b.eventos).join(', ')}`)
    }
    expect(medidas.filter((m) => m.erro)).toEqual([])
  })
})
