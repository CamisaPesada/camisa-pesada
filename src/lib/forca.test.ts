import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  BALANCEAMENTO_FORCA,
  baseDaDivisao,
  calcularForcaInicial,
  chanceEvolucaoMilesimos,
  declinioMilesimos,
  estiloDoJogador,
  evoluirRodada,
  multiplicadorDoPais,
  nivelAjustado,
  rngDaForca,
  type DadosClubeForca,
  type DadosFixosJogador,
  type EstadoForca,
} from './forca'

const SEED_LIGA = 20261214

function jogador(dados: Partial<DadosFixosJogador>): DadosFixosJogador {
  return {
    id: 'j1',
    nome: 'Fulano',
    posicao: 'M',
    idade: 25,
    nacionalidade: 'Brasil',
    lado: 'D',
    caracteristica1: 'Passe',
    caracteristica2: 'Desarme',
    destaque: false,
    estrela: false,
    potencial: 5,
    ...dados,
  }
}

/** Roda N rodadas seguidas e devolve o estado final. */
function rodadas(
  n: number,
  inicio: EstadoForca,
  j: Pick<DadosFixosJogador, 'idade' | 'estrela'>,
  c: Pick<DadosClubeForca, 'nivel' | 'divisao'>,
  jogou: boolean,
): EstadoForca {
  let estado = inicio
  for (let i = 0; i < n; i++) estado = evoluirRodada(estado, j, c, jogou)
  return estado
}

/** Todas as forcas iniciais possiveis do jogador (varrendo muitas seeds). */
function forcasPossiveis(j: DadosFixosJogador, c: DadosClubeForca): Set<number> {
  const s = new Set<number>()
  for (let seed = 0; seed < 400; seed++) s.add(calcularForcaInicial(j, c, rngDaForca(seed, j.id)).forca)
  return s
}

afterEach(() => vi.restoreAllMocks())

// ---------------------------------------------------------------------------
// OS 3 EXEMPLOS PEDIDOS
// ---------------------------------------------------------------------------

describe('Exemplo 1: craque de clube grande', () => {
  // Clube nivel 20, reputacao 5, 1a divisao, pais nivel 20. Destaque + estrela, potencial 9, 27 anos.
  const craque = jogador({ id: 'craque', posicao: 'A', idade: 27, destaque: true, estrela: true, potencial: 9 })
  const gigante: DadosClubeForca = { nivel: 20, reputacao: 5, divisao: 1, nivelPais: 20 }

  it('forca inicial = 25 (nivel 20 ajustado) + 20 (1a div) + 0..2 + 8+0..1 (destaque) + 9+0..2 (estrela) = 62 a 67', () => {
    const possiveis = forcasPossiveis(craque, gigante)
    expect(Math.min(...possiveis)).toBe(62)
    expect(Math.max(...possiveis)).toBe(67)
  })

  it('estrela com potencial acima de 8 vira potencial 10', () => {
    expect(calcularForcaInicial(craque, gigante, rngDaForca(SEED_LIGA, craque.id)).potencial).toBe(10)
  })

  it('mesma liga e mesmo jogador = mesma forca em qualquer navegador', () => {
    const a = calcularForcaInicial(craque, gigante, rngDaForca(SEED_LIGA, craque.id))
    const b = calcularForcaInicial(craque, gigante, rngDaForca(SEED_LIGA, craque.id))
    expect(a).toEqual(b)
  })

  it('evolui 1 ponto a cada 6 rodadas jogadas (chance 0,10 - 0,04 + 0,07 + 0,01 + 0,04 = 0,18)', () => {
    const inicio = calcularForcaInicial(craque, gigante, rngDaForca(SEED_LIGA, craque.id))
    expect(chanceEvolucaoMilesimos(craque.idade, inicio, craque, gigante, true)).toBe(180)
    const apos5 = rodadas(5, inicio, craque, gigante, true)
    expect(apos5.forca).toBe(inicio.forca)
    expect(apos5.acumuladorMilesimos).toBe(900)
    const apos6 = evoluirRodada(apos5, craque, gigante, true)
    expect(apos6.forca).toBe(inicio.forca + 1)
    expect(apos6.acumuladorMilesimos).toBe(0)
  })
})

describe('Exemplo 2: jovem de potencial 10', () => {
  // 18 anos, clube nivel 12 da 3a divisao, Brasil (pais nivel 20).
  const promessa = jogador({ id: 'promessa', posicao: 'M', idade: 18, potencial: 10 })
  const clubeMedio: DadosClubeForca = { nivel: 12, reputacao: 2, divisao: 3, nivelPais: 20 }

  it('forca inicial baixa: 12 + 5 (3a div) + 0..2 = 17 a 19', () => {
    const possiveis = forcasPossiveis(promessa, clubeMedio)
    expect([...possiveis].sort()).toEqual([17, 18, 19])
  })

  it('jogando todas as 38 rodadas, ganha 7 pontos (chance 0,10 + 0,07 + 0,04 = 0,21)', () => {
    const inicio = calcularForcaInicial(promessa, clubeMedio, rngDaForca(SEED_LIGA, promessa.id))
    const fim = rodadas(38, inicio, promessa, clubeMedio, true)
    expect(fim.forca).toBe(inicio.forca + 7)
    expect(fim.acumuladorMilesimos).toBe(630)
  })

  it('no banco a temporada inteira, ganha so 6 pontos (chance 0,17)', () => {
    const inicio = calcularForcaInicial(promessa, clubeMedio, rngDaForca(SEED_LIGA, promessa.id))
    expect(rodadas(38, inicio, promessa, clubeMedio, false).forca).toBe(inicio.forca + 6)
  })
})

describe('Exemplo 3: veterano de 34 anos', () => {
  const veterano = jogador({ id: 'veterano', posicao: 'Z', idade: 34, potencial: 3 })
  const clube2aDiv: DadosClubeForca = { nivel: 15, reputacao: 3, divisao: 2, nivelPais: 20 }

  it('forca inicial: 15 + 15 (2a div) + 0..2 = 30 a 32', () => {
    expect([...forcasPossiveis(veterano, clube2aDiv)].sort()).toEqual([30, 31, 32])
  })

  it('aos 34 ainda evolui: com forca 60, +1 a cada 17 rodadas jogadas (0,06 - 0,04 + 0,04 = 0,06)', () => {
    const inicio: EstadoForca = { forca: 60, potencial: 3, acumuladorMilesimos: 0 }
    expect(chanceEvolucaoMilesimos(34, inicio, veterano, clube2aDiv, true)).toBe(60)
    expect(rodadas(16, inicio, veterano, clube2aDiv, true).forca).toBe(60)
    expect(rodadas(17, inicio, veterano, clube2aDiv, true).forca).toBe(61)
  })

  it('aos 36 declina: com forca 60, -1 a cada 25 rodadas (fator 36 - 34 = 2; 2 x 1,0 / 50 = 0,04)', () => {
    const aos36 = { ...veterano, idade: 36 }
    const inicio: EstadoForca = { forca: 60, potencial: 3, acumuladorMilesimos: 0 }
    expect(declinioMilesimos(36, inicio, clube2aDiv)).toBe(40)
    expect(rodadas(24, inicio, aos36, clube2aDiv, true).forca).toBe(60)
    const fim = rodadas(38, inicio, aos36, clube2aDiv, true)
    expect(fim.forca).toBe(59)
    expect(fim.acumuladorMilesimos).toBe(520)
  })

  it('nunca cai abaixo do piso da 2a divisao (25)', () => {
    const fim = rodadas(400, { forca: 27, potencial: 3, acumuladorMilesimos: 0 }, { idade: 38, estrela: false }, clube2aDiv, true)
    expect(fim.forca).toBe(25)
  })

  it('clube nivel 20 cuida melhor: aos 37, fator 3 - 2 = 1', () => {
    expect(declinioMilesimos(37, { forca: 60, potencial: 3, acumuladorMilesimos: 0 }, { nivel: 20 })).toBe(20)
  })
})

// ---------------------------------------------------------------------------
// REGRAS DE CADA PASSO
// ---------------------------------------------------------------------------

describe('Forca inicial passo a passo', () => {
  it('base pela divisao e, sem divisao, pela reputacao', () => {
    const c = (divisao: DadosClubeForca['divisao'], reputacao = 0): DadosClubeForca => ({ nivel: 10, reputacao, divisao, nivelPais: 20 })
    expect([1, 2, 3, 4].map((d) => baseDaDivisao(c(d as 1 | 2 | 3 | 4)))).toEqual([20, 15, 5, 1])
    expect([5, 4, 3, 0].map((r) => baseDaDivisao(c(null, r)))).toEqual([22, 15, 5, 5])
  })

  it('nivel ajustado: ate 15 igual; acima, pela tabela', () => {
    expect([5, 15, 16, 17, 18, 19, 20].map((n) => nivelAjustado(n))).toEqual([5, 15, 17, 18, 19, 21, 25])
  })

  it('multiplicador do pais', () => {
    const m = (nivelPais: number, nivel: number) => multiplicadorDoPais({ nivel, reputacao: 0, divisao: 1, nivelPais })
    expect([m(13, 5), m(13, 9), m(13, 10)]).toEqual([0.4, 0.65, 0.75])
    expect([m(14, 2), m(14, 4), m(14, 9), m(14, 10)]).toEqual([0.5, 0.6, 0.7, 1.0])
  })

  it('pais fraco reduz a forca e arredonda: (5 + 5 + 0..2) x 0,40 = 4 ou 5', () => {
    const possiveis = forcasPossiveis(jogador({}), { nivel: 5, reputacao: 0, divisao: 3, nivelPais: 10 })
    expect([...possiveis].sort()).toEqual([4, 5])
  })

  it('a forca nunca passa de 100', () => {
    const cfg = { ...BALANCEAMENTO_FORCA, estrela: { bonus: 500, sorteioMax: 2 } }
    const r = calcularForcaInicial(jogador({ estrela: true }), { nivel: 20, reputacao: 5, divisao: 1, nivelPais: 20 }, rngDaForca(1, 'x'), cfg)
    expect(r.forca).toBe(100)
  })

  it('estrela com potencial 8 mantem 8; nao estrela com 9 mantem 9', () => {
    const c: DadosClubeForca = { nivel: 10, reputacao: 0, divisao: 1, nivelPais: 20 }
    expect(calcularForcaInicial(jogador({ estrela: true, potencial: 8 }), c, rngDaForca(1, 'a')).potencial).toBe(8)
    expect(calcularForcaInicial(jogador({ potencial: 9 }), c, rngDaForca(1, 'b')).potencial).toBe(9)
  })

  it('nao usa Math.random (Regra R2)', () => {
    const espiao = vi.spyOn(Math, 'random')
    calcularForcaInicial(jogador({ destaque: true, estrela: true }), { nivel: 20, reputacao: 5, divisao: 1, nivelPais: 20 }, rngDaForca(7, 'z'))
    expect(espiao).not.toHaveBeenCalled()
  })

  it('a forca e diferente entre jogadores e entre ligas (o sorteio nao e sempre igual)', () => {
    const c: DadosClubeForca = { nivel: 20, reputacao: 5, divisao: 1, nivelPais: 20 }
    const forcas = new Set(Array.from({ length: 30 }, (_, i) => calcularForcaInicial(jogador({ id: `j${i}` }), c, rngDaForca(SEED_LIGA, `j${i}`)).forca))
    expect(forcas.size).toBeGreaterThan(1)
  })
})

describe('Evolucao passo a passo', () => {
  const clubeMedio = { nivel: 12, divisao: 3 as const }

  it('acumulador em milesimos inteiros: 10 rodadas de 0,10 viram exatamente 1 ponto', () => {
    const fim = rodadas(10, { forca: 20, potencial: 0, acumuladorMilesimos: 0 }, { idade: 19, estrela: false }, clubeMedio, false)
    expect(fim).toEqual({ forca: 21, potencial: 0, acumuladorMilesimos: 0 })
  })

  it('desconto pela forca atual: 30-40 / 41-50 / 51-70 / 71+', () => {
    const chance = (forca: number) =>
      chanceEvolucaoMilesimos(19, { forca, potencial: 0, acumuladorMilesimos: 0 }, { estrela: false }, { nivel: 19 }, false)
    expect([29, 30, 41, 51, 71].map(chance)).toEqual([160, 140, 130, 120, 110])
  })

  it('faixas etarias e linhas do nivel do clube', () => {
    const chance = (idade: number, nivel: number) =>
      chanceEvolucaoMilesimos(idade, { forca: 20, potencial: 0, acumuladorMilesimos: 0 }, { estrela: false }, { nivel }, false)
    expect([20, 21, 25, 29, 34].map((i) => chance(i, 19))).toEqual([160, 120, 100, 80, 80])
    expect([19, 15, 11, 10].map((n) => chance(20, n))).toEqual([160, 120, 100, 80])
  })

  it('bonus de potencial 7-8, 9-10 e estrela', () => {
    const chance = (potencial: number, estrela: boolean) =>
      chanceEvolucaoMilesimos(25, { forca: 20, potencial, acumuladorMilesimos: 0 }, { estrela }, { nivel: 5 }, false)
    expect([chance(6, false), chance(7, false), chance(8, false), chance(9, false), chance(10, true)]).toEqual([40, 90, 90, 110, 120])
  })

  it('chance minima 0,01 mesmo com desconto maior que a chance', () => {
    expect(chanceEvolucaoMilesimos(30, { forca: 80, potencial: 0, acumuladorMilesimos: 0 }, { estrela: false }, { nivel: 8 }, false)).toBe(10)
  })

  it('a forca maxima continua 100 na evolucao', () => {
    const fim = rodadas(100, { forca: 100, potencial: 10, acumuladorMilesimos: 0 }, { idade: 20, estrela: true }, { nivel: 20, divisao: 1 }, true)
    expect(fim.forca).toBe(100)
  })

  it('evolui ate os 34 e declina a partir dos 35', () => {
    const estado: EstadoForca = { forca: 60, potencial: 0, acumuladorMilesimos: 990 }
    expect(evoluirRodada(estado, { idade: 34, estrela: false }, { nivel: 10, divisao: 1 }, true).forca).toBe(61)
    expect(evoluirRodada(estado, { idade: 35, estrela: false }, { nivel: 10, divisao: 1 }, true).forca).toBe(59)
  })

  it('veterano: multiplicador pela forca (ate 50 / 51-70 / 71+) e 35 anos em clube nivel 20 nao declina', () => {
    const declinio = (forca: number) => declinioMilesimos(39, { forca, potencial: 0, acumuladorMilesimos: 0 }, { nivel: 10 })
    expect([50, 51, 70, 71].map(declinio)).toEqual([70, 100, 100, 120])
    expect(declinioMilesimos(35, { forca: 60, potencial: 0, acumuladorMilesimos: 0 }, { nivel: 20 })).toBe(0)
  })

  it('pisos do declinio: 35 (1a), 25 (2a), 10 (3a e outras)', () => {
    const fim = (divisao: 1 | 2 | 3 | 4 | null) =>
      rodadas(1000, { forca: 40, potencial: 0, acumuladorMilesimos: 0 }, { idade: 38, estrela: false }, { nivel: 10, divisao }, true).forca
    expect([fim(1), fim(2), fim(3), fim(4), fim(null)]).toEqual([35, 25, 10, 10, 10])
  })

  it('evoluirRodada nao altera o estado recebido (funcao pura)', () => {
    const estado: EstadoForca = { forca: 20, potencial: 0, acumuladorMilesimos: 950 }
    evoluirRodada(estado, { idade: 19, estrela: false }, clubeMedio, true)
    expect(estado).toEqual({ forca: 20, potencial: 0, acumuladorMilesimos: 950 })
  })
})

describe('Estilo do jogador', () => {
  it('goleiro e zagueiro defensivos; atacante ofensivo', () => {
    expect(estiloDoJogador(jogador({ posicao: 'G', caracteristica1: 'Reflexo' }))).toBe('defensivo')
    expect(estiloDoJogador(jogador({ posicao: 'Z', caracteristica1: 'Passe' }))).toBe('defensivo')
    expect(estiloDoJogador(jogador({ posicao: 'A', caracteristica1: 'Cabeceio' }))).toBe('ofensivo')
  })

  it('lateral e meia: decide a caracteristica 1, depois a 2', () => {
    expect(estiloDoJogador(jogador({ posicao: 'L', caracteristica1: 'Velocidade', caracteristica2: 'Marcação' }))).toBe('ofensivo')
    expect(estiloDoJogador(jogador({ posicao: 'M', caracteristica1: 'Desarme', caracteristica2: 'Passe' }))).toBe('defensivo')
    expect(estiloDoJogador(jogador({ posicao: 'M', caracteristica1: 'Cabeceio', caracteristica2: 'Armação' }))).toBe('ofensivo')
    expect(estiloDoJogador(jogador({ posicao: 'L', caracteristica1: 'Cabeceio', caracteristica2: 'Resistência' }))).toBe('neutro')
  })
})
