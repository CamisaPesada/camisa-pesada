// TESTE DE CARGA: 6 TECNICOS AO MESMO TEMPO (pedido do dono em 2026-12-28: "teste se o jogo esta pronto para
// receber 5 ou 6 usuarios simultaneos... se ele trava, se ha demoras"; versao enxuta escolhida por ele).
// Seis tecnicos falsos, cada um com a propria sessao no Supabase, fazem pelo MESMO codigo do jogo
// (src/dados/repoSupabase.ts e as regras de src/lib) o caminho de uma liga nova: entrar, criar a liga, assumir as
// vagas, forjar, Sala do Mercado, marcar alvos, leiloes disputados pelos 6, fechar o Mercado, Sala da Rodada,
// jogar pela Prancheta e fechar 2 rodadas com a conferencia dos placares. Enquanto esperam, consultam o
// banco como as telas abertas fazem. Cada chamada e cronometrada e o resumo vai para a pagina da automacao.
// So roda no banco de TESTE, pela automacao .github/workflows/carga.yml; sem as chaves, e pulado.
// As pecas (tecnicos, cronometro, Mercado Inicial e rodada) ficam em comum.ts.
import { describe, expect, test } from 'vitest'
import { abrirSedes, jogarRodada, ligaComMercadoFechado, medidas, medir, publicarResumo, tabelaDeTempos, URL_BANCO, type Contexto, apagarLigaDoTeste } from './comum'

describe.skipIf(!URL_BANCO.startsWith('https://') || process.env.CARGA_TESTE === 'temporada')('carga: 6 tecnicos ao mesmo tempo', () => {
  test('liga nova do Lobby ao fim da 2a rodada', async () => {
    let ctx: Contexto | null = null
    try {
      ctx = await ligaComMercadoFechado([])
      // Duas rodadas do campeonato
      for (let rodada = 1; rodada <= 2; rodada++) {
        const sedes = await abrirSedes(ctx)
        expect(sedes[0].l.rodadaAtual).toBe(rodada)
        await jogarRodada(ctx, sedes)
        const c = ctx
        const depois = await medir('Liga: consultar status', () => c.bots[0].repo.carregarLiga(c.liga.id))
        expect(depois?.rodadaAtual).toBe(rodada + 1)
      }
      // O tempo real chegou para todos
      for (const b of ctx.bots) expect(b.eventos, `tempo real do ${b.apelido}`).toBeGreaterThan(0)
    } finally {
      for (const parar of ctx?.pararOuvir ?? []) parar()
      publicarResumo(
        `${tabelaDeTempos('Teste de carga: 6 tecnicos ao mesmo tempo (banco de TESTE)')}\n\nJogadores na liga (linhas da vitrine): ${ctx?.totalJogadores ?? 0}\n` +
          `Eventos de tempo real recebidos por tecnico: ${ctx?.bots.map((b) => b.eventos).join(', ') ?? ''}`,
      )
      await apagarLigaDoTeste(ctx)
    }
    expect(medidas.filter((m) => m.erro)).toEqual([])
  })
})
