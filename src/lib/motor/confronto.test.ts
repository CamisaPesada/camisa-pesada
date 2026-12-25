import { describe, expect, it } from 'vitest'
import { criarMotor, simularPartida } from './partida'
import { treinoDaIA } from './planoDeJogo'
import { LISTA_FORMACOES } from '../prancheta'
import { contextoDeTeste, timeDeTeste } from './paraTestes'
import { ESTILOS, LINHAS, MARCACOES, FOCOS, lerConfronto, melhorResposta, TATICA_PADRAO, vantagemNoConfronto, type Tatica } from './tatica'

const plano = (p: Partial<Tatica>): Tatica => ({ ...TATICA_PADRAO, ...p })

/** Gols do time B (visitante) com o plano dado contra o plano do mandante, em N jogos com elencos variados. */
function golsDoVisitante(a: Partial<Tatica>, b: Partial<Tatica>, n: number) {
  let gols = 0
  for (let s = 0; s < n; s++) {
    // Os dois sob comando 'humano' (sem tecnico mexendo): mede o counter puro, sem a IA reagir
    const ma = timeDeTeste(`A${String.fromCharCode(65 + (s % 8))}A`, 70, { tatica: a, controle: 'humano' })
    const mb = timeDeTeste(`B${String.fromCharCode(65 + ((s * 3) % 8))}B`, 70, { tatica: b, controle: 'humano' })
    const m = criarMotor([ma, mb], contextoDeTeste(52000 + s))
    let g = 0
    while (!m.terminou() && g++ < 400) m.avancar()
    gols += m.resultado().placar[1]
  }
  return gols / n
}

describe('duelo tatico (pedra, papel e tesoura)', () => {
  it('ninguem e forte contra tudo: todo plano tem um plano rival que o vence no confronto', () => {
    for (const estilo of ESTILOS)
      for (const linha of LINHAS)
        for (const marcacao of MARCACOES)
          for (const foco of FOCOS) {
            const meu = plano({ estilo, linha, marcacao, foco })
            const temCounter = LISTA_FORMACOES.some((formacao) => ESTILOS.some((e) => LINHAS.some((l) => MARCACOES.some((mc) => FOCOS.some((f) => lerConfronto(meu, plano({ formacao, estilo: e, linha: l, marcacao: mc, foco: f })).saldo < 0)))))
            expect(temCounter, `${estilo}/${linha}/${marcacao}/${foco}`).toBe(true)
          }
  })

  it('a leitura da tela usa os mesmos numeros do motor e mostra os dois lados', () => {
    const contra = plano({ estilo: 'contra_ataque' })
    const linhaAlta = plano({ linha: 'alta' })
    expect(vantagemNoConfronto(contra, linhaAlta)).toBeGreaterThan(0)
    const meu = lerConfronto(contra, linhaAlta)
    expect(meu.saldo).toBeGreaterThan(0)
    expect(meu.fortes.join(' ')).toMatch(/Linha Alta/)
    const deles = lerConfronto(linhaAlta, contra)
    expect(deles.saldo).toBe(-meu.saldo)
    expect(deles.riscos.join(' ')).toMatch(/Contra-ataque/)
    expect(lerConfronto(TATICA_PADRAO, TATICA_PADRAO).saldo).toBe(0)
  })

  it('a IA acha a resposta: contra Linha Alta ela troca para um estilo que ataca as costas', () => {
    const r = melhorResposta(plano({ estilo: 'posse' }), plano({ linha: 'alta' }))
    expect(r).not.toBeNull()
    expect(lerConfronto(plano({ estilo: 'posse', ...r }), plano({ linha: 'alta' })).saldo).toBeGreaterThan(0)
    // Sem counter em jogo, nada muda
    expect(melhorResposta(TATICA_PADRAO, plano({ estilo: 'jogo_direto', linha: 'baixa' }))).not.toEqual({ estilo: 'contra_ataque' })
  })

  it('em campo o counter pesa: Contra-ataque faz mais gols na Linha Alta do que na Linha Baixa', () => {
    const naAlta = golsDoVisitante({ linha: 'alta' }, { estilo: 'contra_ataque' }, 250)
    const naBaixa = golsDoVisitante({ linha: 'baixa' }, { estilo: 'contra_ataque' }, 250)
    expect(naAlta).toBeGreaterThan(naBaixa + 0.3)
  }, 120_000)
})

describe('todos contra todos em campo (revisao de 2026-12-25)', () => {
  // Antes, Retranca + Linha Baixa + Jogo Direto vencia 19 de 23 planos. Agora a bola longa sente a postura,
  // a Linha Baixa sai de tras, a Retranca perde concentracao no fim, a marcacao Leve rouba menos e Pelas
  // Pontas / Posse abrem o bloco baixo. Planos fortes de cada familia, com a IA lendo o jogo no intervalo.
  const PLANOS: Array<[string, Tatica]> = [
    ['padrao', plano({})],
    ['ferrolho 5-4-1', plano({ formacao: '5-4-1', postura: 'retranca', estilo: 'jogo_direto', linha: 'baixa' })],
    ['pontas no ferrolho 5-4-1', plano({ formacao: '5-4-1', postura: 'retranca', estilo: 'pelas_pontas', linha: 'baixa', foco: 'pontas' })],
    ['espera 5-4-1', plano({ formacao: '5-4-1', postura: 'defensivo', estilo: 'contra_ataque', linha: 'baixa' })],
    ['pontas recuado 4-4-2', plano({ postura: 'defensivo', estilo: 'pelas_pontas', linha: 'baixa', foco: 'pontas' })],
    ['pontas 4-3-3', plano({ formacao: '4-3-3', postura: 'ofensivo', estilo: 'pelas_pontas', foco: 'pontas' })],
    ['direto e pressao 4-3-3', plano({ formacao: '4-3-3', estilo: 'jogo_direto', marcacao: 'pressao_alta', linha: 'alta' })],
    ['toque 4-2-3-1', plano({ formacao: '4-2-3-1', estilo: 'posse', marcacao: 'leve', foco: 'centro' })],
    ['posse 3-5-2', plano({ formacao: '3-5-2', estilo: 'posse', foco: 'centro' })],
  ]
  const JOGOS = 100
  const time = (sigla: string, t: Tatica) => ({ ...timeDeTeste(sigla, 65, { tatica: t }), treino: treinoDaIA(t) })
  /** Pontos por jogo de a menos os de b, metade em casa e metade fora. */
  function saldo(a: Tatica, b: Tatica, semente: number) {
    let s = 0
    for (let i = 0; i < JOGOS; i++) {
      const casa = i % 2 === 0
      const r = simularPartida(casa ? [time('AAA', a), time('BBB', b)] : [time('BBB', b), time('AAA', a)], contextoDeTeste(semente + i * 7))
      const eu = casa ? 0 : 1
      s += r.vencedor === null ? 0 : r.vencedor === eu ? 3 : -3
    }
    return s / JOGOS
  }

  it('nenhum plano vence todos: cada um tem pelo menos um plano que o vence', () => {
    const n = PLANOS.length
    const tabela = PLANOS.map(() => Array(n).fill(0) as number[])
    for (let a = 0; a < n; a++)
      for (let b = a + 1; b < n; b++) {
        tabela[a][b] = saldo(PLANOS[a][1], PLANOS[b][1], 61000 + a * 131 + b)
        tabela[b][a] = -tabela[a][b]
      }
    const resumo = PLANOS.map(([nome], i) => `${nome}: ${tabela[i].map((v) => v.toFixed(2)).join(' ')}`).join(' | ')
    for (let i = 0; i < n; i++) expect(Math.min(...tabela[i].filter((_, j) => j !== i)), `${PLANOS[i][0]} | ${resumo}`).toBeLessThan(-0.1)
  }, 180_000)
})
