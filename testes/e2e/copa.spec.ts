import { expect, test, type Page } from '@playwright/test'
import { dispensarDicas, entrar, forjarRapido, irAoPronto, passoDoJogo, vigiarErros } from './ajudantes'

const PASTA = process.env.CAPTURAS_COPA

async function captura(page: Page, nome: string) {
  if (PASTA) await page.screenshot({ path: `${PASTA}/${nome}.png`, fullPage: true })
}

/** Atalho do teste (modo local): o Mercado acabou e a copa comeca (os grupos sao sorteados na hora). */
async function comecarCopa(page: Page) {
  await page.evaluate(() => {
    const chave = 'camisapesada_local_v2'
    const banco = JSON.parse(localStorage.getItem(chave) ?? '{}')
    const sessao = sessionStorage.getItem('camisapesada_local_sessao')
    const clube = banco.clubes.find((c: { donoId: string | null }) => c.donoId === sessao)
    banco.ligas.find((l: { id: string }) => l.id === clube.ligaId).status = 'temporada'
    localStorage.setItem(chave, JSON.stringify(banco))
  })
  await page.reload()
}

test('copa relâmpago: 3 modos, copa de 8, grupos, mata-mata e campeão', async ({ page }) => {
  test.setTimeout(300_000)
  const erros = vigiarErros(page)
  await page.goto('/')
  await dispensarDicas(page)
  await entrar(page, 'Relampago', '8888')

  // Passo 1: os 3 modos lado a lado (o Clube Real ainda nao abre)
  await page.getByRole('button', { name: /Criar Nova Liga/ }).click()
  await expect(page.getByRole('button', { name: /Carreira do Herói/ }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: /Clube Real/ })).toBeDisabled()
  await page.getByRole('button', { name: /Copa Relâmpago/ }).first().click()
  await captura(page, 'modos')
  await page.getByRole('button', { name: /Continuar com Copa Relâmpago/ }).click()

  // Passo 2: copa de 8 clubes
  await page.getByRole('button', { name: /^8/ }).click()
  await expect(page.getByText(/Semifinal/).first()).toBeVisible()
  await captura(page, 'regras-copa')
  await page.getByRole('button', { name: 'Criar a copa' }).click()
  await expect(page).toHaveURL(/#\/liga\//)

  // Lobby: so os clubes da copa (recolhidos, so para consulta)
  await page.getByText(/^Ver os \d+ clubes da copa$/).click()
  const vagas = page.getByRole('region', { name: 'Clubes da copa' })
  await expect(vagas).toBeVisible()
  await expect(page.getByRole('region', { name: 'Série C' })).toHaveCount(0)
  await captura(page, 'lobby-copa')
  await page.getByRole('button', { name: 'Fundar meu clube' }).click()
  await forjarRapido(page, 'Arena Relâmpago')
  await page.getByRole('button', { name: /Ir para a Sede/ }).click()
  await comecarCopa(page)

  // Sede da Copa: sem Estadio & Caixa, a aba 3 e a Copa
  await expect(page.getByRole('tab', { name: '3. Copa' })).toBeVisible()
  await expect(page.getByRole('tab', { name: /Estádio & Caixa/ })).toHaveCount(0)
  const card = page.getByRole('region', { name: 'Próximo jogo' })
  await irAoPronto(card)
  await expect(card).toContainText('Vale 3 pontos no grupo')
  await page.getByRole('tab', { name: '3. Copa' }).click()
  await expect(page.getByText('Grupo A', { exact: true })).toBeVisible()
  await expect(page.getByText('Grupo B', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Mata-mata' })).toBeVisible()
  await captura(page, 'copa-grupos')
  await page.getByRole('tab', { name: '1. Sede & Time' }).click()

  // Joga ate o fim: o Auxiliar joga os jogos do tecnico e a IA simula o resto
  const fim = page.getByRole('heading', { name: 'A copa terminou!' })
  for (let i = 0; i < 12 && !(await fim.isVisible()); i++) {
    const auxiliar = card.getByRole('button', { name: /Deixar o Auxiliar jogar/ })
    const seguidas = card.getByRole('button', { name: /Simular rodadas seguidas/ })
    const simular = card.getByRole('button', { name: /Simular a rodada/ })
    const podeJogar = card.getByRole('button', { name: 'Pode jogar' })
    // Jogo do tecnico: os botoes ficam no ultimo passo do passo a passo do jogo
    const pronto = passoDoJogo(card, 'Pronto')
    await expect(auxiliar.or(podeJogar).or(seguidas).or(simular).or(fim).or(pronto).first()).toBeVisible({ timeout: 30_000 })
    if ((await pronto.isVisible()) && (await pronto.getAttribute('aria-current')) !== 'step') {
      await pronto.click()
      await expect(auxiliar.or(podeJogar).first()).toBeVisible()
    }
    if (await podeJogar.isVisible()) {
      await podeJogar.click()
    } else if (await auxiliar.isVisible()) {
      await auxiliar.click()
      await card.getByRole('button', { name: 'Pode jogar' }).click()
    } else if (await seguidas.isVisible()) {
      await seguidas.click()
    } else if (await simular.isVisible()) {
      await simular.click()
    }
    await page.waitForTimeout(1500)
  }
  await expect(fim).toBeVisible({ timeout: 60_000 })
  await expect(page.getByText('Encerrada').first()).toBeVisible()

  // O campeao e a chave completa
  await page.getByRole('button', { name: /Ver o campeão/i }).first().click()
  await expect(page.getByText(/Campeão da /)).toBeVisible()
  await expect(page.getByText('Final 🏆')).toBeVisible()
  await captura(page, 'copa-campea')
  expect(erros).toEqual([])
})
