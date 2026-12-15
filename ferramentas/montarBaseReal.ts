// Montador da base de clubes e jogadores REAIS (Secao 9 do CLAUDE.md).
// Junta a coleta bruta de `dados/coleta/` (Wikipedia pt/es + sumulas da CBF) e grava
// `src/dados/baseReal.json`, o arquivo unico que o jogo vai usar.
// Rodar (na pasta do projeto):  node --experimental-strip-types ferramentas/montarBaseReal.ts
// Deterministico: a mesma coleta gera sempre o mesmo arquivo.

import { readFileSync, writeFileSync } from 'node:fs'
import type { Divisao, Posicao } from '../src/tipos/dominio.ts'
import {
  completarPosicoes,
  limparNome,
  nacionalidadeDoTexto,
  nascimentoDoTexto,
  nascimentoEstimado,
  alturaDoTexto,
  peDoTexto,
  posicaoDaSigla,
  posicoesDoTexto,
  REGRAS_BASE_REAL,
  siglaAutomatica,
  slug,
  POSICOES_DO_GRUPO,
  SIGLAS_DE_PAISES,
  eGrupo,
  meioGenerico,
  type BaseReal,
  type CampoEstimado,
  type CandidatoPosicao,
  type ClubeReal,
  type Copa,
  type FonteJogador,
  type GrupoPosicao,
  type JogadorReal,
  type Pe,
} from '../src/lib/baseReal.ts'

const PASTA = 'dados/coleta'
const SAIDA = 'src/dados/baseReal.json'
const COLETADA_EM = '2026-12-14'
/** Idades estimadas valem para o inicio da temporada de 2027. */
const REFERENCIA_IDADE = '2027-01-01'

/** Siglas dos clubes brasileiros (3 letras, como nos placares de TV). */
const SIGLAS_BRASIL: Readonly<Record<string, string>> = {
  Flamengo: 'FLA', Palmeiras: 'PAL', Cruzeiro: 'CRU', Fluminense: 'FLU', Santos: 'SAN', 'Red Bull Bragantino': 'RBB',
  'Vasco da Gama': 'VAS', 'Atlético-MG': 'CAM', 'São Paulo': 'SAO', Corinthians: 'COR', Mirassol: 'MIR', 'Athletico-PR': 'CAP',
  Coritiba: 'CFC', Grêmio: 'GRE', Bahia: 'BAH', Vitória: 'VIT', Novorizontino: 'NOV', Juventude: 'JUV', 'Vila Nova': 'VNO',
  Fortaleza: 'FOR', Botafogo: 'BOT', Internacional: 'INT', Remo: 'REM', Chapecoense: 'CHA', Maringá: 'MFC', 'Santa Cruz': 'STA',
  Ferroviária: 'FER', 'Inter de Limeira': 'ILI', Cuiabá: 'CUI', Ceará: 'CEA', Criciúma: 'CRI', 'Atlético-GO': 'ACG', CRB: 'CRB',
  Goiás: 'GOI', Sport: 'SPT', 'Operário-PR': 'OPE', 'São Bernardo': 'SBE', 'Botafogo-SP': 'BSP', 'Athletic-MG': 'ATH',
  Náutico: 'NAU', ABC: 'ABC', 'América-MG': 'AME', Anápolis: 'ANA', ASA: 'ASA', Avaí: 'AVA', Amazonas: 'AMA', 'Barra-SC': 'BAR',
  'Botafogo-PB': 'BPB', Brusque: 'BRU', Caxias: 'CAX', Figueirense: 'FIG', Floresta: 'FLO', Gama: 'GAM', Goiatuba: 'GOT',
  Guarani: 'GUA', Ituano: 'ITU', Londrina: 'LEC', Maranhão: 'MAC', 'Nacional-AM': 'NAC', Paysandu: 'PAY', 'Ponte Preta': 'PON',
  Uberlândia: 'UBE', 'Volta Redonda': 'VRE', 'Ypiranga-RS': 'YPI',
}

/** Nome do clube brasileiro na lista de participantes das copas -> nome usado aqui. */
const NOME_NAS_COPAS: Readonly<Record<string, string>> = {
  'Athletico Paranaense': 'Athletico-PR', Bragantino: 'Red Bull Bragantino', 'Atlético Mineiro': 'Atlético-MG',
}

const COPA_DA_LISTA: Readonly<Record<string, Copa>> = { Libertadores: 'libertadores', 'Sul-Americana': 'sul-americana' }

// --- formatos da coleta bruta ---------------------------------------------------------------
interface JogadorWiki {
  num?: string
  pos?: string
  nome: string
  artigo?: string | null
  /** Nome completo dado pela propria pagina de elenco (modelo Tooltip). */
  completo?: string | null
  nac?: string | null
  nascimento?: string | null
}
interface ColetaBrasil {
  serie: Divisao
  clube: string
  uf: string
  artigo: string
  jogadores: JogadorWiki[]
  fonte: string | null
  wiki?: 'pt' | 'es'
}
interface ColetaEstrangeiro {
  pais: string
  clube: string
  artigo: string
  copas: string[]
  jogadores: JogadorWiki[]
  fonte: string | null
}
interface AtletaCbf {
  cbf_id: string
  nome: string
  apelido: string
  jogos: number
  titular: number
  goleiro: boolean
  numero_titular_mais_usado: number | null
  nascimento: string | null
  no_clube: boolean | null
  partidas_ano?: number
  gols_ano?: number
}
interface ColetaCbf {
  clube: string
  jogadores: AtletaCbf[]
}
type Ficha = Record<string, string>
interface Participante {
  pais: string
  nome: string
}

const ler = <T,>(arquivo: string): T => JSON.parse(readFileSync(`${PASTA}/${arquivo}`, 'utf8')) as T

// --- jogador antes de completar as posicoes -------------------------------------------------
interface Rascunho {
  nome: string
  nomeCompleto: string | null
  candidato: CandidatoPosicao
  secundarias: Posicao[]
  nascimento: string | null
  idadeSeFaltar: number
  nacionalidade: string | null
  nacionalidadePadrao: string
  pe: Pe | null
  alturaCm: number | null
  numero: number | null
  fonte: FonteJogador
  artigo: string | null
}

function campoFicha(ficha: Ficha | undefined, ...nomes: string[]): string {
  if (!ficha) return ''
  for (const n of nomes) if (ficha[n]) return ficha[n]
  return ''
}

function numero(texto: string | undefined): number | null {
  const n = Number(String(texto ?? '').replace(/\D/g, ''))
  return Number.isInteger(n) && n > 0 && n < 100 ? n : null
}

function rascunhoWiki(
  j: JogadorWiki,
  wiki: 'pt' | 'es',
  fichas: Record<string, Ficha>,
  paisClube: string,
  generico: Posicao | null,
): Rascunho | null {
  const nome = limparNome(j.nome)
  if (nome.length < 2) return null
  const ficha = j.artigo ? fichas[j.artigo] : undefined
  const daFicha = posicoesDoTexto(campoFicha(ficha, 'posição', 'posición'), wiki)
  const exatasDaFicha = daFicha.filter((p): p is Posicao => !eGrupo(p))
  const siglaLida = posicaoDaSigla(j.pos ?? '')
  const daSigla = siglaLida !== null && siglaLida === generico ? 'MED' : siglaLida
  // A sigla da pagina de elenco vale mais que a ficha (e mais recente). Quando ela (ou a ficha)
  // so diz o grupo, procura a posicao exata na ficha; sem ela, o equilibrio do elenco decide.
  const indicacao = daSigla ?? daFicha[0] ?? null
  let posicao: Posicao | null = null
  let grupo: GrupoPosicao | null = null
  if (indicacao !== null && eGrupo(indicacao)) {
    posicao = exatasDaFicha.find((p) => POSICOES_DO_GRUPO[indicacao].includes(p)) ?? (daSigla ? (exatasDaFicha[0] ?? null) : null)
    grupo = posicao ? null : indicacao
  } else {
    posicao = indicacao
  }
  const nascimento =
    nascimentoDoTexto(j.nascimento ?? '') ??
    nascimentoDoTexto(campoFicha(ficha, 'data de nascimento', 'fecha nacimiento')) ??
    nascimentoDoTexto(campoFicha(ficha, 'abertura'))
  const nacionalidade =
    (j.nac ? nacionalidadeDoTexto(j.nac) : null) ?? nacionalidadeDoTexto(campoFicha(ficha, 'nacionalidade', 'nacionalidad'))
  const completo = limparNome(campoFicha(ficha, 'nome completo', 'nombre completo') || (j.completo ?? ''))
  return {
    nome,
    nomeCompleto: completo.length >= 2 && completo !== nome ? completo : null,
    candidato: { posicao, grupo, numero: numero(j.num), golsPorJogo: null },
    secundarias: exatasDaFicha,
    nascimento,
    idadeSeFaltar: REGRAS_BASE_REAL.idadeEstimadaPadrao,
    nacionalidade,
    nacionalidadePadrao: paisClube,
    pe: peDoTexto(campoFicha(ficha, 'pé')),
    alturaCm: alturaDoTexto(campoFicha(ficha, 'altura')),
    numero: numero(j.num),
    fonte: wiki === 'pt' ? 'wikipedia-pt' : 'wikipedia-es',
    artigo: j.artigo ?? null,
  }
}

function rascunhoCbf(a: AtletaCbf): Rascunho | null {
  const mantem = a.no_clube === true || (a.no_clube === null && a.jogos >= REGRAS_BASE_REAL.jogosMinimosSemConfirmacao)
  if (!mantem) return null
  const nome = limparNome(a.apelido || a.nome)
  const completo = limparNome(a.nome)
  const gols = a.partidas_ano ? (a.gols_ano ?? 0) / a.partidas_ano : null
  return {
    nome,
    nomeCompleto: completo !== nome ? completo : null,
    candidato: { posicao: a.goleiro ? 'GOL' : null, grupo: null, numero: a.numero_titular_mais_usado, golsPorJogo: gols },
    secundarias: [],
    nascimento: nascimentoDoTexto(a.nascimento ?? ''),
    idadeSeFaltar:
      a.titular >= REGRAS_BASE_REAL.titularidadesDeTitular ? REGRAS_BASE_REAL.idadeEstimadaTitular : REGRAS_BASE_REAL.idadeEstimadaReserva,
    nacionalidade: null,
    nacionalidadePadrao: 'BRA',
    pe: null,
    alturaCm: null,
    numero: null,
    fonte: 'cbf',
    artigo: null,
  }
}

const meioGenericoDo = (lista: readonly JogadorWiki[]): Posicao | null => meioGenerico(lista.map((j) => posicaoDaSigla(j.pos ?? '')))

const ORDEM_POSICAO: Readonly<Record<Posicao, number>> = { GOL: 0, LAT: 1, ZAG: 2, VOL: 3, MEI: 4, ATA: 5 }

function finalizarElenco(clube: ClubeReal, rascunhos: Rascunho[]): JogadorReal[] {
  // Mesmo jogador listado duas vezes no mesmo clube: fica a 1a ocorrencia.
  const vistos = new Set<string>()
  const unicos = rascunhos.filter((r) => {
    const chave = slug(r.nome) + '|' + (r.nascimento ?? '')
    if (vistos.has(chave)) return false
    vistos.add(chave)
    return true
  })
  const posicoes = completarPosicoes(
    unicos.map((r) => r.candidato),
    clube.pais,
  )
  const ids = new Set<string>()
  const jogadores = unicos.map((r, i): JogadorReal => {
    const estimados: CampoEstimado[] = []
    if (posicoes[i].estimada) estimados.push('posicao')
    if (!r.nascimento) estimados.push('nascimento')
    if (!r.nacionalidade) estimados.push('nacionalidade')
    const base = `${clube.id}-${slug(r.nome)}`
    let id = base
    for (let n = 2; ids.has(id); n++) id = `${base}-${n}`
    ids.add(id)
    const posicao = posicoes[i].posicao
    return {
      id,
      clubeId: clube.id,
      nome: r.nome,
      nomeCompleto: r.nomeCompleto,
      posicao,
      posicoesSecundarias: r.secundarias.filter((p) => p !== posicao),
      nascimento: r.nascimento ?? nascimentoEstimado(r.idadeSeFaltar, REFERENCIA_IDADE),
      nacionalidade: r.nacionalidade ?? r.nacionalidadePadrao,
      pe: r.pe,
      alturaCm: r.alturaCm,
      numero: r.numero,
      fonte: r.fonte,
      artigo: r.artigo,
      estimados,
    }
  })
  return jogadores.sort((a, b) => ORDEM_POSICAO[a.posicao] - ORDEM_POSICAO[b.posicao] || (a.numero ?? 999) - (b.numero ?? 999))
}

// --- montagem ---------------------------------------------------------------------------------
const brasil = ler<ColetaBrasil[]>('elencos_brasileiros.json')
const estrangeiros = ler<ColetaEstrangeiro[]>('elencos_estrangeiros.json')
const cbf = new Map(ler<ColetaCbf[]>('elencos_cbf.json').map((c) => [c.clube, c]))
const fichas: Record<'pt' | 'es', Record<string, Ficha>> = { pt: ler('artigos_pt.json'), es: ler('artigos_es.json') }
const participantes = ler<Record<string, Participante[]>>('participantes.json')

const copasDoBrasil = new Map<string, Copa[]>()
for (const [lista, clubes] of Object.entries(participantes).sort(([a], [b]) => a.localeCompare(b))) {
  for (const p of clubes) {
    if (p.pais !== 'BRA') continue
    const nome = NOME_NAS_COPAS[p.nome] ?? p.nome
    copasDoBrasil.set(nome, [...(copasDoBrasil.get(nome) ?? []), COPA_DA_LISTA[lista]])
  }
}

const clubes: ClubeReal[] = []
const jogadores: JogadorReal[] = []
const siglas = new Set<string>(SIGLAS_DE_PAISES)

for (const c of brasil) {
  const sigla = SIGLAS_BRASIL[c.clube]
  if (!sigla) throw new Error(`Clube sem sigla definida: ${c.clube}`)
  if (siglas.has(sigla)) throw new Error(`Sigla repetida: ${sigla}`)
  siglas.add(sigla)
  const daCbf = cbf.get(c.clube)
  const usarCbf = daCbf !== undefined
  const clube: ClubeReal = {
    id: slug(c.clube),
    nome: c.clube,
    sigla,
    pais: 'BRA',
    uf: c.uf,
    divisao: c.serie,
    copas: copasDoBrasil.get(c.clube) ?? [],
    fonte: usarCbf ? 'CBF: escalacoes oficiais de 2026' : `Wikipedia (${c.wiki ?? 'pt'}): ${c.fonte ?? c.artigo}`,
  }
  const generico = meioGenericoDo(c.jogadores)
  const rascunhos = usarCbf
    ? daCbf.jogadores.map(rascunhoCbf)
    : c.jogadores.map((j) => rascunhoWiki(j, c.wiki ?? 'pt', fichas[c.wiki ?? 'pt'], 'BRA', generico))
  clubes.push(clube)
  jogadores.push(...finalizarElenco(clube, rascunhos.filter((r): r is Rascunho => r !== null)))
}
const nomesNasCopas = [...copasDoBrasil.keys()].filter((n) => !brasil.some((c) => c.clube === n))
if (nomesNasCopas.length) throw new Error(`Clubes das copas sem correspondencia: ${nomesNasCopas.join(', ')}`)

for (const c of estrangeiros) {
  if (c.jogadores.length === 0) continue
  const sigla = siglaAutomatica(c.clube, siglas)
  siglas.add(sigla)
  const clube: ClubeReal = {
    id: `${c.pais.toLowerCase()}-${slug(c.clube)}`,
    nome: c.clube,
    sigla,
    pais: c.pais,
    uf: null,
    divisao: null,
    copas: [...new Set(c.copas.map((x) => COPA_DA_LISTA[x]))].sort(),
    fonte: `Wikipedia (es): ${c.fonte ?? c.artigo}`,
  }
  clubes.push(clube)
  const generico = meioGenericoDo(c.jogadores)
  const rascunhos = c.jogadores.map((j) => rascunhoWiki(j, 'es', fichas.es, c.pais, generico))
  jogadores.push(...finalizarElenco(clube, rascunhos.filter((r): r is Rascunho => r !== null)))
}

const base: BaseReal = {
  versao: 1,
  coletadaEm: COLETADA_EM,
  referenciaIdade: REFERENCIA_IDADE,
  creditos: [
    'Elencos e fichas de jogadores: Wikipedia em portugues e em espanhol (pt.wikipedia.org, es.wikipedia.org), licenca Creative Commons Atribuicao-CompartilhaIgual 4.0 (CC BY-SA 4.0).',
    'Elencos dos clubes sem pagina de elenco na Wikipedia: escalacoes oficiais e paginas de atletas da Confederacao Brasileira de Futebol (www.cbf.com.br).',
    'Campos listados em "estimados" nao vieram das fontes e foram estimados pelo montador; podem ser corrigidos na administracao.',
  ],
  clubes,
  jogadores,
}

// Um clube/jogador por linha: o arquivo fica leve e as mudancas aparecem claras no GitHub.
const linhas = (itens: readonly object[]): string => itens.map((x) => JSON.stringify(x)).join(',\n')
const { clubes: _c, jogadores: _j, ...cabecalho } = base
writeFileSync(
  SAIDA,
  `${JSON.stringify(cabecalho).slice(0, -1)},\n"clubes":[\n${linhas(base.clubes)}\n],\n"jogadores":[\n${linhas(base.jogadores)}\n]}\n`,
)

// --- relatorio ----------------------------------------------------------------------------------
const porClube = new Map<string, JogadorReal[]>()
for (const j of jogadores) porClube.set(j.clubeId, [...(porClube.get(j.clubeId) ?? []), j])
const conta = (lista: JogadorReal[], campo: CampoEstimado): number => lista.filter((j) => j.estimados.includes(campo)).length
console.log(`${clubes.length} clubes, ${jogadores.length} jogadores -> ${SAIDA}`)
console.log(
  `estimados: posicao ${conta(jogadores, 'posicao')}, nascimento ${conta(jogadores, 'nascimento')}, nacionalidade ${conta(jogadores, 'nacionalidade')}`,
)
for (const c of clubes) {
  const l = porClube.get(c.id) ?? []
  const pos = (['GOL', 'LAT', 'ZAG', 'VOL', 'MEI', 'ATA'] as const).map((p) => l.filter((j) => j.posicao === p).length).join('/')
  console.log(
    `${(c.divisao ?? c.pais).padEnd(4)} ${c.sigla} ${c.nome.padEnd(28)} ${String(l.length).padStart(3)}  G/L/Z/V/M/A ${pos}  est.pos ${conta(l, 'posicao')} est.nasc ${conta(l, 'nascimento')}`,
  )
}
