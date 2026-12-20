// Fidelidade da Transmissao: o roteiro de cada passo conta exatamente o que o motor decidiu.
import { describe, expect, it } from 'vitest'
import { criarMotor } from './partida'
import { contextoDeTeste, timeDeTeste } from './paraTestes'
import type { Acao, Evento, Lado } from './tipos'

interface Passo {
  roteiro: readonly Acao[]
  eventos: Evento[]
  emCampo: [Set<string>, Set<string>]
}

function jogar(seed: number, opcoes: Parameters<typeof contextoDeTeste>[1] = {}): Passo[] {
  const m = criarMotor([timeDeTeste('AAA', 64), timeDeTeste('BBB', 66)], contextoDeTeste(seed, opcoes))
  const passos: Passo[] = []
  while (!m.terminou()) {
    // Antes do passo: quem esta em campo (o roteiro pode trazer trocas e expulsoes no meio)
    const antes: [Set<string>, Set<string>] = [new Set(m.emCampo(0).map((p) => p.id)), new Set(m.emCampo(1).map((p) => p.id))]
    const eventos = m.avancar()
    for (const l of [0, 1] as const) for (const p of m.emCampo(l)) antes[l].add(p.id)
    passos.push({ roteiro: [...m.roteiro()], eventos, emCampo: antes })
  }
  return passos
}

const ids = (a: Acao): string[] => {
  switch (a.a) {
    case 'passe':
      return [a.de, a.para]
    case 'desarme':
      return [a.jogadorId, a.vitimaId]
    case 'drible':
      return [a.jogadorId, a.marcadorId]
    case 'chute':
      return [a.jogadorId, a.goleiroId, ...(a.bloqueadorId ? [a.bloqueadorId] : [])]
    case 'conduz':
      return [a.jogadorId, ...(a.marcadorId ? [a.marcadorId] : [])]
    case 'apito':
      return [...(a.jogadorId ? [a.jogadorId] : []), ...(a.vitimaId ? [a.vitimaId] : [])]
    case 'bola_parada':
      return [a.batedorId]
    case 'gol':
      return [a.autorId]
    case 'troca':
      return [a.saiId, a.entraId]
    case 'pausa':
      return []
    default:
      return [a.jogadorId]
  }
}

describe('roteiro da transmissao', () => {
  it('todo jogador do roteiro estava em campo, e passes sao entre companheiros', () => {
    for (let s = 0; s < 40; s++) {
      for (const p of jogar(s)) {
        const timeDe = (id: string): Lado | null => (p.emCampo[0].has(id) ? 0 : p.emCampo[1].has(id) ? 1 : null)
        for (const a of p.roteiro) {
          for (const id of ids(a)) expect(timeDe(id), `${a.a} com ${id}`).not.toBeNull()
          if (a.a === 'passe') expect(timeDe(a.de)).toBe(timeDe(a.para))
          if (a.a === 'desarme') expect(timeDe(a.jogadorId)).not.toBe(timeDe(a.vitimaId))
          if (a.a === 'drible') expect(timeDe(a.jogadorId)).not.toBe(timeDe(a.marcadorId))
          if (a.a === 'chute') expect(timeDe(a.jogadorId)).not.toBe(timeDe(a.goleiroId))
        }
      }
    }
  })

  it('a bola nunca pula: cada toque parte de quem estava com ela', () => {
    for (let s = 0; s < 40; s++) {
      let dono: string | null = null
      for (const p of jogar(s, { decisao: { prorrogacao: true, penaltis: true, agregado: [0, 0] } })) {
        for (const a of p.roteiro) {
          if (a.a === 'passe' || a.a === 'conduz' || a.a === 'drible' || a.a === 'cera') {
            const quem = a.a === 'passe' ? a.de : a.jogadorId
            if (dono !== null) expect(quem, `${a.a} sem a bola`).toBe(dono)
            dono = a.a === 'passe' ? a.para : a.jogadorId
          } else if (a.a === 'desarme') {
            if (dono !== null) expect(a.vitimaId).toBe(dono)
            dono = a.jogadorId
          } else if (a.a === 'chute') {
            if (dono !== null) expect(a.jogadorId).toBe(dono)
            dono = a.resultado === 'defesa' ? a.goleiroId : null
          } else if (a.a === 'domina') dono = a.jogadorId
          else if (a.a === 'bola_parada') dono = a.batedorId
          else if (a.a === 'troca') {
            if (dono === a.saiId) dono = a.entraId
          } else if (a.a === 'corte' || a.a === 'apito' || a.a === 'gol') dono = null
        }
      }
    }
  })

  it('cada gol do placar tem chute certeiro do autor e o evento aparece quando a bola entra', () => {
    let gols = 0
    for (let s = 0; s < 60; s++) {
      for (const p of jogar(s)) {
        const golsDoPasso = p.eventos.filter((e) => e.tipo === 'gol')
        const acoesGol = p.roteiro.filter((a) => a.a === 'gol')
        expect(acoesGol.length).toBe(golsDoPasso.length)
        for (const e of golsDoPasso) {
          gols++
          expect(e.acao).toBeDefined()
          const chute = p.roteiro[(e.acao ?? 0) - 1]
          expect(chute.a).toBe('chute')
          if (chute.a === 'chute') {
            expect(chute.resultado).toBe('gol')
            expect(chute.jogadorId).toBe(e.jogadorId)
          }
          expect(p.roteiro[e.acao ?? 0]).toEqual({ a: 'gol', time: e.time, autorId: e.jogadorId })
        }
        // Chute que entrou sempre vira gol, e o resultado bate com a narracao
        for (const [i, a] of p.roteiro.entries()) {
          if (a.a !== 'chute') continue
          if (a.resultado === 'gol') expect(p.roteiro[i + 1]?.a).toBe('gol')
          const e = p.eventos.find((x) => x.acao === i + 1 && ['defesa', 'fora', 'trave', 'bloqueio', 'gol', 'penalti_perdido', 'cobranca'].includes(x.tipo))
          if (e?.tipo === 'defesa') expect(a.resultado).toBe('defesa')
          if (e?.tipo === 'fora') expect(a.resultado).toBe('fora')
          if (e?.tipo === 'trave') expect(['trave', 'travessao']).toContain(a.resultado)
          if (e?.tipo === 'bloqueio') expect(a.resultado).toBe('bloqueio')
        }
      }
    }
    expect(gols).toBeGreaterThan(80)
  })

  it('o chute que entra cruza a linha dentro do gol; o que vai fora passa longe dele', () => {
    for (let s = 0; s < 30; s++) {
      for (const p of jogar(s)) {
        for (const a of p.roteiro) {
          if (a.a !== 'chute') continue
          const dentro = Math.abs(a.destino.x - 50) < 5.4 && a.destino.z < 2.44
          if (a.resultado === 'gol' || a.resultado === 'defesa') expect(dentro).toBe(true)
          if (a.resultado === 'fora') expect(dentro).toBe(false)
        }
      }
    }
  })

  it('apitos, cartoes, escanteios e trocas do roteiro batem com a narracao', () => {
    for (let s = 0; s < 40; s++) {
      for (const p of jogar(s)) {
        const conta = (f: (a: Acao) => boolean) => p.roteiro.filter(f).length
        const ev = (t: Evento['tipo']) => p.eventos.filter((e) => e.tipo === t).length
        expect(conta((a) => a.a === 'cartao' && a.cor === 'amarelo')).toBe(ev('amarelo'))
        expect(conta((a) => a.a === 'cartao' && a.cor === 'vermelho')).toBe(ev('vermelho'))
        expect(conta((a) => a.a === 'bola_parada' && a.tipo === 'escanteio')).toBe(ev('escanteio'))
        expect(conta((a) => a.a === 'apito' && a.motivo === 'penalti')).toBe(ev('penalti'))
        expect(conta((a) => a.a === 'lesao')).toBe(ev('lesao'))
        expect(conta((a) => a.a === 'troca')).toBe(ev('substituicao'))
      }
    }
  })

  it('a troca pedida entre dois minutos entra no comeco do proximo roteiro', () => {
    const m = criarMotor([timeDeTeste('AAA', 64), timeDeTeste('BBB', 66)], contextoDeTeste(3))
    for (let i = 0; i < 20; i++) m.avancar()
    const sai = m.emCampo(0)[5].id
    const entra = m.banco(0)[0].id
    expect(m.aplicar({ tipo: 'substituir', time: 0, sai, entra })).toBeNull()
    m.avancar()
    expect(m.roteiro()[0]).toEqual({ a: 'troca', time: 0, saiId: sai, entraId: entra })
  })

  it('pre-jogo: o primeiro minuto comeca pela saida de bola no meio-campo', () => {
    const m = criarMotor([timeDeTeste('AAA', 64), timeDeTeste('BBB', 66)], contextoDeTeste(9))
    m.avancar()
    m.avancar()
    const a = m.roteiro()[0]
    expect(a.a).toBe('bola_parada')
    if (a.a === 'bola_parada') {
      expect(a.tipo).toBe('saida')
      expect(a.ponto).toEqual({ x: 50, y: 50 })
    }
  })
})
