// Mercado Inicial (Marco 3) no computador: dois amigos, Sala do Mercado (todos prontos antes do
// relogio), Prancheta, Selecao Oculta, compra direta, Palco do Leilao ao vivo com lance automatico,
// pausa do criador, aviso de desconexao e a trava anti-falencia.
import { expect, test, type Page } from '@playwright/test'
import { abrirCriarLiga, dispensarDicas, entrar, forjarRapido, vigiarErros } from './ajudantes'

const cardDe = (pagina: Page, nome: string) => pagina.getByRole('region', { name: 'Vitrine do Mercado' }).getByRole('article', { name: nome, exact: true })

test('Mercado Inicial: sala, prancheta, selecao oculta, leilao com lance automatico, pausa e trava', async ({ context, page }) => {
  test.setTimeout(180_000)
  const erros = vigiarErros(page, 'Zeca')

  // --- Zeca cria a liga e funda o clube ---
  await page.goto('/')
  await dispensarDicas(page)
  await entrar(page, 'Zeca', '1234')
  await abrirCriarLiga(page)
  await page.getByRole('button', { name: 'Criar a liga' }).click()
  await expect(page).toHaveURL(/#\/liga\//)
  const codigo = (await page.locator('header button span.titulo-pixel').first().textContent())?.trim() ?? ''
  await page.getByRole('region', { name: 'Série C' }).getByRole('button', { name: 'Entrar aqui' }).first().click()
  await forjarRapido(page, 'Arena do Zeca')

  // --- Bia entra pelo codigo e assina, mas para no meio da Forja: o Mercado ainda nao abre ---
  const bia = await context.newPage()
  const errosBia = vigiarErros(bia, 'Bia')
  await bia.goto('/')
  await entrar(bia, 'Bia', '9999')
  await bia.locator('#codigo').fill(codigo)
  await bia.getByRole('button', { name: 'Entrar na liga pelo código' }).click()
  await bia.getByRole('region', { name: 'Série C' }).getByRole('button', { name: 'Entrar aqui' }).first().click()
  await expect(bia).toHaveURL(/#\/forja\//)

  await bia.locator('#forja-estadio').fill('Alçapão da Bia')
  await bia.getByRole('button', { name: /Assinar e continuar/ }).click()
  await bia.getByRole('button', { name: 'Lobby' }).click()
  const largada = page.getByRole('region', { name: 'Largada do Mercado' })
  const abrir = largada.getByRole('button', { name: 'Abrir o Mercado' })
  await expect(largada.getByText(/\(na Forja\)/)).toBeVisible()
  await expect(abrir).toBeDisabled()
  await expect(largada.getByText(/precisam terminar a Forja/)).toBeVisible()
  await expect(bia.getByRole('button', { name: 'Abrir o Mercado' })).toHaveCount(0)
  await bia.getByRole('button', { name: /Continuar a Forja/ }).click()
  for (let i = 0; i < 6; i++) await bia.getByRole('button', { name: /^Avançar/ }).click()
  await bia.getByRole('button', { name: 'Contrato de O Negociador' }).click()
  await bia.getByRole('button', { name: /Assinar e fundar o clube/ }).click()
  await expect(bia.getByText('Cerimônia de Fundação')).toBeVisible({ timeout: 10_000 })
  await bia.getByRole('button', { name: /Ver o Lobby/ }).click()
  // Bia nao e a criadora: so ve o aviso de quem da a largada
  await expect(bia.getByText(/O Mercado abre quando Zeca der a largada/)).toBeVisible()

  // --- Zeca abre o Mercado: as vagas fecham e todos entram na Sala do Mercado (sem relogio) ---
  await expect(abrir).toBeEnabled()
  await abrir.click()
  await expect(page).toHaveURL(/\/mercado$/)
  const sala = page.getByRole('region', { name: 'Sala do Mercado' })
  await expect(sala).toBeVisible()
  await expect(page.getByRole('heading', { name: /Seleção Oculta/ })).toHaveCount(0)
  await expect(bia.getByText('O Mercado Inicial está aberto!', { exact: false })).toBeVisible()
  await bia.getByRole('button', { name: 'Ir para o Mercado' }).click()
  const salaBia = bia.getByRole('region', { name: 'Sala do Mercado' })
  await expect(salaBia).toBeVisible()
  // Presenca: cada um ve o outro online
  await expect(sala.getByRole('listitem', { name: /online, esperando/ })).toHaveCount(2, { timeout: 10_000 })
  // Zeca fica pronto; o relogio ainda nao corre e o "comecar sem quem falta" espera 1 minuto
  await sala.getByRole('button', { name: 'Estou pronto' }).click()
  await expect(sala.getByText(/Esperando 1 técnico/)).toBeVisible()
  await expect(sala.getByRole('button', { name: /Começar sem quem falta \(em/ })).toBeDisabled()
  await expect(salaBia.getByRole('button', { name: /Começar sem quem falta/ })).toHaveCount(0)
  // Bia fica pronta: contagem 3, 2, 1 igual para os dois e a 1a rodada comeca
  await salaBia.getByRole('button', { name: 'Estou pronto' }).click()
  await expect(page.getByRole('heading', { name: 'Seleção Oculta • Rodada #1' })).toBeVisible()
  await expect(bia.getByRole('heading', { name: 'Seleção Oculta • Rodada #1' })).toBeVisible()
  // 1a rodada: 15 minutos
  await expect(page.getByText(/^1[45]:\d\d$/)).toBeVisible({ timeout: 10_000 })
  await expect(page.getByText('A 1ª rodada começa em')).toHaveCount(0, { timeout: 10_000 })

  // Prancheta ao lado: campinho vazio, minimos por posicao e vaga vazia que filtra a vitrine
  const prancheta = page.getByRole('region', { name: 'Prancheta do Mercado' })
  await expect(prancheta.getByRole('list', { name: 'Mínimos por posição' })).toContainText('GOL 0/2')
  await prancheta.getByRole('button', { name: 'Procurar Goleiro na vitrine' }).click()
  await expect(page.getByRole('button', { name: 'GOL', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('region', { name: 'Vitrine do Mercado' }).getByRole('article').first()).toContainText('Vaga aberta no seu time')

  // Trava anti-falencia (nao pode): o mais caro do Brasil nao cabe nos $ 63M com a reserva dos 18
  await page.getByRole('button', { name: 'TODOS', exact: true }).click()
  await page.getByLabel('Ordenar').selectOption('preco')
  const maisCaro = page.getByRole('region', { name: 'Vitrine do Mercado' }).getByRole('article').first()
  await expect(maisCaro.getByRole('button', { name: /^Marcar / })).toBeDisabled()
  await expect(maisCaro.getByText('Sem caixa')).toBeVisible()
  // "So quem cabe no caixa": o mais caro que sobra pode ser marcado
  await page.getByRole('button', { name: 'Só quem cabe no caixa' }).click()
  await expect(maisCaro.getByRole('button', { name: /^Marcar / })).toBeEnabled()
  await page.getByLabel('Ordenar').selectOption('ovr')

  // Filtros de OVR e preco (nenhum craque de OVR 85+ custa ate $ 1M) e "Limpar filtros".
  // Desliga antes o "So quem cabe no caixa": desde o Preco v2 nenhum craque de OVR 85+ cabe nos $ 63M.
  const vitrine = page.getByRole('region', { name: 'Vitrine do Mercado' })
  await page.getByRole('button', { name: 'Só quem cabe no caixa' }).click()
  await expect(page.getByRole('button', { name: 'Só quem cabe no caixa' })).toHaveAttribute('aria-pressed', 'false')
  await page.getByLabel('OVR mínimo').selectOption('85')
  await expect(vitrine.getByRole('article').first()).toBeVisible()
  await page.getByRole('button', { name: 'Só quem cabe no caixa' }).click()
  await page.getByLabel('Preço máximo').selectOption(String(1_000_000))
  await expect(vitrine.getByText(/Nenhum jogador com esses filtros/)).toBeVisible()
  await vitrine.getByRole('button', { name: 'Limpar filtros (3)' }).click()
  await expect(page.getByRole('button', { name: 'Só quem cabe no caixa' })).toHaveAttribute('aria-pressed', 'false')
  await expect(vitrine.getByRole('button', { name: /Limpar filtros/ })).toHaveCount(0)
  // varias posicoes juntas: GOL + ZAG; TODOS limpa
  await page.getByRole('button', { name: 'GOL', exact: true }).click()
  await page.getByRole('button', { name: 'ZAG', exact: true }).click()
  await expect(page.getByRole('button', { name: 'GOL', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'ZAG', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'TODOS', exact: true })).toHaveAttribute('aria-pressed', 'false')
  await page.getByRole('button', { name: 'TODOS', exact: true }).click()

  // Dois atacantes da Serie C: o 1o os dois querem (leilao), o 2o so o Zeca (compra direta)
  await page.getByRole('button', { name: 'ATA', exact: true }).click()
  await page.getByLabel('Origem').selectOption('C')
  const cards = page.getByRole('region', { name: 'Vitrine do Mercado' }).getByRole('article')
  // Os dois primeiros com nome unico na vitrine (a base real tem xaras em clubes diferentes)
  const nomes = await cards.evaluateAll((lista) => lista.map((c) => c.getAttribute('aria-label') ?? ''))
  const [disputado = '', direto = '', observado = ''] = nomes.filter((n) => n !== '' && nomes.indexOf(n) === nomes.lastIndexOf(n))
  expect(disputado).not.toBe('')
  expect(direto).not.toBe(disputado)
  for (const nome of [disputado, direto]) {
    await cardDe(page, nome).getByRole('button', { name: `Marcar ${nome}` }).click()
    await expect(cardDe(page, nome).getByRole('button', { name: `Desmarcar ${nome}` })).toHaveAttribute('aria-pressed', 'true')
  }
  await expect(page.getByText(/Alvos marcados: 2/)).toBeVisible()
  // canto do Botao Guia: quanto sobra no caixa se os 2 marcados vierem
  await expect(page.getByLabel(/^Sobra se vierem todos os marcados: \$/)).toBeVisible()
  // os alvos aparecem pontilhados nas vagas de ataque da prancheta
  await expect(prancheta.locator('[title*="alvo marcado"]')).toHaveCount(2)

  // Lista de observacao: a estrela guarda no navegador
  await cardDe(page, observado).getByRole('button', { name: `Observar ${observado}` }).click()
  await expect(page.getByRole('button', { name: /Observados \(1\)/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Remarcar observados \(1\)/ })).toBeVisible()

  // Segredo: a Bia nao ve as marcacoes do Zeca (mesmos filtros: atacantes da Serie C, onde o nome e unico)
  await bia.getByRole('button', { name: 'ATA', exact: true }).click()
  await bia.getByLabel('Origem').selectOption('C')
  await bia.getByPlaceholder('Buscar pelo nome').fill(disputado)
  await expect(cardDe(bia, disputado).getByRole('button', { name: `Marcar ${disputado}` })).toHaveAttribute('aria-pressed', 'false')
  await cardDe(bia, disputado).getByRole('button', { name: `Marcar ${disputado}` }).click()
  await expect(cardDe(bia, disputado).getByRole('button', { name: `Desmarcar ${disputado}` })).toBeVisible()

  // Zeca confirma e espera a Bia
  await page.getByRole('button', { name: 'Confirmar Alvos da Rodada' }).click()
  await expect(page.getByText(/Alvos confirmados! Esperando/)).toBeVisible()
  await expect(cardDe(page, direto).getByRole('button', { name: `Desmarcar ${direto}` })).toBeDisabled()
  // a Bia confirma pelo ok do canto (mesma funcao do botao da Selecao Oculta)
  await bia.getByRole('button', { name: 'Ok: confirmar alvos' }).click()

  // --- Apuracao: 1 compra direta e 1 leilao; o Palco abre nas duas telas ---
  const apuracao = page.getByRole('region', { name: 'Apuração' })
  await expect(apuracao).toContainText('1 compra direta')
  await expect(apuracao).toContainText('1 leilão')
  const palco = page.getByRole('region', { name: 'Palco do Leilão' })
  const palcoBia = bia.getByRole('region', { name: 'Palco do Leilão' })
  await expect(palco.getByText(disputado, { exact: true })).toBeVisible()
  await expect(palcoBia.getByText(disputado, { exact: true })).toBeVisible()
  await expect(page.getByRole('img', { name: disputado })).toBeVisible()
  await expect(page.getByText('1/18').first()).toBeVisible()

  // Zeca abre pelo Preco Base; a Bia (Negociadora) cobre com +$ 0,25M
  await palco.getByRole('button', { name: /^Abrir o leilão/ }).click()
  await expect(palco.getByText('Você está ganhando')).toBeVisible()
  await expect(palco.getByText(/Se o martelo bater agora, sobra/)).toBeVisible()
  await expect(palcoBia.getByText(/Se este lance vencer, sobra/)).toBeVisible()
  await expect(palco.getByRole('button', { name: /^Dar lance/ })).toBeDisabled()
  await expect(palcoBia.getByRole('button', { name: /^Dar lance \+\$ 250mil/ })).toBeEnabled()
  await palcoBia.getByRole('button', { name: /^Dar lance/ }).click()
  await expect(palcoBia.getByText('Você está ganhando')).toBeVisible()
  await expect(palco.getByRole('list', { name: 'Lances ao vivo' }).getByRole('listitem')).toHaveCount(2)

  // Lance automatico do Zeca: o banco cobre sozinho pelo incremento minimo (teto secreto)
  await palco.getByRole('button', { name: 'Ligar lance automático' }).click()
  await expect(palco.getByText(/Lance automático: cobre até/)).toBeVisible()
  await expect(palco.getByText('Você está ganhando')).toBeVisible()
  await expect(palco.getByRole('list', { name: 'Lances ao vivo' }).getByRole('listitem')).toHaveCount(3)
  await expect(palco.getByRole('list', { name: 'Lances ao vivo' }).getByRole('listitem').first()).toContainText('auto')
  await expect(palcoBia.getByText(/Lance automático: cobre até/)).toHaveCount(0)

  // Martelo: a Bia nao cobre e o Zeca leva
  await expect(page.getByText(new RegExp(`Vendido! ${disputado} vai para o seu clube`))).toBeVisible({ timeout: 20_000 })
  await expect(bia.getByText(new RegExp(`Vendido! ${disputado} vai para`))).toBeVisible()

  // --- Rodada #2 abre sozinha (ninguem tem 18) com os elencos atualizados ---
  await expect(page.getByRole('heading', { name: 'Seleção Oculta • Rodada #2' })).toBeVisible()
  await expect(bia.getByRole('heading', { name: 'Seleção Oculta • Rodada #2' })).toBeVisible()
  await page.getByPlaceholder('Buscar pelo nome').fill(disputado)
  await expect(cardDe(page, disputado)).toHaveCount(0)
  await page.getByRole('tab', { name: '1. Sede & Time' }).click()
  await expect(page.getByText('Resumo do Elenco')).toBeVisible()
  await expect(page.getByText('2/18', { exact: true })).toBeVisible()
  // Ainda na rodada 2: o criador so pode completar e encerrar a partir da 3a
  await page.getByRole('tab', { name: '2. Mercado' }).click()
  await expect(page.getByRole('button', { name: 'Completar e encerrar o Mercado' })).toHaveCount(0)
  // os dois atacantes do Zeca ja sao titulares na prancheta
  await expect(prancheta.getByRole('list', { name: 'Mínimos por posição' })).toContainText('ATA 2/2')

  // Pausa do criador: o relogio para para todos e ninguem confirma
  await page.getByRole('button', { name: 'Pausar o Mercado' }).click()
  await expect(bia.getByText(/Mercado pausado pelo criador da liga/)).toBeVisible()
  await expect(bia.getByRole('button', { name: 'Confirmar Alvos da Rodada' })).toBeDisabled()
  await page.getByRole('button', { name: 'Retomar o Mercado' }).click()
  await expect(bia.getByText(/Mercado pausado pelo criador da liga/)).toHaveCount(0)
  await expect(bia.getByRole('button', { name: 'Confirmar Alvos da Rodada' })).toBeEnabled()

  expect([...erros, ...errosBia]).toEqual([])

  // Bia fecha o jogo: o Zeca ve que ela desconectou
  await bia.close()
  await expect(page.getByText(/Desconectado: Bia/)).toBeVisible({ timeout: 15_000 })
  expect(erros).toEqual([])
})
