import { expect, type Locator, type Page } from '@playwright/test'

/** Registra erros do console e da pagina; o teste falha se aparecer algum. */
export function vigiarErros(pagina: Page, nome = 'pagina'): string[] {
  const erros: string[] = []
  pagina.on('console', (m) => {
    if (m.type() === 'error') erros.push(`${nome} console: ${m.text()}`)
  })
  pagina.on('pageerror', (e) => erros.push(`${nome} erro: ${e.message}`))
  return erros
}

/** Botao de um passo do passo a passo do jogo no card da rodada (Escalacao, Plano, Dado, Viagem, Ritual, Coletiva, Pronto). */
export function passoDoJogo(card: Locator, nome: string): Locator {
  return card.getByRole('button', { name: new RegExp(`^\\d+\\. ${nome}:`) })
}

/** Card da rodada: vai ao ultimo passo do passo a passo do jogo ("Pronto"), onde ficam os botoes de jogar. */
export async function irAoPronto(card: Locator): Promise<void> {
  const pronto = passoDoJogo(card, 'Pronto')
  await expect(pronto).toBeVisible({ timeout: 20_000 })
  if ((await pronto.getAttribute('aria-current')) !== 'step') await pronto.click()
  await expect(pronto).toHaveAttribute('aria-current', 'step')
}

/** Faz login com apelido e PIN e espera o painel de ligas. */
export async function entrar(pagina: Page, apelido: string, pin: string, opcoes: { fecharBoasVindas?: boolean } = {}): Promise<void> {
  // Boas-vindas da liga (uma vez por liga): fecha sozinho quando estiver na frente de um clique
  if (opcoes.fecharBoasVindas !== false) await pagina.addLocatorHandler(pagina.getByRole('dialog', { name: /^Bem-vindo à/ }), async () => {
    await pagina.getByRole('button', { name: 'Vamos nessa!' }).click()
  })
  // Dado do jogo: espera na etapa "Dado" do card da rodada, sem pop-up (caminho depois do apito, 2026-12-29);
  // sem resposta a pergunta vale "Nao"
  await pagina.locator('#apelido').fill(apelido)
  await pagina.locator('#pin').fill(pin)
  await pagina.getByRole('button', { name: /Entrar em Campo/ }).click()
  await expect(pagina.getByRole('button', { name: /Criar Nova Liga/ })).toBeVisible()
}

/** Abre "Criar Nova Liga", escolhe o modo (passo 1) e vai para as regras (passo 2). */
export async function abrirCriarLiga(pagina: Page, modo: 'Carreira do Herói' | 'Copa Relâmpago' = 'Carreira do Herói'): Promise<void> {
  await pagina.getByRole('button', { name: /Criar Nova Liga/ }).click()
  await pagina.getByRole('button', { name: new RegExp(modo) }).first().click()
  await pagina.getByRole('button', { name: new RegExp(`Continuar com ${modo}`) }).click()
}

/** Fecha o balao do Eurico Melamba para sempre (preferencia salva no navegador). */
export async function dispensarDicas(pagina: Page): Promise<void> {
  // O balao some no mesmo clique (por isso click e nao check, que espera a caixa marcada)
  await pagina.getByRole('checkbox', { name: 'Não mostrar mais o Eurico' }).click()
  await expect(pagina.getByText('EURICO MELAMBA')).toHaveCount(0)
}

/** Desliga o Eurico (a mesma preferencia da caixinha "Nao mostrar mais o Eurico") e recarrega; no celular ele nao aparece na entrada. */
export async function semEurico(pagina: Page): Promise<void> {
  await pagina.evaluate(() => localStorage.setItem('camisapesada_dicas_off', '1'))
  await pagina.reload()
}

/** Garante que a pagina nao ficou mais larga que a tela (rolagem lateral no celular). */
export async function semRolagemLateral(pagina: Page): Promise<void> {
  const [larguraConteudo, larguraTela] = await pagina.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])
  expect(larguraConteudo).toBeLessThanOrEqual(larguraTela)
}

/** Confere se um canvas de pixel art desenhou algo (nao esta vazio). */
export async function canvasDesenhado(pagina: Page, rotulo: string): Promise<void> {
  // so o canvas: a moldura "desenhando" do motor novo tem o mesmo rotulo enquanto o trabalhador desenha
  const pixels = await pagina.getByRole('img', { name: rotulo }).and(pagina.locator('canvas')).first().evaluate((el) => {
    const c = el as HTMLCanvasElement
    const dados = c.getContext('2d')?.getImageData(0, 0, c.width, c.height).data ?? new Uint8ClampedArray()
    let opacos = 0
    for (let i = 3; i < dados.length; i += 4) if (dados[i] > 0) opacos++
    return opacos
  })
  expect(pixels).toBeGreaterThan(100)
}

/**
 * A transmissao da partida esta no ar: a cena (3D, ou o campo 2D de reserva) ja desenhou varios
 * quadros e a imagem tem conteudo (uma tela lisa vira um PNG minusculo).
 */
export async function transmissaoNoAr(pagina: Page, modo: '3d' | '2d' | null = '3d'): Promise<void> {
  const campo = pagina.locator('[data-transmissao]').first()
  if (modo) await expect(campo).toHaveAttribute('data-transmissao', modo)
  await expect.poll(async () => Number((await campo.getAttribute('data-quadros')) ?? 0), { timeout: 30_000 }).toBeGreaterThan(30)
  const png = await campo.screenshot()
  expect(png.length).toBeGreaterThan(15_000)
}

/**
 * Forja rapida para testes que nao sao da Forja: assina o passo 1 com o nome sorteado,
 * passa pelos passos 2 a 7 com as escolhas prontas, assina um contrato e volta ao Lobby.
 */
export async function forjarRapido(pagina: Page, estadio: string, contrato = 'O Estrategista'): Promise<void> {
  await expect(pagina).toHaveURL(/#\/forja\//)
  await pagina.locator('#forja-estadio').fill(estadio)
  await pagina.getByRole('button', { name: /Assinar e continuar/ }).click()
  for (const passo of ['2. Forma', '3. Fundo e cores', '4. Símbolo', '5. Retoques', '6. Uniforme titular', '7. Uniforme reserva']) {
    await expect(pagina.getByRole('heading', { name: passo })).toBeVisible()
    await pagina.getByRole('button', { name: /^Avançar/ }).click()
  }
  await expect(pagina.getByRole('heading', { name: '8. Arquétipo' })).toBeVisible()
  await pagina.getByRole('button', { name: `Contrato de ${contrato}` }).click()
  await pagina.getByRole('button', { name: /Assinar e fundar o clube/ }).click()
  await expect(pagina.getByText('Cerimônia de Fundação')).toBeVisible({ timeout: 10_000 })
  await pagina.getByRole('button', { name: /Ver o Lobby/ }).click()
  await expect(pagina).toHaveURL(/#\/liga\//)
}
