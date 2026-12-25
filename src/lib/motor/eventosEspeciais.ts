// Eventos Aleatorios de Partida (pedido do dono em 2026-12-20; numeros de efeito propostos por Claude
// para o dono conferir). Regra global: no maximo 1 evento especial por partida, escolhido num UNICO
// sorteio ponderado entre os eventos que podem acontecer naquele jogo (cada um com a sua chance). Quando
// um sai, os outros ficam bloqueados. Tudo deterministico pela seed da partida (Regra R2): os dois
// navegadores do jogo entre amigos chegam ao mesmo evento, aos mesmos sub-eventos e aos mesmos jogadores.
//
// 1. Festa da Torcida (33%, so com tecnico mandante, antes do jogo): a diretoria decide se patrocina.
//    Sim: +1% de forca do mandante. Sub-evento Sinalizadores (20% do Sim): mais +1% e fumaca no campo
//    ate os 18 do 1o tempo (as estatisticas ficam escondidas). Raro (20% dos sinalizadores): o Efeito
//    Flavio Bubassauro some na neblina e anula os bonus do evento.
// 2. Churrasco na Concentracao (20%, so em classico ou mata-mata, antes do jogo): liberar da +3 de moral
//    e +3 de entrosamento. Intoxicacao (15% do liberar): 2 titulares perdem 30 de energia aos 15 do
//    1o tempo. Raro (10% da intoxicacao): o centroavante entra no Modo Romario 94 (anda pouco e mata
//    tudo dentro da area).
// 3. Apagao do Refletor (5%, so a noite e com iluminacao nivel 1 ou 2): no 2o tempo, quando o time do
//    tecnico nao esta ganhando. O tecnico escolhe esfriar (10 minutos no escuro, o rival perde os bonus
//    de ataque) ou pressionar (5 minutos, marcacao e desarme em dobro, mas cada falta pode ser vermelho
//    direto em 30%).
// 4. Cachorro Caramelo (7%, so em estadio com arquibancada nivel 1 ou 2): entra no primeiro contra-ataque
//    perigoso do rival do tecnico, anula o lance e a bola fica 5 minutos sem rolar (o relogio segue; o show
//    do cachorro passa nesses minutos). Bencao do Caramelo (15%):
//    ele faz xixi na trave do tecnico e as 2 proximas bolas do rival que seriam gol batem na trave.
//
// Nao ha evento em jogo IA x IA (formula rapida) nem no treino de penaltis.
import { criarRng, hashSeed } from '../prng'
import type { Lado } from './tipos'

export type EventoEspecialId = 'festa_torcida' | 'churrasco' | 'apagao' | 'caramelo'
export const LISTA_EVENTOS_ESPECIAIS: readonly EventoEspecialId[] = ['festa_torcida', 'churrasco', 'apagao', 'caramelo']

/** Eventos que pedem uma decisao ANTES do jogo (card do pre-jogo). */
export type EventoDePreJogo = 'festa_torcida' | 'churrasco'
export const ehEventoDePreJogo = (id: EventoEspecialId | null | undefined): id is EventoDePreJogo => id === 'festa_torcida' || id === 'churrasco'

export const EVENTOS_ESPECIAIS = {
  festa_torcida: {
    nome: 'Festa da Torcida',
    chance: 0.33,
    pergunta: 'A diretoria deseja patrocinar a festa da torcida?',
    sim: 'Patrocinar',
    nao: 'Não',
    /** Forca extra do mandante (fracao), respeitando o teto do Fator Casa. */
    bonus: 0.01,
    sinalizadores: { chance: 0.2, bonus: 0.01, fumacaAte: 18 },
    bubassauro: { chance: 0.2 },
  },
  churrasco: {
    nome: 'Churrasco na Concentração',
    chance: 0.2,
    pergunta: 'O elenco pediu autorização para fazer um churrasco de confraternização na concentração. Você libera?',
    sim: 'Liberar',
    nao: 'Vetar',
    moral: 3,
    entrosamento: 3,
    intoxicacao: { chance: 0.15, minuto: 15, energia: 30, jogadores: 2 },
    romario: { chance: 0.1, lentidao: 0.55, finalizacao: 99 },
  },
  apagao: {
    nome: 'Apagão do Refletor',
    chance: 0.05,
    pergunta: 'O gerador falhou. Deseja instruir o time a esfriar o jogo ou aproveitar a confusão para pressionar no escuro?',
    /** Iluminacao do mandante que pode falhar (nivel 1 e 2; a noite so existe a partir do 2). */
    iluminacaoMaxima: 2,
    /** O apagao so pode cair a partir deste minuto do 2o tempo. */
    aPartirDe: 50,
    ate: 85,
    /** O relogio parou: minutos a mais de acrescimo no 2o tempo. */
    acrescimo: 3,
    /** Esfriar: metade dos lances anulados e o rival perde os bonus de ataque e ainda -6 (jogo travado). */
    esfriar: { minutos: 10, semLance: 0.5, ataqueRival: -6 },
    pressionar: { minutos: 5, fator: 2, vermelhoNaFalta: 0.3 },
    /** Segundos para o tecnico escolher (depois vale esfriar). */
    segundos: 10,
  },
  caramelo: {
    nome: 'Cachorro Caramelo',
    chance: 0.07,
    /** Arquibancada do mandante (estadio pequeno, portao aberto). */
    arquibancadaMaxima: 2,
    minutos: 5,
    /** Duracao do show na transmissao (no ritmo 1x), dividida pelos `minutos`: a bola fica parada e o relogio corre. */
    segundosNaTela: 12,
    /**
     * Bencao: em que ponto do show (0 a 1) o caramelo chega na trave e em que ponto termina o xixi.
     * O motor narra a Bencao na chegada (o titulo aparece junto) e a poca cresce durante o xixi.
     */
    bencao: { chance: 0.15, defesas: 2, chegaNaTrave: 0.26, fimDoXixi: 0.4 },
  },
} as const

export type EscolhaApagao = 'esfriar' | 'pressionar'
export const LISTA_ESCOLHAS_APAGAO: readonly EscolhaApagao[] = ['esfriar', 'pressionar']
export const NOME_ESCOLHA_APAGAO: Readonly<Record<EscolhaApagao, { nome: string; efeito: string }>> = {
  esfriar: { nome: 'Esfriar o jogo', efeito: '10 minutos de jogo travado: metade dos lances some e o ataque do rival cai 6 pontos (sem bônus). Segura o placar, mas você também ataca menos.' },
  pressionar: { nome: 'Pressionar no escuro', efeito: '5 minutos de marcação e desarme em dobro, mas cada falta pode virar vermelho direto (30%).' },
}

/** O que precisa ser verdade no jogo para cada evento poder sair. */
export interface ElegibilidadeEvento {
  /** Lados comandados por tecnico (o motor: controle 'humano'). */
  humanos: readonly [boolean, boolean]
  horario: 'dia' | 'entardecer' | 'noite'
  importancia: 'normal' | 'classico' | 'mata_mata'
  /** Niveis do estadio do mandante. */
  iluminacaoMandante: number
  arquibancadaMandante: number
  /** Jogo valendo pontos (a festa e o churrasco tem custo e decisao no card da rodada). */
  oficial: boolean
  /** Treino de penaltis: nada acontece. */
  soPenaltis?: boolean
  /** Final da Copa em campo neutro: nao ha torcida da casa (sem Festa da Torcida). */
  campoNeutro?: boolean
}

/** Plano do evento sorteado antes do jogo (os sub-eventos ja vem sorteados; so valem se o tecnico aceitar). */
export interface PlanoEventoEspecial {
  id: EventoEspecialId
  /** Lado do tecnico que vive o evento (decide, ganha o bonus ou sofre o efeito). */
  lado: Lado
  sinalizadores: boolean
  bubassauro: boolean
  intoxicacao: boolean
  romario: boolean
  bencao: boolean
}

/** Evento ja com a decisao do pre-jogo (o que o motor recebe no ContextoPartida). */
export interface EventoEspecialDoJogo extends PlanoEventoEspecial {
  /** Festa e churrasco: o tecnico aceitou (false = recusou ou nao respondeu). Apagao e caramelo: sempre true. */
  aceito: boolean
}

/** Quais eventos podem sair neste jogo e para que lado. */
export function eventosElegiveis(e: ElegibilidadeEvento, rngLado: () => Lado): Array<{ id: EventoEspecialId; lado: Lado }> {
  if (e.soPenaltis || (!e.humanos[0] && !e.humanos[1])) return []
  // Com dois tecnicos, o evento e de um deles (sorteado uma vez pela seed)
  const ladoHumano: Lado = e.humanos[0] && e.humanos[1] ? rngLado() : e.humanos[0] ? 0 : 1
  const lista: Array<{ id: EventoEspecialId; lado: Lado }> = []
  if (e.oficial && e.humanos[0] && !e.campoNeutro) lista.push({ id: 'festa_torcida', lado: 0 })
  if (e.oficial && e.importancia !== 'normal') lista.push({ id: 'churrasco', lado: ladoHumano })
  if (e.horario === 'noite' && e.iluminacaoMandante <= EVENTOS_ESPECIAIS.apagao.iluminacaoMaxima) lista.push({ id: 'apagao', lado: ladoHumano })
  if (e.arquibancadaMandante <= EVENTOS_ESPECIAIS.caramelo.arquibancadaMaxima) lista.push({ id: 'caramelo', lado: ladoHumano })
  return lista
}

/**
 * Dado na mesa (pedido do dono em 2026-12-25, "jogo com ideia de sessao de RPG"): cada sorteio que ja
 * existia aparece como um d100 rolado na mesa, com o MESMO numero que decide o sorteio (nada muda no
 * jogo). As chances sao inteiras em %, entao "numero de 0 a 1 menor que a chance" e "d100 ate chance x
 * 100" sao a mesma coisa (o numero do Mulberry32 e k / 2^32 e k x 100 cabe exato no double).
 */
export interface RolagemD100 {
  /** Numero que saiu no d100 (1 a 100). */
  valor: number
  /** Faixa que faz acontecer (inclusive). */
  de: number
  ate: number
}

/** O numero de 0 a 1 do gerador no d100 (1 a 100). */
export const noD100 = (x: number): number => Math.floor(x * 100) + 1
export const acertou = (r: RolagemD100): boolean => r.valor >= r.de && r.valor <= r.ate
/** Chance (fracao com 2 casas) em numeros do d100. */
const emPorcento = (chance: number): number => Math.round(chance * 100)

/** As 5 rolagens dos sub-eventos: um gerador proprio, sempre na mesma ordem (nao depende do evento). */
export interface RolagensDosSubEventos {
  sinalizadores: RolagemD100
  bubassauro: RolagemD100
  intoxicacao: RolagemD100
  romario: RolagemD100
  bencao: RolagemD100
}

export function rolagensDosSubEventos(seed: number): RolagensDosSubEventos {
  const sub = criarRng(hashSeed(seed, 'evento_especial', 'sub'))
  const rolar = (chance: number): RolagemD100 => ({ valor: noD100(sub.proximo()), de: 1, ate: emPorcento(chance) })
  const F = EVENTOS_ESPECIAIS.festa_torcida
  const C = EVENTOS_ESPECIAIS.churrasco
  // A ordem das linhas e a ordem dos numeros do gerador (nao mudar)
  const sinalizadores = rolar(F.sinalizadores.chance)
  const bubassauro = rolar(F.bubassauro.chance)
  const intoxicacao = rolar(C.intoxicacao.chance)
  const romario = rolar(C.romario.chance)
  const bencao = rolar(EVENTOS_ESPECIAIS.caramelo.bencao.chance)
  return { sinalizadores, bubassauro, intoxicacao, romario, bencao }
}

export interface FaixaDoEvento {
  id: EventoEspecialId
  lado: Lado
  de: number
  ate: number
}

export interface SorteioDoEvento {
  plano: PlanoEventoEspecial | null
  /** O d100 que tirou o evento, com a faixa dele na tabela do jogo (null: nenhum evento saiu). */
  rolagem: RolagemD100 | null
  /** Numero que saiu no d100 do evento (sai em todo jogo, mesmo sem evento). */
  valor: number
  /** A tabela do jogo: a faixa de cada evento elegivel, na ordem em que o d100 percorre. */
  tabela: FaixaDoEvento[]
}

/**
 * Sorteio unico ponderado: o d100 percorre a tabela dos eventos elegiveis (cada faixa do tamanho da
 * chance do evento, na ordem da lista). Caiu fora de todas, o jogo segue sem evento. Assim cada evento
 * sai com a propria chance e nunca dois no mesmo jogo.
 */
export function sorteioDoEvento(seed: number, e: ElegibilidadeEvento): SorteioDoEvento {
  const rng = criarRng(hashSeed(seed, 'evento_especial'))
  const valor = noD100(rng.proximo())
  const ladoSorteado: Lado = rng.chance(0.5) ? 0 : 1
  const elegiveis = eventosElegiveis(e, () => ladoSorteado)
  let ate = 0
  const tabela: FaixaDoEvento[] = []
  for (const ev of elegiveis) {
    const de = ate + 1
    ate += emPorcento(EVENTOS_ESPECIAIS[ev.id].chance)
    tabela.push({ ...ev, de, ate })
  }
  const escolhido = tabela.find((f) => valor >= f.de && valor <= f.ate) ?? null
  if (!escolhido) return { plano: null, rolagem: null, valor, tabela }
  const rolagem: RolagemD100 = { valor, de: escolhido.de, ate: escolhido.ate }
  const s = rolagensDosSubEventos(seed)
  const sinalizadores = acertou(s.sinalizadores)
  const intoxicacao = acertou(s.intoxicacao)
  const plano: PlanoEventoEspecial = {
    id: escolhido.id,
    lado: escolhido.lado,
    sinalizadores: escolhido.id === 'festa_torcida' && sinalizadores,
    bubassauro: escolhido.id === 'festa_torcida' && sinalizadores && acertou(s.bubassauro),
    intoxicacao: escolhido.id === 'churrasco' && intoxicacao,
    romario: escolhido.id === 'churrasco' && intoxicacao && acertou(s.romario),
    bencao: escolhido.id === 'caramelo' && acertou(s.bencao),
  }
  return { plano, rolagem, valor, tabela }
}

/**
 * O dado do card da rodada (pedido do dono em 2026-12-25, "esconder ate rolar"): o mesmo d100 do evento,
 * mas so com as faixas da Festa e do Churrasco que cairiam para este lado. Sai em todo jogo em que um deles
 * PODE sair para o tecnico (mesmo quando nao sai), para o card nao entregar o resultado antes do toque.
 * As duas faixas vem juntas no comeco da tabela (festa e churrasco sao os 2 primeiros), entao o dado acerta
 * exatamente quando o evento sorteado e de pre-jogo e deste lado. Apagao e caramelo ficam para a transmissao.
 * null: nenhum evento de pre-jogo pode sair para este lado.
 */
export function dadoDoPreJogo(s: SorteioDoEvento, lado: Lado): RolagemD100 | null {
  const minhas = s.tabela.filter((f) => f.lado === lado && ehEventoDePreJogo(f.id))
  if (minhas.length === 0) return null
  return { valor: s.valor, de: minhas[0].de, ate: minhas[minhas.length - 1].ate }
}

export function sortearEventoEspecial(seed: number, e: ElegibilidadeEvento): PlanoEventoEspecial | null {
  return sorteioDoEvento(seed, e).plano
}

/** Junta o plano com a resposta do tecnico (null = nao respondeu: vale Nao / Vetar). */
export function eventoDoJogo(plano: PlanoEventoEspecial | null, resposta: boolean | null): EventoEspecialDoJogo | null {
  if (!plano) return null
  return { ...plano, aceito: ehEventoDePreJogo(plano.id) ? resposta === true : true }
}

/** Forca extra do mandante pela festa (0 se recusou, sem festa ou com o Efeito Bubassauro). */
export function bonusDaFesta(ev: EventoEspecialDoJogo | null | undefined): number {
  if (!ev || ev.id !== 'festa_torcida' || !ev.aceito || ev.bubassauro) return 0
  const F = EVENTOS_ESPECIAIS.festa_torcida
  return F.bonus + (ev.sinalizadores ? F.sinalizadores.bonus : 0)
}

/** Fumaca dos sinalizadores no campo ate este minuto do 1o tempo (0 = sem fumaca). */
export function fumacaAte(ev: EventoEspecialDoJogo | null | undefined): number {
  return ev?.id === 'festa_torcida' && ev.aceito && ev.sinalizadores ? EVENTOS_ESPECIAIS.festa_torcida.sinalizadores.fumacaAte : 0
}

/** Custo da festa da torcida pela divisao (pre_jogo_custos no banco repete os valores). */
const CUSTO_FESTA = { C: 100_000, B: 200_000, A: 400_000 } as const
export function custoFesta(divisao: 'A' | 'B' | 'C'): number {
  return CUSTO_FESTA[divisao]
}

/** Texto curto do que o tecnico ganha ou arrisca em cada resposta (card do pre-jogo). */
export function efeitoDaResposta(id: EventoDePreJogo, divisao: 'A' | 'B' | 'C'): { sim: string; nao: string } {
  if (id === 'festa_torcida') {
    return {
      sim: `Custa $ ${(custoFesta(divisao) / 1_000_000).toLocaleString('pt-BR')}M. Mosaico e bandeirão: +1% de força em casa. Às vezes a torcida leva sinalizadores...`,
      nao: 'Sem custo e sem festa.',
    }
  }
  return {
    sim: `De graça. +${EVENTOS_ESPECIAIS.churrasco.moral} de moral e +${EVENTOS_ESPECIAIS.churrasco.entrosamento} de entrosamento. Só torça para a maionese estar na geladeira...`,
    nao: 'O elenco fica sem a resenha.',
  }
}

/** Estado do evento durante o jogo (o motor devolve; a tela desenha a camada por cima do campo). */
export interface EfeitoEspecialAoVivo {
  id: EventoEspecialId
  lado: Lado
  /** Fumaca dos sinalizadores cobrindo o campo e escondendo as estatisticas. */
  fumaca: boolean
  /** O Flavio Bubassauro aparece antes do apito e some na neblina. */
  bubassauro: boolean
  /** Apagao: escuro no campo (so linhas e bola aparecem). */
  escuro: boolean
  /** Apagao: esperando o tecnico escolher. */
  apagaoPendente: boolean
  escolhaApagao: EscolhaApagao | null
  /** Caramelo em campo (bola parada, relogio correndo). */
  caramelo: boolean
  /** Bencao do Caramelo: defesas da trave que ainda restam. */
  bencaoRestante: number
  /** Jogadores enjoados (icone de nausea). */
  enjoados: readonly string[]
  /** Centroavante no Modo Romario 94. */
  romarioId: string | null
}
