import { describe, expect, it } from 'vitest'
import { codificarEscudo, decodificarEscudo, gerarEscudo, TAMANHO_ESCUDO } from './escudo'
import {
  baldeDeTinta,
  comporEscudo,
  contaGotas,
  desfazer,
  iniciarHistorico,
  LIMITE_HISTORICO,
  pintarLinha,
  pintarPixel,
  refazer,
  registrar,
  RETOQUES_VAZIOS,
  retoquesValidos,
  siglaLegivel,
  temRetoques,
} from './editorEscudo'

const N = TAMANHO_ESCUDO
const base = gerarEscudo({ moldura: 'classico', padrao: 'liso', primaria: 13, secundaria: 1, detalhe: 8, anel: 9, simbolo: 'estrela', sigla: 'CPS' })
const cor = (escudo: ReturnType<typeof comporEscudo>, x: number, y: number) => decodificarEscudo(escudo)[y * N + x]

describe('Camada de retoques', () => {
  it('sem retoques o escudo montado fica igual', () => {
    expect(comporEscudo(base, RETOQUES_VAZIOS)).toEqual(base)
    expect(temRetoques(RETOQUES_VAZIOS)).toBe(false)
    expect(retoquesValidos(RETOQUES_VAZIOS)).toBe(true)
  })

  it('formato invalido e recusado', () => {
    expect(retoquesValidos('abc')).toBe(false)
    expect(retoquesValidos(RETOQUES_VAZIOS.slice(1) + 'z')).toBe(false)
    expect(retoquesValidos(null)).toBe(false)
  })

  it('pincel pinta por cima e a borracha deixa transparente', () => {
    let r = pintarPixel(RETOQUES_VAZIOS, 15, 20, 4, false)
    r = pintarPixel(r, 16, 20, null, false)
    const final = comporEscudo(base, r)
    expect(cor(final, 15, 20)).toBe(4)
    expect(cor(final, 16, 20)).toBe(-1)
    expect(retoquesValidos(r)).toBe(true)
  })

  it('pode pintar fora da moldura (ex.: estrela acima do escudo)', () => {
    expect(cor(base, 0, 0)).toBe(-1)
    expect(cor(comporEscudo(base, pintarPixel(RETOQUES_VAZIOS, 0, 0, 8, false)), 0, 0)).toBe(8)
  })

  it('espelho pinta o reflexo do outro lado', () => {
    const final = comporEscudo(base, pintarPixel(RETOQUES_VAZIOS, 3, 10, 4, true))
    expect(cor(final, 3, 10)).toBe(4)
    expect(cor(final, N - 1 - 3, 10)).toBe(4)
  })

  it('toque fora da grade nao muda nada', () => {
    expect(pintarPixel(RETOQUES_VAZIOS, -1, 5, 4, true)).toBe(RETOQUES_VAZIOS)
    expect(pintarPixel(RETOQUES_VAZIOS, 5, N, 4, false)).toBe(RETOQUES_VAZIOS)
  })

  it('arrastar rapido pinta a linha inteira sem buracos', () => {
    const final = comporEscudo(base, pintarLinha(RETOQUES_VAZIOS, [2, 2], [12, 2], 4, false))
    for (let x = 2; x <= 12; x++) expect(cor(final, x, 2)).toBe(4)
  })

  it('os retoques sobrevivem a troca de moldura', () => {
    const r = pintarPixel(RETOQUES_VAZIOS, 15, 20, 4, false)
    const outro = gerarEscudo({ moldura: 'redondo', padrao: 'faixa', primaria: 10, secundaria: 1, detalhe: 1, anel: 3, simbolo: null, sigla: 'CPS' })
    expect(cor(comporEscudo(outro, r), 15, 20)).toBe(4)
  })
})

describe('Balde de tinta', () => {
  it('preenche so a area da mesma cor ligada ao ponto', () => {
    const quadro = new Array<number>(N * N).fill(-1)
    for (let x = 0; x < N; x++) quadro[10 * N + x] = 0 // linha preta divide a grade
    const limpo = codificarEscudo(quadro)
    const final = comporEscudo(limpo, baldeDeTinta(limpo, RETOQUES_VAZIOS, 5, 2, 13, false))
    expect(cor(final, 0, 0)).toBe(13)
    expect(cor(final, 31, 9)).toBe(13)
    expect(cor(final, 5, 10)).toBe(0) // a linha fica
    expect(cor(final, 5, 20)).toBe(-1) // o outro lado nao
  })

  it('balde com a mesma cor nao muda nada', () => {
    const fundo = contaGotas(base, 8, 16)
    expect(baldeDeTinta(base, RETOQUES_VAZIOS, 8, 16, fundo, false)).toBe(RETOQUES_VAZIOS)
  })
})

describe('Conta-gotas', () => {
  it('pega a cor do escudo final', () => {
    const r = pintarPixel(RETOQUES_VAZIOS, 15, 20, 19, false)
    expect(contaGotas(comporEscudo(base, r), 15, 20)).toBe(19)
    expect(contaGotas(base, 0, 0)).toBeNull()
    expect(contaGotas(base, 99, 0)).toBeNull()
  })
})

describe('Desfazer e refazer', () => {
  it('volta e avanca na ordem certa', () => {
    const a = pintarPixel(RETOQUES_VAZIOS, 1, 1, 4, false)
    const b = pintarPixel(a, 2, 2, 4, false)
    let h = registrar(registrar(iniciarHistorico(RETOQUES_VAZIOS), a), b)
    h = desfazer(h)
    expect(h.atual).toBe(a)
    h = desfazer(h)
    expect(h.atual).toBe(RETOQUES_VAZIOS)
    expect(desfazer(h)).toBe(h)
    h = refazer(h)
    expect(h.atual).toBe(a)
    // pintar depois de desfazer apaga o "refazer"
    h = registrar(h, pintarPixel(a, 3, 3, 4, false))
    expect(h.futuro).toHaveLength(0)
    expect(refazer(h)).toBe(h)
  })

  it('o historico tem limite para nao pesar no celular', () => {
    let h = iniciarHistorico(RETOQUES_VAZIOS)
    for (let i = 0; i < LIMITE_HISTORICO + 20; i++) h = registrar(h, pintarPixel(h.atual, i % N, Math.floor(i / N), 4, false))
    expect(h.passado).toHaveLength(LIMITE_HISTORICO)
  })

  it('estado igual nao vira passo de desfazer', () => {
    const h = iniciarHistorico(RETOQUES_VAZIOS)
    expect(registrar(h, RETOQUES_VAZIOS)).toBe(h)
  })
})

describe('Sigla legivel na faixa preta', () => {
  it('cores claras passam e escuras nao', () => {
    expect(siglaLegivel(1)).toBe(true) // branco
    expect(siglaLegivel(8)).toBe(true) // amarelo
    expect(siglaLegivel(9)).toBe(true) // dourado
    expect(siglaLegivel(0)).toBe(false) // preto
    expect(siglaLegivel(16)).toBe(false) // azul marinho
    expect(siglaLegivel(6)).toBe(false) // grena
  })
})
