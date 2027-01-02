// Celular (iPhone 13): nada pode vazar para os lados e o tutor nao pode esconder botoes.
import { expect, test } from '@playwright/test'
import { abrirCriarLiga, canvasDesenhado, dispensarDicas, entrar, forjarRapido, semEurico, semRolagemLateral, vigiarErros } from './ajudantes'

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
  // No celular o Eurico nao aparece na entrada (nao tapa o login); desliga direto para o resto do teste
  await semEurico(page)
  await entrar(page, 'Celular', '1111')
  await semRolagemLateral(page)

  await abrirCriarLiga(page)
  await page.getByRole('button', { name: 'Criar a liga' }).click()
  await expect(page).toHaveURL(/#\/liga\//)
  await semRolagemLateral(page)

  await page.getByRole('button', { name: 'Entrar aqui' }).first().click()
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
  // O Eurico dispensado na caixinha volta pela aba dele no Manual do Cartola
  await expect(page.getByText('EURICO MELAMBA')).toHaveCount(0)
  await page.getByRole('button', { name: 'Menu do clube' }).click()
  await page.getByRole('menuitem', { name: 'Manual do Cartola' }).click()
  await page.getByRole('tab', { name: 'Eurico' }).click()
  await expect(page.getByText(/está descansando/)).toBeVisible()
  await semRolagemLateral(page)
  await page.getByRole('button', { name: 'Reativar o Eurico Melamba' }).click()
  await expect(page.getByText(/está ligado/)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByText('EURICO MELAMBA')).toBeVisible()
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

test('Mercado cabe no celular: Sala, vitrine e Prancheta em janela pelo botão "Meu time"', async ({ page }) => {
  test.setTimeout(90_000)
  const erros = vigiarErros(page)
  await page.goto('/')
  await semEurico(page)
  await entrar(page, 'Celular', '2222')
  await abrirCriarLiga(page)
  await page.getByRole('button', { name: 'Criar a liga' }).click()
  await expect(page).toHaveURL(/#\/liga\//)
  await page.getByRole('region', { name: 'Série C' }).getByRole('button', { name: 'Entrar aqui' }).first().click()
  await forjarRapido(page, 'Arena do Celular')
  await page.getByRole('region', { name: 'Largada do Mercado' }).getByRole('button', { name: 'Abrir o Mercado' }).click()
  await expect(page).toHaveURL(/\/mercado$/)
  const sala = page.getByRole('region', { name: 'Sala do Mercado' })
  await expect(sala).toBeVisible()
  await semRolagemLateral(page)
  await sala.getByRole('button', { name: 'Estou pronto' }).click()
  await expect(page.getByRole('heading', { name: 'Seleção Oculta • Rodada #1' })).toBeVisible()
  await expect(page.getByText('A 1ª rodada começa em')).toHaveCount(0, { timeout: 10_000 })
  await semRolagemLateral(page)

  // O botao "Meu time" nao fica por cima do Botao Guia e abre a Prancheta dentro da tela
  const meuTime = page.getByRole('button', { name: /^Meu time: 0 de 18/ })
  const guia = page.getByRole('button', { name: /Ver meu Elenco/ })
  const [a, b] = [await meuTime.boundingBox(), await guia.boundingBox()]
  expect(a && b && (a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y)).toBe(true)
  await meuTime.click()
  const janela = page.getByRole('dialog', { name: 'Prancheta do Mercado' })
  await expect(janela).toBeInViewport()
  await expect(janela.getByRole('list', { name: 'Mínimos por posição' })).toContainText('GOL 0/2')
  await semRolagemLateral(page)
  // Vaga vazia: fecha a janela e a vitrine passa a mostrar a posicao
  await janela.getByRole('button', { name: 'Procurar Goleiro na vitrine' }).click()
  await expect(janela).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'GOL', exact: true })).toHaveAttribute('aria-pressed', 'true')
  expect(erros).toEqual([])
})
