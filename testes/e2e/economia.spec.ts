import { expect, test, type Page } from '@playwright/test'
import { abrirCriarLiga, dispensarDicas, entrar, forjarRapido } from './ajudantes'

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
  await abrirCriarLiga(page)
  await page.getByRole('button', { name: 'Criar a liga' }).click()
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
  // Economia 2 (ligas novas): limite de 20 cotas ($ 26M na Serie C) e cota de $ 1,3M
  await expect(banco).toContainText('$ 26M')
  await expect(page.getByRole('region', { name: 'Previsão por rodada' })).toContainText('$ 1,3M')
  // Preco do ingresso: Normal de inicio; Popular passa a valer e aparece na previsao
  const ingresso = page.getByRole('region', { name: 'Preço do ingresso' })
  await expect(ingresso.getByRole('button', { name: /^Normal/ })).toHaveAttribute('aria-pressed', 'true')
  await ingresso.getByRole('button', { name: /^Popular/ }).click()
  await expect(ingresso.getByRole('button', { name: /^Popular/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('region', { name: 'Previsão por rodada' })).toContainText('ingresso Popular')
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

  // Caixa no vermelho: aviso com o plano para sair na Sede e no Estadio; o Banco so oferece o socorro
  await mudarModoLocal(page, { caixa: -2_000_000 })
  const aviso = page.getByRole('alert').filter({ hasText: 'Caixa no vermelho' })
  await expect(aviso).toBeVisible()
  await expect(aviso).toContainText('Plano para sair do vermelho')
  await expect(aviso).toContainText('Faltam $ 2M')
  await expect(aviso).toContainText('Empréstimo de socorro.')
  await expect(banco).toContainText('Empréstimo de socorro.')
  await page.getByRole('tab', { name: '1. Sede & Time' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Caixa no vermelho: -$ 2M' })).toContainText('o banco leva o seu jogador mais caro')
  // Socorro: ate o que falta + $ 2M ($ 4M), 10 parcelas, +20%
  await page.getByRole('tab', { name: '4. Estádio & Caixa' }).click()
  await expect(banco.getByLabel('Valor')).toHaveValue(String(4_000_000))
  await banco.getByRole('button', { name: 'Pegar $ 4M (plano Socorro)' }).click()
  await banco.getByRole('button', { name: 'Confirmar' }).click()
  await expect(banco).toContainText('Saldo devedor: $ 4,8M')
  await expect(page.getByRole('alert').filter({ hasText: 'Caixa no vermelho' })).toHaveCount(0)
  expect(erros).toEqual([])
})
