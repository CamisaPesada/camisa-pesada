import { describe, expect, it } from 'vitest'
import type { Clube, Jogador, Liga, Posicao } from '../tipos/dominio'
import { contratosNaViradaLocal, propostasIADaRodada, sincronizarContratos } from './contratosLocal'
import { avisosDoClube, contrapropostaIALocal, deOlhoLocal, observarLocal, propostasIADoClube, renovarContratoLocal, responderPropostaIALocal, type BaseMercadoAbertoLocal } from './mercadoAbertoLocal'
import { montarNotificacoes } from '../lib/notificacoes'

const M = 1_000_000
const ELENCO: Posicao[] = ['GOL', 'GOL', 'GOL', 'ZAG', 'ZAG', 'ZAG', 'ZAG', 'LAT', 'LAT', 'LAT', 'VOL', 'VOL', 'VOL', 'MEI', 'MEI', 'MEI', 'ATA', 'ATA', 'ATA', 'ATA']

function base(): BaseMercadoAbertoLocal {
  const liga = { id: 'L', status: 'temporada', temporadaAtual: 1, rodadaAtual: 3, seed: 4242 } as unknown as Liga
  const clube = (id: string, dono: string | null, divisao = 'C') => ({ id, ligaId: 'L', donoId: dono, divisao, caixa: 60 * M, nome: `Clube ${id}`, arquetipo: null }) as unknown as Clube
  const clubes = [clube('gil', 'u1'), clube('hugo', 'u2'), clube('iaC', null), clube('iaA', null, 'A')]
  const jogadores: Jogador[] = []
  for (const c of clubes) {
    ELENCO.forEach((posicao, i) => jogadores.push({ id: `${c.id}-${i}`, ligaId: 'L', clubeId: c.id, nome: `${c.id} ${posicao} ${i}`, posicao, overall: 60 + (i % 5), potencial: 65, idade: 25, tracos: [], precoBase: 2 * M, salario: 30_000, valorMercado: 2 * M, origem: 'ia', realId: null }))
  }
  const b: BaseMercadoAbertoLocal = { ligas: [liga], clubes, jogadores }
  sincronizarContratos(b)
  return b
}
const nunca = () => false
const liga = (b: BaseMercadoAbertoLocal) => b.ligas[0]

describe('contratos, propostas da IA e de olho no modo local', () => {
  it('quem chega no clube de tecnico ganha contrato de 1 a 4 temporadas; a IA fica sem prazo', () => {
    const b = base()
    for (const j of b.jogadores) {
      if (j.clubeId === 'gil') expect(j.contratoAte).toBeGreaterThanOrEqual(1)
      if (j.clubeId === 'gil') expect(j.contratoAte).toBeLessThanOrEqual(4)
      if (j.clubeId === 'iaC') expect(j.contratoAte ?? null).toBeNull()
    }
  })

  it('a renovacao estende 2 temporadas e o craque recusa a Serie C', () => {
    const b = base()
    const craque = b.jogadores.find((j) => j.id === 'gil-16') as Jogador
    craque.reputacao = 4
    expect(() => renovarContratoLocal(b, craque.id, 'u1')).toThrow(/não quer renovar/)
    const normal = b.jogadores.find((j) => j.id === 'gil-17') as Jogador
    renovarContratoLocal(b, normal.id, 'u1')
    expect(normal.contratoAte).toBe(3)
  })

  it('propostas chegam pela seed, aceitar vende pelo valor e a contraproposta tem teto', () => {
    const b = base()
    for (let r = 1; r <= 30 && propostasIADoClube(b, 'L', 'u1').length === 0; r++) propostasIADaRodada(b, liga(b), r)
    const [p] = propostasIADoClube(b, 'L', 'u1')
    expect(p).toBeDefined()
    expect(p.status).toBe('aberta')
    expect(p.valor).toBeGreaterThanOrEqual(1.8 * M)
    expect(p.valor).toBeLessThanOrEqual(2.6 * M)
    expect(() => responderPropostaIALocal(b, p.id, true, 'u2', nunca)).toThrow()
    const caixaAntes = b.clubes.find((c) => c.id === 'gil')?.caixa ?? 0
    responderPropostaIALocal(b, p.id, true, 'u1', nunca)
    expect(b.jogadores.find((j) => j.id === p.jogadorId)?.clubeId).toBe(p.compradorId)
    expect(b.clubes.find((c) => c.id === 'gil')?.caixa).toBe(caixaAntes + p.valor)

    // Contraproposta: acima de 125% a IA sempre desiste e o jogador fica
    for (let r = 31; r <= 80 && !propostasIADoClube(b, 'L', 'u1').some((x) => x.status === 'aberta'); r++) propostasIADaRodada(b, liga(b), r)
    const aberta = propostasIADoClube(b, 'L', 'u1').find((x) => x.status === 'aberta')
    expect(aberta).toBeDefined()
    if (!aberta) return
    expect(contrapropostaIALocal(b, aberta.id, Math.ceil((aberta.valor * 1.3) / 50_000) * 50_000, 'u1', nunca)).toBe('desiste')
    expect(b.jogadores.find((j) => j.id === aberta.jogadorId)?.clubeId).toBe('gil')
  })

  it('a proposta da rodada anterior expira', () => {
    const b = base()
    let r = 1
    for (; r <= 30 && propostasIADoClube(b, 'L', 'u1').length === 0; r++) propostasIADaRodada(b, liga(b), r)
    propostasIADaRodada(b, liga(b), r + 1)
    expect(propostasIADoClube(b, 'L', 'u1').find((p) => p.rodada === r - 1)?.status).toBe('expirada')
  })

  it('de olho: o dono fica sabendo quem esta de olho, e o sininho avisa', () => {
    const b = base()
    observarLocal(b, 'gil-13', true, 'u2')
    expect(() => observarLocal(b, 'hugo-13', true, 'u2')).toThrow(/outros técnicos/)
    const apelido = (id: string) => (id === 'u2' ? 'Hugo' : 'Gil')
    expect(deOlhoLocal(b, 'L', 'u2', apelido).filter((o) => o.meu).map((o) => o.jogadorId)).toEqual(['gil-13'])
    const doGil = deOlhoLocal(b, 'L', 'u1', apelido)
    expect(doGil).toEqual([expect.objectContaining({ jogadorId: 'gil-13', tecnico: 'Hugo', meu: false })])
    const avisos = montarNotificacoes({
      temporada: 1,
      rodada: 3,
      emTemporada: true,
      copa: false,
      clubeId: 'gil',
      nomeDoClube: (id) => `Clube ${id}`,
      elenco: b.jogadores.filter((j) => j.clubeId === 'gil'),
      propostasTroca: [],
      propostasIA: [],
      avisos: [],
      deOlho: doGil,
      leiloes: [],
      nomeDoJogador: () => '?',
      partidas: [],
    })
    expect(avisos.some((n) => n.tipo === 'de_olho' && n.texto.includes('Hugo'))).toBe(true)
    observarLocal(b, 'gil-13', false, 'u2')
    expect(deOlhoLocal(b, 'L', 'u1', apelido)).toEqual([])
  })

  it('sininho: no elenco minimo o aviso do contrato diz que quem nao pode sair fica mais 1 temporada', () => {
    const b = base()
    for (const j of b.jogadores.filter((x) => x.clubeId === 'hugo')) j.contratoAte = j.posicao === 'GOL' ? 1 : 3
    const aviso = (elenco: typeof b.jogadores) =>
      montarNotificacoes({
        temporada: 1, rodada: 3, emTemporada: true, copa: false, clubeId: 'hugo', nomeDoClube: () => '?', elenco,
        propostasTroca: [], propostasIA: [], avisos: [], deOlho: [], leiloes: [], nomeDoJogador: () => '?', partidas: [],
      }).find((n) => n.tipo === 'contrato')
    expect(aviso(b.jogadores.filter((j) => j.clubeId === 'hugo'))?.texto).toContain('fica mais 1 temporada')
    const goleiro = b.jogadores.find((j) => j.clubeId === 'hugo' && j.posicao === 'GOL')!
    expect(aviso([{ ...goleiro }, ...b.jogadores.filter((j) => j.clubeId === 'hugo' && j.posicao !== 'GOL'), ...b.jogadores.filter((j) => j.clubeId === 'hugo' && j.posicao === 'GOL').slice(1).map((j) => ({ ...j, contratoAte: 3 })), { ...goleiro, id: 'extra', contratoAte: 3 }])?.texto).toContain('sai de graça')
  })

  it('na virada sai de graca quem tem contrato acabando, com aviso; quem completa o elenco fica mais 1', () => {
    const b = base()
    for (const j of b.jogadores.filter((x) => x.clubeId === 'hugo')) j.contratoAte = j.posicao === 'GOL' ? 1 : 3
    contratosNaViradaLocal(b, liga(b))
    const goleiros = b.jogadores.filter((j) => j.id.startsWith('hugo-') && j.posicao === 'GOL')
    expect(goleiros.filter((j) => j.clubeId === null)).toHaveLength(1)
    expect(goleiros.filter((j) => j.clubeId === 'hugo' && j.contratoAte === 2)).toHaveLength(2)
    const avisos = avisosDoClube(b, 'L', 'u2')
    expect(avisos.filter((a) => a.tipo === 'contrato_saiu')).toHaveLength(1)
    expect(avisos.filter((a) => a.tipo === 'contrato_ficou')).toHaveLength(2)
  })
})
