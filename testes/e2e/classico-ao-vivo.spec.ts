import { expect, test, type Page } from '@playwright/test'
import { abrirCriarLiga, dispensarDicas, entrar, forjarRapido, irAoPronto, vigiarErros } from './ajudantes'

// Classico ao vivo entre dois amigos, com as duas telas abertas ao mesmo tempo (modo local: o banco
// e o localStorage e o aviso rapido entre as telas e o BroadcastChannel). Confere a sincronia "um lance
// a frente" (2026-12-29): o jogo anda junto, a ordem dada no meio do lance vale no lance seguinte e as
// duas telas terminam com o mesmo placar.

const CHAVE = 'camisapesada_local_v2'

/** A liga sai do Mercado e o campeonato comeca (o calendario nasce na proxima leitura). */
async function comecarTemporada(page: Page) {
  await page.evaluate((chave) => {
    const banco = JSON.parse(localStorage.getItem(chave) ?? '{}')
    const sessao = sessionStorage.getItem('camisapesada_local_sessao')
    const clube = banco.clubes.find((c: { donoId: string | null }) => c.donoId === sessao)
    banco.ligas.find((l: { id: string }) => l.id === clube.ligaId).status = 'temporada'
    localStorage.setItem(chave, JSON.stringify(banco))
  }, CHAVE)
  await page.reload()
}

/** Atalho do teste: na rodada 1 os dois amigos se enfrentam (troca os adversarios no calendario). */
async function marcarClassico(page: Page) {
  await page.evaluate((chave) => {
    type P = { id: string; ligaId: string; rodada: number; temporada: number; mandanteId: string; visitanteId: string }
    const banco = JSON.parse(localStorage.getItem(chave) ?? '{}')
    const donos = banco.clubes.filter((c: { donoId: string | null }) => c.donoId)
    const [a, b] = donos.map((c: { id: string }) => c.id) as [string, string]
    const ligaId = donos[0].ligaId as string
    const daRodada = (banco.partidas as P[]).filter((p) => p.ligaId === ligaId && p.rodada === 1 && p.temporada === 1)
    const jogoDe = (id: string) => daRodada.find((p) => p.mandanteId === id || p.visitanteId === id)!
    const pa = jogoDe(a)
    const pb = jogoDe(b)
    if (pa === pb) return
    const rivalA = pa.mandanteId === a ? 'visitanteId' : 'mandanteId'
    const ladoB = pb.mandanteId === b ? 'mandanteId' : 'visitanteId'
    const x = pa[rivalA]
    pa[rivalA] = b
    pb[ladoB] = x
    localStorage.setItem(chave, JSON.stringify(banco))
  }, CHAVE)
}

/** Joga ate o Pos-jogo respondendo o que o jogo pedir; mede quanto tempo a tela ficou esperando o outro. */
async function jogar(page: Page, medida: { amostras: number; esperando: number }) {
  const pos = page.getByRole('region', { name: 'Pós-jogo' })
  const espera = page.getByText(/Sincronizando com o técnico do/)
  for (let i = 0; i < 2400 && !(await pos.isVisible()); i++) {
    const segundoTempo = page.getByRole('button', { name: /Voltar para o 2º tempo/ })
    if (await segundoTempo.isVisible()) await segundoTempo.click()
    const duelo = page.getByRole('region', { name: 'Duelo de pênalti' })
    if (await duelo.isVisible()) {
      await duelo.getByRole('button', { name: 'Esquerda baixa' }).click()
      await duelo.getByRole('button', { name: /Bater!|Pular!/ }).click()
    }
    medida.amostras++
    if (await espera.isVisible()) medida.esperando++
    await page.waitForTimeout(250)
  }
  await expect(pos).toBeVisible()
  return pos
}

test('classico ao vivo: as duas telas andam juntas um lance a frente e terminam com o mesmo placar', async ({ context }) => {
  test.setTimeout(600_000)
  const ana = await context.newPage()
  const errosAna = vigiarErros(ana, 'Ana')
  await ana.goto('/')
  await dispensarDicas(ana)
  await entrar(ana, 'Ana', '1111')
  await abrirCriarLiga(ana)
  // O jogo entre amigos mais curto (4 min de relogio)
  await ana.getByRole('group', { name: 'Amigo contra amigo' }).getByRole('button', { name: '4 min' }).click()
  await ana.getByRole('button', { name: 'Criar a liga' }).click()
  await expect(ana).toHaveURL(/#\/liga\//)
  const codigo = (await ana.locator('header button span.titulo-pixel').first().textContent())?.trim() ?? ''
  await ana.getByRole('region', { name: 'Série C' }).getByRole('button', { name: 'Entrar aqui' }).first().click()
  await forjarRapido(ana, 'Arena da Ana')

  const bia = await context.newPage()
  const errosBia = vigiarErros(bia, 'Bia')
  await bia.goto('/')
  await entrar(bia, 'Bia', '2222')
  await bia.locator('#codigo').fill(codigo)
  await bia.getByRole('button', { name: 'Entrar na liga pelo código' }).click()
  await expect(bia).toHaveURL(/#\/liga\//)
  await bia.getByRole('region', { name: 'Série C' }).getByRole('button', { name: 'Entrar aqui' }).first().click()
  await forjarRapido(bia, 'Alçapão da Bia')

  await ana.getByRole('button', { name: /Ir para a Sede/ }).click()
  await comecarTemporada(ana)
  await expect(ana.getByRole('region', { name: 'Próximo jogo' })).toContainText('Rodada 1')
  await marcarClassico(ana)
  await ana.reload()
  await bia.getByRole('button', { name: /Ir para a Sede/ }).click()

  // Sala da Rodada: os dois clicam em "Estou pronto" e entram em campo
  for (const p of [ana, bia]) {
    const card = p.getByRole('region', { name: 'Próximo jogo' })
    await expect(card).toContainText('Rodada 1')
    await irAoPronto(card)
    await card.getByRole('button', { name: 'Estou pronto' }).click()
  }
  for (const p of [ana, bia]) {
    const card = p.getByRole('region', { name: 'Próximo jogo' })
    await card.getByRole('button', { name: /Entrar em campo/ }).click({ timeout: 30_000 })
    await expect(p).toHaveURL(/#\/jogo\//)
  }
  for (const p of [ana, bia]) await p.getByRole('button', { name: /Apito inicial/ }).click()
  for (const p of [ana, bia]) await expect(p.getByLabel('Relógio', { exact: true })).toBeVisible()

  // No meio de um lance a Ana manda o time ao ataque: vale no lance seguinte, igual nas duas telas
  const relogio = ana.getByLabel('Relógio', { exact: true })
  await expect.poll(async () => parseInt((await relogio.textContent()) ?? '0', 10), { timeout: 90_000 }).toBeGreaterThanOrEqual(6)
  await ana.getByRole('tab', { name: 'Em campo' }).click()
  await ana.getByRole('group', { name: 'Postura ao vivo' }).getByRole('button', { name: 'Ofensivo' }).click()
  await expect(ana.getByText('Sua ordem vale no próximo lance.')).toBeVisible()
  await expect(ana.getByRole('group', { name: 'Postura ao vivo' }).getByRole('button', { name: 'Ofensivo' })).toHaveAttribute('aria-pressed', 'true', { timeout: 60_000 })

  const medidaAna = { amostras: 0, esperando: 0 }
  const medidaBia = { amostras: 0, esperando: 0 }
  const [posAna, posBia] = await Promise.all([jogar(ana, medidaAna), jogar(bia, medidaBia)])
  const placar = async (p: Page) => (await p.getByLabel('Placar final').textContent())?.replace(/\s+/g, ' ').trim()
  expect(await placar(ana)).toBe(await placar(bia))
  await expect(posAna).toContainText('Resultado gravado', { timeout: 30_000 })
  await expect(posBia).toContainText('Resultado gravado', { timeout: 30_000 })
  // Sem rede de verdade a espera quase nao aparece (no banco de verdade e a troca durante a animacao)
  console.log(`esperando o outro: Ana ${medidaAna.esperando}/${medidaAna.amostras}, Bia ${medidaBia.esperando}/${medidaBia.amostras}`)
  expect(medidaAna.esperando / medidaAna.amostras).toBeLessThan(0.1)
  expect(medidaBia.esperando / medidaBia.amostras).toBeLessThan(0.1)
  expect(errosAna).toEqual([])
  expect(errosBia).toEqual([])
})
