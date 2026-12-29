// Copas da Carreira no MODO LOCAL de teste: espelha copas_iniciar_temporada, copas_classificados,
// copas_materializar, copas_proxima_etapa, copas_criar_mundial, copas_avancar e copas_financas_rodada
// do supabase_schema.sql (mesmas regras, com as funcoes puras de lib/competicoes.ts), sobre o banco do
// navegador. Le a tabela mundial ja carregada (mundoLocal.ts); sem ela, a liga joga so as Series.
import {
  brasileirosNasCopas,
  campoNeutro,
  COMPETICOES,
  convidadosDoMundial,
  ehClubeDaLiga,
  ehCompeticaoCopa,
  estrangeirosDasCopas,
  FAIXA_DA_COPA,
  jogoDaRecopa,
  jogosDaPrimeiraFaseCB,
  jogosDasQuartasDoMundial,
  jogosDaProximaEtapa,
  jogosDosGruposContinentais,
  podioDaCompeticao,
  rodadaDaCopa,
  serieDoClube,
  sortearGruposContinentais,
  type ClubeDeFora,
} from '../lib/competicoes'
import { perdedorJogoUnico, vencedorJogoUnico } from '../lib/copa'
import { contasDaRodadaDeCopa, daCompeticao, organizacaoPagaAViagem, premioDaCopa, sobraDaIANaCopa } from '../lib/financasCopa'
import { caixaDaIAComSobra, folhaSalarial } from '../lib/financas'
import { fatorVitrine, momentoDoJogador, precificar } from '../lib/precoJogador'
import { tabelaPontosCorridos, type JogoDeFase } from '../lib/temporada/fases'
import { custosDoPreJogo, distanciaKm, saoRivais } from '../lib/temporada/preJogo'
import type { Clube, CompeticaoCopa, Jogador, Liga, Partida } from '../tipos/dominio'
import { mundoLocal, type MundoLocal } from './mundoLocal'
import { gerarId } from './repositorio'
import type { BaseTemporadaLocal } from './temporadaLocal'

/** Idade maxima de quem vem de fora (quem passaria dos 36 ja se aposentou la). */
const IDADE_MAXIMA_DE_FORA = 36
/** Clube de fora que minguou volta a ter pelo menos este elenco quando joga de novo. */
const ELENCO_DE_FORA = 18

const clubesDaLiga = (base: BaseTemporadaLocal, liga: Liga) => base.clubes.filter((c) => c.ligaId === liga.id)
const jogosDa = (base: BaseTemporadaLocal, liga: Liga, temporada: number) => (base.partidas ?? []).filter((p) => p.ligaId === liga.id && p.temporada === temporada)

/** Forca do clube em decimos: a media dos 11 melhores OVR x 10 (copas_forca). */
export function forcaDoClubeLocal(base: BaseTemporadaLocal, clubeId: string): number {
  const top = base.jogadores
    .filter((j) => j.clubeId === clubeId)
    .map((j) => j.overall)
    .sort((a, b) => b - a)
    .slice(0, 11)
  return top.length === 0 ? 0 : Math.round((top.reduce((a, b) => a + b, 0) * 10) / 11)
}

function paisDoClube(mundo: MundoLocal, c: Clube): string {
  if (c.divisao !== 'X') return 'BRA'
  return mundo.clubes.find((m) => m.realId === c.realId)?.pais ?? c.estado
}

/** Jogadores de um clube da tabela mundial que ainda nao estao na liga (copas_trazer_elenco). */
function trazerElenco(base: BaseTemporadaLocal, mundo: MundoLocal, liga: Liga, clubeId: string, realId: string): number {
  const t = liga.temporadaAtual
  const naLiga = new Set(base.jogadores.filter((j) => j.ligaId === liga.id && j.realId).map((j) => j.realId))
  let total = 0
  for (const m of mundo.jogadores) {
    const idade = m.idade + t - 1
    if (m.clubeReal !== realId || idade > IDADE_MAXIMA_DE_FORA || naLiga.has(m.realId)) continue
    const j: Jogador = {
      id: gerarId(),
      ligaId: liga.id,
      clubeId,
      realId: m.realId,
      nome: m.nome,
      posicao: m.posicao,
      overall: m.overall,
      potencial: Math.max(m.potencial, m.overall),
      idade,
      tracos: [...m.tracos],
      ...precificar({ overall: m.overall, idade, reputacao: m.reputacao, vitrine: fatorVitrine('A'), momento: momentoDoJogador(liga.seed, t, m.realId) }),
      origem: 'real',
    }
    base.jogadores.push(j)
    total++
  }
  return total
}

/** Clube da tabela mundial na liga, criado uma vez so com o elenco (copas_materializar). */
export function materializarLocal(base: BaseTemporadaLocal, mundo: MundoLocal, liga: Liga, realId: string): string | null {
  const existente = clubesDaLiga(base, liga).find((c) => c.realId === realId)
  if (existente) {
    if (existente.divisao === 'X' && base.jogadores.filter((j) => j.clubeId === existente.id).length < ELENCO_DE_FORA) trazerElenco(base, mundo, liga, existente.id, realId)
    return existente.id
  }
  const m = mundo.clubes.find((x) => x.realId === realId)
  if (!m) return null
  const clube: Clube = {
    id: gerarId(),
    ligaId: liga.id,
    donoId: null,
    donoApelido: null,
    ehIa: true,
    divisao: 'X',
    vaga: m.ordem,
    realId: m.realId,
    forcaReal: Math.max(1, Math.min(99, m.forcaReal)),
    nome: m.nome,
    sigla: m.sigla,
    estado: m.estado,
    cidade: m.cidade,
    lat: m.lat,
    lng: m.lng,
    fundacao: 0,
    lema: '',
    nomeEstadio: m.nomeEstadio,
    escudo: m.escudo,
    uniformeTitular: m.uniformeTitular,
    uniformeReserva: m.uniformeReserva,
    arquetipo: null,
    forjaConcluida: false,
    identidadeEditadaTemporada: null,
    receitaEscudo: null,
    estadio: { ...m.estadio },
    caixa: 0,
    obra: null,
    emprestimo: null,
    rodadasNoVermelho: 0,
    moral: 70,
    entrosamento: 60,
    formacao: '4-4-2',
    postura: 'equilibrado',
    mantoSagrado: false,
    pressaoArquibancada: false,
    rituaisUsados: [],
    encerrouCompras: false,
  }
  base.clubes.push(clube)
  trazerElenco(base, mundo, liga, clube.id, realId)
  return clube.id
}

/** Mercado mundial: traz um clube de fora para a liga (mundo_trazer_clube no banco). */
export function trazerClubeDoMundo(base: BaseTemporadaLocal, liga: Liga, realId: string): string {
  const mundo = mundoLocal()
  if (!liga.copas || (liga.status !== 'temporada' && liga.status !== 'entre_temporadas')) throw new Error('O mercado mundial abre com a temporada em andamento (ou entre as temporadas).')
  if (!mundo?.clubes.some((m) => m.realId === realId)) throw new Error('Clube não encontrado na tabela mundial.')
  const id = materializarLocal(base, mundo, liga, realId)
  if (!id) throw new Error('Clube não encontrado na tabela mundial.')
  return id
}

/** Campeao de uma copa numa temporada (copas_campeao). */
function campeaoDa(base: BaseTemporadaLocal, liga: Liga, temporada: number, copa: CompeticaoCopa): string | null {
  const final = jogosDa(base, liga, temporada).find((p) => p.divisao === copa && p.fase === 'final_unica' && p.status === 'encerrada')
  return final ? vencedorJogoUnico(final) : null
}

const candidatosDeFora = (mundo: MundoLocal): ClubeDeFora[] => mundo.clubes.map((c) => ({ id: c.realId, pais: c.pais, forca: c.forca, ordem: c.ordem, copas: c.copas }))

/** Os 32 da Libertadores e da Sul-Americana e a Recopa da temporada (copas_classificados). */
function classificados(base: BaseTemporadaLocal, mundo: MundoLocal, liga: Liga): { LIB: string[]; SUL: string[]; REC: string[] } {
  const t = liga.temporadaAtual
  const brasileiros = clubesDaLiga(base, liga)
    .filter(ehClubeDaLiga)
    .sort((a, b) => a.divisao.localeCompare(b.divisao) || a.vaga - b.vaga)
  const inicial = t === 1 || !jogosDa(base, liga, t - 1).some((p) => p.divisao === 'A')
  let lib: string[]
  let sul: string[]
  if (inicial) {
    const marcados = (copa: 'LIB' | 'SUL') => new Set(mundo.vagas.filter((v) => v.copa === copa).map((v) => v.realId))
    const comLib = marcados('LIB')
    const comSul = marcados('SUL')
    lib = brasileiros.filter((c) => c.realId && comLib.has(c.realId)).map((c) => c.id)
    sul = brasileiros.filter((c) => c.realId && comSul.has(c.realId) && !lib.includes(c.id)).map((c) => c.id)
  } else {
    // Tabela da Serie A do ano anterior com quem jogou nela (nao a divisao de agora, que ja virou)
    const jogosA = jogosDa(base, liga, t - 1).filter((p) => p.divisao === 'A' && p.fase === 'pontos_corridos')
    const ids = [...new Set(jogosA.flatMap((p) => [p.mandanteId, p.visitanteId]))]
    const nomes = new Map(clubesDaLiga(base, liga).map((c) => [c.id, c.nome]))
    const tabela = tabelaPontosCorridos(ids, jogosA, (id) => nomes.get(id) ?? '').map((l) => l.clubeId)
    ;({ LIB: lib, SUL: sul } = brasileirosNasCopas(tabela, campeaoDa(base, liga, t - 1, 'CB')))
  }
  const deFora = estrangeirosDasCopas(candidatosDeFora(mundo), lib.length, sul.length, liga.seed, t)
  for (const realId of deFora.LIB) {
    const id = materializarLocal(base, mundo, liga, realId)
    if (id) lib.push(id)
  }
  for (const realId of deFora.SUL) {
    const id = materializarLocal(base, mundo, liga, realId)
    if (id) sul.push(id)
  }
  let rec: string[]
  if (inicial) {
    rec = mundo.vagas
      .filter((v) => v.copa === 'REC')
      .sort((a, b) => a.ordem - b.ordem)
      .map((v) => materializarLocal(base, mundo, liga, v.realId))
      .filter((id): id is string => !!id)
  } else {
    rec = [campeaoDa(base, liga, t - 1, 'LIB'), campeaoDa(base, liga, t - 1, 'SUL')].filter((id): id is string => !!id)
  }
  return { LIB: lib, SUL: sul, REC: rec }
}

/** Copas no comeco da temporada: 1a fase da Copa do Brasil, grupos continentais e Recopa (copas_iniciar_temporada). */
export function jogosDoInicioDasCopas(base: BaseTemporadaLocal, liga: Liga): JogoDeFase[] {
  const mundo = mundoLocal()
  const t = liga.temporadaAtual
  if (!liga.copas || !mundo) return []
  if (jogosDa(base, liga, t).some((p) => p.divisao === 'CB' || p.divisao === 'LIB' || p.divisao === 'SUL' || p.divisao === 'REC')) return []
  const f = liga.formato
  const daLiga = clubesDaLiga(base, liga).filter(ehClubeDaLiga)
  const jogos: JogoDeFase[] = jogosDaPrimeiraFaseCB(
    daLiga.map((c) => ({ id: c.id, divisao: c.divisao, vaga: c.vaga })),
    liga.seed,
    t,
    rodadaDaCopa('CB', 1, f),
  )
  const c = classificados(base, mundo, liga)
  const porId = new Map(clubesDaLiga(base, liga).map((x) => [x.id, x]))
  for (const copa of ['LIB', 'SUL'] as const) {
    const grupos = sortearGruposContinentais(
      c[copa].map((id) => ({ id, pais: paisDoClube(mundo, porId.get(id)!), forca: forcaDoClubeLocal(base, id) })),
      liga.seed,
      t,
      copa,
    )
    jogos.push(...jogosDosGruposContinentais(grupos, copa, (e) => rodadaDaCopa('CONT', e, f)))
  }
  jogos.push(...jogoDaRecopa(c.REC[0] ?? null, c.REC[1] ?? null, rodadaDaCopa('REC', 1, f)))
  return jogos
}

/** Mundial quando a final da Libertadores termina (copas_criar_mundial). */
function jogosDoMundial(base: BaseTemporadaLocal, mundo: MundoLocal, liga: Liga, partidas: readonly Partida[]): JogoDeFase[] {
  if (partidas.some((p) => p.divisao === 'MUN')) return []
  const final = partidas.find((p) => p.divisao === 'LIB' && p.fase === 'final_unica' && p.status === 'encerrada')
  if (!final) return []
  const convidados = convidadosDoMundial(candidatosDeFora(mundo), liga.seed, liga.temporadaAtual)
  if (!convidados) return []
  const trazer = (realId: string) => materializarLocal(base, mundo, liga, realId)
  const europa = convidados.europa.map(trazer)
  const mexico = trazer(convidados.mexico)
  const asia = trazer(convidados.asia)
  const africa = trazer(convidados.africa)
  if (europa.some((id) => !id) || !mexico || !asia || !africa) return []
  return jogosDasQuartasDoMundial(
    vencedorJogoUnico(final),
    perdedorJogoUnico(final),
    { europa: europa as string[], mexico, asia, africa },
    rodadaDaCopa('MUN', 1, liga.formato),
  )
}

/**
 * Depois de cada rodada: etapas novas das copas e o Mundial (os jogos voltam para o calendario) e, nas
 * finais que terminaram, trofeus e premios para os clubes de tecnico (copas_avancar).
 */
export function avancarCopas(base: BaseTemporadaLocal, liga: Liga, criar: (j: JogoDeFase) => void): void {
  const mundo = mundoLocal()
  if (!liga.copas || !mundo) return
  const t = liga.temporadaAtual
  const clubes = clubesDaLiga(base, liga)
  const porId = new Map(clubes.map((c) => [c.id, c]))
  const nome = (id: string) => porId.get(id)?.nome ?? ''
  const trofeus = (base.trofeus ??= [])
  for (const copa of COMPETICOES) {
    const daCopa = (j: JogoDeFase) => criar(j)
    for (const j of jogosDaProximaEtapa(
      copa,
      jogosDa(base, liga, t),
      (e) => rodadaDaCopa(FAIXA_DA_COPA[copa], e, liga.formato),
      nome,
      (id) => {
        const c = porId.get(id)
        return c && ehClubeDaLiga(c) ? { id, divisao: c.divisao, vaga: c.vaga } : undefined
      },
    ))
      daCopa(j)
    if (copa === 'LIB') for (const j of jogosDoMundial(base, mundo, liga, jogosDa(base, liga, t))) daCopa(j)
    const podio = podioDaCompeticao(copa, jogosDa(base, liga, t))
    if (!podio || trofeus.some((x) => x.ligaId === liga.id && x.temporada === t && x.divisao === copa)) continue
    trofeus.push({ id: gerarId(), ligaId: liga.id, clubeId: podio.campeao, temporada: t, tipo: 'campeao', divisao: copa, descricao: `Campeão ${daCompeticao(copa)}` })
    trofeus.push({ id: gerarId(), ligaId: liga.id, clubeId: podio.vice, temporada: t, tipo: 'vice', divisao: copa, descricao: `Vice-campeão ${daCompeticao(copa)}` })
    const premios: Array<[string, 'campeao' | 'vice' | 'semifinal', string]> = [
      [podio.campeao, 'campeao', 'campeão'],
      [podio.vice, 'vice', 'vice-campeão'],
      ...podio.semifinalistas.map((id): [string, 'semifinal', string] => [id, 'semifinal', 'semifinalista']),
    ]
    for (const [clubeId, item, rotulo] of premios) {
      const valor = premioDaCopa(copa, item)
      const c = porId.get(clubeId)
      if (valor <= 0 || !c?.donoId) continue
      c.caixa += valor
      ;(base.extrato ??= []).push({ id: gerarId(), clubeId, temporada: t, rodada: null, tipo: 'premiacao', descricao: `Premiação: ${rotulo} ${daCompeticao(copa)}`, valor, criadoEm: new Date().toISOString() })
    }
  }
}

/** Contas da rodada de copa: so quem joga recebe e paga (copas_financas_rodada). */
export function fecharContasDaCopa(base: BaseTemporadaLocal, liga: Liga, rodada: number): void {
  const t = liga.temporadaAtual
  const daRodada = jogosDa(base, liga, t).filter((p) => p.rodada === rodada && ehCompeticaoCopa(p.divisao))
  const extrato = (base.extrato ??= [])
  const rivalidades = (base.rivalidades ?? []).filter((x) => x.ligaId === liga.id)
  for (const clube of clubesDaLiga(base, liga)) {
    const jogo = daRodada.find((p) => p.mandanteId === clube.id || p.visitanteId === clube.id)
    if (!jogo || !ehCompeticaoCopa(jogo.divisao)) continue
    const copa = jogo.divisao
    if (!clube.donoId) {
      // O clube da IA (brasileiro) que joga guarda 25% da cota para o Mercado Aberto, ate o teto
      if (clube.divisao === 'A' || clube.divisao === 'B' || clube.divisao === 'C') clube.caixa = caixaDaIAComSobra(clube.caixa, sobraDaIANaCopa(copa), clube.divisao)
      continue
    }
    const rival = base.clubes.find((c) => c.id === (jogo.mandanteId === clube.id ? jogo.visitanteId : jogo.mandanteId))
    const mandante = jogo.mandanteId === clube.id ? clube : rival
    const visitante = jogo.mandanteId === clube.id ? rival : clube
    const divisao = serieDoClube(clube.divisao)
    const elenco = base.jogadores.filter((j) => j.clubeId === clube.id)
    const lancamentos = contasDaRodadaDeCopa({
      copa,
      fase: jogo.fase,
      emCasa: jogo.mandanteId === clube.id,
      divisao,
      niveis: clube.estadio,
      obra: clube.obra ?? null,
      folhaSalarial: folhaSalarial(
        elenco.map((j) => j.salario),
        clube.arquetipo,
      ),
      classico: saoRivais(rivalidades, jogo.mandanteId, jogo.visitanteId),
      economia: liga.economia,
      ingresso: { ingresso: clube.ingresso, moral: clube.moral },
      estadioDoMandante: mandante
        ? { divisao: serieDoClube(mandante.divisao), niveis: mandante.estadio, obra: mandante.obra ?? null, ingresso: { ingresso: mandante.ingresso, moral: mandante.moral } }
        : undefined,
      custosPreJogo: custosDoPreJogo({
        visitante: jogo.visitanteId === clube.id,
        viagemPaga: organizacaoPagaAViagem(copa, liga.economia),
        // Campo neutro (finais e Mundial): a organizacao leva os dois, ninguem paga viagem
        km: mandante && visitante && !campoNeutro(jogo) ? distanciaKm(mandante, visitante) : 0,
        divisao,
        preparo: base.preparos?.find((x) => x.partidaId === jogo.id && x.clubeId === clube.id) ?? null,
      }),
    })
    for (const l of lancamentos) {
      clube.caixa += l.valor
      extrato.push({ id: gerarId(), clubeId: clube.id, temporada: t, rodada, tipo: l.tipo, descricao: l.descricao, valor: l.valor, criadoEm: new Date().toISOString() })
    }
  }
}
