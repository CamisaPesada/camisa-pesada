import { describe, expect, it } from 'vitest'
import { contextoDoAmistoso, jogadorParaPartida, montarTime } from '../motor/amistoso'
import { simularPartida } from '../motor/partida'
import { custoFesta, EVENTOS_ESPECIAIS } from '../motor/eventosEspeciais'
import { FATOR_CASA } from '../estadio/clima'
import { dentroDoBrasil, desenharMapaViagem, MAPA_ALTURA, MAPA_LARGURA } from '../mapaBrasil'
import {
  aplicarPreJogo,
  custoBicho,
  custosDoPreJogo,
  custoViagem,
  dadosPreJogoDe,
  distanciaKm,
  energiaDaViagem,
  eventoDeEstrada,
  comPlanosDoJogo,
  lerPreparosDoJogo,
  MSG_PRE_JOGO,
  novasRivalidades,
  podeTerLegado,
  problemaNoPreparo,
  resultadoColetiva,
  planoDoEvento,
  temporadasNoClubeAtual,
  type DadosPreJogo,
} from './preJogo'
import type { Clube, Jogador, Posicao, Uniforme } from '../../tipos/dominio'

const RECIFE = { lat: -8.05, lng: -34.88 }
const SAO_PAULO = { lat: -23.55, lng: -46.63 }
const SANTOS = { lat: -23.96, lng: -46.33 }

const kit = (c0: string): Uniforme => ({ padrao: 'liso', cores: [c0, '#f4f4f4', '#1a1c2c'], gola: 'redonda', manga: 'curta', patrocinio: '', calcao: 0, meiao: 0 }) as unknown as Uniforme
function clubeDeTeste(id: string, local: { lat: number; lng: number }): Clube {
  return { id, nome: `Clube ${id}`, sigla: id.toUpperCase().padEnd(3, 'X'), estado: 'SP', ...local, estadio: { arquibancada: 2, gramado: 3, ct: 1, iluminacao: 3 }, moral: 70, entrosamento: 50, arquetipo: null, uniformeTitular: kit(id === 'c1' ? '#b13e53' : '#3b5dc9'), uniformeReserva: kit('#f4f4f4') } as unknown as Clube
}
const POSICOES: Posicao[] = ['GOL', 'GOL', 'ZAG', 'ZAG', 'ZAG', 'ZAG', 'LAT', 'LAT', 'LAT', 'VOL', 'VOL', 'VOL', 'MEI', 'MEI', 'MEI', 'ATA', 'ATA', 'ATA', 'ATA', 'MEI']
function elencoDeTeste(clubeId: string): Jogador[] {
  return POSICOES.map((posicao, i) => ({ id: `${clubeId}-j${i}`, ligaId: 'l', clubeId, nome: `Jogador ${i}`, posicao, overall: 60 + (i % 7), potencial: 70, idade: 25, tracos: [], realId: null }) as unknown as Jogador)
}
function timesDeTeste(casa: Clube, fora: Clube) {
  const fichas = new Map()
  return [casa, fora].map((c) =>
    montarTime(c, elencoDeTeste(c.id).map((j) => jogadorParaPartida(j, fichas, 'oficial')), { prancheta: null, controle: 'ia', forcaRival: 60, uniforme: c.uniformeTitular }),
  ) as [ReturnType<typeof montarTime>, ReturnType<typeof montarTime>]
}

describe('viagem', () => {
  it('distancia real entre as sedes e custo em multiplos de 10 mil', () => {
    const km = distanciaKm(RECIFE, SAO_PAULO)
    expect(km).toBeGreaterThan(2000)
    expect(km).toBeLessThan(2200)
    expect(custoViagem('onibus', km, 'C') % 10_000).toBe(0)
    expect(custoViagem('onibus', 1000, 'A')).toBe(50_000)
    expect(custoViagem('comercial', 1000, 'A')).toBe(300_000)
    expect(custoViagem('fretado', 1000, 'A')).toBe(1_000_000)
    // Preco pela divisao: Serie C 40%, B 70% (o voo pesa parecido no caixa de todas)
    expect(custoViagem('comercial', 1000, 'C')).toBe(120_000)
    expect(custoViagem('comercial', 1000, 'B')).toBe(210_000)
    expect(custoViagem('fretado', 1000, 'C')).toBe(400_000)
    // Perto (menos de 100 km) nao precisa viajar
    expect(distanciaKm(SAO_PAULO, SANTOS)).toBeLessThan(100)
    expect(custoViagem('fretado', 60, 'A')).toBe(0)
    expect(energiaDaViagem('onibus', 60)).toBe(0)
  })

  it('onibus cansa mais em viagem longa; fretado nao cansa', () => {
    expect(energiaDaViagem('onibus', 500)).toBe(3)
    expect(energiaDaViagem('onibus', 1500)).toBe(8)
    expect(energiaDaViagem('comercial', 1500)).toBe(2)
    expect(energiaDaViagem('fretado', 1500)).toBe(0)
  })

  it('carta de estrada: a mesma para os dois navegadores e so em viagem', () => {
    expect(eventoDeEstrada(42, 'c2', 50)).toBeNull()
    expect(eventoDeEstrada(42, 'c2', 900)).toEqual(eventoDeEstrada(42, 'c2', 900))
    let comCarta = 0
    for (let s = 0; s < 400; s++) if (eventoDeEstrada(s, 'c2', 900)) comCarta++
    expect(comCarta / 400).toBeGreaterThan(0.25)
    expect(comCarta / 400).toBeLessThan(0.45)
  })

  it('custos do pre-jogo: visitante paga a viagem (padrao voo comercial) e o Bicho Dobrado', () => {
    expect(custosDoPreJogo({ visitante: true, km: 1000, divisao: 'C', preparo: null })).toEqual([{ tipo: 'viagem', descricao: 'Viagem: Voo comercial (1000 km)', valor: 120_000 }])
    expect(custosDoPreJogo({ visitante: false, km: 1000, divisao: 'B', preparo: { transporte: null, ritual: 'bicho_dobrado', coletiva: null } })).toEqual([
      { tipo: 'ritual', descricao: 'Ritual: Bicho Dobrado', valor: custoBicho('B') },
    ])
  })
})

describe('regras de escolha', () => {
  const base = { souMandante: false, km: 1000, rivalHumano: true, caixa: 5_000_000, divisao: 'C' as const, rituaisUsados: [] }
  it('confere transporte, ritual e coletiva', () => {
    expect(problemaNoPreparo({ transporte: 'onibus', ritual: null, coletiva: null }, base)).toBeNull()
    expect(problemaNoPreparo({ transporte: 'onibus', ritual: null, coletiva: null }, { ...base, souMandante: true })).toBe(MSG_PRE_JOGO.transporte)
    expect(problemaNoPreparo({ transporte: 'onibus', ritual: null, coletiva: null }, { ...base, km: 40 })).toBe(MSG_PRE_JOGO.transporte)
    expect(problemaNoPreparo({ transporte: null, ritual: 'caldeirao', coletiva: null }, base)).toBe(MSG_PRE_JOGO.caldeirao)
    expect(problemaNoPreparo({ transporte: null, ritual: 'treino_secreto', coletiva: null }, { ...base, rituaisUsados: ['treino_secreto'] })).toBe(MSG_PRE_JOGO.ritualUsado)
    expect(problemaNoPreparo({ transporte: null, ritual: 'bicho_dobrado', coletiva: null }, { ...base, caixa: 100_000 })).toBe(MSG_PRE_JOGO.semCaixaBicho)
    expect(problemaNoPreparo({ transporte: null, ritual: null, coletiva: 'provocador' }, { ...base, rivalHumano: false })).toBe(MSG_PRE_JOGO.coletiva)
  })

  it('coletiva e pedra-papel-tesoura', () => {
    expect(resultadoColetiva('provocador', 'respeitoso')).toEqual([3, -3])
    expect(resultadoColetiva('respeitoso', 'provocador')).toEqual([-3, 3])
    expect(resultadoColetiva('mind_games', 'provocador')).toEqual([3, -3])
    expect(resultadoColetiva('mind_games', 'mind_games')).toEqual([0, 0])
    expect(resultadoColetiva(null, 'provocador')).toEqual([0, 0])
  })

  it('le o que o banco devolve e corrige lixo', () => {
    const p = lerPreparosDoJogo({ mandante: { transporte: 'jato', ritual: 'caldeirao', coletiva: 'xingar', evento: 'show_de_drones', evento_aceito: true }, visitante: null, aberto: true, rival_formacao: '4-3-3', rituais_usados: ['bicho_dobrado', 'outro'] })
    expect(p).toEqual({ mandante: { transporte: null, ritual: 'caldeirao', coletiva: null, evento: null }, visitante: null, aberto: true, rivalFormacao: '4-3-3', rituaisUsados: ['bicho_dobrado'], pranchetas: { mandante: null, visitante: null } })
    expect(lerPreparosDoJogo({ mandante: { evento: 'churrasco', evento_aceito: false }, aberto: true }).mandante?.evento).toEqual({ id: 'churrasco', aceito: false })
    expect(lerPreparosDoJogo(null).aberto).toBe(false)
  })
})

describe('aplicar antes do apito', () => {
  const casa = clubeDeTeste('c1', RECIFE)
  const fora = clubeDeTeste('c2', SAO_PAULO)
  const dados = (mudar: Partial<DadosPreJogo>): DadosPreJogo => ({ ...dadosPreJogoDe(7, [casa, fora], { preparos: null, rivalidades: [], legado: [] }), ...mudar })

  it('final da Copa em campo neutro: ninguem viaja e o Caldeirao nao vale', () => {
    const times = timesDeTeste(casa, fora)
    const ctx = { ...contextoDoAmistoso(7, casa, false), bonusMandante: 0 }
    const neutro = dadosPreJogoDe(7, [casa, fora], { preparos: null, rivalidades: [], legado: [] }, true)
    expect(neutro.km).toBe(0)
    const r = aplicarPreJogo(times, ctx, { ...neutro, preparos: [{ transporte: null, ritual: 'caldeirao', coletiva: null }, { transporte: 'onibus', ritual: null, coletiva: null }] })
    expect(r.ctx.caldeirao).toBeUndefined()
    expect(r.times[1].titulares.map((j) => j.energia)).toEqual(times[1].titulares.map((j) => j.energia))
    expect(r.times[1].titulares.map((j) => j.ficha.concentracao)).toEqual(times[1].titulares.map((j) => j.ficha.concentracao))
  })

  it('final em campo neutro nunca sorteia a Festa da Torcida', () => {
    const est = { iluminacao: 1, arquibancada: 1 }
    for (let seed = 1; seed <= 400; seed++) {
      const p = planoDoEvento(seed, { humanos: [true, false], horario: 'dia', importancia: 'mata_mata', estadioMandante: est, campoNeutro: true })
      expect(p?.id).not.toBe('festa_torcida')
    }
  })

  it('visitante viaja, idolo da bonus, caldeirao tira concentracao e o classico esquenta', () => {
    const times = timesDeTeste(casa, fora)
    const ctx = contextoDoAmistoso(7, casa, false)
    const r = aplicarPreJogo(times, ctx, dados({
      preparos: [{ transporte: null, ritual: 'caldeirao', coletiva: null }, { transporte: 'onibus', ritual: 'bicho_dobrado', coletiva: null }],
      classico: true,
      idolos: [['ATA'], []],
    }))
    const energia = (l: 0 | 1) => r.times[l].titulares.reduce((s, j) => s + j.energia, 0) / r.times[l].titulares.length
    expect(energia(1)).toBeLessThan(energia(0))
    const ata0 = times[0].titulares.find((j) => j.posicao === 'ATA')
    const ata1 = r.times[0].titulares.find((j) => j.id === ata0?.id)
    expect((ata1?.ficha.finalizacao ?? 0) - (ata0?.ficha.finalizacao ?? 0)).toBe(2)
    const v0 = times[1].titulares[0]
    const v1 = r.times[1].titulares.find((j) => j.id === v0.id)
    expect((v0.ficha.concentracao ?? 0) - (v1?.ficha.concentracao ?? 0)).toBe(3)
    expect(r.ctx.importancia).toBe('classico')
    expect(r.ctx.bichoDobrado).toEqual([false, true])
    expect(r.avisos[0]).toMatch(/^CLÁSSICO/)
    // Os times de entrada nao mudam (os dois navegadores montam do mesmo jeito)
    expect(times[1].titulares[0].energia).toBe(v0.energia)
  })

  it('sem nada escolhido o jogo e o mesmo de antes (so a viagem padrao do visitante)', () => {
    const perto = clubeDeTeste('c2', SANTOS)
    const times = timesDeTeste(casa, perto)
    const ctx = contextoDoAmistoso(7, casa, false)
    const r = aplicarPreJogo(times, ctx, { seed: 7, km: 50, preparos: [null, null], classico: false, idolos: [[], []] })
    expect(r.avisos).toEqual([])
    expect(simularPartida(r.times, r.ctx).placar).toEqual(simularPartida(times, ctx).placar)
  })

  it('classico tem mais cartoes; jogo continua deterministico', () => {
    let normais = 0
    let classicos = 0
    for (let s = 1; s <= 60; s++) {
      const times = timesDeTeste(casa, fora)
      const ctx = contextoDoAmistoso(s, casa, false)
      const cartoes = (r: ReturnType<typeof simularPartida>) => r.eventos.filter((e) => e.tipo === 'amarelo' || e.tipo === 'vermelho').length
      normais += cartoes(simularPartida(times, ctx))
      const c = aplicarPreJogo(times, ctx, { seed: s, km: 0, preparos: [null, null], classico: true, idolos: [[], []] })
      const a = simularPartida(c.times, c.ctx)
      classicos += cartoes(a)
      expect(simularPartida(c.times, c.ctx).placar).toEqual(a.placar)
    }
    expect(classicos).toBeGreaterThan(normais)
  })
})

describe('rivalidades e legado', () => {
  it('mata-mata com tecnico e disputa de leilao viram classico, uma vez so', () => {
    const humanos = new Set(['h1', 'h2'])
    const partidas = [
      { fase: 'semifinal', mandanteId: 'h1', visitanteId: 'ia1' },
      { fase: 'semifinal', mandanteId: 'ia1', visitanteId: 'h1' },
      { fase: 'final', mandanteId: 'ia2', visitanteId: 'ia3' },
      { fase: 'pontos_corridos', mandanteId: 'h1', visitanteId: 'h2' },
    ]
    const lances = [...Array(3).fill({ leilaoId: 'L', clubeId: 'h1' }), ...Array(3).fill({ leilaoId: 'L', clubeId: 'h2' }), { leilaoId: 'M', clubeId: 'h1' }]
    const novas = novasRivalidades(partidas, lances, humanos, [])
    expect(novas).toEqual([
      { clubeAId: 'h1', clubeBId: 'ia1', origem: 'mata_mata' },
      { clubeAId: 'h1', clubeBId: 'h2', origem: 'leilao' },
    ])
    expect(novasRivalidades(partidas, lances, humanos, novas)).toEqual([])
  })

  it('so idolo de 4 temporadas no clube ganha legado; trocar de clube zera', () => {
    const veterano = { clubeId: 'c1', idade: 35, vaiAposentar: true, temporadasNoClube: 3, clubeDaContagem: 'c1' }
    expect(podeTerLegado(veterano)).toBe(true)
    expect(podeTerLegado({ ...veterano, temporadasNoClube: 2 })).toBe(false)
    expect(podeTerLegado({ ...veterano, vaiAposentar: false })).toBe(false)
    expect(temporadasNoClubeAtual({ ...veterano, clubeId: 'c9' })).toBe(0)
    // Supabase: o gatilho zera no banco (sem clubeDaContagem)
    expect(temporadasNoClubeAtual({ clubeId: 'c1', temporadasNoClube: 5 })).toBe(5)
  })
})

describe('mapa do Brasil', () => {
  it('contorno reconhece capitais e o mar', () => {
    expect(dentroDoBrasil(-47.88, -15.79)).toBe(true) // Brasilia
    expect(dentroDoBrasil(-60.02, -3.12)).toBe(true) // Manaus
    expect(dentroDoBrasil(-51.23, -30.03)).toBe(true) // Porto Alegre
    expect(dentroDoBrasil(-30, -10)).toBe(false) // Atlantico
    expect(dentroDoBrasil(-58.4, -34.6)).toBe(false) // Buenos Aires
    const px = desenharMapaViagem(SAO_PAULO, RECIFE, 'aviao')
    expect(px.length).toBe(MAPA_LARGURA * MAPA_ALTURA * 4)
  })
})

describe('eventos especiais no pre-jogo', () => {
  const casa = clubeDeTeste('c1', RECIFE)
  const fora = clubeDeTeste('c2', SANTOS)
  const ESTADIO = { iluminacao: 3, arquibancada: 3 }
  const base = (seed: number, mudar: Partial<DadosPreJogo>): DadosPreJogo => ({ seed, km: 50, preparos: [null, null], classico: false, idolos: [[], []], humanos: [true, false], estadioMandante: ESTADIO, ...mudar })
  /** Primeira seed em que o sorteio cai no evento pedido (o card e a partida usam a mesma conta). */
  function seedCom(id: 'festa_torcida' | 'churrasco', importancia: 'normal' | 'classico', ctxHorario: 'dia' | 'entardecer' | 'noite') {
    for (let s = 1; s < 5000; s++) {
      const p = planoDoEvento(s, { humanos: [true, false], horario: ctxHorario, importancia, estadioMandante: ESTADIO })
      if (p?.id === id && !p.bubassauro) return s
    }
    throw new Error('seed nao encontrada')
  }

  it('festa aceita soma no mando sem passar do teto e entra no evento do jogo', () => {
    const ctx0 = contextoDoAmistoso(7, casa, false)
    const seed = seedCom('festa_torcida', 'normal', ctx0.clima.horario)
    const ctx = { ...ctx0, importancia: 'normal' as const }
    const times = timesDeTeste(casa, fora)
    const sim = aplicarPreJogo(times, ctx, base(seed, { preparos: [{ transporte: null, ritual: null, coletiva: null, evento: { id: 'festa_torcida', aceito: true } }, null] }))
    const nao = aplicarPreJogo(times, ctx, base(seed, {}))
    expect(sim.ctx.eventoEspecial?.id).toBe('festa_torcida')
    expect(sim.ctx.eventoEspecial?.aceito).toBe(true)
    expect(nao.ctx.eventoEspecial?.aceito).toBe(false)
    expect(sim.ctx.bonusMandante).toBeGreaterThan(nao.ctx.bonusMandante)
    expect(sim.ctx.bonusMandante).toBeLessThanOrEqual(FATOR_CASA.teto)
    expect(sim.avisos.some((a) => /festa da torcida/.test(a))).toBe(true)
  })

  it('churrasco liberado sobe moral e entrosamento; resposta de outro evento nao vale', () => {
    const ctx0 = contextoDoAmistoso(7, casa, false)
    const seed = seedCom('churrasco', 'classico', ctx0.clima.horario)
    const ctx = { ...ctx0, importancia: 'classico' as const }
    const times = timesDeTeste(casa, fora)
    const r = aplicarPreJogo(times, ctx, base(seed, { preparos: [{ transporte: null, ritual: null, coletiva: null, evento: { id: 'churrasco', aceito: true } }, null] }))
    expect(r.times[0].moral - times[0].moral).toBe(Math.min(EVENTOS_ESPECIAIS.churrasco.moral, 100 - times[0].moral))
    expect(r.times[0].entrosamento - times[0].entrosamento).toBe(EVENTOS_ESPECIAIS.churrasco.entrosamento)
    const errado = aplicarPreJogo(times, ctx, base(seed, { preparos: [{ transporte: null, ritual: null, coletiva: null, evento: { id: 'festa_torcida', aceito: true } }, null] }))
    expect(errado.ctx.eventoEspecial?.aceito).toBe(false)
    expect(errado.times[0].moral).toBe(times[0].moral)
  })

  it('sem tecnico nao ha evento; custo da festa so para o mandante que aceitou', () => {
    for (let s = 1; s < 300; s++) expect(planoDoEvento(s, { humanos: [false, false], horario: 'noite', importancia: 'classico', estadioMandante: { iluminacao: 1, arquibancada: 1 } })).toBeNull()
    const preparo = { transporte: null, ritual: null, coletiva: null, evento: { id: 'festa_torcida' as const, aceito: true } }
    expect(custosDoPreJogo({ visitante: false, km: 0, divisao: 'B', preparo })).toEqual([{ tipo: 'ritual', descricao: 'Festa da Torcida', valor: custoFesta('B') }])
    expect(custosDoPreJogo({ visitante: false, km: 0, divisao: 'B', preparo: { ...preparo, evento: { id: 'festa_torcida', aceito: false } } })).toEqual([])
  })

  it('Prancheta e treino do rival chegam pelo pre-jogo e entram nos dois clubes do jogo', () => {
    const p = lerPreparosDoJogo({ aberto: true, pranchetas: { mandante: { prancheta: { planos: [] }, treino: { estilos: { posse: 60 } } }, visitante: 'lixo' } })
    expect(p.pranchetas.mandante).toEqual({ prancheta: { planos: [] }, treino: { estilos: { posse: 60 } } })
    expect(p.pranchetas.visitante).toBeNull()
    expect(lerPreparosDoJogo({}).pranchetas).toEqual({ mandante: null, visitante: null })
    const casa = { id: 'm', prancheta: null as unknown, treino: null as unknown }
    const fora = { id: 'v', prancheta: { velha: true } as unknown, treino: null as unknown }
    const [m, v] = comPlanosDoJogo([casa, fora], p.pranchetas)
    expect(m).toEqual({ id: 'm', prancheta: { planos: [] }, treino: { estilos: { posse: 60 } } })
    // Lado sem plano vindo do banco fica como estava
    expect(v).toBe(fora)
  })
})
