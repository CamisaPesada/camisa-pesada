// Base de clubes e jogadores REAIS (Secao 9 do CLAUDE.md): tipos e regras puras usadas pelo
// montador `ferramentas/montarBaseReal.ts`, que junta a coleta bruta de `dados/coleta/`
// (Wikipedia em portugues e espanhol + sumulas da CBF) num arquivo unico do jogo.
// Nada aqui sorteia nada: o mesmo material coletado gera sempre a mesma base (Regra R2).
// Este arquivo nao importa codigo em tempo de execucao (so tipos), para rodar tambem no Node.

import type { Divisao, Posicao } from '../tipos/dominio.ts'

export type Pe = 'direito' | 'esquerdo' | 'ambos'
export type FonteJogador = 'wikipedia-pt' | 'wikipedia-es' | 'cbf'
export type Copa = 'libertadores' | 'sul-americana'
/** Campos que nao vieram da fonte e foram estimados (o admin pode corrigir depois). */
export type CampoEstimado = 'posicao' | 'nascimento' | 'nacionalidade'

export interface ClubeReal {
  id: string
  nome: string
  sigla: string
  /** Codigo FIFA do pais (BRA, ARG, URU...). */
  pais: string
  uf: string | null
  /** Divisao brasileira da temporada (null para estrangeiros). */
  divisao: Divisao | null
  copas: Copa[]
  /** Pagina de onde veio o elenco. */
  fonte: string
}

export interface JogadorReal {
  id: string
  clubeId: string
  /** Nome de exibicao (como o jogador e conhecido). */
  nome: string
  nomeCompleto: string | null
  posicao: Posicao
  posicoesSecundarias: Posicao[]
  /** AAAA-MM-DD; se estimado, e 1o de julho do ano estimado. */
  nascimento: string
  nacionalidade: string
  pe: Pe | null
  alturaCm: number | null
  numero: number | null
  fonte: FonteJogador
  /** Titulo do artigo da Wikipedia (credito da fonte), quando existe. */
  artigo: string | null
  estimados: CampoEstimado[]
}

export interface BaseReal {
  versao: 1
  /** Data da coleta (AAAA-MM-DD). */
  coletadaEm: string
  /** Data de referencia das idades estimadas (inicio da temporada). */
  referenciaIdade: string
  creditos: string[]
  clubes: ClubeReal[]
  jogadores: JogadorReal[]
}

/** Numeros de balanceamento do montador (nunca escrever numero solto nas funcoes). */
export const REGRAS_BASE_REAL = {
  /** Fracao alvo de cada posicao entre os jogadores de linha de um elenco. */
  composicaoLinha: { LAT: 0.18, ZAG: 0.23, VOL: 0.18, MEI: 0.18, ATA: 0.23 } as const satisfies Partial<Record<Posicao, number>>,
  /** Gols por jogo a partir dos quais um jogador sem posicao vira atacante. */
  golsPorJogoDeAtacante: 0.2,
  /** Idade estimada (na data de referencia) de quem nao tem nascimento na fonte. */
  idadeEstimadaTitular: 26,
  idadeEstimadaReserva: 22,
  idadeEstimadaPadrao: 25,
  /** Titularidades (nos ultimos jogos) para ser considerado titular na estimativa de idade. */
  titularidadesDeTitular: 5,
  /** Jogos minimos (nos ultimos 15) para manter um atleta da CBF cujo clube atual nao foi confirmado. */
  jogosMinimosSemConfirmacao: 3,
} as const

// ---------------------------------------------------------------------------------------------
// Textos

/** Minusculas sem acento, para comparar palavras. */
export function semAcento(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/** Identificador estavel em minusculas com hifens. */
export function slug(texto: string): string {
  return semAcento(texto)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** Tira marcacao de wiki, desambiguacoes "(futebolista, 2000)" e numeros de camisa grudados. */
export function limparNome(texto: string): string {
  let t = texto
    .replace(/<ref[^>]*\/>|<ref[^>]*>[\s\S]*?<\/ref>/g, '')
    .replace(/\{\{[^{}]*\}\}/g, '')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/'{2,}/g, '')
    .replace(/[[\]{}]/g, '')
    .replace(/[¹²³⁰-⁹]/g, '')
  t = t.replace(/\s*\([^)]*\)\s*$/, '') // desambiguacao da Wikipedia
  t = t.replace(/^\d+\s*-\s*/, '').replace(/\s*-\s*\d+$/, '') // "30 - Fulano" ou "Fulano - 25" (CBF)
  return t.replace(/\s+/g, ' ').trim()
}

// ---------------------------------------------------------------------------------------------
// Posicoes

/** Siglas das paginas de elenco: exatas (pt) ou so o grupo (es: defensor / meio-campista). */
export type GrupoPosicao = 'DEF' | 'MED'
export function posicaoDaSigla(sigla: string): Posicao | GrupoPosicao | null {
  const s = semAcento(sigla).replace(/[^a-z/]/g, '').split('/')[0]
  const mapa: Record<string, Posicao | GrupoPosicao> = {
    g: 'GOL', gol: 'GOL', por: 'GOL', arq: 'GOL',
    ld: 'LAT', le: 'LAT', l: 'LAT', lat: 'LAT',
    z: 'ZAG', zag: 'ZAG',
    v: 'VOL', vol: 'VOL',
    m: 'MEI', mei: 'MEI', mc: 'MEI',
    a: 'ATA', ata: 'ATA', del: 'ATA',
    def: 'DEF', med: 'MED',
  }
  return mapa[s] ?? null
}

// Palavras das fichas da Wikipedia, das mais especificas para as mais gerais. Termos genericos
// ("meio-campista", "centrocampista", "defensa") so dizem o GRUPO: a posicao exata fica para o
// equilibrio do elenco e e marcada como estimada. Em espanhol "volante" e qualquer meio-campista;
// em portugues e o volante mesmo.
type Termo = readonly [RegExp, Posicao | GrupoPosicao]
const TERMOS_ESPECIFICOS: readonly Termo[] = [
  [/meia[- ]atacante|meia[- ]armador|meia ofensivo|mediapunta|media punta|enganche|volante (de )?creacion|volante ofensivo|(centro|medio|medio ?)campista ofensivo|medio ofensivo|armador/, 'MEI'],
  [/lateral|carrilero|\bala\b|ala[- ](direito|esquerdo)|ala-/, 'LAT'],
  [/mediocentro defensivo|centrocampista defensivo|mediocampista defensivo|medio defensivo|volante central|volante de (primera linea|marca|contencion)|pivote|cabeca de area|primeiro volante/, 'VOL'],
  [/goleiro|guarda-redes|guardameta|portero|arquero/, 'GOL'],
  [/zagueiro|defensa central|defensor central|zaguero|\bcentral\b|libero|beque|marcador central|zaga/, 'ZAG'],
  [/ponta|extremo|centroavante|centro avante|atacante|avancado|delantero|puntero|ariete|falso 9|segundo atacante/, 'ATA'],
]
const TERMOS_PT: readonly Termo[] = [
  ...TERMOS_ESPECIFICOS,
  [/volante/, 'VOL'],
  [/\bmeia\b/, 'MEI'],
  [/meio[- ]campista|meio-campo|medio/, 'MED'],
  [/defensor|defesa|defensa/, 'DEF'],
]
const TERMOS_ES: readonly Termo[] = [
  ...TERMOS_ESPECIFICOS,
  [/volante|centrocampista|mediocampista|mediocentro|interior|\bmedio\b|medio campista|\bmeia\b|meio[- ]campista/, 'MED'],
  [/defensor|defensa|defesa/, 'DEF'],
]

/**
 * Posicoes (ou grupos, quando o termo e generico) citadas na ficha do jogador, na ordem em
 * que aparecem: a 1a e a natural.
 */
export function posicoesDoTexto(texto: string, idioma: 'pt' | 'es'): (Posicao | GrupoPosicao)[] {
  const limpo = semAcento(texto.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/<[^>]+>|\{\{[^{}]*\}\}/g, ' '))
  const partes = limpo.split(/\s+ou\s+|\s+o\s+|\s+y\s+|\s+e\s+|,|\/|;|\n/)
  const termos = idioma === 'pt' ? TERMOS_PT : TERMOS_ES
  const achadas: (Posicao | GrupoPosicao)[] = []
  for (const parte of partes) {
    const achada = termos.find(([re]) => re.test(parte))
    if (achada && !achadas.includes(achada[1])) achadas.push(achada[1])
  }
  return achadas
}

/** Separa a posicao exata de um grupo. */
export function eGrupo(p: Posicao | GrupoPosicao): p is GrupoPosicao {
  return p === 'DEF' || p === 'MED'
}

/**
 * Pagina de elenco que usa uma so sigla para o meio-campo inteiro (so "VOL" ou so "M"): essa
 * sigla e generica naquele clube e vale como grupo MED. Devolve a sigla generica ou null.
 */
export function meioGenerico(siglas: readonly (Posicao | GrupoPosicao | null)[]): Posicao | null {
  if (siglas.includes('MED')) return null
  const vol = siglas.includes('VOL')
  const mei = siglas.includes('MEI')
  if (vol && !mei) return 'VOL'
  if (mei && !vol) return 'MEI'
  return null
}

/** Posicoes compativeis com cada grupo das paginas em espanhol. */
export const POSICOES_DO_GRUPO: Readonly<Record<GrupoPosicao, readonly Posicao[]>> = {
  DEF: ['LAT', 'ZAG'],
  MED: ['VOL', 'MEI'],
}

/** Dica pelo numero de titular (camisas de 1 a 11), por convencao do pais. */
export function posicaoPeloNumero(numero: number, pais: string): Posicao | null {
  const brasil: Record<number, Posicao> = { 1: 'GOL', 2: 'LAT', 3: 'ZAG', 4: 'ZAG', 5: 'VOL', 6: 'LAT', 7: 'ATA', 8: 'MEI', 9: 'ATA', 10: 'MEI', 11: 'ATA' }
  // Argentina, Uruguai e vizinhos: 2 e 6 sao zagueiros, 3 e 4 laterais.
  const platina: Record<number, Posicao> = { 1: 'GOL', 2: 'ZAG', 3: 'LAT', 4: 'LAT', 5: 'VOL', 6: 'ZAG', 7: 'ATA', 8: 'MEI', 9: 'ATA', 10: 'MEI', 11: 'ATA' }
  return (pais === 'BRA' ? brasil : platina)[numero] ?? null
}

export interface CandidatoPosicao {
  /** Posicao ja conhecida (nao muda). */
  posicao: Posicao | null
  /** Grupo conhecido (DEF/MED) quando a posicao exata nao e. */
  grupo: GrupoPosicao | null
  /** Numero de titular mais usado (ou numero da camisa) como dica. */
  numero: number | null
  /** Gols por jogo, quando conhecido (atletas da CBF). */
  golsPorJogo: number | null
}

/**
 * Completa as posicoes que faltam num elenco, mantendo as conhecidas e equilibrando a
 * composicao (REGRAS_BASE_REAL.composicaoLinha). Devolve as posicoes na mesma ordem dos
 * candidatos e quais foram estimadas. Deterministico: so depende da ordem recebida.
 */
export function completarPosicoes(candidatos: readonly CandidatoPosicao[], pais: string): { posicao: Posicao; estimada: boolean }[] {
  const alvo = REGRAS_BASE_REAL.composicaoLinha
  const linha = candidatos.filter((c) => c.posicao !== 'GOL').length
  const contagem: Record<Posicao, number> = { GOL: 0, LAT: 0, ZAG: 0, VOL: 0, MEI: 0, ATA: 0 }
  for (const c of candidatos) if (c.posicao) contagem[c.posicao]++
  const deficit = (p: Posicao): number => (p === 'GOL' ? -Infinity : alvo[p] * linha - contagem[p])
  const maisCarente = (opcoes: readonly Posicao[]): Posicao =>
    opcoes.reduce((melhor, p) => (deficit(p) > deficit(melhor) ? p : melhor), opcoes[0])

  return candidatos.map((c) => {
    if (c.posicao) return { posicao: c.posicao, estimada: false }
    const opcoes: readonly Posicao[] = c.grupo ? POSICOES_DO_GRUPO[c.grupo] : ['LAT', 'ZAG', 'VOL', 'MEI', 'ATA']
    let escolhida: Posicao | null = null
    const dica = c.numero !== null ? posicaoPeloNumero(c.numero, pais) : null
    if (dica && opcoes.includes(dica)) escolhida = dica
    if (!escolhida && c.golsPorJogo !== null && c.golsPorJogo >= REGRAS_BASE_REAL.golsPorJogoDeAtacante && opcoes.includes('ATA')) {
      escolhida = deficit('ATA') > 0 || !opcoes.includes('MEI') ? 'ATA' : 'MEI'
    }
    if (!escolhida) escolhida = maisCarente(opcoes)
    contagem[escolhida]++
    return { posicao: escolhida, estimada: true }
  })
}

// ---------------------------------------------------------------------------------------------
// Outros campos das fichas

export function peDoTexto(texto: string): Pe | null {
  const t = semAcento(texto)
  if (/ambidestro|ambidiestro|ambos/.test(t)) return 'ambos'
  if (/canhoto|esquerdo|zurdo|izquierdo/.test(t)) return 'esquerdo'
  if (/destro|direito|diestro|derecho/.test(t)) return 'direito'
  return null
}

const MESES: Record<string, number> = {
  janeiro: 1, fevereiro: 2, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12,
  enero: 1, febrero: 2, marzo: 3, mayo: 5, junio: 6, julio: 7, septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12,
}

function dataValida(ano: number, mes: number, dia: number): string | null {
  if (ano < 1950 || ano > 2015 || mes < 1 || mes > 12 || dia < 1 || dia > 31) return null
  return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
}

/** Data de nascimento das fichas: {{dni|D|M|A}}, {{fecha|D|M|A}}, {{data de nascimento e idade|A|M|D}}, texto corrido. */
export function nascimentoDoTexto(texto: string): string | null {
  const t = semAcento(texto.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1'))
  let m = /\{\{\s*(?:data de nascimento e idade|dnei|birth date(?: and age)?|fecha de nacimiento)\s*\|\s*(\d{4})\s*\|\s*(\d{1,2})\s*\|\s*(\d{1,2})/.exec(t)
  if (m) return dataValida(Number(m[1]), Number(m[2]), Number(m[3]))
  m = /\{\{\s*(?:dni|dnibr|fecha|edad|nascimento)\s*\|\s*(\d{1,2})\s*\|\s*(\d{1,2})\s*\|\s*(\d{4})/.exec(t)
  if (m) return dataValida(Number(m[3]), Number(m[2]), Number(m[1]))
  m = /(\d{1,2})(?:\.?[ºo°])?\s+de\s+([a-z]+)\s+(?:de|del)\s+(\d{4})/.exec(t)
  if (m && MESES[m[2]]) return dataValida(Number(m[3]), MESES[m[2]], Number(m[1]))
  m = /(\d{4})-(\d{2})-(\d{2})/.exec(t)
  if (m) return dataValida(Number(m[1]), Number(m[2]), Number(m[3]))
  return null
}

/** Altura em centimetros: "1,93 m", "{{altura|m=1.88}}", "{{altura|m=2}}", "185 cm". */
export function alturaDoTexto(texto: string): number | null {
  const t = texto.replace(',', '.')
  let m = /m\s*=\s*([12](?:\.\d+)?)/.exec(t) ?? /\b([12]\.\d{1,2})\s*m\b/.exec(t)
  let cm = m ? Math.round(Number(m[1]) * 100) : null
  if (cm === null) {
    m = /\b(1\d{2}|2[01]\d)\s*cm\b/.exec(t)
    cm = m ? Number(m[1]) : null
  }
  return cm !== null && cm >= 150 && cm <= 215 ? cm : null
}

// Codigos FIFA a partir de siglas ISO, nomes e gentilicos (pt e es).
const ISO_PARA_FIFA: Record<string, string> = {
  URY: 'URU', PRY: 'PAR', CHL: 'CHI', DEU: 'GER', NLD: 'NED', PRT: 'POR', HRV: 'CRO', CHE: 'SUI', DNK: 'DEN',
  GRC: 'GRE', ESP: 'ESP', GNQ: 'EQG', GEQ: 'EQG', AGO: 'ANG', NGA: 'NGA', CMR: 'CMR', GIN: 'GUI', GNB: 'GNB', CPV: 'CPV',
  PER: 'PER', BOL: 'BOL', ECU: 'ECU', VEN: 'VEN', COL: 'COL', ARG: 'ARG', BRA: 'BRA', PAN: 'PAN', MEX: 'MEX', USA: 'USA',
  DOM: 'DOM', GHA: 'GHA', NZL: 'NZL', ARM: 'ARM', FRA: 'FRA', ITA: 'ITA', JPN: 'JPN', CRI: 'CRC', HND: 'HON', SLV: 'SLV',
}
const NOME_PARA_FIFA: ReadonlyArray<readonly [RegExp, string]> = [
  [/brasil|brazil|brasilen|brasileir/, 'BRA'], [/argentin/, 'ARG'], [/urugua/, 'URU'], [/paragua/, 'PAR'], [/chile/, 'CHI'],
  [/colombi/, 'COL'], [/peru/, 'PER'], [/bolivi/, 'BOL'], [/ecuador|equador|ecuatorian|equatorian/, 'ECU'],
  [/venezol|venezuel/, 'VEN'], [/panam/, 'PAN'], [/mexic/, 'MEX'], [/estados unidos|estadounidense|norte-americano/, 'USA'],
  [/espan|espanh/, 'ESP'], [/portug/, 'POR'], [/ital/, 'ITA'], [/franc/, 'FRA'], [/alem/, 'GER'], [/nueva zelanda|nova zelandia/, 'NZL'],
  [/armeni/, 'ARM'], [/nigeri/, 'NGA'], [/ghan|gana/, 'GHA'], [/angol/, 'ANG'], [/camar/, 'CMR'], [/dominican/, 'DOM'],
  [/japon|japao|japones/, 'JPN'], [/costa ric|costarric/, 'CRC'], [/hondur/, 'HON'], [/salvador/, 'SLV'], [/cabo verde/, 'CPV'],
]

/** Nacionalidade (1a citada) em codigo FIFA: {{ARGn|o}}, "COL", "Paraguay", "[[Nacionalidad uruguaya|Uruguaya]]". */
export function nacionalidadeDoTexto(texto: string): string | null {
  const bandeira = /\{\{\s*([A-Z]{3})n?\s*(?:\||\}\})/.exec(texto)
  if (bandeira) return ISO_PARA_FIFA[bandeira[1]] ?? bandeira[1]
  const t = semAcento(limparNome(texto.split(/<br\s*\/?>/i)[0]))
  if (/^[a-z]{3}$/.test(t)) return ISO_PARA_FIFA[t.toUpperCase()] ?? t.toUpperCase()
  const achado = NOME_PARA_FIFA.find(([re]) => re.test(t))
  return achado ? achado[1] : null
}

// ---------------------------------------------------------------------------------------------
// Idade e siglas

/** Nascimento estimado (1o de julho) para alguem com `idade` anos na data de referencia. */
export function nascimentoEstimado(idade: number, referencia: string): string {
  return `${Number(referencia.slice(0, 4)) - idade - 1}-07-01`
}

/** Idade completa em anos na data de referencia (AAAA-MM-DD). */
export function idadeEm(nascimento: string, referencia: string): number {
  const [an, mn, dn] = nascimento.split('-').map(Number)
  const [ar, mr, dr] = referencia.split('-').map(Number)
  return ar - an - (mr < mn || (mr === mn && dr < dn) ? 1 : 0)
}

/** Codigos de paises que nao podem virar sigla de clube (confundiriam com selecoes). */
export const SIGLAS_DE_PAISES: readonly string[] = [
  'ARG', 'BOL', 'BRA', 'CHI', 'COL', 'ECU', 'PAR', 'PER', 'URU', 'VEN', 'POR', 'ESP', 'ITA', 'FRA', 'GER', 'MEX', 'USA',
]

const PALAVRAS_IGNORADAS_SIGLA = new Set(['club', 'clube', 'de', 'del', 'la', 'el', 'futbol', 'futebol', 'deportivo', 'cd', 'ca', 'fc', 'sc', 'ac', 'atletico', 'sport', 'sporting', 'y', 'e'])

/** Sigla de 3 letras unica entre `usadas` (para clubes sem sigla definida a mao). */
export function siglaAutomatica(nome: string, usadas: ReadonlySet<string>): string {
  const palavras = semAcento(nome).replace(/[^a-z ]/g, ' ').split(/\s+/).filter(Boolean)
  const uteis = palavras.filter((p) => !PALAVRAS_IGNORADAS_SIGLA.has(p))
  const base = (uteis.length ? uteis : palavras).join(' ')
  const primeira = (uteis[0] ?? palavras[0] ?? 'clube').padEnd(3, 'x')
  const tentativas = [
    primeira.slice(0, 3),
    uteis.length >= 3 ? uteis.slice(0, 3).map((p) => p[0]).join('') : '',
    uteis.length >= 2 ? primeira.slice(0, 2) + uteis[1][0] : '',
    uteis.length >= 2 ? primeira[0] + uteis[1].slice(0, 2) : '',
  ]
  for (let i = 3; i < base.replace(/ /g, '').length; i++) tentativas.push(primeira.slice(0, 2) + base.replace(/ /g, '')[i])
  for (const t of tentativas) {
    const s = t.toUpperCase()
    if (/^[A-Z]{3}$/.test(s) && !usadas.has(s)) return s
  }
  for (let n = 0; n < 26 * 26; n++) {
    const s = primeira[0].toUpperCase() + String.fromCharCode(65 + Math.floor(n / 26)) + String.fromCharCode(65 + (n % 26))
    if (!usadas.has(s)) return s
  }
  throw new Error(`Sem sigla livre para ${nome}`)
}
