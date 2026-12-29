// Testes do motor ao vivo: determinismo, regras do futebol e calibracao estatistica (limites
// tolerantes, com muitas partidas, para pegar desequilibrios sem quebrar a cada ajuste fino).
import { describe, expect, it } from 'vitest'
import { chanceDuelo, criarMotor, simularPartida } from './partida'
import { contextoDeTeste, timeDeTeste, type OpcoesTimeTeste } from './paraTestes'
import type { Tatica } from './tatica'
import type { ContextoPartida, ResultadoPartida, TimePartida } from './tipos'

interface Resumo {
  gols: number
  golsA: number
  golsB: number
  vitoriasA: number
  empates: number
  vitoriasB: number
  finalizacoes: number
  faltas: number
  escanteios: number
  amarelos: number
  vermelhos: number
}

function serie(a: TimePartida, b: TimePartida, n: number, extra: Partial<ContextoPartida> = {}, semente = 7000): Resumo {
  const s: Resumo = { gols: 0, golsA: 0, golsB: 0, vitoriasA: 0, empates: 0, vitoriasB: 0, finalizacoes: 0, faltas: 0, escanteios: 0, amarelos: 0, vermelhos: 0 }
  for (let i = 0; i < n; i++) {
    const r = simularPartida([a, b], contextoDeTeste(semente + i, extra))
    s.golsA += r.placar[0] / n
    s.golsB += r.placar[1] / n
    if (r.placar[0] > r.placar[1]) s.vitoriasA += 1 / n
    else if (r.placar[0] === r.placar[1]) s.empates += 1 / n
    else s.vitoriasB += 1 / n
    for (const e of r.estatisticas) {
      s.finalizacoes += e.finalizacoes / n / 2
      s.faltas += e.faltas / n / 2
      s.escanteios += e.escanteios / n / 2
      s.amarelos += e.amarelos / n
      s.vermelhos += e.vermelhos / n
    }
  }
  s.gols = s.golsA + s.golsB
  return s
}

const time = (sigla: string, ovr: number, op: OpcoesTimeTeste = {}) => timeDeTeste(sigla, ovr, op)

describe('chanceDuelo', () => {
  it('atributos iguais dao a chance base e quem e melhor ganha mais', () => {
    expect(chanceDuelo(60, 60, 0.4)).toBeCloseTo(0.4, 6)
    expect(chanceDuelo(70, 60, 0.4)).toBeGreaterThan(0.4)
    expect(chanceDuelo(50, 60, 0.4)).toBeLessThan(0.4)
  })
})

describe('determinismo (R2)', () => {
  it('mesma seed e mesmos comandos = mesmo jogo, lance a lance', () => {
    const a = time('AAA', 66)
    const b = time('BBB', 64)
    const r1 = simularPartida([a, b], contextoDeTeste(42))
    const r2 = simularPartida([a, b], contextoDeTeste(42))
    expect(r2.placar).toEqual(r1.placar)
    expect(r2.eventos.map((e) => e.texto)).toEqual(r1.eventos.map((e) => e.texto))
    const r3 = simularPartida([a, b], contextoDeTeste(43))
    expect(r3.eventos.map((e) => e.texto)).not.toEqual(r1.eventos.map((e) => e.texto))
  })
})

describe('uma partida', () => {
  const r: ResultadoPartida = simularPartida([time('AAA', 65), time('BBB', 65)], contextoDeTeste(1))

  it('comeca, tem intervalo e termina', () => {
    const tipos = r.eventos.map((e) => e.tipo)
    expect(tipos[0]).toBe('inicio')
    expect(tipos).toContain('intervalo')
    expect(tipos).toContain('inicio_segundo_tempo')
    expect(tipos[tipos.length - 1]).toBe('fim')
  })

  it('placar bate com os eventos de gol e com os gols dos jogadores', () => {
    const golsEventos = [0, 1].map((l) => r.eventos.filter((e) => e.tipo === 'gol' && e.time === l).length)
    expect(golsEventos).toEqual(r.placar)
    const golsJogadores = r.desempenhos.reduce((s, d) => s + d.gols, 0)
    // gols contra nao contam para jogador nenhum
    expect(golsJogadores).toBeLessThanOrEqual(r.placar[0] + r.placar[1])
  })

  it('notas entre 3 e 10, MVP e o de maior nota, minutos coerentes', () => {
    for (const d of r.desempenhos) {
      expect(d.nota).toBeGreaterThanOrEqual(3)
      expect(d.nota).toBeLessThanOrEqual(10)
      expect(d.minutos).toBeGreaterThanOrEqual(0)
      expect(d.minutos).toBeLessThanOrEqual(100)
    }
    expect(r.mvp).not.toBeNull()
    expect(r.mvp?.nota).toBe(Math.max(...r.desempenhos.map((d) => d.nota)))
  })

  it('energias entre 0 e 100 e menores que no inicio para quem jogou', () => {
    for (const [id, e] of Object.entries(r.energias)) {
      expect(e).toBeGreaterThanOrEqual(0)
      expect(e).toBeLessThanOrEqual(100)
      const d = r.desempenhos.find((x) => x.id === id)
      if (d && d.minutos > 30) expect(e).toBeLessThan(100)
    }
  })
})

// Centenas de jogos por cenario: na maquina do GitHub leva bem mais que os 5 s padrao
describe('calibracao (300 jogos por cenario)', { timeout: 60_000 }, () => {
  const N = 300
  const iguais = serie(time('AAA', 65), time('BBB', 65), N)

  it('times iguais: 2 a 3,5 gols por jogo, estatisticas de futebol de verdade', () => {
    expect(iguais.gols).toBeGreaterThan(2)
    expect(iguais.gols).toBeLessThan(3.5)
    expect(iguais.empates).toBeGreaterThan(0.12)
    expect(iguais.empates).toBeLessThan(0.35)
    // Forma A (1 lance a cada 2 minutos, cada chute vale mais): ~8 finalizacoes e ~2,5 escanteios por time
    // (no ritmo antigo eram ~15 e ~5); as faltas continuam ~12 por time (falta no minuto sem lance)
    expect(iguais.finalizacoes).toBeGreaterThan(6.5)
    expect(iguais.finalizacoes).toBeLessThan(12)
    expect(iguais.faltas).toBeGreaterThan(8)
    expect(iguais.faltas).toBeLessThan(18)
    expect(iguais.escanteios).toBeGreaterThan(1.8)
    expect(iguais.escanteios).toBeLessThan(5)
    expect(iguais.amarelos).toBeGreaterThan(2)
    expect(iguais.amarelos).toBeLessThan(6.5)
    expect(iguais.vermelhos).toBeLessThan(0.4)
  })

  it('mando: vantagem pequena entre iguais, e nada em campo neutro', () => {
    // Elencos variados (o mesmo par de elencos sempre mistura o mando com quem tem o elenco melhor)
    const variada = (extra: Partial<ContextoPartida>) => {
      let casa = 0
      let fora = 0
      for (let i = 0; i < 600; i++) {
        const a = time(`A${String.fromCharCode(65 + (i % 8))}A`, 65)
        const b = time(`B${String.fromCharCode(65 + ((i * 3) % 8))}B`, 65)
        const r = simularPartida(i % 2 ? [b, a] : [a, b], contextoDeTeste(8000 + i, extra))
        if (r.placar[0] > r.placar[1]) casa += 1 / 600
        else if (r.placar[1] > r.placar[0]) fora += 1 / 600
      }
      return { casa, fora }
    }
    const comMando = variada({})
    expect(comMando.casa).toBeGreaterThan(comMando.fora)
    expect(comMando.casa - comMando.fora).toBeLessThan(0.3)
    const neutro = variada({ bonusMandante: 0 })
    expect(Math.abs(neutro.casa - neutro.fora)).toBeLessThan(0.1)
  })

  it('o time mais forte ganha mais, e a diferenca cresce com o OVR', () => {
    const cinco = serie(time('AAA', 70), time('BBB', 65), N, { bonusMandante: 0 })
    const dez = serie(time('AAA', 75), time('BBB', 65), N, { bonusMandante: 0 })
    expect(cinco.vitoriasA).toBeGreaterThan(0.5)
    expect(cinco.vitoriasB).toBeGreaterThan(0.08) // ainda existe zebra
    expect(dez.vitoriasA).toBeGreaterThan(cinco.vitoriasA)
  })

  it('Retranca sofre menos gols e Tudo ou Nada faz e sofre mais', () => {
    // Elencos variados e 2.000 jogos: o efeito medido (16 mil jogos, 2026-12-26) e ~0,90 dos gols sofridos nos
    // dois ritmos; com 300 jogos de um par so de elencos a sorte passava para os dois lados do limite antigo (0,9)
    const variada = (t: Partial<Tatica>) => {
      let feitos = 0
      let sofridos = 0
      for (let i = 0; i < 2000; i++) {
        const a = time(`A${String.fromCharCode(65 + (i % 8))}A`, 65, { tatica: t })
        const b = time(`B${String.fromCharCode(65 + ((i * 3) % 8))}B`, 65)
        const r = simularPartida([a, b], contextoDeTeste(20000 + i))
        feitos += r.placar[0] / 2000
        sofridos += r.placar[1] / 2000
      }
      return { feitos, sofridos }
    }
    const normal = variada({})
    const retranca = variada({ postura: 'retranca' })
    const tudo = variada({ postura: 'tudo_ou_nada' })
    expect(retranca.sofridos).toBeLessThan(normal.sofridos * 0.95)
    expect(retranca.feitos + retranca.sofridos).toBeLessThan(normal.feitos + normal.sofridos)
    expect(tudo.sofridos).toBeGreaterThan(normal.sofridos * 1.1)
    expect(tudo.feitos).toBeGreaterThan(normal.feitos)
  }, 300_000)

  it('Contra-ataque veloz castiga Linha Alta mais que Linha Baixa', () => {
    const contra = { tatica: { estilo: 'contra_ataque' as const }, ajuste: { velocidade: 12, aceleracao: 12 } }
    const alta = serie(time('AAA', 65, contra), time('BBB', 65, { tatica: { linha: 'alta' } }), N)
    const baixa = serie(time('AAA', 65, contra), time('BBB', 65, { tatica: { linha: 'baixa' } }), N)
    expect(alta.golsA).toBeGreaterThan(baixa.golsA)
  })

  it('Pressao Alta cansa o proprio time', () => {
    const a = time('AAA', 65, { tatica: { marcacao: 'pressao_alta' } })
    const b = time('BBB', 65)
    let energiaA = 0
    let energiaB = 0
    for (let i = 0; i < 40; i++) {
      const r = simularPartida([a, b], contextoDeTeste(900 + i))
      energiaA += a.titulares.reduce((s, j) => s + (r.energias[j.id] ?? 0), 0)
      energiaB += b.titulares.reduce((s, j) => s + (r.energias[j.id] ?? 0), 0)
    }
    expect(energiaA).toBeLessThan(energiaB)
  })

  it('gasto de energia por tatica aparece no fim do jogo (item 15): Retranca poupa, Tudo ou Nada com Pressao Alta esgota', () => {
    // Energia media dos titulares de linha no apito, contra o mesmo rival equilibrado, nos mesmos jogos
    const media = (tatica: Partial<Tatica>) => {
      const a = time('AAA', 65, { tatica })
      let soma = 0
      let n = 0
      for (let i = 0; i < 120; i++) {
        const r = simularPartida([a, time('BBB', 65)], contextoDeTeste(4100 + i))
        for (const j of a.titulares) if (j.posicao !== 'GOL' && r.energias[j.id] !== undefined) {
          soma += r.energias[j.id]
          n++
        }
      }
      return soma / n
    }
    const normal = media({})
    const retranca = media({ postura: 'retranca' })
    const tudo = media({ postura: 'tudo_ou_nada', marcacao: 'pressao_alta' })
    const resumo = `retranca ${retranca.toFixed(1)} • normal ${normal.toFixed(1)} • tudo ou nada + pressao ${tudo.toFixed(1)}`
    expect(retranca - normal, resumo).toBeGreaterThan(3)
    expect(normal - tudo, resumo).toBeGreaterThan(12)
  })

  it('moral alta rende mais que moral baixa', () => {
    const m = serie(time('AAA', 65, { moral: 90 }), time('BBB', 65, { moral: 50 }), N, { bonusMandante: 0 })
    expect(m.vitoriasA).toBeGreaterThan(m.vitoriasB)
  })
})

describe('comandos do tecnico', () => {
  const humano = () => time('HUM', 65, { controle: 'humano' })

  it('substituicao: troca quem esta em campo e respeita 5 trocas em 3 paradas', () => {
    const h = humano()
    const m = criarMotor([h, time('IAA', 65)], contextoDeTeste(3))
    m.avancar() // apito inicial
    for (let i = 0; i < 10; i++) m.avancar()
    const em = () => m.emCampo(0).map((p) => p.id)
    const banco = () => m.banco(0).map((j) => j.id)
    expect(m.aplicar({ tipo: 'substituir', time: 0, sai: em()[10], entra: banco()[1] })).toBeNull()
    expect(m.aplicar({ tipo: 'substituir', time: 0, sai: em()[9], entra: banco()[1] })).toBeNull() // mesma parada
    m.avancar()
    expect(m.aplicar({ tipo: 'substituir', time: 0, sai: em()[8], entra: banco()[1] })).toBeNull() // 2a parada
    m.avancar()
    expect(m.aplicar({ tipo: 'substituir', time: 0, sai: em()[7], entra: banco()[1] })).toBeNull() // 3a parada
    m.avancar()
    expect(m.aplicar({ tipo: 'substituir', time: 0, sai: em()[6], entra: banco()[1] })).toBe('Sem substituições restantes.') // 4a parada
    expect(m.substituicoesRestantes(0)).toBe(1)
    expect(m.aplicar({ tipo: 'substituir', time: 0, sai: 'ninguem', entra: banco()[0] })).toBe('Substituição inválida.')
  })

  it('no intervalo a troca nao gasta parada e a prelecao so vale ali', () => {
    const m = criarMotor([humano(), time('IAA', 65)], contextoDeTeste(4))
    m.avancar()
    expect(m.aplicar({ tipo: 'prelecao', time: 0, prelecao: 'cobrar_raca' })).toBe('A preleção é no intervalo.')
    while (m.estado().fase !== 'intervalo') m.avancar()
    expect(m.aplicar({ tipo: 'prelecao', time: 0, prelecao: 'cobrar_raca' })).toBeNull()
    const em = m.emCampo(0).map((p) => p.id)
    for (let i = 0; i < 4; i++) expect(m.aplicar({ tipo: 'substituir', time: 0, sai: em[10 - i], entra: m.banco(0)[1].id })).toBeNull()
    expect(m.substituicoesRestantes(0)).toBe(1)
  })

  it('cartas: 3 cargas por tempo, uma de cada vez, so com bola rolando', () => {
    const m = criarMotor([humano(), time('IAA', 65)], contextoDeTeste(5))
    expect(m.aplicar({ tipo: 'carta', time: 0, carta: 'blitz' })).toBe('As cartas só valem com a bola rolando.')
    m.avancar()
    m.avancar()
    expect(m.aplicar({ tipo: 'carta', time: 0, carta: 'blitz' })).toBeNull()
    expect(m.aplicar({ tipo: 'carta', time: 0, carta: 'blitz' })).toBe('Essa carta já está valendo.')
    expect(m.aplicar({ tipo: 'carta', time: 0, carta: 'chuveirinho' })).toBeNull()
    expect(m.aplicar({ tipo: 'carta', time: 0, carta: 'cera' })).toBeNull()
    expect(m.cargasRestantes(0)).toBe(0)
    expect(m.aplicar({ tipo: 'carta', time: 0, carta: 'anular_craque' })).toBe('Sem cargas neste tempo.')
    while (m.estado().fase !== 'segundo_tempo') m.avancar()
    expect(m.cargasRestantes(0)).toBe(3)
  })

  it('trocar de formacao reposiciona os 11 na nova formacao', () => {
    const m = criarMotor([humano(), time('IAA', 65)], contextoDeTeste(6))
    m.avancar()
    m.aplicar({ tipo: 'tatica', time: 0, tatica: { formacao: '5-4-1' } })
    expect(m.tatica(0).formacao).toBe('5-4-1')
    const zagueiros = m.emCampo(0).filter((p) => p.vaga.posicao === 'ZAG').length
    expect(zagueiros).toBe(3)
  })

  it('plano B pelo Auxiliar: perdendo aos 60, troca para o plano 2', () => {
    const h = humano()
    h.planos = [h.planos[0], { ...h.planos[0], postura: 'tudo_ou_nada' }]
    h.auxiliar = { ...h.auxiliar, trocas: [{ minuto: 60, condicao: 'perdendo', plano: 1 }] }
    // Procura uma seed em que o humano esteja perdendo aos 60
    for (let s = 0; s < 60; s++) {
      const m = criarMotor([h, time('IAA', 72)], contextoDeTeste(s))
      while (m.estado().fase !== 'segundo_tempo' || m.estado().minuto < 61) m.avancar()
      const { placar } = m.estado()
      if (placar[0] < placar[1]) {
        expect(m.tatica(0).postura).toBe('tudo_ou_nada')
        return
      }
    }
    throw new Error('nenhuma seed com o humano perdendo aos 60')
  })

  it('"O que o Auxiliar fez": anota a troca de plano e as substituicoes automaticas do tecnico, sem mexer no jogo', () => {
    const h = humano()
    h.planos = [h.planos[0], { ...h.planos[0], postura: 'tudo_ou_nada' }]
    h.auxiliar = { ...h.auxiliar, substituirCansados: true, limiteEnergia: 80, trocas: [{ minuto: 60, condicao: 'perdendo', plano: 1 }] }
    for (let s = 0; s < 60; s++) {
      const r = simularPartida([h, time('IAA', 72)], contextoDeTeste(s))
      const acoes = r.auxiliar?.[0] ?? []
      expect(r.auxiliar?.[1]).toEqual([])
      if (!acoes.some((a) => a.tipo === 'plano')) continue
      expect(acoes.find((a) => a.tipo === 'plano')?.texto).toBe('passou para o Plano B porque perdíamos')
      expect(acoes.some((a) => a.tipo === 'cansado' && /^tirou .+ cansado \(\d+%\); entrou .+/.test(a.texto))).toBe(true)
      // So anotacao: o mesmo jogo sem o quadro daria o mesmo placar (o motor nao sorteia nada a mais)
      expect(simularPartida([h, time('IAA', 72)], contextoDeTeste(s)).placar).toEqual(r.placar)
      return
    }
    throw new Error('nenhuma seed com a regra do Auxiliar disparando')
  })

  it('o limite do Auxiliar nao trava as trocas manuais', () => {
    const h = humano()
    h.auxiliar = { ...h.auxiliar, maxSubstituicoes: 1 }
    const m = criarMotor([h, time('IAA', 65)], contextoDeTeste(8))
    while (m.estado().fase !== 'intervalo') m.avancar()
    const em = m.emCampo(0).map((p) => p.id)
    for (let i = 0; i < 3; i++) expect(m.aplicar({ tipo: 'substituir', time: 0, sai: em[10 - i], entra: m.banco(0)[1].id })).toBeNull()
  })
})

describe('jogo que precisa de vencedor', () => {
  it('empate com prorrogacao e penaltis sempre termina com vencedor', () => {
    let disputas = 0
    let prorrogacoes = 0
    for (let s = 0; s < 80; s++) {
      const r = simularPartida([time('AAA', 65), time('BBB', 65)], contextoDeTeste(s, { decisao: { prorrogacao: true, penaltis: true, agregado: [0, 0] }, importancia: 'mata_mata' }))
      expect(r.vencedor).not.toBeNull()
      if (r.eventos.some((e) => e.tipo === 'prorrogacao')) prorrogacoes++
      if (r.penaltis) {
        disputas++
        expect(r.placar[0]).toBe(r.placar[1])
        expect(r.penaltis[0]).not.toBe(r.penaltis[1])
        expect(r.vencedor).toBe(r.penaltis[0] > r.penaltis[1] ? 0 : 1)
      }
    }
    expect(prorrogacoes).toBeGreaterThan(5)
    expect(disputas).toBeGreaterThan(1)
  })

  it('agregado conta: quem venceu a ida por 2 nao precisa de prorrogacao num empate', () => {
    for (let s = 0; s < 30; s++) {
      const r = simularPartida([time('AAA', 65), time('BBB', 65)], contextoDeTeste(s, { decisao: { prorrogacao: true, penaltis: true, agregado: [2, 0] } }))
      const a = r.placar[0] + 2
      const b = r.placar[1]
      if (a !== b && !r.eventos.some((e) => e.tipo === 'prorrogacao')) expect(r.vencedor).toBe(a > b ? 0 : 1)
    }
  })

  it('treino de penaltis: comeca direto na disputa e termina com vencedor', () => {
    for (let s = 0; s < 20; s++) {
      const r = simularPartida([time('AAA', 65), time('BBB', 65)], contextoDeTeste(s, { soPenaltis: true, decisao: { prorrogacao: false, penaltis: true, agregado: [0, 0] } }))
      expect(r.placar).toEqual([0, 0])
      expect(r.penaltis).not.toBeNull()
      expect(r.vencedor).not.toBeNull()
      expect(r.eventos.some((e) => e.tipo === 'inicio')).toBe(false)
    }
  })

  it('o humano escolhe a cobranca na disputa (comando antes de cada passo)', () => {
    const h = time('HUM', 65, { controle: 'humano' })
    for (let s = 0; s < 200; s++) {
      const m = criarMotor([h, time('IAA', 65)], contextoDeTeste(s, { decisao: { prorrogacao: false, penaltis: true, agregado: [0, 0] } }))
      while (!m.terminou() && m.estado().fase !== 'penaltis') m.avancar()
      if (m.estado().fase !== 'penaltis') continue
      expect(m.aplicar({ tipo: 'mind_game', time: 0, mindGame: 'pedir_calma' })).toBeNull()
      while (!m.terminou()) {
        m.aplicar({ tipo: 'penalti_batedor', time: 0, escolha: { zona: 'dir_baixa', execucao: 'colocada' } })
        m.avancar()
      }
      const minhas = m.estado().disputa?.cobrancas.filter((c) => c.time === 0) ?? []
      expect(minhas.length).toBeGreaterThan(0)
      for (const c of minhas) expect(c.escolhaBatedor).toEqual({ zona: 'dir_baixa', execucao: 'colocada' })
      return
    }
    throw new Error('nenhuma seed foi para os penaltis')
  })
})

describe('Prancheta ao vivo (comandos so deste jogo)', () => {
  it('troca a posicao de dois jogadores em campo e ajusta a familiaridade', () => {
    const m = criarMotor([timeDeTeste('AAA', 65), timeDeTeste('BBB', 65)], contextoDeTeste(3))
    m.avancar()
    m.avancar()
    const gol = m.emCampo(0).find((p) => p.vaga.posicao === 'GOL')
    const ata = m.emCampo(0).find((p) => p.vaga.posicao === 'ATA')
    expect(gol && ata).toBeTruthy()
    if (!gol || !ata) return
    expect(m.aplicar({ tipo: 'trocar_posicao', time: 0, a: gol.id, b: ata.id })).toBeNull()
    const depois = m.emCampo(0)
    expect(depois.find((p) => p.id === gol.id)?.vaga.posicao).toBe('ATA')
    expect(depois.find((p) => p.id === ata.id)?.vaga.posicao).toBe('GOL')
    expect(depois.find((p) => p.id === ata.id)?.familiaridade).toBeLessThan(1)
    expect(m.aplicar({ tipo: 'trocar_posicao', time: 0, a: gol.id, b: gol.id })).not.toBeNull()
    expect(m.aplicar({ tipo: 'trocar_posicao', time: 0, a: gol.id, b: 'ninguem' })).not.toBeNull()
  })

  it('muda capitao e batedores so do proprio time e recusa quem nao e do elenco', () => {
    const a = timeDeTeste('AAA', 65)
    const m = criarMotor([a, timeDeTeste('BBB', 65)], contextoDeTeste(4))
    const id = a.reservas[0].id
    expect(m.aplicar({ tipo: 'batedores', time: 0, batedores: { penalti: id } })).toBeNull()
    expect(m.batedores(0).penalti).toBe(id)
    expect(m.aplicar({ tipo: 'batedores', time: 1, batedores: { penalti: id } })).not.toBeNull()
  })

  it('as mudancas ao vivo mudam o jogo de forma deterministica (mesmos comandos, mesmo resultado)', () => {
    const jogar = () => {
      const m = criarMotor([timeDeTeste('AAA', 65), timeDeTeste('BBB', 65)], contextoDeTeste(9))
      while (!m.terminou()) {
        if (m.estado().minuto === 20 && m.estado().fase === 'primeiro_tempo') m.aplicar({ tipo: 'tatica', time: 0, tatica: { estilo: 'jogo_direto', marcacao: 'pressao_alta', linha: 'alta', foco: 'pontas' } })
        m.avancar()
      }
      return m.resultado().placar
    }
    expect(jogar()).toEqual(jogar())
  })
})

describe('Marcacao individual (Prancheta ao vivo)', { timeout: 300_000 }, () => {
  const A = timeDeTeste('AAA', 65)
  const B2 = timeDeTeste('BBB', 65)
  const alvo = B2.titulares.find((j) => j.posicao === 'ATA')?.id ?? ''
  type Op = { dobrar?: boolean; chegarJunto?: boolean } | null
  const medir = (op: Op, n = 150) => {
    const r = { finAlvo: 0, enAlvo: 0, golsB: 0, cartMarc: 0, enMarc: 0, marcadores: [] as string[] }
    for (let i = 0; i < n; i++) {
      const m = criarMotor([A, B2], contextoDeTeste(9000 + i))
      if (op) expect(m.aplicar({ tipo: 'marcacao_individual', time: 0, alvoId: alvo, ...op })).toBeNull()
      const marcadores = m.marcacao(0)?.marcadores ?? []
      r.marcadores = marcadores
      while (!m.terminou()) m.avancar()
      const res = m.resultado()
      const d = res.desempenhos.find((x) => x.id === alvo)
      r.finAlvo += (d?.finalizacoes ?? 0) / n
      r.enAlvo += (d?.energiaFinal ?? 0) / n
      r.golsB += res.placar[1] / n
      for (const id of marcadores) {
        const dm = res.desempenhos.find((x) => x.id === id)
        r.cartMarc += ((dm?.amarelos ?? 0) + (dm?.vermelho ? 1 : 0)) / n
        r.enMarc += (dm?.energiaFinal ?? 0) / n / marcadores.length
      }
    }
    return r
  }

  it('aceita so jogador do rival em campo, escolhe o marcador sozinho e pode ser tirada', () => {
    const m = criarMotor([A, B2], contextoDeTeste(5))
    expect(m.aplicar({ tipo: 'marcacao_individual', time: 0, alvoId: A.titulares[3].id })).not.toBeNull()
    expect(m.aplicar({ tipo: 'marcacao_individual', time: 0, alvoId: alvo, marcadorId: A.titulares[0].id })).not.toBeNull()
    expect(m.aplicar({ tipo: 'marcacao_individual', time: 0, alvoId: alvo, dobrar: true })).toBeNull()
    const mi = m.marcacao(0)
    expect(mi?.alvoId).toBe(alvo)
    expect(mi?.marcadores).toHaveLength(2)
    expect(new Set(mi?.marcadores).size).toBe(2)
    const zagueiro = m.emCampo(0).find((p) => p.posicao === 'ZAG')?.id ?? ''
    expect(m.aplicar({ tipo: 'marcacao_individual', time: 0, alvoId: alvo, marcadorId: zagueiro })).toBeNull()
    expect(m.marcacao(0)?.marcadores).toEqual([zagueiro])
    expect(m.aplicar({ tipo: 'marcacao_individual', time: 0, alvoId: null })).toBeNull()
    expect(m.marcacao(0)).toBeNull()
  })

  it('o marcado some do jogo (dobrar mais ainda), mas o marcador cansa e o time rival acha espaco', () => {
    // 400 jogos: a diferenca de gols do time marcado e pequena e com 150 a sorte decidia
    const nada = medir(null, 400)
    const individual = medir({}, 400)
    const dobrar = medir({ dobrar: true }, 400)
    expect(individual.finAlvo).toBeLessThan(nada.finAlvo * 0.8)
    expect(dobrar.finAlvo).toBeLessThan(individual.finAlvo * 0.85)
    // Os outros do rival ganham espaco: o time marcado nao perde gols na mesma proporcao do marcado
    expect(individual.golsB).toBeGreaterThan(nada.golsB * 0.9)
    expect(individual.enMarc).toBeLessThan(70)
    expect(dobrar.cartMarc).toBeGreaterThan(individual.cartMarc)
  })

  it('chegar junto tira mais do marcado e cansa ele, com mais cartoes para quem marca', () => {
    const individual = medir({})
    const junto = medir({ chegarJunto: true })
    expect(junto.finAlvo).toBeLessThan(individual.finAlvo)
    expect(junto.enAlvo).toBeLessThan(individual.enAlvo - 4)
    expect(junto.enMarc).toBeLessThan(individual.enMarc)
    expect(junto.cartMarc).toBeGreaterThan(individual.cartMarc)
  })
})

describe('gramado e mando', { timeout: 300_000 }, () => {
  // Revisao de 2026-12-25 (auditoria final): o campo ruim vale igual para os dois e so o tapete (nivel 4+)
  // favorece o dono; antes o gramado 1 dava MAIS vantagem em casa que o 5 e a obra perdia o sentido.
  const pontosEmCasa = (gramado: number, jogos: number) => {
    let pts = 0
    for (let s = 0; s < jogos; s++) {
      const casa = timeDeTeste(`G${String.fromCharCode(65 + (s % 8))}G`, 65)
      const fora = timeDeTeste(`H${String.fromCharCode(65 + ((s * 3) % 8))}H`, 65)
      const r = simularPartida([casa, fora], contextoDeTeste(91000 + s, { gramado }))
      pts += r.vencedor === 0 ? 3 : r.vencedor === null ? 1 : 0
    }
    return pts / jogos
  }
  it('o tapete da mais vantagem ao dono que o campo esburacado', () => {
    const n = 1500
    const [g1, g3, g5] = [1, 3, 5].map((g) => pontosEmCasa(g, n))
    const resumo = `pontos em casa: gramado 1 ${g1.toFixed(3)} | 3 ${g3.toFixed(3)} | 5 ${g5.toFixed(3)}`
    expect(g5, resumo).toBeGreaterThan(g1 + 0.02)
    expect(g5, resumo).toBeGreaterThan(g3)
    // Campo ruim: igual para os dois, a vantagem em casa fica perto da do campo neutro
    expect(Math.abs(g1 - g3), resumo).toBeLessThan(0.06)
  })
})

describe('Forma A (o padrao) e o ritmo antigo', { timeout: 60_000 }, () => {
  it('2 minutos por passo: o jogo chega aos 90 em metade dos passos e a mesma seed da o mesmo jogo', () => {
    const a = time('AAA', 65)
    const b = time('BBB', 65)
    const passos = (ctx: ContextoPartida) => {
      const m = criarMotor([a, b], ctx)
      let n = 0
      while (!m.terminou() && n < 400) {
        m.avancar()
        n++
      }
      return { n, r: m.resultado() }
    }
    const antigo = passos(contextoDeTeste(321, { passoMinutos: 1 }))
    const formaA = passos(contextoDeTeste(321))
    expect(formaA.n).toBeLessThan(antigo.n * 0.6)
    expect(formaA.n).toBeGreaterThan(antigo.n * 0.4)
    expect(passos(contextoDeTeste(321)).r.placar).toEqual(formaA.r.placar)
    expect(passos(contextoDeTeste(321, { passoMinutos: 2 })).r.placar).toEqual(formaA.r.placar)
  })

  it('recalibrada: gols, faltas e cartoes como no ritmo antigo (o chute vale mais e sai falta no minuto sem lance)', () => {
    const a = time('AAA', 65)
    const b = time('BBB', 65)
    const formaA = serie(a, b, 500)
    const antigo = serie(a, b, 500, { passoMinutos: 1 })
    expect(formaA.gols).toBeGreaterThan(antigo.gols * 0.88)
    expect(formaA.gols).toBeLessThan(antigo.gols * 1.12)
    expect(formaA.faltas).toBeGreaterThan(antigo.faltas * 0.88)
    expect(formaA.faltas).toBeLessThan(antigo.faltas * 1.12)
    expect(formaA.amarelos).toBeGreaterThan(antigo.amarelos * 0.82)
    expect(formaA.amarelos).toBeLessThan(antigo.amarelos * 1.18)
    // Metade dos lances: metade das finalizacoes e dos escanteios (cada chute vale mais)
    expect(formaA.finalizacoes).toBeLessThan(antigo.finalizacoes * 0.65)
  })
})
