// Leilao da Divida e Vai e vem da IA (Marco 6) no modo local: aviso na Sede, lance pela aba do
// Mercado Aberto e o historico dos negocios entre os clubes da IA.
import { expect, test, type Page } from '@playwright/test'
import { abrirCriarLiga, dispensarDicas, entrar, forjarRapido } from './ajudantes'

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
  await abrirCriarLiga(page)
  await page.getByRole('button', { name: 'Criar a liga' }).click()
  await page.getByRole('region', { name: 'Série C' }).getByRole('button', { name: 'Entrar aqui' }).first().click()
  await forjarRapido(page, 'Arena do Lance')
  await page.getByRole('button', { name: /Ir para a Sede/ }).click()
  await montarCena(page)

  const aviso = page.getByRole('region', { name: 'Leilão da Dívida aberto' })
  await expect(aviso).toContainText('Craque Penhorado')
  await expect(aviso).toContainText('lance mínimo $ 6M')
  await aviso.getByRole('button', { name: 'Ir ao Leilão da Dívida' }).click()

  // Mercado Aberto novo: a faixa do Leilao da Divida abre a janela de lances
  const faixa = page.getByRole('region', { name: 'Leilão da Dívida no Mercado' })
  await expect(faixa).toContainText('Craque Penhorado')
  await faixa.getByRole('button', { name: 'Dar lance' }).click()
  const card = page.getByRole('article', { name: 'Leilão da dívida: Craque Penhorado' })
  await expect(card).toContainText('Ninguém deu lance ainda.')
  await card.getByRole('button', { name: '$ 6M' }).click()
  await expect(card).toContainText('Você lidera com')
  await expect(card).toContainText('Seu lance está na frente')
  await page.getByRole('dialog', { name: 'Leilão da Dívida' }).getByRole('button', { name: 'Fechar' }).click()
  await expect(faixa).toContainText('você lidera')
  // Quem esta no leilao nao aparece entre os livres para compra direta
  await page.getByRole('tab', { name: 'Comprar' }).click()
  await page.getByRole('group', { name: 'De onde' }).getByRole('button', { name: 'Livres' }).click()
  await expect(page.getByRole('list', { name: 'Jogadores à venda' })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Jogadores à venda' }).getByText('Craque Penhorado')).toHaveCount(0)
  // Lado de campo real (E, D, E/D) ao lado da posicao; tracejado = estimado pelo pe
  const selo = page.locator('.selo-lado').first()
  await expect(selo).toBeVisible()
  await expect(selo).toHaveAttribute('title', /^Joga pel/)
  if (process.env.CAPTURAS_TEMPORADA) await page.screenshot({ path: `${process.env.CAPTURAS_TEMPORADA}/mercado-lados.png`, fullPage: true })
  await faixa.getByRole('button', { name: 'Dar lance' }).click()
  if (process.env.CAPTURAS_TEMPORADA) await page.screenshot({ path: `${process.env.CAPTURAS_TEMPORADA}/leilao-divida.png`, fullPage: true })
  await page.getByRole('dialog', { name: 'Leilão da Dívida' }).getByRole('button', { name: 'Fechar' }).click()

  await page.getByRole('tab', { name: 'Vai e vem' }).click()
  await expect(page.getByText('Goleiro Viajante')).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'Goleiro Viajante' })).toContainText('$ 4M')
  if (process.env.CAPTURAS_TEMPORADA) await page.screenshot({ path: `${process.env.CAPTURAS_TEMPORADA}/vai-e-vem.png`, fullPage: true })
  expect(erros).toEqual([])
})

test('Lado de campo real na Prancheta: o palpite pelo pe aparece igual ao lado da fonte', async ({ page }) => {
  test.setTimeout(90_000)
  const erros: string[] = []
  page.on('pageerror', (e) => erros.push(e.message))
  await page.goto('/')
  await dispensarDicas(page)
  await entrar(page, 'Ladeiro', '6666')
  await abrirCriarLiga(page)
  await page.getByRole('button', { name: 'Criar a liga' }).click()
  await page.getByRole('region', { name: 'Série C' }).getByRole('button', { name: 'Entrar aqui' }).first().click()
  await forjarRapido(page, 'Arena dos Lados')
  await page.getByRole('button', { name: /Ir para a Sede/ }).click()
  // Atalho do teste: o elenco do Flamengo (Varela e lateral-direito pelo elenco da Wikipedia) vai para o clube do tecnico
  await page.evaluate(() => {
    const chave = 'camisapesada_local_v2'
    const banco = JSON.parse(localStorage.getItem(chave) ?? '{}')
    const sessao = sessionStorage.getItem('camisapesada_local_sessao')
    const clube = banco.clubes.find((c: { donoId: string | null }) => c.donoId === sessao)
    for (const j of banco.jogadores as { realId: string | null; clubeId: string | null; posicao: string }[]) {
      // Flamengo (Varela como o unico lateral, para estar sempre na lista) + pontas sem lado na fonte (palpite pelo pe, selo tracejado)
      const outroLateral = j.posicao === 'LAT' && j.realId !== 'v2-flamengo-varela'
      if ((j.realId?.startsWith('v2-flamengo-') && !outroLateral) || ['v2-palmeiras-vitor-roque', 'v2-palmeiras-ramon-sosa', 'v2-santos-barreal'].includes(j.realId ?? '')) j.clubeId = clube.id
    }
    localStorage.setItem(chave, JSON.stringify(banco))
  })
  await page.reload()
  // Resumo do Elenco clicavel (pedido do dono em 2026-12-29): abre o elenco completo
  await page.getByRole('button', { name: 'Ver o elenco completo' }).click()
  const elencoTodo = page.getByRole('dialog', { name: /Elenco do / })
  await expect(elencoTodo.getByText('Varela')).toBeVisible()
  if (process.env.CAPTURAS_SEDE) {
    await elencoTodo.screenshot({ path: `${process.env.CAPTURAS_SEDE}/elenco-completo.png` })
    await page.keyboard.press('Escape')
    await page.addStyleTag({ content: 'header{position:static!important}' })
    await page.screenshot({ path: `${process.env.CAPTURAS_SEDE}/sede.png`, fullPage: true })
  } else await page.keyboard.press('Escape')
  await page.locator('header').getByRole('button', { name: 'Prancheta Tática' }).click()
  await expect(page.getByRole('heading', { name: /Prancheta Tática/ })).toBeVisible()
  const varela = page.getByRole('button', { name: /^Varela,/ }).first()
  await expect(varela.locator('.selo-lado')).toHaveText('D')
  await expect(varela.locator('.selo-lado')).toHaveAttribute('title', 'Joga pela direita')
  // Palpite pelo pe (pontas sem lado na fonte): selo cheio, sem "~" nem tracejado
  await expect(page.locator('.selo-lado-estimado')).toHaveCount(0)
  await expect(page.locator('.selo-lado').filter({ hasText: '~' })).toHaveCount(0)
  if (process.env.CAPTURAS_TEMPORADA) await page.screenshot({ path: `${process.env.CAPTURAS_TEMPORADA}/prancheta-lados.png`, fullPage: true })
  expect(erros).toEqual([])
})

test('Negociação com a IA no Mercado Aberto: proposta recusada, contraproposta e pechincha no d100', async ({ page }) => {
  test.setTimeout(90_000)
  const erros: string[] = []
  page.on('pageerror', (e) => erros.push(e.message))
  await page.goto('/')
  await dispensarDicas(page)
  await entrar(page, 'Pechincheiro', '7777')
  await abrirCriarLiga(page)
  await page.getByRole('button', { name: 'Criar a liga' }).click()
  await page.getByRole('region', { name: 'Série C' }).getByRole('button', { name: 'Entrar aqui' }).first().click()
  await forjarRapido(page, 'Arena da Pechincha')
  await page.getByRole('button', { name: /Ir para a Sede/ }).click()
  // Atalho do teste: temporada em andamento, caixa de sobra e um alvo com nome conhecido num clube da IA
  await page.evaluate(() => {
    const chave = 'camisapesada_local_v2'
    const banco = JSON.parse(localStorage.getItem(chave) ?? '{}')
    const sessao = sessionStorage.getItem('camisapesada_local_sessao')
    const clube = banco.clubes.find((c: { donoId: string | null }) => c.donoId === sessao)
    const liga = banco.ligas.find((l: { id: string }) => l.id === clube.ligaId)
    liga.status = 'temporada'
    liga.rodadaAtual = 2
    clube.caixa = 200_000_000
    const ia = banco.clubes.find((c: { ligaId: string; donoId: string | null; divisao: string }) => c.ligaId === liga.id && !c.donoId && c.divisao === 'C')
    const alvo = banco.jogadores.filter((j: { clubeId: string | null }) => j.clubeId === ia.id).sort((a: { overall: number }, b: { overall: number }) => b.overall - a.overall)[0]
    alvo.nome = 'Alvo Negociado'
    localStorage.setItem(chave, JSON.stringify(banco))
  })
  await page.reload()
  await page.getByRole('tab', { name: /Mercado/ }).first().click()
  await page.getByRole('group', { name: 'De onde' }).getByRole('button', { name: 'Clubes da IA' }).click()
  await page.getByLabel('Buscar por nome').fill('Alvo Negociado')
  const linha = page.getByRole('list', { name: 'Jogadores à venda' }).getByRole('listitem').filter({ hasText: 'Alvo Negociado' }).first()
  await expect(linha.getByLabel('Clube da IA')).toBeVisible()
  await linha.getByRole('button', { name: 'Negociar' }).click()
  // A Mesa de negociacao abre numa janela por cima da vitrine
  const mesa = page.getByRole('dialog', { name: 'Mesa de negociação' })
  await expect(mesa.getByRole('article', { name: 'Carta de Alvo Negociado' })).toBeVisible()
  const painel = mesa.getByLabel('Negociar Alvo Negociado')
  await expect(painel).toContainText('Propostas nesta rodada: 0/3')
  // Muito abaixo do pedido: recusa
  await painel.getByLabel('Sua proposta em milhões').fill('0.1')
  await painel.getByRole('button', { name: /Fazer proposta/ }).click()
  await expect(painel).toContainText('Recusou')
  await expect(painel).toContainText('Propostas nesta rodada: 1/3')
  // 15% abaixo: contraproposta (perto do pedido e com caixa)
  await painel.getByRole('button', { name: /^-15%/ }).click()
  await painel.getByRole('button', { name: /Fazer proposta/ }).click()
  await expect(painel).toContainText('topa por')
  await expect(painel.getByRole('button', { name: /^Aceitar/ })).toBeVisible()
  // Pechincha: o dado espera o toque e so depois mostra o resultado
  await painel.getByRole('button', { name: /Pechinchar/ }).click()
  await expect(painel.getByRole('button', { name: /Pechinchar/ })).toBeDisabled()
  await painel.getByRole('button', { name: /rolar/i }).click()
  await expect(painel).toContainText('Pedido agora:', { timeout: 5_000 })
  await expect(painel.getByRole('button', { name: /^Aceitar/ })).toHaveCount(0)
  if (process.env.CAPTURAS_TEMPORADA) await page.screenshot({ path: `${process.env.CAPTURAS_TEMPORADA}/negociacao.png`, fullPage: true })
  // Comprar pelo pedido de agora (com a pechincha) fecha na hora
  await mesa.getByRole('button', { name: /Pagar o pedido/ }).click()
  await expect(mesa).toHaveCount(0)
  await page.getByRole('alertdialog', { name: 'Confirmar' }).getByRole('button', { name: 'Confirmar' }).click()
  await expect(page.getByText('Alvo Negociado chegou ao clube!')).toBeVisible()
  expect(erros).toEqual([])
})
