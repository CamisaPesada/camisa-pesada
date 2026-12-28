import { describe, expect, it } from 'vitest'
import dados from '../dados/boneco.json'
import type { Uniforme } from '../tipos/dominio'
import {
  ALTURA_BONECO,
  ALTURA_POSE,
  APARENCIA_PADRAO,
  COMEMORACAO,
  CORES_CABELO,
  CORES_OLHOS,
  ESTILOS_CABELO,
  LARGURA_BONECO,
  LARGURA_POSE,
  QUADROS_PASSADA,
  TONS_PELE,
  TOTAL_QUADROS,
  bonecoParaRgba,
  poseParaRgba,
  lerAparencia,
  sortearAparencia,
  type Aparencia,
  type PoseBoneco,
} from './boneco'
import { hexParaRgb } from './paleta'
import { criarRng, hashSeed } from './prng'
import { LISTA_GOLAS, LISTA_PADROES } from './uniforme'

const UNIFORME: Uniforme = { padrao: 'liso', cores: ['#c81e1e', '#f4f4f4', '#1e4fc8'], gola: 'redonda', manga: 'curta', patrocinio: '' }
const MATERIAIS_CORPO = new Set('.kK0123456789ABCDEFlmnopqgG')
const MATERIAIS_CABECA = new Set('.k01234ijwv')
const MATERIAIS_CABELO = new Set('.-kabcd')

const contarCor = (rgba: Uint8ClampedArray, hex: string) => {
  const [r, g, b] = hexParaRgb(hex)
  let n = 0
  for (let i = 0; i < rgba.length; i += 4) if (rgba[i + 3] && rgba[i] === r && rgba[i + 1] === g && rgba[i + 2] === b) n++
  return n
}
const visiveis = (rgba: Uint8ClampedArray) => {
  let n = 0
  for (let i = 3; i < rgba.length; i += 4) if (rgba[i]) n++
  return n
}
const assinatura = (rgba: Uint8ClampedArray) => hashSeed(Array.from(rgba).join(','))

describe('Arte do boneco (src/dados/boneco.json)', () => {
  it('todos os quadros tem o mesmo tamanho e so materiais conhecidos', () => {
    expect(TOTAL_QUADROS).toBe(9)
    for (const q of dados.quadros) {
      expect(q.linhas).toHaveLength(ALTURA_BONECO)
      for (const linha of q.linhas) {
        expect(linha).toHaveLength(LARGURA_BONECO)
        for (const m of linha) expect(MATERIAIS_CORPO.has(m), `material ${m}`).toBe(true)
      }
      const [x, y, l, a] = q.tronco
      expect(l).toBeGreaterThan(10)
      expect(a).toBeGreaterThan(10)
      expect(x + l).toBeLessThanOrEqual(LARGURA_BONECO)
      expect(y + a).toBeLessThanOrEqual(ALTURA_BONECO)
    }
  })

  it('cada quadro tem camisa, manga, braco, calcao, meiao e chuteira separados', () => {
    for (const q of dados.quadros) {
      const texto = q.linhas.join('')
      expect(texto).toMatch(/[ABC]/)
      expect(texto).toMatch(/[DEF]/)
      expect(texto).toMatch(/[5-9]/)
      expect(texto).toMatch(/[lmn]/)
      expect(texto).toMatch(/[opq]/)
      expect(texto).toMatch(/[gG]/)
    }
  })

  it('cabeca e cabelos cabem no quadro, com materiais conhecidos', () => {
    const { x, y, linhas } = dados.cabeca
    for (const l of linhas) for (const m of l) expect(MATERIAIS_CABECA.has(m)).toBe(true)
    expect(Object.keys(dados.cabelos).sort()).toEqual(ESTILOS_CABELO.filter((e) => e !== 'careca').sort())
    for (const arte of Object.values(dados.cabelos)) {
      for (const l of arte) for (const m of l) expect(MATERIAIS_CABELO.has(m)).toBe(true)
      const maiorDy = Math.max(...dados.quadros.map((q) => q.dy))
      expect(x + arte[0].length).toBeLessThanOrEqual(LARGURA_BONECO)
      expect(y + arte.length + maiorDy).toBeLessThanOrEqual(ALTURA_BONECO)
    }
  })
})

describe('Boneco vestido (Palette Swap)', () => {
  it('gera RGBA do tamanho certo em todos os quadros, sem pixel meio transparente', () => {
    for (let q = 0; q < TOTAL_QUADROS; q++) {
      const rgba = bonecoParaRgba(UNIFORME, APARENCIA_PADRAO, q)
      expect(rgba.length).toBe(LARGURA_BONECO * ALTURA_BONECO * 4)
      expect(visiveis(rgba)).toBeGreaterThan(500)
      for (let i = 3; i < rgba.length; i += 4) expect([0, 255]).toContain(rgba[i])
    }
  })

  it('a passada tem 8 quadros diferentes entre si', () => {
    const vistos = new Set(QUADROS_PASSADA.map((q) => assinatura(bonecoParaRgba(UNIFORME, APARENCIA_PADRAO, q))))
    expect(vistos.size).toBe(8)
  })

  it('a camisa veste a cor primaria; calcao e meiao seguem o indice escolhido', () => {
    const azul = '#1e4fc8'
    const diferencas = (a: Uint8ClampedArray, b: Uint8ClampedArray) => {
      let n = 0
      for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++
      return n
    }
    const semAzul = bonecoParaRgba({ ...UNIFORME, calcao: 1, meiao: 0 }, APARENCIA_PADRAO, 0)
    const calcaoAzul = bonecoParaRgba({ ...UNIFORME, calcao: 2, meiao: 0 }, APARENCIA_PADRAO, 0)
    const meiaoAzul = bonecoParaRgba({ ...UNIFORME, calcao: 1, meiao: 2 }, APARENCIA_PADRAO, 0)
    expect(contarCor(semAzul, '#c81e1e')).toBeGreaterThan(60)
    expect(contarCor(calcaoAzul, azul)).toBeGreaterThan(contarCor(semAzul, azul) + 15)
    expect(diferencas(meiaoAzul, semAzul)).toBeGreaterThan(8)
    expect(diferencas(meiaoAzul, calcaoAzul)).toBeGreaterThan(30)
  })

  it('uniforme antigo sem calcao/meiao usa calcao secundario e meiao primario', () => {
    const antigo = bonecoParaRgba(UNIFORME, APARENCIA_PADRAO, 0)
    const explicito = bonecoParaRgba({ ...UNIFORME, calcao: 1, meiao: 0 }, APARENCIA_PADRAO, 0)
    expect(assinatura(antigo)).toBe(assinatura(explicito))
  })

  it('manga longa cobre o braco (menos pele a mostra)', () => {
    const pele = TONS_PELE[APARENCIA_PADRAO.pele].rampa
    const contaPele = (rgba: Uint8ClampedArray) => pele.reduce((t, cor) => t + contarCor(rgba, cor), 0)
    for (let q = 0; q < TOTAL_QUADROS; q++) {
      const curta = bonecoParaRgba(UNIFORME, APARENCIA_PADRAO, q)
      const longa = bonecoParaRgba({ ...UNIFORME, manga: 'longa' }, APARENCIA_PADRAO, q)
      expect(contaPele(longa)).toBeLessThan(contaPele(curta) - 10)
    }
  })

  it('cada padrao e cada gola mudam o desenho', () => {
    const padroes = new Set(LISTA_PADROES.map((padrao) => assinatura(bonecoParaRgba({ ...UNIFORME, padrao }, APARENCIA_PADRAO, 0))))
    expect(padroes.size).toBe(LISTA_PADROES.length)
    const golas = new Set(LISTA_GOLAS.map((gola) => assinatura(bonecoParaRgba({ ...UNIFORME, gola }, APARENCIA_PADRAO, 0))))
    expect(golas.size).toBe(LISTA_GOLAS.length)
  })

  it('cada cabelo, cor de cabelo, tom de pele e cor dos olhos muda o desenho', () => {
    const variar = (lista: Aparencia[]) => new Set(lista.map((a) => assinatura(bonecoParaRgba(UNIFORME, a, 0)))).size
    expect(variar(ESTILOS_CABELO.map((cabelo) => ({ ...APARENCIA_PADRAO, cabelo })))).toBe(ESTILOS_CABELO.length)
    expect(variar(CORES_CABELO.map((_, corCabelo) => ({ ...APARENCIA_PADRAO, corCabelo })))).toBe(CORES_CABELO.length)
    expect(variar(TONS_PELE.map((_, pele) => ({ ...APARENCIA_PADRAO, pele })))).toBe(TONS_PELE.length)
    expect(variar(CORES_OLHOS.map((_, olhos) => ({ ...APARENCIA_PADRAO, olhos })))).toBe(CORES_OLHOS.length)
  })

  it('a pele escolhida aparece no rosto e nos bracos', () => {
    for (const [i, tom] of TONS_PELE.entries()) {
      const rgba = bonecoParaRgba(UNIFORME, { ...APARENCIA_PADRAO, pele: i, cabelo: 'careca' }, 0)
      expect(contarCor(rgba, tom.rampa[3])).toBeGreaterThan(40)
    }
  })
})

describe('Aparencia', () => {
  it('sorteio deterministico pela seed (Regra R2) e sempre valido', () => {
    const a = sortearAparencia(criarRng(hashSeed('liga', 'jogador', 7)))
    const b = sortearAparencia(criarRng(hashSeed('liga', 'jogador', 7)))
    expect(a).toEqual(b)
    const rng = criarRng(123)
    const estilos = new Set<string>()
    for (let i = 0; i < 300; i++) {
      const s = sortearAparencia(rng)
      expect(lerAparencia(s)).toEqual(s)
      estilos.add(s.cabelo)
    }
    expect(estilos.size).toBe(ESTILOS_CABELO.length)
  })

  it('lerAparencia conserta valores invalidos', () => {
    expect(lerAparencia(null)).toEqual(APARENCIA_PADRAO)
    expect(lerAparencia({ pele: 99, cabelo: 'peruca', corCabelo: -1, olhos: 1.5 })).toEqual(APARENCIA_PADRAO)
    expect(lerAparencia({ pele: 5, cabelo: 'black', corCabelo: 0, olhos: 2 })).toEqual({ pele: 5, cabelo: 'black', corCabelo: 0, olhos: 2 })
  })
})

describe('padroes de posicao fixa no boneco', () => {
  // Pixels claros (2a cor branca em qualquer tom de tecido) nos materiais pedidos do quadro
  const claros = (padrao: Uniforme['padrao'], quadro: number, materiais: string) => {
    const rgba = bonecoParaRgba({ ...UNIFORME, padrao, cores: ['#1a1c6c', '#ffffff', '#1a1c6c'] }, APARENCIA_PADRAO, quadro)
    const linhas = dados.quadros[quadro].linhas
    const pontos: Array<[number, number]> = []
    for (let y = 0; y < ALTURA_BONECO; y++) {
      for (let x = 0; x < LARGURA_BONECO; x++) {
        const i = (y * LARGURA_BONECO + x) * 4
        if (materiais.includes(linhas[y][x]) && rgba[i] > 140 && rgba[i + 1] > 140 && rgba[i + 2] > 140) pontos.push([x, y])
      }
    }
    return pontos
  }

  it('a faixa diagonal atravessa o peito (nao fica so no ombro), como na camisa grande', () => {
    // parado (a pose da previa): faixa larga no peito e descendo ate a metade de baixo do tronco
    const [, ty, , ta] = dados.quadros[0].tronco
    const parado = claros('faixa_diagonal', 0, 'ABC')
    expect(parado.length).toBeGreaterThanOrEqual(15)
    expect(parado.filter(([, y]) => y >= ty + ta / 2).length).toBeGreaterThanOrEqual(8)
    // na corrida o braco cobre parte do peito, mas a faixa continua aparecendo bem
    let total = 0
    for (let quadro = 0; quadro < TOTAL_QUADROS; quadro++) total += claros('faixa_diagonal', quadro, 'ABC').length
    expect(total).toBeGreaterThan(150)
  })

  it('o degrade clareia a parte de baixo da camisa', () => {
    for (let quadro = 0; quadro < TOTAL_QUADROS; quadro++) {
      const [, ty, , ta] = dados.quadros[quadro].tronco
      const pontos = claros('degrade', quadro, 'ABCDEF')
      expect(pontos.filter(([, y]) => y >= ty + ta * 0.6).length).toBeGreaterThan(4)
      expect(pontos.filter(([, y]) => y < ty + ta * 0.4).length).toBe(0)
    }
  })
})

describe('Boneco de frente (pos-jogo e vestiario)', () => {
  const POSES: readonly PoseBoneco[] = ['frente', 'abraco', 'vibra', 'triste']

  it('cada pose tem o tamanho certo, so materiais conhecidos e todas as partes do uniforme', () => {
    const poses = dados.poses as Record<PoseBoneco, { linhas: string[]; cabelo: string[]; tronco: number[] }>
    for (const nome of POSES) {
      const p = poses[nome]
      expect(p.linhas).toHaveLength(ALTURA_POSE)
      expect(p.cabelo).toHaveLength(ALTURA_POSE)
      const todos = p.linhas.join('')
      for (const l of p.linhas) expect(l).toHaveLength(LARGURA_POSE)
      for (const m of todos) expect(MATERIAIS_CORPO.has(m) || 'ijvw'.includes(m)).toBe(true)
      for (const m of ['A', 'D', 'l', 'o', 'g', '5']) expect(todos.includes(m), `${nome} sem ${m}`).toBe(true)
      for (const m of p.cabelo.join('')) expect('.abcd'.includes(m)).toBe(true)
    }
  })

  it('veste o uniforme, troca de pele e de cabelo e cobre o braco na manga longa', () => {
    const base = poseParaRgba(UNIFORME, APARENCIA_PADRAO, 'frente')
    expect(base.length).toBe(LARGURA_POSE * ALTURA_POSE * 4)
    expect(contarCor(base, UNIFORME.cores[0])).toBeGreaterThan(20)
    expect(assinatura(poseParaRgba({ ...UNIFORME, cores: ['#1e4fc8', '#f4f4f4', '#c81e1e'] }, APARENCIA_PADRAO, 'frente'))).not.toBe(assinatura(base))
    expect(assinatura(poseParaRgba(UNIFORME, { ...APARENCIA_PADRAO, pele: 5 }, 'frente'))).not.toBe(assinatura(base))
    const careca = poseParaRgba(UNIFORME, { ...APARENCIA_PADRAO, cabelo: 'careca' }, 'frente')
    expect(contarCor(base, CORES_CABELO[APARENCIA_PADRAO.corCabelo].rampa[0])).toBeGreaterThan(5)
    expect(contarCor(careca, CORES_CABELO[APARENCIA_PADRAO.corCabelo].rampa[0])).toBe(0)
    const longa = poseParaRgba({ ...UNIFORME, manga: 'longa' }, APARENCIA_PADRAO, 'frente')
    const pele = TONS_PELE[APARENCIA_PADRAO.pele].rampa
    const peleNaTela = (rgba: Uint8ClampedArray) => pele.reduce((n, c) => n + contarCor(rgba, c), 0)
    expect(peleNaTela(longa)).toBeLessThan(peleNaTela(base) - 20)
  })

  it('as poses sao diferentes e a comemoracao pula com os bracos para cima', () => {
    const assinaturas = POSES.map((p) => assinatura(poseParaRgba(UNIFORME, APARENCIA_PADRAO, p)))
    expect(new Set(assinaturas).size).toBe(POSES.length)
    expect(COMEMORACAO.some(([p, altura]) => p === 'vibra' && altura >= 5)).toBe(true)
    expect(COMEMORACAO.every(([, altura]) => altura <= 8 && altura >= -8)).toBe(true)
  })
})
