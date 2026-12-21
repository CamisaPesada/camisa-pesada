import { describe, expect, it } from 'vitest'
import { criarMotor, BALANCEAMENTO_MOTOR, type Motor } from './partida'
import { contextoDeTeste, timeDeTeste } from './paraTestes'
import { encaixeDoPlano, lerTreino, pontosDoTreino, ritmoDeLeitura, treinarNaRodada, treinoDaIA, treinoInicial, TREINO } from './planoDeJogo'
import { lerConfronto, melhorResposta, TATICA_PADRAO, type Tatica } from './tatica'
import type { ContextoPartida, TimePartida } from './tipos'

const plano = (p: Partial<Tatica>): Tatica => ({ ...TATICA_PADRAO, ...p })

function jogo(a: Partial<Tatica>, b: Partial<Tatica>, extra: { ctx?: Partial<ContextoPartida>; timeB?: Partial<TimePartida> } = {}): Motor {
  const ma = timeDeTeste('AAA', 70, { tatica: a, controle: 'humano' })
  const mb = { ...timeDeTeste('BBB', 70, { tatica: b, controle: 'humano' }), ...extra.timeB }
  return criarMotor([ma, mb], contextoDeTeste(777, extra.ctx))
}
const ate = (m: Motor, minuto: number) => {
  let g = 0
  m.avancar()
  while (m.estado().minuto < minuto && !m.terminou() && g++ < 300) m.avancar()
}

describe('encaixe da formacao com o plano', () => {
  it('o plano padrao e neutro e os planos tipicos encaixam', () => {
    expect(encaixeDoPlano(TATICA_PADRAO).nivel).toBe('neutro')
    expect(encaixeDoPlano(plano({ formacao: '5-4-1', postura: 'retranca', linha: 'baixa' })).nivel).toBe('otimo')
    expect(encaixeDoPlano(plano({ formacao: '4-3-3', estilo: 'pelas_pontas' })).nivel).toBe('bom')
    const ruim = encaixeDoPlano(plano({ formacao: '5-4-1', marcacao: 'pressao_alta', postura: 'tudo_ou_nada' }))
    expect(ruim.nivel).toBe('ruim')
    expect(ruim.pontos).toBe(-2)
    expect(ruim.naoCombina.length).toBe(2)
  })
})

describe('estilo da casa (treino)', () => {
  it('o Plano A sobe, o resto cai, com teto e piso; o Estrategista treina em dobro', () => {
    const t1 = treinarNaRodada(treinoInicial(), { estilo: 'contra_ataque', formacao: '4-3-3' }, null)
    expect(t1.estilos.contra_ataque).toBe(TREINO.inicial + TREINO.ganho)
    expect(t1.estilos.posse).toBe(TREINO.inicial - TREINO.perda)
    expect(t1.formacoes['4-3-3']).toBe(TREINO.inicial + TREINO.ganho)
    const est = treinarNaRodada(treinoInicial(), { estilo: 'contra_ataque', formacao: '4-3-3' }, 'estrategista')
    expect(est.estilos.contra_ataque).toBe(TREINO.inicial + 2 * TREINO.ganho)
    let t = treinoInicial()
    for (let i = 0; i < 30; i++) t = treinarNaRodada(t, { estilo: 'posse', formacao: '4-4-2' }, null)
    expect(t.estilos.posse).toBe(TREINO.teto)
    expect(t.estilos.jogo_direto).toBe(TREINO.piso)
    expect(pontosDoTreino(t, { estilo: 'posse', formacao: '4-4-2' })).toBeGreaterThan(3)
    expect(pontosDoTreino(t, { estilo: 'jogo_direto', formacao: '3-5-2' })).toBeLessThan(-1.5)
    expect(pontosDoTreino(null, { estilo: 'posse', formacao: '4-4-2' })).toBe(0)
  })

  it('le o treino salvo com seguranca e a IA domina o proprio plano', () => {
    expect(lerTreino(null)).toEqual(treinoInicial())
    expect(lerTreino({ estilos: { posse: 'x', contra_ataque: 300 } }).estilos.contra_ataque).toBe(100)
    const ia = treinoDaIA({ estilo: 'jogo_direto', formacao: '4-4-2' })
    expect(pontosDoTreino(ia, { estilo: 'jogo_direto', formacao: '4-4-2' })).toBeGreaterThan(pontosDoTreino(ia, { estilo: 'posse', formacao: '4-4-2' }))
  })

  it('no jogo o treino e o encaixe entram nos pontos do time', () => {
    let treino = treinoInicial()
    for (let i = 0; i < 10; i++) treino = treinarNaRodada(treino, { estilo: 'contra_ataque', formacao: '5-4-1' }, null)
    const m = jogo({}, { formacao: '5-4-1', estilo: 'contra_ataque', linha: 'baixa' }, { timeB: { treino } })
    const p = m.planoDeJogo(1)
    expect(p.encaixe).toBe(2)
    expect(p.treino).toBeGreaterThan(3)
  })
})

describe('custo de trocar o plano', () => {
  it('trocar o estilo com a bola rolando custa pontos por 10 minutos; trocas seguidas somam ate o teto', () => {
    const C = BALANCEAMENTO_MOTOR.trocaDePlano
    const m = jogo({}, {})
    expect(m.aplicar({ tipo: 'tatica', time: 0, tatica: { estilo: 'jogo_direto' } })).toBeNull()
    expect(m.ajuste(0)).toBeNull() // antes do apito e de graca
    ate(m, 20)
    const min = m.estado().minuto
    m.aplicar({ tipo: 'tatica', time: 0, tatica: { estilo: 'contra_ataque' } })
    expect(m.ajuste(0)).toEqual({ pontos: C.pontos, ate: min + C.minutos })
    m.aplicar({ tipo: 'tatica', time: 0, tatica: { linha: 'baixa' } })
    m.aplicar({ tipo: 'tatica', time: 0, tatica: { foco: 'pontas' } })
    expect(m.ajuste(0)?.pontos).toBe(C.teto)
    m.aplicar({ tipo: 'tatica', time: 1, tatica: { postura: 'ofensivo' } })
    expect(m.ajuste(1)).toBeNull() // postura nao custa
    ate(m, min + C.minutos + 1)
    expect(m.ajuste(0)).toBeNull()
  })
})

describe('neblina: o auxiliar le o plano do rival com o tempo', () => {
  it('oculto no apito, palpite depois e certeza; quando o rival muda, a leitura recomeca', () => {
    const m = jogo({}, { estilo: 'contra_ataque' })
    m.avancar()
    expect(m.leituraDoRival(0).pecas.estilo.nivel).toBe('oculto')
    expect(m.leituraDoRival(0).pecas.estilo.valor).toBeNull()
    expect(m.leituraDoRival(0).formacao).toBe(TATICA_PADRAO.formacao) // formacao se ve na hora
    ate(m, 30)
    const lido = m.leituraDoRival(0).pecas.estilo
    expect(lido).toEqual({ nivel: 'certeza', valor: 'contra_ataque', faltam: 0 })
    expect(m.eventos().some((e) => e.tipo === 'lance' && /Leitura do auxiliar/.test(e.texto))).toBe(true)
    m.aplicar({ tipo: 'tatica', time: 1, tatica: { estilo: 'jogo_direto' } })
    expect(m.leituraDoRival(0).pecas.estilo.nivel).toBe('oculto')
    expect(m.leituraDoRival(0).pecas.linha.nivel).toBe('certeza')
    // A narracao da troca nao entrega o estilo novo
    expect(m.eventos().at(-1)?.texto).not.toMatch(/Jogo Direto/)
  })

  it('Olheiro le mais rapido e o Treino Secreto do rival atrasa a leitura', () => {
    const normal = ritmoDeLeitura({ olheiro: false, rivalTreinoSecreto: false, decisaoTaticaMedia: 60 })
    expect(ritmoDeLeitura({ olheiro: true, rivalTreinoSecreto: false, decisaoTaticaMedia: 60 })).toBeLessThan(normal)
    expect(ritmoDeLeitura({ olheiro: false, rivalTreinoSecreto: true, decisaoTaticaMedia: 60 })).toBeGreaterThan(normal)
    expect(ritmoDeLeitura({ olheiro: false, rivalTreinoSecreto: false, decisaoTaticaMedia: 80 })).toBeLessThan(normal)
    const secreto = jogo({}, {}, { ctx: { treinoSecreto: [false, true] } })
    const aberto = jogo({}, {})
    ate(secreto, 14)
    ate(aberto, 14)
    expect(secreto.leituraDoRival(0).pecas.estilo.faltam).toBeGreaterThan(aberto.leituraDoRival(0).pecas.estilo.faltam)
  })

  it('a leitura com pecas ocultas nao conta counter que dependa delas (a IA nao adivinha)', () => {
    const contra = plano({ estilo: 'contra_ataque' })
    const alta = plano({ linha: 'alta' })
    expect(lerConfronto(contra, alta).saldo).toBeGreaterThan(0)
    expect(lerConfronto(contra, alta, ['linha']).fortes).not.toContain(lerConfronto(contra, alta).fortes[0])
    expect(melhorResposta(plano({ estilo: 'posse' }), alta, ['estilo', 'linha', 'marcacao', 'foco'])).toBeNull()
  })
})
