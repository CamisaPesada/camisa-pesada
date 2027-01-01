// Banco de Dados (Passo 4): abre sem login, navega por clube, abre a ficha e busca pelo nome.
import { expect, test } from '@playwright/test'
import { dispensarDicas, vigiarErros } from './ajudantes'

test('Banco de Dados: clubes, elenco, ficha e busca (computador)', async ({ page }) => {
  const erros = vigiarErros(page)
  await page.goto('/')
  await page.getByRole('button', { name: /Ver o Banco de Dados/ }).click()
  await expect(page).toHaveURL(/#\/banco/)
  await expect(page.getByRole('heading', { name: 'Banco de Dados' })).toBeVisible()
  await dispensarDicas(page)

  // Serie A aberta, Flamengo na lista; abrir o elenco e a ficha
  await page.getByRole('navigation', { name: /Clubes: Série A/ }).getByRole('button', { name: /Flamengo/ }).click()
  await expect(page).toHaveURL(/#\/banco\/flamengo$/)
  await expect(page.getByRole('heading', { name: 'Flamengo', level: 2 })).toBeVisible()
  // estadio do clube real: o Maracana tem desenho proprio e nivel 5 em tudo
  const estadio = page.getByRole('region', { name: 'Estádio do Flamengo' })
  await expect(estadio.getByRole('heading', { name: 'Maracanã' })).toBeVisible()
  await expect(estadio).toContainText('Desenho próprio')
  await expect(estadio).toContainText('Arquibancadas 5 • Gramado 5 • CT & DM 5 • Iluminação 5')
  await estadio.getByRole('button', { name: 'C. Cartão-postal' }).click()
  await expect(estadio.getByRole('button', { name: 'C. Cartão-postal' })).toHaveAttribute('aria-pressed', 'true')
  await expect(estadio.getByRole('img', { name: /vista C, Cartão-postal/ })).toBeVisible()
  await page.getByRole('button', { name: /De Arrascaeta/ }).click()
  await expect(page).toHaveURL(/#\/banco\/flamengo\/v2-flamengo-de-arrascaeta/)
  const ficha = page.getByRole('article', { name: 'Ficha de De Arrascaeta' })
  await expect(ficha).toBeVisible()
  await expect(ficha.getByRole('list', { name: 'Atributos principais da função' }).getByRole('listitem')).toHaveCount(6)

  // F5 mantem clube e jogador
  await page.reload()
  await expect(page.getByRole('article', { name: 'Ficha de De Arrascaeta' })).toBeVisible()

  // Estrangeiros e busca por nome em qualquer clube
  await page.getByRole('button', { name: 'América do Sul' }).click()
  await expect(page.getByRole('navigation', { name: /Clubes: América do Sul/ })).toBeVisible()
  // Resto do mundo: os clubes de fora das copas, com o escudo do patch convertido
  await page.getByRole('button', { name: 'Resto do mundo' }).click()
  await expect(page.getByRole('navigation', { name: /Clubes: Resto do mundo/ })).toBeVisible()
  await page.getByPlaceholder(/Buscar jogador/).fill('neymar')
  await page.getByRole('button', { name: /Neymar/ }).first().click()
  await expect(page).toHaveURL(/#\/banco\/santos\//)
  await expect(page.getByRole('article', { name: /Ficha de Neymar/ })).toBeVisible()
  expect(erros).toEqual([])
})
