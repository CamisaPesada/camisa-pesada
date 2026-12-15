// Celular (iPhone 13): nada pode vazar para os lados e o tutor nao pode esconder botoes.
import { expect, test } from '@playwright/test'
import { canvasDesenhado, dispensarDicas, entrar, semRolagemLateral, vigiarErros } from './ajudantes'

test('jogo cabe na tela do celular do login ate a sede', async ({ page }) => {
  const erros = vigiarErros(page)
  await page.goto('/')
  await semRolagemLateral(page)

  // Com o Eurico Melamba aberto, o botao de entrar ainda e alcancavel
  await page.locator('#apelido').fill('Celular')
  await page.locator('#pin').fill('1111')
  const botao = page.getByRole('button', { name: /Entrar em Campo/ })
  await botao.scrollIntoViewIfNeeded()
  await botao.click({ trial: true })
  await dispensarDicas(page)
  await entrar(page, 'Celular', '1111')
  await semRolagemLateral(page)

  await page.getByRole('button', { name: /Criar Nova Liga/ }).click()
  await page.getByRole('button', { name: /Criar Liga/ }).click()
  await expect(page).toHaveURL(/#\/liga\//)
  await semRolagemLateral(page)

  await page.getByRole('button', { name: 'Entrar aqui' }).click()
  await semRolagemLateral(page)
  await expect(page).toHaveURL(/#\/forja\//)
  await semRolagemLateral(page)
  await page.locator('#forja-estadio').fill('Estádio do Celular')
  await page.getByRole('button', { name: /Assinar e continuar/ }).click()
  // Todos os passos cabem na tela, inclusive a Bancada do Artista e o Estudio de Uniformes
  for (const titulo of ['2. Forma', '3. Fundo e cores', '4. Símbolo', '5. Retoques', '6. Uniforme titular', '7. Uniforme reserva', '8. Arquétipo']) {
    await expect(page.getByRole('heading', { name: titulo })).toBeVisible()
    await semRolagemLateral(page)
    if (titulo === '5. Retoques') await page.getByRole('application', { name: /Bancada do Artista/ }).tap()
    if (titulo === '6. Uniforme titular') {
      // No celular o jogador vestido fica junto do uniforme (a coluna lateral some)
      await canvasDesenhado(page, 'Jogador com o uniforme (celular)')
      await page.getByRole('group', { name: 'Padrão da camisa' }).getByRole('button', { name: 'Listras Verticais' }).tap()
      await semRolagemLateral(page)
    }
    if (titulo === '8. Arquétipo') {
      await page.getByRole('button', { name: 'Contrato de O Negociador' }).tap()
      await semRolagemLateral(page)
    } else await page.getByRole('button', { name: /^Avançar/ }).click()
  }
  await page.getByRole('button', { name: /Assinar e fundar o clube/ }).click()
  // o aperto de maos cabe na tela do celular
  await expect(page.getByRole('dialog', { name: /Aperto de mãos/ })).toBeVisible()
  await semRolagemLateral(page)
  await expect(page.getByText('Cerimônia de Fundação')).toBeVisible({ timeout: 10_000 })
  await semRolagemLateral(page)
  await page.getByRole('button', { name: /Ir para a Sede/ }).click()
  await expect(page).toHaveURL(/#\/sede\//)
  await semRolagemLateral(page)
  for (const aba of ['2. Mercado', '3. Liga & Mapa', '4. Estádio & Caixa']) {
    await page.getByRole('tab', { name: aba }).click()
    await semRolagemLateral(page)
  }
  expect(erros).toEqual([])
})

test('Banco de Dados cabe no celular: seletor de clube e ficha em janela', async ({ page }) => {
  const erros = vigiarErros(page)
  await page.goto('/#/banco')
  await expect(page.getByRole('heading', { name: 'Banco de Dados' })).toBeVisible()
  await dispensarDicas(page)
  await semRolagemLateral(page)
  await page.getByLabel('Clube', { exact: true }).selectOption('palmeiras')
  await expect(page).toHaveURL(/#\/banco\/palmeiras$/)
  await page.getByRole('button', { name: /Gustavo Gómez/ }).click()
  const janela = page.getByRole('dialog', { name: 'Ficha do jogador' })
  await expect(janela.getByRole('article', { name: /Ficha de Gustavo Gómez/ })).toBeVisible()
  await semRolagemLateral(page)
  expect(erros).toEqual([])
})
