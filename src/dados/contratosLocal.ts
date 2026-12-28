// Modo local dos contratos com prazo, das propostas da IA e dos avisos do sininho: as mesmas regras da
// secao 11s do banco (supabase_schema.sql), sobre o banco do navegador. Responder as propostas fica em
// mercadoAbertoLocal.ts (usa a janela e a transferencia do Mercado Aberto).
import { contratoAteNaChegada, contratosNaVirada } from '../lib/contratos'
import { propostaDaRodada, type PropostaIA } from '../lib/propostasIA'
import { reputacaoPeloOvr } from '../lib/precoJogador'
import type { Clube, Divisao, Jogador, Liga } from '../tipos/dominio'
import { gerarId } from './repositorio'

export type TipoAviso = 'contrato_saiu' | 'contrato_ficou' | 'multa' | 'troca' | 'proposta_ia' | 'jogo_por_voce'

export interface AvisoClube {
  id: string
  ligaId: string
  clubeId: string
  temporada: number
  rodada: number | null
  tipo: TipoAviso
  texto: string
  criadoEm: string
}

export interface ObservacaoLocal {
  ligaId: string
  clubeId: string
  jogadorId: string
}

/** Jogador no modo local: o clube em que o contrato foi assinado (o banco usa um gatilho). */
type JogadorComContrato = Jogador & { clubeDoContrato?: string | null }

export interface BaseContratosLocal {
  ligas: Liga[]
  clubes: Clube[]
  jogadores: Jogador[]
  propostasIA?: PropostaIA[]
  observacoes?: ObservacaoLocal[]
  avisos?: AvisoClube[]
}

/** jogadores_definir_contrato: contrato novo a cada chegada a um clube de tecnico; livre ou IA sem prazo. */
export function sincronizarContratos(base: BaseContratosLocal): void {
  const clubes = new Map(base.clubes.map((c) => [c.id, c]))
  const ligas = new Map(base.ligas.map((l) => [l.id, l]))
  for (const j of base.jogadores as JogadorComContrato[]) {
    const agora = j.clubeId ?? null
    if (j.clubeDoContrato !== undefined && j.clubeDoContrato === agora) continue
    // Trocou de clube: a proposta aberta da IA por ele perde o sentido (gatilho jogadores_propostas_ia)
    for (const p of base.propostasIA ?? []) if (p.jogadorId === j.id && p.status === 'aberta' && p.clubeId !== agora) p.status = 'cancelada'
    j.clubeDoContrato = agora
    const clube = agora ? clubes.get(agora) : undefined
    const liga = ligas.get(j.ligaId)
    j.contratoAte = clube?.donoId && liga && liga.modo !== 'copa' ? contratoAteNaChegada(liga.seed, j.id, j.idade, liga.temporadaAtual) : null
  }
}

export function avisarClube(base: BaseContratosLocal, clubeId: string, tipo: TipoAviso, texto: string): void {
  const clube = base.clubes.find((c) => c.id === clubeId)
  const liga = clube ? base.ligas.find((l) => l.id === clube.ligaId) : undefined
  if (!clube?.donoId || !liga) return
  ;(base.avisos ??= []).push({ id: gerarId(), ligaId: liga.id, clubeId, temporada: liga.temporadaAtual, rodada: liga.rodadaAtual, tipo, texto: texto.slice(0, 200), criadoEm: new Date().toISOString() })
}

/** contratos_na_virada: quem tem contrato acabando sai de graca (menos quem deixaria o elenco incompleto). */
export function contratosNaViradaLocal(base: BaseContratosLocal, liga: Liga): void {
  if (liga.modo === 'copa') return
  sincronizarContratos(base)
  for (const c of base.clubes.filter((x) => x.ligaId === liga.id && x.donoId)) {
    const elenco = base.jogadores.filter((j) => j.clubeId === c.id)
    const { saem, ficamMaisUm } = contratosNaVirada(elenco, liga.temporadaAtual)
    for (const j of elenco) {
      if (saem.includes(j.id)) {
        avisarClube(base, c.id, 'contrato_saiu', `${j.nome} saiu de graça: o contrato acabou.`)
        j.clubeId = null
      } else if (ficamMaisUm.includes(j.id)) {
        j.contratoAte = liga.temporadaAtual + 1
        avisarClube(base, c.id, 'contrato_ficou', `${j.nome} ficou mais 1 temporada: sem ele o elenco ficaria incompleto.`)
      }
    }
  }
  sincronizarContratos(base)
}

/** propostas_ia_rodada: expira as da rodada anterior e sorteia as novas (1 chance em 3 por clube). */
export function propostasIADaRodada(base: BaseContratosLocal, liga: Liga, rodada: number): void {
  const lista = (base.propostasIA ??= [])
  for (const p of lista) {
    if (p.ligaId === liga.id && p.status === 'aberta' && (p.temporada < liga.temporadaAtual || p.rodada < rodada)) p.status = 'expirada'
  }
  const series = (c: Clube): c is Clube & { divisao: Divisao } => c.divisao === 'A' || c.divisao === 'B' || c.divisao === 'C'
  const compradores = base.clubes
    .filter(series)
    .filter((c) => c.ligaId === liga.id && !c.donoId)
    .map((c) => ({ id: c.id, divisao: c.divisao, caixa: c.caixa, posicoes: base.jogadores.filter((j) => j.clubeId === c.id).map((j) => j.posicao) }))
  for (const c of base.clubes.filter(series).filter((x) => x.ligaId === liga.id && x.donoId).sort((a, b) => (a.id < b.id ? -1 : 1))) {
    if (lista.some((p) => p.clubeId === c.id && p.status === 'aberta')) continue
    const elenco = base.jogadores.filter((j) => j.clubeId === c.id)
    const sorteada = propostaDaRodada(
      liga.seed,
      liga.temporadaAtual,
      rodada,
      {
        id: c.id,
        divisao: c.divisao,
        elenco: elenco.map((j) => ({
          id: j.id,
          posicao: j.posicao,
          overall: j.overall,
          reputacao: j.reputacao ?? reputacaoPeloOvr(j.overall),
          jogosTemporada: j.jogosTemporada ?? 0,
          precoBase: j.precoBase,
          lesionado: (j.lesaoRodadas ?? 0) > 0 || (j.travaRevenda ?? 0) > 0,
          idade: j.idade,
        })),
      },
      compradores,
    )
    if (!sorteada) continue
    const j = elenco.find((x) => x.id === sorteada.jogadorId)
    const comprador = base.clubes.find((x) => x.id === sorteada.compradorId)
    if (!j || !comprador) continue
    lista.push({
      id: gerarId(),
      ligaId: liga.id,
      temporada: liga.temporadaAtual,
      rodada,
      jogadorId: j.id,
      jogadorNome: j.nome,
      posicao: j.posicao,
      overall: j.overall,
      clubeId: c.id,
      compradorId: comprador.id,
      valor: sorteada.valor,
      status: 'aberta',
      contra: null,
    })
  }
}
