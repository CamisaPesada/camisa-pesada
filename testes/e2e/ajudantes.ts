import { expect, type Page } from '@playwright/test'

/** Registra erros do console e da pagina; o teste falha se aparecer algum. */
export function vigiarErros(pagina: Page, nome = 'pagina'): string[] {
  const erros: string[] = []
  pagina.on('console', (m) => {
    if (m.type() === 'error') erros.push(`${nome} console: ${m.text()}`)
  })
  pagina.on('pageerror', (e) => erros.push(`${nome} erro: ${e.message}`))
  return erros
}

/** Faz login com apelido e PIN e espera o painel de ligas. */
export async function entrar(pagina: Page, apelido: string, pin: string): Promise<void> {
  await pagina.locator('#apelido').fill(apelido)
  await pagina.locator('#pin').fill(pin)
  await pagina.getByRole('button', { name: /Entrar em Campo/ }).click()
  await expect(pagina.getByRole('button', { name: /Criar Nova Liga/ })).toBeVisible()
}

/** Fecha o balao do Eurico Melamba para sempre (preferencia salva no navegador). */
export async function dispensarDicas(pagina: Page): Promise<void> {
  await pagina.getByRole('button', { name: 'Dispensar Dicas' }).click()
  await expect(pagina.getByText('EURICO MELAMBA')).toHaveCount(0)
}

/** Garante que a pagina nao ficou mais larga que a tela (rolagem lateral no celular). */
export async function semRolagemLateral(pagina: Page): Promise<void> {
  const [larguraConteudo, larguraTela] = await pagina.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])
  expect(larguraConteudo).toBeLessThanOrEqual(larguraTela)
}

/** Confere se um canvas de pixel art desenhou algo (nao esta vazio). */
export async function canvasDesenhado(pagina: Page, rotulo: string): Promise<void> {
  const pixels = await pagina.getByRole('img', { name: rotulo }).first().evaluate((el) => {
    const c = el as HTMLCanvasElement
    const dados = c.getContext('2d')?.getImageData(0, 0, c.width, c.height).data ?? new Uint8ClampedArray()
    let opacos = 0
    for (let i = 3; i < dados.length; i += 4) if (dados[i] > 0) opacos++
    return opacos
  })
  expect(pixels).toBeGreaterThan(100)
}
