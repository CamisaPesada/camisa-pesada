// Instrucao por setor (item 14a do teste dos amigos, 2026-12-29): laterais, volantes e atacantes.
// Medido em 400 jogos x 4 planos do rival por opcao: nenhuma passa de 0,04 ponto por jogo sobre o
// normal (sem escolha certa sempre); o efeito aparece nas contas do jogo.
import { describe, expect, it } from 'vitest'
import { simularPartida } from './partida'
import { contextoDeTeste, timeDeTeste } from './paraTestes'
import { gastoDeEnergia, INSTRUCOES_PADRAO, lerTatica, TATICA_PADRAO, type Instrucoes, type Tatica } from './tatica'

function medir(ins: Partial<Instrucoes>, rival: Partial<Tatica>, n = 300) {
  let contraDoRival = 0, cruzamentos = 0
  for (let i = 0; i < n; i++) {
    const eu = timeDeTeste('EUU', 65, { tatica: { instrucoes: { ...INSTRUCOES_PADRAO, ...ins } } })
    const r = simularPartida([eu, timeDeTeste('ELE', 65, { tatica: rival })], contextoDeTeste(5000 + i))
    contraDoRival += r.estatisticas[1].funil.contra.tentativas
    cruzamentos += r.estatisticas[0].cruzamentos.tentativas
  }
  return { contraDoRival: contraDoRival / n, cruzamentos: cruzamentos / n }
}

describe('instrucoes por setor', () => {
  it('plano sem instrucoes continua igual (o campo so e gravado fora do normal)', () => {
    expect(lerTatica(TATICA_PADRAO)).toEqual(TATICA_PADRAO)
    expect(lerTatica({ ...TATICA_PADRAO, instrucoes: INSTRUCOES_PADRAO })).toEqual(TATICA_PADRAO)
    expect(lerTatica({ instrucoes: { laterais: 'apoiam', volantes: 'xx' } }).instrucoes).toEqual({ laterais: 'apoiam', volantes: 'normal', atacantes: 'normal' })
  })

  it('o gasto de energia sobe com os laterais apoiando e cai com eles fixos', () => {
    const base = gastoDeEnergia(TATICA_PADRAO).fator
    expect(gastoDeEnergia({ ...TATICA_PADRAO, instrucoes: { ...INSTRUCOES_PADRAO, laterais: 'apoiam' } }).fator).toBeGreaterThan(base)
    expect(gastoDeEnergia({ ...TATICA_PADRAO, instrucoes: { ...INSTRUCOES_PADRAO, laterais: 'fixos' } }).fator).toBeLessThan(base)
  })

  it('laterais que apoiam abrem espaco para o contra-ataque do rival; fixos fecham', () => {
    const rival: Partial<Tatica> = { estilo: 'contra_ataque' }
    const apoiam = medir({ laterais: 'apoiam' }, rival)
    const fixos = medir({ laterais: 'fixos' }, rival)
    expect(apoiam.contraDoRival - fixos.contraDoRival).toBeGreaterThan(0.3)
  })
})
