// Base de clubes e jogadores REAIS (Secao 9 do CLAUDE.md): tipos e regras puras usadas pelo
// montador `ferramentas/montarBaseReal.ts`, que junta a coleta bruta de `dados/coleta/`
// (Wikipedia em portugues e espanhol + sumulas da CBF + patch de dados do Brasfoot, com
// autorizacao do autor) num arquivo unico do jogo.
// Nada aqui sorteia nada: o mesmo material coletado gera sempre a mesma base (Regra R2).
// Este arquivo nao importa codigo em tempo de execucao (so tipos), para rodar tambem no Node.

import type { Divisao, Escudo, Posicao } from '../tipos/dominio.ts'

export type Pe = 'direito' | 'esquerdo' | 'ambos'
export type FonteJogador = 'wikipedia-pt' | 'wikipedia-es' | 'cbf' | 'patch-brasfoot'
export type Copa = 'libertadores' | 'sul-americana'
/** Campos que nao vieram da fonte e foram estimados (o admin pode corrigir depois). */
export type CampoEstimado = 'posicao' | 'nascimento' | 'nacionalidade'

/** Pontos fortes no estilo Brasfoot (2 por jogador no patch). */
export const CARACTERISTICAS = [
  'colocacao', 'defesa-penalti', 'reflexo', 'saida-gol', 'armacao', 'cabeceio', 'cruzamento',
  'desarme', 'drible', 'finalizacao', 'marcacao', 'passe', 'resistencia', 'velocidade',
] as const
export type Caracteristica = (typeof CARACTERISTICAS)[number]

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
  /** Cores do clube (#rrggbb) para escudo e uniforme em pixel art; null se a fonte nao trouxer. */
  cores: { primaria: string; secundaria: string } | null
  estadio: { nome: string; capacidade: number | null } | null
  /** Forca do clube na escala do patch (1 a 20). */
  nivel: number | null
  /** Tamanho/fama do clube na escala do patch (0 a 5). */
  reputacao: number | null
  /** Escudo real em pixel art 32x32 (convertido do arquivo da Wikipedia); null se nao houver. */
  escudo: Escudo | null
  /** Cidade-sede e coordenadas (clubes brasileiros: Lobby e Mapa do Brasil); null nos estrangeiros. */
  sede: { cidade: string; lat: number; lng: number } | null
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
  /** Pontos fortes (patch do Brasfoot); vazio se o jogador nao estiver no patch. */
  caracteristicas: Caracteristica[]
  /** Craque marcado como "estrela" no patch. */
  estrela: boolean
  /**
   * Titular (entra na forca inicial como "destaque"): no patch e a escalacao titular do autor
   * (campo "Status", 11 por clube); nos elencos da CBF, quem foi titular de verdade em 2026.
   */
  destaque: boolean
  /** Potencial de 0 a 10 (patch: "Hash"); null se o jogador nao estiver no patch. */
  potencial: number | null
  /**
   * Lista de craques feita a mao (dados/coleta/craques.json, Forca v2 de 2026-12-27): OVR justo e
   * reputacao (1 a 5 estrelas). Fora da lista o campo nao existe e a reputacao vem do OVR.
   */
  craque?: { ovr: number; reputacao: number }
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
  /** Titular ("destaque") pela CBF: entrou jogando em pelo menos esta fracao dos ultimos jogos lidos. */
  fracaoDeTitular: 0.45,
  /** Jogos lidos minimos nas sumulas para a CBF decidir os titulares do clube. */
  jogosMinimosParaTitulares: 8,
  /** O "Status" do patch so vale como time titular quando marca uma quantidade plausivel no clube. */
  titularesPlausiveisNoPatch: { minimo: 9, maximo: 14 },
  /** Jogos minimos (nos ultimos 15) para manter um atleta da CBF cujo clube atual nao foi confirmado. */
  jogosMinimosSemConfirmacao: 3,
  /** Ano a que se referem as idades do patch (temporada em que o patch foi feito). */
  anoDasIdadesDoPatch: 2026,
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
// Patch de dados do Brasfoot

const CARACTERISTICA_DO_PATCH: Readonly<Record<string, Caracteristica>> = {
  colocacao: 'colocacao', 'defesa penalty': 'defesa-penalti', reflexo: 'reflexo', 'saida gol': 'saida-gol',
  armacao: 'armacao', cabeceio: 'cabeceio', cruzamento: 'cruzamento', desarme: 'desarme', drible: 'drible',
  finalizacao: 'finalizacao', marcacao: 'marcacao', passe: 'passe', resistencia: 'resistencia', velocidade: 'velocidade',
}

/** "Saída Gol" -> 'saida-gol'; null se nao for uma das 14 caracteristicas. */
export function caracteristicaDoPatch(texto: string): Caracteristica | null {
  return CARACTERISTICA_DO_PATCH[semAcento(texto).trim()] ?? null
}

/**
 * Posicao a partir da posicao do patch (Goleiro, Lateral, Zagueiro, Meia, Atacante). O patch nao
 * separa volante de meia: as caracteristicas decidem quando sao claras (desarme/marcacao = volante;
 * armacao/drible/finalizacao = meia); senao fica o grupo MED para o equilibrio do elenco.
 */
export function posicaoDoPatch(posicao: string, caracteristicas: readonly Caracteristica[]): Posicao | GrupoPosicao | null {
  const mapa: Record<string, Posicao> = { goleiro: 'GOL', lateral: 'LAT', zagueiro: 'ZAG', atacante: 'ATA' }
  const p = semAcento(posicao).trim()
  if (mapa[p]) return mapa[p]
  if (p !== 'meia') return null
  if (caracteristicas.some((c) => c === 'desarme' || c === 'marcacao')) return 'VOL'
  if (caracteristicas.some((c) => c === 'armacao' || c === 'drible' || c === 'finalizacao')) return 'MEI'
  return 'MED'
}

/** Posicao exata e compativel com a do patch? (Meia do patch serve para VOL e MEI.) */
export function posicaoCombinaComPatch(posicao: Posicao, doPatch: Posicao | GrupoPosicao): boolean {
  if (posicao === doPatch) return true
  if (doPatch === 'MED' || doPatch === 'VOL' || doPatch === 'MEI') return posicao === 'VOL' || posicao === 'MEI'
  return false
}

/**
 * Nota de 0 a 3 de que dois nomes sao o mesmo jogador (fontes escrevem diferente:
 * "De Arrascaeta" x "Giorgian de Arrascaeta", "Rossi" x "Agustin Rossi").
 * 3 = mesmo nome; 2 = sobrenome e inicial (ou nome do patch contido no nome completo);
 * 1 = so um apelido parecido (fraco: so vale com a posicao conferindo); 0 = diferentes.
 */
export function semelhancaDeNome(nome: string, nomeCompleto: string | null, outro: string): number {
  const norm = (t: string): string[] => semAcento(t).split(/[^a-z0-9]+/).filter(Boolean)
  const o = norm(outro)
  if (o.length === 0) return 0
  const n = norm(nome)
  const c = norm(nomeCompleto ?? '')
  const igual = (a: string[]): boolean => a.length > 0 && a.join(' ') === o.join(' ')
  if (igual(n) || igual(c)) return 3
  const todos = new Set([...n, ...c])
  if (o.length >= 2 && o.every((t) => todos.has(t))) return 2
  if (n.length >= 2 && o.length >= 2 && n[n.length - 1] === o[o.length - 1] && n[0][0] === o[0][0]) return 2
  if (n.length === 1 && n[0].length >= 5 && o.includes(n[0])) return 1
  if (o.length === 1 && o[0].length >= 5 && n.includes(o[0])) return 1
  return 0
}

/**
 * Pares (indice em `a`, indice em `b`, nota) do mesmo jogador em duas listas do mesmo clube, um
 * para um, das notas mais altas para as mais baixas. Deterministico (empates pela ordem das listas).
 * `aceitar` descarta um candidato antes da escolha (um par recusado nao toma o lugar de outro).
 */
export function casarElencos(
  a: readonly { nome: string; nomeCompleto: string | null }[],
  b: readonly string[],
  notaDe: (nome: string, nomeCompleto: string | null, outro: string) => number = semelhancaDeNome,
  aceitar: (a: number, b: number, nota: number) => boolean = () => true,
): { a: number; b: number; nota: number }[] {
  const candidatos: { a: number; b: number; nota: number }[] = []
  a.forEach((x, i) =>
    b.forEach((y, k) => {
      const nota = notaDe(x.nome, x.nomeCompleto, y)
      if (nota > 0 && aceitar(i, k, nota)) candidatos.push({ a: i, b: k, nota })
    }),
  )
  candidatos.sort((x, y) => y.nota - x.nota || x.a - y.a || x.b - y.b)
  const usadosA = new Set<number>()
  const usadosB = new Set<number>()
  const pares: { a: number; b: number; nota: number }[] = []
  for (const c of candidatos) {
    if (usadosA.has(c.a) || usadosB.has(c.b)) continue
    usadosA.add(c.a)
    usadosB.add(c.b)
    pares.push(c)
  }
  return pares.sort((x, y) => x.a - y.a)
}

/** Grafia comparavel: sem acento e sem as trocas comuns entre fontes (Jonatan/Jonathan, Gomez/Gomes). */
function grafiaComparavel(texto: string): string {
  return semAcento(texto)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/th/g, 't')
    .replace(/sch/g, 'sh')
    .replace(/ct([aeiou])/g, 't$1')
    .replace(/ph/g, 'f')
    .replace(/y/g, 'i')
    .replace(/z/g, 's')
    .replace(/w/g, 'v')
    .replace(/k/g, 'c')
    .replace(/([a-z])\1+/g, '$1')
}

/**
 * Nota do mesmo jogador entre o elenco da Wikipedia/CBF e o do patch, que agora manda no elenco
 * (decisao do dono em 2026-12-27): alem de `semelhancaDeNome`, vale a grafia parecida (nota 2:
 * "Felipe Jonatan" x "Felipe Jonathan") e o apelido curto que e o primeiro nome do outro (nota 1, so
 * com a posicao conferindo: "Ruan" x "Ruan Tressoldi", "Kadu" x "Kadu Santos").
 */
export function semelhancaComPatch(nome: string, nomeCompleto: string | null, outro: string): number {
  const nota = semelhancaDeNome(nome, nomeCompleto, outro)
  if (nota >= 2) return nota
  const o = grafiaComparavel(outro)
  if (o.includes(' ') && (grafiaComparavel(nome) === o || (nomeCompleto !== null && grafiaComparavel(nomeCompleto) === o))) return 2
  if (nota === 1) return 1
  const n = grafiaComparavel(nome).split(' ')
  const os = o.split(' ')
  const curtoPrimeiro = (curto: string[], longo: string[]): boolean => curto.length === 1 && curto[0].length >= 3 && longo.length >= 2 && longo[0] === curto[0]
  return curtoPrimeiro(n, os) || curtoPrimeiro(os, n) ? 1 : 0
}

/** Nascimento aproximado (1o de julho) de quem tinha `idade` anos no ano das idades do patch. */
export function nascimentoPelaIdadeDoPatch(idade: number): string | null {
  if (!Number.isInteger(idade) || idade < 15 || idade > 48) return null
  return `${REGRAS_BASE_REAL.anoDasIdadesDoPatch - idade}-07-01`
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
  [/marrocos|marruecos|marroqui/, 'MAR'], [/arabia saudita/, 'KSA'], [/guine-bissau|guinea-bisau/, 'GNB'], [/guine|guinea/, 'GUI'],
  [/porto rico|puerto rico/, 'PUR'], [/malasia/, 'MAS'], [/holanda|paises baixos|paises bajos|neerland/, 'NED'],
  [/inglaterra|ingles/, 'ENG'], [/siria/, 'SYR'], [/hong kong/, 'HKG'], [/belgica|belga/, 'BEL'], [/croacia|croata/, 'CRO'],
  [/dinamarca|dinamarques/, 'DEN'], [/suecia|sueco/, 'SWE'], [/senegal/, 'SEN'], [/haiti/, 'HAI'], [/palestin/, 'PLE'],
  [/guatemal/, 'GUA'],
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

/** Um jogador da base, visto pela regra de repetidos (a mesma pessoa listada em dois clubes). */
export interface OcorrenciaJogador {
  nome: string
  nomeCompleto: string | null
  /** So entra na comparacao a data exata (a tirada da idade do patch pode coincidir entre pessoas diferentes). */
  nascimentoExato: string | null
  artigo: string | null
  /** Quanto maior, mais certeza de que o jogador esta neste clube hoje (ver `PRIORIDADE_NO_CLUBE`). */
  prioridade: number
}

/** Pesos da certeza de que o jogador esta no clube (somados). */
export const PRIORIDADE_NO_CLUBE = {
  /** Jogou pelo clube nas sumulas da CBF de 2026 (ou o elenco veio da propria CBF). */
  sumulaCbf: 4,
  /** O elenco do clube no patch do Brasfoot tem o jogador. */
  patch: 2,
  /** A fonte deu numero de camisa (emprestados costumam vir listados sem numero). */
  numero: 1,
} as const

/** Mesma pessoa: mesma data exata de nascimento e mesmo artigo ou nomes que batem com nota >= 2. */
export function mesmaPessoa(a: OcorrenciaJogador, b: OcorrenciaJogador): boolean {
  if (!a.nascimentoExato || a.nascimentoExato !== b.nascimentoExato) return false
  if (a.artigo && a.artigo === b.artigo) return true
  const nota = (x: OcorrenciaJogador, y: OcorrenciaJogador): number =>
    Math.max(semelhancaDeNome(x.nome, x.nomeCompleto, y.nome), semelhancaDeNome(x.nome, x.nomeCompleto, y.nomeCompleto ?? ''))
  return Math.max(nota(a, b), nota(b, a)) >= 2
}

/**
 * Indices a remover para que cada pessoa fique em um clube so (paginas velhas e emprestimos fazem o
 * mesmo jogador aparecer em dois elencos). Fica a ocorrencia de maior prioridade; no empate, a
 * primeira da lista. Deterministico.
 */
export function repetidosParaRemover(lista: readonly OcorrenciaJogador[]): Set<number> {
  const porData = new Map<string, number[]>()
  lista.forEach((o, i) => {
    if (!o.nascimentoExato) return
    porData.set(o.nascimentoExato, [...(porData.get(o.nascimentoExato) ?? []), i])
  })
  const remover = new Set<number>()
  for (const indices of porData.values()) {
    if (indices.length < 2) continue
    // Grupos da mesma pessoa (uniao transitiva, na ordem da lista).
    const grupo = new Map<number, number>(indices.map((i) => [i, i]))
    const raiz = (i: number): number => {
      let r = i
      while (grupo.get(r) !== r) r = grupo.get(r) as number
      return r
    }
    for (let x = 0; x < indices.length; x++)
      for (let y = x + 1; y < indices.length; y++) {
        const [i, k] = [indices[x], indices[y]]
        if (mesmaPessoa(lista[i], lista[k])) {
          const [ri, rk] = [raiz(i), raiz(k)]
          if (ri !== rk) grupo.set(Math.max(ri, rk), Math.min(ri, rk))
        }
      }
    const membros = new Map<number, number[]>()
    for (const i of indices) membros.set(raiz(i), [...(membros.get(raiz(i)) ?? []), i])
    for (const m of membros.values()) {
      if (m.length < 2) continue
      const fica = m.reduce((melhor, i) => (lista[i].prioridade > lista[melhor].prioridade ? i : melhor), m[0])
      for (const i of m) if (i !== fica) remover.add(i)
    }
  }
  return remover
}

/** Um atleta nas sumulas da CBF, com quantas vezes entrou jogando (dados/coleta/titulares_2026.json). */
export interface AtletaNasSumulas {
  nome: string
  apelido: string
  titular: number
}

/**
 * Indices dos jogadores do clube que sao titulares pelas sumulas: entraram jogando em pelo menos
 * `fracaoDeTitular` dos jogos lidos. Casa primeiro pelo apelido e depois pelo nome completo (nota 2+).
 */
export function titularesPelasSumulas(
  jogadores: readonly { nome: string; nomeCompleto: string | null }[],
  atletas: readonly AtletaNasSumulas[],
  jogosLidos: number,
): Set<number> {
  const minimo = Math.ceil(jogosLidos * REGRAS_BASE_REAL.fracaoDeTitular)
  const titulares = atletas.filter((a) => a.titular >= minimo)
  const achados = new Set<number>()
  const usados = new Set<number>()
  for (const nomeDo of [(a: AtletaNasSumulas) => a.apelido || a.nome, (a: AtletaNasSumulas) => a.nome]) {
    const restantes = titulares.map((a, k) => ({ a, k })).filter((x) => !usados.has(x.k))
    const livres = jogadores.map((j, i) => ({ j, i })).filter((x) => !achados.has(x.i))
    for (const par of casarElencos(
      livres.map((x) => x.j),
      restantes.map((x) => nomeDo(x.a)),
    )) {
      if (par.nota < 2) continue
      achados.add(livres[par.a].i)
      usados.add(restantes[par.b].k)
    }
  }
  return achados
}

/** O "Status" do patch so diz o time titular quando o clube tem uma quantidade plausivel marcada. */
export function statusDoPatchConfiavel(marcados: number): boolean {
  const { minimo, maximo } = REGRAS_BASE_REAL.titularesPlausiveisNoPatch
  return marcados >= minimo && marcados <= maximo
}
