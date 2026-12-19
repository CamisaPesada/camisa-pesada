// Sair da liga (amigo, no lobby) e apagar a liga (criador, digitando o codigo).
import { expect, test } from '@playwright/test'
import { dispensarDicas, entrar, vigiarErros } from './ajudantes'

test('amigo sai da liga e libera a vaga; criador apaga a liga com o codigo', async ({ context, page }) => {
  const erros = vigiarErros(page, 'Criador')
  await page.goto('/')
  await dispensarDicas(page)
  await entrar(page, 'Criador', '1234')
  await page.getByRole('button', { name: /Criar Nova Liga/ }).click()
  await page.getByRole('button', { name: /Criar Liga/ }).click()
  await expect(page).toHaveURL(/#\/liga\//)
  const codigo = (await page.locator('header button span.titulo-pixel').first().textContent())?.trim() ?? ''
  const nomeLiga = (await page.getByRole('heading', { level: 1 }).textContent())?.trim() ?? ''

  // O criador ve "Apagar liga" (no lobby pode sempre)
  const saidaCriador = page.getByRole('region', { name: 'Sair da liga' })
  await expect(saidaCriador.getByRole('button', { name: /Apagar liga/ })).toBeEnabled()

  // Amiga entra pelo codigo, assina o contrato e sai da liga
  const amiga = await context.newPage()
  const errosAmiga = vigiarErros(amiga, 'Amiga')
  await amiga.goto('/')
  await entrar(amiga, 'Amiga', '9999')
  await amiga.locator('#codigo').fill(codigo)
  await amiga.getByRole('button', { name: 'Entrar na liga pelo código' }).click()
  await amiga.getByRole('region', { name: 'Série C' }).getByRole('button', { name: 'Entrar aqui' }).first().click()
  await amiga.locator('#forja-nome').fill('Clube da Amiga')
  await amiga.locator('#forja-estadio').fill('Arena da Amiga')
  await amiga.getByRole('button', { name: /Assinar e continuar/ }).click()
  await expect(amiga.getByRole('heading', { name: '2. Forma' })).toBeVisible()
  await amiga.getByRole('button', { name: 'Lobby' }).click()
  await expect(amiga.getByText('Você', { exact: true })).toBeVisible()
  await amiga.getByRole('region', { name: 'Sair da liga' }).getByRole('button', { name: /Sair da liga/ }).click()
  const janela = amiga.getByRole('dialog', { name: 'Sair da liga?' })
  await expect(janela.getByText('Clube da Amiga')).toBeVisible()
  await janela.getByRole('button', { name: /Sair da liga/ }).click()
  await expect(amiga).toHaveURL(/#\/$|#\/entrada|\/$/)
  await expect(amiga.getByText(`Você saiu da liga ${nomeLiga}.`)).toBeVisible()
  await expect(amiga.getByText('Você ainda não está em nenhuma liga.')).toBeVisible()

  // Na tela do criador a vaga volta a ser da IA (tempo real) e fica livre de novo
  const serieC = page.getByRole('region', { name: 'Série C' })
  await expect(serieC.getByText('Clube da Amiga', { exact: true })).toBeVisible()
  await expect(serieC.getByText('Você', { exact: true })).toHaveCount(0)

  // Apagar: o botao so libera com o codigo certo
  await saidaCriador.getByRole('button', { name: /Apagar liga/ }).click()
  const confirmar = page.getByRole('dialog', { name: 'Apagar a liga?' })
  const apagar = confirmar.getByRole('button', { name: /Apagar para sempre/ })
  await expect(apagar).toBeDisabled()
  await confirmar.locator('#apagar-codigo').fill('XXXXXX')
  await expect(apagar).toBeDisabled()
  await confirmar.locator('#apagar-codigo').fill(codigo.toLowerCase())
  await apagar.click()
  await expect(page.getByText(`A liga ${nomeLiga} foi apagada.`)).toBeVisible()
  await expect(page.getByText('Você ainda não está em nenhuma liga.')).toBeVisible()

  expect(erros).toEqual([])
  expect(errosAmiga).toEqual([])
})
