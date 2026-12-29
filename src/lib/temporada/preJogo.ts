// Pre-jogo RPG (Marco 6, proposta de Claude para o dono conferir; Secoes 6 e 7.5 da constituicao):
// viagem (Mapa do Brasil), eventos de estrada, rituais (1 vez por temporada cada), coletiva entre
// amigos, classicos (rivalidades) e o bonus dos idolos que viraram Auxiliar Tecnico.
// Tudo deterministico: os dois navegadores aplicam os mesmos efeitos antes do apito.
// O banco guarda as escolhas (partida_preparos, secretas ate a bola rolar) e cobra os custos em
// `preparos_cobrar_rodada` com as MESMAS contas de custoViagem e custoBicho.
import type { AtributoVisivel } from '../atributos'
import { criarRng, hashSeed } from '../prng'
import type { ContextoPartida, JogadorPartida, Lado, TimePartida } from '../motor/tipos'
import { bonusDaFesta, custoFesta, ehEventoDePreJogo, EVENTOS_ESPECIAIS, eventoDoJogo, sorteioDoEvento, valorDoDadoDoJogo, type EventoDePreJogo, type FaixaDoEvento, type PlanoEventoEspecial, type RolagemD100, type SorteioDoEvento } from '../motor/eventosEspeciais'
import { FATOR_CASA } from '../estadio/clima'
import type { Divisao, FasePartida, Posicao } from '../../tipos/dominio'
import { ehMataMataCopa } from '../copa'

// ---------------------------------------------------------------- viagem

export type Transporte = 'onibus' | 'comercial' | 'fretado'
export const LISTA_TRANSPORTES: readonly Transporte[] = ['onibus', 'comercial', 'fretado']

/** Custo = fixo + por km; energia perdida e moral ganha na chegada. */
export const TRANSPORTES: Readonly<Record<Transporte, { nome: string; fixo: number; porKm: number; energia: number; energiaLonga: number; moral: number }>> = {
  onibus: { nome: 'Ônibus interestadual', fixo: 20_000, porKm: 30, energia: 3, energiaLonga: 8, moral: 0 },
  comercial: { nome: 'Voo comercial', fixo: 150_000, porKm: 150, energia: 2, energiaLonga: 2, moral: 0 },
  fretado: { nome: 'Voo fretado', fixo: 600_000, porKm: 400, energia: 0, energiaLonga: 0, moral: 5 },
}
/** Acima disso a viagem e longa (o onibus cansa mais). Abaixo de PERTO_KM nem precisa viajar. */
export const VIAGEM_LONGA_KM = 800
export const PERTO_KM = 100
/** Quem nao escolheu viaja de voo comercial. */
export const TRANSPORTE_PADRAO: Transporte = 'comercial'

export function distanciaKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180
  const dLat = (b.lat - a.lat) * rad
  const dLng = (b.lng - a.lng) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2
  return Math.round(2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h))))
}

export function precisaViajar(km: number): boolean {
  return km >= PERTO_KM
}

/**
 * Fator do preco da viagem pela divisao (decisao do dono em 2026-12-21): na Serie C a cota e 4x menor
 * que na A, entao a viagem custa 40% (B 70%); assim o voo pesa parecido no caixa de todas as divisoes.
 */
export const FATOR_VIAGEM_DIVISAO: Readonly<Record<Divisao, number>> = { C: 0.4, B: 0.7, A: 1 }

/** Custo da viagem em dinheiro inteiro (multiplos de $ 10 mil). O banco faz a mesma conta. */
export function custoViagem(t: Transporte, km: number, divisao: Divisao): number {
  if (!precisaViajar(km)) return 0
  const d = TRANSPORTES[t]
  return Math.round(((d.fixo + d.porKm * km) * FATOR_VIAGEM_DIVISAO[divisao]) / 10_000) * 10_000
}

export function energiaDaViagem(t: Transporte, km: number): number {
  if (!precisaViajar(km)) return 0
  return km > VIAGEM_LONGA_KM ? TRANSPORTES[t].energiaLonga : TRANSPORTES[t].energia
}

export interface EventoDeEstrada {
  id: string
  titulo: string
  texto: string
  energia: number
  moral: number
  entrosamento: number
}

const EVENTOS: readonly EventoDeEstrada[] = [
  { id: 'foguetorio', titulo: 'Foguetório na porta do hotel', texto: 'A torcida rival soltou rojão a madrugada inteira. Noite mal dormida.', energia: -3, moral: 0, entrosamento: 0 },
  { id: 'resenha', titulo: 'Resenha na viagem', texto: 'Pagode no fundão e piada interna nova: o grupo chega mais unido.', energia: 0, moral: 0, entrosamento: 3 },
  { id: 'festa_saida', titulo: 'Festa na saída', texto: 'A torcida lotou a porta do CT para a despedida. O elenco embarcou no embalo.', energia: 0, moral: 3, entrosamento: 0 },
  { id: 'atraso', titulo: 'Atraso na estrada', texto: 'Engarrafamento na chegada: aquecimento corrido no vestiário.', energia: -2, moral: -1, entrosamento: 0 },
  { id: 'feijoada', titulo: 'Feijoada do roupeiro', texto: 'O roupeiro caprichou no almoço da concentração. Moral lá em cima!', energia: 0, moral: 2, entrosamento: 1 },
]

/** 35% das viagens tem uma carta de estrada (igual nos dois navegadores). */
export const CHANCE_CARTA_DE_ESTRADA = 0.35
/** Cada carta tem 7 numeros do d100 (35 / 5 cartas): as 5 com a mesma chance, como antes. */
const NUMEROS_POR_CARTA = Math.round(CHANCE_CARTA_DE_ESTRADA * 100) / EVENTOS.length

export interface FaixaDaEstrada {
  evento: EventoDeEstrada
  de: number
  ate: number
}

export interface CartaDeEstrada {
  /** null: estrada tranquila (o dado nao caiu na faixa de nenhuma carta). */
  evento: EventoDeEstrada | null
  /** O d100 do jogo com a faixa da carta tirada (sem carta: a faixa da 1a carta). */
  rolagem: RolagemD100
  faixas: FaixaDaEstrada[]
}

/**
 * Dado unico do pre-jogo (pedido do dono em 2026-12-28: "sem mudar as probabilidades que ja existem"): a
 * carta de estrada le o MESMO d100 do evento do jogo, com 7 numeros por carta (35% de carta, 7% cada uma,
 * como antes). As faixas ficam depois das do evento (festa, churrasco, apagao, caramelo: no maximo 1 a 65),
 * menos a 1a carta, que divide os 7 ultimos numeros do Churrasco: carta + churrasco no mesmo jogo continua
 * 35% x 20% = 7%. A ordem das cartas gira pela seed (a que divide com o churrasco varia de jogo para jogo).
 * Carta e festa, apagao ou caramelo do mesmo jogo nao saem juntos (antes era raro: ~2 a 12 em 100).
 */
export function faixasDaEstrada(seed: number, tabela: readonly FaixaDoEvento[]): FaixaDaEstrada[] {
  const giro = Math.floor(criarRng(hashSeed(seed, 'estrada')).proximo() * EVENTOS.length)
  const churrasco = tabela.find((f) => f.id === 'churrasco' && f.ate - f.de + 1 >= NUMEROS_POR_CARTA)
  let proxima = tabela.reduce((maior, f) => Math.max(maior, f.ate), 0) + 1
  return EVENTOS.map((_, i) => {
    const evento = EVENTOS[(giro + i) % EVENTOS.length]
    if (i === 0 && churrasco) return { evento, de: churrasco.ate - NUMEROS_POR_CARTA + 1, ate: churrasco.ate }
    const faixa = { evento, de: proxima, ate: proxima + NUMEROS_POR_CARTA - 1 }
    proxima += NUMEROS_POR_CARTA
    return faixa
  })
}

/** null: nao precisa viajar (menos de 100 km). `tabela`: a do sorteio do evento do jogo (vazia sem evento). */
export function cartaDeEstrada(seed: number, km: number, tabela: readonly FaixaDoEvento[]): CartaDeEstrada | null {
  if (!precisaViajar(km)) return null
  const valor = valorDoDadoDoJogo(seed)
  const faixas = faixasDaEstrada(seed, tabela)
  const tirada = faixas.find((f) => valor >= f.de && valor <= f.ate) ?? null
  const faixa = tirada ?? faixas[0]
  return { evento: tirada?.evento ?? null, rolagem: { valor, de: faixa.de, ate: faixa.ate }, faixas }
}

/** O efeito da carta em numeros ("-3 de energia", "+3 de moral e +1 de entrosamento"). */
export function efeitoDaCarta(c: EventoDeEstrada): string {
  const sinal = (v: number) => (v > 0 ? `+${v}` : `${v}`)
  const partes = [c.energia && `${sinal(c.energia)} de energia`, c.moral && `${sinal(c.moral)} de moral`, c.entrosamento && `${sinal(c.entrosamento)} de entrosamento`].filter((p): p is string => !!p)
  return partes.join(' e ')
}

/** Uma faixa da tabela do dado unico do pre-jogo (o que o tecnico ve no card da rodada). */
export interface FaixaDoDado {
  de: number
  ate: number
  /** Festa ou churrasco (pergunta Sim/Nao) ou uma carta de estrada. */
  tipo: 'evento' | 'estrada'
  /** Id do evento ou da carta. */
  id: string
  nome: string
}

export interface DadoDoPreJogo {
  valor: number
  faixas: FaixaDoDado[]
  /** Festa ou churrasco que saiu para este tecnico (null: nao saiu). */
  evento: EventoDePreJogo | null
  /** Carta de estrada tirada por este tecnico (null: sem carta ou sem viagem). */
  carta: EventoDeEstrada | null
}

/**
 * O d100 do card da rodada para um tecnico: as faixas da Festa e do Churrasco que cairiam para o lado dele
 * e, se ele viaja (visitante a 100 km ou mais), as das cartas de estrada. null: nada pode sair para ele.
 */
export function dadoDoPreJogo(seed: number, sorteio: SorteioDoEvento, lado: Lado, km: number): DadoDoPreJogo | null {
  const eventos: FaixaDoDado[] = sorteio.tabela
    .filter((f) => f.lado === lado && ehEventoDePreJogo(f.id))
    .map((f) => ({ de: f.de, ate: f.ate, tipo: 'evento', id: f.id, nome: EVENTOS_ESPECIAIS[f.id].nome }))
  const estrada = lado === 1 ? cartaDeEstrada(seed, km, sorteio.tabela) : null
  const cartas: FaixaDoDado[] = (estrada?.faixas ?? []).map((f) => ({ de: f.de, ate: f.ate, tipo: 'estrada', id: f.evento.id, nome: f.evento.titulo }))
  const faixas = [...eventos, ...cartas].sort((a, b) => a.de - b.de)
  if (faixas.length === 0) return null
  const plano = sorteio.plano
  const evento = plano && plano.lado === lado && ehEventoDePreJogo(plano.id) ? plano.id : null
  return { valor: sorteio.valor, faixas, evento, carta: estrada?.evento ?? null }
}

// ---------------------------------------------------------------- rituais

export type Ritual = 'bicho_dobrado' | 'treino_secreto' | 'caldeirao'
export const LISTA_RITUAIS: readonly Ritual[] = ['bicho_dobrado', 'treino_secreto', 'caldeirao']
export const BICHO_DOBRADO = { bonus: 0.06, atributos: ['velocidade', 'aceleracao', 'finalizacao', 'raca'] as readonly AtributoVisivel[] }
/** Caldeirao Lotado: o visitante perde `pontos` em tudo no 1o tempo e `concentracao` o jogo todo. */
export const CALDEIRAO = { pontos: 1.5, concentracao: 3 }
const virgula = (n: number) => String(n).replace('.', ',')
export const RITUAIS: Readonly<Record<Ritual, { nome: string; efeito: string; soEmCasa: boolean }>> = {
  bicho_dobrado: { nome: 'Bicho Dobrado', efeito: `+${Math.round(BICHO_DOBRADO.bonus * 100)}% em velocidade, aceleração, finalização e raça no jogo todo (custa caixa).`, soEmCasa: false },
  treino_secreto: { nome: 'Treino Secreto', efeito: 'Portões fechados: o rival não vê sua escalação, entra com -5 de entrosamento e o auxiliar dele demora 50% mais para ler o seu plano.', soEmCasa: false },
  caldeirao: { nome: 'Caldeirão Lotado', efeito: `Ingresso barato e estádio cheio: o visitante joga o 1º tempo com -${virgula(CALDEIRAO.pontos)} em tudo e o jogo todo com -${CALDEIRAO.concentracao} de concentração.`, soEmCasa: true },
}
const CUSTO_BICHO: Readonly<Record<Divisao, number>> = { C: 300_000, B: 600_000, A: 1_200_000 }
export function custoBicho(divisao: Divisao): number {
  return CUSTO_BICHO[divisao]
}
export const TREINO_SECRETO_ENTROSAMENTO = 5

// ---------------------------------------------------------------- coletiva (amigo x amigo)

export type Coletiva = 'provocador' | 'respeitoso' | 'mind_games'
export const LISTA_COLETIVAS: readonly Coletiva[] = ['provocador', 'respeitoso', 'mind_games']
export const COLETIVAS: Readonly<Record<Coletiva, { nome: string; fala: string; vence: Coletiva }>> = {
  provocador: { nome: 'Provocador', fala: '"Eles que se preparem: domingo a casa cai."', vence: 'respeitoso' },
  respeitoso: { nome: 'Respeitoso', fala: '"Grande adversário, mas confiamos no nosso trabalho."', vence: 'mind_games' },
  mind_games: { nome: 'Mind Games', fala: '"A pressão está toda do lado de lá, não do nosso."', vence: 'provocador' },
}
export const MORAL_COLETIVA = 3

/** Pedra-papel-tesoura: quem vence ganha +3 de moral no jogo e quem perde -3. */
export function resultadoColetiva(a: Coletiva | null, b: Coletiva | null): [number, number] {
  if (!a || !b || a === b) return [0, 0]
  return COLETIVAS[a].vence === b ? [MORAL_COLETIVA, -MORAL_COLETIVA] : [-MORAL_COLETIVA, MORAL_COLETIVA]
}

// ---------------------------------------------------------------- idolos (Legado)

/** Idolo que virou Auxiliar Tecnico: +2 nos atributos dos jogadores da posicao dele, para sempre. */
export const BONUS_IDOLO_AUXILIAR = 2
export const TEMPORADAS_PARA_IDOLO = 4

// ---------------------------------------------------------------- aplicar antes do apito

export interface PreparoDoClube {
  transporte: Transporte | null
  ritual: Ritual | null
  coletiva: Coletiva | null
  /** Resposta ao evento do pre-jogo (Festa da Torcida ou Churrasco); null = nao respondeu. */
  evento?: { id: EventoDePreJogo; aceito: boolean } | null
}

export interface DadosPreJogo {
  seed: number
  /** Distancia entre as sedes (o visitante viaja). */
  km: number
  preparos: [PreparoDoClube | null, PreparoDoClube | null]
  /** Os dois clubes sao rivais (classico). */
  classico: boolean
  /** Posicoes com idolo Auxiliar Tecnico em cada clube. */
  idolos: [readonly Posicao[], readonly Posicao[]]
  /** Clubes com tecnico (o Evento Aleatorio de Partida e de um deles). */
  humanos?: readonly [boolean, boolean]
  /** Niveis do estadio do mandante (o apagao e o caramelo so acontecem nos pequenos). */
  estadioMandante?: { iluminacao: number; arquibancada: number }
  /** Final da Copa em campo neutro: ninguem viaja como visitante, sem Caldeirao nem Festa da Torcida. */
  campoNeutro?: boolean
}

const ajustarEnergia = (j: JogadorPartida, delta: number): JogadorPartida => ({ ...j, energia: Math.max(0, Math.min(100, j.energia + delta)) })
const ajustarFicha = (j: JogadorPartida, mudar: Partial<Record<AtributoVisivel, number>>): JogadorPartida => {
  const ficha = { ...j.ficha }
  for (const [a, d] of Object.entries(mudar) as Array<[AtributoVisivel, number]>) ficha[a] = Math.max(1, Math.min(99, ficha[a] + d))
  return { ...j, ficha }
}
const limitar = (v: number) => Math.max(0, Math.min(100, Math.round(v)))

const ATRIBUTOS_IDOLO: readonly AtributoVisivel[] = ['passeCurto', 'finalizacao', 'desarme', 'marcacao', 'posicionamento', 'reflexos', 'colocacao', 'drible', 'velocidade', 'cabeceio']

/** Dados rolados na mesa antes do apito (so mostram; o jogo ja esta decidido pela seed). */
export interface RolagensDoPreJogo {
  /** Carta de estrada do visitante (null: jogo perto, sem viagem). */
  estrada: { sigla: string; rolagem: RolagemD100; carta: string | null; /** O aviso da carta em `avisos`. */ aviso: string | null } | null
  /** O d100 do Evento Aleatorio de Partida (null: nenhum evento neste jogo). */
  evento: RolagemD100 | null
}
export const SEM_ROLAGENS: Readonly<RolagensDoPreJogo> = Object.freeze({ estrada: null, evento: null })

export interface ResultadoPreJogo {
  times: [TimePartida, TimePartida]
  ctx: ContextoPartida
  /** Textos para a tela (carta de estrada, coletiva, ritual). */
  avisos: string[]
  rolagens: RolagensDoPreJogo
}

/** Aplica viagem, carta de estrada, rituais, coletiva, classico e idolos nos dois times. */
export function aplicarPreJogo(times: readonly [TimePartida, TimePartida], ctx: ContextoPartida, d: DadosPreJogo): ResultadoPreJogo {
  const novos = times.map((t) => ({ ...t, titulares: [...t.titulares], reservas: [...t.reservas] })) as [TimePartida, TimePartida]
  const avisos: string[] = []
  const rolagens: RolagensDoPreJogo = { estrada: null, evento: null }
  const todos = (l: Lado, f: (j: JogadorPartida) => JogadorPartida) => {
    novos[l].titulares = novos[l].titulares.map(f)
    novos[l].reservas = novos[l].reservas.map(f)
  }
  // Idolos Auxiliares Tecnicos: bonus permanente na posicao
  for (const l of [0, 1] as const) {
    const pos = new Set(d.idolos[l])
    if (pos.size === 0) continue
    const bonus = Object.fromEntries(ATRIBUTOS_IDOLO.map((a) => [a, BONUS_IDOLO_AUXILIAR])) as Partial<Record<AtributoVisivel, number>>
    todos(l, (j) => (pos.has(j.posicao) ? ajustarFicha(j, bonus) : j))
  }
  // O d100 do jogo (evento e carta de estrada leem o mesmo numero)
  const importancia = d.classico && ctx.importancia === 'normal' ? 'classico' : ctx.importancia
  const sorteio = d.humanos && d.estadioMandante ? sorteioDoEventoDoJogo(d.seed, { humanos: d.humanos, horario: ctx.clima.horario, importancia, estadioMandante: d.estadioMandante, soPenaltis: ctx.soPenaltis, campoNeutro: d.campoNeutro }) : null
  // Viagem do visitante
  const transporte = d.preparos[1]?.transporte ?? TRANSPORTE_PADRAO
  if (precisaViajar(d.km)) {
    const perda = energiaDaViagem(transporte, d.km)
    if (perda) todos(1, (j) => ajustarEnergia(j, -perda))
    novos[1].moral = limitar(novos[1].moral + TRANSPORTES[transporte].moral)
    const carta = cartaDeEstrada(d.seed, d.km, sorteio?.tabela ?? [])
    const ev = carta?.evento ?? null
    const aviso = ev ? `${novos[1].sigla} na estrada — ${ev.titulo}: ${ev.texto}` : null
    if (carta) rolagens.estrada = { sigla: novos[1].sigla, rolagem: carta.rolagem, carta: ev?.titulo ?? null, aviso }
    if (ev && aviso) {
      if (ev.energia) todos(1, (j) => ajustarEnergia(j, ev.energia))
      novos[1].moral = limitar(novos[1].moral + ev.moral)
      novos[1].entrosamento = limitar(novos[1].entrosamento + ev.entrosamento)
      avisos.push(aviso)
    }
  }
  // Rituais
  let bicho: [boolean, boolean] = [false, false]
  let secreto: [boolean, boolean] = [false, false]
  let caldeirao = false
  for (const l of [0, 1] as const) {
    const r = d.preparos[l]?.ritual
    if (!r) continue
    const rival = (1 - l) as Lado
    if (r === 'bicho_dobrado') bicho = l === 0 ? [true, bicho[1]] : [bicho[0], true]
    if (r === 'treino_secreto') secreto = l === 0 ? [true, secreto[1]] : [secreto[0], true]
    if (r === 'treino_secreto') novos[rival].entrosamento = limitar(novos[rival].entrosamento - TREINO_SECRETO_ENTROSAMENTO)
    if (r === 'caldeirao' && (l !== 0 || d.campoNeutro)) continue
    if (r === 'caldeirao') {
      caldeirao = true
      todos(1, (j) => ajustarFicha(j, { concentracao: -CALDEIRAO.concentracao }))
    }
    avisos.push(`${novos[l].sigla} usou o ritual ${RITUAIS[r].nome}: ${RITUAIS[r].efeito}`)
  }
  // Coletiva entre amigos
  const [ma, mb] = resultadoColetiva(d.preparos[0]?.coletiva ?? null, d.preparos[1]?.coletiva ?? null)
  if (ma || mb) {
    novos[0].moral = limitar(novos[0].moral + ma)
    novos[1].moral = limitar(novos[1].moral + mb)
    const venceu = ma > 0 ? 0 : 1
    const c = (l: Lado) => COLETIVAS[d.preparos[l]?.coletiva ?? 'respeitoso'].nome
    avisos.push(`Coletiva: ${novos[0].sigla} foi ${c(0)} e ${novos[1].sigla} foi ${c(1)}. ${novos[venceu].sigla} levou a melhor (+${MORAL_COLETIVA} de moral no jogo).`)
  }
  if (importancia === 'classico') avisos.unshift(`CLÁSSICO! ${novos[0].sigla} x ${novos[1].sigla}: rivalidade em jogo, nervos à flor da pele.`)
  // Evento Aleatorio de Partida (no maximo 1): sorteado pela seed, com a resposta do tecnico
  let bonus = ctx.bonusMandante
  const plano = sorteio?.plano ?? null
  rolagens.evento = sorteio?.rolagem ?? null
  const resposta = plano ? d.preparos[plano.lado]?.evento : null
  const evento = eventoDoJogo(plano, resposta && resposta.id === plano?.id ? resposta.aceito : null)
  if (evento?.id === 'festa_torcida' && evento.aceito) {
    // A festa soma no mando, sem passar do teto do Fator Casa (+5%)
    bonus = Math.min(FATOR_CASA.teto, bonus + bonusDaFesta(evento))
    avisos.push(`${novos[0].sigla}: a diretoria patrocinou a festa da torcida.`)
  }
  if (evento?.id === 'churrasco' && evento.aceito) {
    const l = evento.lado
    novos[l].moral = limitar(novos[l].moral + EVENTOS_ESPECIAIS.churrasco.moral)
    novos[l].entrosamento = limitar(novos[l].entrosamento + EVENTOS_ESPECIAIS.churrasco.entrosamento)
    avisos.push(`${novos[l].sigla}: churrasco de confraternização na concentração (+${EVENTOS_ESPECIAIS.churrasco.moral} de moral e +${EVENTOS_ESPECIAIS.churrasco.entrosamento} de entrosamento).`)
  }
  return { times: novos, ctx: { ...ctx, importancia, bonusMandante: bonus, bichoDobrado: bicho[0] || bicho[1] ? bicho : undefined, treinoSecreto: secreto[0] || secreto[1] ? secreto : undefined, caldeirao: caldeirao || undefined, eventoEspecial: evento }, avisos, rolagens }
}

/** Evento Aleatorio de Partida de um jogo oficial (o card do pre-jogo e a partida usam a mesma conta). */
type OpcoesDoEvento = { humanos: readonly [boolean, boolean]; horario: 'dia' | 'entardecer' | 'noite'; importancia: ContextoPartida['importancia']; estadioMandante: { iluminacao: number; arquibancada: number }; soPenaltis?: boolean; campoNeutro?: boolean }

export function planoDoEvento(seed: number, o: OpcoesDoEvento): PlanoEventoEspecial | null {
  return sorteioDoEventoDoJogo(seed, o).plano
}

/** O plano e o d100 que tirou o evento (o card do pre-jogo mostra o dado). */
export function sorteioDoEventoDoJogo(seed: number, o: OpcoesDoEvento): SorteioDoEvento {
  return sorteioDoEvento(seed, {
    humanos: o.humanos,
    horario: o.horario,
    importancia: o.importancia,
    iluminacaoMandante: o.estadioMandante.iluminacao,
    arquibancadaMandante: o.estadioMandante.arquibancada,
    oficial: true,
    soPenaltis: o.soPenaltis,
    campoNeutro: o.campoNeutro,
  })
}

// ---------------------------------------------------------------- custos e regras de escolha

export interface CustoPreJogo {
  /** A Festa da Torcida entra como 'ritual' (mesma linha do extrato "Viagens e rituais"). */
  tipo: 'viagem' | 'ritual'
  descricao: string
  /** Valor positivo a pagar. */
  valor: number
}

/** O que o clube paga pela partida (pre_jogo_custos no banco, mesmos textos e valores). */
/**
 * Copa do Brasil na economia 2 (item 24 do teste dos amigos): a organizacao paga o voo comercial do visitante;
 * o visitante so paga a diferenca se escolher o fretado (o onibus sai de graca). O desgaste nao muda.
 */
export function custoViagemComAjuda(t: Transporte, km: number, divisao: Divisao): number {
  return Math.max(0, custoViagem(t, km, divisao) - custoViagem('comercial', km, divisao))
}

export function custosDoPreJogo(o: { visitante: boolean; km: number; divisao: Divisao; preparo: PreparoDoClube | null; viagemPaga?: boolean }): CustoPreJogo[] {
  const custos: CustoPreJogo[] = []
  if (o.visitante && precisaViajar(o.km)) {
    const t = o.preparo?.transporte ?? TRANSPORTE_PADRAO
    const valor = o.viagemPaga ? custoViagemComAjuda(t, o.km, o.divisao) : custoViagem(t, o.km, o.divisao)
    const descricao = o.viagemPaga ? `Viagem: ${TRANSPORTES[t].nome} (${o.km} km; a organização paga o voo comercial)` : `Viagem: ${TRANSPORTES[t].nome} (${o.km} km)`
    if (valor > 0) custos.push({ tipo: 'viagem', descricao, valor })
  }
  if (o.preparo?.ritual === 'bicho_dobrado') custos.push({ tipo: 'ritual', descricao: 'Ritual: Bicho Dobrado', valor: custoBicho(o.divisao) })
  if (!o.visitante && o.preparo?.evento?.id === 'festa_torcida' && o.preparo.evento.aceito) custos.push({ tipo: 'ritual', descricao: 'Festa da Torcida', valor: custoFesta(o.divisao) })
  return custos
}

export const MSG_PRE_JOGO = {
  fechado: 'O pré-jogo fecha quando a bola rola.',
  soTecnicos: 'Só os técnicos da partida preparam o jogo.',
  transporte: 'Só o visitante que viaja escolhe o transporte.',
  caldeirao: 'O Caldeirão Lotado só vale em casa.',
  ritualUsado: 'Cada ritual vale 1 vez por temporada e este já foi usado.',
  semCaixaBicho: 'Sem caixa para pagar o Bicho Dobrado.',
  coletiva: 'A coletiva só existe contra outro técnico.',
  legadoSoSeu: 'Só o técnico do clube decide o legado.',
  legadoFechado: 'O legado é decidido no fim da temporada.',
  legadoSemIdolo: 'Só ídolos com 4 temporadas ou mais no clube, marcados para se aposentar, ganham legado.',
  legadoAuxiliarRepetido: 'O clube já tem um Auxiliar Técnico ídolo nesta posição.',
  eventoInvalido: 'Evento inválido.',
  festaSoMandante: 'A festa da torcida é do mandante.',
  semCaixaFesta: 'Sem caixa para patrocinar a festa.',
} as const

/** Tudo que a tela precisa saber da partida para validar a escolha (preparo_salvar no banco). */
export interface SituacaoPreJogo {
  souMandante: boolean
  km: number
  rivalHumano: boolean
  caixa: number
  divisao: Divisao
  /** Rituais ja usados nesta temporada em outras partidas. */
  rituaisUsados: readonly Ritual[]
}

export function problemaNoPreparo(p: PreparoDoClube, s: SituacaoPreJogo): string | null {
  if (p.transporte && (s.souMandante || !precisaViajar(s.km))) return MSG_PRE_JOGO.transporte
  if (p.ritual === 'caldeirao' && !s.souMandante) return MSG_PRE_JOGO.caldeirao
  if (p.ritual && s.rituaisUsados.includes(p.ritual)) return MSG_PRE_JOGO.ritualUsado
  if (p.ritual === 'bicho_dobrado' && s.caixa < custoBicho(s.divisao)) return MSG_PRE_JOGO.semCaixaBicho
  if (p.coletiva && !s.rivalHumano) return MSG_PRE_JOGO.coletiva
  return null
}

/** Preparos da partida como o banco devolve (preparos_do_jogo): o do rival so depois do apito. */
export interface PreparosDoJogo {
  mandante: PreparoDoClube | null
  visitante: PreparoDoClube | null
  /** A bola ja rolou (ou o jogo acabou): os dois lados estao revelados. */
  aberto: boolean
  /** Formacao do rival vista pelo olheiro; null = Treino Secreto (portoes fechados). */
  rivalFormacao: string | null
  rituaisUsados: Ritual[]
  /** Prancheta e treino guardados no banco: o proprio sempre; o do rival so com a bola rolando. */
  pranchetas: { mandante: PlanoGuardado | null; visitante: PlanoGuardado | null }
}

/** Prancheta e treino de um clube como estao no banco (a coluna nao e legivel direto). */
export interface PlanoGuardado {
  prancheta: unknown
  treino: unknown
}

function lerPlanoGuardado(v: unknown): PlanoGuardado | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  return { prancheta: o.prancheta ?? null, treino: o.treino ?? null }
}

/**
 * Os dois clubes do jogo com a Prancheta e o treino que vieram do pre-jogo (o banco so entrega o do
 * rival com a bola rolando, para o jogo nascer igual nos dois navegadores). Lado sem plano fica como estava.
 */
export function comPlanosDoJogo<C extends { prancheta?: unknown; treino?: unknown }>(clubes: readonly [C, C], planos: PreparosDoJogo['pranchetas']): [C, C] {
  const aplicar = (c: C, plano: PlanoGuardado | null): C => (plano ? { ...c, prancheta: plano.prancheta, treino: plano.treino } : c)
  return [aplicar(clubes[0], planos.mandante), aplicar(clubes[1], planos.visitante)]
}

const ehDe = <T extends string>(lista: readonly T[], v: unknown): v is T => typeof v === 'string' && (lista as readonly string[]).includes(v)

/** Le um preparo vindo do banco (corrige o que nao for valido). */
export function lerPreparo(v: unknown): PreparoDoClube | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  return {
    transporte: ehDe(LISTA_TRANSPORTES, o.transporte) ? o.transporte : null,
    ritual: ehDe(LISTA_RITUAIS, o.ritual) ? o.ritual : null,
    coletiva: ehDe(LISTA_COLETIVAS, o.coletiva) ? o.coletiva : null,
    evento: (o.evento === 'festa_torcida' || o.evento === 'churrasco') && typeof o.evento_aceito === 'boolean' ? { id: o.evento, aceito: o.evento_aceito } : null,
  }
}

export function lerPreparosDoJogo(v: unknown): PreparosDoJogo {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  return {
    mandante: lerPreparo(o.mandante),
    visitante: lerPreparo(o.visitante),
    aberto: o.aberto === true,
    rivalFormacao: typeof o.rival_formacao === 'string' ? o.rival_formacao : null,
    rituaisUsados: Array.isArray(o.rituais_usados) ? o.rituais_usados.filter((r): r is Ritual => ehDe(LISTA_RITUAIS, r)) : [],
    pranchetas: (() => {
      const p = (o.pranchetas && typeof o.pranchetas === 'object' ? o.pranchetas : {}) as Record<string, unknown>
      return { mandante: lerPlanoGuardado(p.mandante), visitante: lerPlanoGuardado(p.visitante) }
    })(),
  }
}

export const PREPARO_VAZIO: PreparoDoClube = { transporte: null, ritual: null, coletiva: null, evento: null }

/** Os dois clubes sao rivais? */
export function saoRivais(rivalidades: ReadonlyArray<{ clubeAId: string; clubeBId: string }>, a: string, b: string): boolean {
  return rivalidades.some((r) => (r.clubeAId === a && r.clubeBId === b) || (r.clubeAId === b && r.clubeBId === a))
}

/** Posicoes com idolo Auxiliar Tecnico no clube. */
export function posicoesDeAuxiliares(legado: ReadonlyArray<{ clubeId: string; tipo: string; posicao: Posicao }>, clubeId: string): Posicao[] {
  return legado.filter((l) => l.clubeId === clubeId && l.tipo === 'auxiliar_tecnico').map((l) => l.posicao)
}

// ---------------------------------------------------------------- Legado e rivalidades organicas

/** Temporadas completas no clube atual (no modo local a contagem vale so no clube em que foi feita). */
export function temporadasNoClubeAtual(j: { clubeId: string | null; temporadasNoClube?: number; clubeDaContagem?: string }): number {
  if (j.clubeDaContagem !== undefined && j.clubeDaContagem !== j.clubeId) return 0
  return j.temporadasNoClube ?? 0
}

/** O idolo que se aposenta agora pode ganhar Legado (conta a temporada que terminou). */
export function podeTerLegado(j: { clubeId: string | null; idade: number; vaiAposentar?: boolean; temporadasNoClube?: number; clubeDaContagem?: string }): boolean {
  return !!j.vaiAposentar && j.idade >= 34 && temporadasNoClubeAtual(j) + 1 >= TEMPORADAS_PARA_IDOLO
}

export interface ParDeRivais {
  clubeAId: string
  clubeBId: string
  origem: 'mata_mata' | 'leilao'
}

/** LANCES_PARA_RIVALIDADE lances de cada um no mesmo leilao viram rivalidade. */
export const LANCES_PARA_RIVALIDADE = 3

/**
 * Rivalidades novas (rivalidades_atualizar no banco): confrontos de mata-mata com tecnico e
 * disputas de leilao entre dois tecnicos. Devolve so os pares que ainda nao existem.
 */
export function novasRivalidades(
  partidas: ReadonlyArray<{ fase: string; mandanteId: string; visitanteId: string }>,
  lances: ReadonlyArray<{ leilaoId: string; clubeId: string }>,
  humanos: ReadonlySet<string>,
  existentes: ReadonlyArray<{ clubeAId: string; clubeBId: string }>,
): ParDeRivais[] {
  const novos: ParDeRivais[] = []
  const tem = (a: string, b: string) => saoRivais(existentes, a, b) || saoRivais(novos, a, b)
  const par = (a: string, b: string, origem: ParDeRivais['origem']) => {
    if (a === b || tem(a, b)) return
    const [x, y] = a < b ? [a, b] : [b, a]
    novos.push({ clubeAId: x, clubeBId: y, origem })
  }
  for (const p of partidas) {
    if ((p.fase === 'semifinal' || p.fase === 'final' || ehMataMataCopa(p.fase as FasePartida)) && (humanos.has(p.mandanteId) || humanos.has(p.visitanteId))) par(p.mandanteId, p.visitanteId, 'mata_mata')
  }
  const contagem = new Map<string, Map<string, number>>()
  for (const l of lances) {
    if (!humanos.has(l.clubeId)) continue
    const m = contagem.get(l.leilaoId) ?? new Map<string, number>()
    m.set(l.clubeId, (m.get(l.clubeId) ?? 0) + 1)
    contagem.set(l.leilaoId, m)
  }
  for (const m of contagem.values()) {
    const fortes = [...m.entries()].filter(([, n]) => n >= LANCES_PARA_RIVALIDADE).map(([c]) => c).sort()
    for (let i = 0; i < fortes.length; i++) for (let k = i + 1; k < fortes.length; k++) par(fortes[i], fortes[k], 'leilao')
  }
  return novos
}

// ---------------------------------------------------------------- montar os dados do jogo

/** O que o jogo oficial busca antes do apito (preparos_do_jogo, rivalidades e legado). */
export interface ExtrasDoPreJogo {
  preparos: Pick<PreparosDoJogo, 'mandante' | 'visitante'> | null
  rivalidades: ReadonlyArray<{ clubeAId: string; clubeBId: string }>
  legado: ReadonlyArray<{ clubeId: string; tipo: string; posicao: Posicao }>
}

type ClubeDoPreJogo = { id: string; lat: number; lng: number; donoId?: string | null; estadio?: { iluminacao: number; arquibancada: number } }

export function dadosPreJogoDe(seed: number, clubes: readonly [ClubeDoPreJogo, ClubeDoPreJogo], e: ExtrasDoPreJogo, campoNeutro = false): DadosPreJogo {
  return {
    campoNeutro,
    humanos: [!!clubes[0].donoId, !!clubes[1].donoId],
    estadioMandante: clubes[0].estadio ? { iluminacao: clubes[0].estadio.iluminacao, arquibancada: clubes[0].estadio.arquibancada } : undefined,
    seed,
    // Campo neutro: a organizacao leva os dois ate a sede da final (ninguem chega como visitante cansado)
    km: campoNeutro ? 0 : distanciaKm(clubes[0], clubes[1]),
    preparos: [e.preparos?.mandante ?? null, e.preparos?.visitante ?? null],
    classico: saoRivais(e.rivalidades, clubes[0].id, clubes[1].id),
    idolos: [posicoesDeAuxiliares(e.legado, clubes[0].id), posicoesDeAuxiliares(e.legado, clubes[1].id)],
  }
}
