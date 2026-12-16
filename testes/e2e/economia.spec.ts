import { expect, test, type Page } from '@playwright/test'
import { dispensarDicas, entrar, forjarRapido } from './ajudantes'

/** Atalho do teste (modo local): muda a liga e o clube direto no navegador e recarrega a tela. */
async function mudarModoLocal(page: Page, mudanca: { status?: string; caixa?: number }) {
  await page.evaluate((m) => {
    const chave = 'camisapesada_local_v2'
    const banco = JSON.parse(localStorage.getItem(chave) ?? '{}')
    const sessao = sessionStorage.getItem('camisapesada_local_sessao')
    const clube = banco.clubes.find((c: { donoId: string | null }) => c.donoId === sessao)
    if (m.status) banco.ligas.find((l: { id: string }) => l.id === clube.ligaId).status = m.status
    if (m.caixa !== undefined) clube.caixa = m.caixa
    localStorage.setItem(chave, JSON.stringify(banco))
  }, mudanca)
  await page.reload()
}

test('economia: obras pagas, Banco com 3 planos, extrato e aviso do caixa no vermelho', async ({ page }) => {
  test.setTimeout(90_000)
  const erros: string[] = []
  page.on('pageerror', (e) => erros.push(e.message))
  await page.goto('/')
  await dispensarDicas(page)
  await entrar(page, 'Caixa', '4444')
  await page.getByRole('button', { name: /Criar Nova Liga/ }).click()
  await page.getByRole('button', { name: /Criar Liga/ }).click()
  await page.getByRole('region', { name: 'Série C' }).getByRole('button', { name: 'Entrar aqui' }).first().click()
  await forjarRapido(page, 'Arena do Caixa')
  await page.getByRole('button', { name: /Ir para a Sede/ }).click()
  await page.getByRole('tab', { name: '4. Estádio & Caixa' }).click()

  // Antes do campeonato: sem obras nem Banco, mas os custos e o limite ja aparecem
  const arquibancada = page.getByRole('article', { name: 'Arquibancadas' })
  await expect(arquibancada.getByText('Obra: $ 3M • 2 rodadas')).toBeVisible()
  await expect(arquibancada.getByRole('button', { name: 'Construir' })).toHaveCount(0)
  const banco = page.getByRole('region', { name: 'Banco' })
  await expect(banco).toContainText('O Banco abre quando a temporada começar')
  await expect(banco).toContainText('$ 10M')
  await expect(page.getByRole('region', { name: 'Previsão por rodada' })).toContainText('$ 1M')
  await expect(page.getByRole('region', { name: 'Extrato da temporada' })).toContainText('Orçamento inicial da diretoria')

  // Temporada em andamento (o Mercado acabou)
  await mudarModoLocal(page, { status: 'temporada' })
  await arquibancada.getByRole('button', { name: 'Construir' }).click()
  await arquibancada.getByRole('button', { name: 'Confirmar $ 3M' }).click()
  await expect(arquibancada.getByRole('status')).toContainText('Em obra: nível 2 pronto em 2 rodadas')
  // Uma obra por vez
  await expect(page.getByRole('article', { name: 'Gramado' }).getByRole('button', { name: 'Construir' })).toBeDisabled()
  await expect(page.getByRole('img', { name: /em obra/i }).first()).toBeVisible()

  // Banco: plano Curto de $ 10M = $ 10,5M em 5 parcelas de $ 2,1M
  await banco.getByLabel('Valor').selectOption(String(10_000_000))
  await banco.getByRole('button', { name: /^Curto/ }).click()
  await expect(banco.getByRole('button', { name: /^Curto/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(banco).toContainText('você devolve $ 10,5M em 5 parcelas de $ 2,1M')
  await banco.getByRole('button', { name: 'Pegar $ 10M (plano Curto)' }).click()
  await banco.getByRole('button', { name: 'Confirmar' }).click()
  await expect(banco).toContainText('Saldo devedor: $ 10,5M')
  await expect(page.getByRole('region', { name: 'Previsão por rodada' })).toContainText('Parcela do empréstimo')
  const extrato = page.getByRole('region', { name: 'Extrato da temporada' })
  await expect(extrato.getByRole('row', { name: /Obras do estádio/ })).toContainText('-$ 3M')
  await expect(extrato.getByRole('row', { name: /Empréstimos recebidos/ })).toContainText('+$ 10M')

  // Quitar antes paga so o saldo
  await banco.getByRole('button', { name: 'Quitar agora ($ 10,5M)' }).click()
  await banco.getByRole('button', { name: 'Confirmar' }).click()
  await expect(banco.getByLabel('Valor')).toBeVisible()
  await expect(extrato.getByRole('row', { name: /Parcelas e quitação/ })).toContainText('-$ 10,5M')

  // Caixa no vermelho: aviso na Sede e no Estadio, Banco e obras travados
  await mudarModoLocal(page, { caixa: -2_000_000 })
  await expect(page.getByRole('alert').filter({ hasText: 'Caixa no vermelho' })).toBeVisible()
  await expect(banco).toContainText('Caixa no vermelho')
  await page.getByRole('tab', { name: '1. Sede & Time' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Caixa no vermelho: -$ 2M' })).toContainText('o banco vende o seu jogador mais caro')
  expect(erros).toEqual([])
})
