// Sininho, contratos com prazo e propostas da IA no modo local: o sininho conta o que e novo, leva
// para Meu elenco, a proposta da IA aceita contraproposta (ou a IA desiste) e o "Ultimo ano" aparece.
import { expect, test, type Page } from '@playwright/test'
import { abrirCriarLiga, dispensarDicas, entrar, forjarRapido } from './ajudantes'

/** Atalho do teste (modo local): temporada em andamento, elenco de 20, 2 propostas da IA e um aviso de multa. */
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
    const ias = banco.clubes.filter((c: { ligaId: string; donoId: string | null; divisao: string }) => c.ligaId === liga.id && !c.donoId && c.divisao === 'C')
    // 20 jogadores no meu clube, nas posicoes do elenco ideal (sobra para vender 1)
    const posicoes = ['GOL', 'GOL', 'GOL', 'ZAG', 'ZAG', 'ZAG', 'ZAG', 'LAT', 'LAT', 'LAT', 'VOL', 'VOL', 'VOL', 'MEI', 'MEI', 'MEI', 'ATA', 'ATA', 'ATA', 'ATA']
    const usados = new Set<string>()
    const meus = posicoes.map((pos) => {
      const j = banco.jogadores.find((x: { id: string; posicao: string; clubeId: string | null }) => x.posicao === pos && x.clubeId && x.clubeId !== clube.id && !usados.has(x.id))
      usados.add(j.id)
      j.clubeId = clube.id
      j.clubeDoContrato = clube.id
      j.contratoAte = liga.temporadaAtual + 2
      j.travaRevenda = 0
      j.lesaoRodadas = 0
      return j
    })
    meus[19].nome = 'Atacante Vencendo'
    meus[19].contratoAte = liga.temporadaAtual
    meus[18].nome = 'Atacante Cobiçado'
    meus[17].nome = 'Atacante Fica'
    ias[0].caixa = 50_000_000
    const base = { ligaId: liga.id, temporada: liga.temporadaAtual, rodada: 4, posicao: 'ATA', clubeId: clube.id, compradorId: ias[0].id, status: 'aberta', contra: null }
    banco.propostasIA = [
      { ...base, id: 'pia1', jogadorId: meus[18].id, jogadorNome: meus[18].nome, overall: meus[18].overall, valor: 3_000_000 },
      { ...base, id: 'pia2', jogadorId: meus[17].id, jogadorNome: meus[17].nome, overall: meus[17].overall, valor: 2_000_000 },
    ]
    banco.avisos = [{ id: 'av1', ligaId: liga.id, clubeId: clube.id, temporada: liga.temporadaAtual, rodada: 3, tipo: 'multa', texto: 'Um amigo pagou a multa de Fulano: $ 5M entraram no caixa.', criadoEm: new Date().toISOString() }]
    localStorage.setItem(chave, JSON.stringify(banco))
  })
  await page.reload()
}

test('Sininho: conta os avisos, leva às propostas da IA e mostra o último ano do contrato', async ({ page }) => {
  test.setTimeout(90_000)
  const erros: string[] = []
  page.on('pageerror', (e) => erros.push(e.message))
  await page.goto('/')
  await dispensarDicas(page)
  await entrar(page, 'Sineiro', '5555')
  await abrirCriarLiga(page)
  await page.getByRole('button', { name: 'Criar a liga' }).click()
  await page.getByRole('region', { name: 'Série C' }).getByRole('button', { name: 'Entrar aqui' }).first().click()
  await forjarRapido(page, 'Arena do Sino')
  await page.getByRole('button', { name: /Ir para a Sede/ }).click()
  await montarCena(page)

  // 2 propostas + contrato no ultimo ano + multa + Gazeta + o jogo da rodada esperando
  const sino = page.getByRole('button', { name: /^Avisos: \d+ novos?$/ })
  await expect(sino).toHaveAccessibleName('Avisos: 6 novos')
  await sino.click()
  const caixa = page.getByRole('dialog', { name: 'Caixa de avisos' })
  await expect(caixa).toContainText('Seu jogo está esperando')
  await expect(caixa).toContainText('quer Atacante Cobiçado')
  await expect(caixa).toContainText('Atacante Vencendo: renove ou sai de graça na virada.')
  await expect(caixa).toContainText('pagou a multa')
  await page.screenshot({ path: 'test-results/sininho-aberto.png' })
  await caixa.getByRole('button', { name: /quer Atacante Cobiçado/ }).click()

  // O toque marca como lido e abre Meu elenco com as propostas
  await expect(page.getByRole('button', { name: 'Avisos: 5 novos' })).toBeVisible()
  const painel = page.getByRole('region', { name: 'Propostas da IA' })
  await expect(painel).toContainText('Atacante Cobiçado')
  await expect(page.getByText('Último ano', { exact: true })).toBeVisible()
  await page.screenshot({ path: 'test-results/propostas-ia.png', fullPage: false })

  // Contraproposta muito alta (200%): a IA desiste e o jogador fica
  const linhaFica = painel.getByRole('listitem').filter({ hasText: 'Atacante Fica' })
  await linhaFica.getByRole('textbox', { name: 'Contraproposta em milhões' }).fill('4')
  await linhaFica.getByRole('button', { name: 'Contrapropor' }).click()
  await expect(page.getByText(/achou caro demais e desistiu de Atacante Fica/)).toBeVisible()

  // Vender pela proposta: o caixa sobe $ 3M
  await painel.getByRole('listitem').filter({ hasText: 'Atacante Cobiçado' }).getByRole('button', { name: 'Vender' }).click()
  await page.getByRole('alertdialog', { name: 'Confirmar' }).getByRole('button', { name: 'Confirmar' }).click()
  await expect(page.getByText('Atacante Cobiçado vendido por $ 3M.')).toBeVisible()
  await expect(painel).toContainText('Nenhuma proposta aberta agora')

  // Marcar tudo como lido zera o numero
  await page.getByRole('button', { name: /^Avisos/ }).click()
  await page.getByRole('button', { name: 'Marcar tudo como lido' }).click()
  await expect(page.getByRole('button', { name: 'Avisos', exact: true })).toBeVisible()
  expect(erros).toEqual([])
})
