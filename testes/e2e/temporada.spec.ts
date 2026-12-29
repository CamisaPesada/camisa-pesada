import { expect, test, type Page } from '@playwright/test'
import { abrirCriarLiga, dispensarDicas, entrar, forjarRapido, irAoPronto, passoDoJogo, transmissaoNoAr, vigiarErros } from './ajudantes'

const PASTA = process.env.CAPTURAS_TEMPORADA

async function captura(page: Page, nome: string) {
  if (PASTA) {
    await page.addStyleTag({ content: 'header{position:static!important}' })
    await page.screenshot({ path: `${PASTA}/${nome}.png`, fullPage: true })
  }
}

/** Atalho do teste (modo local): o Mercado acabou e o campeonato comeca (o calendario nasce na hora). */
async function comecarTemporada(page: Page) {
  await page.evaluate(() => {
    const chave = 'camisapesada_local_v2'
    const banco = JSON.parse(localStorage.getItem(chave) ?? '{}')
    const sessao = sessionStorage.getItem('camisapesada_local_sessao')
    const clube = banco.clubes.find((c: { donoId: string | null }) => c.donoId === sessao)
    banco.ligas.find((l: { id: string }) => l.id === clube.ligaId).status = 'temporada'
    localStorage.setItem(chave, JSON.stringify(banco))
  })
  await page.reload()
}

/** Joga ate o Pos-jogo respondendo o que o motor pedir (vestiario e penaltis). */
async function jogarAteOFim(page: Page) {
  const pos = page.getByRole('region', { name: 'Pós-jogo' })
  for (let i = 0; i < 900 && !(await pos.isVisible()); i++) {
    const segundoTempo = page.getByRole('button', { name: /Voltar para o 2º tempo/ })
    if (await segundoTempo.isVisible()) await segundoTempo.click()
    const duelo = page.getByRole('region', { name: 'Duelo de pênalti' })
    if (await duelo.isVisible()) {
      await duelo.getByRole('button', { name: 'Esquerda baixa' }).click()
      await duelo.getByRole('button', { name: /Bater!|Pular!/ }).click()
    }
    await page.waitForTimeout(300)
  }
  await expect(pos).toBeVisible()
  return pos
}

test('temporada: jogo oficial ao vivo vale pontos, a rodada fecha sozinha e a tabela anda', async ({ page }) => {
  test.setTimeout(420_000)
  const erros = vigiarErros(page)
  await page.goto('/')
  await dispensarDicas(page)
  await entrar(page, 'Campeao', '2323')
  await abrirCriarLiga(page)
  // Duracao real do jogo contra a IA: 2 minutos (a mais curta)
  await page.getByRole('group', { name: 'Você contra a IA' }).getByRole('button', { name: '2 min' }).click()
  await page.getByRole('button', { name: 'Criar a liga' }).click()
  await page.getByRole('region', { name: 'Série C' }).getByRole('button', { name: 'Entrar aqui' }).first().click()
  await forjarRapido(page, 'Arena da Rodada')
  await page.getByRole('button', { name: /Ir para a Sede/ }).click()
  await comecarTemporada(page)

  // Card da rodada: o adversario, o mando e os dois jeitos de jogar
  const card = page.getByRole('region', { name: 'Próximo jogo' })
  await expect(card).toContainText('Rodada 1')
  await expect(card).toContainText('Série C • Rodada 1')
  await expect(card).not.toContainText('do calendário')
  await expect(card.getByText(/EM CASA|FORA/)).toBeVisible()
  // Passo a passo do jogo (pedido do dono em 2026-12-29): abre na Escalacao, com a forca do time titular
  // dos dois lados e o "Poupar cansados" sempre a mostra; o Plano diz o Plano A que comeca
  await expect(card.getByRole('group', { name: /^Passo 1 de \d+: Escalação$/ })).toBeVisible()
  await expect(card.getByLabel('Força do time titular')).toContainText(/\d+/)
  await expect(card.getByRole('button', { name: /Poupar cansados/ })).toBeVisible()
  await captura(page, 'passo-escalacao')
  await card.getByRole('button', { name: 'Próximo: Plano' }).click()
  await expect(card.getByRole('group', { name: /: Plano$/ })).toContainText('Plano A')
  await expect(passoDoJogo(card, 'Escalação')).toHaveAccessibleName(/Escalação: pronto/)
  await captura(page, 'passo-plano')

  // Dado do jogo (festa ou churrasco podem sair para mim): o resultado so aparece depois do toque, e o
  // dado nao abre sozinho num pop-up (caminho depois do apito, aprovado pelo dono em 2026-12-29)
  await expect(page.getByRole('dialog', { name: /^(Dado do jogo|Festa da Torcida|Churrasco na Concentração|Carta de estrada)$/ })).toHaveCount(0)
  if (await passoDoJogo(card, 'Dado').count()) await passoDoJogo(card, 'Dado').click()
  const dadoDoJogo = page.getByRole('region', { name: /^(Dado do jogo|Evento: )/ })
  if (await dadoDoJogo.count()) {
    await expect(dadoDoJogo).toHaveAccessibleName('Dado do jogo')
    await expect(dadoDoJogo.getByText(/^d100: \d+/)).toHaveCount(0)
    await expect(dadoDoJogo.getByText(/patrocinar|churrasco\.\.\./i)).toHaveCount(0)
    await captura(page, 'dado-do-jogo-antes')
    await dadoDoJogo.getByRole('button', { name: /Rolar o dado d100/ }).click()
    await expect(dadoDoJogo.getByText(/^d100: \d+/)).toBeVisible()
    // Dado do mestre: sem a tabela das faixas e sem "precisa" (pedido do dono em 2026-12-28)
    await expect(dadoDoJogo.getByText(/Outros números|Carta de estrada:|Precisa/)).toHaveCount(0)
    await captura(page, 'dado-do-jogo')
  }
  await irAoPronto(card)
  await expect(card.getByRole('button', { name: /Deixar o Auxiliar jogar/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Jogar Rodada/ })).toBeVisible()
  await captura(page, 'sede-rodada-1')

  // Tabela de verdade (todos zerados) e os jogos da rodada
  await page.getByRole('tab', { name: '3. Liga & Mapa' }).click()
  await expect(page.getByRole('heading', { name: 'Rodada 1' })).toBeVisible()
  await expect(page.getByText('Nenhum gol ainda. A bola vai rolar!')).toBeVisible()
  // Copas da Carreira: a Copa do Brasil ja sorteada com os 64 clubes e a Libertadores com os 8 grupos
  await page.getByRole('button', { name: 'Copa do Brasil' }).click()
  await expect(page.getByRole('heading', { name: 'Copa do Brasil', exact: true })).toBeVisible()
  await expect(page.getByText('1ª fase • 32 jogos')).toBeVisible()
  await page.getByRole('button', { name: 'Libertadores' }).click()
  await expect(page.getByRole('heading', { name: 'Fase de grupos' })).toBeVisible()
  await expect(page.getByText('Grupo H')).toBeVisible()
  await page.getByRole('button', { name: 'Série C' }).click()
  await page.getByRole('tab', { name: '1. Sede & Time' }).click()

  // Jogo oficial ao vivo
  await irAoPronto(card)
  await card.getByRole('button', { name: /Jogar ao vivo/ }).click()
  await expect(page).toHaveURL(/#\/jogo\//)
  // Selo da competicao no placar (item 40): torneio na cor dele + rodada
  await expect(page.getByLabel('SÉRIE C • Rodada 1').first()).toBeVisible()
  await expect(page.getByText('Vale 3 pontos!')).toBeVisible()
  // Dado unico (pedido do dono em 2026-12-28): a carta de estrada ja saiu no dado do pre-jogo; o apito
  // fica livre na hora, sem outro dado antes
  const apito = page.getByRole('button', { name: /Apito inicial/ })
  await expect(apito).toBeVisible()
  await expect(page.getByRole('button', { name: /Rolar o dado/ })).toHaveCount(0)
  await apito.click()
  await transmissaoNoAr(page, null)
  // Jogo oficial contra a IA: so a pausa e o ritmo da liga (sem 1x, 2x, 4x e Turbo)
  const velocidade = page.getByRole('group', { name: 'Velocidade' })
  await expect(velocidade).toContainText('Liga • 2 min')
  await expect(velocidade.getByRole('button', { name: 'Turbo' })).toHaveCount(0)
  await expect(velocidade.getByRole('button', { name: '2x' })).toHaveCount(0)
  // Fechou a aba no meio do jogo e voltou (pedido do dono em 2026-12-28: "o jogo volta zerado"): a aba
  // nova nao tem o sessionStorage da antiga (aqui so a gravacao sai, para o login do modo local ficar)
  const relogio = page.getByLabel('Relógio', { exact: true })
  const minutoDe = async () => parseInt((await relogio.textContent()) ?? '0', 10)
  await expect.poll(minutoDe, { timeout: 60_000 }).toBeGreaterThanOrEqual(10)
  const minutoAntes = await minutoDe()
  await page.evaluate(() => {
    for (const k of Object.keys(sessionStorage)) if (k.startsWith('camisapesada_jogo_')) sessionStorage.removeItem(k)
  })
  await page.reload()
  await expect(relogio).toBeVisible({ timeout: 30_000 })
  expect(await minutoDe(), 'o jogo voltou do zero').toBeGreaterThanOrEqual(minutoAntes - 2)
  await captura(page, 'jogo-retomado')
  const inicio = Date.now()
  const pos = await jogarAteOFim(page)
  // O jogo dura perto dos 2 minutos escolhidos (o vestiario e os replays somam um pouco no teste)
  const segundos = (Date.now() - inicio) / 1000
  expect(segundos, `jogo de 2 min levou ${segundos.toFixed(0)} s`).toBeGreaterThan(90)
  expect(segundos, `jogo de 2 min levou ${segundos.toFixed(0)} s`).toBeLessThan(200)
  await expect(pos).toContainText('Série C • Rodada 1')
  await expect(pos).toContainText('Resultado gravado')
  // "E agora?" logo abaixo do placar: sozinho na rodada, a Sede fecha a rodada e abre o proximo jogo
  const eAgora = pos.getByRole('region', { name: 'E agora?' })
  await expect(eAgora).toContainText('Você era o único técnico com jogo nesta rodada')
  await expect(eAgora.getByRole('list', { name: 'Etapas da rodada' })).toContainText('Seu jogo')
  await expect(eAgora.getByRole('button', { name: /Ver a tabela/ })).toBeVisible()
  await expect(eAgora.getByRole('button', { name: /Ler a Gazeta/ })).toBeVisible()
  if (PASTA) await eAgora.screenshot({ path: `${PASTA}/e-agora.png`, animations: 'disabled' })
  await captura(page, 'pos-jogo-oficial')

  // Voltando para a Sede, a rodada fecha sozinha (placares da IA, moral e caixa) e a 2 comeca
  await page.getByRole('button', { name: /Voltar para a Sede/ }).first().click()
  await expect(card).toContainText('Rodada 2', { timeout: 20_000 })
  await expect(card).toContainText('Último jogo (Série C • Rodada 1)')
  // Resultado da rodada: a trilha na etapa 3 e o botao que leva ao proximo jogo
  const resultado = page.getByRole('region', { name: 'Resultado da rodada' })
  await expect(resultado.getByRole('list', { name: 'Etapas da rodada' }).locator('[aria-current="step"]')).toContainText('Resultado da rodada')
  if (PASTA) await resultado.screenshot({ path: `${PASTA}/resultado-da-rodada.png`, animations: 'disabled' })
  await resultado.getByRole('button', { name: /Preparar o próximo jogo/ }).click()
  await expect(resultado).toHaveCount(0)
  // Jogo gravado nao abre de novo
  await page.goBack()
  await expect(page.getByText('Este jogo já terminou.').or(page.getByText(/rodada 1; a liga está na rodada 2/))).toBeVisible()
  await page.getByRole('button', { name: 'Voltar para a Sede' }).click()

  // Pre-jogo: ritual da temporada (salva na hora e vale 1 vez por temporada), no passo Ritual
  await passoDoJogo(card, 'Ritual').click()
  await expect(card.getByRole('group', { name: /: Ritual$/ })).toBeVisible()
  const treino = card.getByRole('button', { name: /Treino Secreto/ })
  await treino.click()
  await expect(treino).toHaveAttribute('aria-pressed', 'true')
  await expect(passoDoJogo(card, 'Ritual')).toHaveAccessibleName(/Ritual: pronto/)
  await captura(page, 'passo-ritual')
  // No passo Pronto: o resumo do que vale e o que o olheiro viu
  await irAoPronto(card)
  await expect(card.getByRole('list', { name: 'O que vale no jogo' })).toContainText('Treino Secreto')
  await expect(card.getByText(/O olheiro viu o .* treinando no/)).toBeVisible()
  await captura(page, 'pre-jogo')
  // Viagem (so quando o jogo e fora e longe): mapa de fases com o letreiro; trocar o transporte faz a viagem
  if (await passoDoJogo(card, 'Viagem').count()) await passoDoJogo(card, 'Viagem').click()
  const mapaViagem = card.locator('figure', { hasText: 'RUMO A' })
  if (await mapaViagem.count()) {
    await expect(mapaViagem.getByRole('img', { name: /Rota de .* km de/ })).toBeVisible()
    const onibus = card.getByRole('button', { name: /Ônibus interestadual/ })
    // Quem joga em casa so ve a viagem do rival (sem botoes): o "Ver a viagem" anima igual
    if (await onibus.count()) {
      await onibus.click()
      await expect(onibus).toHaveAttribute('aria-pressed', 'true')
      await expect(mapaViagem).toContainText('ÔNIBUS INTERESTADUAL')
    } else {
      await mapaViagem.getByRole('button', { name: 'Ver a viagem no mapa' }).click()
    }
    await expect(mapaViagem.getByRole('button', { name: 'Ver a viagem no mapa' })).toBeDisabled()
    if (PASTA) await mapaViagem.screenshot({ path: `${PASTA}/viagem-andando.png` })
    await expect(mapaViagem.getByRole('button', { name: 'Ver a viagem no mapa' })).toBeEnabled({ timeout: 6000 })
    if (PASTA) {
      await mapaViagem.locator('xpath=ancestor::section[1]').screenshot({ path: `${PASTA}/viagem.png` })
      await page.setViewportSize({ width: 390, height: 844 })
      await mapaViagem.locator('xpath=ancestor::section[1]').screenshot({ path: `${PASTA}/viagem-celular.png` })
      await page.setViewportSize({ width: 1400, height: 900 })
    }
  }

  // Rodada 2 pelo Auxiliar (sem abrir a partida)
  await irAoPronto(card)
  await card.getByRole('button', { name: /Deixar o Auxiliar jogar/ }).click()
  await card.getByRole('button', { name: 'Pode jogar' }).click()
  // A rodada 3 e de copa (Recopa) e, sem jogo de tecnico, fecha sozinha logo depois: o card pode pular
  // direto para a 4 (esperar so a 3 dependia do tempo e falhava as vezes)
  await expect(card).toContainText(/Série C • Rodada 3/, { timeout: 40_000 })
  await passoDoJogo(card, 'Ritual').click()
  await expect(card.getByRole('button', { name: /Treino Secreto/ })).toContainText('Já usado nesta temporada')
  await captura(page, 'sede-rodada-3')

  // A tabela anda: todos da Serie C com 2 jogos e a rodada 2 com placares
  await page.getByRole('tab', { name: '3. Liga & Mapa' }).click()
  await expect(page.getByRole('heading', { name: 'Rodada 2' })).toBeVisible()
  const linhas = page.locator('table.tabela-pixel tbody tr')
  await expect(linhas).toHaveCount(24)
  await expect(linhas.first().locator('td').nth(3)).toHaveText('2')
  await expect(page.getByText('Nenhum gol ainda. A bola vai rolar!')).toHaveCount(0)
  await captura(page, 'tabela')
  // Barra da Sede numa linha so no computador (pedido do dono em 2026-12-29: sem o "?" do Manual)
  const barra = page.locator('header').first()
  const topoDivisao = (await barra.getByText('Série C', { exact: true }).boundingBox())!.y
  const topoMenu = (await barra.getByRole('button', { name: 'Menu do clube' }).boundingBox())!.y
  expect(Math.abs(topoDivisao - topoMenu)).toBeLessThan(12)
  if (PASTA) await barra.screenshot({ path: `${PASTA}/barra.png` })
  // Ficha do clube (item 38): tocar no nome de um clube da IA na tabela abre a ficha com o elenco
  await linhas.locator('td:nth-child(2) button:not(.text-ouro):not(.text-celeste)').first().click()
  const ficha = page.getByRole('dialog', { name: /Ficha do clube/ })
  await expect(ficha).toBeVisible()
  await expect(ficha.getByText('Clube da IA')).toBeVisible()
  await expect(ficha.getByText(/Últimos jogos/)).toBeVisible()
  await expect(ficha.getByText(/Traços escondidos: só o Olheiro vê/)).toBeVisible()
  expect(await ficha.locator('tbody tr').count()).toBeGreaterThanOrEqual(18)
  if (PASTA) await ficha.screenshot({ path: `${PASTA}/ficha-do-clube.png` })
  // Tocar num jogador abre a ficha dele (numeros por competicao e os atributos) e volta ao elenco
  await ficha.locator('tbody tr').first().getByRole('button').click()
  const fichaJogador = page.getByRole('dialog', { name: /Ficha de / })
  await expect(fichaJogador.getByText('Jogos na temporada')).toBeVisible()
  await expect(fichaJogador.getByText('Por competição')).toBeVisible()
  await expect(fichaJogador.getByRole('list', { name: 'Atributos principais da função' })).toBeVisible()
  if (PASTA) await fichaJogador.screenshot({ path: `${PASTA}/ficha-do-jogador.png` })
  await fichaJogador.getByRole('button', { name: /Voltar ao elenco/ }).click()
  await expect(page.getByRole('dialog', { name: /Ficha do clube/ })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(ficha).toHaveCount(0)
  // Artilharia por competicao com as abas de assistencias e cartoes (item 41); o artilheiro abre a ficha dele
  const numeros = page.getByRole('group', { name: 'Números da competição' })
  await numeros.getByRole('button', { name: 'Assistências' }).click()
  await expect(page.getByRole('heading', { name: /Assistências — Série C/ })).toBeVisible()
  await numeros.getByRole('button', { name: 'Cartões' }).click()
  await expect(page.getByRole('heading', { name: /Cartões — Série C/ })).toBeVisible()
  await numeros.getByRole('button', { name: 'Gols' }).click()
  await page.getByRole('heading', { name: /Artilharia — Série C/ }).locator('xpath=ancestor::section[1]').locator('ol button').first().click()
  await expect(page.getByRole('dialog', { name: /Ficha de / }).getByText('Jogos na temporada')).toBeVisible()
  await page.keyboard.press('Escape')
  const mapaLiga = page.getByRole('img', { name: /Sedes dos clubes da Série C/ })
  await expect(mapaLiga).toBeVisible()
  // Tocar num marcador mostra qual e o clube (e tocar de novo fecha)
  const secaoMapa = mapaLiga.locator('xpath=ancestor::section[1]')
  // O ultimo marcador e o de cima de todos: o do proprio tecnico
  await secaoMapa.getByRole('button', { pressed: false }).last().click()
  await expect(secaoMapa.getByRole('status')).toContainText('O seu clube')
  if (PASTA) {
    await secaoMapa.screenshot({ path: `${PASTA}/mapa-liga.png` })
    await page.setViewportSize({ width: 390, height: 844 })
    await secaoMapa.screenshot({ path: `${PASTA}/mapa-liga-celular.png` })
    await page.setViewportSize({ width: 1400, height: 900 })
  }
  expect(erros).toEqual([])
})

test('Sala da Rodada: com dois técnicos, a rodada só começa com todos prontos (ou o criador começa sem quem falta)', async ({ page }) => {
  test.setTimeout(180_000)
  const erros = vigiarErros(page)
  await page.goto('/')
  await dispensarDicas(page)
  await entrar(page, 'Anfitriao', '2323')
  await abrirCriarLiga(page)
  await page.getByRole('button', { name: 'Criar a liga' }).click()
  await page.getByRole('region', { name: 'Série C' }).getByRole('button', { name: 'Entrar aqui' }).first().click()
  await forjarRapido(page, 'Arena da Sala')
  await page.getByRole('button', { name: /Ir para a Sede/ }).click()
  // Atalho do teste: um amigo assume outro clube da Serie C (sumiu: nunca clica em pronto)
  await page.evaluate(() => {
    const chave = 'camisapesada_local_v2'
    const banco = JSON.parse(localStorage.getItem(chave) ?? '{}')
    const sessao = sessionStorage.getItem('camisapesada_local_sessao')
    const meu = banco.clubes.find((c: { donoId: string | null }) => c.donoId === sessao)
    const amigo = banco.clubes.find((c: { ligaId: string; divisao: string; donoId: string | null }) => c.ligaId === meu.ligaId && c.divisao === 'C' && !c.donoId)
    Object.assign(amigo, { donoId: 'amigo-sumido', donoApelido: 'Sumido', ehIa: false })
    localStorage.setItem(chave, JSON.stringify(banco))
  })
  await comecarTemporada(page)

  const card = page.getByRole('region', { name: 'Próximo jogo' })
  const sala = card.getByRole('region', { name: 'Sala da Rodada' })
  await irAoPronto(card)
  await expect(sala).toContainText('Sala da Rodada 1')
  await expect(sala).toContainText('Esperando 2 técnicos')
  await expect(card.getByRole('button', { name: /Jogar ao vivo/ })).toHaveCount(0)
  await sala.getByRole('button', { name: 'Estou pronto' }).click()
  await expect(sala).toContainText('Esperando 1 técnico')
  const semQuemFalta = sala.getByRole('button', { name: /Começar sem quem falta/ })
  await expect(semQuemFalta).toBeDisabled()
  await captura(page, 'sala-da-rodada')

  // Resenha ao vivo: a reacao aparece na hora para quem mandou e a frase do amigo chega pelo canal da mesa
  await page.getByRole('button', { name: /Resenha: mandar/ }).click()
  const paleta = page.getByRole('dialog', { name: 'Mandar resenha' })
  await paleta.getByRole('button', { name: 'Kkkkk' }).click()
  const baloes = page.getByRole('list', { name: 'Resenha dos técnicos' })
  await expect(baloes).toContainText('Você')
  // Esperando para mandar de novo (sem enxurrada)
  await expect(paleta.getByRole('button', { name: 'Joia' })).toBeDisabled()
  const mesa = await page.evaluate(() => {
    const banco = JSON.parse(localStorage.getItem('camisapesada_local_v2') ?? '{}')
    const amigo = banco.clubes.find((c: { donoId: string | null }) => c.donoId === 'amigo-sumido')
    return { ligaId: amigo.ligaId as string, amigoId: amigo.id as string }
  })
  await page.evaluate(({ ligaId, amigoId }) => {
    const canal = new BroadcastChannel(`camisapesada_local_mesa_${ligaId}`)
    // Fora da lista (texto livre) e clube que nao e do perfil: ninguem ve
    canal.postMessage({ v: 1, tipo: 'frase', id: 'xingamento', clubeId: amigoId, perfilId: 'amigo-sumido' })
    canal.postMessage({ v: 1, tipo: 'frase', id: 'ole', clubeId: amigoId, perfilId: 'impostor' })
    canal.postMessage({ v: 1, tipo: 'frase', id: 'fregues', clubeId: amigoId, perfilId: 'amigo-sumido' })
    canal.close()
  }, mesa)
  await expect(baloes).toContainText('Freguês!')
  await expect(baloes).not.toContainText('Olé!')
  if (PASTA) {
    await page.screenshot({ path: `${PASTA}/resenha-tela.png` })
    // Conferencia no celular (largura do iPhone 13)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.screenshot({ path: `${PASTA}/resenha-celular.png` })
    await page.setViewportSize({ width: 1400, height: 900 })
  }
  await page.keyboard.press('Escape')
  await expect(paleta).toHaveCount(0)

  // Plantao da rodada: o gol do jogo de um amigo vira noticia para quem nao esta nele (se o amigo
  // joga contra mim nesta rodada, outro amigo entra so para o Plantao)
  const jogo = await page.evaluate(() => {
    const chave = 'camisapesada_local_v2'
    type C = { id: string; ligaId: string; divisao: string; donoId: string | null }
    type J = { id: string; ligaId: string; rodada: number; mandanteId: string; visitanteId: string }
    const banco = JSON.parse(localStorage.getItem(chave) ?? '{}') as { clubes: C[]; partidas: J[] }
    const sessao = sessionStorage.getItem('camisapesada_local_sessao')
    const meu = banco.clubes.find((c) => c.donoId === sessao)!
    const daRodada = banco.partidas.filter((p) => p.ligaId === meu.ligaId && p.rodada === 1 && p.mandanteId !== meu.id && p.visitanteId !== meu.id)
    const doAmigo = daRodada.find((p) => banco.clubes.some((c) => c.donoId === 'amigo-sumido' && (c.id === p.mandanteId || c.id === p.visitanteId)))
    if (doAmigo) return { id: doAmigo.id, perfil: 'amigo-sumido', lado: banco.clubes.find((c) => c.id === doAmigo.mandanteId)?.donoId === 'amigo-sumido' ? 0 : 1, recarregar: false }
    const outro = daRodada.find((p) => banco.clubes.find((c) => c.id === p.mandanteId)?.divisao === 'C')!
    Object.assign(banco.clubes.find((c) => c.id === outro.mandanteId)!, { donoId: 'amigo-plantao', donoApelido: 'Plantonista', ehIa: false })
    localStorage.setItem(chave, JSON.stringify(banco))
    return { id: outro.id, perfil: 'amigo-plantao', lado: 0, recarregar: true }
  })
  if (jogo.recarregar) await page.reload()
  const plantao = page.getByRole('status').filter({ hasText: 'Plantão' })
  // Depois do F5 a Sede so ouve a mesa quando termina de carregar: manda de novo ate chegar (o gol repetido
  // nao vira outra noticia)
  await expect(async () => {
    await page.evaluate(({ ligaId, jogo }) => {
      const canal = new BroadcastChannel(`camisapesada_local_mesa_${ligaId}`)
      canal.postMessage({ v: 1, tipo: 'gol', partidaId: jogo.id, placar: jogo.lado === 0 ? [1, 0] : [0, 1], lado: jogo.lado, minuto: 23, jogadorId: null, perfilId: jogo.perfil })
      canal.close()
    }, { ligaId: mesa.ligaId, jogo })
    await expect(plantao).toContainText("Plantão • 23'", { timeout: 1_500 })
  }).toPass({ timeout: 15_000 })
  await expect(plantao).toContainText('GOL do')
  if (PASTA) await page.screenshot({ path: `${PASTA}/plantao-tela.png`, animations: 'disabled' })

  // A tela do jogo tambem espera a sala
  await page.getByRole('button', { name: /Jogar Rodada/ }).click()
  await expect(page.getByRole('region', { name: 'Sala da Rodada' })).toBeVisible()
  await page.getByRole('button', { name: 'Voltar para a Sede' }).click()

  // Passou 1 minuto (atalho do teste: a sala abriu ha 2 minutos)
  await page.evaluate(() => {
    const chave = 'camisapesada_local_v2'
    const banco = JSON.parse(localStorage.getItem(chave) ?? '{}')
    for (const s of banco.salasRodada) s.abertaEm -= 120_000
    localStorage.setItem(chave, JSON.stringify(banco))
  })
  await page.reload()
  await expect(semQuemFalta).toBeEnabled()
  await semQuemFalta.click()
  await expect(page.getByText('A rodada 1 começa em')).toBeVisible()
  await expect(card.getByRole('button', { name: /Jogar ao vivo/ })).toBeVisible({ timeout: 10_000 })
  await expect(card.getByRole('region', { name: 'Sala da Rodada' })).toHaveCount(0)

  // Caminho depois do apito (aprovado pelo dono em 2026-12-29): o meu jogo acabou e o do amigo nao, entao o
  // card mostra a rodada em 4 etapas, os jogos de tecnico com o placar ao vivo e o proximo jogo trancado
  const contraMim = await page.evaluate(() => {
    type C = { id: string; donoId: string | null }
    type J = { ligaId: string; rodada: number; mandanteId: string; visitanteId: string }
    const banco = JSON.parse(localStorage.getItem('camisapesada_local_v2') ?? '{}') as { clubes: C[]; partidas: J[] }
    const meu = banco.clubes.find((c) => c.donoId === sessionStorage.getItem('camisapesada_local_sessao'))!
    const amigo = banco.clubes.find((c) => c.donoId === 'amigo-sumido')!
    return banco.partidas.some((p) => p.rodada === 1 && [p.mandanteId, p.visitanteId].includes(meu.id) && [p.mandanteId, p.visitanteId].includes(amigo.id))
  })
  await card.getByRole('button', { name: /Deixar o Auxiliar jogar/ }).click()
  await card.getByRole('button', { name: 'Pode jogar' }).click()
  if (!contraMim) {
    const andamento = card.locator('[data-teste="rodada-em-andamento"]')
    await expect(andamento).toContainText('Rodada 1 em andamento', { timeout: 20_000 })
    const etapas = andamento.getByRole('list', { name: 'Etapas da rodada' })
    await expect(etapas).toContainText(/Seu jogo: \d+ x \d+/)
    await expect(etapas.locator('[aria-current="step"]')).toContainText('Amigos jogando')
    await expect(andamento).toContainText('você não precisa clicar em nada')
    const jogos = andamento.getByRole('list', { name: 'Jogos de técnico da rodada' })
    await expect(jogos).toContainText('o seu')
    await expect(jogos).toContainText('jogos da IA')
    // Nome comprido do tecnico (pedido do dono em 2026-12-29): o selo corta com "..." e nada sai da caixa nem cobre o escudo
    await jogos.locator('li .truncate').first().evaluate((el) => (el.textContent = 'MORANGO SEM PESCOCO DO CERRADO'))
    const vazando = await jogos.locator('li').evaluateAll((lis) => lis.filter((li) => li.scrollWidth > li.clientWidth + 1).length)
    expect(vazando).toBe(0)
    if (process.env.CAPTURAS_TEMPORADA) await jogos.screenshot({ path: `${process.env.CAPTURAS_TEMPORADA}/jogos-nome-longo.png` })
    await expect(card.getByLabel('Próximo jogo (trancado)')).toContainText('Abre quando Série C • Rodada 1 fechar')
    await expect(andamento.getByRole('button', { name: 'Prancheta', exact: true })).toBeVisible()
    // O gol do amigo chega pelo canal da mesa e o placar dele anda na hora
    const doAmigo = await page.evaluate(() => {
      type C = { id: string; donoId: string | null }
      type J = { id: string; rodada: number; mandanteId: string; visitanteId: string }
      const banco = JSON.parse(localStorage.getItem('camisapesada_local_v2') ?? '{}') as { clubes: C[]; partidas: J[] }
      const amigo = banco.clubes.find((c) => c.donoId === 'amigo-sumido')!
      const p = banco.partidas.find((j) => j.rodada === 1 && (j.mandanteId === amigo.id || j.visitanteId === amigo.id))!
      return { id: p.id, lado: p.mandanteId === amigo.id ? 0 : 1 }
    })
    await page.evaluate(({ ligaId, jogo }) => {
      const canal = new BroadcastChannel(`camisapesada_local_mesa_${ligaId}`)
      canal.postMessage({ v: 1, tipo: 'gol', partidaId: jogo.id, placar: jogo.lado === 0 ? [1, 0] : [0, 1], lado: jogo.lado, minuto: 31, jogadorId: null, perfilId: 'amigo-sumido' })
      canal.close()
    }, { ligaId: mesa.ligaId, jogo: doAmigo })
    await expect(jogos).toContainText("ao vivo • gol aos 31'")
    await expect(jogos).toContainText(doAmigo.lado === 0 ? ' 1 x 0 ' : ' 0 x 1 ')
    if (PASTA) await card.screenshot({ path: `${PASTA}/rodada-em-andamento.png`, animations: 'disabled' })
  }
  expect(erros).toEqual([])
})
