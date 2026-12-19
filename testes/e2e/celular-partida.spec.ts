// Celular (iPhone 13): prancheta, partida ao vivo e duelo de penalti cabem na tela, sem rolagem lateral.
import { expect, test } from '@playwright/test'
import { canvasDesenhado, dispensarDicas, entrar, forjarRapido, semRolagemLateral, vigiarErros } from './ajudantes'

const PASTA = process.env.CAPTURAS_PARTIDA

test('prancheta, partida e pênaltis cabem no celular', async ({ page }) => {
  test.setTimeout(180_000)
  const erros = vigiarErros(page)
  await page.goto('/')
  await dispensarDicas(page)
  await entrar(page, 'Bolso', '3434')
  await page.getByRole('button', { name: /Criar Nova Liga/ }).click()
  await page.getByRole('button', { name: /Criar Liga/ }).click()
  await page.getByRole('region', { name: 'Série C' }).getByRole('button', { name: 'Entrar aqui' }).first().click()
  await forjarRapido(page, 'Estádio de Bolso')
  await page.getByRole('button', { name: /Ir para a Sede/ }).click()

  const card = page.getByRole('region', { name: 'Prancheta e amistoso' })
  await card.getByRole('button', { name: 'Prancheta Tática' }).click()
  await expect(page.getByLabel('Campinho 4-4-2')).toBeVisible()
  await semRolagemLateral(page)
  await page.getByRole('button', { name: '+ Nova regra' }).click()
  await semRolagemLateral(page)
  if (PASTA) await page.screenshot({ path: `${PASTA}/celular-prancheta.png`, fullPage: true })

  await page.getByRole('button', { name: /Testar num amistoso/ }).click()
  await card.getByRole('button', { name: /Jogar amistoso/ }).click()
  await page.getByRole('button', { name: /Apito inicial/ }).click()
  await canvasDesenhado(page, 'Campo:')
  await semRolagemLateral(page)
  if (PASTA) await page.screenshot({ path: `${PASTA}/celular-ao-vivo.png`, fullPage: true })
  await page.getByRole('button', { name: /Sair do amistoso/ }).click()

  await card.getByRole('button', { name: /Treino de pênaltis/ }).click()
  await page.getByRole('button', { name: /Para a marca da cal/ }).click()
  await page.getByRole('button', { name: 'Entregar a ordem' }).click()
  const duelo = page.getByRole('region', { name: 'Duelo de pênalti' })
  await expect(duelo).toBeVisible()
  await semRolagemLateral(page)
  if (PASTA) await page.screenshot({ path: `${PASTA}/celular-duelo.png`, fullPage: true })
  await duelo.getByRole('button', { name: 'Direita baixa' }).tap()
  await duelo.getByRole('button', { name: /Bater!|Pular!/ }).tap()
  await expect(page.getByRole('status', { name: 'Resultado do pênalti' })).toBeVisible()
  await semRolagemLateral(page)
  expect(erros).toEqual([])
})
