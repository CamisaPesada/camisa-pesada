import { describe, expect, it } from 'vitest'
import { gravacaoDuravel, lerTextoDaGravacao, limparGravacoesVelhas, pranchetaDoJogo, salvarTextoDaGravacao, VALIDADE_GRAVACAO_MS } from './gravacaoDoJogo'

/** Storage de mentira (o do navegador nao existe no teste). */
function armazem(): Storage {
  const m = new Map<string, string>()
  return {
    get length() {
      return m.size
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, String(v)),
  }
}

const OFICIAL = 'camisapesada_jogo_abc'
const AMISTOSO = 'camisapesada_amistoso_x'

describe('gravacao do jogo ao vivo', () => {
  it('jogo oficial volta depois de fechar a aba (localStorage); amistoso so na aba', () => {
    expect(gravacaoDuravel(OFICIAL)).toBe(true)
    expect(gravacaoDuravel(AMISTOSO)).toBe(false)
    const local = armazem()
    const aba = armazem()
    salvarTextoDaGravacao(OFICIAL, { passo: 12, comandos: [] }, 1000, local, aba)
    salvarTextoDaGravacao(AMISTOSO, { passo: 5, comandos: [] }, 1000, local, aba)
    // Fechou a aba: a aba nova vem vazia
    const abaNova = armazem()
    expect(JSON.parse(lerTextoDaGravacao(OFICIAL, local, abaNova) ?? 'null')).toMatchObject({ passo: 12 })
    expect(lerTextoDaGravacao(AMISTOSO, local, abaNova)).toBeNull()
  })

  it('jogo comecado antes da mudanca (so na aba) continua no F5', () => {
    const aba = armazem()
    aba.setItem(OFICIAL, JSON.stringify({ passo: 7, comandos: [] }))
    expect(JSON.parse(lerTextoDaGravacao(OFICIAL, armazem(), aba) ?? 'null')).toMatchObject({ passo: 7 })
  })

  it('apaga so as gravacoes oficiais paradas ha mais de 7 dias', () => {
    const local = armazem()
    const agora = 10 * VALIDADE_GRAVACAO_MS
    salvarTextoDaGravacao(OFICIAL, { passo: 1, comandos: [] }, agora - 1000, local, null)
    salvarTextoDaGravacao('camisapesada_jogo_velho', { passo: 1, comandos: [] }, agora - VALIDADE_GRAVACAO_MS - 1, local, null)
    local.setItem('camisapesada_jogo_estragado', '{')
    local.setItem('camisapesada_pulsos_liga', '[]')
    expect(limparGravacoesVelhas(local, agora)).toBe(2)
    expect(local.getItem(OFICIAL)).not.toBeNull()
    expect(local.getItem('camisapesada_pulsos_liga')).toBe('[]')
  })

  it('Prancheta congelada no apito: mudar a escalacao com o jogo fechado nao refaz o jogo com outros jogadores', () => {
    const local = armazem()
    // Antes do apito vale a atual (e pode mudar)
    expect(pranchetaDoJogo(OFICIAL, { formacao: '4-4-2' }, local, 1)).toEqual({ formacao: '4-4-2' })
    expect(pranchetaDoJogo(OFICIAL, { formacao: '4-3-3' }, local, 2)).toEqual({ formacao: '4-3-3' })
    // A bola rolou: a gravacao tem passo
    salvarTextoDaGravacao(OFICIAL, { passo: 20, comandos: [] }, 3, local, null)
    expect(pranchetaDoJogo(OFICIAL, { formacao: '5-4-1' }, local, 4)).toEqual({ formacao: '4-3-3' })
    // Amistoso nao congela
    expect(pranchetaDoJogo(AMISTOSO, { formacao: '5-4-1' }, local, 4)).toEqual({ formacao: '5-4-1' })
  })
})
