import { describe, expect, it } from 'vitest'
import { CamadaEspecial, efeitoDoLaboratorio, efeitoVisual, SEM_EFEITO } from './camadaEspecial'
import { criarMotor } from '../motor/partida'
import { contextoDeTeste, timeDeTeste } from '../motor/paraTestes'
import type { QuadroTransmissao } from './coreografia'
import { EVENTOS_ESPECIAIS } from '../motor/eventosEspeciais'

describe('camada dos eventos especiais', () => {
  it('fumaca e escuro entram mesmo com o jogo pausado (dt de jogo = 0)', () => {
    const camada = new CamadaEspecial()
    camada.definir({ ...SEM_EFEITO, escuro: true })
    camada.atualizar(0, 1000)
    expect(camada.ativa()).toBe(false)
    for (let ms = 1016; ms < 2000; ms += 16) camada.atualizar(0, ms)
    expect(camada.ativa()).toBe(true)
  })

  it('caramelo so existe durante a parada do jogo: entra, corre com os jogadores atras e sai', () => {
    const camada = new CamadaEspecial()
    camada.definir(SEM_EFEITO)
    const jogadores: QuadroTransmissao['jogadores'] = Array.from({ length: 22 }, (_, i) => ({
      id: `j${i}`, time: (i < 11 ? 0 : 1) as 0 | 1, x: 20 + i * 3, z: 34, dir: 1 as const, anim: 'parado' as const, passada: 0, goleiro: i === 0 || i === 11, energia: 100, amarelos: 0, lesionado: false, emAlta: false,
    }))
    const base = { jogadores, bola: { x: 52, z: 34, y: 0 }, arbitro: { x: 50, z: 30, dir: 1 as const, passada: 0 }, portador: 'j5', balao: null, cartao: null, grito: null, placa: null, foco: { x: 52, z: 34 } } as QuadroTransmissao
    // Jogo rolando: nada de cachorro e ninguem sai do lugar
    expect(camada.ajustarQuadro(base)).toBe(base)
    expect(camada.posicaoCaramelo()).toBeNull()
    // Comeco da parada: ele entra pela lateral, fora do campo
    camada.ajustarQuadro({ ...base, especial: { motivo: 'caramelo', progresso: 0 } })
    expect(camada.posicaoCaramelo()?.z).toBeGreaterThan(68)
    // Meio do show: os jogadores de linha correm atras dele (perto do cachorro), o goleiro fica
    const meio = camada.ajustarQuadro({ ...base, especial: { motivo: 'caramelo', progresso: 0.5 } })
    const dog = camada.posicaoCaramelo()
    expect(dog).not.toBeNull()
    const linha = meio.jogadores.filter((j) => !j.goleiro)
    expect(linha.every((j) => Math.hypot(j.x - (dog?.x ?? 0), j.z - (dog?.z ?? 0)) < 12)).toBe(true)
    expect(meio.jogadores[0]).toEqual(jogadores[0])
    expect(meio.portador).toBeNull()
    // Fim da parada: ele sai do campo e todo mundo volta para o lugar
    const fim = camada.ajustarQuadro({ ...base, especial: { motivo: 'caramelo', progresso: 1 } })
    expect(camada.posicaoCaramelo()?.z).toBeLessThan(0)
    expect(fim.jogadores.map((j) => [j.x, j.z])).toEqual(jogadores.map((j) => [j.x, j.z]))
    // Acabou a parada: o cachorro nao existe mais
    camada.ajustarQuadro(base)
    expect(camada.posicaoCaramelo()).toBeNull()
  })

  it('a poca da Bencao so aparece quando o cachorro chega na trave e cresce durante o xixi', () => {
    const camada = new CamadaEspecial()
    camada.definir({ ...SEM_EFEITO, golDaBencao: 105, bencaoValendo: true })
    const B = EVENTOS_ESPECIAIS.caramelo.bencao
    const quadro = (progresso: number) => ({ jogadores: [], bola: { x: 52, z: 34, y: 0 }, arbitro: { x: 50, z: 30, dir: 1, passada: 0 }, portador: null, balao: null, cartao: null, grito: null, placa: null, foco: { x: 52, z: 34 }, especial: { motivo: 'caramelo', progresso } }) as unknown as QuadroTransmissao
    // Entrando pela lateral: longe da trave e sem poca nenhuma
    for (const p of [0, 0.1, B.chegaNaTrave - 0.01]) {
      camada.ajustarQuadro(quadro(p))
      expect(camada.tamanhoPoca(), `p=${p}`).toBe(0)
      expect(camada.posicaoCaramelo()?.xixi).toBe(false)
    }
    // Chegou: faz xixi e a poca cresce
    camada.ajustarQuadro(quadro((B.chegaNaTrave + B.fimDoXixi) / 2))
    expect(camada.posicaoCaramelo()?.xixi).toBe(true)
    expect(camada.tamanhoPoca()).toBeGreaterThan(0.3)
    expect(camada.tamanhoPoca()).toBeLessThan(0.7)
    // Depois do xixi ela fica la, inteira, durante o passeio e depois do show
    camada.ajustarQuadro(quadro(0.7))
    expect(camada.tamanhoPoca()).toBe(1)
    camada.ajustarQuadro({ ...quadro(0), especial: undefined })
    expect(camada.tamanhoPoca()).toBe(1)
    // Acabou a Bencao: a poca some
    camada.definir({ ...SEM_EFEITO, golDaBencao: null, bencaoValendo: false })
    expect(camada.tamanhoPoca()).toBe(0)
  })

  it('com a Bencao ele faz xixi na trave do tecnico antes do passeio', () => {
    const camada = new CamadaEspecial()
    camada.definir({ ...SEM_EFEITO, golDaBencao: 0, bencaoValendo: true })
    const xixi = camada.posicaoCaramelo(0.28)
    expect(xixi?.xixi).toBe(true)
    expect(xixi?.x).toBeLessThan(2)
  })

  it('o cachorro corre como cachorro (a camera acompanha): nunca mais que 14 m/s', () => {
    for (const golDaBencao of [null, 0, 105]) {
      const camada = new CamadaEspecial()
      camada.definir({ ...SEM_EFEITO, golDaBencao })
      const passos = 1200
      const dur = EVENTOS_ESPECIAIS.caramelo.segundosNaTela
      let max = 0
      for (let i = 1; i <= passos; i++) {
        const a = camada.posicaoCaramelo((i - 1) / passos)
        const b = camada.posicaoCaramelo(i / passos)
        if (a && b) max = Math.max(max, Math.hypot(b.x - a.x, b.z - a.z) / (dur / passos))
      }
      expect(max).toBeLessThan(14)
    }
  })

  it('laboratorio: o Bubassauro vem dentro da fumaca dos sinalizadores', () => {
    expect(efeitoDoLaboratorio('fumaca')).toMatchObject({ fumaca: true, bubassauro: false })
    expect(efeitoDoLaboratorio('bubassauro')).toMatchObject({ fumaca: true, bubassauro: true })
  })
})

describe('caramelo do jogo de verdade (motor + transmissao)', () => {
  it('o cachorro anda sem saltos do comeco ao fim do show, com e sem Bencao (o caminho nao muda no meio)', () => {
    for (const bencao of [false, true]) {
      let conferidos = 0
      for (let seed = 1; seed <= 12; seed++) {
        const ev = { id: 'caramelo' as const, lado: (seed % 2) as 0 | 1, sinalizadores: false, bubassauro: false, intoxicacao: false, romario: false, bencao, aceito: true }
        const m = criarMotor([timeDeTeste('CAS', 68, { controle: 'humano' }), timeDeTeste('VIS', 68)], contextoDeTeste(seed, { eventoEspecial: ev }))
        const camada = new CamadaEspecial()
        let narrouBencao = false
        let anterior: { x: number; z: number } | null = null
        let terminou = false
        // Cada passo do motor: a transmissao recebe o efeito da tela e anda o trecho do show daquele minuto
        while (!m.terminou() && !terminou) {
          const eventos = m.avancar()
          if (eventos.some((e) => e.especial === 'bencao')) narrouBencao = true
          const esp = m.estado().especial
          camada.definir(efeitoVisual(esp ? { ...esp, escuro: false, bubassauro: false } : null, narrouBencao))
          for (const a of m.roteiro()) {
            if (a.a !== 'pausa' || a.motivo !== 'caramelo') continue
            for (let i = 0; i <= 20; i++) {
              const p = (a.de ?? 0) + ((a.ate ?? 1) - (a.de ?? 0)) * (i / 20)
              const dog = camada.posicaoCaramelo(p)
              if (!dog) continue
              // Entre dois quadros seguidos o cachorro anda pouco (nunca um "teletransporte")
              if (anterior) expect(Math.hypot(dog.x - anterior.x, dog.z - anterior.z), `seed ${seed} bencao ${bencao} p ${p.toFixed(2)}`).toBeLessThan(6)
              anterior = dog
            }
            if ((a.ate ?? 1) >= 1) terminou = true
          }
        }
        if (terminou) conferidos++
      }
      expect(conferidos).toBeGreaterThan(8)
    }
  })
})
