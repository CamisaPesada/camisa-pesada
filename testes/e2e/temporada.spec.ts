import { expect, test, type Page } from '@playwright/test'
import { dispensarDicas, entrar, forjarRapido, transmissaoNoAr, vigiarErros } from './ajudantes'

const PASTA = process.env.CAPTURAS_TEMPORADA

async function captura(page: Page, nome: string) {
  if (PASTA) await page.screenshot({ path: `${PASTA}/${nome}.png`, fullPage: true })
}

/** Atalho do teste (modo local): o Mercado acabou e o campeonato comeca (o calendario nasce na hora). */
async function comecarTemporada(page: Page) {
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

/** Joga ate o Pos-jogo respondendo o que o motor pedir (vestiario e penaltis). */
async function jogarAteOFim(page: Page) {
  const pos = page.getByRole('region', { name: 'Pós-jogo' })
  for (let i = 0; i < 400 && !(await pos.isVisible()); i++) {
    const segundoTempo = page.getByRole('button', { name: /Voltar para o 2º tempo/ })
    if (await segundoTempo.isVisible()) await segundoTempo.click()
    const duelo = page.getByRole('region', { name: 'Duelo de pênalti' })
    if (await duelo.isVisible()) {
      await duelo.getByRole('button', { name: 'Esquerda baixa' }).click()
      await duelo.getByRole('button', { name: /Bater!|Pular!/ }).click()
    }
    await page.waitForTimeout(300)
  }
  await expect(pos).toBeVisible()
  return pos
}

test('temporada: jogo oficial ao vivo vale pontos, a rodada fecha sozinha e a tabela anda', async ({ page }) => {
  test.setTimeout(240_000)
  const erros = vigiarErros(page)
  await page.goto('/')
  await dispensarDicas(page)
  await entrar(page, 'Campeao', '2323')
  await page.getByRole('button', { name: /Criar Nova Liga/ }).click()
  await page.getByRole('button', { name: /Criar Liga/ }).click()
  await page.getByRole('region', { name: 'Série C' }).getByRole('button', { name: 'Entrar aqui' }).first().click()
  await forjarRapido(page, 'Arena da Rodada')
  await page.getByRole('button', { name: /Ir para a Sede/ }).click()
  await comecarTemporada(page)

  // Card da rodada: o adversario, o mando e os dois jeitos de jogar
  const card = page.getByRole('region', { name: 'Próximo jogo' })
  await expect(card).toContainText('Rodada 1')
  await expect(card).toContainText('de 23 da Série C')
  await expect(card.getByText(/EM CASA|FORA/)).toBeVisible()
  await expect(card.getByRole('button', { name: /Deixar o Auxiliar jogar/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Jogar Rodada/ })).toBeVisible()
  await captura(page, 'sede-rodada-1')

  // Tabela de verdade (todos zerados) e os jogos da rodada
  await page.getByRole('tab', { name: '3. Liga & Mapa' }).click()
  await expect(page.getByRole('heading', { name: 'Rodada 1' })).toBeVisible()
  await expect(page.getByText('Nenhum gol ainda. A bola vai rolar!')).toBeVisible()
  await page.getByRole('tab', { name: '1. Sede & Time' }).click()

  // Jogo oficial ao vivo
  await card.getByRole('button', { name: /Jogar ao vivo/ }).click()
  await expect(page).toHaveURL(/#\/jogo\//)
  await expect(page.getByText('Série C • Rodada 1').first()).toBeVisible()
  await expect(page.getByText('Vale 3 pontos!')).toBeVisible()
  await page.getByRole('button', { name: /Apito inicial/ }).click()
  await transmissaoNoAr(page, null)
  await page.getByRole('group', { name: 'Velocidade' }).getByRole('button', { name: 'Turbo' }).click()
  const pos = await jogarAteOFim(page)
  await expect(pos).toContainText('Série C • Rodada 1')
  await expect(pos).toContainText('Resultado gravado')
  await captura(page, 'pos-jogo-oficial')

  // Voltando para a Sede, a rodada fecha sozinha (placares da IA, moral e caixa) e a 2 comeca
  await page.getByRole('button', { name: /Voltar para a Sede/ }).first().click()
  await expect(card).toContainText('Rodada 2', { timeout: 20_000 })
  await expect(card).toContainText('Último jogo (rodada 1)')
  // Jogo gravado nao abre de novo
  await page.goBack()
  await expect(page.getByText('Este jogo já terminou.').or(page.getByText(/rodada 1; a liga está na rodada 2/))).toBeVisible()
  await page.getByRole('button', { name: 'Voltar para a Sede' }).click()

  // Pre-jogo: ritual da temporada (salva na hora e vale 1 vez por temporada)
  await expect(card.getByText('Ritual da temporada')).toBeVisible()
  const treino = card.getByRole('button', { name: /Treino Secreto/ })
  await treino.click()
  await expect(treino).toHaveAttribute('aria-pressed', 'true')
  await expect(card.getByText(/O olheiro viu o .* treinando no/)).toBeVisible()
  await captura(page, 'pre-jogo')

  // Rodada 2 pelo Auxiliar (sem abrir a partida)
  await card.getByRole('button', { name: /Deixar o Auxiliar jogar/ }).click()
  await card.getByRole('button', { name: 'Pode jogar' }).click()
  await expect(card).toContainText('Rodada 3', { timeout: 20_000 })
  await expect(card.getByRole('button', { name: /Treino Secreto/ })).toContainText('Já usado nesta temporada')
  await captura(page, 'sede-rodada-3')

  // A tabela anda: todos da Serie C com 2 jogos e a rodada 2 com placares
  await page.getByRole('tab', { name: '3. Liga & Mapa' }).click()
  await expect(page.getByRole('heading', { name: 'Rodada 2' })).toBeVisible()
  const linhas = page.locator('table.tabela-pixel tbody tr')
  await expect(linhas).toHaveCount(24)
  await expect(linhas.first().locator('td').nth(3)).toHaveText('2')
  await expect(page.getByText('Nenhum gol ainda. A bola vai rolar!')).toHaveCount(0)
  await captura(page, 'tabela')
  expect(erros).toEqual([])
})

test('Sala da Rodada: com dois técnicos, a rodada só começa com todos prontos (ou o criador começa sem quem falta)', async ({ page }) => {
  test.setTimeout(120_000)
  const erros = vigiarErros(page)
  await page.goto('/')
  await dispensarDicas(page)
  await entrar(page, 'Anfitriao', '2323')
  await page.getByRole('button', { name: /Criar Nova Liga/ }).click()
  await page.getByRole('button', { name: /Criar Liga/ }).click()
  await page.getByRole('region', { name: 'Série C' }).getByRole('button', { name: 'Entrar aqui' }).first().click()
  await forjarRapido(page, 'Arena da Sala')
  await page.getByRole('button', { name: /Ir para a Sede/ }).click()
  // Atalho do teste: um amigo assume outro clube da Serie C (sumiu: nunca clica em pronto)
  await page.evaluate(() => {
    const chave = 'camisapesada_local_v2'
    const banco = JSON.parse(localStorage.getItem(chave) ?? '{}')
    const sessao = sessionStorage.getItem('camisapesada_local_sessao')
    const meu = banco.clubes.find((c: { donoId: string | null }) => c.donoId === sessao)
    const amigo = banco.clubes.find((c: { ligaId: string; divisao: string; donoId: string | null }) => c.ligaId === meu.ligaId && c.divisao === 'C' && !c.donoId)
    Object.assign(amigo, { donoId: 'amigo-sumido', donoApelido: 'Sumido', ehIa: false })
    localStorage.setItem(chave, JSON.stringify(banco))
  })
  await comecarTemporada(page)

  const card = page.getByRole('region', { name: 'Próximo jogo' })
  const sala = card.getByRole('region', { name: 'Sala da Rodada' })
  await expect(sala).toContainText('Sala da Rodada 1')
  await expect(sala).toContainText('Esperando 2 técnicos')
  await expect(card.getByRole('button', { name: /Jogar ao vivo/ })).toHaveCount(0)
  await sala.getByRole('button', { name: 'Estou pronto' }).click()
  await expect(sala).toContainText('Esperando 1 técnico')
  const semQuemFalta = sala.getByRole('button', { name: /Começar sem quem falta/ })
  await expect(semQuemFalta).toBeDisabled()
  await captura(page, 'sala-da-rodada')

  // A tela do jogo tambem espera a sala
  await page.getByRole('button', { name: /Jogar Rodada/ }).click()
  await expect(page.getByRole('region', { name: 'Sala da Rodada' })).toBeVisible()
  await page.getByRole('button', { name: 'Voltar para a Sede' }).click()

  // Passou 1 minuto (atalho do teste: a sala abriu ha 2 minutos)
  await page.evaluate(() => {
    const chave = 'camisapesada_local_v2'
    const banco = JSON.parse(localStorage.getItem(chave) ?? '{}')
    for (const s of banco.salasRodada) s.abertaEm -= 120_000
    localStorage.setItem(chave, JSON.stringify(banco))
  })
  await page.reload()
  await expect(semQuemFalta).toBeEnabled()
  await semQuemFalta.click()
  await expect(page.getByText('A rodada 1 começa em')).toBeVisible()
  await expect(card.getByRole('button', { name: /Jogar ao vivo/ })).toBeVisible({ timeout: 10_000 })
  await expect(card.getByRole('region', { name: 'Sala da Rodada' })).toHaveCount(0)
  expect(erros).toEqual([])
})
