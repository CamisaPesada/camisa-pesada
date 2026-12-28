// Eventos Aleatorios de Partida: sorteio unico, elegibilidade, sub-eventos e efeitos no motor.
import { describe, expect, it } from 'vitest'
import { bonusDaFesta, EVENTOS_ESPECIAIS, eventoDoJogo, eventosElegiveis, fumacaAte, sortearEventoEspecial, type ElegibilidadeEvento, type EventoEspecialDoJogo } from './eventosEspeciais'
import { criarMotor, simularPartida } from './partida'
import { contextoDeTeste, timeDeTeste } from './paraTestes'
import type { Evento, Lado, TimePartida } from './tipos'

const BASE: ElegibilidadeEvento = { humanos: [true, false], horario: 'noite', importancia: 'classico', iluminacaoMandante: 2, arquibancadaMandante: 1, oficial: true }

const evento = (id: EventoEspecialDoJogo['id'], extra: Partial<EventoEspecialDoJogo> = {}): EventoEspecialDoJogo => ({
  id, lado: 0, aceito: true, sinalizadores: false, bubassauro: false, intoxicacao: false, romario: false, bencao: false, ...extra,
})

const times = (): [TimePartida, TimePartida] => [timeDeTeste('CAS', 68, { controle: 'humano' }), timeDeTeste('VIS', 68)]

describe('sorteio dos eventos', () => {
  it('cada evento so aparece onde pode', () => {
    const ids = (e: Partial<ElegibilidadeEvento>) => eventosElegiveis({ ...BASE, ...e }, () => 0).map((x) => x.id)
    expect(ids({})).toEqual(['festa_torcida', 'churrasco', 'apagao', 'caramelo'])
    // Festa so com o tecnico em casa; churrasco so em classico ou mata-mata
    expect(ids({ humanos: [false, true], importancia: 'normal' })).toEqual(['apagao', 'caramelo'])
    // Apagao: so a noite e com iluminacao 1 ou 2; caramelo: arquibancada 1 ou 2
    expect(ids({ horario: 'dia', arquibancadaMandante: 3 })).toEqual(['festa_torcida', 'churrasco'])
    expect(ids({ iluminacaoMandante: 3 })).not.toContain('apagao')
    // Amistoso: so os eventos de dentro de campo
    expect(ids({ oficial: false })).toEqual(['apagao', 'caramelo'])
    // IA x IA e treino de penaltis: nada
    expect(ids({ humanos: [false, false] })).toEqual([])
    expect(ids({ soPenaltis: true })).toEqual([])
  })

  it('e deterministico e nunca passa de 1 evento por jogo, cada um com a sua chance', () => {
    const contagem: Record<string, number> = { nenhum: 0, festa_torcida: 0, churrasco: 0, apagao: 0, caramelo: 0 }
    const n = 20000
    for (let s = 1; s <= n; s++) {
      const p = sortearEventoEspecial(s, BASE)
      expect(sortearEventoEspecial(s, BASE)).toEqual(p)
      contagem[p?.id ?? 'nenhum']++
    }
    for (const id of ['festa_torcida', 'churrasco', 'apagao', 'caramelo'] as const) expect(contagem[id] / n).toBeCloseTo(EVENTOS_ESPECIAIS[id].chance, 1)
    expect(contagem.nenhum / n).toBeCloseTo(1 - 0.33 - 0.2 - 0.05 - 0.07, 1)
  })

  it('sub-eventos so existem dentro do evento pai', () => {
    let sinal = 0
    let festas = 0
    for (let s = 1; s <= 20000; s++) {
      const p = sortearEventoEspecial(s, BASE)
      if (!p) continue
      if (p.id !== 'festa_torcida') expect(p.sinalizadores || p.bubassauro).toBe(false)
      if (p.id !== 'churrasco') expect(p.intoxicacao || p.romario).toBe(false)
      if (p.id !== 'caramelo') expect(p.bencao).toBe(false)
      if (p.bubassauro) expect(p.sinalizadores).toBe(true)
      if (p.romario) expect(p.intoxicacao).toBe(true)
      if (p.id === 'festa_torcida') {
        festas++
        if (p.sinalizadores) sinal++
      }
    }
    expect(sinal / festas).toBeCloseTo(0.2, 1)
  })

  it('dois tecnicos: o evento de dentro de campo e de um deles', () => {
    const lados = new Set<number>()
    for (let s = 1; s <= 3000; s++) {
      const p = sortearEventoEspecial(s, { ...BASE, humanos: [true, true] })
      if (p && p.id !== 'festa_torcida') lados.add(p.lado)
    }
    expect([...lados].sort()).toEqual([0, 1])
  })

  it('festa recusada ou com o Efeito Bubassauro nao da bonus', () => {
    const plano = { id: 'festa_torcida' as const, lado: 0 as const, sinalizadores: true, bubassauro: false, intoxicacao: false, romario: false, bencao: false }
    expect(bonusDaFesta(eventoDoJogo(plano, true))).toBeCloseTo(0.02)
    expect(fumacaAte(eventoDoJogo(plano, true))).toBe(18)
    expect(bonusDaFesta(eventoDoJogo(plano, null))).toBe(0)
    expect(bonusDaFesta(eventoDoJogo(plano, false))).toBe(0)
    expect(bonusDaFesta(eventoDoJogo({ ...plano, bubassauro: true }, true))).toBe(0)
    expect(bonusDaFesta(eventoDoJogo({ ...plano, sinalizadores: false }, true))).toBeCloseTo(0.01)
    // Apagao e caramelo nao dependem de resposta
    expect(eventoDoJogo({ ...plano, id: 'apagao' }, null)?.aceito).toBe(true)
  })
})

const doEvento = (eventos: readonly Evento[], momento: Evento['especial']) => eventos.filter((e) => e.especial === momento)

describe('eventos no motor', () => {
  it('sem evento o jogo e exatamente o mesmo de antes', () => {
    for (const seed of [11, 12, 13]) {
      const a = simularPartida(times(), contextoDeTeste(seed))
      const b = simularPartida(times(), contextoDeTeste(seed, { eventoEspecial: null }))
      expect(b.placar).toEqual(a.placar)
      expect(b.eventos.length).toBe(a.eventos.length)
    }
  })

  it('festa com sinalizadores: fumaca ate os 18 e narracao no apito', () => {
    const m = criarMotor(times(), contextoDeTeste(5, { eventoEspecial: evento('festa_torcida', { sinalizadores: true }) }))
    expect(m.estado().especial?.fumaca).toBe(true)
    const inicio = m.avancar()
    expect(inicio.some((e) => e.especial === 'sinalizadores')).toBe(true)
    // Forma A: o relogio anda de 2 em 2 minutos (16, 18...)
    while (m.estado().minuto < 16) m.avancar()
    expect(m.estado().especial?.fumaca).toBe(true)
    while (m.estado().minuto < 18) m.avancar()
    expect(m.estado().especial?.fumaca).toBe(false)
    expect(doEvento(m.eventos(), 'fumaca_some')).toHaveLength(1)
  })

  it('churrasco com intoxicacao: 2 enjoados perdem energia aos 15 e o Romario mata na area', () => {
    const ctx = contextoDeTeste(21, { eventoEspecial: evento('churrasco', { intoxicacao: true, romario: true }) })
    const m = criarMotor(times(), ctx)
    m.avancar()
    while (m.estado().minuto < 14) m.avancar()
    const antes = new Map(m.emCampo(0).map((p) => [p.id, p.energia]))
    m.avancar()
    const esp = m.estado().especial
    expect(esp?.enjoados).toHaveLength(2)
    expect(esp?.romarioId).not.toBeNull()
    for (const id of esp?.enjoados ?? []) expect((antes.get(id) ?? 0) - (m.emCampo(0).find((p) => p.id === id)?.energia ?? 0)).toBeGreaterThanOrEqual(30)
    expect(m.emCampo(0).filter((p) => p.enjoado)).toHaveLength(2)
    expect(doEvento(m.eventos(), 'intoxicacao')).toHaveLength(1)
    expect(doEvento(m.eventos(), 'romario')).toHaveLength(1)
  })

  it('Modo Romario faz o centroavante marcar mais (300 jogos)', { timeout: 120_000 }, () => {
    let com = 0
    let sem = 0
    const jogar = (seed: number, romario: boolean) => {
      const m = criarMotor(times(), contextoDeTeste(seed, { eventoEspecial: evento('churrasco', { intoxicacao: true, romario }) }))
      while (!m.terminou()) m.avancar()
      return m
    }
    for (let s = 0; s < 300; s++) {
      const a = jogar(3000 + s, true)
      const id = a.estado().especial?.romarioId
      expect(id).toBeTruthy()
      // O mesmo jogador no mesmo jogo sem o Modo Romario
      com += a.resultado().desempenhos.find((d) => d.id === id)?.gols ?? 0
      sem += jogar(3000 + s, false).resultado().desempenhos.find((d) => d.id === id)?.gols ?? 0
    }
    expect(com).toBeGreaterThan(sem)
  })

  it('apagao: espera a escolha, escurece e a luz volta depois', () => {
    let achou = false
    for (let seed = 1; seed < 40 && !achou; seed++) {
      const m = criarMotor(times(), contextoDeTeste(seed, { eventoEspecial: evento('apagao') }))
      while (!m.terminou() && !m.estado().especial?.apagaoPendente) m.avancar()
      if (m.terminou()) continue
      achou = true
      const e = m.estado()
      expect(e.fase).toBe('segundo_tempo')
      expect(e.placar[0]).toBeLessThanOrEqual(e.placar[1])
      expect(e.especial?.escuro).toBe(true)
      expect(m.aplicar({ tipo: 'apagao', time: 1, escolha: 'pressionar' })).not.toBeNull()
      expect(m.aplicar({ tipo: 'apagao', time: 0, escolha: 'pressionar' })).toBeNull()
      const minuto = e.minuto
      const passo = m.avancar()
      expect(passo.some((x) => x.especial === 'apagao_escolha')).toBe(true)
      expect(m.estado().minuto).toBe(minuto)
      expect(m.estado().especial?.escolhaApagao).toBe('pressionar')
      while (!m.terminou() && m.estado().minuto <= minuto + 5) m.avancar()
      if (!m.terminou()) expect(m.estado().especial?.escuro).toBe(false)
    }
    expect(achou).toBe(true)
  })

  it('pressionar no escuro faz o time do tecnico levar mais vermelhos (300 jogos)', { timeout: 120_000 }, () => {
    const vermelhos = (escolha: 'esfriar' | 'pressionar') => {
      let v = 0
      for (let s = 0; s < 300; s++) {
        const m = criarMotor(times(), contextoDeTeste(5000 + s, { eventoEspecial: evento('apagao') }))
        while (!m.terminou()) {
          if (m.estado().especial?.apagaoPendente) m.aplicar({ tipo: 'apagao', time: 0, escolha })
          m.avancar()
        }
        v += m.resultado().estatisticas[0].vermelhos
      }
      return v
    }
    expect(vermelhos('pressionar')).toBeGreaterThan(vermelhos('esfriar'))
  })

  it('caramelo sorteado sempre entra em campo, mesmo com o time do tecnico muito mais fraco ou mais forte', () => {
    for (const [a, b] of [[55, 72], [68, 68], [75, 55]]) {
      for (let seed = 1; seed <= 25; seed++) {
        const lado = (seed % 2) as Lado
        const ts: [TimePartida, TimePartida] = [timeDeTeste('CAS', a, { controle: 'humano' }), timeDeTeste('VIS', b, { controle: 'humano' })]
        const m = criarMotor(ts, contextoDeTeste(seed, { eventoEspecial: { ...evento('caramelo', { bencao: false }), lado } }))
        while (!m.terminou() && !m.estado().especial?.caramelo) m.avancar()
        expect(m.terminou(), `${a}x${b} seed ${seed}`).toBe(false)
        // Entra antes do fim (sobra tempo para o show inteiro)
        expect(m.estado().minuto).toBeLessThan(80)
      }
    }
  })

  it('caramelo: anula o contra-ataque do rival e a bola fica 5 minutos sem rolar', () => {
    let achou = false
    for (let seed = 1; seed < 40 && !achou; seed++) {
      const m = criarMotor(times(), contextoDeTeste(seed, { eventoEspecial: evento('caramelo', { bencao: true }) }))
      while (!m.terminou() && !m.estado().especial?.caramelo) m.avancar()
      if (m.terminou()) continue
      achou = true
      const minuto = m.estado().minuto
      const total = m.eventos().length
      while (m.estado().minuto < minuto + 4) m.avancar()
      // Bola parada: o relogio passa sem nenhum lance novo
      expect(m.eventos().slice(total).filter((e) => e.tipo !== 'especial' && e.tipo !== 'intervalo' && e.tipo !== 'inicio_segundo_tempo' && e.tipo !== 'lesao' && e.tipo !== 'substituicao')).toHaveLength(0)
      while (m.estado().minuto < minuto + 5) m.avancar()
      expect(doEvento(m.eventos(), 'caramelo_sai')).toHaveLength(1)
      expect(m.estado().especial?.bencaoRestante).toBe(2)
    }
    expect(achou).toBe(true)
  })

  it('caramelo com Bencao: o relogio corre durante o show (1 trecho por minuto) e a Bencao e narrada quando ele chega na trave', () => {
    let achou = false
    const C = EVENTOS_ESPECIAIS.caramelo
    for (let seed = 1; seed < 40 && !achou; seed++) {
      const m = criarMotor(times(), contextoDeTeste(seed, { eventoEspecial: evento('caramelo', { bencao: true }) }))
      let passo: readonly Evento[] = []
      while (!m.terminou() && !m.estado().especial?.caramelo) passo = m.avancar()
      if (m.terminou() || m.estado().minuto > 80) continue
      achou = true
      const entrada = passo.find((e) => e.especial === 'caramelo')
      expect(entrada?.acao).toBeDefined()
      // Junta os trechos do show passo a passo, com o minuto de cada um
      const trechos: { minuto: number; de: number; ate: number; segundos: number }[] = []
      const guardar = () => {
        for (const a of m.roteiro()) if (a.a === 'pausa' && a.motivo === 'caramelo') trechos.push({ minuto: m.estado().minuto, de: a.de ?? 0, ate: a.ate ?? 1, segundos: a.segundos })
      }
      guardar()
      let bencao: Evento | undefined
      let minutoBencao = -1
      while (!m.terminou() && trechos.length > 0 && trechos[trechos.length - 1].ate < 1) {
        const ev = m.avancar()
        guardar()
        const b = ev.find((e) => e.especial === 'bencao')
        if (b) {
          bencao = b
          minutoBencao = m.estado().minuto
        }
      }
      // O show inteiro, em ordem e sem buracos, espalhado por varios minutos (o relogio nao para)
      expect(trechos[0].de).toBe(0)
      expect(trechos[trechos.length - 1].ate).toBe(1)
      for (let i = 1; i < trechos.length; i++) expect(trechos[i].de).toBeCloseTo(trechos[i - 1].ate, 9)
      expect(trechos.reduce((s, t) => s + t.segundos, 0)).toBeCloseTo(C.segundosNaTela, 5)
      expect(new Set(trechos.map((t) => t.minuto)).size).toBe(C.minutos)
      // A Bencao vem depois da entrada, no ponto em que ele chega na trave
      expect(minutoBencao).toBeGreaterThan(entrada!.minuto)
      expect(trechos.some((t) => t.ate === C.bencao.chegaNaTrave)).toBe(true)
      expect(bencao?.texto).toContain(`${C.bencao.defesas} próximas bolas`)
      expect(bencao?.texto).toContain('trave')
    }
    expect(achou).toBe(true)
  })

  it('narracao dos eventos: cada momento descreve a cena e o efeito no jogo', () => {
    const textos = (ev: Parameters<typeof evento>[0], extra: Parameters<typeof evento>[1]) => {
      const m = criarMotor(times(), contextoDeTeste(11, { eventoEspecial: evento(ev, extra) }))
      while (!m.terminou() && m.estado().minuto < 20) m.avancar()
      return m.eventos().filter((e) => e.especial)
    }
    const festa = textos('festa_torcida', { sinalizadores: true, bubassauro: true })
    expect(festa.find((e) => e.especial === 'festa')?.texto).toMatch(/\+1% de força/)
    expect(festa.find((e) => e.especial === 'sinalizadores')?.texto).toMatch(/^Sua torcida levou sinalizadores e fumaças e a neblina tomou conta do campo\./)
    expect(festa.find((e) => e.especial === 'sinalizadores')?.texto).toContain("até os 18'")
    expect(festa.find((e) => e.especial === 'bubassauro')?.texto).toMatch(/^Efeito Flávio Bubassauro sumindo na neblina, os bônus de mandante foram anulados\./)
    expect(festa.find((e) => e.especial === 'fumaca_some')?.texto).toContain('Radar de volta')
    const churrasco = textos('churrasco', { intoxicacao: true })
    expect(churrasco.find((e) => e.especial === 'churrasco')?.texto).toContain('+3 de moral e +3 de entrosamento')
    expect(churrasco.find((e) => e.especial === 'intoxicacao')?.texto).toContain('-30 de energia')
    for (const e of [...festa, ...churrasco]) expect(e.texto.length, e.especial).toBeGreaterThan(60)
  })

  it('Bencao do Caramelo: o rival sofre menos gols do que marcaria (300 jogos)', { timeout: 120_000 }, () => {
    const golsDoRival = (bencao: boolean) => {
      let g = 0
      for (let s = 0; s < 300; s++) g += simularPartida(times(), contextoDeTeste(7000 + s, { eventoEspecial: evento('caramelo', { bencao }) })).placar[1]
      return g
    }
    expect(golsDoRival(true)).toBeLessThan(golsDoRival(false))
  })
})
