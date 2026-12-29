import { expect, test, type Page } from '@playwright/test'
import { abrirCriarLiga, dispensarDicas, entrar, forjarRapido, irAoPronto, vigiarErros } from './ajudantes'

const PASTA = process.env.CAPTURAS_TEMPORADA

async function captura(page: Page, nome: string) {
  if (PASTA) await page.screenshot({ path: `${PASTA}/${nome}.png`, fullPage: true })
}

/**
 * Atalho do teste (modo local): o Mercado acabou e o campeonato comeca (o calendario nasce na hora).
 * Liga sem as copas da Carreira: o atalho da rodada 23 conta as rodadas das Series (a temporada
 * inteira com as copas e a virada esta em src/dados/copasLocal.test.ts).
 */
async function comecarTemporada(page: Page) {
  await page.evaluate(() => {
    const chave = 'camisapesada_local_v2'
    const banco = JSON.parse(localStorage.getItem(chave) ?? '{}')
    const sessao = sessionStorage.getItem('camisapesada_local_sessao')
    const clube = banco.clubes.find((c: { donoId: string | null }) => c.donoId === sessao)
    const liga = banco.ligas.find((l: { id: string }) => l.id === clube.ligaId)
    liga.status = 'temporada'
    liga.copas = false
    localStorage.setItem(chave, JSON.stringify(banco))
  })
  await page.reload()
}

/**
 * Atalho do teste: as rodadas 1 a 22 ja foram jogadas (o clube do tecnico perdeu todas e esta na
 * zona da Serie D) e um veterano de 36 anos chegou ao elenco. Devolve o nome do veterano.
 */
async function pularAteARodada23(page: Page): Promise<string> {
  const nome = await page.evaluate(() => {
    type P = { ligaId: string; rodada: number; mandanteId: string; visitanteId: string; status: string; golsMandante: number; golsVisitante: number; gols: unknown[] }
    const chave = 'camisapesada_local_v2'
    const banco = JSON.parse(localStorage.getItem(chave) ?? '{}')
    const sessao = sessionStorage.getItem('camisapesada_local_sessao')
    const clube = banco.clubes.find((c: { donoId: string | null }) => c.donoId === sessao)
    const liga = banco.ligas.find((l: { id: string }) => l.id === clube.ligaId)
    let i = 0
    for (const p of banco.partidas as P[]) {
      if (p.ligaId !== liga.id || p.rodada > 22) continue
      p.status = 'encerrada'
      p.gols = []
      if (p.mandanteId === clube.id) [p.golsMandante, p.golsVisitante] = [0, 3]
      else if (p.visitanteId === clube.id) [p.golsMandante, p.golsVisitante] = [3, 0]
      else [p.golsMandante, p.golsVisitante] = [i % 3, Math.floor(i / 3) % 3]
      i++
    }
    liga.rodadaAtual = 23
    const veterano = banco.jogadores.find((j: { ligaId: string; clubeId: string | null }) => j.ligaId === liga.id && j.clubeId === null)
    Object.assign(veterano, { clubeId: clube.id, idade: 36, overall: 70 })
    localStorage.setItem(chave, JSON.stringify(banco))
    return veterano.nome as string
  })
  await page.reload()
  return nome
}

test('fim de temporada: fases finais, card do fim, aposentadoria e a temporada 2', async ({ page }) => {
  test.setTimeout(240_000)
  const erros = vigiarErros(page)
  await page.goto('/')
  await dispensarDicas(page)
  await entrar(page, 'Lanterna', '2424')
  await abrirCriarLiga(page)
  await page.getByRole('button', { name: 'Criar a liga' }).click()
  await page.getByRole('region', { name: 'Série C' }).getByRole('button', { name: 'Entrar aqui' }).first().click()
  await forjarRapido(page, 'Arena do Fim')
  await page.getByRole('button', { name: /Ir para a Sede/ }).click()
  await comecarTemporada(page)
  const card = page.getByRole('region', { name: 'Próximo jogo' })
  await expect(card).toContainText('Rodada 1')
  const veterano = await pularAteARodada23(page)

  // Ultima rodada da 1a fase da Serie C pelo Auxiliar
  await expect(card).toContainText('Rodada 23')
  await irAoPronto(card)
  await card.getByRole('button', { name: /Deixar o Auxiliar jogar/ }).click()
  await card.getByRole('button', { name: 'Pode jogar' }).click()
  // A Serie C vai para a 2a fase sem o clube; a A segue: so jogos da IA
  await expect(card).toContainText('Seu clube folga', { timeout: 20_000 })
  await expect(card).toContainText('só tem jogos da IA')
  await captura(page, 'sede-so-ia')
  await card.getByRole('button', { name: /Simular rodadas seguidas/ }).click()

  // Fim da temporada: campeoes, o destino do clube e os veteranos
  const fim = page.getByRole('region', { name: 'Fim da temporada' })
  await expect(fim).toBeVisible({ timeout: 90_000 })
  await expect(fim).toContainText('Fim da temporada 1')
  await expect(fim).toContainText('Série A')
  await expect(fim).toContainText('Zona da Série D')
  await expect(page.getByRole('button', { name: /Fim de Temporada|Ver Chaveamento/ })).toBeVisible()
  const linha = fim.getByRole('listitem').filter({ hasText: veterano })
  await expect(linha).toContainText('36 anos')
  await linha.getByRole('button', { name: 'Continua' }).click()
  await expect(linha.getByRole('button', { name: 'Vai se aposentar' })).toBeVisible()
  await fim.getByRole('button', { name: /Estou pronto/ }).click()
  await expect(fim.getByRole('button', { name: /Estou pronto/ })).toHaveCount(0)
  await expect(fim).toContainText('Técnicos prontos para a temporada 2')
  await captura(page, 'fim-de-temporada')

  // Chaveamento de verdade e o historico de campeoes
  await page.getByRole('tab', { name: '3. Liga & Mapa' }).click()
  await page.getByRole('button', { name: 'Série A' }).click()
  await expect(page.getByText('Semifinal 1')).toBeVisible()
  await expect(page.getByText(/Rodadas \d+ e \d+/).first()).toBeVisible()
  await expect(page.getByRole('heading', { name: /Histórico de Campeões/ })).toBeVisible()
  await expect(page.getByText('Temporada 1', { exact: true })).toBeVisible()
  await captura(page, 'chaveamento')
  await page.getByRole('button', { name: 'Série C' }).click()
  await expect(page.getByText('Grupo 1')).toBeVisible()
  await captura(page, 'chaveamento-c')
  await page.getByRole('tab', { name: '1. Sede & Time' }).click()

  // Sala de Trofeus (o clube nao ganhou nada: estante vazia) e a virada
  await page.getByRole('button', { name: /Sala de Troféus/ }).click()
  await expect(page.getByText(/Estante vazia/)).toBeVisible()
  await page.keyboard.press('Escape')
  await fim.getByRole('button', { name: /Começar a temporada 2/ }).click()
  await fim.getByRole('button', { name: 'Começar', exact: true }).click()
  await expect(card).toContainText('Rodada 1', { timeout: 20_000 })
  await expect(card).toContainText('Série C • Rodada 1')
  await expect(page.getByText(veterano)).toHaveCount(0)
  await captura(page, 'temporada-2')
  expect(erros).toEqual([])
})
