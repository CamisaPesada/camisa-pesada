// Leilao da Divida e Vai e vem da IA (Marco 6) no modo local: aviso na Sede, lance pela aba do
// Mercado Aberto e o historico dos negocios entre os clubes da IA.
import { expect, test, type Page } from '@playwright/test'
import { dispensarDicas, entrar, forjarRapido } from './ajudantes'

/** Atalho do teste (modo local): temporada em andamento, um leilao aberto e um negocio da IA. */
async function montarCena(page: Page) {
  await page.evaluate(() => {
    const chave = 'camisapesada_local_v2'
    const banco = JSON.parse(localStorage.getItem(chave) ?? '{}')
    const sessao = sessionStorage.getItem('camisapesada_local_sessao')
    const clube = banco.clubes.find((c: { donoId: string | null }) => c.donoId === sessao)
    const liga = banco.ligas.find((l: { id: string }) => l.id === clube.ligaId)
    liga.status = 'temporada'
    liga.rodadaAtual = 4
    clube.caixa = 20_000_000
    const ias = banco.clubes.filter((c: { ligaId: string; donoId: string | null }) => c.ligaId === liga.id && !c.donoId)
    const devedor = ias[0]
    const craque = banco.jogadores.find((j: { clubeId: string | null }) => j.clubeId === devedor.id)
    craque.nome = 'Craque Penhorado'
    craque.precoBase = 8_000_000
    craque.clubeId = null
    banco.leiloesDivida = [
      { id: 'ld1', ligaId: liga.id, temporada: liga.temporadaAtual, rodadaAberta: 3, jogadorId: craque.id, vendedorId: devedor.id, precoMinimo: 6_000_000, lanceAtual: 0, liderClubeId: null, status: 'aberto', criadoEm: new Date().toISOString() },
    ]
    banco.transferenciasIA = [
      { id: 't1', ligaId: liga.id, temporada: liga.temporadaAtual, rodada: 3, jogadorId: 'x', jogadorNome: 'Goleiro Viajante', posicao: 'GOL', overall: 71, deId: ias[1].id, paraId: ias[2].id, valor: 4_000_000 },
    ]
    localStorage.setItem(chave, JSON.stringify(banco))
  })
  await page.reload()
}

test('Leilão da Dívida: aviso na Sede, lance no Mercado e Vai e vem da IA', async ({ page }) => {
  test.setTimeout(90_000)
  const erros: string[] = []
  page.on('pageerror', (e) => erros.push(e.message))
  await page.goto('/')
  await dispensarDicas(page)
  await entrar(page, 'Lanceiro', '5555')
  await page.getByRole('button', { name: /Criar Nova Liga/ }).click()
  await page.getByRole('button', { name: /Criar Liga/ }).click()
  await page.getByRole('region', { name: 'Série C' }).getByRole('button', { name: 'Entrar aqui' }).first().click()
  await forjarRapido(page, 'Arena do Lance')
  await page.getByRole('button', { name: /Ir para a Sede/ }).click()
  await montarCena(page)

  const aviso = page.getByRole('region', { name: 'Leilão da Dívida aberto' })
  await expect(aviso).toContainText('Craque Penhorado')
  await expect(aviso).toContainText('lance mínimo $ 6M')
  await aviso.getByRole('button', { name: 'Ir ao Leilão da Dívida' }).click()

  await page.getByRole('tab', { name: /Leilão da Dívida/ }).click()
  const card = page.getByRole('article', { name: 'Leilão da dívida: Craque Penhorado' })
  await expect(card).toContainText('Ninguém deu lance ainda.')
  await card.getByRole('button', { name: '$ 6M' }).click()
  await expect(card).toContainText('Você lidera com')
  await expect(card).toContainText('Seu lance está na frente')
  // Quem esta no leilao nao aparece entre os livres para compra direta
  await page.getByRole('tab', { name: 'Contratar' }).click()
  await expect(page.getByText('Craque Penhorado')).toHaveCount(0)
  // Lado de campo real (E, D, E/D) ao lado da posicao; tracejado = estimado pelo pe
  const selo = page.locator('.selo-lado').first()
  await expect(selo).toBeVisible()
  await expect(selo).toHaveAttribute('title', /^Joga pel/)
  if (process.env.CAPTURAS_TEMPORADA) await page.screenshot({ path: `${process.env.CAPTURAS_TEMPORADA}/mercado-lados.png`, fullPage: true })
  await page.getByRole('tab', { name: /Leilão da Dívida/ }).click()
  if (process.env.CAPTURAS_TEMPORADA) await page.screenshot({ path: `${process.env.CAPTURAS_TEMPORADA}/leilao-divida.png`, fullPage: true })

  await page.getByRole('tab', { name: 'Vai e vem da IA' }).click()
  await expect(page.getByText('Goleiro Viajante')).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'Goleiro Viajante' })).toContainText('$ 4M')
  if (process.env.CAPTURAS_TEMPORADA) await page.screenshot({ path: `${process.env.CAPTURAS_TEMPORADA}/vai-e-vem.png`, fullPage: true })
  expect(erros).toEqual([])
})

test('Lado de campo real na Prancheta: selo cheio (fonte) e tracejado (estimado)', async ({ page }) => {
  test.setTimeout(90_000)
  const erros: string[] = []
  page.on('pageerror', (e) => erros.push(e.message))
  await page.goto('/')
  await dispensarDicas(page)
  await entrar(page, 'Ladeiro', '6666')
  await page.getByRole('button', { name: /Criar Nova Liga/ }).click()
  await page.getByRole('button', { name: /Criar Liga/ }).click()
  await page.getByRole('region', { name: 'Série C' }).getByRole('button', { name: 'Entrar aqui' }).first().click()
  await forjarRapido(page, 'Arena dos Lados')
  await page.getByRole('button', { name: /Ir para a Sede/ }).click()
  // Atalho do teste: o elenco do Flamengo (Varela e lateral-direito pelo elenco da Wikipedia) vai para o clube do tecnico
  await page.evaluate(() => {
    const chave = 'camisapesada_local_v2'
    const banco = JSON.parse(localStorage.getItem(chave) ?? '{}')
    const sessao = sessionStorage.getItem('camisapesada_local_sessao')
    const clube = banco.clubes.find((c: { donoId: string | null }) => c.donoId === sessao)
    for (const j of banco.jogadores as { realId: string | null; clubeId: string | null }[]) {
      // Flamengo inteiro + pontas sem lado na fonte (palpite pelo pe, selo tracejado)
      if (j.realId?.startsWith('flamengo-') || ['palmeiras-vitor-roque', 'palmeiras-ramon-sosa', 'santos-barreal'].includes(j.realId ?? '')) j.clubeId = clube.id
    }
    localStorage.setItem(chave, JSON.stringify(banco))
  })
  await page.reload()
  await page.getByRole('region', { name: 'Prancheta e amistoso' }).getByRole('button', { name: 'Prancheta Tática' }).click()
  await expect(page.getByRole('heading', { name: /Prancheta Tática/ })).toBeVisible()
  const varela = page.getByRole('button', { name: /^Varela,/ }).first()
  await expect(varela.locator('.selo-lado')).toHaveText('D')
  await expect(varela.locator('.selo-lado')).toHaveAttribute('title', 'Joga pela direita')
  await expect(page.locator('.selo-lado-estimado').first()).toHaveAttribute('title', /estimado/)
  if (process.env.CAPTURAS_TEMPORADA) await page.screenshot({ path: `${process.env.CAPTURAS_TEMPORADA}/prancheta-lados.png`, fullPage: true })
  expect(erros).toEqual([])
})
