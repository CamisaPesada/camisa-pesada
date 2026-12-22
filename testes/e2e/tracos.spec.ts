// Tracos RPG revelados em 3 jogos pelo clube (Secao 3, item 3), no modo local: selos na Prancheta
// para quem ja tem 3 jogos, "?" com bolinhas para quem ainda nao, e a ficha com o efeito escrito.
import { expect, test } from '@playwright/test'
import { abrirCriarLiga, dispensarDicas, entrar, forjarRapido } from './ajudantes'

test('Traços na Prancheta: revelados em 3 jogos, "?" com bolinhas antes disso', async ({ page }) => {
  test.setTimeout(90_000)
  const erros: string[] = []
  page.on('pageerror', (e) => erros.push(e.message))
  await page.goto('/')
  await dispensarDicas(page)
  await entrar(page, 'Olhudo', '7777')
  await abrirCriarLiga(page)
  await page.getByRole('button', { name: 'Criar a liga' }).click()
  await page.getByRole('region', { name: 'Série C' }).getByRole('button', { name: 'Entrar aqui' }).first().click()
  await forjarRapido(page, 'Arena dos Traços')
  await page.getByRole('button', { name: /Ir para a Sede/ }).click()
  // Atalho do teste: o elenco do Flamengo vai para o clube; tres jogadores com contagens conhecidas
  await page.evaluate(() => {
    const chave = 'camisapesada_local_v2'
    const banco = JSON.parse(localStorage.getItem(chave) ?? '{}')
    const sessao = sessionStorage.getItem('camisapesada_local_sessao')
    const clube = banco.clubes.find((c: { donoId: string | null }) => c.donoId === sessao)
    type J = { realId: string | null; clubeId: string | null; nome: string; tracos: string[]; jogosNoClube?: number; clubeDosJogos?: string; posicao: string }
    const elenco = (banco.jogadores as J[]).filter((j) => j.realId?.startsWith('flamengo-'))
    for (const j of elenco) j.clubeId = clube.id
    const ata = elenco.filter((j) => j.posicao === 'ATA')
    Object.assign(ata[0], { nome: 'Copeiro Revelado', tracos: ['copero', 'lider'], jogosNoClube: 3, clubeDosJogos: clube.id })
    Object.assign(ata[1], { nome: 'Quase Revelado', tracos: ['irregular'], jogosNoClube: 2, clubeDosJogos: clube.id })
    localStorage.setItem(chave, JSON.stringify(banco))
  })
  await page.reload()
  await page.getByRole('region', { name: 'Prancheta e amistoso' }).getByRole('button', { name: 'Prancheta Tática' }).click()
  await expect(page.getByRole('heading', { name: /Prancheta Tática/ })).toBeVisible()
  const revelado = page.getByRole('button', { name: /^Copeiro Revelado,/ }).first()
  await expect(revelado.getByLabel('Copeiro / Decisivo')).toBeVisible()
  await expect(revelado.getByLabel('Líder de Vestiário')).toBeVisible()
  const quase = page.getByRole('button', { name: /^Quase Revelado,/ }).first()
  await expect(quase.getByLabel('Traços desconhecidos: 2 de 3 jogos')).toBeVisible()
  await expect(quase.getByLabel('Irregular / Boêmio')).toHaveCount(0)
  await revelado.click()
  const ficha = page.getByRole('region', { name: 'Ficha de Copeiro Revelado' })
  await expect(ficha.getByText('Copeiro / Decisivo')).toBeVisible()
  await expect(ficha.getByText(/mata-mata e nos clássicos/)).toBeVisible()
  if (process.env.CAPTURAS_TRACOS) await page.screenshot({ path: `${process.env.CAPTURAS_TRACOS}/prancheta-tracos.png`, fullPage: true })
  expect(erros).toEqual([])
})
