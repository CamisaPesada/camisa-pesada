import { describe, expect, it } from 'vitest'
import {
  ALTURA_APERTO,
  LARGURA_APERTO,
  TEMPOS_APERTO,
  balancoDoAperto,
  coresDoAperto,
  estrelasDoAperto,
  faseDoAperto,
  quadroDoAperto,
} from './apertoDeMaos'
import { CORES_TECNICO } from './retratoArquetipo'

const cores = {
  mangaClube: { base: '#c83030', luz: '#e05050', sombra: '#902020' },
  punhoClube: '#f8d030',
  peleClube: CORES_TECNICO.negociador.pele,
  mangaTecnico: CORES_TECNICO.paizao.roupa,
  peleTecnico: CORES_TECNICO.paizao.pele,
}

/** Quantos pixels tem esta cor no quadro. */
function contar(dados: Uint8ClampedArray, hex: string): number {
  const n = parseInt(hex.slice(1), 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  let total = 0
  for (let i = 0; i < dados.length; i += 4) if (dados[i] === r && dados[i + 1] === g && dados[i + 2] === b) total++
  return total
}

describe('Aperto de maos do contrato', () => {
  it('segue a ordem: chegando, apertando, balancando e assinado', () => {
    expect(faseDoAperto(0)).toBe('chegando')
    expect(faseDoAperto(TEMPOS_APERTO.chegada + 0.01)).toBe('apertando')
    expect(faseDoAperto(TEMPOS_APERTO.encontro + 0.01)).toBe('balancando')
    expect(faseDoAperto(TEMPOS_APERTO.balanco + 0.01)).toBe('assinado')
    expect(TEMPOS_APERTO.total).toBeGreaterThan(TEMPOS_APERTO.balanco)
  })

  it('balanca para cima e para baixo e para quieto no fim', () => {
    const passos = Array.from({ length: 60 }, (_, i) => balancoDoAperto(TEMPOS_APERTO.encontro + (i / 60) * (TEMPOS_APERTO.balanco - TEMPOS_APERTO.encontro)))
    expect(Math.min(...passos)).toBeLessThan(0)
    expect(Math.max(...passos)).toBeGreaterThan(0)
    expect(balancoDoAperto(0)).toBe(0)
    expect(balancoDoAperto(TEMPOS_APERTO.total)).toBe(0)
  })

  it('desenha o quadro inteiro, opaco e sempre igual no mesmo instante', () => {
    const q = quadroDoAperto(1.2, cores)
    expect(q).toHaveLength(LARGURA_APERTO * ALTURA_APERTO * 4)
    for (let i = 3; i < q.length; i += 4) expect(q[i]).toBe(255)
    expect(quadroDoAperto(1.2, cores)).toEqual(q)
  })

  it('os bracos entram pelos lados: no comeco quase nao aparecem as maos', () => {
    const peleNoComeco = contar(quadroDoAperto(0, cores), cores.peleTecnico.base)
    const peleNoAperto = contar(quadroDoAperto(1.2, cores), cores.peleTecnico.base)
    expect(peleNoComeco).toBe(0)
    expect(peleNoAperto).toBeGreaterThan(80)
  })

  it('veste o clube de um lado e o tecnico do outro', () => {
    const q = quadroDoAperto(2.5, cores)
    expect(contar(q, cores.mangaClube.base)).toBeGreaterThan(200)
    expect(contar(q, cores.mangaTecnico.base)).toBeGreaterThan(200)
    expect(contar(q, cores.punhoClube)).toBeGreaterThan(10)
  })

  it('estrelas so depois de assinado e dentro do quadro', () => {
    expect(estrelasDoAperto(1)).toEqual([])
    const estrelas = estrelasDoAperto(2.5)
    expect(estrelas.length).toBeGreaterThan(3)
    for (const e of estrelas) {
      expect(e.x).toBeGreaterThan(0)
      expect(e.x).toBeLessThan(LARGURA_APERTO - 1)
      expect(e.y).toBeGreaterThan(0)
      expect(e.y).toBeLessThan(ALTURA_APERTO - 1)
    }
  })
})

describe('Cores do aperto', () => {
  it('manga do clube na cor do uniforme e peles sempre diferentes', () => {
    for (const a of ['estrategista', 'negociador', 'paizao', 'olheiro'] as const) {
      const c = coresDoAperto(a, { cores: ['#c83030', '#ffffff', '#f8d030'] })
      expect(c.mangaClube.base).toBe('#c83030')
      expect(c.punhoClube).toBe('#f8d030')
      expect(c.peleClube.base).not.toBe(c.peleTecnico.base)
      expect(c.mangaTecnico).toBe(CORES_TECNICO[a].roupa)
    }
    // detalhe igual a cor principal: o punho usa a segunda cor para aparecer
    expect(coresDoAperto('olheiro', { cores: ['#c83030', '#ffffff', '#c83030'] }).punhoClube).toBe('#ffffff')
  })
})
