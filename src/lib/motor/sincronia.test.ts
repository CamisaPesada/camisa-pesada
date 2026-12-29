import { describe, expect, it } from 'vitest'
import { assumirAusenteAoVivo, entrarAoVivo, sincronizarAoVivo, type BaseAoVivoLocal } from '../../dados/aoVivoLocal'
import type { Clube, Liga, Partida } from '../../tipos/dominio'
import { criarRng } from '../prng'
import { criarMotor, simularPartida, type Motor } from './partida'
import { contextoDeTeste, timeDeTeste } from './paraTestes'
import { comandosDoPasso, comandosVisiveis, decidirPasso, juntarComandos, passoLiberado, refazerJogo, SINCRONIA, type ComandoNaRede } from './sincronia'
import type { Comando, Evento, Lado, TimePartida } from './tipos'
import type { EventoEspecialDoJogo } from './eventosEspeciais'
import { treinarNaRodada, treinoInicial } from './planoDeJogo'

const cmd = (id: number, lado: Lado, passo: number, comando: Comando): ComandoNaRede => ({ id, lado, passo, comando })

describe('Regras da sincronia', () => {
  it('so libera o passo com as duas fronteiras nele (o ausente nao segura)', () => {
    expect(passoLiberado({ fronteiras: [3, 2], ausentes: [false, false] }, 3)).toBe(false)
    expect(passoLiberado({ fronteiras: [3, 3], ausentes: [false, false] }, 3)).toBe(true)
    expect(passoLiberado({ fronteiras: [3, -1], ausentes: [false, true] }, 3)).toBe(true)
  })

  it('esconde a escolha secreta do outro ate os dois fecharem o passo', () => {
    const lista = [cmd(1, 0, 5, { tipo: 'penalti_batedor', time: 0, escolha: { zona: 'esq_baixa', execucao: 'colocada' } }), cmd(2, 0, 5, { tipo: 'plano', time: 0, plano: 1 })]
    expect(comandosVisiveis(lista, 1, { fronteiras: [5, 4], ausentes: [false, false] }).map((c) => c.id)).toEqual([2])
    expect(comandosVisiveis(lista, 1, { fronteiras: [5, 5], ausentes: [false, false] }).map((c) => c.id)).toEqual([1, 2])
    // O proprio dono sempre ve a sua
    expect(comandosVisiveis(lista, 0, { fronteiras: [5, 4], ausentes: [false, false] }).map((c) => c.id)).toEqual([1, 2])
  })

  it('decide o que fazer com as ordens do passo', () => {
    const minha = cmd(1, 0, 2, { tipo: 'plano', time: 0, plano: 1 })
    const dele = cmd(2, 1, 2, { tipo: 'plano', time: 1, plano: 1 })
    expect(decidirPasso([], 0, 0)).toBe('nada')
    expect(decidirPasso([minha], 0, 1)).toBe('nada')
    expect(decidirPasso([dele], 0, 0)).toBe('aplicar')
    expect(decidirPasso([minha, dele], 0, 1)).toBe('refazer')
    // Ordem minha que eu nao apliquei (F5) ou que caiu em outro passo: refaz
    expect(decidirPasso([minha], 0, 0)).toBe('refazer')
    expect(decidirPasso([], 0, 1)).toBe('refazer')
  })

  it('junta as fotos do banco sem repetir e na ordem do jogo', () => {
    const a = [cmd(3, 0, 1, { tipo: 'plano', time: 0, plano: 1 })]
    const b = [cmd(1, 1, 0, { tipo: 'plano', time: 1, plano: 1 }), cmd(3, 0, 1, { tipo: 'plano', time: 0, plano: 1 })]
    expect(juntarComandos(a, b).map((c) => c.id)).toEqual([1, 3])
    expect(comandosDoPasso([cmd(9, 1, 4, { tipo: 'plano', time: 1, plano: 1 }), cmd(2, 0, 4, { tipo: 'plano', time: 0, plano: 2 })], 4).map((c) => c.id)).toEqual([2, 9])
  })

  it('refazer o jogo da o mesmo resultado que jogar com as mesmas ordens', () => {
    const times: [TimePartida, TimePartida] = [timeDeTeste('AAA', 70, { controle: 'humano' }), timeDeTeste('BBB', 70, { controle: 'humano' })]
    const ctx = contextoDeTeste(77)
    const lista = [cmd(1, 0, 10, { tipo: 'tatica', time: 0, tatica: { postura: 'ofensivo' } }), cmd(2, 1, 30, { tipo: 'plano', time: 1, plano: 0 })]
    const m = refazerJogo(times, ctx, lista, 400)
    const r = simularPartida(times, ctx, lista.map((c) => ({ passo: c.passo, comando: c.comando })))
    expect(m.resultado().placar).toEqual(r.placar)
  })
})

// ---------------------------------------------------------------------------------------------
// Dois navegadores de mentira jogando o mesmo jogo pelo banco local, com ordens em horas aleatorias.
// O cliente abaixo segue o mesmo caminho do usePartidaAoVivo (fecha o passo, espera o outro, aplica
// as ordens do banco e joga), sem a animacao.

function baseDeTeste(): BaseAoVivoLocal {
  const liga = { id: 'L', status: 'temporada', temporadaAtual: 1, rodadaAtual: 1 } as Liga
  const clubes = [
    { id: 'AAA', ligaId: 'L', donoId: 'ana' },
    { id: 'BBB', ligaId: 'L', donoId: 'bia' },
  ] as Clube[]
  const partidas = [{ id: 'J', ligaId: 'L', temporada: 1, rodada: 1, mandanteId: 'AAA', visitanteId: 'BBB', status: 'agendada' }] as Partida[]
  return { ligas: [liga], clubes, partidas }
}

class ClienteDeTeste {
  motor: Motor
  passo = 0
  aplicados = new Map<number, number>()
  registro: ComandoNaRede[] = []
  selado = -1
  adiadas: Comando[] = []
  fora = false
  private base: BaseAoVivoLocal
  private uid: string
  readonly lado: Lado
  private times: [TimePartida, TimePartida]
  private ctx: ReturnType<typeof contextoDeTeste>
  /** Um lance a frente (como o usePartidaAoVivo desde 2026-12-29): fecha o passo seguinte logo depois de jogar. */
  private adiantar: boolean
  constructor(base: BaseAoVivoLocal, uid: string, lado: Lado, times: [TimePartida, TimePartida], ctx: ReturnType<typeof contextoDeTeste>, adiantar = true) {
    this.base = base
    this.uid = uid
    this.lado = lado
    this.times = times
    this.ctx = ctx
    this.adiantar = adiantar
    const r = entrarAoVivo(base, 'J', 'v1', uid, () => true)
    this.registro = r.comandos
    this.motor = criarMotor(times, ctx)
  }
  /** Eventos do ultimo passo jogado (a tela anima a cobranca do penalti por eles). */
  ultimos: readonly Evento[] = []
  /** Ordem do tecnico agora (fora do lance fechado: aplica na hora). */
  ordem(c: Comando): void {
    if (this.fora) return
    if (this.selado >= this.passo) {
      this.adiadas.push(c)
      sincronizarAoVivo(this.base, 'J', [c], null, this.passo, this.uid)
      return
    }
    if (this.motor.aplicar(c) !== null) return
    this.aplicados.set(this.passo, (this.aplicados.get(this.passo) ?? 0) + 1)
    const r = sincronizarAoVivo(this.base, 'J', [c], null, this.passo, this.uid)
    expect(r.passoDosComandos).toBe(this.passo)
  }
  fechar(): void {
    if (this.fora || this.selado >= this.passo) return
    sincronizarAoVivo(this.base, 'J', [], this.passo, this.passo, this.uid)
    this.selado = this.passo
  }
  /** Tenta jogar o passo: devolve true se jogou. */
  tentar(): boolean {
    if (this.fora || this.motor.terminou()) return false
    this.fechar()
    const r = sincronizarAoVivo(this.base, 'J', [], null, this.passo, this.uid)
    this.registro = [...this.registro.filter((c) => c.passo < this.passo), ...r.comandos.filter((c) => c.passo >= this.passo)]
    if (!passoLiberado(r, this.passo)) return false
    const doPasso = comandosDoPasso(this.registro, this.passo)
    const d = decidirPasso(doPasso, this.lado, this.aplicados.get(this.passo) ?? 0)
    if (d === 'refazer') {
      this.motor = refazerJogo(this.times, this.ctx, this.registro.filter((c) => c.passo < this.passo), this.passo)
      for (const c of doPasso) this.motor.aplicar(c.comando)
    } else if (d === 'aplicar') {
      for (const c of doPasso) this.motor.aplicar(c.comando)
    }
    this.ultimos = this.motor.avancar()
    this.passo++
    const pend = this.adiadas
    this.adiadas = []
    this.aplicados.set(this.passo, pend.length)
    for (const c of pend) this.motor.aplicar(c)
    // Sem decisao do tecnico pela frente, o passo seguinte ja fecha enquanto a animacao passaria
    if (this.adiantar && !this.motor.terminou() && !esperaDecisao(this.motor, this.lado)) this.fechar()
    return true
  }
  voltar(): void {
    const r = entrarAoVivo(this.base, 'J', 'v1', this.uid, () => true)
    const ate = Math.max(0, r.fronteiras[r.lado])
    this.registro = r.comandos
    this.motor = refazerJogo(this.times, this.ctx, r.comandos.filter((c) => c.passo < ate), ate)
    this.passo = ate
    this.selado = r.fronteiras[r.lado]
    this.aplicados.clear()
    this.adiadas = []
    this.fora = false
  }
}

/** O jogo para e espera o tecnico (como o `pendenciaDe` da tela): apito, vestiario, penalti, apagao dele. */
function esperaDecisao(m: Motor, lado: Lado): boolean {
  const e = m.estado()
  if (e.fase === 'pre_jogo' || e.fase === 'intervalo' || e.fase === 'fim_tempo_normal' || e.fase === 'intervalo_prorrogacao') return true
  if (e.especial?.apagaoPendente && e.especial.lado === lado) return true
  return e.penaltiPendente !== null || e.fase === 'penaltis'
}

/** Uma ordem qualquer do lado (com nomes de jogadores reais do time). */
function ordemAleatoria(rng: ReturnType<typeof criarRng>, lado: Lado, m: Motor, rival: TimePartida): Comando {
  const emCampo = m.emCampo(lado)
  const banco = m.banco(lado)
  const sorteio = rng.inteiro(0, 5)
  if (sorteio === 0 && banco.length > 0 && emCampo.length > 1) return { tipo: 'substituir', time: lado, sai: emCampo[rng.inteiro(1, emCampo.length - 1)].id, entra: banco[rng.inteiro(0, banco.length - 1)].id }
  if (sorteio === 1) return { tipo: 'tatica', time: lado, tatica: { postura: rng.chance(0.5) ? 'ofensivo' : 'defensivo' } }
  if (sorteio === 2 && emCampo.length > 3) return { tipo: 'trocar_posicao', time: lado, a: emCampo[1].id, b: emCampo[2].id }
  if (sorteio === 3) return { tipo: 'marcacao_individual', time: lado, alvoId: rival.titulares[rng.inteiro(1, 10)].id, chegarJunto: rng.chance(0.5) }
  if (sorteio === 4) return { tipo: 'carta', time: lado, carta: 'blitz' }
  return { tipo: 'plano', time: lado, plano: 0 }
}

describe('Dois tecnicos no mesmo jogo pelo banco', () => {
  const montar = (seed: number) => {
    const times: [TimePartida, TimePartida] = [timeDeTeste('AAA', 70, { controle: 'humano' }), timeDeTeste('BBB', 71, { controle: 'humano' })]
    return { times, ctx: contextoDeTeste(seed) }
  }

  it('os dois navegadores terminam com o mesmo jogo, lance a lance, mesmo com ordens no mesmo lance', () => {
    // Os dois um lance a frente, os dois no jeito antigo (fecha so no fim da animacao) e um de cada
    const modos: Array<[boolean, boolean]> = [[true, true], [false, false], [true, false]]
    for (let seed = 1; seed <= 12; seed++) {
      const [adA, adB] = modos[seed % 3]
      const { times, ctx } = montar(seed)
      const base = baseDeTeste()
      const a = new ClienteDeTeste(base, 'ana', 0, times, ctx, adA)
      const b = new ClienteDeTeste(base, 'bia', 1, times, ctx, adB)
      const rng = criarRng(seed * 31)
      let guarda = 0
      while ((!a.motor.terminou() || !b.motor.terminou()) && guarda++ < 5000) {
        // Cada um faz alguma coisa em ordem aleatoria: da ordem, tenta jogar ou espera
        for (const c of rng.chance(0.5) ? [a, b] : [b, a]) {
          if (c.motor.terminou()) continue
          if (rng.chance(0.12)) c.ordem(ordemAleatoria(rng, c.lado, c.motor, times[c.lado === 0 ? 1 : 0]))
          if (rng.chance(0.6)) c.tentar()
        }
        // No mesmo passo e sem ordem nova ainda nao trocada, os dois motores estao iguais
        const quieto = (c: ClienteDeTeste) => c.adiadas.length === 0 && (c.aplicados.get(c.passo) ?? 0) === 0
        if (a.passo === b.passo && quieto(a) && quieto(b)) {
          expect(a.motor.estado().placar).toEqual(b.motor.estado().placar)
          expect(a.motor.eventos().length).toBe(b.motor.eventos().length)
        }
      }
      expect(a.motor.terminou() && b.motor.terminou()).toBe(true)
      expect(a.motor.resultado().placar).toEqual(b.motor.resultado().placar)
      expect(a.motor.eventos().map((e) => e.texto)).toEqual(b.motor.eventos().map((e) => e.texto))
      // E o jogo gravado (a lista do banco) refaz o mesmo placar
      const lista = base.aoVivo![0].comandos.map((c) => ({ passo: c.passo, comando: c.comando }))
      expect(simularPartida(times, ctx, lista).placar).toEqual(a.motor.resultado().placar)
    }
  }, 30_000)

  it('eventos especiais (festa, churrasco, apagao com escolha, caramelo com Bencao) saem iguais nos dois navegadores', () => {
    const planos: EventoEspecialDoJogo[] = [
      { id: 'festa_torcida', lado: 0, sinalizadores: true, bubassauro: true, intoxicacao: false, romario: false, bencao: false, aceito: true },
      { id: 'churrasco', lado: 1, sinalizadores: false, bubassauro: false, intoxicacao: true, romario: true, bencao: false, aceito: true },
      { id: 'apagao', lado: 0, sinalizadores: false, bubassauro: false, intoxicacao: false, romario: false, bencao: false, aceito: true },
      { id: 'apagao', lado: 1, sinalizadores: false, bubassauro: false, intoxicacao: false, romario: false, bencao: false, aceito: true },
      { id: 'caramelo', lado: 1, sinalizadores: false, bubassauro: false, intoxicacao: false, romario: false, bencao: true, aceito: true },
    ]
    const vistos = new Set<string>()
    for (const [i, plano] of planos.entries()) {
      for (let seed = 1; seed <= 6; seed++) {
        const times: [TimePartida, TimePartida] = [timeDeTeste('AAA', 70, { controle: 'humano' }), timeDeTeste('BBB', 71, { controle: 'humano' })]
        const ctx = { ...contextoDeTeste(seed * 13 + i), eventoEspecial: plano }
        const base = baseDeTeste()
        const a = new ClienteDeTeste(base, 'ana', 0, times, ctx)
        const b = new ClienteDeTeste(base, 'bia', 1, times, ctx)
        const rng = criarRng(seed * 7 + i)
        let guarda = 0
        while ((!a.motor.terminou() || !b.motor.terminou()) && guarda++ < 5000) {
          for (const c of rng.chance(0.5) ? [a, b] : [b, a]) {
            if (c.motor.terminou()) continue
            // Apagao: o tecnico do evento decide (as vezes nao responde e vale esfriar)
            const esp = c.motor.estado().especial
            if (esp?.apagaoPendente && esp.lado === c.lado && rng.chance(0.7)) c.ordem({ tipo: 'apagao', time: c.lado, escolha: rng.chance(0.5) ? 'pressionar' : 'esfriar' })
            if (rng.chance(0.08)) c.ordem(ordemAleatoria(rng, c.lado, c.motor, times[c.lado === 0 ? 1 : 0]))
            if (rng.chance(0.6)) c.tentar()
          }
        }
        expect(a.motor.terminou() && b.motor.terminou()).toBe(true)
        expect(a.motor.resultado().placar).toEqual(b.motor.resultado().placar)
        const especiais = (m: Motor) => m.eventos().filter((e) => e.especial).map((e) => `${e.minuto} ${e.especial} ${e.texto}`)
        expect(especiais(a.motor)).toEqual(especiais(b.motor))
        expect(a.motor.eventos().map((e) => e.texto)).toEqual(b.motor.eventos().map((e) => e.texto))
        for (const e of a.motor.eventos()) if (e.especial) vistos.add(e.especial)
        // O jogo gravado refaz o mesmo placar (F5 no meio do evento)
        const lista = base.aoVivo![0].comandos.map((c) => ({ passo: c.passo, comando: c.comando }))
        expect(simularPartida(times, ctx, lista).placar).toEqual(a.motor.resultado().placar)
      }
    }
    // Os momentos principais apareceram de verdade nesses jogos
    for (const m of ['festa', 'sinalizadores', 'bubassauro', 'churrasco', 'intoxicacao', 'apagao', 'apagao_escolha', 'caramelo', 'bencao']) expect(vistos.has(m), m).toBe(true)
  }, 60_000)

  it('neblina, custo de troca, estilo da casa, cartas novas e rituais saem iguais nos dois navegadores', () => {
    const estilos = ['posse', 'contra_ataque', 'jogo_direto', 'pelas_pontas'] as const
    const formacoes = ['4-4-2', '4-3-3', '3-5-2', '4-2-3-1', '5-4-1'] as const
    const cartas = ['blitz', 'chuveirinho', 'anular_craque', 'cera'] as const
    /** Ordens que mexem nas novidades: troca de peca com a bola rolando (custo), formacao, cartas. */
    const ordemNova = (rng: ReturnType<typeof criarRng>, lado: Lado, m: Motor, rival: TimePartida): Comando => {
      const s = rng.inteiro(0, 6)
      if (s === 0) return { tipo: 'tatica', time: lado, tatica: { estilo: rng.escolher(estilos) } }
      if (s === 1) return { tipo: 'tatica', time: lado, tatica: { linha: rng.escolher(['baixa', 'media', 'alta'] as const), marcacao: rng.escolher(['leve', 'normal', 'pressao_alta'] as const) } }
      if (s === 2) return { tipo: 'tatica', time: lado, tatica: { formacao: rng.escolher(formacoes), foco: rng.escolher(['centro', 'equilibrado', 'pontas'] as const) } }
      if (s <= 4) return { tipo: 'carta', time: lado, carta: rng.escolher(cartas) }
      return ordemAleatoria(rng, lado, m, rival)
    }
    let comAjuste = 0
    let comLeitura = 0
    for (let seed = 1; seed <= 8; seed++) {
      const treino = treinoInicial()
      const times: [TimePartida, TimePartida] = [
        { ...timeDeTeste('AAA', 70, { controle: 'humano' }), treino: treinarNaRodada(treinarNaRodada(treino, { estilo: 'posse', formacao: '4-4-2' }, 'estrategista'), { estilo: 'posse', formacao: '4-4-2' }, 'estrategista') },
        { ...timeDeTeste('BBB', 71, { controle: 'humano', tatica: { estilo: 'contra_ataque', formacao: '3-5-2' } }), treino: treinarNaRodada(treino, { estilo: 'contra_ataque', formacao: '3-5-2' }, null) },
      ]
      const ctx = { ...contextoDeTeste(seed * 17), caldeirao: seed % 2 === 0, bichoDobrado: [seed % 3 === 0, seed % 3 === 1] as [boolean, boolean], treinoSecreto: [seed % 4 === 1, seed % 4 === 2] as [boolean, boolean] }
      const base = baseDeTeste()
      const a = new ClienteDeTeste(base, 'ana', 0, times, ctx)
      const b = new ClienteDeTeste(base, 'bia', 1, times, ctx)
      const rng = criarRng(seed * 53)
      let guarda = 0
      while ((!a.motor.terminou() || !b.motor.terminou()) && guarda++ < 5000) {
        for (const c of rng.chance(0.5) ? [a, b] : [b, a]) {
          if (c.motor.terminou()) continue
          if (rng.chance(0.1)) c.ordem(ordemNova(rng, c.lado, c.motor, times[c.lado === 0 ? 1 : 0]))
          if (rng.chance(0.6)) c.tentar()
        }
        const quieto = (c: ClienteDeTeste) => c.adiadas.length === 0 && (c.aplicados.get(c.passo) ?? 0) === 0
        if (a.passo === b.passo && quieto(a) && quieto(b)) {
          // O que cada tecnico ve do rival e o castigo da troca sao iguais nos dois navegadores
          for (const l of [0, 1] as Lado[]) {
            expect(a.motor.leituraDoRival(l)).toEqual(b.motor.leituraDoRival(l))
            expect(a.motor.ajuste(l)).toEqual(b.motor.ajuste(l))
            if (a.motor.ajuste(l)) comAjuste++
          }
          if (Object.values(a.motor.leituraDoRival(0).pecas).some((p) => p.nivel === 'certeza')) comLeitura++
        }
      }
      expect(a.motor.terminou() && b.motor.terminou()).toBe(true)
      expect(a.motor.resultado().placar).toEqual(b.motor.resultado().placar)
      expect(a.motor.eventos().map((e) => e.texto)).toEqual(b.motor.eventos().map((e) => e.texto))
      const lista = base.aoVivo![0].comandos.map((c) => ({ passo: c.passo, comando: c.comando }))
      expect(simularPartida(times, ctx, lista).placar).toEqual(a.motor.resultado().placar)
    }
    // As novidades apareceram de verdade nesses jogos
    expect(comAjuste).toBeGreaterThan(0)
    expect(comLeitura).toBeGreaterThan(0)
  }, 60_000)

  it('um lance a frente: o passo seguinte ja sai liberado e a ordem do meio do lance vale um lance depois', () => {
    const { times, ctx } = montar(4)
    const base = baseDeTeste()
    const a = new ClienteDeTeste(base, 'ana', 0, times, ctx)
    const b = new ClienteDeTeste(base, 'bia', 1, times, ctx)
    const fronteiras = () => base.aoVivo![0].fronteiras
    // Apito (passo 0): espera os dois; depois dele o jogo nao espera decisao e o passo 1 ja fecha
    expect(a.tentar()).toBe(false)
    expect(b.tentar()).toBe(true)
    expect(a.tentar()).toBe(true)
    expect(fronteiras()).toEqual([1, 1])
    // A ordem dada durante a animacao do passo 0 fica para o passo 2 (os dois a veem no mesmo passo)
    a.ordem({ tipo: 'tatica', time: 0, tatica: { postura: 'ofensivo' } })
    expect(a.adiadas).toHaveLength(1)
    const doBanco = base.aoVivo![0].comandos.filter((c) => c.lado === 0)
    expect(doBanco.map((c) => c.passo)).toEqual([2])
    // Fim da animacao: o passo 1 joga sem esperar ninguem, com a ordem valendo a partir do 2
    expect(a.tentar()).toBe(true)
    expect(b.tentar()).toBe(true)
    expect(a.motor.tatica(0).postura).toBe('ofensivo')
    expect(b.motor.tatica(0).postura).not.toBe('ofensivo')
    expect(a.tentar()).toBe(true)
    expect(b.tentar()).toBe(true)
    expect(b.motor.tatica(0).postura).toBe('ofensivo')
    expect(a.motor.eventos().map((e) => e.texto)).toEqual(b.motor.eventos().map((e) => e.texto))
  })

  it('quem some vira ausente, o jogo segue e ele volta ao comando com o mesmo jogo', () => {
    const { times, ctx } = montar(5)
    const base = baseDeTeste()
    const a = new ClienteDeTeste(base, 'ana', 0, times, ctx)
    const b = new ClienteDeTeste(base, 'bia', 1, times, ctx)
    // Jogam juntos uns lances
    for (let i = 0; i < 20; i++) {
      a.tentar()
      b.tentar()
    }
    // A Bia some no meio de um lance (fechou, deu uma ordem que ainda nao valia e sumiu)
    b.fechar()
    b.tentar()
    b.ordem({ tipo: 'tatica', time: 1, tatica: { postura: 'retranca' } })
    a.fechar()
    // Antes do tempo, nao da para assumir
    expect(() => assumirAusenteAoVivo(base, 'J', 'ana')).toThrow('ainda está no jogo')
    const agora = Date.now() + (SINCRONIA.segundosSemSinal + 1) * 1000
    const r = assumirAusenteAoVivo(base, 'J', 'ana', agora)
    expect(r.ausentes).toEqual([false, true])
    // A ordem que ainda nao valia caiu: o Auxiliar comanda
    expect(base.aoVivo![0].comandos.some((c) => c.lado === 1 && c.passo > base.aoVivo![0].fronteiras[1])).toBe(false)
    expect(() => sincronizarAoVivo(base, 'J', [], null, 0, 'bia')).toThrow('Auxiliar assumiu')
    b.fora = true
    // A Ana joga sozinha mais uns lances
    for (let i = 0; i < 15; i++) a.tentar()
    // A Bia volta: refaz o jogo ate o lance da Ana e os dois seguem juntos ate o fim
    b.voltar()
    let guarda = 0
    while ((!a.motor.terminou() || !b.motor.terminou()) && guarda++ < 2000) {
      a.tentar()
      b.tentar()
    }
    expect(a.motor.resultado().placar).toEqual(b.motor.resultado().placar)
    expect(a.motor.eventos().map((e) => e.texto)).toEqual(b.motor.eventos().map((e) => e.texto))
  })

  it('penalti entre amigos: os dois navegadores recebem a mesma cobranca com as escolhas (teste dos amigos em 2026-12-29)', () => {
    // A tela so anima a cobranca quando o passo traz as escolhas dos dois (escolhasPenalti); com as duas
    // escolhas no mesmo passo, os dois refazem o jogo pela lista do banco: o evento tem de sobreviver a isso
    const zonas = ['esq_alta', 'esq_baixa', 'centro', 'dir_baixa', 'dir_alta'] as const
    let cobrancas = 0
    for (let seed = 1; seed <= 40 && cobrancas < 6; seed++) {
      const { times, ctx } = montar(seed)
      const base = baseDeTeste()
      const a = new ClienteDeTeste(base, 'ana', 0, times, ctx)
      const b = new ClienteDeTeste(base, 'bia', 1, times, ctx)
      const rng = criarRng(seed * 7)
      let guarda = 0
      while ((!a.motor.terminou() || !b.motor.terminou()) && guarda++ < 3000) {
        const pend = a.motor.estado().penaltiPendente
        if (pend && a.passo === b.passo && b.motor.estado().penaltiPendente) {
          // Cada um escolhe em segredo; quem escolhe primeiro e sorteado
          const passo = a.passo
          for (const c of rng.chance(0.5) ? [a, b] : [b, a]) {
            const zona = zonas[rng.inteiro(0, 4)]
            c.ordem(c.lado === pend.time ? { tipo: 'penalti_batedor', time: c.lado, escolha: { zona, execucao: 'colocada' } } : { tipo: 'penalti_goleiro', time: c.lado, escolha: { zona, postura: 'esperar' } })
            c.tentar()
          }
          // Quem escolheu primeiro joga o passo agora que o outro tambem fechou
          for (const c of [a, b]) if (c.passo === passo) c.tentar()
          expect([a.passo, b.passo]).toEqual([passo + 1, passo + 1])
          const daCobranca = (c: ClienteDeTeste) => c.ultimos.find((e) => e.escolhasPenalti && e.resultadoCobranca)
          const ea = daCobranca(a)
          const eb = daCobranca(b)
          expect(ea, `seed ${seed}: a cobranca sumiu na tela da Ana`).toBeDefined()
          expect(eb, `seed ${seed}: a cobranca sumiu na tela da Bia`).toBeDefined()
          expect(ea!.escolhasPenalti).toEqual(eb!.escolhasPenalti)
          expect(ea!.resultadoCobranca).toEqual(eb!.resultadoCobranca)
          cobrancas++
          continue
        }
        a.tentar()
        b.tentar()
      }
      expect(a.motor.eventos().map((e) => e.texto)).toEqual(b.motor.eventos().map((e) => e.texto))
    }
    expect(cobrancas).toBeGreaterThan(0)
  }, 60_000)

  it('o banco recusa ordem do outro lado, lance pulado e quem nao e tecnico do jogo', () => {
    const base = baseDeTeste()
    entrarAoVivo(base, 'J', 'v1', 'ana', () => true)
    expect(() => sincronizarAoVivo(base, 'J', [{ tipo: 'plano', time: 1, plano: 0 }], null, 0, 'ana')).toThrow('Ordem inválida')
    expect(() => sincronizarAoVivo(base, 'J', [], 3, 0, 'ana')).toThrow('fora de ordem')
    expect(() => entrarAoVivo(base, 'J', 'v1', 'zeca', () => true)).toThrow('Só os técnicos')
    expect(() => entrarAoVivo(baseDeTeste(), 'J', 'v1', 'ana', () => false)).toThrow('ainda não começou')
    // Versoes diferentes ficam registradas para o aviso
    const r = entrarAoVivo(base, 'J', 'v2', 'bia', () => true)
    expect(r.versoes).toEqual(['v1', 'v2'])
  })
})
