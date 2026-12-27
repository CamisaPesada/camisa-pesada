// Pre-jogo RPG no MODO LOCAL de teste: espelha preparo_salvar, preparos_do_jogo e escolher_legado
// do supabase_schema.sql (mesmas regras e mensagens), sobre o banco do navegador.
import { divisaoDasContas, serieDoClube } from '../lib/competicoes'
import { custoFesta, type EventoDePreJogo } from '../lib/motor/eventosEspeciais'
import {
  distanciaKm,
  LISTA_COLETIVAS,
  LISTA_RITUAIS,
  LISTA_TRANSPORTES,
  MSG_PRE_JOGO,
  podeTerLegado,
  problemaNoPreparo,
  type PreparoDoClube,
  type PreparosDoJogo,
  type Ritual,
} from '../lib/temporada/preJogo'
import { MSG_TEMPORADA } from '../lib/temporada/rodada'
import type { TipoLegado } from '../tipos/dominio'
import { rodadaJaComecou, type BaseTemporadaLocal } from './temporadaLocal'

function partidaDoTecnico(base: BaseTemporadaLocal, partidaId: string, uid: string | null) {
  if (!uid) throw new Error(MSG_TEMPORADA.entrar)
  const p = base.partidas?.find((x) => x.id === partidaId)
  if (!p) throw new Error(MSG_TEMPORADA.jogoNaoEncontrado)
  const mandante = base.clubes.find((c) => c.id === p.mandanteId)
  const visitante = base.clubes.find((c) => c.id === p.visitanteId)
  const liga = base.ligas.find((l) => l.id === p.ligaId)
  if (!mandante || !visitante || !liga) throw new Error(MSG_TEMPORADA.jogoNaoEncontrado)
  return { p, mandante, visitante, liga }
}

const ritualUsado = (base: BaseTemporadaLocal, clubeId: string, temporada: number, partidaId: string): Ritual[] =>
  (base.preparos ?? []).filter((x) => x.clubeId === clubeId && x.temporada === temporada && x.partidaId !== partidaId && x.ritual).map((x) => x.ritual as Ritual)

export function salvarPreparoLocal(base: BaseTemporadaLocal, partidaId: string, preparo: PreparoDoClube, uid: string | null): void {
  const { p, mandante, visitante, liga } = partidaDoTecnico(base, partidaId, uid)
  const meu = [mandante, visitante].find((c) => c.donoId === uid)
  if (!meu) throw new Error(MSG_PRE_JOGO.soTecnicos)
  const rival = meu.id === mandante.id ? visitante : mandante
  if (liga.status !== 'temporada' || p.temporada !== liga.temporadaAtual || p.rodada !== liga.rodadaAtual || p.status === 'encerrada' || rodadaJaComecou(base, liga)) {
    throw new Error(MSG_PRE_JOGO.fechado)
  }
  const valido =
    (preparo.transporte === null || LISTA_TRANSPORTES.includes(preparo.transporte)) &&
    (preparo.ritual === null || LISTA_RITUAIS.includes(preparo.ritual)) &&
    (preparo.coletiva === null || LISTA_COLETIVAS.includes(preparo.coletiva))
  if (!valido) throw new Error(MSG_PRE_JOGO.fechado)
  const problema = problemaNoPreparo(preparo, {
    souMandante: meu.id === mandante.id,
    km: distanciaKm(mandante, visitante),
    rivalHumano: !!rival.donoId,
    caixa: meu.caixa,
    divisao: divisaoDasContas(p.divisao, serieDoClube(meu.divisao)),
    rituaisUsados: ritualUsado(base, meu.id, p.temporada, partidaId),
  })
  if (problema) throw new Error(problema)
  const lista = (base.preparos ??= [])
  const atual = lista.find((x) => x.partidaId === partidaId && x.clubeId === meu.id)
  const novo = { transporte: preparo.transporte, ritual: preparo.ritual, coletiva: preparo.coletiva }
  if (atual) Object.assign(atual, novo)
  else lista.push({ ...novo, partidaId, clubeId: meu.id, ligaId: p.ligaId, temporada: p.temporada })
}

/** Resposta ao evento do pre-jogo (espelha preparo_evento do banco). */
export function responderEventoLocal(base: BaseTemporadaLocal, partidaId: string, evento: EventoDePreJogo, aceito: boolean, uid: string | null): void {
  const { p, mandante, visitante, liga } = partidaDoTecnico(base, partidaId, uid)
  const meu = [mandante, visitante].find((c) => c.donoId === uid)
  if (!meu) throw new Error(MSG_PRE_JOGO.soTecnicos)
  if (liga.status !== 'temporada' || p.temporada !== liga.temporadaAtual || p.rodada !== liga.rodadaAtual || p.status === 'encerrada' || rodadaJaComecou(base, liga)) {
    throw new Error(MSG_PRE_JOGO.fechado)
  }
  if (evento !== 'festa_torcida' && evento !== 'churrasco') throw new Error(MSG_PRE_JOGO.eventoInvalido)
  if (evento === 'festa_torcida' && meu.id !== mandante.id) throw new Error(MSG_PRE_JOGO.festaSoMandante)
  if (evento === 'festa_torcida' && aceito && meu.caixa < custoFesta(divisaoDasContas(p.divisao, serieDoClube(meu.divisao)))) throw new Error(MSG_PRE_JOGO.semCaixaFesta)
  const lista = (base.preparos ??= [])
  const atual = lista.find((x) => x.partidaId === partidaId && x.clubeId === meu.id)
  if (atual) atual.evento = { id: evento, aceito }
  else lista.push({ transporte: null, ritual: null, coletiva: null, evento: { id: evento, aceito }, partidaId, clubeId: meu.id, ligaId: p.ligaId, temporada: p.temporada })
}

export function preparosDoJogoLocal(base: BaseTemporadaLocal, partidaId: string, uid: string | null): PreparosDoJogo {
  const { p, mandante, visitante, liga } = partidaDoTecnico(base, partidaId, uid)
  const meuId = [mandante, visitante].find((c) => c.donoId === uid)?.id ?? null
  const aberto = p.status === 'encerrada' || (p.temporada === liga.temporadaAtual && p.rodada === liga.rodadaAtual && rodadaJaComecou(base, liga)) || p.rodada < liga.rodadaAtual
  const de = (clubeId: string): PreparoDoClube | null => {
    if (!aberto && clubeId !== meuId) return null
    const x = base.preparos?.find((y) => y.partidaId === partidaId && y.clubeId === clubeId)
    return x ? { transporte: x.transporte, ritual: x.ritual, coletiva: x.coletiva, evento: x.evento ?? null } : null
  }
  const rival = meuId === mandante.id ? visitante : mandante
  const secreto = base.preparos?.some((y) => y.partidaId === partidaId && y.clubeId === rival.id && y.ritual === 'treino_secreto') ?? false
  return {
    mandante: de(mandante.id),
    visitante: de(visitante.id),
    aberto,
    rivalFormacao: secreto && !aberto ? null : rival.formacao,
    rituaisUsados: meuId ? ritualUsado(base, meuId, p.temporada, partidaId) : [],
    // Mesma regra do banco: o proprio plano sempre; o do rival so com a bola rolando
    pranchetas: {
      mandante: aberto || mandante.id === meuId ? { prancheta: mandante.prancheta ?? null, treino: mandante.treino ?? null } : null,
      visitante: aberto || visitante.id === meuId ? { prancheta: visitante.prancheta ?? null, treino: visitante.treino ?? null } : null,
    },
  }
}

export function escolherLegadoLocal(base: BaseTemporadaLocal, jogadorId: string, escolha: TipoLegado | null, uid: string | null): void {
  if (!uid) throw new Error(MSG_TEMPORADA.entrar)
  const j = base.jogadores.find((x) => x.id === jogadorId)
  const clube = j?.clubeId ? base.clubes.find((c) => c.id === j.clubeId) : undefined
  const liga = clube ? base.ligas.find((l) => l.id === clube.ligaId) : undefined
  if (!j || !clube || clube.donoId !== uid) throw new Error(MSG_PRE_JOGO.legadoSoSeu)
  if (liga?.status !== 'entre_temporadas') throw new Error(MSG_PRE_JOGO.legadoFechado)
  if (escolha && !podeTerLegado(j)) throw new Error(MSG_PRE_JOGO.legadoSemIdolo)
  if (escolha === 'auxiliar_tecnico') {
    const repetido =
      (base.legado ?? []).some((l) => l.clubeId === clube.id && l.tipo === 'auxiliar_tecnico' && l.posicao === j.posicao) ||
      base.jogadores.some((o) => o.clubeId === clube.id && o.id !== j.id && o.legadoEscolha === 'auxiliar_tecnico' && o.posicao === j.posicao)
    if (repetido) throw new Error(MSG_PRE_JOGO.legadoAuxiliarRepetido)
  }
  j.legadoEscolha = escolha
}
