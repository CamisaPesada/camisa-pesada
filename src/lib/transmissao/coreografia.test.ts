// A transmissao mostra o jogo que o motor jogou: a bola faz o que o roteiro manda e termina onde
// o motor decidiu (gol dentro do gol, passe no pe do receptor), sem ninguem sair voando do campo.
import { describe, expect, it } from 'vitest'
import { criarMotor, type Motor } from '../motor/partida'
import { contextoDeTeste, timeDeTeste } from '../motor/paraTestes'
import type { Acao, Lado } from '../motor/tipos'
import { NOTA_GRANDE_FASE, Transmissao, type EstadoDosTimes, type InfoJogador } from './coreografia'
import { COMPRIMENTO, LARGURA, MEIO_GOL, MEIO_Z, distancia, golAtacado } from './geometria'

const DT = 1 / 30

function montar(seed: number) {
  const times = [timeDeTeste('AAA', 64), timeDeTeste('BBB', 66)] as const
  const m = criarMotor([times[0], times[1]], contextoDeTeste(seed))
  const info = new Map<string, InfoJogador>()
  for (const l of [0, 1] as const) for (const j of [...times[l].titulares, ...times[l].reservas]) info.set(j.id, { id: j.id, time: l, velocidade: j.ficha.velocidade })
  const estado = (): EstadoDosTimes => ({ emCampo: [m.emCampo(0), m.emCampo(1)], taticas: [m.tatica(0), m.tatica(1)], disputa: m.estado().fase === 'penaltis' })
  return { m, tv: new Transmissao(info, estado()), estado, info }
}

/** Toca o roteiro inteiro; `aoConcluir(acao)` roda logo depois de cada acao terminar. */
function assistir(tv: Transmissao, roteiro: readonly Acao[], aoConcluir: (a: Acao) => void, aoQuadro?: () => void): number {
  let tempo = 0
  let feitas = 0
  while (!tv.terminou()) {
    tv.atualizar(DT)
    tempo += DT
    while (feitas < tv.concluidas) aoConcluir(roteiro[feitas++])
    aoQuadro?.()
    if (tempo > 120) throw new Error('roteiro nao termina')
  }
  return tempo
}

function jogo(seed: number, cada: (ctx: { m: Motor; tv: Transmissao; a: Acao; roteiro: readonly Acao[] }) => void, aoQuadro?: (tv: Transmissao) => void) {
  const { m, tv, estado } = montar(seed)
  const tempos: number[] = []
  while (!m.terminou()) {
    m.avancar()
    const roteiro = [...m.roteiro()]
    tv.carregar(roteiro, estado())
    tempos.push(assistir(tv, roteiro, (a) => cada({ m, tv, a, roteiro }), aoQuadro ? () => aoQuadro(tv) : undefined))
  }
  return tempos
}

describe('transmissao (coreografia)', { timeout: 120_000 }, () => {
  it('parada do caramelo: o quadro mostra o progresso do show e a bola fica parada ate acabar', () => {
    const { tv, estado } = montar(3)
    const roteiro: Acao[] = [{ a: 'pausa', motivo: 'caramelo', segundos: 12 }]
    tv.carregar(roteiro, estado())
    const bola0 = { ...tv.quadro().bola }
    const progressos: number[] = []
    assistir(tv, roteiro, () => {}, () => {
      const q = tv.quadro()
      if (q.especial) {
        expect(q.especial.motivo).toBe('caramelo')
        progressos.push(q.especial.progresso)
        expect(Math.hypot(q.bola.x - bola0.x, q.bola.z - bola0.z)).toBeLessThan(0.5)
        expect(q.portador).toBeNull()
      }
    })
    // O show dura a parada inteira (12 s no ritmo 1x) e termina antes do jogo voltar
    expect(progressos.length).toBeGreaterThan(300)
    expect(progressos.every((p, i) => i === 0 || p >= progressos[i - 1])).toBe(true)
    expect(tv.quadro().especial).toBeUndefined()
  })

  it('parada do caramelo em 2 trechos (Bencao no meio): o show continua sem pular nem sumir', () => {
    const { tv, estado } = montar(3)
    const roteiro: Acao[] = [
      { a: 'pausa', motivo: 'caramelo', segundos: 3, de: 0, ate: 0.25 },
      { a: 'pausa', motivo: 'caramelo', segundos: 9, de: 0.25, ate: 1 },
    ]
    tv.carregar(roteiro, estado())
    const progressos: number[] = []
    let semCachorroNoMeio = 0
    assistir(tv, roteiro, () => {}, () => {
      const q = tv.quadro()
      if (q.especial) progressos.push(q.especial.progresso)
      else if (progressos.length > 0 && progressos[progressos.length - 1] < 0.999) semCachorroNoMeio++
    })
    expect(semCachorroNoMeio).toBe(0)
    expect(progressos.every((p, i) => i === 0 || (p >= progressos[i - 1] && p - progressos[i - 1] < 0.05))).toBe(true)
    expect(progressos.some((p) => p > 0.2 && p < 0.3)).toBe(true)
    expect(tv.quadro().especial).toBeUndefined()
  })

  it('a cabecada do cruzamento sai na area, com a bola no alto (teste dos amigos em 2026-12-29)', () => {
    let cabecadas = 0
    for (const seed of [1, 2, 3, 5, 9, 12]) {
      jogo(seed, ({ tv, a }) => {
        if (a.a !== 'chute' || !a.cabeca) return
        const autor = tv.quadro().jogadores.find((j) => j.id === a.jogadorId)
        if (!autor) return
        cabecadas++
        // Antes o cruzamento ia ate onde o cabeceador estava e saia "cabeceio do meio de campo"
        expect(Math.abs(autor.x - golAtacado(autor.time))).toBeLessThan(26)
      })
    }
    expect(cabecadas).toBeGreaterThan(10)
  })

  it('o gol do motor entra no gol certo, e o passe chega no pe do receptor', () => {
    let gols = 0
    let passes = 0
    for (const seed of [1, 2, 3, 4]) {
      jogo(seed, ({ tv, a, roteiro }) => {
        const q = tv.quadro()
        // A proxima acao pode tirar a bola na hora (escanteio, rebote): so confere quando ela fica
        const prox = roteiro[roteiro.indexOf(a) + 1]
        const segue = !prox || (prox.a !== 'bola_parada' && prox.a !== 'domina' && prox.a !== 'corte')
        if (a.a === 'chute' && a.resultado === 'gol') {
          gols++
          const autor = q.jogadores.find((j) => j.id === a.jogadorId)
          expect(autor).toBeDefined()
          const gol = golAtacado(autor?.time ?? 0)
          expect(Math.abs(q.bola.x - gol)).toBeLessThan(2.5)
          expect(Math.abs(q.bola.z - MEIO_Z)).toBeLessThan(MEIO_GOL)
          expect(q.bola.y).toBeLessThan(2.44)
        }
        if (a.a === 'passe' && segue) {
          passes++
          const r = q.jogadores.find((j) => j.id === a.para)
          if (r) expect(distancia({ x: q.bola.x, z: q.bola.z }, r)).toBeLessThan(2.5)
        }
        if (a.a === 'chute' && a.resultado === 'defesa' && segue) expect(q.portador).toBe(a.goleiroId)
        if (a.a === 'desarme' && segue) expect(q.portador).toBe(a.jogadorId)
      })
    }
    expect(gols).toBeGreaterThan(3)
    expect(passes).toBeGreaterThan(500)
  })

  it('escanteio so depois da bola sair pela linha de fundo (defesa, bloqueio ou corte)', () => {
    let escanteios = 0
    for (const seed of [3, 7, 11]) {
      const { m, tv, estado } = montar(seed)
      while (!m.terminou()) {
        m.avancar()
        const roteiro = [...m.roteiro()]
        tv.carregar(roteiro, estado())
        // A bola cruzou a linha de fundo enquanto a acao de antes do escanteio rolava?
        let saiu = false
        let acaoAtual = -1
        assistir(tv, roteiro, () => {}, () => {
          if (tv.concluidas !== acaoAtual) {
            const prox = roteiro[tv.concluidas]
            if (prox?.a === 'bola_parada' && prox.tipo === 'escanteio') {
              escanteios++
              expect(saiu, `${roteiro[tv.concluidas - 1]?.a} antes do escanteio nao tirou a bola`).toBe(true)
            }
            acaoAtual = tv.concluidas
            saiu = false
          }
          const x = tv.quadro().bola.x
          if (x < 0 || x > COMPRIMENTO) saiu = true
        })
      }
    }
    expect(escanteios).toBeGreaterThan(10)
  })

  it('ninguem sai do estadio, a bola nao some e o roteiro sempre termina', () => {
    const tempos = jogo(7, () => {}, (tv) => {
      const q = tv.quadro()
      for (const j of q.jogadores) {
        expect(Number.isFinite(j.x) && Number.isFinite(j.z)).toBe(true)
        expect(j.x).toBeGreaterThan(-4)
        expect(j.x).toBeLessThan(COMPRIMENTO + 4)
        expect(j.z).toBeGreaterThan(-4)
        expect(j.z).toBeLessThan(LARGURA + 4)
      }
      expect(Number.isFinite(q.bola.x + q.bola.z + q.bola.y)).toBe(true)
      expect(q.bola.y).toBeGreaterThanOrEqual(0)
      expect(q.bola.y).toBeLessThan(14)
    })
    const passos = tempos.filter((t) => t > 1)
    // Ritmo 1x: na Forma A cada passo e 2 minutos de jogo; um minuto dura alguns segundos na tela (~7,7 s)
    const porMinuto = passos.reduce((s, t) => s + t, 0) / passos.length / 2
    expect(porMinuto).toBeGreaterThan(2.5)
    expect(porMinuto).toBeLessThan(10)
  })

  it('22 em campo o tempo todo (menos expulsos), e a troca troca o boneco', () => {
    jogo(11, ({ m, tv, a }) => {
      const q = tv.quadro()
      if (a.a === 'troca') expect(q.jogadores.some((j) => j.id === a.entraId)).toBe(true)
      const noMotor = m.emCampo(0).length + m.emCampo(1).length
      expect(q.jogadores.length).toBeGreaterThanOrEqual(noMotor - 2)
      expect(q.jogadores.length).toBeLessThanOrEqual(noMotor + 4)
    })
  })

  it('pressao alta manda mais gente na bola do que marcacao leve', () => {
    const medir = (marcacao: 'leve' | 'pressao_alta') => {
      const { m, tv, estado } = montar(5)
      m.aplicar({ tipo: 'tatica', time: 1, tatica: { marcacao } })
      let perto = 0
      let quadros = 0
      for (let i = 0; i < 30 && !m.terminou(); i++) {
        m.avancar()
        tv.carregar(m.roteiro(), estado())
        assistir(tv, m.roteiro(), () => {}, () => {
          const q = tv.quadro()
          const dono = q.jogadores.find((j) => j.id === q.portador)
          if (!dono || dono.time !== 0) return
          quadros++
          perto += q.jogadores.filter((j) => j.time === 1 && distancia(j, q.bola) < 4).length
        })
      }
      return perto / Math.max(1, quadros)
    }
    expect(medir('pressao_alta')).toBeGreaterThan(medir('leve'))
  })

  it('linha alta joga mais longe do proprio gol que linha baixa', () => {
    const medir = (linha: 'baixa' | 'alta') => {
      const { m, tv, estado } = montar(8)
      m.aplicar({ tipo: 'tatica', time: 1, tatica: { linha } })
      let soma = 0
      let n = 0
      for (let i = 0; i < 25 && !m.terminou(); i++) {
        m.avancar()
        tv.carregar(m.roteiro(), estado())
        assistir(tv, m.roteiro(), () => {}, () => {
          const q = tv.quadro()
          const zagueiros = q.jogadores.filter((j) => j.time === 1 && !j.goleiro)
          soma += Math.min(...zagueiros.map((j) => COMPRIMENTO - j.x))
          n++
        })
      }
      return soma / n
    }
    expect(medir('alta')).toBeGreaterThan(medir('baixa') + 5)
  })

  it('o replay repete o lance igualzinho e termina onde o lance terminou', () => {
    let replays = 0
    // Procura um jogo com gol (o teste nao pode depender do placar de uma semente so)
    for (let semente = 3; semente < 12 && replays === 0; semente++) {
    const { m, tv, estado } = montar(semente)
    for (let i = 0; i < 120 && !m.terminou() && replays < 3; i++) {
      const foto = tv.fotografia()
      const eventos = m.avancar()
      const roteiro = m.roteiro()
      const depois = estado()
      tv.carregar(roteiro, depois)
      const original: Array<[number, number]> = []
      assistir(tv, roteiro, () => {}, () => original.push([tv.quadro().bola.x, tv.quadro().bola.z]))
      if (!eventos.some((e) => e.tipo === 'gol')) continue
      const fim = tv.quadro()
      tv.restaurar(foto, roteiro, depois)
      const repetido: Array<[number, number]> = []
      assistir(tv, roteiro, () => {}, () => repetido.push([tv.quadro().bola.x, tv.quadro().bola.z]))
      expect(repetido.length).toBe(original.length)
      repetido.forEach(([x, z], k) => {
        expect(x).toBeCloseTo(original[k][0], 6)
        expect(z).toBeCloseTo(original[k][1], 6)
      })
      expect(tv.quadro().jogadores.map((j) => [j.id, Math.round(j.x * 100)])).toEqual(fim.jogadores.map((j) => [j.id, Math.round(j.x * 100)]))
      replays++
    }
    }
    expect(replays).toBeGreaterThan(0)
  })

  it('penalti esperando o duelo: batedor a uns passos da marca para a corrida, goleiro rival na linha, o resto fora da area', () => {
    const { m, tv } = montar(4)
    const batedor = m.emCampo(0).find((p) => p.vaga.posicao === 'ATA')
    expect(batedor).toBeDefined()
    tv.prepararPenalti(0, batedor?.id ?? '')
    for (let i = 0; i < 400; i++) tv.atualizar(0.05)
    const q = tv.quadro()
    expect(q.bola.x).toBeCloseTo(COMPRIMENTO - 11, 0)
    const b = q.jogadores.find((j) => j.id === batedor?.id)
    const espera = distancia(b ?? { x: 0, z: 0 }, q.bola)
    expect(espera).toBeGreaterThan(2)
    expect(espera).toBeLessThan(4)
    const goleiro = q.jogadores.find((j) => j.time === 1 && j.goleiro)
    expect(COMPRIMENTO - (goleiro?.x ?? 0)).toBeLessThan(1.5)
    for (const j of q.jogadores) {
      if (j.id === batedor?.id || j.goleiro) continue
      const naArea = j.x > COMPRIMENTO - 16.5 && Math.abs(j.z - MEIO_Z) < 20.16
      expect(naArea).toBe(false)
    }
  })
})

describe('transmissao: disputa de penaltis', () => {
  it('as cobrancas dos dois times vao para o gol da direita, no canto escolhido, e o goleiro pula para o canto dele', () => {
    const times = [timeDeTeste('AAA', 64), timeDeTeste('BBB', 66)] as const
    const m = criarMotor([times[0], times[1]], contextoDeTeste(7, { soPenaltis: true, decisao: { prorrogacao: false, penaltis: true, agregado: [0, 0] } }))
    const info = new Map<string, InfoJogador>()
    for (const l of [0, 1] as const) for (const j of [...times[l].titulares, ...times[l].reservas]) info.set(j.id, { id: j.id, time: l, velocidade: j.ficha.velocidade })
    const estado = (): EstadoDosTimes => ({ emCampo: [m.emCampo(0), m.emCampo(1)], taticas: [m.tatica(0), m.tatica(1)], disputa: m.estado().fase === 'penaltis' })
    const tv = new Transmissao(info, estado())
    const cobrancas: Lado[] = []
    while (!m.terminou()) {
      m.avancar()
      const roteiro = [...m.roteiro()]
      tv.carregar(roteiro, estado())
      let feitas = 0
      let tempo = 0
      while (!tv.terminou() && tempo < 60) {
        tv.atualizar(DT)
        tempo += DT
        while (feitas < tv.concluidas) {
          const a = roteiro[feitas++]
          if (a.a !== 'chute' || !estado().disputa) continue
          const q = tv.quadro()
          const time = q.jogadores.find((j) => j.id === a.jogadorId)?.time
          if (time === undefined) continue
          cobrancas.push(time)
          // Mergulho gravado no roteiro e o goleiro na linha do gol da direita
          expect(a.mergulhoX).toBeDefined()
          const g = q.jogadores.find((j) => j.id === a.goleiroId)
          expect(COMPRIMENTO - (g?.x ?? 0)).toBeLessThan(3)
          if (a.resultado === 'gol') {
            // A bola esta dentro do gol da direita, do lado do canto (vista de tras do batedor: esquerda = z menor)
            expect(q.bola.x).toBeGreaterThan(COMPRIMENTO - 0.5)
            expect(Math.sign(Math.round(q.bola.z - MEIO_Z))).toBe(Math.sign(Math.round(a.destino.x - 50)))
          }
          if (a.resultado !== 'defesa' && a.mergulhoX !== 50) {
            // Fora da defesa, o goleiro termina do lado que escolheu
            expect(Math.sign((g?.z ?? MEIO_Z) - MEIO_Z)).toBe(Math.sign((a.mergulhoX ?? 50) - 50))
          }
          expect(q.penalti?.gol).toBe(COMPRIMENTO)
        }
      }
    }
    expect(cobrancas).toContain(0)
    expect(cobrancas).toContain(1)
  })
})

describe('transmissao: substituicao', () => {
  it('quem sai anda ate o banco do seu time, quem entra vem de la e a placa mostra os dois', () => {
    const { m, tv, estado } = montar(11)
    for (let i = 0; i < 20; i++) {
      m.avancar()
      tv.carregar(m.roteiro(), estado())
      assistir(tv, m.roteiro(), () => {})
    }
    const sai = m.emCampo(0).find((j) => j.vaga.posicao !== 'GOL')
    const reserva = m.banco(0)[0]
    expect(sai && reserva).toBeTruthy()
    if (!sai || !reserva) return
    expect(m.aplicar({ tipo: 'substituir', time: 0, sai: sai.id, entra: reserva.id })).toBeNull()
    m.avancar()
    const roteiro = m.roteiro()
    expect(roteiro.some((a) => a.a === 'troca' && a.entraId === reserva.id)).toBe(true)
    tv.carregar(roteiro, estado())
    let viuPlaca = false
    let entrouPeloBanco = false
    let saidaFinal: { x: number; z: number } | null = null
    assistir(
      tv,
      roteiro,
      () => {},
      () => {
        const q = tv.quadro()
        if (q.placa?.entraId === reserva.id && q.placa.saiId === sai.id && q.placa.time === 0) viuPlaca = true
        const novo = q.jogadores.find((j) => j.id === reserva.id)
        if (novo && !entrouPeloBanco) entrouPeloBanco = novo.z < 2 && Math.abs(novo.x - COMPRIMENTO / 2) < 6
        const velho = q.jogadores.find((j) => j.id === sai.id)
        if (velho) saidaFinal = { x: velho.x, z: velho.z }
      },
    )
    expect(viuPlaca).toBe(true)
    expect(entrouPeloBanco).toBe(true)
    // Some do campo, ou esta chegando no banco (lateral de la, do lado esquerdo do meio-campo)
    const ultimo = tv.quadro().jogadores.find((j) => j.id === sai.id)
    if (ultimo) expect(ultimo.z).toBeLessThan(LARGURA / 2)
    expect(saidaFinal).not.toBeNull()
  })
})

describe('transmissao: ordem do tecnico no meio do lance', () => {
  it('linha alta e Tudo ou Nada empurram a defesa para frente na hora, sem esperar o proximo minuto', () => {
    const { m, tv, estado } = montar(5)
    for (let i = 0; i < 6; i++) {
      m.avancar()
      tv.carregar(m.roteiro(), estado())
      assistir(tv, m.roteiro(), () => {})
    }
    m.avancar()
    tv.carregar(m.roteiro(), estado())
    const foto = tv.fotografia()
    const gemeo = new Transmissao(new Map(), estado())
    gemeo.restaurar(foto, m.roteiro(), estado())
    expect(m.aplicar({ tipo: 'tatica', time: 0, tatica: { postura: 'tudo_ou_nada', linha: 'alta' } })).toBeNull()
    tv.ajustarTaticas(estado())
    const defesa = m.emCampo(0).filter((p) => p.vaga.posicao === 'ZAG').map((p) => p.id)
    const media = (t: Transmissao) => {
      const q = t.quadro().jogadores.filter((j) => defesa.includes(j.id))
      return q.reduce((s, j) => s + j.x, 0) / q.length
    }
    let somaNova = 0
    let somaVelha = 0
    for (let i = 0; i < 90; i++) {
      tv.atualizar(DT)
      gemeo.atualizar(DT)
      somaNova += media(tv)
      somaVelha += media(gemeo)
    }
    // O mandante ataca para a direita: defesa mais alta = x maior
    expect(somaNova / 90).toBeGreaterThan(somaVelha / 90 + 1)
  })
})

describe('transmissao: icones de status sem adiantar o lance', () => {
  it('a estrela de grande fase usa a nota de antes do lance (o autor do gol so ganha depois)', () => {
    const { m, tv, estado } = montar(3)
    let conferidos = 0
    while (!m.terminou()) {
      const antes = new Map([...m.emCampo(0), ...m.emCampo(1)].map((p) => [p.id, p.nota]))
      m.avancar()
      tv.carregar(m.roteiro(), estado())
      for (const j of tv.quadro().jogadores) {
        const nota = antes.get(j.id)
        if (nota === undefined) continue
        expect(j.emAlta).toBe(nota >= NOTA_GRANDE_FASE)
        conferidos++
      }
      assistir(tv, m.roteiro(), () => {})
    }
    expect(conferidos).toBeGreaterThan(1000)
  })
})

describe('transmissao: replay curto', () => {
  /** Joga ate achar um minuto com gol; devolve o roteiro, a acao do gol e o quadro a quadro ao vivo. */
  function minutoComGol() {
    for (let seed = 1; seed <= 8; seed++) {
      const { m, tv, estado, info } = montar(seed)
      while (!m.terminou()) {
        const novos = m.avancar()
        const roteiro = m.roteiro()
        tv.carregar(roteiro, estado())
        const aoVivo: { t: number; x: number; z: number }[] = []
        assistir(tv, roteiro, () => {}, () => {
          const q = tv.quadro()
          aoVivo.push({ t: tv.fotografia().relogio, x: q.bola.x, z: q.bola.z })
        })
        const gol = novos.find((e) => e.tipo === 'gol' && e.acao !== undefined)
        if (gol?.acao !== undefined) return { tv, roteiro, estado: estado(), acao: gol.acao, aoVivo, info }
      }
    }
    throw new Error('nenhum gol em 8 jogos')
  }

  it('comeca uns segundos antes do gol e repete exatamente o que passou ao vivo dali em diante', () => {
    const { tv, roteiro, estado, acao, aoVivo, info } = minutoComGol()
    const marco = tv.marcoAntes(acao - 1, 5.5)
    expect(marco).not.toBeNull()
    if (!marco) return
    expect(marco.indice).toBeLessThanOrEqual(acao - 1)
    // O replay do jogo usa a mesma transmissao (mesmas velocidades dos jogadores)
    const replay = new Transmissao(info, estado)
    replay.restaurar(marco.foto, roteiro, estado, marco.indice)
    let comparados = 0
    let maior = 0
    let naRede = false
    for (let i = 0; i < 600 && replay.concluidas < acao + 1; i++) {
      replay.atualizar(DT)
      const t = replay.fotografia().relogio
      const vivo = aoVivo.find((f) => Math.abs(f.t - t) < 1e-9)
      const q = replay.quadro()
      if (replay.concluidas >= acao && Math.min(q.bola.x, COMPRIMENTO - q.bola.x) < 3) naRede = true
      if (!vivo) continue
      maior = Math.max(maior, Math.hypot(q.bola.x - vivo.x, q.bola.z - vivo.z))
      comparados++
    }
    expect(comparados).toBeGreaterThan(30)
    // Igual ao vivo, quadro a quadro, e a bola termina no gol
    expect(maior).toBeLessThan(1e-6)
    expect(naRede).toBe(true)
  })
})

describe('transmissao: goleiro batendo na disputa', () => {
  it('o goleiro que bate sai do gol dele, corre ate a bola na marca e chuta de la (nunca do outro lado do campo)', () => {
    const times = [timeDeTeste('AAA', 64), timeDeTeste('BBB', 66)] as const
    const m = criarMotor([times[0], times[1]], contextoDeTeste(7, { soPenaltis: true, decisao: { prorrogacao: false, penaltis: true, agregado: [0, 0] } }))
    for (const l of [0, 1] as const) {
      const gk = m.emCampo(l).find((p) => p.posicao === 'GOL')?.id ?? ''
      expect(m.aplicar({ tipo: 'ordem_penaltis', time: l, ordem: [gk] })).toBeNull()
    }
    const info = new Map<string, InfoJogador>()
    for (const l of [0, 1] as const) for (const j of [...times[l].titulares, ...times[l].reservas]) info.set(j.id, { id: j.id, time: l, velocidade: j.ficha.velocidade })
    const estado = (): EstadoDosTimes => ({ emCampo: [m.emCampo(0), m.emCampo(1)], taticas: [m.tatica(0), m.tatica(1)], disputa: m.estado().fase === 'penaltis' })
    const tv = new Transmissao(info, estado())
    let cobrancas = 0
    for (let passo = 0; cobrancas < 2 && passo < 10; passo++) {
      m.avancar()
      const roteiro = [...m.roteiro()]
      tv.carregar(roteiro, estado())
      const chute = roteiro.find((a) => a.a === 'chute')
      if (chute?.a !== 'chute') {
        while (!tv.terminou()) tv.atualizar(DT)
        continue
      }
      cobrancas++
      let bolaParada = true
      let antes = { x: 0, z: 0 }
      let maiorPasso = 0
      while (!tv.terminou()) {
        tv.atualizar(DT)
        const q = tv.quadro()
        const b = q.jogadores.find((j) => j.id === chute.jogadorId)
        expect(b?.goleiro).toBe(true)
        if (tv.concluidas >= 1 && b) maiorPasso = Math.max(maiorPasso, distancia(b, antes))
        if (b) antes = { x: b.x, z: b.z }
        // Enquanto a bola nao sai, ela fica na marca; quando sai, o batedor esta colado nela
        if (bolaParada && tv.concluidas >= 1 && distancia(q.bola, { x: COMPRIMENTO - 11, z: MEIO_Z }) > 0.3) {
          bolaParada = false
          expect(distancia(b ?? { x: 0, z: 0 }, { x: COMPRIMENTO - 11, z: MEIO_Z })).toBeLessThan(1.5)
        }
      }
      expect(bolaParada).toBe(false)
      // Ninguem teletransporta durante a corrida (no maximo um passo de corrida por quadro)
      expect(maiorPasso).toBeLessThan(0.5)
    }
    expect(cobrancas).toBe(2)
  })
})

describe('transmissao: falta e bote com o marcador colado', { timeout: 120_000 }, () => {
  it('quem sofre a falta so cai com o infrator a um passo, e ninguem atravessa o campo num piscar no bote', () => {
    const quedas: number[] = []
    let saltosNoBote = 0
    for (const seed of [1, 2]) {
      const { m, tv, estado } = montar(seed)
      let antes = new Map<string, { x: number; z: number; anim: string }>()
      while (!m.terminou()) {
        m.avancar()
        const roteiro = [...m.roteiro()]
        tv.carregar(roteiro, estado())
        assistir(tv, roteiro, () => {}, () => {
          const q = tv.quadro()
          const ac = roteiro[Math.min(tv.concluidas, roteiro.length - 1)]
          for (const j of q.jogadores) {
            const a = antes.get(j.id)
            if (!a) continue
            if ((ac?.a === 'desarme' || ac?.a === 'apito') && distancia(a, j) > 1) saltosNoBote++
            if (a.anim !== 'caido' && j.anim === 'caido' && ac?.a === 'apito') quedas.push(Math.min(...q.jogadores.filter((o) => o.time !== j.time).map((o) => distancia(o, j))))
          }
          antes = new Map(q.jogadores.map((j) => [j.id, { x: j.x, z: j.z, anim: j.anim }]))
        })
      }
    }
    expect(quedas.length).toBeGreaterThan(10)
    expect(Math.max(...quedas)).toBeLessThan(1.5)
    expect(saltosNoBote).toBeLessThanOrEqual(2)
  })
})

describe('transmissao: marcacao individual', { timeout: 120_000 }, () => {
  /** Distancia mediana entre o marcador e o marcado quando o rival tem a bola. */
  const medianaColada = (marcar: boolean) => {
    const { m, tv, estado } = montar(11)
    const alvo = m.emCampo(1).find((p) => p.vaga.posicao === 'ATA')?.id ?? ''
    expect(m.aplicar({ tipo: 'marcacao_individual', time: 0, alvoId: alvo })).toBeNull()
    const marcador = m.marcacao(0)?.marcadores[0] ?? ''
    if (!marcar) m.aplicar({ tipo: 'marcacao_individual', time: 0, alvoId: null })
    const distancias: number[] = []
    for (let passo = 0; passo < 25 && !m.terminou(); passo++) {
      m.avancar()
      const roteiro = [...m.roteiro()]
      tv.carregar(roteiro, { ...estado(), marcacao: [m.marcacao(0), m.marcacao(1)] })
      assistir(tv, roteiro, () => {}, () => {
        const q = tv.quadro()
        const dono = q.jogadores.find((j) => j.id === q.portador)
        if (dono?.time !== 1) return
        const a = q.jogadores.find((j) => j.id === alvo)
        const b = q.jogadores.find((j) => j.id === marcador)
        if (a && b) distancias.push(distancia(a, b))
      })
    }
    distancias.sort((x, y) => x - y)
    expect(distancias.length).toBeGreaterThan(50)
    return distancias[Math.floor(distancias.length / 2)]
  }

  it('sem a bola, o marcador anda colado no marcado (bem mais perto que na marcacao por zona)', () => {
    const zona = medianaColada(false)
    const individual = medianaColada(true)
    expect(individual).toBeLessThan(zona * 0.5)
    expect(individual).toBeLessThan(6)
  })
})
