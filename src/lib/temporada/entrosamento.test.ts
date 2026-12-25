import { describe, expect, it } from 'vitest'
import { ENTROSAMENTO, entrosamentoDepoisDaRodada, entrosamentoEmCampo } from './entrosamento'

describe('entrosamento', () => {
  it('sobe 4 por rodada jogada ate 90; quem nao jogou fica igual', () => {
    expect(entrosamentoDepoisDaRodada(40, true, 0)).toBe(44)
    expect(entrosamentoDepoisDaRodada(40, false, 0)).toBe(40)
    expect(entrosamentoDepoisDaRodada(88, true, 0)).toBe(90)
    let e: number = ENTROSAMENTO.inicioTecnico
    for (let r = 0; r < 12; r++) e = entrosamentoDepoisDaRodada(e, true, 0)
    expect(e).toBe(88)
  })
  it('cada jogador que chega tira 3, no maximo 4 contam por rodada, nunca abaixo de 20', () => {
    expect(entrosamentoDepoisDaRodada(60, true, 1)).toBe(61)
    expect(entrosamentoDepoisDaRodada(60, false, 2)).toBe(54)
    expect(entrosamentoDepoisDaRodada(60, false, 9)).toBe(48)
    expect(entrosamentoDepoisDaRodada(22, false, 4)).toBe(20)
  })
  it('a IA entra em campo com o valor fixo; o clube de tecnico com o seu', () => {
    expect(entrosamentoEmCampo({ donoId: null, entrosamento: 30 })).toBe(ENTROSAMENTO.ia)
    expect(entrosamentoEmCampo({ donoId: 'u1', entrosamento: 72 })).toBe(72)
  })
})
