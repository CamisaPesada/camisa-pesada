// Classificacao e artilharia calculadas a partir dos jogos encerrados (a tabela nunca e gravada a
// mao: e sempre refeita dos placares, entao nao tem como ficar diferente dos jogos).
// Criterios de desempate da CBF: pontos, vitorias, saldo de gols, gols marcados, confronto direto
// (so entre 2 clubes empatados em tudo) e, por fim, a ordem alfabetica (no lugar do sorteio).

export type ResultadoLetra = 'V' | 'E' | 'D'

export interface PlacarDoJogo {
  rodada: number
  mandanteId: string
  visitanteId: string
  golsMandante: number
  golsVisitante: number
}

export interface LinhaClassificacao {
  clubeId: string
  pontos: number
  jogos: number
  vitorias: number
  empates: number
  derrotas: number
  golsPro: number
  golsContra: number
  saldo: number
  /** 0 a 100 (pontos ganhos sobre os possiveis). */
  aproveitamento: number
  /** Ultimos 5 resultados, do mais antigo para o mais recente. */
  ultimos: ResultadoLetra[]
}

export const PONTOS_VITORIA = 3
export const PONTOS_EMPATE = 1
export const JOGOS_NA_FORMA = 5

function linhaVazia(clubeId: string): LinhaClassificacao {
  return { clubeId, pontos: 0, jogos: 0, vitorias: 0, empates: 0, derrotas: 0, golsPro: 0, golsContra: 0, saldo: 0, aproveitamento: 0, ultimos: [] }
}

function somar(l: LinhaClassificacao, pro: number, contra: number): void {
  l.jogos++
  l.golsPro += pro
  l.golsContra += contra
  l.saldo = l.golsPro - l.golsContra
  const r: ResultadoLetra = pro > contra ? 'V' : pro === contra ? 'E' : 'D'
  if (r === 'V') {
    l.vitorias++
    l.pontos += PONTOS_VITORIA
  } else if (r === 'E') {
    l.empates++
    l.pontos += PONTOS_EMPATE
  } else l.derrotas++
  l.ultimos = [...l.ultimos, r].slice(-JOGOS_NA_FORMA)
  l.aproveitamento = Math.round((l.pontos / (l.jogos * PONTOS_VITORIA)) * 100)
}

/** Pontos de `a` nos jogos contra `b` (confronto direto). */
function pontosNoConfronto(a: string, b: string, jogos: readonly PlacarDoJogo[]): number {
  let p = 0
  for (const j of jogos) {
    const pro = j.mandanteId === a && j.visitanteId === b ? j.golsMandante : j.mandanteId === b && j.visitanteId === a ? j.golsVisitante : null
    if (pro === null) continue
    const contra = j.mandanteId === a ? j.golsVisitante : j.golsMandante
    p += pro > contra ? PONTOS_VITORIA : pro === contra ? PONTOS_EMPATE : 0
  }
  return p
}

const mesmosNumeros = (x: LinhaClassificacao, y: LinhaClassificacao) =>
  x.pontos === y.pontos && x.vitorias === y.vitorias && x.saldo === y.saldo && x.golsPro === y.golsPro

/**
 * Tabela de uma divisao. `clubeIds` sao todos os clubes (quem ainda nao jogou aparece com zero);
 * jogos de clubes de fora da lista sao ignorados. `nome` desempata por ultimo.
 */
export function classificar(clubeIds: readonly string[], jogos: readonly PlacarDoJogo[], nome: (id: string) => string): LinhaClassificacao[] {
  const linhas = new Map(clubeIds.map((id) => [id, linhaVazia(id)]))
  const validos = jogos.filter((j) => linhas.has(j.mandanteId) && linhas.has(j.visitanteId)).sort((a, b) => a.rodada - b.rodada)
  for (const j of validos) {
    somar(linhas.get(j.mandanteId)!, j.golsMandante, j.golsVisitante)
    somar(linhas.get(j.visitanteId)!, j.golsVisitante, j.golsMandante)
  }
  const lista = [...linhas.values()]
  // Quantos estao empatados em tudo com cada um (o confronto direto so vale entre 2)
  const empatados = (l: LinhaClassificacao) => lista.filter((x) => mesmosNumeros(x, l)).length
  return lista.sort(
    (a, b) =>
      b.pontos - a.pontos ||
      b.vitorias - a.vitorias ||
      b.saldo - a.saldo ||
      b.golsPro - a.golsPro ||
      (empatados(a) === 2 ? pontosNoConfronto(b.clubeId, a.clubeId, validos) - pontosNoConfronto(a.clubeId, b.clubeId, validos) : 0) ||
      nome(a.clubeId).localeCompare(nome(b.clubeId), 'pt-BR'),
  )
}

// ---------------------------------------------------------------- artilharia

/** Gol guardado no jogo encerrado (o mesmo formato para IA x IA e para o jogo ao vivo). */
export interface GolRegistrado {
  minuto: number
  /** 0 = mandante, 1 = visitante. */
  time: 0 | 1
  jogadorId: string
  nome: string
  assistenciaId: string | null
}

export interface JogoComGols {
  mandanteId: string
  visitanteId: string
  gols: readonly GolRegistrado[]
}

export interface Artilheiro {
  jogadorId: string
  nome: string
  clubeId: string
  gols: number
}

/** Artilheiros da temporada (mais gols primeiro; empate pelo nome). */
export function artilharia(jogos: readonly JogoComGols[], limite = 10): Artilheiro[] {
  const porJogador = new Map<string, Artilheiro>()
  for (const j of jogos) {
    for (const g of j.gols) {
      const clubeId = g.time === 0 ? j.mandanteId : j.visitanteId
      const atual = porJogador.get(g.jogadorId) ?? { jogadorId: g.jogadorId, nome: g.nome, clubeId, gols: 0 }
      atual.gols++
      atual.clubeId = clubeId
      porJogador.set(g.jogadorId, atual)
    }
  }
  return [...porJogador.values()].sort((a, b) => b.gols - a.gols || a.nome.localeCompare(b.nome, 'pt-BR')).slice(0, limite)
}

/** Le a lista de gols guardada no banco; qualquer item estranho e ignorado (Regra R3). */
export function lerGols(valor: unknown): GolRegistrado[] {
  if (!Array.isArray(valor)) return []
  return valor.flatMap((g: unknown) => {
    const o = (typeof g === 'object' && g !== null ? g : {}) as Record<string, unknown>
    if (typeof o.jogadorId !== 'string' || typeof o.nome !== 'string' || (o.time !== 0 && o.time !== 1)) return []
    const minuto = typeof o.minuto === 'number' && Number.isFinite(o.minuto) ? Math.round(o.minuto) : 0
    return [{ minuto, time: o.time, jogadorId: o.jogadorId, nome: o.nome.slice(0, 60), assistenciaId: typeof o.assistenciaId === 'string' ? o.assistenciaId : null }]
  })
}
