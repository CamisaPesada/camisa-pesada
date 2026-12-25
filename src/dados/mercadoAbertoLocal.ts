// Modo local do Mercado durante e entre temporadas: as mesmas regras de mercado_aberto_*, troca_* e
// peneira_* do banco (supabase_schema.sql, secao 11k), sobre o banco do navegador.
import { arredondarDinheiro } from '../lib/economia'
import { precoCompraDireta } from '../lib/mercado'
import {
  cartasDaPeneira,
  compradorIA,
  contratoDaBase,
  elencoContinuaCompleto,
  MSG_MERCADO_ABERTO as MSG,
  NIVEIS_PENEIRA,
  precoCompraIA,
  precoVendaIA,
  REGRAS_MERCADO_ABERTO,
  salarioRenovado,
  luvasDaRenovacao,
  trocaValida,
  valorDaMulta,
  type NivelPeneira,
  type PeneiraDoClube,
  type PropostaTroca,
} from '../lib/mercadoAberto'
import type { Clube, Jogador, LancamentoExtrato, Liga, Partida } from '../tipos/dominio'
import { gerarId } from './repositorio'
import { contarChegada } from '../lib/temporada/entrosamento'
import { emLeilaoDivida, type LeilaoDividaLocal } from './leilaoDividaLocal'

export interface PeneiraLocal extends PeneiraDoClube {
  ligaId: string
  clubeId: string
}

export interface BaseMercadoAbertoLocal {
  ligas: Liga[]
  clubes: Clube[]
  jogadores: Jogador[]
  partidas?: Partida[]
  extrato?: Array<LancamentoExtrato & { clubeId: string }>
  propostasTroca?: PropostaTroca[]
  peneiras?: PeneiraLocal[]
  leiloesDivida?: LeilaoDividaLocal[]
}

type RodadaComecou = (liga: Liga) => boolean

function lancar(base: BaseMercadoAbertoLocal, liga: Liga, clubeId: string, tipo: string, descricao: string, valor: number): void {
  ;(base.extrato ??= []).push({ id: gerarId(), clubeId, temporada: liga.temporadaAtual, rodada: liga.rodadaAtual, tipo, descricao, valor, criadoEm: new Date().toISOString() })
}

/** mercado_aberto_janela: temporada fora da hora do jogo, ou entre temporadas. */
function janela(base: BaseMercadoAbertoLocal, ligaId: string, comecou: RodadaComecou): Liga {
  const liga = base.ligas.find((l) => l.id === ligaId)
  if (!liga || !['temporada', 'mata_mata', 'entre_temporadas'].includes(liga.status)) throw new Error(MSG.semTemporada)
  if (liga.status !== 'entre_temporadas' && comecou(liga)) {
    const humano = (id: string) => !!base.clubes.find((c) => c.id === id)?.donoId
    const rolando = (base.partidas ?? []).some(
      (p) => p.ligaId === liga.id && p.temporada === liga.temporadaAtual && p.rodada === liga.rodadaAtual && p.status !== 'encerrada' && (humano(p.mandanteId) || humano(p.visitanteId)),
    )
    if (rolando) throw new Error(MSG.fechado)
  }
  return liga
}

function meuClube(base: BaseMercadoAbertoLocal, ligaId: string, uid: string | null): Clube {
  const c = uid ? base.clubes.find((x) => x.ligaId === ligaId && x.donoId === uid) : undefined
  if (!c) throw new Error(MSG.soTecnico)
  return c
}

const posicoesDe = (base: BaseMercadoAbertoLocal, clubeId: string) => base.jogadores.filter((j) => j.clubeId === clubeId).map((j) => j.posicao)

function jogador(base: BaseMercadoAbertoLocal, id: string, msg: string): Jogador {
  const j = base.jogadores.find((x) => x.id === id)
  if (!j) throw new Error(msg)
  return j
}

function transferir(base: BaseMercadoAbertoLocal, liga: Liga, j: Jogador, compradorId: string, preco: number, tipo: string): void {
  const vendedor = j.clubeId ? base.clubes.find((c) => c.id === j.clubeId) : undefined
  const comprador = base.clubes.find((c) => c.id === compradorId)
  if (!comprador) return
  j.clubeId = compradorId
  contarChegada(comprador)
  comprador.caixa -= preco
  lancar(base, liga, compradorId, tipo, `Contratação: ${j.nome}`, -preco)
  if (vendedor) {
    vendedor.caixa += preco
    lancar(base, liga, vendedor.id, 'venda', `Venda: ${j.nome}`, preco)
  }
}

export function comprarNoMercadoAberto(base: BaseMercadoAbertoLocal, jogadorId: string, uid: string | null, comecou: RodadaComecou): void {
  const j = jogador(base, jogadorId, MSG.naoDisponivel)
  const liga = janela(base, j.ligaId, comecou)
  const clube = meuClube(base, j.ligaId, uid)
  const dono = j.clubeId ? base.clubes.find((c) => c.id === j.clubeId) : undefined
  if (dono?.donoId) throw new Error(MSG.naoDisponivel)
  if (emLeilaoDivida(base, j.id)) throw new Error(MSG.noLeilaoDivida)
  if (clube.caixa < 0) throw new Error(MSG.noVermelho)
  const preco = dono ? precoCompraIA(j.precoBase, clube.arquetipo) : precoCompraDireta(j.precoBase, clube.arquetipo)
  if (dono && !elencoContinuaCompleto(posicoesDe(base, dono.id), [j.posicao])) throw new Error(MSG.iaFicariaIncompleta)
  if (preco > clube.caixa) throw new Error(MSG.semCaixa)
  transferir(base, liga, j, clube.id, preco, 'compra')
}

export function venderParaIA(base: BaseMercadoAbertoLocal, jogadorId: string, uid: string | null, comecou: RodadaComecou): string {
  const j = jogador(base, jogadorId, MSG.naoESeu)
  const liga = janela(base, j.ligaId, comecou)
  const clube = meuClube(base, j.ligaId, uid)
  if (j.clubeId !== clube.id) throw new Error(MSG.naoESeu)
  if (!elencoContinuaCompleto(posicoesDe(base, clube.id), [j.posicao])) throw new Error(MSG.elencoFicariaIncompleto)
  const preco = precoVendaIA(j.precoBase)
  const ias = base.clubes.filter((c) => c.ligaId === liga.id && !c.donoId).map((c) => ({ id: c.id, divisao: c.divisao, caixa: c.caixa, posicoes: posicoesDe(base, c.id) }))
  const comprador = compradorIA(ias, clube.divisao, j.posicao, preco)
  if (!comprador) throw new Error(MSG.nenhumaIA)
  transferir(base, liga, j, comprador, preco, 'venda')
  return comprador
}

export function pagarMultaLocal(base: BaseMercadoAbertoLocal, jogadorId: string, uid: string | null, comecou: RodadaComecou): void {
  const j = jogador(base, jogadorId, MSG.multaSoDeAmigo)
  const liga = janela(base, j.ligaId, comecou)
  const clube = meuClube(base, j.ligaId, uid)
  const dono = j.clubeId ? base.clubes.find((c) => c.id === j.clubeId) : undefined
  if (!dono?.donoId || dono.id === clube.id) throw new Error(MSG.multaSoDeAmigo)
  if (j.protegidoTemporada === liga.temporadaAtual) throw new Error(MSG.protegido)
  if (clube.caixa < 0) throw new Error(MSG.noVermelho)
  if (!elencoContinuaCompleto(posicoesDe(base, dono.id), [j.posicao])) throw new Error(MSG.rivalFicariaIncompleto)
  const multa = valorDaMulta(j.valorMercado)
  if (multa > clube.caixa) throw new Error(MSG.semCaixa)
  j.clubeId = clube.id
  contarChegada(clube)
  j.protegidoTemporada = liga.temporadaAtual
  clube.caixa -= multa
  dono.caixa += multa
  lancar(base, liga, clube.id, 'multa_rescisoria', `Multa rescisória paga: ${j.nome}`, -multa)
  lancar(base, liga, dono.id, 'multa_rescisoria', `Multa rescisória recebida: ${j.nome}`, multa)
}

export function renovarContratoLocal(base: BaseMercadoAbertoLocal, jogadorId: string, uid: string | null): void {
  const j = jogador(base, jogadorId, MSG.naoESeu)
  const liga = base.ligas.find((l) => l.id === j.ligaId)
  if (!liga || !['temporada', 'mata_mata', 'entre_temporadas'].includes(liga.status)) throw new Error(MSG.semTemporada)
  if (liga.modo === 'copa') throw new Error(MSG.naCopa)
  const clube = meuClube(base, j.ligaId, uid)
  if (j.clubeId !== clube.id) throw new Error(MSG.naoESeu)
  if (j.protegidoTemporada === liga.temporadaAtual) throw new Error(MSG.jaProtegido)
  if (clube.caixa < 0) throw new Error(MSG.noVermelho)
  const luvas = luvasDaRenovacao(j.valorMercado)
  if (luvas > clube.caixa) throw new Error(MSG.semCaixa)
  clube.caixa -= luvas
  lancar(base, liga, clube.id, 'luvas', `Luvas da renovação: ${j.nome}`, -luvas)
  j.salario = salarioRenovado(j.salario)
  j.protegidoTemporada = liga.temporadaAtual
}

export function proporTrocaLocal(
  base: BaseMercadoAbertoLocal,
  paraClubeId: string,
  oferecidos: readonly string[],
  pedidos: readonly string[],
  dinheiro: number,
  uid: string | null,
  comecou: RodadaComecou,
): string {
  const para = base.clubes.find((c) => c.id === paraClubeId)
  if (!para?.donoId) throw new Error(MSG.trocaSoEntreAmigos)
  janela(base, para.ligaId, comecou)
  const clube = meuClube(base, para.ligaId, uid)
  const dele = (id: string, clubeId: string) => base.jogadores.some((j) => j.id === id && j.clubeId === clubeId)
  if (clube.id === para.id || !trocaValida(oferecidos, pedidos, dinheiro) || !oferecidos.every((id) => dele(id, clube.id)) || !pedidos.every((id) => dele(id, para.id))) {
    throw new Error(MSG.trocaInvalida)
  }
  const lista = (base.propostasTroca ??= [])
  if (lista.filter((p) => p.deClubeId === clube.id && p.status === 'pendente').length >= REGRAS_MERCADO_ABERTO.maxPropostasPendentes) throw new Error(MSG.propostasDemais)
  const id = gerarId()
  lista.push({ id, ligaId: para.ligaId, deClubeId: clube.id, paraClubeId: para.id, oferecidos: [...oferecidos], pedidos: [...pedidos], dinheiro, status: 'pendente', criadaEm: new Date().toISOString() })
  return id
}

export function responderTrocaLocal(base: BaseMercadoAbertoLocal, propostaId: string, aceitar: boolean, uid: string | null, comecou: RodadaComecou): void {
  const p = base.propostasTroca?.find((x) => x.id === propostaId)
  const para = p ? base.clubes.find((c) => c.id === p.paraClubeId) : undefined
  if (!p || p.status !== 'pendente' || !para || !uid || para.donoId !== uid) throw new Error(MSG.propostaNaoExiste)
  if (!aceitar) {
    p.status = 'recusada'
    return
  }
  const liga = janela(base, p.ligaId, comecou)
  const de = base.clubes.find((c) => c.id === p.deClubeId)
  if (!de) throw new Error(MSG.propostaNaoExiste)
  const doClube = (ids: readonly string[], clubeId: string) => ids.map((id) => base.jogadores.find((j) => j.id === id && j.clubeId === clubeId))
  const vao = doClube(p.oferecidos, de.id)
  const vem = doClube(p.pedidos, para.id)
  if (vao.some((j) => !j) || vem.some((j) => !j)) throw new Error(MSG.trocaMudou)
  const pos = (lista: Array<Jogador | undefined>) => lista.flatMap((j) => (j ? [j.posicao] : []))
  if (!elencoContinuaCompleto(posicoesDe(base, de.id), pos(vao), pos(vem))) throw new Error(MSG.rivalFicariaIncompleto)
  if (!elencoContinuaCompleto(posicoesDe(base, para.id), pos(vem), pos(vao))) throw new Error(MSG.elencoFicariaIncompleto)
  if ((p.dinheiro > 0 && (de.caixa < 0 || de.caixa < p.dinheiro)) || (p.dinheiro < 0 && (para.caixa < 0 || para.caixa < -p.dinheiro))) throw new Error(MSG.semCaixaTroca)
  for (const j of vao) if (j) { j.clubeId = para.id; contarChegada(para) }
  for (const j of vem) if (j) { j.clubeId = de.id; contarChegada(de) }
  if (p.dinheiro !== 0) {
    de.caixa -= p.dinheiro
    para.caixa += p.dinheiro
    lancar(base, liga, de.id, 'troca', `Troca com ${para.nome}`, -p.dinheiro)
    lancar(base, liga, para.id, 'troca', `Troca com ${de.nome}`, p.dinheiro)
  }
  p.status = 'aceita'
  const envolvidos = new Set([...p.oferecidos, ...p.pedidos])
  for (const outra of base.propostasTroca ?? []) {
    if (outra.id !== p.id && outra.status === 'pendente' && [...outra.oferecidos, ...outra.pedidos].some((id) => envolvidos.has(id))) outra.status = 'cancelada'
  }
}

export function cancelarTrocaLocal(base: BaseMercadoAbertoLocal, propostaId: string, uid: string | null): void {
  const p = base.propostasTroca?.find((x) => x.id === propostaId)
  const de = p ? base.clubes.find((c) => c.id === p.deClubeId) : undefined
  if (!p || p.status !== 'pendente' || !uid || de?.donoId !== uid) throw new Error(MSG.propostaNaoExiste)
  p.status = 'cancelada'
}

export function abrirPeneiraLocal(base: BaseMercadoAbertoLocal, ligaId: string, nivel: NivelPeneira, uid: string | null, comecou: RodadaComecou): PeneiraDoClube {
  const liga = janela(base, ligaId, comecou)
  if (liga.modo === 'copa') throw new Error(MSG.naCopa)
  const clube = meuClube(base, ligaId, uid)
  const n = NIVEIS_PENEIRA[nivel]
  if (!n) throw new Error(MSG.nivelInvalido)
  const lista = (base.peneiras ??= [])
  if (lista.some((p) => p.clubeId === clube.id && p.temporada === liga.temporadaAtual)) throw new Error(MSG.peneiraFeita)
  if (clube.caixa < 0) throw new Error(MSG.noVermelho)
  if (n.custo > clube.caixa) throw new Error(MSG.semCaixa)
  const peneira: PeneiraLocal = { ligaId, clubeId: clube.id, temporada: liga.temporadaAtual, nivel, investimento: n.custo, cartas: cartasDaPeneira(liga.seed, liga.temporadaAtual, clube.id, nivel), escolhida: null }
  lista.push(peneira)
  clube.caixa -= n.custo
  lancar(base, liga, clube.id, 'peneira', 'Peneira da Base', -n.custo)
  return peneira
}

export function escolherNaPeneiraLocal(base: BaseMercadoAbertoLocal, ligaId: string, indice: number, uid: string | null): string {
  const liga = base.ligas.find((l) => l.id === ligaId)
  const clube = meuClube(base, ligaId, uid)
  const p = base.peneiras?.find((x) => x.clubeId === clube.id && x.temporada === liga?.temporadaAtual)
  if (!p) throw new Error(MSG.peneiraNaoAberta)
  if (p.escolhida !== null) throw new Error(MSG.peneiraEscolhida)
  const c = p.cartas[indice]
  if (!c) throw new Error(MSG.peneiraNaoAberta)
  const { precoBase, salario } = contratoDaBase(c.overall)
  const id = gerarId()
  base.jogadores.push({
    id, ligaId, clubeId: clube.id, nome: c.nome, posicao: c.posicao, overall: c.overall, potencial: c.potencial, idade: c.idade, tracos: c.tracos,
    precoBase, salario, valorMercado: arredondarDinheiro(precoBase), origem: 'base', realId: null,
  })
  p.escolhida = indice
  return id
}

export function peneiraDoClube(base: BaseMercadoAbertoLocal, ligaId: string, uid: string | null): PeneiraDoClube | null {
  const liga = base.ligas.find((l) => l.id === ligaId)
  const clube = uid ? base.clubes.find((c) => c.ligaId === ligaId && c.donoId === uid) : undefined
  const p = clube && liga ? base.peneiras?.find((x) => x.clubeId === clube.id && x.temporada === liga.temporadaAtual) : undefined
  return p ? { temporada: p.temporada, nivel: p.nivel, investimento: p.investimento, cartas: p.cartas.map((c) => ({ ...c })), escolhida: p.escolhida } : null
}
