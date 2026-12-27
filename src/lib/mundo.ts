// Clubes estrangeiros das copas (Fases 3-5 do plano do mundo, "Tabela mundial" aprovada pelo dono em
// 2026-12-27): os sul-americanos da base real e os da Europa, Mexico, Asia e Africa tirados do patch
// (src/dados/mundoReal.json). A mesma montagem gera o supabase_mundo.sql (ferramentas/gerarMundoSql.ts),
// que guarda tudo uma vez so para todas as ligas, e o modo local: o clube so entra numa liga quando
// joga uma copa e o jogador quando alguem compra.
import type { Escudo, NivelEstadio, Posicao, TracoRPG, Uniforme } from '../tipos/dominio'
import { fichaDaLista } from './atributos'
import { escudoDoClubeReal, uniformeDoClubeReal, type BancoMontado } from './bancoDeDados'
import { niveisDoClubeReal, nomeDoEstadioReal } from './estadio/clubesReais'
import { jogadorDaLiga } from './ligaReal'
import { criarRng, hashSeed } from './prng'
import { sortearUniformeReserva } from './uniforme'

export interface ClubeDoMundo {
  realId: string
  /** Numero fixo do clube no sorteio (pela ordem dos ids). */
  ordem: number
  pais: string
  nome: string
  sigla: string
  /** O pais pela FIFA no lugar da UF (o estrangeiro nao tem estado brasileiro). */
  estado: string
  cidade: string
  lat: number
  lng: number
  nomeEstadio: string
  estadio: NivelEstadio
  escudo: Escudo
  uniformeTitular: Uniforme
  uniformeReserva: Uniforme
  /** Media dos 11 melhores OVR (a mesma conta dos clubes brasileiros) e a mesma em decimos. */
  forcaReal: number
  forca: number
  /** Copas da temporada real (so valem na 1a temporada da liga). */
  copas: string[]
}

export interface JogadorDoMundo {
  realId: string
  clubeReal: string
  nome: string
  posicao: Posicao
  overall: number
  potencial: number
  /** Idade na 1a temporada da liga (a cada temporada, +1). */
  idade: number
  tracos: TracoRPG[]
  reputacao: number
}

/** Cidade de cada pais quando o clube nao tem cidade conhecida (no mundo, o proprio pais). */
const SEDE_DO_PAIS: Readonly<Record<string, readonly [string, number, number]>> = {
  ARG: ['Buenos Aires', -34.61, -58.38],
  URU: ['Montevidéu', -34.9, -56.16],
  PAR: ['Assunção', -25.28, -57.63],
  ECU: ['Quito', -0.18, -78.47],
  COL: ['Bogotá', 4.71, -74.07],
  CHI: ['Santiago', -33.45, -70.67],
  PER: ['Lima', -12.05, -77.04],
  BOL: ['La Paz', -16.5, -68.15],
  VEN: ['Caracas', 10.49, -66.88],
  ENG: ['Inglaterra', 52.5, -1.5],
  ESP: ['Espanha', 40.4, -3.7],
  ITA: ['Itália', 41.9, 12.5],
  GER: ['Alemanha', 51.2, 10.4],
  FRA: ['França', 46.6, 2.2],
  POR: ['Portugal', 39.4, -8.2],
  NED: ['Holanda', 52.1, 5.3],
  MEX: ['México', 19.43, -99.13],
  KSA: ['Arábia Saudita', 24.7, 46.7],
  JPN: ['Japão', 35.68, 139.69],
  KOR: ['Coreia do Sul', 37.57, 126.98],
  QAT: ['Catar', 25.29, 51.53],
  UAE: ['Emirados Árabes', 24.45, 54.38],
  EGY: ['Egito', 30.04, 31.24],
  MAR: ['Marrocos', 33.57, -7.59],
  TUN: ['Tunísia', 36.81, 10.18],
  RSA: ['África do Sul', -26.2, 28.05],
}

/** Cidade dos sul-americanos que nao ficam na capital do pais (a viagem usa a distancia de verdade). */
const SEDE_DO_CLUBE: Readonly<Record<string, readonly [string, number, number]>> = {
  'arg-belgrano': ['Córdoba', -31.42, -64.18],
  'arg-instituto': ['Córdoba', -31.42, -64.18],
  'arg-rosario-central': ['Rosário', -32.95, -60.64],
  'arg-estudiantes-lp': ['La Plata', -34.92, -57.95],
  'arg-gimnasia-y-esgrima-lp': ['La Plata', -34.92, -57.95],
  'arg-independiente-rivadavia': ['Mendoza', -32.89, -68.84],
  'col-junior': ['Barranquilla', 10.96, -74.8],
  'col-atletico-nacional': ['Medellín', 6.25, -75.56],
  'col-independiente-medellin': ['Medellín', 6.25, -75.56],
  'col-once-caldas': ['Manizales', 5.07, -75.52],
  'col-deportivo-cali': ['Cali', 3.45, -76.53],
  'ven-carabobo': ['Valencia', 10.16, -68.0],
  'ven-deportivo-tachira': ['San Cristóbal', 7.77, -72.22],
  'ven-academia-puerto-cabello': ['Puerto Cabello', 10.47, -68.01],
  'ven-portuguesa': ['Acarigua', 9.55, -69.2],
  'ven-estudiantes-de-merida': ['Mérida', 8.59, -71.14],
  'ecu-independiente-del-valle': ['Sangolquí', -0.31, -78.45],
  'ecu-macara': ['Ambato', -1.24, -78.62],
  'ecu-libertad': ['Loja', -3.99, -79.2],
  'ecu-guayaquil-city': ['Guayaquil', -2.19, -79.89],
  'ecu-barcelona': ['Guayaquil', -2.19, -79.89],
  'chi-coquimbo-unido': ['Coquimbo', -29.95, -71.34],
  'chi-deportes-limache': ['Limache', -33.0, -71.27],
  'chi-deportes-la-serena': ['La Serena', -29.9, -71.25],
  'chi-nublense': ['Chillán', -36.61, -72.1],
  'uru-deportivo-maldonado': ['Maldonado', -34.9, -54.95],
  'per-melgar': ['Arequipa', -16.41, -71.54],
  'per-sport-huancayo': ['Huancayo', -12.07, -75.21],
  'per-deportivo-garcilaso': ['Cusco', -13.53, -71.97],
  'per-cusco': ['Cusco', -13.53, -71.97],
  'per-cienciano': ['Cusco', -13.53, -71.97],
  'bol-real-potosi': ['Potosí', -19.58, -65.75],
  'bol-nacional-potosi': ['Potosí', -19.58, -65.75],
  'bol-always-ready': ['El Alto', -16.5, -68.19],
  'bol-oriente-petrolero': ['Santa Cruz de la Sierra', -17.78, -63.18],
  'bol-guabira': ['Montero', -17.34, -63.25],
  'bol-aurora': ['Cochabamba', -17.39, -66.16],
}

/** Clubes estrangeiros dos bancos (a base real e o mundo), com os elencos. */
export function montarMundo(bancos: readonly BancoMontado[]): { clubes: ClubeDoMundo[]; jogadores: JogadorDoMundo[] } {
  const deFora = bancos.flatMap((b) => b.base.clubes.filter((c) => c.pais !== 'BRA').map((c) => ({ c, b })))
  const ids = deFora.map((x) => x.c.id).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
  const ordem = new Map(ids.map((id, i) => [id, i + 1]))
  // Estadio pelo porte dentro do pais (o mais forte do pais com o maior nivel da Serie A)
  const porPais = new Map<string, string[]>()
  const pelaForca = [...deFora].sort((x, y) => y.b.forca(y.c.id) - x.b.forca(x.c.id) || ordem.get(x.c.id)! - ordem.get(y.c.id)!)
  for (const { c } of pelaForca) porPais.set(c.pais, [...(porPais.get(c.pais) ?? []), c.id])
  const clubes: ClubeDoMundo[] = []
  const jogadores: JogadorDoMundo[] = []
  for (const { c, b } of deFora) {
    const elenco = b.elenco(c.id)
    if (elenco.length < 16) continue
    const [cidade, lat, lng] = SEDE_DO_CLUBE[c.id] ?? SEDE_DO_PAIS[c.pais] ?? ['Exterior', 0, 0]
    const doPais = porPais.get(c.pais) ?? [c.id]
    const titular = uniformeDoClubeReal(c)
    const forca = b.forca(c.id)
    clubes.push({
      realId: c.id,
      ordem: ordem.get(c.id)!,
      pais: c.pais,
      nome: c.nome,
      sigla: c.sigla,
      estado: c.pais,
      cidade,
      lat,
      lng,
      nomeEstadio: nomeDoEstadioReal(c),
      estadio: niveisDoClubeReal({ id: c.id, divisao: 'A', posicao: doPais.indexOf(c.id), total: doPais.length, capacidade: c.estadio?.capacidade }),
      escudo: escudoDoClubeReal(c),
      uniformeTitular: titular,
      uniformeReserva: sortearUniformeReserva(criarRng(hashSeed('reserva-real', c.id)), titular),
      forcaReal: Math.max(1, Math.min(99, Math.round(forca))),
      forca: Math.round(forca * 10),
      copas: [...(c.copas ?? [])],
    })
    for (const linha of elenco) {
      const j = jogadorDaLiga(linha, fichaDaLista(b.atributos.jogadores[linha.jogador.id].a))
      jogadores.push({
        realId: j.realId,
        clubeReal: c.id,
        nome: j.nome,
        posicao: j.posicao,
        overall: j.overall,
        potencial: j.potencial,
        idade: j.idade,
        tracos: [...j.tracos],
        reputacao: j.reputacao ?? 1,
      })
    }
  }
  return { clubes, jogadores }
}
