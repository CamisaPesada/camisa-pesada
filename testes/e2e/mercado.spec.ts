// Mercado Inicial (Marco 3) no computador: dois amigos, Selecao Oculta, compra direta,
// Palco do Leilao ao vivo entre duas abas e a trava anti-falencia.
import { expect, test, type Page } from '@playwright/test'
import { dispensarDicas, entrar, forjarRapido, vigiarErros } from './ajudantes'

const cardDe = (pagina: Page, nome: string) => pagina.getByRole('region', { name: 'Vitrine do Mercado' }).getByRole('article', { name: nome, exact: true })

test('Mercado Inicial: selecao oculta, compra direta, leilao ao vivo e trava', async ({ context, page }) => {
  test.setTimeout(150_000)
  const erros = vigiarErros(page, 'Zeca')

  // --- Zeca cria a liga e funda o clube ---
  await page.goto('/')
  await dispensarDicas(page)
  await entrar(page, 'Zeca', '1234')
  await page.getByRole('button', { name: /Criar Nova Liga/ }).click()
  await page.getByRole('button', { name: /Criar Liga/ }).click()
  await expect(page).toHaveURL(/#\/liga\//)
  const codigo = (await page.locator('header button span.titulo-pixel').first().textContent())?.trim() ?? ''
  await page.getByRole('region', { name: 'Série C' }).getByRole('button', { name: 'Entrar aqui' }).click()
  await forjarRapido(page, 'Arena do Zeca')

  // --- Bia entra pelo codigo e assina, mas para no meio da Forja: o Mercado ainda nao abre ---
  const bia = await context.newPage()
  const errosBia = vigiarErros(bia, 'Bia')
  await bia.goto('/')
  await entrar(bia, 'Bia', '9999')
  await bia.locator('#codigo').fill(codigo)
  await bia.getByRole('button', { name: 'Entrar na liga pelo código' }).click()
  await bia.getByRole('region', { name: 'Série C' }).getByRole('button', { name: 'Entrar aqui' }).click()
  await expect(bia).toHaveURL(/#\/forja\//)

  await bia.locator('#forja-estadio').fill('Alçapão da Bia')
  await bia.getByRole('button', { name: /Assinar e continuar/ }).click()
  await bia.getByRole('button', { name: 'Lobby' }).click()
  const largada = page.getByRole('region', { name: 'Largada do Mercado' })
  const abrir = largada.getByRole('button', { name: 'Abrir o Mercado' })
  await expect(largada.getByText(/\(na Forja\)/)).toBeVisible()
  await expect(abrir).toBeDisabled()
  await expect(largada.getByText(/precisam terminar a Forja/)).toBeVisible()
  await expect(bia.getByRole('button', { name: 'Abrir o Mercado' })).toHaveCount(0)
  await bia.getByRole('button', { name: /Continuar a Forja/ }).click()
  for (let i = 0; i < 6; i++) await bia.getByRole('button', { name: /^Avançar/ }).click()
  await bia.getByRole('button', { name: 'Contrato de O Negociador' }).click()
  await bia.getByRole('button', { name: /Assinar e fundar o clube/ }).click()
  await expect(bia.getByText('Cerimônia de Fundação')).toBeVisible({ timeout: 10_000 })
  await bia.getByRole('button', { name: /Ver o Lobby/ }).click()
  // Bia nao e a criadora: so ve o aviso de quem da a largada
  await expect(bia.getByText(/O Mercado abre quando Zeca der a largada/)).toBeVisible()

  // --- Zeca abre o Mercado: as vagas fecham e todos vao para a Selecao Oculta ---
  await expect(abrir).toBeEnabled()
  await abrir.click()
  await expect(page).toHaveURL(/\/mercado$/)
  await expect(page.getByRole('heading', { name: 'Seleção Oculta • Rodada #1' })).toBeVisible()
  await expect(page.getByText(/^[45]:\d\d$/)).toBeVisible()
  await expect(bia.getByText('O Mercado Inicial está aberto!', { exact: false })).toBeVisible()
  await bia.getByRole('button', { name: 'Ir para o Mercado' }).click()
  await expect(bia.getByRole('heading', { name: 'Seleção Oculta • Rodada #1' })).toBeVisible()

  // Trava anti-falencia (nao pode): o mais caro do Brasil nao cabe nos $ 70M com a reserva dos 18
  await page.getByLabel('Ordenar').selectOption('preco')
  const maisCaro = page.getByRole('region', { name: 'Vitrine do Mercado' }).getByRole('article').first()
  await expect(maisCaro.getByRole('button', { name: /^Marcar / })).toBeDisabled()
  await expect(maisCaro.getByText('Sem caixa')).toBeVisible()
  await page.getByLabel('Ordenar').selectOption('ovr')

  // Dois atacantes da Serie C: o 1o os dois querem (leilao), o 2o so o Zeca (compra direta)
  await page.getByRole('button', { name: 'ATA', exact: true }).click()
  await page.getByLabel('Origem').selectOption('C')
  const cards = page.getByRole('region', { name: 'Vitrine do Mercado' }).getByRole('article')
  const disputado = (await cards.nth(0).getAttribute('aria-label')) ?? ''
  const direto = (await cards.nth(1).getAttribute('aria-label')) ?? ''
  expect(disputado).not.toBe('')
  expect(direto).not.toBe(disputado)
  for (const nome of [disputado, direto]) {
    await cardDe(page, nome).getByRole('button', { name: `Marcar ${nome}` }).click()
    await expect(cardDe(page, nome).getByRole('button', { name: `Desmarcar ${nome}` })).toHaveAttribute('aria-pressed', 'true')
  }
  await expect(page.getByText(/Alvos marcados: 2/)).toBeVisible()

  // Segredo: a Bia nao ve as marcacoes do Zeca
  await bia.getByPlaceholder('Buscar pelo nome').fill(disputado)
  await expect(cardDe(bia, disputado).getByRole('button', { name: `Marcar ${disputado}` })).toHaveAttribute('aria-pressed', 'false')
  await cardDe(bia, disputado).getByRole('button', { name: `Marcar ${disputado}` }).click()
  await expect(cardDe(bia, disputado).getByRole('button', { name: `Desmarcar ${disputado}` })).toBeVisible()

  // Zeca confirma e espera a Bia
  await page.getByRole('button', { name: 'Confirmar Alvos da Rodada' }).click()
  await expect(page.getByText(/Alvos confirmados! Esperando/)).toBeVisible()
  await expect(cardDe(page, direto).getByRole('button', { name: `Desmarcar ${direto}` })).toBeDisabled()
  await bia.getByRole('button', { name: 'Confirmar Alvos da Rodada' }).click()

  // --- Apuracao: 1 compra direta e 1 leilao; o Palco abre nas duas telas ---
  const apuracao = page.getByRole('region', { name: 'Apuração' })
  await expect(apuracao).toContainText('1 compra direta')
  await expect(apuracao).toContainText('1 leilão')
  const palco = page.getByRole('region', { name: 'Palco do Leilão' })
  const palcoBia = bia.getByRole('region', { name: 'Palco do Leilão' })
  await expect(palco.getByText(disputado, { exact: true })).toBeVisible()
  await expect(palcoBia.getByText(disputado, { exact: true })).toBeVisible()
  await expect(page.getByRole('img', { name: disputado })).toBeVisible()
  await expect(page.getByText('1/18').first()).toBeVisible()

  // Zeca abre pelo Preco Base; a Bia (Negociadora) cobre com +$ 0,25M
  await palco.getByRole('button', { name: /^Abrir o leilão/ }).click()
  await expect(palco.getByText('Você está ganhando')).toBeVisible()
  await expect(palco.getByRole('button', { name: /^Dar lance/ })).toBeDisabled()
  await expect(palcoBia.getByRole('button', { name: /^Dar lance \+\$ 250mil/ })).toBeEnabled()
  await palcoBia.getByRole('button', { name: /^Dar lance/ }).click()
  await expect(palcoBia.getByText('Você está ganhando')).toBeVisible()
  await expect(palco.getByRole('list', { name: 'Lances ao vivo' }).getByRole('listitem')).toHaveCount(2)

  // Martelo: ninguem cobre e a Bia leva
  await expect(bia.getByText(new RegExp(`Vendido! ${disputado} vai para o seu clube`))).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText(new RegExp(`Vendido! ${disputado} vai para`))).toBeVisible()

  // --- Rodada #2 abre sozinha (ninguem tem 18) com os elencos atualizados ---
  await expect(page.getByRole('heading', { name: 'Seleção Oculta • Rodada #2' })).toBeVisible()
  await expect(bia.getByRole('heading', { name: 'Seleção Oculta • Rodada #2' })).toBeVisible()
  await page.getByPlaceholder('Buscar pelo nome').fill(disputado)
  await expect(cardDe(page, disputado)).toHaveCount(0)
  await page.getByRole('tab', { name: '1. Sede & Time' }).click()
  await expect(page.getByText('Resumo do Elenco')).toBeVisible()
  await expect(page.getByText('1/18', { exact: true })).toBeVisible()
  // Ainda na rodada 2: o criador so pode completar e encerrar a partir da 3a
  await page.getByRole('tab', { name: '2. Mercado' }).click()
  await expect(page.getByRole('button', { name: 'Completar e encerrar o Mercado' })).toHaveCount(0)

  expect([...erros, ...errosBia]).toEqual([])
})
