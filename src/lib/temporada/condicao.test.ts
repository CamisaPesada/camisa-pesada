import { describe, expect, it } from 'vitest'
import { jogadorParaPartida, montarTime, titularesDaPrancheta, PRANCHETA_PADRAO } from '../motor/amistoso'
import { simularPartida } from '../motor/partida'
import { aplicarCondicaoDaRodada, CONDICAO_INICIAL, condicaoDepoisDaRodada, condicaoNaCompeticao, condicaoDoMotor, condicaoDoRapido, condicaoValida, GASTO_RAPIDO, gastoNoJogoRapido, motivoFora, REGRAS_CONDICAO, rodadasDeLesao } from './condicao'
import { trocasParaPoupar } from '../motor/escalacao'
import { timeDeTeste } from '../motor/paraTestes'
import { contextoDoAmistoso } from '../motor/amistoso'
import type { Clube, Jogador, Posicao, Uniforme } from '../../tipos/dominio'

const kit = (c0: string): Uniforme => ({ padrao: 'liso', cores: [c0, '#f4f4f4', '#1a1c2c'], gola: 'redonda', manga: 'curta', patrocinio: '', calcao: 0, meiao: 0 }) as unknown as Uniforme
function clubeDeTeste(id: string): Clube {
  return { id, nome: `Clube ${id}`, sigla: id.toUpperCase().padEnd(3, 'X'), estado: 'SP', estadio: { arquibancada: 2, gramado: 3, ct: 1, iluminacao: 3 }, moral: 70, entrosamento: 50, arquetipo: null, uniformeTitular: kit(id === 'c1' ? '#b13e53' : '#3b5dc9'), uniformeReserva: kit('#f4f4f4') } as unknown as Clube
}
const POSICOES: Posicao[] = ['GOL', 'GOL', 'ZAG', 'ZAG', 'ZAG', 'ZAG', 'LAT', 'LAT', 'LAT', 'VOL', 'VOL', 'VOL', 'MEI', 'MEI', 'MEI', 'ATA', 'ATA', 'ATA', 'ATA', 'MEI']
function elencoDeTeste(clubeId: string): Jogador[] {
  return POSICOES.map((posicao, i) => ({ id: `${clubeId}-j${i}`, ligaId: 'l', clubeId, nome: `Jogador ${i}`, posicao, overall: 60 + (i % 7), potencial: 70, idade: 25, tracos: [], realId: null }) as unknown as Jogador)
}

describe('condicao entre as rodadas', () => {
  it('recupera energia pelo CT & DM', () => {
    const jogou = { id: 'a', energia: 50, amarelos: 0, vermelho: false, lesao: 0 }
    expect(condicaoDepoisDaRodada(CONDICAO_INICIAL, jogou, true, 1, null).energia).toBe(85)
    expect(condicaoDepoisDaRodada(CONDICAO_INICIAL, jogou, true, 5, null).energia).toBe(100)
    expect(condicaoDepoisDaRodada({ ...CONDICAO_INICIAL, energia: 40 }, null, true, 3, null).energia).toBe(82)
  })

  it('3 amarelos suspendem 1 jogo e o vermelho tambem', () => {
    const pendurado = { ...CONDICAO_INICIAL, amarelosAcumulados: 2 }
    const depois = condicaoDepoisDaRodada(pendurado, { id: 'a', energia: 70, amarelos: 1, vermelho: false, lesao: 0 }, true, 1, null)
    expect(depois).toMatchObject({ suspensoRodadas: 1, amarelosAcumulados: 0 })
    const expulso = condicaoDepoisDaRodada(pendurado, { id: 'a', energia: 70, amarelos: 0, vermelho: true, lesao: 0 }, true, 1, null)
    expect(expulso).toMatchObject({ suspensoRodadas: 1, amarelosAcumulados: 2 })
    // Cumpre no jogo seguinte do clube (rodada sem jogo nao conta)
    expect(condicaoDepoisDaRodada(expulso, null, false, 1, null).suspensoRodadas).toBe(1)
    expect(condicaoDepoisDaRodada(expulso, null, true, 1, null).suspensoRodadas).toBe(0)
  })

  it('lesao: CT & DM corta rodadas e o Paizao recupera as leves antes', () => {
    expect(rodadasDeLesao(6, 1, null)).toBe(6)
    expect(rodadasDeLesao(6, 3, null)).toBe(5)
    expect(rodadasDeLesao(6, 5, null)).toBe(4)
    expect(rodadasDeLesao(1, 5, null)).toBe(1)
    expect(rodadasDeLesao(2, 1, 'paizao')).toBe(1)
    expect(rodadasDeLesao(1, 1, 'paizao')).toBe(0)
    expect(rodadasDeLesao(5, 1, 'paizao')).toBe(5)
    const machucado = condicaoDepoisDaRodada(CONDICAO_INICIAL, { id: 'a', energia: 60, amarelos: 0, vermelho: false, lesao: 3 }, true, 1, null)
    expect(machucado.lesaoRodadas).toBe(3)
    expect(condicaoDepoisDaRodada(machucado, null, false, 1, null).lesaoRodadas).toBe(2)
    expect(motivoFora(machucado)).toMatch(/Lesionado/)
    expect(motivoFora(CONDICAO_INICIAL)).toBeNull()
  })

  it('confere a forma do registro', () => {
    expect(condicaoValida([{ id: 'x', energia: 50, amarelos: 1, vermelho: false, lesao: 0 }])).toBe(true)
    expect(condicaoValida([{ id: 'x', energia: 150, amarelos: 1, vermelho: false, lesao: 0 }])).toBe(false)
    expect(condicaoValida([{ id: 'x', energia: 50, amarelos: 3, vermelho: false, lesao: 0 }])).toBe(false)
    expect(condicaoValida('nada')).toBe(false)
  })

  it('o jogo de verdade gera a condicao e a rodada aplica so nos jogadores dos dois clubes', () => {
    const casa = clubeDeTeste('c1')
    const fora = clubeDeTeste('c2')
    const jogadores = [...elencoDeTeste('c1'), ...elencoDeTeste('c2')]
    const fichas = new Map()
    const times = [casa, fora].map((c) =>
      montarTime(c, jogadores.filter((j) => j.clubeId === c.id).map((j) => jogadorParaPartida(j, fichas, 'oficial')), { prancheta: null, controle: 'ia', forcaRival: 60, uniforme: c.uniformeTitular }),
    ) as [ReturnType<typeof montarTime>, ReturnType<typeof montarTime>]
    const r = simularPartida(times, contextoDoAmistoso(99, casa, false))
    const condicao = condicaoDoMotor(r)
    expect(condicaoValida(condicao)).toBe(true)
    // Os 22 titulares estao na lista e terminam cansados
    expect(condicao.length).toBeGreaterThanOrEqual(22)
    const mediaEnergia = condicao.reduce((s, c) => s + c.energia, 0) / condicao.length
    expect(mediaEnergia).toBeLessThan(95)
    aplicarCondicaoDaRodada(jogadores, [casa, fora], [{ mandanteId: 'c1', visitanteId: 'c2', condicao: [...condicao, { id: 'base-c1-GOL-1', energia: 0, amarelos: 0, vermelho: false, lesao: 9 }] }])
    for (const c of condicao) {
      const j = jogadores.find((x) => x.id === c.id)
      if (!j) continue
      expect(j.energia).toBe(Math.min(100, c.energia + 35))
    }
  })

  it('cartoes por competicao (item 41): o amarelo da copa nao suspende na Serie e cada suspensao anda so na sua competicao', () => {
    const jogadores = elencoDeTeste('c1')
    const j = jogadores[5]
    Object.assign(j, { amarelosAcumulados: 2, cartoesCopas: { CB: { amarelos: 2, suspenso: 0 } } })
    const amarelo = { id: j.id, energia: 60, amarelos: 1, vermelho: false, lesao: 0 }
    aplicarCondicaoDaRodada(jogadores, [clubeDeTeste('c1'), clubeDeTeste('c2')], [{ mandanteId: 'c1', visitanteId: 'c2', divisao: 'CB', condicao: [amarelo] }])
    expect(j.cartoesCopas?.CB).toEqual({ amarelos: 0, suspenso: 1 })
    expect(j.amarelosAcumulados).toBe(2)
    expect(j.suspensoRodadas ?? 0).toBe(0)
    expect(j.energia).toBe(95)
    // Na Serie ele joga; na Copa do Brasil esta fora
    expect(condicaoNaCompeticao(j, 'C').suspensoRodadas).toBe(0)
    expect(motivoFora(condicaoNaCompeticao(j, 'CB'))).toBe('Suspenso: cumpre 1 jogo')
    expect(jogadorParaPartida(j, new Map(), 'oficial', 'C').indisponivel).toBeUndefined()
    expect(jogadorParaPartida(j, new Map(), 'oficial', 'CB').indisponivel).toBe(true)
    // Rodada da Serie sem ele: a suspensao da copa nao anda
    aplicarCondicaoDaRodada(jogadores, [clubeDeTeste('c1'), clubeDeTeste('c2')], [{ mandanteId: 'c1', visitanteId: 'c2', divisao: 'C', condicao: [] }])
    expect(j.cartoesCopas?.CB).toEqual({ amarelos: 0, suspenso: 1 })
    // Jogo da copa sem ele: cumpriu
    aplicarCondicaoDaRodada(jogadores, [clubeDeTeste('c1'), clubeDeTeste('c2')], [{ mandanteId: 'c1', visitanteId: 'c2', divisao: 'CB', condicao: [] }])
    expect(j.cartoesCopas?.CB).toEqual({ amarelos: 0, suspenso: 0 })
    // Liga sem copas: o 3o amarelo na Serie suspende como antes
    aplicarCondicaoDaRodada(jogadores, [clubeDeTeste('c1'), clubeDeTeste('c2')], [{ mandanteId: 'c1', visitanteId: 'c2', divisao: 'C', condicao: [amarelo] }])
    expect(j.suspensoRodadas).toBe(1)
    expect(j.amarelosAcumulados).toBe(0)
  })

  it('lesionado e suspenso ficam fora do jogo oficial; a vaga da Prancheta vai para o melhor disponivel', () => {
    const jogadores = elencoDeTeste('c1')
    const fichas = new Map()
    const elenco = jogadores.map((j) => jogadorParaPartida(j, fichas, 'oficial'))
    const { titulares } = titularesDaPrancheta(elenco, PRANCHETA_PADRAO)
    const salvos = titulares.map((t) => t.id)
    const fora = jogadores.find((j) => j.id === salvos[5])
    if (!fora) throw new Error('sem titular')
    fora.lesaoRodadas = 2
    const depois = titularesDaPrancheta(
      jogadores.map((j) => jogadorParaPartida(j, fichas, 'oficial')),
      { ...PRANCHETA_PADRAO, titulares: salvos },
    )
    expect(depois.titulares.map((t) => t.id)).not.toContain(fora.id)
    expect(depois.titulares).toHaveLength(11)
    // Os outros 10 continuam nas vagas que o tecnico escolheu
    expect(depois.titulares.filter((t, i) => t.id === salvos[i])).toHaveLength(10)
    // No amistoso a suspensao nao vale, a lesao sim
    fora.lesaoRodadas = 0
    fora.suspensoRodadas = 1
    expect(jogadorParaPartida(fora, fichas, 'amistoso').indisponivel).toBeUndefined()
    expect(jogadorParaPartida(fora, fichas, 'oficial').indisponivel).toBe(true)
  })
})

describe('cansaco do IA x IA e poupar cansados (revisao de 2026-12-25)', () => {
  it('a formula rapida gasta a energia medida no motor: goleiro pouco, linha pela Resistencia', () => {
    const base = timeDeTeste('RAP', 65).titulares
    const gol = base.find((j) => j.posicao === 'GOL')!
    const linha = base.find((j) => j.posicao !== 'GOL')!
    expect(gastoNoJogoRapido(gol)).toBe(GASTO_RAPIDO.goleiro)
    expect(gastoNoJogoRapido({ ...linha, ficha: { ...linha.ficha, resistencia: 60 } })).toBe(44)
    expect(gastoNoJogoRapido({ ...linha, ficha: { ...linha.ficha, resistencia: 90 } })).toBe(30)
    const c = condicaoDoRapido({ cartoes: [{ jogadorId: linha.id, tipo: 'amarelo' }], lesoes: [{ jogadorId: gol.id, rodadas: 2 }] }, base)
    expect(condicaoValida(c)).toBe(true)
    expect(c.find((x) => x.id === linha.id)).toMatchObject({ amarelos: 1, vermelho: false })
    expect(c.find((x) => x.id === gol.id)).toMatchObject({ lesao: 2, energia: 100 - GASTO_RAPIDO.goleiro })
  })

  it('o titular cansado sai para o descansado da mesma posicao; sem reserva na posicao, ele joga', () => {
    const t = timeDeTeste('POU', 65)
    const formacao = t.planos[0].formacao
    const cansado = { ...t.titulares[10], energia: 60 }
    const outroCansado = { ...t.titulares[1], energia: 60 }
    const titulares = t.titulares.map((j, i) => (i === 10 ? cansado : i === 1 ? outroCansado : j))
    const reservaAta = { ...t.titulares[10], id: 'POU-ATA-R', energia: 100 }
    const trocas = trocasParaPoupar(titulares, formacao, [...titulares, reservaAta])
    expect(trocas).toHaveLength(1)
    expect(trocas[0]).toMatchObject({ vaga: 10, sai: { id: cansado.id }, entra: { id: 'POU-ATA-R' } })
  })

  it('com CT nivel 1 o titular que joga tudo cai ~9 por rodada e descansa 1 rodada a cada 4 ou 5', () => {
    let energia = 100
    let jogos = 0
    let folgas = 0
    for (let r = 0; r < 20; r++) {
      const joga = energia >= 70
      if (joga) jogos++
      else folgas++
      energia = Math.min(100, (joga ? energia - 44 : energia) + REGRAS_CONDICAO.recuperacaoPorCT[1])
    }
    expect(jogos).toBeGreaterThanOrEqual(15)
    expect(folgas).toBeGreaterThanOrEqual(3)
  })
})
