import { describe, expect, it } from 'vitest'
import { FORMACOES } from '../prancheta'
import { realocar, realocarComOrdem } from './partida'
import { lerPrancheta, PRANCHETA_PADRAO } from './amistoso'
import { timeDeTeste } from './paraTestes'

describe('Vagas dos planos B e C (pedido do dono em 2026-12-30)', () => {
  const time = timeDeTeste('AAA', 70)
  const vagas = FORMACOES['4-3-3']
  it('sem ordem salva, a arrumacao automatica de sempre', () => {
    expect(realocarComOrdem(time.titulares, vagas, null)).toEqual(realocar(time.titulares, vagas))
  })
  it('com ordem, cada jogador fica na vaga escolhida', () => {
    const ordem = [...time.titulares].reverse().map((j) => j.id)
    const r = realocarComOrdem(time.titulares, vagas, ordem)
    for (const { jogador, vaga } of r) expect(ordem[vagas.indexOf(vaga)]).toBe(jogador.id)
  })
  it('quem saiu da ordem (troca no Plano A) vai para a vaga livre', () => {
    const ordem = time.titulares.map((j) => j.id)
    ordem[3] = 'nao-existe'
    const r = realocarComOrdem(time.titulares, vagas, ordem)
    expect(r).toHaveLength(11)
    expect(new Set(r.map((x) => x.vaga)).size).toBe(11)
  })
  it('a prancheta guarda as vagas e o banco; a antiga continua igual', () => {
    expect(lerPrancheta(JSON.parse(JSON.stringify(PRANCHETA_PADRAO)))).toEqual(PRANCHETA_PADRAO)
    const ids = Array.from({ length: 11 }, (_, i) => `j${i}`)
    const p = lerPrancheta({ ...PRANCHETA_PADRAO, vagasDosPlanos: [null, ids, null], banco: ['b1', 'b2'] })
    expect(p.vagasDosPlanos).toEqual([null, ids, null])
    expect(p.banco).toEqual(['b1', 'b2'])
  })
})
