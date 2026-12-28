import { expect, test, type Page } from '@playwright/test'
import { abrirCriarLiga, transmissaoNoAr, dispensarDicas, entrar, forjarRapido, vigiarErros } from './ajudantes'

const PASTA = process.env.CAPTURAS_PARTIDA

async function captura(page: Page, nome: string) {
  if (PASTA) await page.screenshot({ path: `${PASTA}/${nome}.png`, fullPage: true, animations: 'disabled' })
}

test('prancheta tática e amistoso ao vivo até o pós-jogo (com pênaltis se empatar)', async ({ page }) => {
  test.setTimeout(240_000)
  const erros = vigiarErros(page)
  await page.goto('/')
  await dispensarDicas(page)
  await entrar(page, 'Tecnico', '5151')
  await abrirCriarLiga(page)
  await page.getByRole('button', { name: 'Criar a liga' }).click()
  await page.getByRole('region', { name: 'Série C' }).getByRole('button', { name: 'Entrar aqui' }).first().click()
  await forjarRapido(page, 'Arena do Treino')
  await page.getByRole('button', { name: /Ir para a Sede/ }).click()

  // Prancheta: 3 planos, instrucoes com efeito, leitura do plano, batedores e Auxiliar
  const card = page.getByRole('region', { name: 'Prancheta e amistoso' })
  await card.getByRole('button', { name: 'Prancheta Tática' }).click()
  await expect(page.getByRole('heading', { name: /Prancheta Tática/ })).toBeVisible()
  await expect(page.getByLabel('Campinho 4-4-2')).toBeVisible()
  // O Plano A diz com todas as letras que e o plano treinado (pedido do dono em 2026-12-28)
  await expect(page.getByText('Este é o plano que o time treina')).toBeVisible()
  await expect(page.getByText(/Depois da próxima rodada: Posse de Bola 50 → 66/)).toBeVisible()
  await captura(page, 'selo-treino')
  // Elenco vazio antes do Mercado: os Garotos da Base completam o time
  await expect(page.getByText(/Garotos da Base \(OVR 50\)/)).toBeVisible()
  await page.getByRole('group', { name: 'Postura' }).getByRole('button', { name: 'Ofensivo' }).click()
  await expect(page.getByText(/Ataque \+6/)).toBeVisible()
  await page.getByLabel('Formação do plano').selectOption('4-3-3')
  await expect(page.getByLabel('Campinho 4-3-3')).toBeVisible()
  await page.getByRole('group', { name: 'Intensidade de marcação' }).getByRole('button', { name: 'Pressão Alta' }).click()
  await expect(page.getByRole('region', { name: 'Leitura do plano' })).toContainText('Rouba bolas perto do gol rival')
  await page.getByRole('button', { name: '+ Nova regra' }).click()
  await expect(page.getByLabel('Minuto da regra')).toHaveValue('60')
  await page.getByRole('tab', { name: 'Plano B' }).click()
  await expect(page.getByRole('group', { name: 'Postura' }).getByRole('button', { name: 'Ofensivo' })).toHaveAttribute('aria-pressed', 'true')
  await captura(page, 'prancheta')
  // Salvo no navegador: sobrevive ao F5
  await page.reload()
  await expect(page.getByLabel('Campinho 4-3-3')).toBeVisible()
  // Arrastar: reserva ate uma vaga abre o "Sai x Entra"; titular ate titular troca na hora
  const campoPrancheta = page.getByLabel('Campinho 4-3-3')
  // Segura, arrasta ate a borda (a pagina rola sozinha ate o alvo aparecer) e solta em cima dele
  const arrastar = async (de: import('@playwright/test').Locator, para: import('@playwright/test').Locator) => {
    await de.scrollIntoViewIfNeeded()
    const a = (await de.boundingBox())!
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
    await page.mouse.down()
    await page.mouse.move(a.x + a.width / 2 + 10, a.y + a.height / 2 + 10, { steps: 3 })
    const alto = page.viewportSize()!.height
    let b = (await para.boundingBox())!
    // Longe das bordas (o cabecalho fica grudado no topo)
    for (let i = 0; i < 200 && (b.y < 150 || b.y + b.height > alto - 80); i++) {
      await page.mouse.move(b.x + b.width / 2, b.y < 150 ? 5 : alto - 5, { steps: 2 })
      b = (await para.boundingBox())!
    }
    // Tira o ponteiro da borda (a rolagem para), espera assentar e mede o alvo de novo antes de soltar
    await page.mouse.move(b.x + b.width / 2, alto / 2, { steps: 2 })
    await page.waitForTimeout(150)
    b = (await para.boundingBox())!
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 })
    await expect.poll(() => page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('[data-solta]') !== null, [b.x + b.width / 2, b.y + b.height / 2])).toBe(true)
    await page.mouse.up()
  }
  const reservaPrancheta = page.getByRole('region', { name: 'Banco', exact: true }).getByRole('button').first()
  const nomeReservaPrancheta = (await reservaPrancheta.getAttribute('aria-label'))!.split(',')[0]
  const atacante = campoPrancheta.getByRole('button', { name: /^ATA:/ }).first()
  await arrastar(reservaPrancheta, atacante)
  const janela = page.getByRole('dialog', { name: /Troca na vaga de Atacante/ })
  await expect(janela).toContainText('NA VAGA')
  await expect(janela.getByRole('region', { name: `Entra: ${nomeReservaPrancheta}` })).toBeVisible()
  await expect(janela.getByRole('region', { name: 'Atributos lado a lado' }).getByRole('row')).toHaveCount(7)
  await captura(page, 'comparar-troca')
  await janela.getByRole('button', { name: 'Cancelar' }).click()
  await expect(janela).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Banco', exact: true })).toContainText(nomeReservaPrancheta)
  await arrastar(reservaPrancheta, atacante)
  await janela.getByRole('button', { name: 'Confirmar a troca' }).click()
  await expect(page.getByRole('region', { name: 'Titulares', exact: true })).toContainText(nomeReservaPrancheta)
  const goleiro = campoPrancheta.getByRole('button', { name: /^GOL:/ })
  const nomeGoleiro = (await goleiro.getAttribute('aria-label'))!.split(',')[0].replace('GOL: ', '')
  await arrastar(goleiro, campoPrancheta.getByRole('button', { name: /^ZAG:/ }).first())
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(campoPrancheta.getByRole('button', { name: new RegExp(`^ZAG: ${nomeGoleiro},`) })).toBeVisible()
  await page.getByRole('button', { name: 'Auto-escalar' }).click()

  // Amistoso fora de casa contra o primeiro da lista
  await page.getByRole('button', { name: /Testar num amistoso/ }).click()
  await card.getByRole('button', { name: 'Fora' }).click()
  await card.getByRole('button', { name: /Jogar amistoso/ }).click()
  await expect(page).toHaveURL(/#\/amistoso\/.+\/fora$/)
  await page.getByRole('button', { name: /Apito inicial/ }).click()
  await transmissaoNoAr(page)
  await expect(page.getByRole('region', { name: 'Narração' })).toContainText(/Rola a bola|começa o jogo/)
  await captura(page, 'ao-vivo')
  // Radar no canto da transmissao (liga e desliga) e posicao media na aba Stats & Zonas
  const radar = page.locator('[data-radar]')
  await expect(radar).toBeVisible()
  await page.getByRole('group', { name: 'Câmera' }).getByRole('button', { name: 'Radar' }).click()
  await expect(radar).toHaveCount(0)
  await page.getByRole('group', { name: 'Câmera' }).getByRole('button', { name: 'Radar' }).click()
  await expect(radar).toBeVisible()
  // Painel ao lado do campo em abas: o botao Stats ao Vivo abre a aba Stats & Zonas (numeros e Raio-X)
  const painel = page.getByRole('tablist', { name: 'Painel do jogo' })
  await page.getByRole('button', { name: /Stats ao Vivo/ }).click()
  await expect(painel.getByRole('tab', { name: 'Stats & Zonas' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('img', { name: /Radar de posicionamento/ })).toBeVisible()
  const statsVivo = page.getByRole('region', { name: 'Stats ao Vivo' })
  for (const bloco of ['Ataque por corredor', 'Funil da construção', 'Duelos', 'Perigo e goleiro']) await expect(statsVivo.getByRole('region', { name: bloco })).toBeVisible()
  await expect(statsVivo).toContainText('Grandes chances')
  await captura(page, 'ao-vivo-stats-zonas')
  await painel.getByRole('tab', { name: 'Narração' }).click()
  await expect(page.getByRole('img', { name: /Radar de posicionamento/ })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Narração' })).toBeVisible()
  // Laboratorio (so na Previa/Modo Local): forca o visual de cada Evento Especial por cima da transmissao
  await page.getByRole('group', { name: 'Velocidade' }).getByRole('button', { name: '1x' }).click()
  await page.getByText('Laboratório da Transmissão (teste)').click()
  const eventoLab = page.getByRole('group', { name: 'Evento' })
  // Cada evento mostra o titulo na tela (letreiro com o efeito em numeros); o Bubassauro vem dentro da fumaca
  const TITULO_LAB: Record<string, RegExp> = { 'Festa: sinalizadores': /^Sinalizadores!/, 'Festa: sinalizadores + Bubassauro': /^Efeito Flávio Bubassauro/, Apagão: /^Apagão!/ }
  for (const nome of Object.keys(TITULO_LAB)) {
    await eventoLab.getByRole('button', { name: nome, exact: true }).click()
    await expect(eventoLab.getByRole('button', { name: nome, exact: true })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('status', { name: TITULO_LAB[nome] })).toBeVisible()
    await page.waitForTimeout(1500)
    await captura(page, `evento-${nome.replace(/[^a-zA-Z]/g, '').toLowerCase()}`)
    // Na fumaca e no apagao o radar some (visibilidade prejudicada)
    await expect(radar).toHaveCount(0)
  }
  await eventoLab.getByRole('button', { name: 'Nenhum', exact: true }).click()
  await expect(radar).toBeVisible()
  await page.getByText('Laboratório da Transmissão (teste)').click()
  await page.getByRole('group', { name: 'Velocidade' }).getByRole('button', { name: 'Turbo' }).click()

  // Prancheta ao vivo (so para este jogo): troca de posicao entre dois titulares (aba Em campo do painel)
  await painel.getByRole('tab', { name: 'Em campo' }).click()
  await page.getByRole('button', { name: /Prancheta ao vivo/ }).click()
  const prancheta = page.getByRole('dialog', { name: 'Prancheta ao vivo' })
  // Campinho: arrasta um reserva ate uma vaga, a mudanca fica preparada e so vale ao confirmar
  const campinho = prancheta.getByLabel(/^Campinho ao vivo/)
  await expect(campinho).toBeVisible()
  const reserva = prancheta.getByRole('region', { name: 'Banco ao vivo' }).getByRole('button').first()
  const nomeReserva = ((await reserva.getAttribute('aria-label')) ?? '').replace(/^Reserva \w+: /, '').replace(/, força.*$/, '')
  await reserva.dragTo(campinho.getByRole('button').nth(10))
  const preparadas = prancheta.getByRole('region', { name: 'Mudanças preparadas' })
  await expect(preparadas).toContainText(`Entra ${nomeReserva}`)
  await expect(campinho.getByRole('button', { name: /mudança preparada/ })).toHaveCount(1)
  await captura(page, 'prancheta-ao-vivo-campinho')
  await preparadas.getByRole('button', { name: /Confirmar mudanças/ }).click()
  await expect(prancheta.getByRole('status')).toContainText(`Entra ${nomeReserva}`)
  await expect(preparadas).toHaveCount(0)
  // Marcacao individual: dobrada e chegando junto no melhor do rival
  await prancheta.getByRole('tab', { name: /Marcação/ }).click()
  await prancheta.getByRole('radiogroup', { name: 'Jogador do rival' }).getByRole('radio').first().click()
  await prancheta.getByRole('checkbox', { name: /Dobrar a marcação/ }).check()
  await prancheta.getByRole('checkbox', { name: /Chegar junto/ }).check()
  await prancheta.getByRole('button', { name: /Marcar de perto/ }).click()
  await expect(prancheta.getByRole('status')).toContainText(/Marcação individual em .+ \(dobrada, chegando junto\)/)
  await expect(prancheta.getByRole('region', { name: 'Marcação valendo' })).toContainText(/marcam .+ de perto, chegando junto/)
  await captura(page, 'prancheta-ao-vivo-marcacao')
  // Lista: clique em dois titulares para trocar de posicao
  await prancheta.getByRole('tab', { name: /Lista/ }).click()
  const emCampo = prancheta.getByRole('region', { name: 'Em campo' }).getByRole('button')
  await emCampo.nth(9).click()
  await emCampo.nth(10).click()
  await expect(prancheta.getByRole('status')).toContainText(/trocaram de posição/)
  await expect(prancheta.getByRole('region', { name: 'Capitão e batedores ao vivo' })).toBeVisible()
  await prancheta.getByRole('button', { name: /Voltar ao jogo/ }).click()
  await expect(prancheta).toHaveCount(0)
  await painel.getByRole('tab', { name: 'Narração' }).click()
  await expect(page.getByRole('region', { name: 'Narração' })).toContainText(/vai para/, { timeout: 15_000 })
  await expect(page.getByRole('region', { name: 'Narração' })).toContainText(/de perto, chegando junto/)
  await painel.getByRole('tab', { name: 'Em campo' }).click()

  // Carta de grito e postura ao vivo
  await page.getByRole('group', { name: 'Postura ao vivo' }).getByRole('button', { name: 'Defensivo' }).click()
  await expect(page.getByRole('group', { name: 'Postura ao vivo' }).getByRole('button', { name: 'Defensivo' })).toHaveAttribute('aria-pressed', 'true')

  // Intervalo: vestiario com prelecao e troca sem gastar parada
  await expect(page.getByRole('region', { name: 'Vestiário' })).toBeVisible({ timeout: 90_000 })
  await page.getByRole('button', { name: /Cobrar raça/ }).click()
  await page.getByRole('button', { name: /Trocas e formação/ }).click()
  // Quantas trocas restam agora (o Campinho ja fez uma; o Auxiliar pode ter trocado quem cansou)
  const restantes = Number(/Trocas restantes: (\d)/.exec((await page.getByText(/Trocas restantes: \d/).textContent()) ?? '')?.[1])
  expect(restantes).toBeGreaterThan(0)
  await page.getByRole('list', { name: 'Quem sai' }).getByRole('button').nth(5).click()
  await page.getByRole('list', { name: 'Quem entra' }).getByRole('button').first().click()
  await page.getByRole('button', { name: 'Confirmar troca' }).click()
  await expect(page.getByText(new RegExp(`Trocas restantes: ${restantes - 1}`))).toBeVisible()
  await page.getByRole('button', { name: 'Voltar ao jogo' }).click()
  await captura(page, 'vestiario')
  await page.getByRole('button', { name: /Voltar para o 2º tempo/ }).click()

  // Segue ate o fim: penaltis no jogo ou na disputa pedem a escolha do tecnico
  const pos = page.getByRole('region', { name: 'Pós-jogo' })
  for (let i = 0; i < 400 && !(await pos.isVisible()); i++) {
    if (await page.getByRole('button', { name: 'Entregar a ordem' }).isVisible()) {
      await captura(page, 'ordem-penaltis')
      await page.getByRole('button', { name: 'Entregar a ordem' }).click()
    }
    const duelo = page.getByRole('region', { name: 'Duelo de pênalti' })
    if (await duelo.isVisible()) {
      await duelo.getByRole('button', { name: 'Esquerda baixa' }).click()
      await captura(page, 'duelo')
      await duelo.getByRole('button', { name: /Bater!|Pular!/ }).click()
      await expect(page.getByRole('status', { name: 'Resultado do pênalti' })).toBeVisible()
      await captura(page, 'revelacao')
    }
    await page.waitForTimeout(300)
  }
  await expect(pos).toBeVisible()
  await expect(pos.getByLabel('Craque do Jogo')).toBeVisible()
  await expect(pos.getByLabel('Placar final')).toBeVisible()
  await captura(page, 'pos-jogo')
  expect(erros).toEqual([])
})

test('treino de pênaltis: ordem, duelo secreto com revelação, mind game e cavadinha até o vencedor', async ({ page }) => {
  test.setTimeout(180_000)
  const erros = vigiarErros(page)
  await page.goto('/')
  await dispensarDicas(page)
  await entrar(page, 'Goleiro', '7272')
  await abrirCriarLiga(page)
  await page.getByRole('button', { name: 'Criar a liga' }).click()
  await page.getByRole('region', { name: 'Série C' }).getByRole('button', { name: 'Entrar aqui' }).first().click()
  await forjarRapido(page, 'Marca da Cal')
  await page.getByRole('button', { name: /Ir para a Sede/ }).click()

  await page.getByRole('region', { name: 'Prancheta e amistoso' }).getByRole('button', { name: /Treino de pênaltis/ }).click()
  await expect(page).toHaveURL(/#\/amistoso\/.+\/penaltis$/)
  await page.getByRole('button', { name: /Para a marca da cal/ }).click()
  await expect(page.getByRole('button', { name: 'Entregar a ordem' })).toBeVisible()
  await captura(page, 'treino-ordem')
  await page.getByRole('button', { name: 'Entregar a ordem' }).click()

  const pos = page.getByRole('region', { name: 'Pós-jogo' })
  const duelo = page.getByRole('region', { name: 'Duelo de pênalti' })
  const zonas = ['Esquerda baixa', 'Direita alta', 'Centro', 'Direita baixa', 'Esquerda alta']
  let duelos = 0
  let cavadinha = false
  let mindGame = false
  for (let i = 0; i < 300 && !(await pos.isVisible()); i++) {
    if (await duelo.isVisible()) {
      await duelo.getByRole('button', { name: zonas[duelos % zonas.length] }).click()
      const bater = duelo.getByRole('button', { name: 'Bater!' })
      if (!cavadinha && (await bater.isVisible())) {
        // Uma cavadinha avisa do risco antes de bater
        await duelo.getByRole('button', { name: /Cavadinha/ }).click()
        await expect(duelo.getByText(/Arriscado/)).toBeVisible()
        cavadinha = true
      }
      const calma = duelo.getByRole('button', { name: 'Pedir calma' })
      if (!mindGame && (await calma.isVisible()) && (await calma.isEnabled())) {
        await calma.click()
        mindGame = true
      }
      if (duelos === 0) await captura(page, 'treino-duelo')
      await duelo.getByRole('button', { name: /Bater!|Pular!/ }).click()
      await expect(page.getByRole('status', { name: 'Resultado do pênalti' })).toBeVisible()
      if (duelos === 0) await captura(page, 'treino-revelacao')
      duelos++
    }
    await page.waitForTimeout(250)
  }
  await expect(pos).toBeVisible()
  // 5 cobrancas de cada lado no minimo: o tecnico bate e defende
  expect(duelos).toBeGreaterThanOrEqual(6)
  expect(cavadinha).toBe(true)
  expect(mindGame).toBe(true)
  await expect(pos.getByLabel('Placar final')).toContainText('0 x 0')
  await expect(pos).toContainText(/Pênaltis: \d+ x \d+/)
  await captura(page, 'treino-pos-jogo')
  expect(erros).toEqual([])
})

test('caramelo com Bênção: a bola para, mas o relógio segue (o jogo nunca fica pausado)', async ({ page }) => {
  test.setTimeout(240_000)
  const erros = vigiarErros(page)
  await page.goto('/')
  await dispensarDicas(page)
  await entrar(page, 'Caramelo', '7171')
  await abrirCriarLiga(page)
  await page.getByRole('button', { name: 'Criar a liga' }).click()
  await page.getByRole('region', { name: 'Série C' }).getByRole('button', { name: 'Entrar aqui' }).first().click()
  await forjarRapido(page, 'Arena do Cachorro')
  await page.getByRole('button', { name: /Ir para a Sede/ }).click()
  const card = page.getByRole('region', { name: 'Prancheta e amistoso' })
  await card.getByRole('button', { name: /Jogar amistoso/ }).click()
  await page.getByRole('button', { name: /Apito inicial/ }).click()
  await transmissaoNoAr(page)
  // Laboratorio: o Caramelo comeca um jogo novo com o cachorro de verdade
  const url = page.url()
  await page.getByText('Laboratório da Transmissão (teste)').click()
  await page.getByRole('group', { name: 'Jogo novo com' }).getByRole('button', { name: 'Caramelo + Bênção' }).click()
  await expect(page).not.toHaveURL(url)
  await page.getByRole('button', { name: /Apito inicial/ }).click()
  await transmissaoNoAr(page)
  // O cachorro entra no 1o contra-ataque perigoso do rival (pode demorar): Turbo ate ele aparecer
  const velocidade = page.getByRole('group', { name: 'Velocidade' })
  await velocidade.getByRole('button', { name: 'Turbo' }).click()
  const narracao = page.getByRole('region', { name: 'Narração' })
  const linha = (texto: RegExp) => narracao.getByText(texto)
  await expect(linha(/Um cachorro caramelo invadiu o campo/)).toBeVisible({ timeout: 200_000 })
  await velocidade.getByRole('button', { name: '1x' }).click()
  await captura(page, 'evento-caramelo-entrada')
  // Ele chega na trave e faz xixi: a Bencao e narrada num minuto DEPOIS da entrada (o relogio nao parou)
  await expect(linha(/Bênção do Caramelo!/)).toBeVisible({ timeout: 15_000 })
  await captura(page, 'evento-caramelo-xixi')
  const minuto = async (texto: RegExp) => Number(((await narracao.locator('li').filter({ hasText: texto }).last().innerText()).match(/(\d+)'/) ?? [])[1])
  expect(await minuto(/Bênção do Caramelo!/)).toBeGreaterThan(await minuto(/Um cachorro caramelo invadiu/))
  await expect(narracao).toContainText('o relógio segue correndo')
  // Ninguem apertou pausa
  await expect(velocidade.getByRole('button', { name: 'Pausar' })).toHaveAttribute('aria-pressed', 'false')
  expect(erros).toEqual([])
})

test('Laboratório: Forma A (o padrão), ritmo antigo para comparar e a duração de uma liga de 3 min', async ({ page }) => {
  test.setTimeout(180_000)
  const erros = vigiarErros(page)
  await page.goto('/')
  await dispensarDicas(page)
  await entrar(page, 'FormaA', '7272')
  await abrirCriarLiga(page)
  await page.getByRole('button', { name: 'Criar a liga' }).click()
  await page.getByRole('region', { name: 'Série C' }).getByRole('button', { name: 'Entrar aqui' }).first().click()
  await forjarRapido(page, 'Arena do Ritmo')
  await page.getByRole('button', { name: /Ir para a Sede/ }).click()
  await page.getByRole('region', { name: 'Prancheta e amistoso' }).getByRole('button', { name: /Jogar amistoso/ }).click()
  await page.getByText('Laboratório da Transmissão (teste)').click()
  const ritmo = page.getByRole('group', { name: 'Ritmo do motor' })
  // A Forma A ja e o ritmo de todo jogo; o ritmo antigo comeca um jogo novo
  await expect(ritmo.getByRole('button', { name: /Forma A/ })).toHaveAttribute('aria-pressed', 'true')
  const url = page.url()
  await ritmo.getByRole('button', { name: /Ritmo antigo/ }).click()
  await expect(page).not.toHaveURL(url)
  await page.getByText('Laboratório da Transmissão (teste)').click()
  await expect(ritmo.getByRole('button', { name: /Ritmo antigo/ })).toHaveAttribute('aria-pressed', 'true')
  const url1 = page.url()
  await ritmo.getByRole('button', { name: /Forma A/ }).click()
  await expect(page).not.toHaveURL(url1)
  await page.getByText('Laboratório da Transmissão (teste)').click()
  const url2 = page.url()
  await page.getByRole('group', { name: 'Duração' }).getByRole('button', { name: 'Como liga de 3 min' }).click()
  await expect(page).not.toHaveURL(url2)
  await page.getByText('Laboratório da Transmissão (teste)').click()
  await expect(page.getByRole('group', { name: 'Ritmo do motor' }).getByRole('button', { name: /Forma A/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('group', { name: 'Duração' }).getByRole('button', { name: 'Como liga de 3 min' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: /Apito inicial/ }).click()
  await transmissaoNoAr(page)
  await expect(page.getByText(/Liga • 3 min/).first()).toBeVisible()
  // Transmissao por momentos: na duracao da liga a camera comeca na Automatica (TV no lance quente, bolinhas no resto)
  await expect(page.getByRole('group', { name: 'Câmera' }).getByRole('button', { name: 'Automática' })).toHaveAttribute('aria-pressed', 'true')
  // O jogo anda: em ~40 s de uma liga de 3 min passam uns 20 minutos de jogo
  await expect(page.getByText(/^(1[5-9]|[2-4]\d)'/).first()).toBeVisible({ timeout: 90_000 })
  expect(erros).toEqual([])
})
