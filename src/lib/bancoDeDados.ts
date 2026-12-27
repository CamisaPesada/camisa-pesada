// Banco de Dados dos clubes e jogadores reais (Passo 4, Opcao A com busca, decisao do dono em
// 2026-12-15): regras puras da tela. A ficha visivel mostra OVR, melhor funcao, os 6 atributos
// principais dessa funcao e as caracteristicas (Secao 9 do CLAUDE.md); os 43 ficam no motor.

import type { Escudo, Uniforme } from '../tipos/dominio'
import { ATRIBUTOS_OCULTOS, FUNCOES, atributosPrincipais, fichaDaLista, melhorFuncao, type AtributoVisivel, type Funcao } from './atributos'
import { idadeEm, type BaseReal, type Caracteristica, type ClubeReal, type JogadorReal } from './baseReal'
import { precoBasePorOvr } from './economia'
import { sortearEscudo } from './escudo'
import { semAcentos } from './formatacao'
import { PALETA_RETRO, hexParaRgb } from './paleta'
import { criarRng, hashSeed } from './prng'

/** Arquivo de atributos congelados (src/dados/atributosReais.json). */
export interface ArquivoAtributos {
  versao: number
  ordem: string[]
  jogadores: Record<string, { a: number[]; peRuim: number }>
}

export type GrupoBanco = 'A' | 'B' | 'C' | 'estrangeiros' | 'mundo'
export const GRUPOS_BANCO: readonly GrupoBanco[] = ['A', 'B', 'C', 'estrangeiros', 'mundo']
/** 'estrangeiros' = America do Sul (base real); 'mundo' = a tabela mundial das copas (mundoReal.json). */
export const NOME_GRUPO: Readonly<Record<GrupoBanco, string>> = { A: 'Série A', B: 'Série B', C: 'Série C', estrangeiros: 'América do Sul', mundo: 'Resto do mundo' }
const PAISES_DA_AMERICA_DO_SUL = new Set(['ARG', 'URU', 'PAR', 'ECU', 'COL', 'CHI', 'PER', 'BOL', 'VEN'])

export const NOME_CARACTERISTICA: Readonly<Record<Caracteristica, string>> = {
  colocacao: 'Colocação', 'defesa-penalti': 'Defesa de pênalti', reflexo: 'Reflexo', 'saida-gol': 'Saída do gol',
  armacao: 'Armação', cabeceio: 'Cabeceio', cruzamento: 'Cruzamento', desarme: 'Desarme', drible: 'Drible',
  finalizacao: 'Finalização', marcacao: 'Marcação', passe: 'Passe', resistencia: 'Resistência', velocidade: 'Velocidade',
}

export const NOME_PAIS: Readonly<Record<string, string>> = {
  BRA: 'Brasil', ARG: 'Argentina', URU: 'Uruguai', COL: 'Colômbia', PAR: 'Paraguai', CHI: 'Chile', ECU: 'Equador',
  PER: 'Peru', BOL: 'Bolívia', VEN: 'Venezuela', POR: 'Portugal', ESP: 'Espanha', ITA: 'Itália', FRA: 'França',
  USA: 'Estados Unidos', MEX: 'México', JPN: 'Japão', ANG: 'Angola', GHA: 'Gana', NED: 'Holanda', MAR: 'Marrocos',
  ENG: 'Inglaterra', GER: 'Alemanha', KSA: 'Arábia Saudita', KOR: 'Coreia do Sul', QAT: 'Catar', EGY: 'Egito', TUN: 'Tunísia', RSA: 'África do Sul',
}

/** Quantos jogadores entram na conta da forca do time (o time titular). */
export const JOGADORES_NO_TIME = 11
/** Resultados mostrados na busca por nome. */
export const LIMITE_BUSCA = 40

export interface LinhaJogador {
  jogador: JogadorReal
  ovr: number
  funcao: Funcao
  nomeFuncao: string
  idade: number
  valor: number
  /** Os atributos principais da funcao, na ordem de peso (o que o usuario ve). */
  principais: { atributo: AtributoVisivel; valor: number }[]
  /** Os 4 atributos ocultos (so o arquetipo Olheiro ve na ficha). */
  ocultos: { atributo: (typeof ATRIBUTOS_OCULTOS)[number]; valor: number }[]
  peRuim: number
}

export function grupoDoClube(clube: Pick<ClubeReal, 'pais' | 'divisao'>): GrupoBanco {
  if (clube.pais === 'BRA' && clube.divisao) return clube.divisao
  return PAISES_DA_AMERICA_DO_SUL.has(clube.pais) || clube.pais === 'BRA' ? 'estrangeiros' : 'mundo'
}

/** Linha do jogador na tabela e na ficha, calculada dos atributos congelados (nada e gravado). */
export function linhaDoJogador(jogador: JogadorReal, atributos: ArquivoAtributos, referenciaIdade: string): LinhaJogador {
  const registro = atributos.jogadores[jogador.id]
  if (!registro) throw new Error(`Jogador sem ficha de atributos: ${jogador.id}`)
  const ficha = fichaDaLista(registro.a)
  const melhor = melhorFuncao(ficha, jogador.posicao)
  return {
    jogador,
    ovr: melhor.forca,
    funcao: melhor.funcao,
    nomeFuncao: FUNCOES[melhor.funcao].nome,
    idade: idadeEm(jogador.nascimento, referenciaIdade),
    valor: precoBasePorOvr(melhor.forca),
    principais: atributosPrincipais(melhor.funcao).map((atributo) => ({ atributo, valor: ficha[atributo] })),
    ocultos: ATRIBUTOS_OCULTOS.map((atributo) => ({ atributo, valor: ficha[atributo] })),
    peRuim: registro.peRuim,
  }
}

/** Forca do time: media do OVR dos 11 melhores (arredondada). */
export function forcaDoTime(linhas: readonly Pick<LinhaJogador, 'ovr'>[]): number {
  const melhores = linhas
    .map((l) => l.ovr)
    .sort((a, b) => b - a)
    .slice(0, JOGADORES_NO_TIME)
  if (melhores.length === 0) return 0
  return Math.round(melhores.reduce((s, v) => s + v, 0) / melhores.length)
}

const ORDEM_POSICAO = { GOL: 0, LAT: 1, ZAG: 2, VOL: 3, MEI: 4, ATA: 5 } as const
export type OrdemElenco = 'ovr' | 'posicao'

/** Elenco ordenado por OVR (desempate pelo nome) ou por posicao (e OVR dentro dela). */
export function ordenarElenco(linhas: readonly LinhaJogador[], ordem: OrdemElenco): LinhaJogador[] {
  return [...linhas].sort(
    (a, b) =>
      (ordem === 'posicao' ? ORDEM_POSICAO[a.jogador.posicao] - ORDEM_POSICAO[b.jogador.posicao] : 0) ||
      b.ovr - a.ovr ||
      a.jogador.nome.localeCompare(b.jogador.nome, 'pt-BR'),
  )
}

export const normalizarBusca = (texto: string): string => semAcentos(texto).toLowerCase().replace(/\s+/g, ' ').trim()

/**
 * Busca por nome do jogador (apelido ou nome completo) e do clube. Todas as palavras digitadas
 * precisam aparecer. Resultado pelo OVR, no maximo LIMITE_BUSCA. Menos de 2 letras = nada.
 */
export function buscarJogadores(
  texto: string,
  linhas: readonly LinhaJogador[],
  nomeDoClube: (clubeId: string) => string,
): LinhaJogador[] {
  const termos = normalizarBusca(texto).split(' ').filter(Boolean)
  if (termos.join('').length < 2) return []
  return linhas
    .filter((l) => {
      const alvo = normalizarBusca(`${l.jogador.nome} ${l.jogador.nomeCompleto ?? ''} ${nomeDoClube(l.jogador.clubeId)}`)
      return termos.every((t) => alvo.includes(t))
    })
    .sort((a, b) => b.ovr - a.ovr || a.jogador.nome.localeCompare(b.jogador.nome, 'pt-BR'))
    .slice(0, LIMITE_BUSCA)
}

/** Cor da PALETA_RETRO mais parecida (para o escudo generico de quem nao tem escudo real). */
export function corDaPaleta(hex: string): number {
  const [r, g, b] = hexParaRgb(hex)
  let melhor = 0
  let menor = Infinity
  PALETA_RETRO.forEach((cor, i) => {
    const [r2, g2, b2] = hexParaRgb(cor)
    const d = (r - r2) ** 2 + (g - g2) ** 2 + (b - b2) ** 2
    if (d < menor) [menor, melhor] = [d, i]
  })
  return melhor
}

const CORES_PADRAO = { primaria: '#7f7f8a', secundaria: '#f4f4f4' }

/** Escudo do clube real: o escudo real em pixel art ou, sem ele, um generico com as cores do clube. */
export function escudoDoClubeReal(clube: Pick<ClubeReal, 'id' | 'sigla' | 'cores' | 'escudo'>): Escudo {
  if (clube.escudo) return clube.escudo
  const cores = clube.cores ?? CORES_PADRAO
  const primaria = corDaPaleta(cores.primaria)
  let secundaria = corDaPaleta(cores.secundaria)
  if (secundaria === primaria) secundaria = primaria === 1 ? 0 : 1
  return sortearEscudo(criarRng(hashSeed('escudo-real', clube.id)), primaria, secundaria, 1, clube.sigla)
}

/**
 * Camisas parecidas com as de verdade (pedido do dono em 2026-12-19), desenhadas pelo proprio jogo
 * com os padroes do Estudio de Uniformes. cores = [principal, segunda, detalhes]; calcao e meiao sao
 * o indice da cor. Os outros clubes reais usam a camisa lisa nas cores do clube.
 */
export const CAMISAS_REAIS: Readonly<Record<string, Omit<Uniforme, 'patrocinio'>>> = {
  // Rubro-negro: listras horizontais vermelhas e pretas, calcao branco
  flamengo: { padrao: 'listras_horizontais', cores: ['#d81e1e', '#101018', '#f4f4f4'], gola: 'v', manga: 'curta', calcao: 2, meiao: 1 },
  // Camisa branca com a faixa diagonal preta, calcao preto
  'vasco-da-gama': { padrao: 'faixa_diagonal', cores: ['#f4f4f4', '#101018', '#101018'], gola: 'redonda', manga: 'curta', calcao: 1, meiao: 0 },
  // Branca lisa com detalhes pretos, calcao preto e meiao branco
  corinthians: { padrao: 'liso', cores: ['#f4f4f4', '#101018', '#101018'], gola: 'polo', manga: 'curta', calcao: 1, meiao: 0 },
  // Galo: listras verticais pretas e brancas, calcao preto
  'atletico-mg': { padrao: 'listras_verticais', cores: ['#101018', '#f4f4f4', '#101018'], gola: 'redonda', manga: 'curta', calcao: 0, meiao: 0 },
  // Papo: listras verticais verdes e brancas, calcao branco
  juventude: { padrao: 'listras_verticais', cores: ['#018740', '#f4f4f4', '#018740'], gola: 'redonda', manga: 'curta', calcao: 1, meiao: 1 },
  // Dragao: listras verticais vermelhas e pretas, calcao preto
  'atletico-go': { padrao: 'listras_verticais', cores: ['#d01818', '#101018', '#101018'], gola: 'v', manga: 'curta', calcao: 1, meiao: 0 },
  // Tricolor de Aco: faixas horizontais vermelha, branca e azul, calcao azul
  fortaleza: { padrao: 'listras_tricolores', cores: ['#d11a2a', '#f4f4f4', '#1a3c8f'], gola: 'redonda', manga: 'curta', calcao: 2, meiao: 2 },
}

/** Camisa do clube real desenhada pelo jogo (as de CAMISAS_REAIS ou a lisa nas cores do clube). */
export function uniformeDoClubeReal(clube: Pick<ClubeReal, 'id' | 'cores'>): Uniforme {
  const real = CAMISAS_REAIS[clube.id]
  if (real) return { ...real, cores: [...real.cores], patrocinio: '' }
  const cores = clube.cores ?? CORES_PADRAO
  return { padrao: 'liso', cores: [cores.primaria, cores.secundaria, '#f4f4f4'], gola: 'redonda', manga: 'curta', patrocinio: '' }
}

/** Tudo o que a tela precisa, montado uma vez quando os dados chegam. */
export interface BancoMontado {
  base: BaseReal
  atributos: ArquivoAtributos
  linhas: LinhaJogador[]
  clubesDoGrupo: Readonly<Record<GrupoBanco, ClubeReal[]>>
  clube: (id: string) => ClubeReal | undefined
  /** Linha do jogador real pelo id da base (ficha no Mercado e no elenco da liga). */
  linha: (jogadorId: string) => LinhaJogador | undefined
  elenco: (clubeId: string) => LinhaJogador[]
  forca: (clubeId: string) => number
}

export function montarBanco(base: BaseReal, atributos: ArquivoAtributos): BancoMontado {
  const linhas = base.jogadores.map((j) => linhaDoJogador(j, atributos, base.referenciaIdade))
  const porClube = new Map<string, LinhaJogador[]>()
  for (const l of linhas) porClube.set(l.jogador.clubeId, [...(porClube.get(l.jogador.clubeId) ?? []), l])
  const forcas = new Map([...porClube].map(([id, l]) => [id, forcaDoTime(l)]))
  const clubes = new Map(base.clubes.map((c) => [c.id, c]))
  const porJogador = new Map(linhas.map((l) => [l.jogador.id, l]))
  const clubesDoGrupo = { A: [], B: [], C: [], estrangeiros: [], mundo: [] } as Record<GrupoBanco, ClubeReal[]>
  for (const c of base.clubes) clubesDoGrupo[grupoDoClube(c)].push(c)
  // Brasileiros pela forca; estrangeiros por pais e depois pela forca
  for (const g of GRUPOS_BANCO) {
    clubesDoGrupo[g].sort(
      (a, b) =>
        (g === 'estrangeiros' || g === 'mundo' ? (NOME_PAIS[a.pais] ?? a.pais).localeCompare(NOME_PAIS[b.pais] ?? b.pais, 'pt-BR') : 0) ||
        (forcas.get(b.id) ?? 0) - (forcas.get(a.id) ?? 0) ||
        a.nome.localeCompare(b.nome, 'pt-BR'),
    )
  }
  return {
    base,
    atributos,
    linhas,
    clubesDoGrupo,
    clube: (id) => clubes.get(id),
    linha: (id) => porJogador.get(id),
    elenco: (id) => porClube.get(id) ?? [],
    forca: (id) => forcas.get(id) ?? 0,
  }
}
