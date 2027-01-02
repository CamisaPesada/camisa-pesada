// Fluxo completo do Marco 1 no computador: dois amigos na mesma liga, em tempo real.
import { expect, test, type Page } from '@playwright/test'
import { abrirCriarLiga, canvasDesenhado, dispensarDicas, entrar, vigiarErros } from './ajudantes'

test('criar liga, importar jogadores, assumir vagas e navegar pela sede', async ({ context, page }) => {
  const erros = vigiarErros(page, 'Zeca')

  // --- Entrada ---
  await page.goto('/')
  await expect(page).toHaveTitle('Camisa Pesada')
  await expect(page.getByText(/MODO LOCAL DE TESTE/)).toBeVisible()
  await canvasDesenhado(page, 'Camisa Pesada')
  await expect(page.getByText('EURICO MELAMBA')).toBeVisible()
  await dispensarDicas(page)

  // PIN invalido e recusado com aviso
  await page.locator('#apelido').fill('Zeca')
  await page.locator('#pin').fill('12')
  await page.getByRole('button', { name: /Entrar em Campo/ }).click()
  await expect(page.getByText('O PIN precisa ter 4 números.')).toBeVisible()
  await entrar(page, 'Zeca', '1234', { fecharBoasVindas: false })

  // --- Criar liga ---
  await abrirCriarLiga(page)
  await expect(page.getByText('19 rodadas + Mata-Mata G4')).toBeVisible()
  await expect(page.getByText('38 rodadas + Mata-Mata G4')).toBeVisible()
  await expect(page.getByText(/Série C sempre no formato real: 23 rodadas em turno único/)).toBeVisible()
  await page.getByRole('button', { name: 'Criar a liga' }).click()
  await expect(page).toHaveURL(/#\/liga\//)
  const codigo = (await page.locator('header button span.titulo-pixel').first().textContent())?.trim() ?? ''
  expect(codigo).toMatch(/^[A-Z0-9]{6}$/)
  // Vaga automatica: nenhum clube para escolher; as Series ficam recolhidas, so para consulta
  await expect(page.getByRole('button', { name: 'Fundar meu clube' })).toBeVisible()
  await expect(page.getByText(/Seu clube entra no lugar do .+, o clube da Série C mais fraco ainda da IA/)).toBeVisible()
  await page.getByText(/^Ver os 64 clubes da liga$/).click()
  await expect(page.getByText('Clube IA').first()).toBeVisible()
  // Series A e B com 20 vagas e Serie C com 24 (formato real); so a Serie C aceita amigos
  for (const [serie, vagas] of [['A', 20], ['B', 20], ['C', 24]] as const) {
    await expect(page.getByRole('region', { name: `Série ${serie}` }).getByRole('listitem')).toHaveCount(vagas)
  }
  // Clubes reais nas Series, sem botao de escolher vaga em lugar nenhum
  await expect(page.getByRole('region', { name: 'Série A' }).getByText('Flamengo', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /Entrar aqui|Assumir/ })).toHaveCount(0)
  const atletasNoBanco = async () => Number((await page.getByText(/\d+ atletas no banco/).textContent())?.match(/(\d+) atletas no banco/)?.[1])
  const atletasReais = await atletasNoBanco()
  expect(atletasReais).toBeGreaterThan(1500)
  await expect(page.getByText(/Série C no formato real \(23 rodadas \+ 2ª fase\)/)).toBeVisible()

  // --- Importador: previa com erros por linha ---
  await page.getByRole('tab', { name: /Banco de Jogadores/ }).click()
  await page.locator('#csv').fill('nome;posicao;overall\nZé Tanque;ZAG;78\nPedrinho Raio;atacante;84\nRuim;XYZ;70\nFraco;MEI;30')
  await expect(page.getByText(/Posição "XYZ" inválida/)).toBeVisible()
  await expect(page.getByText(/Overall 30 fora da escala/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Importar 2 atletas para a liga' })).toBeVisible()

  // --- 120 atletas ficticios ---
  await page.getByRole('button', { name: /Gerar Elenco Fictício de Teste/ }).click()
  // Nomes ficticios iguais a um jogador real (mesma posicao) sao pulados pelo importador: le o total do botao
  const botaoImportar = page.getByRole('button', { name: /^Importar \d+ atletas para a liga$/ })
  const novos = Number((await botaoImportar.textContent())?.match(/\d+/)?.[0])
  expect(novos).toBeGreaterThan(100)
  await botaoImportar.click()
  await expect(page.getByText(`${atletasReais + novos} atletas no banco`, { exact: false })).toBeVisible()

  // --- Fundar o clube: o jogo escolhe sozinho o clube da Serie C que sai (o mais fraco da IA) ---
  await page.getByRole('tab', { name: /Técnicos e clubes/ }).click()
  const serieC = page.getByRole('region', { name: 'Série C' })
  const quemSai = async (pagina: Page) => ((await pagina.locator('#quem-sai').textContent()) ?? '').match(/no lugar do (.+), o clube/)?.[1] ?? ''
  const clubeQueSai = await quemSai(page)
  expect(clubeQueSai.length).toBeGreaterThan(1)
  await page.getByRole('button', { name: 'Fundar meu clube' }).click()

  // --- Forja do Clube: passo 1 (nome e cidade) assina o contrato ---
  await expect(page).toHaveURL(/#\/forja\//)
  // Boas-vindas: o clube conquistou o direito de comecar na Serie C
  const boasVindas = page.getByRole('dialog', { name: /^Bem-vindo à/ })
  await expect(boasVindas).toContainText('conquistou o direito de começar na Série C')
  await boasVindas.getByRole('button', { name: 'Vamos nessa!' }).click()
  await expect(boasVindas).toHaveCount(0)
  await expect(page.getByText(`Seu clube entra no lugar do ${clubeQueSai}`, { exact: false })).toBeVisible()
  await canvasDesenhado(page, 'Escudo do clube')
  await page.locator('#forja-nome').fill('Tubarões da Ilha')
  await expect(page.locator('#forja-sigla')).toHaveValue(/^[A-Z]{3}$/)
  await page.locator('#forja-sigla').fill('TDI')
  await page.locator('#forja-uf').selectOption('SC')
  await expect(page.locator('#forja-cidade')).toHaveValue('Florianópolis')
  // Sem nome de estadio o contrato nao sai
  await page.getByRole('button', { name: /Assinar e continuar/ }).click()
  await expect(page.getByText(/nome do estádio precisa ter/)).toBeVisible()
  await page.locator('#forja-estadio').fill('Arena da Ilha')
  await page.locator('#forja-lema').fill('Nada nos afunda')
  await page.getByRole('button', { name: /Assinar e continuar/ }).click()

  // Passos 2 a 4: forma, fundo e cores, simbolo
  await expect(page.getByRole('heading', { name: '2. Forma' })).toBeVisible()
  await page.getByRole('group', { name: 'Forma do escudo' }).getByRole('button', { name: 'Português', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Português', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: /^Avançar/ }).click()
  await page.getByRole('group', { name: 'Fundo do escudo' }).getByRole('button', { name: 'Faixa diagonal' }).click()
  // As cores do escudo ja vestem as camisas (titular: fundo e faixa; reserva: invertidas)
  await page.getByRole('group', { name: /^Cor do fundo/ }).getByRole('button', { name: 'Grená', exact: true }).click()
  await page.getByRole('group', { name: /^Cor da faixa/ }).getByRole('button', { name: 'Dourado', exact: true }).click()
  await page.getByRole('button', { name: /^Avançar/ }).click()
  await page.getByRole('group', { name: 'Símbolo do escudo' }).getByRole('button', { name: 'Âncora' }).click()
  await page.getByRole('button', { name: /^Avançar/ }).click()

  // Passo 5: Bancada do Artista (pincel com espelho, desfazer/refazer)
  await expect(page.getByRole('heading', { name: '5. Retoques' })).toBeVisible()
  await canvasDesenhado(page, 'Escudo em edição')
  const bancada = page.getByRole('application', { name: /Bancada do Artista/ })
  const caixa = await bancada.boundingBox()
  if (!caixa) throw new Error('Bancada sem tamanho')
  await page.mouse.move(caixa.x + caixa.width * 0.2, caixa.y + caixa.height * 0.5)
  await page.mouse.down()
  await page.mouse.move(caixa.x + caixa.width * 0.3, caixa.y + caixa.height * 0.6, { steps: 4 })
  await page.mouse.up()
  await expect(page.getByRole('button', { name: /Desfazer/ })).toBeEnabled()
  await page.getByRole('button', { name: /Desfazer/ }).click()
  await expect(page.getByRole('button', { name: /Refazer/ })).toBeEnabled()
  await page.getByRole('button', { name: /Refazer/ }).click()
  await expect(page.getByRole('button', { name: /Apagar meus retoques/ })).toBeEnabled()

  // F5 no meio da Forja: volta no mesmo passo, com tudo o que foi escolhido
  await page.reload()
  await expect(page.getByRole('heading', { name: '5. Retoques' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Apagar meus retoques/ })).toBeEnabled()
  await page.getByRole('button', { name: /^Avançar/ }).click()

  // Passo 6: Estudio de Uniformes, titular (camisa, calcao, meiao e o jogador vestido ao lado)
  await expect(page.getByRole('heading', { name: '6. Uniforme titular' })).toBeVisible()
  await canvasDesenhado(page, 'Jogador com o uniforme')
  const corDaCamisa = (grupo: RegExp, nome: string) => page.getByRole('group', { name: grupo }).getByRole('button', { name: nome, exact: true })
  await expect(corDaCamisa(/^Cor primária/, 'Grená')).toHaveAttribute('aria-pressed', 'true')
  await expect(corDaCamisa(/^Cor secundária/, 'Dourado')).toHaveAttribute('aria-pressed', 'true')
  const padroes = page.getByRole('group', { name: 'Padrão da camisa' })
  await padroes.getByRole('button', { name: 'Listras Verticais' }).click()
  await expect(padroes.getByRole('button', { name: 'Listras Verticais' })).toHaveAttribute('aria-pressed', 'true')
  await canvasDesenhado(page, 'Camisa: Listras Verticais')
  await page.getByRole('group', { name: 'Manga' }).getByRole('button', { name: 'Longa' }).click()
  await page.getByRole('group', { name: 'Cor do calção' }).getByRole('button', { name: /Detalhes/ }).click()
  await canvasDesenhado(page, 'Calção: Detalhes')
  await page.getByRole('button', { name: /Outro jogador/ }).click()
  await canvasDesenhado(page, 'Jogador com o uniforme')
  await page.locator('#forja-patrocinio').fill('Peixaria do Mané')

  // F5 no Estudio: volta no mesmo passo com o uniforme escolhido
  await page.reload()
  await expect(page.getByRole('heading', { name: '6. Uniforme titular' })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Padrão da camisa' }).getByRole('button', { name: 'Listras Verticais' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#forja-patrocinio')).toHaveValue('Peixaria do Mané')
  await page.getByRole('button', { name: /^Avançar/ }).click()

  // Passo 7: reserva. Igual ao titular, a Forja avisa que vai confundir em campo
  await expect(page.getByRole('heading', { name: '7. Uniforme reserva' })).toBeVisible()
  await expect(corDaCamisa(/^Cor primária/, 'Dourado')).toHaveAttribute('aria-pressed', 'true')
  await expect(corDaCamisa(/^Cor secundária/, 'Grená')).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('group', { name: 'Padrão da camisa' }).getByRole('button', { name: 'Listras Verticais' }).click()
  await page.getByRole('button', { name: /Inverter as cores do titular/ }).click()
  await expect(page.getByText(/reserva está parecido com o titular/)).toBeVisible()
  await page.getByRole('group', { name: 'Padrão da camisa' }).getByRole('button', { name: 'Liso' }).click()
  await page.getByRole('button', { name: /Inverter as cores do titular/ }).click()
  await canvasDesenhado(page, 'Uniforme reserva')

  await page.getByRole('button', { name: /^Avançar/ }).click()

  // Passo 8: contratos de tecnico. Sem contrato escolhido nao da para fundar
  await expect(page.getByRole('heading', { name: '8. Arquétipo' })).toBeVisible()
  const fundar = page.getByRole('button', { name: /Assinar e fundar o clube/ })
  await expect(fundar).toBeDisabled()
  for (const nome of ['O Estrategista', 'O Negociador', 'O Paizão', 'O Olheiro']) await canvasDesenhado(page, `Retrato de ${nome}`)
  await page.getByRole('button', { name: 'Contrato de O Paizão' }).click()
  await page.getByRole('button', { name: 'Contrato de O Olheiro' }).click()
  await expect(page.getByRole('button', { name: 'Contrato de O Olheiro' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Contrato de O Paizão' })).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByText('ASSINADO')).toHaveCount(1)
  // F5 no passo 8: o contrato escolhido continua escolhido
  await page.reload()
  await expect(page.getByRole('heading', { name: '8. Arquétipo' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Contrato de O Olheiro' })).toHaveAttribute('aria-pressed', 'true')

  // Aperto de maos em tela cheia sela o contrato e abre a Cerimonia de Fundacao
  await fundar.click()
  const aperto = page.getByRole('dialog', { name: /Aperto de mãos/ })
  await expect(aperto).toBeVisible()
  await canvasDesenhado(page, 'O Tubarões da Ilha e O Olheiro apertam as mãos')
  await expect(aperto.getByText('Contrato assinado!')).toBeVisible()
  await expect(page.getByText('Cerimônia de Fundação')).toBeVisible({ timeout: 10_000 })
  await expect(page.getByRole('article', { name: 'Contrato de O Olheiro, assinado' })).toBeVisible()
  await expect(page.getByText(/Com O Olheiro no comando/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Tubarões da Ilha' })).toBeVisible()
  await expect(page.getByText(/Nada nos afunda/)).toBeVisible()
  await canvasDesenhado(page, 'Escudo do Tubarões da Ilha')
  await canvasDesenhado(page, 'Uniforme titular')
  await canvasDesenhado(page, 'Uniforme reserva')
  await canvasDesenhado(page, 'Jogador com o uniforme titular')
  await page.getByRole('button', { name: /Ver o Lobby/ }).click()
  const tecnicos = page.getByRole('list', { name: 'Técnicos da liga' })
  await expect(tecnicos.getByText('VOCÊ', { exact: true })).toBeVisible()
  await expect(tecnicos.getByText('Tubarões da Ilha', { exact: true })).toBeVisible()
  // Quem ja tem clube nao ve mais FUNDAR; o clube real saiu da liga
  await expect(page.getByRole('button', { name: 'Fundar meu clube' })).toHaveCount(0)
  await page.getByText(/^Ver os 64 clubes da liga$/).click()
  await expect(serieC.getByText('Tubarões da Ilha', { exact: true })).toBeVisible()
  await expect(serieC.getByText(clubeQueSai, { exact: true })).toHaveCount(0)

  // --- Amigo em outra aba entra pelo codigo, assina e deixa a Forja para depois ---
  const amiga = await context.newPage()
  const errosAmiga = vigiarErros(amiga, 'Bia')
  await amiga.goto('/')
  await entrar(amiga, 'Bia', '9999')
  await amiga.locator('#codigo').fill(codigo)
  await amiga.getByRole('button', { name: 'Entrar na liga pelo código' }).click()
  await expect(amiga).toHaveURL(/#\/liga\//)
  // A amiga nunca recebe o mesmo clube: o proximo mais fraco da Serie C
  const clubeQueSaiAmiga = await quemSai(amiga)
  expect(clubeQueSaiAmiga.length).toBeGreaterThan(1)
  expect(clubeQueSaiAmiga).not.toBe(clubeQueSai)
  await amiga.getByRole('button', { name: 'Fundar meu clube' }).click()
  await expect(amiga).toHaveURL(/#\/forja\//)
  await amiga.locator('#forja-estadio').fill('Alçapão da Bia')
  await amiga.getByRole('button', { name: /Assinar e continuar/ }).click()
  await expect(amiga.getByRole('heading', { name: '2. Forma' })).toBeVisible()
  await amiga.getByRole('button', { name: 'Lobby' }).click()
  await expect(amiga.getByRole('list', { name: 'Técnicos da liga' }).getByText('VOCÊ', { exact: true })).toBeVisible()
  await expect(amiga.getByRole('button', { name: /Continuar a Forja/ })).toBeVisible()

  // A tela do Zeca atualiza sozinha com a vaga da Bia (tempo real)
  await expect(tecnicos.getByText('Bia', { exact: true })).toBeVisible()

  // --- Sede: 4 abas ---
  await page.getByRole('button', { name: /Ir para a Sede/ }).click()
  await expect(page).toHaveURL(/#\/sede\/.+\/time$/)
  await canvasDesenhado(page, 'Uniforme titular')
  await expect(page.getByRole('button', { name: /Mudar na Forja/ })).toBeVisible()
  await expect(page.getByLabel('Arquétipo do técnico').getByText('O Olheiro')).toBeVisible()
  await canvasDesenhado(page, 'Retrato de O Olheiro')
  await expect(page.getByText(/calendário de 23 rodadas da 1ª fase da Série C/)).toBeVisible()
  for (const [aba, rota] of [
    ['2. Mercado', 'mercado'],
    ['3. Liga & Mapa', 'liga'],
    ['4. Estádio & Caixa', 'estadio'],
  ] as const) {
    await page.getByRole('tab', { name: aba }).click()
    await expect(page).toHaveURL(new RegExp(`/${rota}$`))
    await expect(page.getByRole('tab', { name: aba })).toHaveAttribute('aria-selected', 'true')
    if (rota === 'mercado') {
      // O Mercado mostra todos os jogadores das Series A, B e C; o elenco real do clube que saiu
      // esta entre os livres, com a ficha de cada jogador
      await expect(page.getByLabel('Origem')).toHaveValue('todos')
      await page.getByLabel('Origem').selectOption('livres')
      // Os 120 ficticios importados (sem ficha real) vem primeiro: a vitrine mostra 40 de cada vez
      const fichas = page.getByRole('button', { name: /^Ver a ficha de / })
      while ((await fichas.count()) === 0) await page.getByRole('button', { name: /^Mostrar mais/ }).click()
      await fichas.first().click()
      const janela = page.getByRole('dialog', { name: 'Ficha do jogador' })
      await expect(janela.getByLabel('Atributos principais da função')).toBeVisible()
      // O Olheiro ve os atributos ocultos na ficha
      await expect(janela.getByLabel('Visão do Olheiro')).toBeVisible()
      await expect(janela.getByText('Potencial')).toBeVisible()
      // O jogador livre veio de um dos dois clubes reais que sairam (o meu ou o da Bia)
      const origens = new RegExp(`${clubeQueSai}|${clubeQueSaiAmiga}`)
      await expect(janela.getByText(origens).first()).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(janela).toHaveCount(0)
    }
    if (rota === 'liga') {
      // A tabela abre na divisao do clube (Serie C) e mostra as 3 series
      await expect(page.getByRole('button', { name: 'Série C' })).toHaveAttribute('aria-pressed', 'true')
      await expect(page.locator('table tbody tr')).toHaveCount(24)
      await expect(page.getByText(/2ª fase em grupos/)).toBeVisible()
      await expect(page.getByRole('heading', { name: '2ª Fase — Série C' })).toBeVisible()
      await page.getByRole('button', { name: 'Série A' }).click()
      await expect(page.getByText(/Mata-Mata do título/)).toBeVisible()
      await expect(page.locator('table tbody tr')).toHaveCount(20)
    }
  }
  await canvasDesenhado(page, 'Ilustração do estádio')
  // as 3 vistas do estadio (A Panorama, B Maquete, C Cartao-postal) e a escolha guardada no navegador
  for (const [botao, vista] of [['A. Panorama', 'vista A, Panorama'], ['C. Cartão-postal', 'vista C, Cartão-postal'], ['B. Maquete', 'vista B, Maquete']] as const) {
    await page.getByRole('button', { name: botao }).click()
    await expect(page.getByRole('button', { name: botao })).toHaveAttribute('aria-pressed', 'true')
    await canvasDesenhado(page, `Ilustração do estádio: ${vista}`)
  }
  // "Ver como fica": mostra o proximo nivel de um setor antes da obra
  const verGramado = page.getByRole('article', { name: 'Gramado' }).getByRole('button', { name: 'Ver como fica' })
  await verGramado.click()
  await expect(verGramado).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('status').filter({ hasText: 'Prévia: Gramado no nível 2' })).toBeVisible()
  await canvasDesenhado(page, 'Ilustração do estádio: vista B, Maquete')
  await page.getByRole('button', { name: 'Ver o atual' }).click()
  await expect(verGramado).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByRole('region', { name: 'Clima dos jogos em casa' })).toContainText('Sorteado a cada partida')
  // Laboratorio do Estadio (so no Modo Local e na Previa de teste): niveis, regiao e clima
  await page.getByRole('button', { name: 'Abrir o Laboratório do Estádio (teste)' }).click()
  const lab = page.getByRole('region', { name: 'Laboratório do Estádio' })
  await lab.getByRole('button', { name: 'Iluminação nível 5' }).click()
  await expect(lab.getByRole('button', { name: 'Iluminação nível 5' })).toHaveAttribute('aria-pressed', 'true')
  await lab.getByRole('button', { name: 'Noite', exact: true }).click()
  await lab.getByRole('button', { name: 'Chuva pesada' }).click()
  await lab.getByRole('button', { name: 'Sul', exact: true }).click()
  await lab.getByRole('button', { name: 'Obra em Arquibancadas' }).click()
  await lab.getByRole('button', { name: 'Maracanã' }).click()
  await expect(lab.getByRole('button', { name: 'Maracanã' })).toHaveAttribute('aria-pressed', 'true')
  await expect(lab.getByRole('button', { name: 'Arquibancadas nível 5' })).toHaveAttribute('aria-pressed', 'true')
  await expect(lab.getByRole('button', { name: 'Sul', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await canvasDesenhado(page, 'Ilustração do estádio: vista B, Maquete')
  await lab.getByRole('button', { name: 'Voltar ao meu estádio' }).click()
  await expect(lab).toHaveCount(0)
  await page.getByRole('button', { name: 'A. Panorama' }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: 'A. Panorama' })).toHaveAttribute('aria-pressed', 'true')
  await canvasDesenhado(page, 'Ilustração do estádio: vista A, Panorama')

  // --- Manual do Cartola ---
  await page.getByRole('button', { name: 'Menu do clube' }).click()
  await page.getByRole('menuitem', { name: 'Manual do Cartola' }).click()
  await page.getByRole('tab', { name: 'Economia' }).click()
  await expect(page.getByText(/3,15M/).first()).toBeVisible()
  await page.keyboard.press('Escape')

  // --- Modo Noite: liga, muda as cores e continua ligado depois do F5 ---
  const html = page.locator('html')
  const botaoNoite = page.getByRole('button', { name: 'Modo Noite' })
  const fundoDia = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
  await expect(html).not.toHaveAttribute('data-tema', 'noite')
  await expect(botaoNoite).toHaveAttribute('aria-pressed', 'false')
  await botaoNoite.click()
  await expect(html).toHaveAttribute('data-tema', 'noite')
  await expect(botaoNoite).toHaveAttribute('aria-pressed', 'true')
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).not.toBe(fundoDia)

  // --- F5 mantem o jogador no mesmo lugar (e no mesmo modo) ---
  await page.reload()
  await expect(page).toHaveURL(/\/estadio$/)
  await expect(page.getByRole('tab', { name: '4. Estádio & Caixa' })).toHaveAttribute('aria-selected', 'true')
  await expect(html).toHaveAttribute('data-tema', 'noite')
  await page.getByRole('button', { name: 'Modo Noite' }).click()
  await expect(html).not.toHaveAttribute('data-tema', 'noite')

  expect([...erros, ...errosAmiga]).toEqual([])
})

test('sair e entrar de novo com o mesmo apelido recupera as ligas', async ({ page }) => {
  const erros = vigiarErros(page)
  await page.goto('/')
  await dispensarDicas(page)
  await entrar(page, 'Tião', '4321')
  await abrirCriarLiga(page)
  await page.locator('#nome-liga').fill('Liga do Tião')
  await page.getByRole('button', { name: 'Criar a liga' }).click()
  await expect(page).toHaveURL(/#\/liga\//)
  await page.goto('/#/')
  await page.getByRole('button', { name: /Sair/ }).click()
  await entrar(page, 'tião', '4321')
  await expect(page.getByText('Liga do Tião')).toBeVisible()
  expect(erros).toEqual([])
})
