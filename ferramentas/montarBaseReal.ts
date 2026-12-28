// Montador da base de clubes e jogadores REAIS (Secao 9 do CLAUDE.md).
// Junta a coleta bruta de `dados/coleta/` (Wikipedia pt/es + sumulas da CBF + patch de dados do
// Brasfoot, usado com autorizacao do autor) e grava
// `src/dados/baseReal.json`, o arquivo unico que o jogo vai usar.
// Rodar (na pasta do projeto):  node --experimental-strip-types ferramentas/montarBaseReal.ts
// Deterministico: a mesma coleta gera sempre o mesmo arquivo.

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { POSICOES, type Divisao, type Posicao } from '../src/tipos/dominio.ts'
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
  caracteristicaDoPatch,
  casarElencos,
  semAcento,
  semelhancaComPatch,
  repetidosParaRemover,
  statusDoPatchConfiavel,
  titularesPelasSumulas,
  type AtletaNasSumulas,
  PRIORIDADE_NO_CLUBE,
  type OcorrenciaJogador,
  nascimentoPelaIdadeDoPatch,
  posicaoCombinaComPatch,
  posicaoDoPatch,
  eGrupo,
  meioGenerico,
  type BaseReal,
  type Caracteristica,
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
interface JogadorPatch {
  nome: string
  idade: number | null
  posicao: string
  pe: string
  nacionalidade: string
  caracteristicas: string[]
  estrela: boolean
  destaque: boolean
  potencial: number | null
}
interface ClubePatch {
  nome: string
  cores: [string | null, string | null]
  estadio: string | null
  capacidade: number | null
  nivel: number | null
  reputacao: number | null
  jogadores: JogadorPatch[]
}
/** Quem entrou em campo nos ultimos jogos de 2026 (sumulas da CBF): juiz de qual elenco e o atual. */
interface Escalado {
  nome: string
  apelido: string
}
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
  caracteristicas: Caracteristica[]
  estrela: boolean
  destaque: boolean
  potencial: number | null
  /** Data de nascimento exata dada pela fonte (a tirada da idade do patch nao conta). */
  nascimentoExato: string | null
  /** O elenco do clube no patch do Brasfoot tem este jogador. */
  estaNoPatch: boolean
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
    caracteristicas: [],
    estrela: false,
    destaque: false,
    potencial: null,
    nascimentoExato: nascimento,
    estaNoPatch: false,
  }
}

function rascunhoCbf(a: AtletaCbf): Rascunho | null {
  const mantem = a.no_clube === true || (a.no_clube === null && a.jogos >= REGRAS_BASE_REAL.jogosMinimosSemConfirmacao)
  if (!mantem) return null
  const nome = limparNome(a.apelido || a.nome)
  const completo = limparNome(a.nome)
  const gols = a.partidas_ano ? (a.gols_ano ?? 0) / a.partidas_ano : null
  const nascimento = nascimentoDoTexto(a.nascimento ?? '')
  return {
    nome,
    nomeCompleto: completo !== nome ? completo : null,
    candidato: { posicao: a.goleiro ? 'GOL' : null, grupo: null, numero: a.numero_titular_mais_usado, golsPorJogo: gols },
    secundarias: [],
    nascimento,
    idadeSeFaltar:
      a.titular >= REGRAS_BASE_REAL.titularidadesDeTitular ? REGRAS_BASE_REAL.idadeEstimadaTitular : REGRAS_BASE_REAL.idadeEstimadaReserva,
    nacionalidade: null,
    nacionalidadePadrao: 'BRA',
    pe: null,
    alturaCm: null,
    numero: null,
    fonte: 'cbf',
    artigo: null,
    caracteristicas: [],
    estrela: false,
    destaque: a.titular >= REGRAS_BASE_REAL.titularidadesDeTitular,
    potencial: null,
    nascimentoExato: nascimento,
    estaNoPatch: false,
  }
}

// --- patch do Brasfoot --------------------------------------------------------------------------
const potencialValido = (n: number | null): number | null => (Number.isInteger(n) && n !== null && n >= 0 && n <= 10 ? n : null)

const caracteristicasDo = (p: JogadorPatch): Caracteristica[] =>
  p.caracteristicas.map(caracteristicaDoPatch).filter((c): c is Caracteristica => c !== null)

function rascunhoPatch(p: JogadorPatch, paisClube: string): Rascunho | null {
  const nome = limparNome(p.nome)
  if (nome.length < 2) return null
  const caracteristicas = caracteristicasDo(p)
  const pos = posicaoDoPatch(p.posicao, caracteristicas)
  return {
    nome,
    nomeCompleto: null,
    candidato: { posicao: pos && !eGrupo(pos) ? pos : null, grupo: pos && eGrupo(pos) ? pos : null, numero: null, golsPorJogo: null },
    secundarias: [],
    nascimento: p.idade ? nascimentoPelaIdadeDoPatch(p.idade) : null,
    idadeSeFaltar: REGRAS_BASE_REAL.idadeEstimadaPadrao,
    nacionalidade: nacionalidadeDoTexto(p.nacionalidade),
    nacionalidadePadrao: paisClube,
    pe: peDoTexto(p.pe),
    alturaCm: null,
    numero: null,
    fonte: 'patch-brasfoot',
    artigo: null,
    caracteristicas,
    estrela: p.estrela,
    destaque: p.destaque,
    potencial: potencialValido(p.potencial),
    nascimentoExato: null,
    estaNoPatch: true,
  }
}

/**
 * O mesmo jogador no patch e na Wikipedia/CBF: a ficha da Wikipedia/CBF completa o patch (nome,
 * nascimento exato, altura, pe, artigo). A posicao detalhada da Wikipedia vale quando combina com a
 * do patch; quando discorda, vale a do patch (o patch manda no elenco desde 2026-12-27).
 */
function completarComPatch(r: Rascunho, p: JogadorPatch): Rascunho {
  const caracteristicas = caracteristicasDo(p)
  const pos = posicaoDoPatch(p.posicao, caracteristicas)
  const candidato = { ...r.candidato }
  const discorda =
    pos !== null &&
    ((candidato.posicao !== null && !posicaoCombinaComPatch(candidato.posicao, pos)) ||
      (candidato.posicao === null && candidato.grupo !== null && !eGrupo(pos) && !POSICOES_DO_GRUPO[candidato.grupo].includes(pos)))
  if (discorda) {
    candidato.posicao = eGrupo(pos) ? null : pos
    candidato.grupo = eGrupo(pos) ? pos : null
  } else if (!candidato.posicao && pos) {
    if (!eGrupo(pos) && (!candidato.grupo || POSICOES_DO_GRUPO[candidato.grupo].includes(pos))) {
      candidato.posicao = pos
      candidato.grupo = null
    } else if (eGrupo(pos) && !candidato.grupo) {
      candidato.grupo = pos
    }
  }
  return {
    ...r,
    candidato,
    nascimento: r.nascimento ?? (p.idade ? nascimentoPelaIdadeDoPatch(p.idade) : null),
    nacionalidade: r.nacionalidade ?? nacionalidadeDoTexto(p.nacionalidade),
    pe: peDoTexto(p.pe) ?? r.pe, // o pe do patch manda (decisao do dono em 2026-12-28)
    caracteristicas,
    estrela: p.estrela,
    // Titular de verdade nas sumulas da CBF vale mais que a escalacao do patch
    destaque: r.fonte === 'cbf' ? r.destaque : p.destaque,
    potencial: potencialValido(p.potencial),
    estaNoPatch: true,
  }
}

/**
 * Par fraco (nota 1, so apelido parecido) so vale quando a posicao conhecida confere com a do patch,
 * ou quando o nome (5 letras ou mais) e unico nos dois elencos ("Neymar Jr" x "Neymar"). Goleiro
 * nunca casa com jogador de linha.
 */
function parConfere(r: Rascunho, p: JogadorPatch, nota: number, unico: boolean): boolean {
  const pos = posicaoDoPatch(p.posicao, caracteristicasDo(p))
  // Goleiro de um lado e jogador de linha do outro: xara, nao a mesma pessoa
  const posFonte = r.candidato.posicao ?? r.candidato.grupo
  if (pos && posFonte && (pos === 'GOL') !== (posFonte === 'GOL')) return false
  if (nota >= 2 || unico) return true
  if (!pos) return false
  if (r.candidato.posicao) return posicaoCombinaComPatch(r.candidato.posicao, pos)
  if (r.candidato.grupo) return eGrupo(pos) ? pos === r.candidato.grupo : POSICOES_DO_GRUPO[r.candidato.grupo].includes(pos)
  return false
}

/** Pares (rascunho da fonte do elenco -> jogador do patch) aceitos. */
function paresComPatch(rascunhos: readonly Rascunho[], patch: readonly JogadorPatch[]): Map<number, number> {
  const nomesPatch = patch.map((p) => p.nome)
  // Nota 1 com nome unico: so esse par tem nota acima de zero nas duas listas
  const notas = rascunhos.map((r) => nomesPatch.map((n) => semelhancaComPatch(r.nome, r.nomeCompleto, n)))
  const unico = (a: number, b: number): boolean =>
    Math.min(semAcento(rascunhos[a].nome).length, semAcento(nomesPatch[b]).length) >= 5 &&
    notas[a].filter((x) => x > 0).length === 1 &&
    notas.filter((linha) => linha[b] > 0).length === 1
  const pares = casarElencos(rascunhos, nomesPatch, semelhancaComPatch, (a, b, nota) => parConfere(rascunhos[a], patch[b], nota, unico(a, b)))
  return new Map(pares.map((x) => [x.a, x.b]))
}

/**
 * Elenco final de um clube. Fonte principal: o mega patch do Brasfoot (decisao do dono em
 * 2026-12-27: "confie nos jogadores que estao no patch"). Quem esta no patch e no elenco da
 * Wikipedia/CBF mantem o id e a ficha dela (nome, nascimento exato, altura, pe, artigo), com a
 * posicao do patch quando as duas discordam. Quem so esta na Wikipedia/CBF sai; clube sem patch
 * continua com o elenco da Wikipedia/CBF.
 */
function rascunhosDoClube(daFonte: Rascunho[], patch: ClubePatch | undefined, pais: string): { rascunhos: Rascunho[]; elencoDoPatch: boolean } {
  if (!patch) return { rascunhos: daFonte, elencoDoPatch: false }
  const pares = paresComPatch(daFonte, patch.jogadores)
  const daFontePorPatch = new Map([...pares].map(([i, k]) => [k, i]))
  const rascunhos = patch.jogadores
    .map((p, k) => {
      const i = daFontePorPatch.get(k)
      return i !== undefined ? completarComPatch(daFonte[i], p) : rascunhoPatch(p, pais)
    })
    .filter((r): r is Rascunho => r !== null)
  return { rascunhos, elencoDoPatch: true }
}

const COR = /^#[0-9a-f]{6}$/i

function dadosDoClube(patch: ClubePatch | undefined): Pick<ClubeReal, 'cores' | 'estadio' | 'nivel' | 'reputacao'> {
  if (!patch) return { cores: null, estadio: null, nivel: null, reputacao: null }
  const [c1, c2] = patch.cores
  return {
    cores: c1 && c2 && COR.test(c1) && COR.test(c2) ? { primaria: c1.toLowerCase(), secundaria: c2.toLowerCase() } : null,
    estadio: patch.estadio ? { nome: patch.estadio.trim(), capacidade: patch.capacidade } : null,
    nivel: patch.nivel,
    reputacao: patch.reputacao,
  }
}

const meioGenericoDo = (lista: readonly JogadorWiki[]): Posicao | null => meioGenerico(lista.map((j) => posicaoDaSigla(j.pos ?? '')))

const ORDEM_POSICAO: Readonly<Record<Posicao, number>> = { GOL: 0, LAT: 1, ZAG: 2, VOL: 3, MEI: 4, ATA: 5 }

/** Cada jogador montado, na mesma ordem de `jogadores`, para a regra de repetidos entre clubes. */
const ocorrencias: OcorrenciaJogador[] = []

function finalizarElenco(clube: ClubeReal, rascunhos: Rascunho[], escalados: readonly Escalado[] | undefined): JogadorReal[] {
  // Mesmo jogador listado duas vezes no mesmo clube: fica a 1a ocorrencia.
  const vistos = new Set<string>()
  const unicos = rascunhos.filter((r) => {
    const chave = slug(r.nome) + '|' + (r.nascimento ?? '')
    if (vistos.has(chave)) return false
    vistos.add(chave)
    return true
  })
  const jogouEm2026 = new Set(
    escalados
      ? casarElencos(
          unicos,
          escalados.map((e) => e.apelido || e.nome),
        )
          .filter((x) => x.nota >= 2)
          .map((x) => x.a)
      : [],
  )
  const ocorrenciaDe = new Map<string, OcorrenciaJogador>()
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
    ocorrenciaDe.set(id, {
      nome: r.nome,
      nomeCompleto: r.nomeCompleto,
      nascimentoExato: r.nascimentoExato,
      artigo: r.artigo,
      prioridade:
        (r.fonte === 'cbf' || jogouEm2026.has(i) ? PRIORIDADE_NO_CLUBE.sumulaCbf : 0) +
        (r.estaNoPatch ? PRIORIDADE_NO_CLUBE.patch : 0) +
        (r.numero !== null ? PRIORIDADE_NO_CLUBE.numero : 0),
    })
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
      caracteristicas: r.caracteristicas,
      estrela: r.estrela,
      destaque: r.destaque,
      potencial: r.potencial,
      estimados,
    }
  })
  jogadores.sort((a, b) => ORDEM_POSICAO[a.posicao] - ORDEM_POSICAO[b.posicao] || (a.numero ?? 999) - (b.numero ?? 999))
  for (const j of jogadores) ocorrencias.push(ocorrenciaDe.get(j.id) as OcorrenciaJogador)
  return jogadores
}

// --- montagem ---------------------------------------------------------------------------------
const brasil = ler<ColetaBrasil[]>('elencos_brasileiros.json')
const estrangeiros = ler<ColetaEstrangeiro[]>('elencos_estrangeiros.json')
const cbf = new Map(ler<ColetaCbf[]>('elencos_cbf.json').map((c) => [c.clube, c]))
const fichas: Record<'pt' | 'es', Record<string, Ficha>> = { pt: ler('artigos_pt.json'), es: ler('artigos_es.json') }
const participantes = ler<Record<string, Participante[]>>('participantes.json')
const patch = ler<{ clubes: Record<string, ClubePatch> }>('patch_brasfoot.json').clubes
const patchDoClube = ler<Record<string, string | null>>('patch_clubes.json')
const escalacoes = ler<Record<string, Escalado[]>>('escalacoes_2026.json')
const titularesCbf = ler<Record<string, { jogos_lidos: number; atletas: AtletaNasSumulas[] }>>('titulares_2026.json')
const estrelasDoClube = ler<Record<string, string[] | string>>('estrelas.json')
const craquesDoClube = ler<Record<string, Record<string, [number, number]> | string>>('craques.json')
// Escudos reais em pixel art (escudos_pixel.py). Chave: nome do clube (brasileiros) ou "PAIS|nome".
const escudosPixel: Record<string, string> = existsSync(`${PASTA}/escudos_pixel.json`)
  ? ler<{ escudos: Record<string, string> }>('escudos_pixel.json').escudos
  : {}
// Sem escudo da Wikipedia: o do patch convertido (escudos_pixel.py --patch; chave = arquivo do patch)
const escudosDoPatch: Record<string, string> = existsSync(`${PASTA}/escudos_patch.json`)
  ? ler<{ escudos: Record<string, string> }>('escudos_patch.json').escudos
  : {}
const escudoReal = (chave: string, id: string): ClubeReal['escudo'] => {
  const ref = patchDoClube[id]
  const pixels = escudosPixel[chave] ?? (ref ? escudosDoPatch[ref] : undefined)
  if (pixels === undefined) return null
  if (!/^[a-x.]{1024}$/.test(pixels)) throw new Error(`Escudo invalido em escudos_pixel.json: ${chave}`)
  return { versao: 2, pixels }
}

// Cidade-sede dos clubes brasileiros (Lobby e Mapa do Brasil): todo clube brasileiro precisa estar la
const sedes = ler<{ sedes: Record<string, [string, number, number]> }>('sedes_clubes.json').sedes
const sedeDo = (clube: string): ClubeReal['sede'] => {
  const s = sedes[clube]
  if (!s) throw new Error(`Clube sem cidade-sede em dados/coleta/sedes_clubes.json: ${clube}`)
  return { cidade: s[0], lat: s[1], lng: s[2] }
}

/** Clube do patch ligado a um clube da base (a tabela tem que cobrir todos os clubes). */
function clubeNoPatch(id: string): ClubePatch | undefined {
  if (!(id in patchDoClube)) throw new Error(`Clube fora de dados/coleta/patch_clubes.json: ${id}`)
  const ref = patchDoClube[id]
  if (ref && !patch[ref]) throw new Error(`Clube ${ref} nao esta em patch_brasfoot.json`)
  return ref ? patch[ref] : undefined
}
const FONTE_PATCH = 'Mega patch de dados do Brasfoot (elenco de 27/12/2026; fichas completadas pela Wikipedia e pela CBF)'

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
  const id = slug(c.clube)
  const doPatch = clubeNoPatch(id)
  const generico = meioGenericoDo(c.jogadores)
  const daFonte = usarCbf
    ? daCbf.jogadores.map(rascunhoCbf)
    : c.jogadores.map((j) => rascunhoWiki(j, c.wiki ?? 'pt', fichas[c.wiki ?? 'pt'], 'BRA', generico))
  const { rascunhos, elencoDoPatch } = rascunhosDoClube(
    daFonte.filter((r): r is Rascunho => r !== null),
    doPatch,
    'BRA',
  )
  const clube: ClubeReal = {
    id,
    nome: c.clube,
    sigla,
    pais: 'BRA',
    uf: c.uf,
    divisao: c.serie,
    copas: copasDoBrasil.get(c.clube) ?? [],
    escudo: escudoReal(c.clube, id),
    sede: sedeDo(c.clube),
    fonte: elencoDoPatch
      ? FONTE_PATCH
      : usarCbf
        ? 'CBF: escalacoes oficiais de 2026'
        : `Wikipedia (${c.wiki ?? 'pt'}): ${c.fonte ?? c.artigo}`,
    ...dadosDoClube(doPatch),
  }
  clubes.push(clube)
  jogadores.push(...finalizarElenco(clube, rascunhos, escalacoes[c.clube]))
}
const nomesNasCopas = [...copasDoBrasil.keys()].filter((n) => !brasil.some((c) => c.clube === n))
if (nomesNasCopas.length) throw new Error(`Clubes das copas sem correspondencia: ${nomesNasCopas.join(', ')}`)

for (const c of estrangeiros) {
  if (c.jogadores.length === 0) continue
  const sigla = siglaAutomatica(c.clube, siglas)
  siglas.add(sigla)
  const id = `${c.pais.toLowerCase()}-${slug(c.clube)}`
  const doPatch = clubeNoPatch(id)
  const generico = meioGenericoDo(c.jogadores)
  const daFonte = c.jogadores.map((j) => rascunhoWiki(j, 'es', fichas.es, c.pais, generico)).filter((r): r is Rascunho => r !== null)
  const { rascunhos, elencoDoPatch } = rascunhosDoClube(daFonte, doPatch, c.pais)
  const clube: ClubeReal = {
    id,
    nome: c.clube,
    sigla,
    pais: c.pais,
    uf: null,
    divisao: null,
    copas: [...new Set(c.copas.map((x) => COPA_DA_LISTA[x]))].sort(),
    fonte: elencoDoPatch ? FONTE_PATCH : `Wikipedia (es): ${c.fonte ?? c.artigo}`,
    escudo: escudoReal(`${c.pais}|${c.clube}`, id),
    sede: null,
    ...dadosDoClube(doPatch),
  }
  clubes.push(clube)
  jogadores.push(...finalizarElenco(clube, rascunhos, undefined))
}

// A mesma pessoa em dois clubes (pagina velha ou emprestimo): fica so no clube mais confiavel.
const repetidos = repetidosParaRemover(ocorrencias)
const nomeDoClube = new Map(clubes.map((c) => [c.id, c.nome]))
const removidos = jogadores.filter((_, i) => repetidos.has(i)).map((j) => `${j.nome} (${nomeDoClube.get(j.clubeId)})`)
const semRepetidos = jogadores.filter((_, i) => !repetidos.has(i))
jogadores.length = 0
jogadores.push(...semRepetidos)

// Titulares ("destaque") e estrelas. Clubes brasileiros: as sumulas da CBF de 2026 decidem. Os
// outros: o "Status" do patch, so quando marca uma quantidade plausivel. Estrela (lista revisada
// pelo dono) tambem e titular.
const clubesSemTitulares: string[] = []
for (const [chave, nomes] of Object.entries(estrelasDoClube)) {
  if (chave.startsWith('_')) continue
  if (!clubes.some((c) => c.id === chave)) throw new Error(`estrelas.json: clube inexistente ${chave}`)
  for (const nome of nomes) {
    if (!jogadores.some((j) => j.clubeId === chave && j.nome === nome)) throw new Error(`estrelas.json: ${nome} nao esta no elenco de ${chave}`)
  }
}
for (const clube of clubes) {
  const indices = jogadores.flatMap((j, i) => (j.clubeId === clube.id ? [i] : []))
  const doClube = indices.map((i) => jogadores[i])
  const cbfDoClube = titularesCbf[clube.nome]
  let titulares: Set<number>
  if (clube.pais === 'BRA' && cbfDoClube && cbfDoClube.jogos_lidos >= REGRAS_BASE_REAL.jogosMinimosParaTitulares) {
    titulares = titularesPelasSumulas(doClube, cbfDoClube.atletas, cbfDoClube.jogos_lidos)
  } else {
    const marcados = doClube.flatMap((j, k) => (j.destaque ? [k] : []))
    titulares = new Set(statusDoPatchConfiavel(marcados.length) ? marcados : [])
  }
  if (titulares.size === 0) clubesSemTitulares.push(clube.nome)
  const estrelas = new Set(estrelasDoClube[clube.id] ?? [])
  doClube.forEach((j, k) => {
    const estrela = estrelas.has(j.nome)
    jogadores[indices[k]] = { ...j, estrela, destaque: estrela || titulares.has(k) }
  })
}

// Craques (Forca v2): OVR justo e reputacao feitos a mao. Clube ou nome que nao existe reprova.
for (const [chave, lista] of Object.entries(craquesDoClube)) {
  if (chave.startsWith('_') || typeof lista === 'string') continue
  if (!clubes.some((c) => c.id === chave)) throw new Error(`craques.json: clube inexistente ${chave}`)
  for (const [nome, [ovrJusto, reputacao]] of Object.entries(lista)) {
    const doClube = jogadores.flatMap((j, i) => (j.clubeId === chave && j.nome === nome ? [i] : []))
    if (doClube.length !== 1) throw new Error(`craques.json: ${nome} ${doClube.length ? 'repetido' : 'nao esta'} no elenco de ${chave}`)
    if (!Number.isInteger(ovrJusto) || ovrJusto < 40 || ovrJusto > 94) throw new Error(`craques.json: OVR invalido ${nome} (${chave})`)
    if (!Number.isInteger(reputacao) || reputacao < 1 || reputacao > 5) throw new Error(`craques.json: reputacao invalida ${nome} (${chave})`)
    jogadores[doClube[0]] = { ...jogadores[doClube[0]], craque: { ovr: ovrJusto, reputacao } }
  }
}

// Correcoes manuais (dados/coleta/correcoes.json): o que as fontes trouxeram errado. Aplicadas por
// ultimo; id que nao existe reprova a montagem (correcao velha nunca fica esquecida no arquivo).
const correcoes = ler<{ posicao: Record<string, Posicao> }>('correcoes.json')
for (const [id, posicao] of Object.entries(correcoes.posicao).sort(([a], [b]) => a.localeCompare(b))) {
  const i = jogadores.findIndex((j) => j.id === id)
  if (i < 0) throw new Error(`correcoes.json: jogador inexistente ${id}`)
  if (!POSICOES.includes(posicao)) throw new Error(`correcoes.json: posicao invalida ${posicao} (${id})`)
  const j = jogadores[i]
  jogadores[i] = {
    ...j,
    posicao,
    posicoesSecundarias: j.posicoesSecundarias.filter((p) => p !== posicao),
    estimados: j.estimados.filter((e) => e !== 'posicao'),
  }
}

const base: BaseReal = {
  versao: 1,
  coletadaEm: COLETADA_EM,
  referenciaIdade: REFERENCIA_IDADE,
  creditos: [
    'Fichas de jogadores (nome completo, nascimento, altura, pe, posicao detalhada) e elencos dos clubes fora do patch: Wikipedia em portugues e em espanhol (pt.wikipedia.org, es.wikipedia.org), licenca Creative Commons Atribuicao-CompartilhaIgual 4.0 (CC BY-SA 4.0).',
    'Elencos dos clubes sem pagina de elenco na Wikipedia: escalacoes oficiais e paginas de atletas da Confederacao Brasileira de Futebol (www.cbf.com.br).',
    'Elencos (quem joga em cada clube), posicao, idade, caracteristicas e titulares dos jogadores; cores, estadio, nivel e reputacao dos clubes: mega patch de dados do Brasfoot feito por fa (yzpeedro.github.io/brassfoot-patch), usado com autorizacao do autor (elencos de 27/12/2026).',
    'Escudos dos clubes: versoes em pixel art 32x32 geradas pelo jogo a partir dos arquivos de escudo da Wikipedia e do Wikimedia Commons (as marcas pertencem aos clubes; uso privado e nao comercial entre amigos).',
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
console.log(
  `com pe: ${jogadores.filter((j) => j.pe).length}, com caracteristicas: ${jogadores.filter((j) => j.caracteristicas.length).length}, ` +
    `elencos do patch: ${clubes.filter((c) => c.fonte === FONTE_PATCH).map((c) => c.nome).join(', ') || 'nenhum'}`,
)
console.log(`titulares: ${jogadores.filter((j) => j.destaque).length}, estrelas: ${jogadores.filter((j) => j.estrela).length}, craques: ${jogadores.filter((j) => j.craque).length}, clubes sem titulares definidos: ${clubesSemTitulares.join(', ') || 'nenhum'}`)
console.log(`repetidos em outro clube (removidos ${removidos.length}): ${removidos.join(', ') || 'nenhum'}`)
for (const c of clubes) {
  const l = porClube.get(c.id) ?? []
  const pos = (['GOL', 'LAT', 'ZAG', 'VOL', 'MEI', 'ATA'] as const).map((p) => l.filter((j) => j.posicao === p).length).join('/')
  console.log(
    `${(c.divisao ?? c.pais).padEnd(4)} ${c.sigla} ${c.nome.padEnd(28)} ${String(l.length).padStart(3)}  G/L/Z/V/M/A ${pos}  est.pos ${conta(l, 'posicao')} est.nasc ${conta(l, 'nascimento')}`,
  )
}
