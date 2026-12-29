// COREOGRAFIA DA TRANSMISSAO: transforma o roteiro de cada passo do motor (quem tocou, passou,
// driblou, chutou) em movimento continuo dos 22 jogadores, do arbitro e da bola em 3D.
//
// Fidelidade: a bola so faz o que o roteiro manda, com os jogadores que o motor sorteou, e cada
// resultado (gol, defesa, fora, trave, bloqueio) termina exatamente onde o motor decidiu. O resto do
// time se move pela tatica escolhida: altura da linha (Baixa/Media/Alta), postura, largura com e sem
// a bola, pressao no portador (Pressao Alta manda dois), apoio ao portador e arrumacao das bolas
// paradas. A velocidade de cada um vem do atributo Velocidade e cai com a energia.
//
// So depende do tempo que passa (atualizar(dt)): nada de DOM, para rodar igual em teste e na tela.
import type { EmCampoPublico } from '../motor/partida'
import type { Tatica } from '../motor/tatica'
import type { Acao, Lado, MarcacaoIndividual, TipoBolaParada } from '../motor/tipos'
import type { VagaFormacao } from '../prancheta'
import { hashSeed } from '../prng'
import {
  COMPRIMENTO,
  LARGURA,
  MARCA_PENALTI,
  MEIO_GOL,
  MEIO_X,
  MEIO_Z,
  andar,
  dentroDoCampo,
  distancia,
  doProprioGol,
  golAtacado,
  golProprio,
  limitar,
  mistura,
  misturaVec,
  paraMetros,
  sentido,
  vec,
  xDoProprioGol,
  type Vec,
} from './geometria'

export type Animacao = 'parado' | 'corre' | 'chuta' | 'cabeceia' | 'caido' | 'mergulho' | 'comemora'

export interface InfoJogador {
  id: string
  time: Lado
  /** Atributo Velocidade (0 a 100). */
  velocidade: number
}

export interface EstadoDosTimes {
  emCampo: readonly [readonly EmCampoPublico[], readonly EmCampoPublico[]]
  taticas: readonly [Tatica, Tatica]
  /** Disputa de penaltis: todos no meio-campo, cobrancas no gol da direita. */
  disputa: boolean
  /** Marcacao individual que cada time faz (o marcador anda colado no marcado quando o rival tem a bola). */
  marcacao?: readonly [MarcacaoIndividual | null, MarcacaoIndividual | null]
}

export interface JogadorNoQuadro {
  id: string
  time: Lado
  x: number
  z: number
  /** Para onde o boneco olha na tela (1 = direita). */
  dir: 1 | -1
  anim: Animacao
  /** Metros corridos (escolhe o quadro da passada). */
  passada: number
  goleiro: boolean
  energia: number
  amarelos: number
  lesionado: boolean
  /** Grande fase (nota 8 ou mais ate o lance anterior). */
  emAlta: boolean
  /** Passou mal no churrasco (icone verde de nausea). */
  enjoado?: boolean
}

export interface QuadroTransmissao {
  jogadores: JogadorNoQuadro[]
  bola: { x: number; z: number; y: number }
  arbitro: { x: number; z: number; dir: 1 | -1; passada: number }
  /** Quem esta com a bola (nome flutuante). */
  portador: string | null
  balao: { texto: string; x: number; z: number } | null
  cartao: { cor: 'amarelo' | 'vermelho'; x: number; z: number } | null
  /** Tecnico gritando uma ordem na area tecnica. */
  grito: { time: Lado; texto: string } | null
  /** Placa de substituicao levantada na beira do campo, do lado do banco. */
  placa: { time: Lado; saiId: string; entraId: string; x: number; z: number } | null
  /** Ponto que a camera deve acompanhar. */
  foco: Vec
  /**
   * Cobranca de penalti arrumada (do duelo ate a bola chegar no gol): x da marca e x da linha do gol.
   * A camera da TV vai para tras do batedor, a mesma vista do duelo (esquerda e direita batem).
   */
  penalti?: { marca: number; gol: number }
  /**
   * Parada de evento especial em curso (o jogo esta parado para o caramelo, o apagao ou a festa):
   * progresso de 0 a 1 da parada. A camada do evento anima o show por ele, no ritmo do jogo.
   */
  especial?: { motivo: 'festa' | 'apagao' | 'caramelo'; progresso: number }
  /** Lados trocados na tela (2o tempo; `espelharQuadro` em ladoDoCampo.ts): o mandante ataca para a esquerda. */
  trocado?: boolean
}

/** Nota a partir da qual o jogador ganha o icone de grande fase. */
// 8 desde as notas novas (item 17, 2026-12-29: media 6,7; com 7,5 um em cada 8 jogadores ganhava o icone)
export const NOTA_GRANDE_FASE = 8

/** Velocidades da bola (m/s) e duracoes das paradas (s), no ritmo 1x. */
/** Bote e falta: o marcador corre um pouco acima do normal (arranque) e o lance espera no maximo isso. */
const BOTE = { mult: 1.15, maximo: 2.2, maximoDesarme: 6, antecedencia: 4 }

/** Corrida do batedor de penalti: espera uns passos atras e de lado e chega na bola no tempo do chute. */
const CORRIDA_PENALTI = { atras: 2.8, lado: 1.4, tempo: 0.8 }

export const RITMO = {
  passe: 21,
  lancamento: 24,
  chute: 30,
  cabeceio: 16,
  corte: 22,
  bolaParada: { saida: 1.3, escanteio: 2, falta: 2, penalti: 2.4, tiro_de_meta: 1.4 } as Record<TipoBolaParada, number>,
  apito: 1.3,
  cartao: 1.5,
  gol: 3.4,
  troca: 1.8,
  lesao: 1.8,
  cera: 2,
  respiro: 0.25,
} as const

interface Ator {
  id: string
  time: Lado
  vaga: VagaFormacao
  goleiro: boolean
  pos: Vec
  /** Direcao do ultimo passo (para a bola ir na frente do pe). */
  frente: Vec
  dir: 1 | -1
  anim: Animacao
  animAte: number
  passada: number
  velocidade: number
  energia: number
  amarelos: number
  /** Machucado (a partir da acao de lesao que a tela mostrou). */
  lesionado: boolean
  enjoado: boolean
  /** Nota que a tela pode mostrar: a do passo anterior (a do passo atual so vale quando ele terminar). */
  nota: number
  notaProxima: number
  /** Saindo de campo (troca, expulsao, lesao): anda ate a lateral e some. */
  saindo: boolean
  /** Ja nao esta mais no time do motor: some quando uma acao explicar (troca, vermelho). */
  foraDoMotor: boolean
  saindoHa: number
  ritmo: number
}

interface Voo {
  de: Vec
  para: Vec
  y0: number
  y1: number
  pico: number
  t: number
  dur: number
}

interface Ordem {
  alvo: Vec
  /** Corre no maximo (true) ou no passo de quem so se ajeita. */
  sprint?: boolean
  /** Multiplica a velocidade (reposicionamento nas paradas). */
  mult?: number
  /** Velocidade exata (conducao sincronizada com a bola). */
  exata?: number
  anim?: Animacao
}

interface Execucao {
  dur: number
  tick: (t: number, dt: number) => void
  fim: () => void
}

interface Arrumacao {
  tipo: TipoBolaParada
  time: Lado
  ponto: Vec
  batedorId: string
}

const RAIO_BOLA = 0.11
const ALTURA_CABECA = 1.85

const unitario = (de: Vec, para: Vec): Vec => {
  const d = distancia(de, para)
  return d < 1e-6 ? vec(0, 0) : vec((para.x - de.x) / d, (para.z - de.z) / d)
}
const somar = (a: Vec, b: Vec, k = 1): Vec => vec(a.x + b.x * k, a.z + b.z * k)
const limitarDistancia = (de: Vec, para: Vec, max: number): Vec => (distancia(de, para) <= max ? para : somar(de, unitario(de, para), max))

/** Numero de 0 a 1 fixo para um texto (variacoes visuais sem sorteio). */
const fixo = (...partes: Array<string | number>) => (hashSeed(...partes.map(String)) % 10007) / 10007

export class Transmissao {
  private atores = new Map<string, Ator>()
  private info: ReadonlyMap<string, InfoJogador>
  private estado: EstadoDosTimes
  private bola = { pos: vec(MEIO_X, MEIO_Z), y: RAIO_BOLA, dono: null as string | null, voo: null as Voo | null, ultimoTime: 0 as Lado }
  private arbitro = { pos: vec(MEIO_X - 8, MEIO_Z + 10), dir: 1 as 1 | -1, passada: 0 }
  private roteiro: readonly Acao[] = []
  private indice = 0
  private exec: Execucao | null = null
  private tAcao = 0
  private respiro = 0
  /** Ja esta na disputa de penaltis (para arrumar todo mundo uma vez so, quando ela comeca). */
  private naDisputa = false
  private ordens = new Map<string, Ordem>()
  private arrumacao: Arrumacao | null = null
  /** A arrumacao da bola parada vale ate a bola sair do pe do batedor. */
  private soltarArrumacaoNoFim = false
  private festa: { time: Lado; autor: string } | null = null
  /** Vista atras do batedor que fica mais um pouco depois da cobranca (para ver a bola na rede ou a defesa). */
  private vistaPenalti: VistaPenalti | null = null
  private balao: { texto: string; pos: Vec; ate: number } | null = null
  private cartao: { cor: 'amarelo' | 'vermelho'; ate: number } | null = null
  /** Placa do 4o arbitro na troca (quem sai e quem entra). */
  private placa: PlacaTroca | null = null
  /** Fotografia do comeco de cada acao do roteiro atual (o replay comeca uns segundos antes do lance). */
  private marcos: { indice: number; relogio: number; foto: Fotografia }[] = []
  /** Acao que comecou neste quadro, emendada na anterior (o marco e tirado no fim do quadro). */
  private marcoPendente: number | null = null
  /** Estado de antes do comeco da acao deste quadro (vai junto no marco). */
  private retomada: Retomada | null = null
  /** Ordem gritada pelo tecnico na beira do campo. */
  private grito: { time: Lado; texto: string; ate: number } | null = null
  private relogio = 0
  /** Parada de evento especial que esta tocando agora (null = jogo normal). */
  private pausaEspecial: { motivo: 'festa' | 'apagao' | 'caramelo'; progresso: number } | null = null
  private ordemArbitro: Vec | null = null
  /** Acoes do roteiro atual ja concluidas (a tela revela os eventos por aqui). */
  concluidas = 0

  constructor(info: ReadonlyMap<string, InfoJogador>, estado: EstadoDosTimes) {
    this.info = info
    this.estado = estado
    for (const l of [0, 1] as const) for (const p of estado.emCampo[l]) this.criarAtor(p, null)
    // Comeca arrumado para a saida de bola
    this.arrumacao = { tipo: 'saida', time: 0, ponto: vec(MEIO_X, MEIO_Z), batedorId: '' }
    for (const a of this.atores.values()) a.pos = this.alvoDeForma(a)
    this.arrumacao = null
    this.naDisputa = estado.disputa
  }

  // ---------------------------------------------------------------- entrada

  /** Comeca a mostrar o roteiro de um novo passo do motor (com o time como ficou depois dele). */
  carregar(roteiro: readonly Acao[], estado: EstadoDosTimes): void {
    this.estado = estado
    this.roteiro = roteiro
    this.marcos = []
    this.marcoPendente = null
    this.retomada = null
    this.indice = 0
    this.concluidas = 0
    this.exec = null
    this.respiro = 0
    // Quem saiu do time no passo anterior sem uma acao que mostrasse a saida vai embora andando
    for (const a of this.atores.values()) if (a.foraDoMotor) a.saindo = true
    const entram = new Set(roteiro.flatMap((a) => (a.a === 'troca' ? [a.entraId] : [])))
    const noMotor = new Set<string>()
    for (const l of [0, 1] as const) {
      for (const p of estado.emCampo[l]) {
        noMotor.add(p.id)
        const a = this.atores.get(p.id)
        if (a) {
          a.vaga = p.vaga
          a.goleiro = p.vaga.posicao === 'GOL'
          a.energia = p.energia
          a.enjoado = p.enjoado
          a.nota = a.notaProxima
          a.notaProxima = p.nota
        } else if (!entram.has(p.id)) this.criarAtor(p, null)
      }
    }
    for (const a of this.atores.values()) a.foraDoMotor = !noMotor.has(a.id)
    // A disputa de penaltis comeca com o corte da TV: todos ja no meio-campo e os goleiros no gol da cobranca
    if (estado.disputa && !this.naDisputa) for (const a of this.atores.values()) if (!a.saindo) a.pos = this.alvoNaDisputa(a)
    this.naDisputa = estado.disputa
  }

  /**
   * Cobranca da disputa: quem bate sai do meio-campo e o goleiro que defende vai para o gol. Se estao
   * longe (o goleiro que bate vem do outro lado), a TV corta: o batedor aparece a poucos passos da bola e o
   * goleiro na linha, para ninguem chutar de longe nem atravessar o campo.
   */
  private aproximarDaCobranca(arr: Arrumacao): void {
    const batedor = this.ator(arr.batedorId)
    if (batedor && distancia(batedor.pos, arr.ponto) > 8) batedor.pos = vec(arr.ponto.x - 6, arr.ponto.z + 1.5)
    for (const a of this.atores.values()) {
      if (!a.goleiro || a.time === arr.time || a.saindo) continue
      const linha = vec(COMPRIMENTO - 0.4, MEIO_Z)
      if (distancia(a.pos, linha) > 6) a.pos = linha
    }
  }

  /** O tecnico grita a ordem na beira do campo (some depois de alguns segundos de jogo). */
  gritar(time: Lado, texto: string): void {
    this.grito = { time, texto, ate: this.relogio + 2.8 }
  }

  /**
   * Ordem nova do tecnico (postura, linha, formacao) no meio do lance: o time ja comeca a se mexer
   * para o desenho novo, sem esperar o proximo minuto. Nao cria nem tira ninguem (trocas tem acao propria).
   */
  ajustarTaticas(estado: EstadoDosTimes): void {
    this.estado = { ...this.estado, taticas: estado.taticas, emCampo: estado.emCampo, marcacao: estado.marcacao }
    for (const l of [0, 1] as const) {
      for (const p of estado.emCampo[l]) {
        const a = this.atores.get(p.id)
        if (a && !a.saindo) {
          a.vaga = p.vaga
          a.goleiro = p.vaga.posicao === 'GOL'
        }
      }
    }
  }

  /**
   * Arruma uma cobranca de penalti que o tecnico ainda esta escolhendo (duelo secreto): batedor na
   * marca, goleiro na linha e o resto fora da area. Na disputa, todos ja estao no meio-campo.
   */
  prepararPenalti(time: Lado, batedorId: string): void {
    const x = this.estado.disputa ? COMPRIMENTO - MARCA_PENALTI : golAtacado(time) - sentido(time) * MARCA_PENALTI
    if (this.arrumacao?.tipo === 'penalti' && this.arrumacao.batedorId === batedorId) return
    this.festa = null
    this.arrumacao = { tipo: 'penalti', time, ponto: vec(x, MEIO_Z), batedorId }
    this.soltarArrumacaoNoFim = false
    this.bola.voo = null
    this.bola.dono = null
    this.bola.pos = vec(x, MEIO_Z)
    this.bola.y = RAIO_BOLA
    if (this.estado.disputa) this.aproximarDaCobranca(this.arrumacao)
  }

  /** Guarda a vista atras do batedor enquanto a cobranca esta arrumada (e um pouco depois dela). */
  private lembrarVistaPenalti() {
    const arr = this.arrumacao
    if (arr?.tipo !== 'penalti') return
    this.vistaPenalti = { marca: arr.ponto.x, gol: this.estado.disputa ? COMPRIMENTO : golAtacado(arr.time), ate: this.relogio + 2.8, batedorId: arr.batedorId, time: arr.time }
  }

  /** Da o roteiro carregado como ja mostrado (volta do replay para o lance em que o jogo estava). */
  concluir(): void {
    this.exec = null
    this.indice = this.roteiro.length
    this.concluidas = this.roteiro.length
    this.respiro = RITMO.respiro
  }

  terminou(): boolean {
    return this.exec === null && this.indice >= this.roteiro.length && this.respiro >= RITMO.respiro
  }

  /** Avanca a cena dt segundos (ja multiplicado pela velocidade escolhida). */
  atualizar(dt: number): void {
    const passo = Math.min(dt, 0.05)
    this.relogio += passo
    this.ordens.clear()
    this.ordemArbitro = null
    this.lembrarVistaPenalti()
    // Acao atual
    if (!this.exec && this.indice < this.roteiro.length) this.comecar()
    if (this.exec) {
      this.tAcao += passo
      this.exec.tick(Math.min(this.tAcao, this.exec.dur), passo)
      this.encostarParaOProximoLance()
      this.chegarParaACabecada()
      if (this.tAcao >= this.exec.dur) {
        this.exec.fim()
        this.exec = null
        this.indice++
        this.concluidas = this.indice
        if (this.indice < this.roteiro.length) {
          // O replay parte de antes do comeco: a acao nasce das mesmas posicoes que viu ao vivo
          if (!this.marcos.some((m) => m.indice === this.indice)) this.retomada = { antes: this.fotografia(), ordens: [...this.ordens], ordemArbitro: this.ordemArbitro, vistaPenalti: this.vistaPenalti, passo }
          this.comecar()
          this.marcoPendente = this.indice
        }
      }
    } else if (this.indice >= this.roteiro.length) this.respiro += passo
    this.moverBola(passo)
    this.moverAtores(passo)
    this.moverArbitro(passo)
    // Marco do replay: tudo como estava no fim do quadro em que a acao comecou (ela ainda nao andou)
    if (this.marcoPendente !== null) {
      if (this.marcoPendente === this.indice && !this.marcos.some((m) => m.indice === this.indice)) this.marcos.push({ indice: this.indice, relogio: this.relogio, foto: { ...this.fotografia(), retomada: this.retomada ?? undefined } })
      this.marcoPendente = null
      this.retomada = null
    }
  }

  quadro(): QuadroTransmissao {
    const jogadores: JogadorNoQuadro[] = []
    for (const a of this.atores.values()) {
      jogadores.push({ id: a.id, time: a.time, x: a.pos.x, z: a.pos.z, dir: a.dir, anim: a.anim, passada: a.passada, goleiro: a.goleiro, energia: a.energia, amarelos: a.amarelos, lesionado: a.lesionado, emAlta: a.nota >= NOTA_GRANDE_FASE, enjoado: a.enjoado })
    }
    const balao = this.balao && this.balao.ate > this.relogio ? { texto: this.balao.texto, x: this.balao.pos.x, z: this.balao.pos.z } : null
    const cartao = this.cartao && this.cartao.ate > this.relogio ? { cor: this.cartao.cor, x: this.arbitro.pos.x, z: this.arbitro.pos.z } : null
    const placa = this.placa && this.placa.ate > this.relogio ? this.placa : null
    const dono = this.bola.dono ? this.atores.get(this.bola.dono) : null
    // Camera: o autor do gol na festa; no penalti, entre a marca e o gol; senao, a bola (um pouco a frente no voo)
    const arr = this.arrumacao
    const golDoPenalti = arr?.tipo === 'penalti' ? vec(this.estado.disputa ? COMPRIMENTO : golAtacado(arr.time), MEIO_Z) : null
    const vista = !this.festa && this.vistaPenalti && this.vistaPenalti.ate > this.relogio ? this.vistaPenalti : null
    const foco = this.festa
      ? (this.atores.get(this.festa.autor)?.pos ?? this.bola.pos)
      : placa
        ? misturaVec(this.bola.pos, pontoDoBanco(placa.time), 0.6)
        : golDoPenalti
        ? misturaVec(arr?.ponto ?? this.bola.pos, golDoPenalti, 0.35)
        : this.bola.voo
          ? misturaVec(this.bola.pos, this.bola.voo.para, 0.35)
          : this.bola.pos
    return {
      jogadores,
      bola: { x: this.bola.pos.x, z: this.bola.pos.z, y: this.bola.y },
      arbitro: { x: this.arbitro.pos.x, z: this.arbitro.pos.z, dir: this.arbitro.dir, passada: this.arbitro.passada },
      portador: dono ? dono.id : null,
      balao,
      cartao,
      grito: this.grito && this.grito.ate > this.relogio ? { time: this.grito.time, texto: this.grito.texto } : null,
      placa: placa ? { time: placa.time, saiId: placa.saiId, entraId: placa.entraId, x: MEIO_X, z: -1.2 } : null,
      foco: dentroDoCampo(foco, 0),
      ...(vista ? { penalti: { marca: vista.marca, gol: vista.gol } } : {}),
      ...(this.pausaEspecial ? { especial: { ...this.pausaEspecial } } : {}),
    }
  }

  /** Posicoes de todos agora (para guardar e repetir um lance no replay). */
  fotografia(): Fotografia {
    return {
      atores: [...this.atores.values()].map((a) => ({ ...a, pos: { ...a.pos }, frente: { ...a.frente } })),
      bola: { pos: { ...this.bola.pos }, y: this.bola.y, dono: this.bola.dono, ultimoTime: this.bola.ultimoTime, voo: this.bola.voo ? { ...this.bola.voo, de: { ...this.bola.voo.de }, para: { ...this.bola.voo.para } } : null },
      relogio: this.relogio,
      festa: this.festa ? { ...this.festa } : null,
      arbitro: { ...this.arbitro, pos: { ...this.arbitro.pos } },
      arrumacao: this.arrumacao ? { ...this.arrumacao, ponto: { ...this.arrumacao.ponto } } : null,
      soltarArrumacaoNoFim: this.soltarArrumacaoNoFim,
      placa: this.placa ? { ...this.placa } : null,
      estado: this.estado,
    }
  }

  /** Volta para uma fotografia (replay) e carrega o roteiro daquele passo (com o time de depois dele). */
  restaurar(f: Fotografia, roteiro: readonly Acao[], estado: EstadoDosTimes = f.estado, inicio = 0): void {
    const r = f.retomada
    if (r) {
      // Refaz o quadro em que a acao comecou: mesmas posicoes, mesmas ordens, mesmo passo (igual ao vivo)
      this.restaurar(r.antes, roteiro, estado, inicio)
      this.ordens = new Map(r.ordens)
      this.ordemArbitro = r.ordemArbitro
      this.vistaPenalti = r.vistaPenalti
      this.comecar()
      this.moverBola(r.passo)
      this.moverAtores(r.passo)
      this.moverArbitro(r.passo)
      return
    }
    this.atores = new Map(f.atores.map((a) => [a.id, { ...a, pos: { ...a.pos }, frente: { ...a.frente } }]))
    const voo = f.bola.voo
    this.bola = { pos: { ...f.bola.pos }, y: f.bola.y, dono: f.bola.dono, voo: voo ? { ...voo, de: { ...voo.de }, para: { ...voo.para } } : null, ultimoTime: f.bola.ultimoTime }
    this.relogio = f.relogio
    this.pausaEspecial = null
    this.arbitro = { ...f.arbitro, pos: { ...f.arbitro.pos } }
    this.arrumacao = f.arrumacao ? { ...f.arrumacao, ponto: { ...f.arrumacao.ponto } } : null
    this.soltarArrumacaoNoFim = f.soltarArrumacaoNoFim
    this.festa = f.festa ? { ...f.festa } : null
    this.placa = f.placa ? { ...f.placa } : null
    this.grito = null
    this.balao = null
    this.cartao = null
    this.carregar(roteiro, estado)
    // Replay curto: a fotografia e do comeco da acao `inicio`, entao o roteiro segue dali
    this.indice = inicio
    this.concluidas = inicio
  }

  /**
   * Ponto de partida do replay: o comeco da acao mais perto de `segundos` antes da acao `indice` (do roteiro
   * que esta carregado). Null se essa acao ainda nao foi mostrada.
   */
  marcoAntes(indice: number, segundos: number): { foto: Fotografia; indice: number } | null {
    const alvo = this.marcos.find((m) => m.indice === indice)
    if (!alvo || this.marcos.length === 0) return null
    let melhor = this.marcos[0]
    for (const m of this.marcos) if (m.indice <= indice && m.relogio <= alvo.relogio - segundos) melhor = m
    return { foto: melhor.foto, indice: melhor.indice }
  }

  // ---------------------------------------------------------------- atores

  private criarAtor(p: EmCampoPublico, pos: Vec | null): Ator {
    const info = this.info.get(p.id)
    const time: Lado = info?.time ?? (this.estado.emCampo[0].some((x) => x.id === p.id) ? 0 : 1)
    const a: Ator = {
      id: p.id, time, vaga: p.vaga, goleiro: p.vaga.posicao === 'GOL', pos: pos ?? vec(MEIO_X, MEIO_Z), frente: vec(sentido(time), 0), dir: sentido(time),
      anim: 'parado', animAte: 0, passada: fixo(p.id) * 10, velocidade: info?.velocidade ?? 60, energia: p.energia, amarelos: p.amarelos, lesionado: p.lesionado, enjoado: p.enjoado, nota: p.nota, notaProxima: p.nota, saindo: false, foraDoMotor: false, saindoHa: 0, ritmo: 0,
    }
    if (!pos) a.pos = this.alvoDeForma(a)
    this.atores.set(p.id, a)
    return a
  }

  private ator(id: string | null): Ator | null {
    return id ? (this.atores.get(id) ?? null) : null
  }

  private vmax(a: Ator): number {
    return (5 + (3.8 * a.velocidade) / 100) * (0.72 + (0.28 * a.energia) / 100)
  }

  private animar(a: Ator, anim: Animacao, segundos: number) {
    a.anim = anim
    a.animAte = this.relogio + segundos
  }

  private ordenar(id: string | null, o: Ordem) {
    if (id) this.ordens.set(id, o)
  }

  /**
   * Quem o motor escolheu para o proximo bote (desarme) ou para a proxima falta ja vai encostando no
   * adversario durante o lance atual. Assim o bote e a falta acontecem com o marcador colado, sem
   * ninguem correr 20 m num piscar de olhos nem cair sem ninguem por perto.
   */
  private encostarParaOProximoLance() {
    if (this.arrumacao || this.festa) return
    for (const prox of this.roteiro.slice(this.indice + 1, this.indice + 1 + BOTE.antecedencia)) {
      const caca = prox.a === 'desarme' ? { id: prox.jogadorId, alvo: prox.vitimaId } : prox.a === 'apito' && prox.motivo !== 'impedimento' ? { id: prox.jogadorId, alvo: prox.vitimaId } : null
      if (!caca?.id || !caca.alvo || this.ordens.has(caca.id)) continue
      const j = this.ator(caca.id)
      const v = this.ator(caca.alvo)
      if (!j || !v || j.saindo) continue
      // Chega por tras/lado, a um passo do adversario, entre ele e o proprio gol
      const encosto = somar(v.pos, unitario(v.pos, vec(xDoProprioGol(j.time, 0), MEIO_Z)), 1.4)
      if (distancia(j.pos, encosto) > 0.5) this.ordenar(caca.id, { alvo: encosto, sprint: true })
    }
  }

  /**
   * Quem vai cabecear o cruzamento ja corre para a area antes da bola sair (teste dos amigos em 2026-12-29:
   * o cabeceador estava no meio-campo e o cruzamento ia ate ele, entao saia "cabeceio do meio de campo").
   * Vale tambem durante a arrumacao da bola parada.
   */
  private chegarParaACabecada() {
    if (this.festa) return
    const fila = this.roteiro.slice(this.indice + 1, this.indice + 5)
    for (let i = 0; i < fila.length - 1; i++) {
      const passe = fila[i]
      const chute = fila[i + 1]
      if (passe.a !== 'passe' || !passe.alto || chute.a !== 'chute' || !chute.cabeca || chute.jogadorId !== passe.para) continue
      const j = this.ator(passe.para)
      if (!j || j.saindo) return
      const alvo = paraMetros(passe.ponto)
      // Fica um pouco antes do ponto e ataca a bola no cruzamento
      const espera = somar(alvo, unitario(alvo, vec(xDoProprioGol(j.time, 0), MEIO_Z)), 1.5)
      if (distancia(j.pos, espera) > 0.6) this.ordenar(passe.para, { alvo: espera, sprint: true })
      return
    }
  }

  /** Onde esta a bola do pe do jogador (um pouco a frente dele). */
  private pe(a: Ator): Vec {
    return somar(a.pos, a.frente, 0.55)
  }

  // ---------------------------------------------------------------- forma do time

  /** Linha defensiva (distancia do proprio gol) de cada time agora. */
  private linhas(): [number, number] {
    const r: [number, number] = [20, 20]
    const posse = this.posseVisual()
    for (const l of [0, 1] as const) {
      const t = this.estado.taticas[l]
      const dBola = doProprioGol(l, this.bola.pos.x)
      const comBola = posse === l
      let linha = comBola ? limitar(dBola - 24, 16, 50) : limitar(dBola - 17, 9, 40)
      linha += { baixa: -7, media: 0, alta: 7 }[t.linha] + { retranca: -6, defensivo: -3, equilibrado: 0, ofensivo: 3, tudo_ou_nada: 6 }[t.postura]
      r[l] = limitar(linha, 6, 54)
    }
    return r
  }

  private posseVisual(): Lado {
    const dono = this.ator(this.bola.dono)
    return dono ? dono.time : this.bola.ultimoTime
  }

  /** Onde o jogador fica pela tatica, sem ordem especial (bloco do time acompanhando a bola). */
  private alvoDeForma(a: Ator, linhas = this.linhas()): Vec {
    const l = a.time
    if (this.estado.disputa) return this.alvoNaDisputa(a)
    if (this.arrumacao) {
      const p = this.alvoNaBolaParada(a, this.arrumacao)
      if (p) return p
    }
    const t = this.estado.taticas[l]
    const posse = this.posseVisual()
    const comBola = posse === l
    const colado = comBola ? null : this.colarNoMarcado(a)
    if (colado) return colado
    const dBola = doProprioGol(l, this.bola.pos.x)
    if (a.goleiro) {
      const d = comBola ? limitar(dBola * 0.16, 2, 15) : limitar(2 + Math.max(0, 40 - dBola) * -0.02 + (dBola > 40 ? (dBola - 40) * 0.05 : 0), 1.2, 6)
      return vec(xDoProprioGol(l, d), MEIO_Z + (this.bola.pos.z - MEIO_Z) * (dBola < 30 ? 0.2 : 0.08))
    }
    const time = this.estado.emCampo[l]
    let relDef = 100
    let relAtk = 0
    for (const p of time) {
      if (p.vaga.posicao === 'GOL') continue
      relDef = Math.min(relDef, 100 - p.vaga.y)
      relAtk = Math.max(relAtk, 100 - p.vaga.y)
    }
    const frac = relAtk > relDef ? (100 - a.vaga.y - relDef) / (relAtk - relDef) : 0.5
    // Contra-ataque deixa gente la na frente esperando a roubada; Jogo Direto estica o time para a bola longa
    const profundidade = (comBola ? 34 : 25) + (t.estilo === 'contra_ataque' && !comBola ? 4 : 0) + (t.estilo === 'jogo_direto' && comBola ? 5 : 0)
    let d = linhas[l] + frac * profundidade
    // Ninguem fica impedido parado: o ataque respeita a linha do rival
    d = Math.min(d, COMPRIMENTO - linhas[l === 0 ? 1 : 0] + 0.5)
    // Pelas Pontas abre o campo todo com a bola; o foco pelo Centro aperta o time por dentro
    const largura = (comBola ? 58 : 40) + (t.foco === 'pontas' && comBola ? 6 : 0) + (t.estilo === 'pelas_pontas' && comBola ? 4 : 0) - (t.foco === 'centro' && comBola ? 6 : 0)
    const vx = l === 0 ? a.vaga.x : 100 - a.vaga.x
    let z = MEIO_Z + ((vx - 50) / 50) * (largura / 2) + (this.bola.pos.z - MEIO_Z) * (comBola ? 0.15 : 0.35)
    // Ninguem fica parado como estatua: um balanco leve, diferente para cada um
    const vida = Math.sin(this.relogio * 0.6 + fixo(a.id) * 6.3) * 0.9
    z += vida
    return dentroDoCampo(vec(xDoProprioGol(l, d + vida * 0.5), limitar(z, 1.5, LARGURA - 1.5)), -1)
  }

  /**
   * Marcacao individual: sem a bola, o marcador fica colado no marcado, um passo do lado do proprio gol
   * (na marcacao dobrada o segundo fecha o outro lado). Null se o ator nao marca ninguem.
   */
  private colarNoMarcado(a: Ator): Vec | null {
    const m = this.estado.marcacao?.[a.time]
    const i = m ? m.marcadores.indexOf(a.id) : -1
    if (!m || i < 0) return null
    const alvo = this.atores.get(m.alvoId)
    if (!alvo || alvo.saindo) return null
    const proprioGol = vec(xDoProprioGol(a.time, 0), MEIO_Z)
    const u = unitario(alvo.pos, proprioGol)
    const lado = i === 0 ? 0.4 : -1.2
    return dentroDoCampo(somar(somar(alvo.pos, u, m.chegarJunto ? 0.9 : 1.4), vec(-u.z, u.x), lado), -1)
  }

  private alvoNaDisputa(a: Ator): Vec {
    const arr = this.arrumacao
    if (arr && a.id === arr.batedorId) return this.posicaoDeCorrida(arr)
    // Quem acabou de bater fica na marca vendo o resultado (nao some atras da camera)
    if (this.vistaPenalti && this.relogio < this.vistaPenalti.ate && a.id === this.vistaPenalti.batedorId) return a.pos
    if (a.goleiro) {
      // Sem cobranca arrumada, quem acabou de defender continua no gol ate a proxima (a troca e no duelo)
      const bateu = arr?.time ?? this.vistaPenalti?.time
      const defende = bateu !== undefined ? a.time !== bateu : a.time === 1
      // O goleiro que espera fica ao lado do gol, pronto para trocar com o outro
      return defende ? vec(COMPRIMENTO - 0.4, MEIO_Z) : vec(COMPRIMENTO - 3, MEIO_Z - 11)
    }
    const time = this.estado.emCampo[a.time].filter((p) => p.vaga.posicao !== 'GOL')
    const i = Math.max(0, time.findIndex((p) => p.id === a.id))
    return vec(MEIO_X + (a.time === 0 ? -0.9 : 0.9), MEIO_Z - 13 + (26 * i) / Math.max(1, time.length - 1))
  }

  /** Arrumacao de cada bola parada (null = segue a forma normal). */
  private alvoNaBolaParada(a: Ator, arr: Arrumacao): Vec | null {
    const atk = arr.time
    const s = sentido(atk)
    const meu = a.time === atk
    const bola = arr.ponto
    if (a.id === arr.batedorId) {
      if (arr.tipo === 'escanteio') return somar(bola, vec(s * 0.6, bola.z < MEIO_Z ? -0.8 : 0.8))
      if (arr.tipo === 'penalti') return this.posicaoDeCorrida(arr)
      return somar(bola, vec(-s * 1.1, 0))
    }
    const n = fixo(a.id)
    switch (arr.tipo) {
      case 'saida': {
        // Todos no proprio campo, o time que nao sai fora do circulo
        const base = this.alvoSemArrumacao(a)
        const d = Math.min(doProprioGol(a.time, base.x), MEIO_X - (meu ? 0.8 : 9.5))
        const z = meu && a.vaga.y < 30 ? MEIO_Z + (n - 0.5) * 12 : base.z
        return vec(xDoProprioGol(a.time, d), z)
      }
      case 'escanteio':
      case 'falta': {
        const gol = golAtacado(atk)
        const perigosa = Math.abs(gol - bola.x) < 40
        if (!perigosa) return null
        if (a.goleiro) return meu ? null : vec(gol - s * 0.6, MEIO_Z)
        if (meu) {
          // Zagueiros que nao sobem ficam atras; o resto vai para a area
          if (a.vaga.y > 70 && n < 0.6) return vec(xDoProprioGol(atk, 45 + n * 8), MEIO_Z + (n - 0.5) * 30)
          return vec(gol - s * (6 + n * 9), MEIO_Z + (fixo(a.id, 'z') - 0.5) * 22)
        }
        // Barreira na falta: 4 mais perto da bola, a 9,15 m na linha do gol
        if (arr.tipo === 'falta') {
          const naBarreira = this.barreira(arr)
          const i = naBarreira.indexOf(a.id)
          if (i >= 0) {
            const centro = vec(gol, MEIO_Z)
            const u = unitario(bola, centro)
            const p = somar(bola, u, 9.15)
            return somar(p, vec(-u.z, u.x), (i - 1.5) * 0.75)
          }
        }
        if (a.vaga.y < 25 && n < 0.5) return vec(xDoProprioGol(a.time, 38), MEIO_Z + (n - 0.25) * 20)
        return vec(gol - s * (4 + n * 10), MEIO_Z + (fixo(a.id, 'm') - 0.5) * 24)
      }
      case 'penalti': {
        const gol = golAtacado(atk)
        if (a.goleiro) return meu ? null : vec(gol - s * 0.3, MEIO_Z)
        // Todos fora da area, perto da meia-lua
        return vec(gol - s * (19 + n * 8), MEIO_Z + (fixo(a.id, 'p') - 0.5) * 34)
      }
      case 'tiro_de_meta': {
        if (a.goleiro && meu) return vec(xDoProprioGol(atk, 5.5), MEIO_Z + 4)
        return null
      }
    }
  }

  /** Batedor de penalti espera a uns passos da bola, na diagonal, para correr ate ela na cobranca. */
  private posicaoDeCorrida(arr: Arrumacao): Vec {
    const gol = this.estado.disputa ? COMPRIMENTO : golAtacado(arr.time)
    const s = Math.sign(gol - arr.ponto.x) || 1
    return vec(arr.ponto.x - s * CORRIDA_PENALTI.atras, arr.ponto.z - CORRIDA_PENALTI.lado)
  }

  /** Forma sem arrumacao (para montar a saida a partir dela). */
  private alvoSemArrumacao(a: Ator): Vec {
    const arr = this.arrumacao
    this.arrumacao = null
    const p = this.alvoDeForma(a)
    this.arrumacao = arr
    return p
  }

  private barreira(arr: Arrumacao): string[] {
    const def = [...this.atores.values()].filter((a) => a.time !== arr.time && !a.goleiro && !a.saindo)
    def.sort((a, b) => distancia(a.pos, arr.ponto) - distancia(b.pos, arr.ponto) || a.id.localeCompare(b.id))
    return def.slice(0, 4).map((a) => a.id)
  }

  // ---------------------------------------------------------------- movimento

  private moverAtores(dt: number) {
    const linhas = this.linhas()
    const posse = this.posseVisual()
    const dono = this.ator(this.bola.dono)
    const bolaEmJogo = !this.arrumacao && !this.festa && !this.estado.disputa
    // Pressao no portador e apoio, para quem nao tem ordem do roteiro
    const pressao = new Map<string, Vec>()
    if (bolaEmJogo) {
      const alvoBola = this.bola.voo ? this.bola.voo.para : this.bola.pos
      const defesa = posse === 0 ? 1 : 0
      const pressionam = this.estado.taticas[defesa].marcacao === 'pressao_alta' ? 2 : 1
      const marcadores = [...this.atores.values()].filter((a) => a.time === defesa && !a.goleiro && !a.saindo && !this.ordens.has(a.id))
      marcadores.sort((a, b) => distancia(a.pos, alvoBola) - distancia(b.pos, alvoBola))
      const leve = this.estado.taticas[defesa].marcacao === 'leve'
      for (const m of marcadores.slice(0, pressionam)) {
        if (distancia(m.pos, alvoBola) > 30) continue
        const recuo = unitario(alvoBola, vec(golProprio(defesa), MEIO_Z))
        pressao.set(m.id, somar(alvoBola, recuo, leve ? 4 : 1.6))
      }
      if (dono && !this.bola.voo) {
        const apoio = [...this.atores.values()].filter((a) => a.time === dono.time && a !== dono && !a.goleiro && !this.ordens.has(a.id))
        apoio.sort((a, b) => distancia(a.pos, dono.pos) - distancia(b.pos, dono.pos))
        for (const ap of apoio.slice(0, 2)) pressao.set(ap.id, misturaVec(this.alvoDeForma(ap, linhas), dono.pos, 0.35))
      }
      // Bola solta: o mais perto de cada time vai nela
      if (!dono && !this.bola.voo) {
        for (const l of [0, 1] as const) {
          const perto = [...this.atores.values()].filter((a) => a.time === l && !a.goleiro && !a.saindo && !this.ordens.has(a.id)).sort((a, b) => distancia(a.pos, this.bola.pos) - distancia(b.pos, this.bola.pos))[0]
          if (perto && distancia(perto.pos, this.bola.pos) < 25) pressao.set(perto.id, this.bola.pos)
        }
      }
    }
    for (const a of [...this.atores.values()]) {
      const ordem = this.ordens.get(a.id)
      let alvo: Vec
      let vel: number
      if (a.saindo) {
        alvo = pontoDoBanco(a.time)
        vel = 4.5
        a.saindoHa += dt
      } else if (ordem) {
        alvo = ordem.alvo
        vel = ordem.exata ?? (ordem.sprint ? this.vmax(a) : Math.min(this.vmax(a), 1.4 + distancia(a.pos, alvo) * 0.9)) * (ordem.mult ?? 1)
      } else {
        alvo = pressao.get(a.id) ?? this.alvoDeForma(a, linhas)
        const longe = distancia(a.pos, alvo)
        const mult = this.arrumacao || this.festa || this.estado.disputa ? 2.2 : 1
        vel = Math.min(this.vmax(a), 1.1 + longe * 0.7) * mult
      }
      const antes = a.pos
      a.pos = dentroDoCampo(andar(a.pos, alvo, vel * dt), 3)
      const andou = distancia(antes, a.pos)
      a.passada += andou
      if (andou > 1e-4) {
        a.frente = unitario(antes, a.pos)
        if (Math.abs(a.frente.x) > 0.25) a.dir = a.frente.x > 0 ? 1 : -1
      } else if (!ordem) {
        // Parado, olha para a bola
        const lado = this.bola.pos.x - a.pos.x
        if (Math.abs(lado) > 2) a.dir = lado > 0 ? 1 : -1
      }
      if (this.relogio >= a.animAte) a.anim = andou / dt > 0.6 ? 'corre' : 'parado'
      if (ordem?.anim) a.anim = ordem.anim
      a.ritmo = andou / dt
      // Sai pela lateral (ou some de vez depois de alguns segundos andando)
      if (a.saindo && (distancia(a.pos, alvo) < 0.6 || a.saindoHa > 6)) this.atores.delete(a.id)
    }
  }

  private moverBola(dt: number) {
    const b = this.bola
    if (b.voo) {
      b.voo.t += dt
      const k = Math.min(1, b.voo.t / b.voo.dur)
      b.pos = misturaVec(b.voo.de, b.voo.para, k)
      b.y = mistura(b.voo.y0, b.voo.y1, k) + b.voo.pico * 4 * k * (1 - k)
      if (k >= 1) b.voo = null
      return
    }
    const dono = this.ator(b.dono)
    if (dono) {
      // Bola colada no pe, com o toque de quem conduz correndo
      const toque = dono.ritmo > 1 ? 0.35 + Math.abs(Math.sin(dono.passada * 1.6)) * 0.55 : 0.45
      b.pos = somar(dono.pos, dono.frente, toque)
      b.y = RAIO_BOLA
      b.ultimoTime = dono.time
    } else if (b.y > RAIO_BOLA) b.y = Math.max(RAIO_BOLA, b.y - dt * 6)
  }

  private moverArbitro(dt: number) {
    const ar = this.arbitro
    const posse = this.posseVisual()
    const alvo =
      this.ordemArbitro ??
      (this.estado.disputa
        ? vec(COMPRIMENTO - 13, MEIO_Z + 10)
        : dentroDoCampo(vec(this.bola.pos.x - sentido(posse) * 9, this.bola.pos.z + (this.bola.pos.z < MEIO_Z ? 9 : -9)), -2))
    const antes = ar.pos
    ar.pos = andar(ar.pos, alvo, Math.min(7, 1 + distancia(ar.pos, alvo)) * dt)
    const andou = distancia(antes, ar.pos)
    ar.passada += andou
    if (Math.abs(ar.pos.x - antes.x) > 1e-3) ar.dir = ar.pos.x > antes.x ? 1 : -1
  }

  private lancar(de: Vec, para: Vec, dur: number, pico: number, y0 = RAIO_BOLA, y1 = RAIO_BOLA) {
    this.bola.dono = null
    this.bola.voo = { de, para, y0, y1, pico, t: 0, dur: Math.max(0.05, dur) }
  }

  private mostrar(texto: string, pos: Vec, segundos = 1.4) {
    this.balao = { texto, pos, ate: this.relogio + segundos }
  }

  // ---------------------------------------------------------------- acoes do roteiro

  private comecar() {
    const a = this.roteiro[this.indice]
    this.tAcao = 0
    this.exec = this.executar(a, this.roteiro[this.indice + 1] ?? null)
  }

  private soltarBolaParada() {
    if (this.soltarArrumacaoNoFim) {
      this.arrumacao = null
      this.soltarArrumacaoNoFim = false
    }
  }

  private executar(a: Acao, prox: Acao | null): Execucao {
    switch (a.a) {
      case 'domina':
        return this.domina(a.jogadorId, paraMetros(a.ponto))
      case 'passe':
        return this.passe(a.de, a.para, paraMetros(a.ponto), a.alto, prox)
      case 'conduz':
        return this.conduz(a.jogadorId, paraMetros(a.ponto), a.marcadorId)
      case 'drible':
        return this.drible(a.jogadorId, a.marcadorId, paraMetros(a.ponto))
      case 'desarme':
        return this.desarme(a.jogadorId, a.vitimaId)
      case 'corte':
        return this.corte(a.jogadorId)
      case 'chute':
        return this.chute(a)
      case 'apito':
        return this.apito(a.motivo, a.jogadorId, a.vitimaId)
      case 'cartao':
        return this.mostrarCartao(a.jogadorId, a.cor)
      case 'bola_parada':
        return this.bolaParada(a.tipo, a.time, a.batedorId, paraMetros(a.ponto))
      case 'gol':
        return this.gol(a.time, a.autorId)
      case 'troca':
        return this.troca(a.time, a.saiId, a.entraId)
      case 'lesao':
        return this.lesao(a.jogadorId)
      case 'cera':
        return this.cera(a.jogadorId)
      case 'pausa':
        // Evento especial: a bola para e a camada do evento (cachorro, escuro, fumaca) faz o show
        this.bola.dono = null
        return {
          dur: a.segundos,
          tick: (t) => {
            const de = a.de ?? 0
            const ate = a.ate ?? 1
            this.pausaEspecial = { motivo: a.motivo, progresso: de + (ate - de) * Math.min(1, t / a.segundos) }
          },
          fim: () => {
            // Trecho do meio do show: o proximo trecho continua dali (sem um quadro sem o cachorro)
            this.pausaEspecial = (a.ate ?? 1) < 1 ? { motivo: a.motivo, progresso: a.ate ?? 1 } : null
          },
        }
    }
  }

  private nada(dur = 0.1): Execucao {
    return { dur, tick: () => {}, fim: () => {} }
  }

  private domina(id: string, ponto: Vec): Execucao {
    const j = this.ator(id)
    if (!j) return this.nada()
    if (this.bola.dono === id) return this.nada(0.15)
    const alvo = dentroDoCampo(limitarDistancia(j.pos, ponto, 3))
    const longe = distancia(this.bola.pos, alvo)
    const dur = limitar(longe / RITMO.passe, 0.3, 1.8)
    this.lancar(this.bola.pos, alvo, dur, longe > 25 ? longe * 0.08 : 0, this.bola.y)
    return {
      dur,
      tick: () => this.ordenar(id, { alvo, sprint: true }),
      fim: () => {
        this.bola.dono = id
        this.bola.voo = null
      },
    }
  }

  private passe(deId: string, paraId: string, ponto: Vec, alto: boolean, prox: Acao | null): Execucao {
    const de = this.ator(deId)
    const para = this.ator(paraId)
    if (!de || !para) return this.nada()
    const preparo = 0.18
    const v = alto ? RITMO.lancamento : RITMO.passe
    // O receptor corre ate onde consegue chegar a tempo; a bola vai para la
    let alvo = ponto
    let dur = limitar(distancia(this.pe(de), ponto) / v, 0.25, 2.6)
    const vaiCabecear = prox?.a === 'chute' && prox.jogadorId === paraId && prox.cabeca
    for (let i = 0; i < 3; i++) {
      // Para a cabecada o alcance e maior (ele ja vinha correndo para a area) e a bola nunca fica no meio-campo
      alvo = dentroDoCampo(limitarDistancia(para.pos, ponto, this.vmax(para) * (dur + preparo) * (vaiCabecear ? 1.6 : 0.85)))
      dur = limitar(distancia(this.pe(de), alvo) / v, 0.25, 2.6)
    }
    if (vaiCabecear) {
      // Nunca cabeceia longe da area: a bola vai ao ponto do cruzamento, o voo espera a chegada dele (ate 3,2 s)
      // e, se nem assim der, ele ja aparece mais perto (estava correndo para la)
      alvo = distancia(alvo, ponto) > 6 ? ponto : alvo
      dur = limitar(Math.max(dur, (distancia(para.pos, alvo) / this.vmax(para) - preparo) * 1.05), 0.25, 3.2)
      const alcance = this.vmax(para) * (dur + preparo) * 0.95
      if (distancia(para.pos, alvo) > alcance) para.pos = limitarDistancia(alvo, para.pos, alcance)
    }
    const dist = distancia(this.pe(de), alvo)
    const pico = alto ? limitar(dist * 0.13, 2.5, 9) : 0
    // Quem vai disputar a bola no proximo lance tambem corre para la (corte, cabeceio, bote)
    const disputa = prox?.a === 'corte' ? prox.jogadorId : null
    const cabeceio = prox?.a === 'chute' && prox.jogadorId === paraId && prox.cabeca
    let saiu = false
    return {
      dur: preparo + dur,
      tick: (t) => {
        if (!saiu && t >= preparo) {
          saiu = true
          this.animar(de, 'chuta', 0.25)
          this.lancar(this.pe(de), alvo, dur, pico, this.bola.y, alto && cabeceio ? ALTURA_CABECA : RAIO_BOLA)
        }
        if (!saiu) this.ordenar(deId, { alvo: de.pos })
        this.ordenar(paraId, { alvo, sprint: true })
        // No fim do voo a bola procura o pe de quem recebe (domina onde ele chegou)
        const voo = this.bola.voo
        if (saiu && voo && !disputa && !cabeceio) voo.para = misturaVec(alvo, this.pe(para), Math.min(1, voo.t / voo.dur))
        if (disputa) this.ordenar(disputa, { alvo, sprint: true })
      },
      fim: () => {
        this.soltarBolaParada()
        this.bola.voo = null
        if (disputa || cabeceio) {
          this.bola.pos = alvo
          this.bola.dono = null
          this.bola.y = cabeceio ? ALTURA_CABECA : RAIO_BOLA
          this.bola.ultimoTime = para.time
        } else this.bola.dono = paraId
      },
    }
  }

  private conduz(id: string, ponto: Vec, marcadorId: string | null): Execucao {
    const j = this.ator(id)
    if (!j) return this.nada()
    this.bola.dono = id
    this.bola.voo = null
    const alvo = dentroDoCampo(ponto)
    const dist = distancia(j.pos, alvo)
    const dur = limitar(dist / this.vmax(j), 0.35, 2.4)
    const exata = dist / dur
    return {
      dur,
      tick: () => {
        this.ordenar(id, { alvo, exata })
        const m = this.ator(marcadorId)
        if (m) this.ordenar(marcadorId, { alvo: somar(j.pos, unitario(j.pos, vec(golProprio(m.time), MEIO_Z)), 1.7), sprint: true })
      },
      fim: () => {
        this.soltarBolaParada()
      },
    }
  }

  private drible(id: string, marcadorId: string, ponto: Vec): Execucao {
    const j = this.ator(id)
    const m = this.ator(marcadorId)
    if (!j) return this.nada()
    this.bola.dono = id
    const alvo = dentroDoCampo(ponto)
    const lado = fixo(id, marcadorId) < 0.5 ? -1 : 1
    let bote: Vec | null = null
    return {
      dur: 1.1,
      tick: (t) => {
        if (t < 0.4) {
          // Encara o marcador e da o corte para o lado
          this.ordenar(id, { alvo: somar(j.pos, vec(0, lado * 3), 0.6), exata: 3 })
          if (m) this.ordenar(marcadorId, { alvo: j.pos, sprint: true })
        } else {
          if (!bote && m) bote = somar(m.pos, unitario(m.pos, j.pos), 2.5)
          this.ordenar(id, { alvo, sprint: true, mult: 1.15 })
          if (m && bote) this.ordenar(marcadorId, { alvo: bote, exata: 2, anim: t < 0.8 ? 'caido' : undefined })
        }
      },
      fim: () => {},
    }
  }

  private desarme(id: string, vitimaId: string): Execucao {
    const j = this.ator(id)
    const v = this.ator(vitimaId)
    if (!j || !v) return this.nada()
    // Bote na velocidade de gente: se o marcador esta longe, o lance demora o tempo da corrida
    const chegada = limitar(distancia(j.pos, v.pos) / (this.vmax(j) * BOTE.mult), 0.3, BOTE.maximoDesarme)
    let tomou = false
    return {
      dur: chegada + 0.25,
      tick: (t) => {
        this.ordenar(id, { alvo: v.pos, sprint: true, mult: BOTE.mult })
        // O portador segura a bola andando devagar enquanto o marcador chega
        if (!tomou) this.ordenar(vitimaId, { alvo: v.pos })
        if (!tomou && (distancia(j.pos, v.pos) < 1.2 || t >= chegada)) {
          if (distancia(j.pos, v.pos) > 1.2) j.pos = somar(v.pos, unitario(v.pos, j.pos), 1.1)
          tomou = true
          this.bola.dono = id
          this.bola.voo = null
          this.animar(v, 'parado', 0.4)
        }
        if (tomou) this.ordenar(vitimaId, { alvo: v.pos })
      },
      fim: () => {
        this.bola.dono = id
        this.bola.voo = null
      },
    }
  }

  /**
   * Lance que vira escanteio (a proxima acao do roteiro e o escanteio): ponto alem da linha de fundo,
   * do lado do canto da cobranca, para a bola sair de verdade antes do gandula repor. null = nao vira.
   */
  private saidaParaEscanteio(): Vec | null {
    const prox = this.roteiro[this.indice + 1]
    if (!prox || prox.a !== 'bola_parada' || prox.tipo !== 'escanteio') return null
    const canto = paraMetros(prox.ponto)
    const lado = canto.z < MEIO_Z ? -1 : 1
    return vec(canto.x < MEIO_X ? -1.5 : COMPRIMENTO + 1.5, MEIO_Z + lado * (MEIO_GOL + 3 + fixo(this.indice, 'escanteio') * 12))
  }

  private corte(id: string): Execucao {
    const j = this.ator(id)
    if (!j) return this.nada()
    const onde = this.bola.voo ? this.bola.voo.para : this.bola.pos
    const chegada = limitar(distancia(j.pos, onde) / (this.vmax(j) * BOTE.mult), 0.15, BOTE.maximo)
    const s = sentido(j.time)
    // Corte para escanteio sai pela linha de fundo; o resto afasta para dentro do campo
    const destino = this.saidaParaEscanteio() ?? dentroDoCampo(vec(onde.x + s * (24 + fixo(id, this.indice) * 12), onde.z + (fixo(id, 'corte', this.indice) - 0.5) * 30), -1)
    let chutou = false
    return {
      dur: chegada + 1.1,
      tick: (t) => {
        if (!chutou) this.ordenar(id, { alvo: onde, sprint: true, mult: BOTE.mult })
        if (!chutou && (t >= chegada || (t > 0.15 && distancia(j.pos, onde) < 0.8))) {
          chutou = true
          this.animar(j, this.bola.y > 1.2 ? 'cabeceia' : 'chuta', 0.3)
          this.lancar(this.bola.pos, destino, 1.1, 8, this.bola.y)
        }
      },
      fim: () => {
        this.soltarBolaParada()
        this.bola.voo = null
        this.bola.pos = destino
        this.bola.y = RAIO_BOLA
        this.bola.ultimoTime = j.time === 0 ? 1 : 0
      },
    }
  }

  private chute(a: Extract<Acao, { a: 'chute' }>): Execucao {
    const s = this.ator(a.jogadorId)
    const g = this.ator(a.goleiroId)
    if (!s) return this.nada()
    const l = s.time
    // Na disputa de penaltis todas as cobrancas sao no gol da direita, dos dois times
    const dir = this.estado.disputa ? 1 : sentido(l)
    const gol = this.estado.disputa ? COMPRIMENTO : golAtacado(l)
    const z = (a.destino.x / 100) * LARGURA
    const naLinha = vec(gol, z)
    // Cobranca de penalti: a bola fica parada na marca e o batedor corre uns passos ate ela
    const cobranca = this.arrumacao?.tipo === 'penalti' && this.arrumacao.batedorId === a.jogadorId
    const marca = cobranca && this.arrumacao ? vec(this.arrumacao.ponto.x, this.arrumacao.ponto.z) : null
    if (marca) {
      this.bola.dono = null
      this.bola.voo = null
      this.bola.pos = marca
      this.bola.y = RAIO_BOLA
    }
    const inicio = a.cabeca ? this.bola.pos : marca ?? this.pe(s)
    const y0 = a.cabeca ? ALTURA_CABECA : RAIO_BOLA
    const v = a.cabeca ? RITMO.cabeceio : RITMO.chute
    const preparo = a.cabeca ? 0.12 : marca ? CORRIDA_PENALTI.tempo : 0.25
    const passo = marca ? distancia(s.pos, somar(marca, vec(-dir * 0.45, 0.25))) / CORRIDA_PENALTI.tempo : 0
    const bloq = this.ator(a.bloqueadorId)
    const pontoBloqueio = somar(s.pos, unitario(s.pos, naLinha), 2.4)
    const voo = limitar(distancia(inicio, naLinha) / v, 0.25, 1.7)
    // Defesa ou bloqueio que vira escanteio: a bola sai pela linha de fundo (o goleiro espalma, nao segura)
    const escanteio = a.resultado === 'defesa' || a.resultado === 'bloqueio' ? this.saidaParaEscanteio() : null
    const voo2 = escanteio ? 0.6 : a.resultado === 'bloqueio' ? 0.5 : a.resultado === 'trave' || a.resultado === 'travessao' ? 0.7 : a.resultado === 'gol' ? 0.35 : 0
    const durVoo = a.resultado === 'bloqueio' ? 0.18 : voo
    let fase = 0
    // No penalti o goleiro pula para o canto que escolheu no duelo (se defendeu, chegou na bola)
    const zMergulho = a.mergulhoX === undefined ? null : (a.mergulhoX / 100) * LARGURA
    const goleiroAlvo =
      a.resultado === 'defesa'
        ? vec(gol - dir * 0.7, z)
        : zMergulho !== null
          ? vec(gol - dir * 0.6, zMergulho)
          : vec(gol - dir * 0.8, mistura(g?.pos.z ?? MEIO_Z, z, a.resultado === 'gol' ? 0.55 : 0.3))
    const mergulho = g ? Math.abs(goleiroAlvo.z - g.pos.z) > 1.3 : false
    return {
      dur: preparo + durVoo + voo2,
      tick: (t) => {
        if (fase === 0) {
          if (marca) {
            // A corrida: chega no pe da bola exatamente na hora do chute
            this.ordenar(a.jogadorId, { alvo: somar(marca, vec(-dir * 0.45, 0.25)), exata: passo })
            this.bola.pos = marca
          } else this.ordenar(a.jogadorId, { alvo: s.pos })
          if (bloq) this.ordenar(a.bloqueadorId, { alvo: pontoBloqueio, sprint: true, mult: 2 })
          if (t >= preparo) {
            fase = 1
            this.animar(s, a.cabeca ? 'cabeceia' : 'chuta', 0.3)
            if (a.resultado === 'bloqueio') this.lancar(inicio, pontoBloqueio, durVoo, 0, y0, 0.6)
            else if (a.resultado === 'fora') {
              const alem = somar(naLinha, unitario(inicio, naLinha), 4)
              this.lancar(inicio, alem, durVoo * 1.15, a.cabeca ? 0.4 : 0.6, y0, a.destino.z)
            } else this.lancar(inicio, naLinha, durVoo, a.cabeca ? 0.3 : 0.5, y0, a.destino.z)
          }
        }
        if (fase >= 1 && g && a.resultado !== 'bloqueio') {
          this.ordenar(a.goleiroId, { alvo: goleiroAlvo, sprint: true, mult: 1.5, anim: mergulho ? 'mergulho' : undefined })
        }
        if (fase === 1 && t >= preparo + durVoo) {
          fase = 2
          const aqui = this.bola.pos
          if (a.resultado === 'gol') {
            this.lancar(aqui, vec(gol + dir * 1.6, limitar(z, MEIO_Z - MEIO_GOL + 0.3, MEIO_Z + MEIO_GOL - 0.3)), voo2, 0, a.destino.z, RAIO_BOLA)
          } else if (a.resultado === 'bloqueio') {
            if (bloq) this.mostrar('Bloqueado!', bloq.pos, 1)
            if (escanteio) this.lancar(aqui, escanteio, voo2, 1.2, 0.6)
            else this.lancar(aqui, dentroDoCampo(somar(aqui, vec(-dir * 3, (fixo(a.jogadorId, this.indice) - 0.5) * 12))), voo2, 1.2, 0.6)
          } else if (a.resultado === 'trave' || a.resultado === 'travessao') {
            this.mostrar(a.resultado === 'trave' ? 'Na trave!' : 'No travessão!', naLinha)
            this.lancar(aqui, dentroDoCampo(somar(aqui, vec(-dir * (6 + fixo(a.jogadorId) * 4), (fixo(this.indice, a.jogadorId) - 0.5) * 10))), voo2, 1.5, a.destino.z)
          } else if (a.resultado === 'defesa' && escanteio) {
            this.mostrar('Espalmou para escanteio!', naLinha)
            this.lancar(aqui, escanteio, voo2, 1.5, a.destino.z)
          } else if (a.resultado === 'defesa') {
            if (mergulho) this.mostrar('Defesaça!', naLinha)
            this.bola.voo = null
            if (g) this.bola.dono = g.id
          }
        }
      },
      fim: () => {
        this.soltarBolaParada()
        this.bola.voo = null
        if (escanteio) {
          this.bola.pos = escanteio
          this.bola.y = RAIO_BOLA
          this.bola.dono = null
        } else if (a.resultado === 'defesa' && g) {
          this.bola.dono = g.id
          this.animar(g, 'parado', 0.2)
        } else this.bola.dono = null
        this.bola.ultimoTime = a.resultado === 'defesa' || a.resultado === 'fora' ? (l === 0 ? 1 : 0) : l
      },
    }
  }

  private apito(motivo: 'falta' | 'impedimento' | 'penalti', id: string | null, vitimaId: string | null): Execucao {
    const j = this.ator(id)
    const v = this.ator(vitimaId)
    // Falta que nao virou penalti acontece FORA da area (teste dos amigos em 2026-12-29: a tela desenhava
    // a falta dentro da area e a cobranca saia de fora, parecia penalti nao marcado): a vitima e levada
    // ate a entrada da area antes do contato (correndo, sem pular)
    const local = motivo === 'falta' && v ? foraDaArea(v.pos) : null
    const onde = local ?? v?.pos ?? j?.pos ?? this.bola.pos
    const texto = motivo === 'falta' ? 'Falta!' : motivo === 'penalti' ? 'Pênalti!' : 'Impedido!'
    let caiu = false
    let tCaiu = 0
    const falta = motivo !== 'impedimento' && j && v
    // A falta so acontece no contato: o infrator corre ate a vitima (o lance espera a chegada)
    const levar = local && v ? distancia(v.pos, local) / this.vmax(v) : 0
    const chegada = falta ? limitar(Math.max(distancia(j.pos, local ?? v.pos) / (this.vmax(j) * BOTE.mult), levar), 0, BOTE.maximoDesarme + levar) : 0
    if (!falta) this.mostrar(texto, onde, RITMO.apito)
    return {
      dur: RITMO.apito + chegada,
      tick: (t) => {
        if (falta) {
          if (!caiu) {
            this.ordenar(id, { alvo: v.pos, sprint: true, mult: BOTE.mult })
            this.ordenar(vitimaId, { alvo: local ?? v.pos, sprint: local !== null })
          }
          const noLugar = !local || distancia(v.pos, local) < 1.2
          if (!caiu && ((noLugar && distancia(j.pos, v.pos) < 1.3) || t >= chegada + 0.4)) {
            if (distancia(j.pos, v.pos) > 1.3) j.pos = somar(v.pos, unitario(v.pos, j.pos), 1.1)
            caiu = true
            tCaiu = t
            this.animar(v, 'caido', 1.1)
            this.bola.dono = null
            this.bola.voo = null
            this.mostrar(texto, v.pos, RITMO.apito)
          }
          if (caiu) this.ordenar(vitimaId, { alvo: v.pos, anim: t - tCaiu < 1.3 ? 'caido' : undefined })
        } else if (motivo === 'impedimento') {
          this.bola.dono = null
        }
        this.ordemArbitro = somar(onde, vec(-3, 3))
      },
      fim: () => {
        this.bola.dono = null
      },
    }
  }

  private mostrarCartao(id: string, cor: 'amarelo' | 'vermelho'): Execucao {
    const j = this.ator(id)
    if (!j) return this.nada()
    let mostrou = false
    return {
      dur: RITMO.cartao,
      tick: (t) => {
        this.ordemArbitro = somar(j.pos, vec(-1.6, 0.6))
        this.ordenar(id, { alvo: j.pos })
        if (!mostrou && t > 0.6) {
          mostrou = true
          this.cartao = { cor, ate: this.relogio + RITMO.cartao - 0.6 }
          if (cor === 'amarelo') j.amarelos++
        }
      },
      fim: () => {
        if (cor === 'vermelho') j.saindo = true
      },
    }
  }

  private bolaParada(tipo: TipoBolaParada, time: Lado, batedorId: string, ponto: Vec): Execucao {
    // O penalti e sempre na marca da cal (a mesma do duelo), nunca no ponto aproximado do motor
    const marca = this.estado.disputa ? COMPRIMENTO - MARCA_PENALTI : golAtacado(time) - sentido(time) * MARCA_PENALTI
    const local = tipo === 'penalti' ? vec(marca, MEIO_Z) : tipo === 'saida' ? vec(MEIO_X, MEIO_Z) : tipo === 'tiro_de_meta' ? vec(xDoProprioGol(time, 5.5), MEIO_Z + 4) : tipo === 'escanteio' ? vec(ponto.x < MEIO_X ? 0.3 : COMPRIMENTO - 0.3, ponto.z < MEIO_Z ? 0.3 : LARGURA - 0.3) : dentroDoCampo(ponto)
    this.festa = null
    this.arrumacao = { tipo, time, ponto: local, batedorId }
    if (tipo === 'penalti' && this.estado.disputa) this.aproximarDaCobranca(this.arrumacao)
    this.soltarArrumacaoNoFim = false
    this.bola.dono = null
    // O gandula repoe a bola: ela aparece no lugar (nada de bola rolando sozinha pelo campo); so um
    // ajeitado de poucos metros rola ate la
    if (distancia(this.bola.pos, local) > 3) {
      this.bola.voo = null
      this.bola.pos = local
      this.bola.y = RAIO_BOLA
    } else this.lancar(this.bola.pos, local, 0.5, 0, this.bola.y)
    this.bola.ultimoTime = time
    const b = this.ator(batedorId)
    // A cobranca espera o batedor chegar na bola (no maximo uns segundos; longe demais, a TV corta)
    // A espera e medida no 1o quadro da cobranca (nao ao comecar): o replay parte da fotografia do fim do
    // quadro anterior e precisa medir a mesma distancia que o jogo ao vivo mediu
    let medida = false
    const exec: Execucao = {
      dur: RITMO.bolaParada[tipo],
      tick: () => {
        if (!medida && b) {
          medida = true
          const chegada = distancia(b.pos, this.alvoDeForma(b)) / (this.vmax(b) * 2) + 0.3
          exec.dur = Math.max(RITMO.bolaParada[tipo], Math.min(chegada, 4))
        }
        if (b) this.ordenar(batedorId, { alvo: this.alvoDeForma(b), sprint: true, mult: 2 })
      },
      fim: () => {
        this.bola.voo = null
        this.bola.pos = local
        if (b) {
          b.pos = this.alvoDeForma(b)
          this.bola.dono = batedorId
        }
        // A arrumacao vale ate a bola sair do pe do batedor
        this.soltarArrumacaoNoFim = true
      },
    }
    return exec
  }

  private gol(time: Lado, autorId: string): Execucao {
    const autor = this.ator(autorId)
    this.festa = { time, autor: autorId }
    this.bola.dono = null
    const s = sentido(time)
    const canto = vec(golAtacado(time) - s * 10, LARGURA - 3)
    const companheiros = [...this.atores.values()].filter((a) => a.time === time && a.id !== autorId && !a.goleiro).sort((a, b) => distancia(a.pos, autor?.pos ?? canto) - distancia(b.pos, autor?.pos ?? canto)).slice(0, 4)
    return {
      dur: RITMO.gol,
      tick: () => {
        if (!autor) return
        const chegou = distancia(autor.pos, canto) < 1.5
        this.ordenar(autorId, { alvo: canto, sprint: true, anim: chegou ? 'comemora' : undefined })
        companheiros.forEach((c, i) => this.ordenar(c.id, { alvo: somar(autor.pos, vec(-s * (1.2 + (i % 2)), (i - 1.5) * 1.1)), sprint: true, anim: distancia(c.pos, autor.pos) < 3 ? 'comemora' : undefined }))
      },
      fim: () => {
        this.festa = null
        this.arrumacao = { tipo: 'saida', time: time === 0 ? 1 : 0, ponto: vec(MEIO_X, MEIO_Z), batedorId: '' }
        this.soltarArrumacaoNoFim = false
        this.bola.voo = null
        this.bola.pos = vec(MEIO_X, MEIO_Z)
        this.bola.y = RAIO_BOLA
      },
    }
  }

  private troca(time: Lado, saiId: string, entraId: string): Execucao {
    const sai = this.ator(saiId)
    if (sai) sai.saindo = true
    if (this.bola.dono === saiId) this.bola.dono = null
    const p = [...this.estado.emCampo[0], ...this.estado.emCampo[1]].find((x) => x.id === entraId)
    if (p && !this.atores.has(entraId)) {
      const novo = this.criarAtor(p, pontoDoBanco(time))
      novo.foraDoMotor = false
    }
    this.placa = { time, saiId, entraId, ate: this.relogio + RITMO.troca + 1.2 }
    return { dur: RITMO.troca, tick: () => {}, fim: () => {} }
  }

  private lesao(id: string): Execucao {
    const j = this.ator(id)
    if (!j) return this.nada()
    if (this.bola.dono === id) this.bola.dono = null
    j.lesionado = true
    return {
      dur: RITMO.lesao,
      tick: () => this.ordenar(id, { alvo: j.pos, anim: 'caido' }),
      fim: () => {
        if (j.foraDoMotor) j.saindo = true
      },
    }
  }

  private cera(id: string): Execucao {
    const j = this.ator(id)
    if (!j) return this.nada()
    this.bola.dono = id
    const alvo = dentroDoCampo(somar(j.pos, vec(-sentido(j.time) * 4, (fixo(id, this.indice) - 0.5) * 6)))
    return { dur: RITMO.cera, tick: () => this.ordenar(id, { alvo, exata: 1.6 }), fim: () => {} }
  }
}

export interface Fotografia {
  atores: Ator[]
  bola: { pos: Vec; y: number; dono: string | null; ultimoTime: Lado; voo: Voo | null }
  relogio: number
  festa: { time: Lado; autor: string } | null
  arbitro: { pos: Vec; dir: 1 | -1; passada: number }
  arrumacao: Arrumacao | null
  soltarArrumacaoNoFim: boolean
  placa: PlacaTroca | null
  estado: EstadoDosTimes
  /** Marco do replay: o estado de antes de a acao comecar naquele quadro (o replay refaz o quadro). */
  retomada?: Retomada
}

interface VistaPenalti {
  marca: number
  gol: number
  ate: number
  batedorId: string
  time: Lado
}

interface Retomada {
  antes: Fotografia
  ordens: Array<[string, Ordem]>
  ordemArbitro: Vec | null
  vistaPenalti: VistaPenalti | null
  passo: number
}

interface PlacaTroca {
  time: Lado
  saiId: string
  entraId: string
  ate: number
}

/** Onde cada time troca jogadores: na linha lateral de la, entre o meio-campo e o seu banco. */
function pontoDoBanco(time: Lado): Vec {
  return vec(MEIO_X + (time === 0 ? -3 : 3), -1.5)
}

/** Area grande: 16,5 m do gol e 40,3 m de largura. Ponto dentro dela vai para logo fora (a 1 m da linha). */
const AREA_FUNDO = 16.5
const AREA_MEIA_LARGURA = 20.15
export function foraDaArea(p: Vec): Vec {
  if (Math.abs(p.z - MEIO_Z) > AREA_MEIA_LARGURA) return p
  if (p.x < AREA_FUNDO) return vec(AREA_FUNDO + 1, p.z)
  if (p.x > COMPRIMENTO - AREA_FUNDO) return vec(COMPRIMENTO - AREA_FUNDO - 1, p.z)
  return p
}
