// Modo local do Mercado durante e entre temporadas: as mesmas regras de mercado_aberto_*, troca_* e
// peneira_* do banco (supabase_schema.sql, secao 11k), sobre o banco do navegador.
import { ehClubeDaLiga, serieDoClube, serieParaPreco } from '../lib/competicoes'
import {
  exigenciaDaEstrela,
  minimoNoMercadoAberto,
  MSG_NEGOCIACAO,
  precoNoMercadoAberto,
  REGRAS_NEGOCIACAO,
  responderOferta,
  resultadoDaPechincha,
  salarioDaRenovacao,
  vendaParaIA,
  type NegociacaoDoJogador,
  type ResultadoPechincha,
  type ResultadoProposta,
} from '../lib/negociacao'
import { criarRng, hashSeed } from '../lib/prng'
import { reputacaoPeloOvr } from '../lib/precoJogador'
import {
  cartasDaPeneira,
  compradorIA,
  contratoDaBase,
  elencoContinuaCompleto,
  MSG_MERCADO_ABERTO as MSG,
  NIVEIS_PENEIRA,
  REGRAS_MERCADO_ABERTO,
  trocaValida,
  valorDaMulta,
  type NivelPeneira,
  type PeneiraDoClube,
  type PropostaTroca,
} from '../lib/mercadoAberto'
import type { Clube, Divisao, Jogador, LancamentoExtrato, Liga, Partida } from '../tipos/dominio'
import { gerarId } from './repositorio'
import { contarChegada } from '../lib/temporada/entrosamento'
import { emLeilaoDivida, type LeilaoDividaLocal } from './leilaoDividaLocal'
import { avisarClube, sincronizarContratos, type AvisoClube, type BaseContratosLocal } from './contratosLocal'
import { contratoDepoisDaRenovacao, luvasDoContrato, respostaDaRenovacao } from '../lib/contratos'
import { MSG_PROPOSTA_IA, PROPOSTAS_IA, responderContraproposta, tetoDaContraproposta, type PropostaIA, type RespostaDaContraproposta } from '../lib/propostasIA'
import { jovensDaBaseIA } from '../lib/temporada/virada'
import { registrarNegocio, tipoDaTransferencia, type BaseNegociosLocal } from './negociosLocal'

export interface PeneiraLocal extends PeneiraDoClube {
  ligaId: string
  clubeId: string
}

/** negociacoes do banco: propostas e pechincha de um clube por um jogador numa rodada. */
export interface NegociacaoLocal extends NegociacaoDoJogador {
  ligaId: string
  clubeId: string
  temporada: number
  rodada: number
}

export interface BaseMercadoAbertoLocal extends BaseNegociosLocal {
  ligas: Liga[]
  clubes: Clube[]
  jogadores: Jogador[]
  partidas?: Partida[]
  extrato?: Array<LancamentoExtrato & { clubeId: string }>
  propostasTroca?: PropostaTroca[]
  peneiras?: PeneiraLocal[]
  leiloesDivida?: LeilaoDividaLocal[]
  negociacoes?: NegociacaoLocal[]
  propostasIA?: PropostaIA[]
  observacoes?: BaseContratosLocal['observacoes']
  avisos?: AvisoClube[]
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
  registrarNegocio(base, liga, j, vendedor?.id ?? null, compradorId, preco, tipoDaTransferencia(vendedor, comprador))
  j.clubeId = compradorId
  j.rodadasLivre = 0
  contarChegada(comprador)
  comprador.caixa -= preco
  lancar(base, liga, compradorId, tipo, `Contratação: ${j.nome}`, -preco)
  if (vendedor) {
    vendedor.caixa += preco
    lancar(base, liga, vendedor.id, 'venda', `Venda: ${j.nome}`, preco)
  }
}

const daRodada = (liga: Liga, clubeId: string, jogadorId: string) => (n: NegociacaoLocal) =>
  n.clubeId === clubeId && n.jogadorId === jogadorId && n.temporada === liga.temporadaAtual && n.rodada === liga.rodadaAtual

/** negociacao_pedido: o preco de agora (livre ou do clube da IA, com a pechincha da rodada). */
function pedidoAgora(base: BaseMercadoAbertoLocal, liga: Liga, j: Jogador, clube: Clube): number {
  const elenco = j.clubeId ? base.jogadores.filter((x) => x.clubeId === j.clubeId) : null
  const pechincha = (base.negociacoes ?? []).find(daRodada(liga, clube.id, j.id))?.pechincha ?? null
  return precoNoMercadoAberto(j, elenco, pechincha, clube.arquetipo)
}

/** negociacao_conferir: as travas de toda compra no Mercado Aberto; devolve a exigencia do craque. */
function conferirCompra(base: BaseMercadoAbertoLocal, j: Jogador, clube: Clube) {
  const dono = j.clubeId ? base.clubes.find((c) => c.id === j.clubeId) : undefined
  if (dono?.donoId) throw new Error(MSG.naoDisponivel)
  if (emLeilaoDivida(base, j.id)) throw new Error(MSG.noLeilaoDivida)
  if (clube.caixa < 0) throw new Error(MSG.noVermelho)
  if (dono && !elencoContinuaCompleto(posicoesDe(base, dono.id), [j.posicao])) throw new Error(MSG.iaFicariaIncompleta)
  const exige = exigenciaDaEstrela(j.reputacao ?? reputacaoPeloOvr(j.overall), serieParaPreco(dono?.divisao ?? null), serieDoClube(clube.divisao))
  if (exige === 'recusa') throw new Error(MSG_NEGOCIACAO.recusaEstrela)
  return { dono, exige }
}

/** negociacao_fechar: transfere, trava a revenda e dobra o salario do craque exigente. */
function fecharCompra(base: BaseMercadoAbertoLocal, liga: Liga, j: Jogador, clube: Clube, preco: number, exige: string): void {
  if (preco > clube.caixa) throw new Error(MSG.semCaixa)
  transferir(base, liga, j, clube.id, preco, 'compra')
  j.travaRevenda = REGRAS_NEGOCIACAO.travaRevendaRodadas
  if (exige === 'salarioDobrado') j.salario *= 2
  base.negociacoes = (base.negociacoes ?? []).filter((n) => n.jogadorId !== j.id)
}

export function comprarNoMercadoAberto(base: BaseMercadoAbertoLocal, jogadorId: string, uid: string | null, comecou: RodadaComecou): void {
  const j = jogador(base, jogadorId, MSG.naoDisponivel)
  const liga = janela(base, j.ligaId, comecou)
  const clube = meuClube(base, j.ligaId, uid)
  const { exige } = conferirCompra(base, j, clube)
  fecharCompra(base, liga, j, clube, pedidoAgora(base, liga, j, clube), exige)
}

/** mercado_aberto_ofertar: proposta por um jogador de clube da IA. */
export function ofertarLocal(base: BaseMercadoAbertoLocal, jogadorId: string, oferta: number, uid: string | null, comecou: RodadaComecou): ResultadoProposta {
  const j = jogador(base, jogadorId, MSG.naoDisponivel)
  const liga = janela(base, j.ligaId, comecou)
  const clube = meuClube(base, j.ligaId, uid)
  if (!j.clubeId) throw new Error(MSG_NEGOCIACAO.soDaIA)
  if (!Number.isFinite(oferta) || oferta < 50_000 || oferta > 5_000_000_000) throw new Error(MSG_NEGOCIACAO.ofertaInvalida)
  const { exige } = conferirCompra(base, j, clube)
  const lista = (base.negociacoes ??= [])
  const conversa = lista.find(daRodada(liga, clube.id, j.id))
  const tentativas = conversa?.tentativas ?? 0
  const pedido = pedidoAgora(base, liga, j, clube)
  const pechincha = conversa?.pechincha ?? null
  const minimo = minimoNoMercadoAberto(j, base.jogadores.filter((x) => x.clubeId === j.clubeId), pechincha, clube.arquetipo)
  const resposta = responderOferta({ pedido, minimo, oferta, caixa: clube.caixa, tentativas })
  if (resposta.resultado === 'fechada') return { ...resposta, tentativas }
  if (resposta.resultado === 'aceita') {
    fecharCompra(base, liga, j, clube, oferta, exige)
    return { ...resposta, tentativas }
  }
  if (conversa) conversa.tentativas += 1
  else lista.push({ ligaId: liga.id, clubeId: clube.id, jogadorId: j.id, temporada: liga.temporadaAtual, rodada: liga.rodadaAtual, tentativas: 1, pechincha: null, dado: null })
  return { ...resposta, tentativas: tentativas + 1 }
}

/** mercado_aberto_pechinchar: o d100 da pechincha, 1 vez por jogador e por rodada. */
export function pechincharLocal(base: BaseMercadoAbertoLocal, jogadorId: string, uid: string | null, comecou: RodadaComecou): ResultadoPechincha {
  const j = jogador(base, jogadorId, MSG.naoDisponivel)
  const liga = janela(base, j.ligaId, comecou)
  const clube = meuClube(base, j.ligaId, uid)
  if (!j.clubeId) throw new Error(MSG_NEGOCIACAO.soDaIA)
  conferirCompra(base, j, clube)
  const lista = (base.negociacoes ??= [])
  let conversa = lista.find(daRodada(liga, clube.id, j.id))
  if (conversa?.pechincha != null) throw new Error(MSG_NEGOCIACAO.jaPechinchou)
  const dado = criarRng(hashSeed(liga.seed, 'pechincha', liga.temporadaAtual, liga.rodadaAtual, clube.id, j.id)).inteiro(1, 100)
  const { fator } = resultadoDaPechincha(dado)
  if (!conversa) {
    conversa = { ligaId: liga.id, clubeId: clube.id, jogadorId: j.id, temporada: liga.temporadaAtual, rodada: liga.rodadaAtual, tentativas: 0, pechincha: null, dado: null }
    lista.push(conversa)
  }
  conversa.pechincha = fator
  conversa.dado = dado
  return { dado, fator, pedido: pedidoAgora(base, liga, j, clube) }
}

/** mercado_aberto_minhas_negociacoes */
export function minhasNegociacoesLocal(base: BaseMercadoAbertoLocal, ligaId: string, uid: string | null): NegociacaoDoJogador[] {
  const liga = base.ligas.find((l) => l.id === ligaId)
  const clube = uid ? base.clubes.find((c) => c.ligaId === ligaId && c.donoId === uid) : undefined
  if (!liga || !clube) return []
  return (base.negociacoes ?? [])
    .filter((n) => n.clubeId === clube.id && n.temporada === liga.temporadaAtual && n.rodada === liga.rodadaAtual)
    .map((n) => ({ jogadorId: n.jogadorId, tentativas: n.tentativas, pechincha: n.pechincha, dado: n.dado }))
}

/** Fim da rodada (concluir_rodada): o livre encalha mais uma rodada e a trava contra revenda anda. */
export function negociacaoDepoisDaRodada(jogadores: Jogador[], ligaId: string): void {
  for (const j of jogadores) {
    if (j.ligaId !== ligaId) continue
    if (!j.clubeId) j.rodadasLivre = Math.min(999, (j.rodadasLivre ?? 0) + 1)
    if ((j.travaRevenda ?? 0) > 0) j.travaRevenda = (j.travaRevenda ?? 0) - 1
  }
}

export function venderParaIA(base: BaseMercadoAbertoLocal, jogadorId: string, uid: string | null, comecou: RodadaComecou): string {
  const j = jogador(base, jogadorId, MSG.naoESeu)
  const liga = janela(base, j.ligaId, comecou)
  const clube = meuClube(base, j.ligaId, uid)
  if (j.clubeId !== clube.id) throw new Error(MSG.naoESeu)
  if ((j.travaRevenda ?? 0) > 0) throw new Error(MSG_NEGOCIACAO.travaRevenda)
  if (!elencoContinuaCompleto(posicoesDe(base, clube.id), [j.posicao])) throw new Error(MSG.elencoFicariaIncompleto)
  const preco = vendaParaIA(j.precoBase, j.lesaoRodadas ?? 0)
  const ias = base.clubes.filter((c) => c.ligaId === liga.id && !c.donoId).filter(ehClubeDaLiga).map((c) => ({ id: c.id, divisao: c.divisao, caixa: c.caixa, posicoes: posicoesDe(base, c.id) }))
  const comprador = compradorIA(ias, serieDoClube(clube.divisao), j.posicao, preco)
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
  registrarNegocio(base, liga, j, dono.id, clube.id, multa, 'multa')
  j.clubeId = clube.id
  contarChegada(clube)
  j.protegidoTemporada = liga.temporadaAtual
  clube.caixa -= multa
  dono.caixa += multa
  lancar(base, liga, clube.id, 'multa_rescisoria', `Multa rescisória paga: ${j.nome}`, -multa)
  lancar(base, liga, dono.id, 'multa_rescisoria', `Multa rescisória recebida: ${j.nome}`, multa)
  avisarClube(base, dono.id, 'multa', `${clube.nome} pagou a multa rescisória e levou ${j.nome}.`)
}

export function renovarContratoLocal(base: BaseMercadoAbertoLocal, jogadorId: string, uid: string | null): void {
  const j = jogador(base, jogadorId, MSG.naoESeu)
  const liga = base.ligas.find((l) => l.id === j.ligaId)
  if (!liga || !['temporada', 'mata_mata', 'entre_temporadas'].includes(liga.status)) throw new Error(MSG.semTemporada)
  if (liga.modo === 'copa') throw new Error(MSG.naCopa)
  const clube = meuClube(base, j.ligaId, uid)
  if (j.clubeId !== clube.id) throw new Error(MSG.naoESeu)
  if (j.protegidoTemporada === liga.temporadaAtual) throw new Error(MSG.jaProtegido)
  // O craque olha o tamanho do clube (lib/contratos): recusa ou pede luvas em dobro
  const resposta = respostaDaRenovacao(j.reputacao ?? reputacaoPeloOvr(j.overall), serieParaPreco(clube.divisao) ?? 'C')
  if (resposta === 'recusa') throw new Error(`${j.nome} não quer renovar: acha o clube pequeno demais para ele.`)
  if (clube.caixa < 0) throw new Error(MSG.noVermelho)
  const luvas = luvasDoContrato(j.valorMercado, resposta)
  if (luvas > clube.caixa) throw new Error(MSG.semCaixa)
  clube.caixa -= luvas
  lancar(base, liga, clube.id, 'luvas', `Luvas da renovação: ${j.nome}`, -luvas)
  j.salario = salarioDaRenovacao(j.salario, j.momento ?? 100)
  j.protegidoTemporada = liga.temporadaAtual
  sincronizarContratos(base)
  j.contratoAte = contratoDepoisDaRenovacao(liga.temporadaAtual)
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
  const valor = base.jogadores.filter((j) => oferecidos.includes(j.id) || pedidos.includes(j.id)).reduce((s, j) => s + j.precoBase, 0)
  if (!trocaValida(oferecidos, pedidos, dinheiro, valor)) throw new Error(MSG.trocaDinheiroDemais)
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
    avisarClube(base, p.deClubeId, 'troca', `${para.nome} recusou a sua proposta de troca.`)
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
  for (const j of vao) if (j) { registrarNegocio(base, liga, j, de.id, para.id, 0, 'troca'); j.clubeId = para.id; contarChegada(para) }
  for (const j of vem) if (j) { registrarNegocio(base, liga, j, para.id, de.id, 0, 'troca'); j.clubeId = de.id; contarChegada(de) }
  if (p.dinheiro !== 0) {
    de.caixa -= p.dinheiro
    para.caixa += p.dinheiro
    lancar(base, liga, de.id, 'troca', `Troca com ${para.nome}`, -p.dinheiro)
    lancar(base, liga, para.id, 'troca', `Troca com ${de.nome}`, p.dinheiro)
  }
  p.status = 'aceita'
  avisarClube(base, de.id, 'troca', `${para.nome} aceitou a sua proposta de troca.`)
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
  const id = gerarId()
  base.jogadores.push({
    id, ligaId, clubeId: clube.id, nome: c.nome, posicao: c.posicao, overall: c.overall, potencial: c.potencial, idade: c.idade, tracos: c.tracos,
    ...contratoDaBase(c.overall, c.idade, clube.divisao as Divisao), origem: 'base', realId: null,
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

// ---- Propostas da IA e de olho (secao 11s do banco: proposta_ia_*, observar_jogador, de_olho) ----

function propostaAberta(base: BaseMercadoAbertoLocal, propostaId: string, uid: string | null, comecou: RodadaComecou): { p: PropostaIA; j: Jogador; liga: Liga } {
  const p = base.propostasIA?.find((x) => x.id === propostaId)
  if (!p) throw new Error(MSG_PROPOSTA_IA.naoExiste)
  const clube = base.clubes.find((c) => c.id === p.clubeId)
  if (!uid || clube?.donoId !== uid) throw new Error(MSG_PROPOSTA_IA.naoEhSua)
  if (p.status !== 'aberta') throw new Error(MSG_PROPOSTA_IA.fechada)
  const liga = janela(base, p.ligaId, comecou)
  const j = base.jogadores.find((x) => x.id === p.jogadorId)
  if (!j || j.clubeId !== p.clubeId) throw new Error(MSG_PROPOSTA_IA.jogadorSaiu)
  if (!elencoContinuaCompleto(posicoesDe(base, p.clubeId), [j.posicao]) && j.idade < PROPOSTAS_IA.idadeVeterano) throw new Error(MSG_PROPOSTA_IA.elencoIncompleto)
  return { p, j, liga }
}

/** Vende pela proposta; o veterano que sai do elenco minimo da a vaga a um garoto da base (auditoria E3). */
function venderPelaProposta(base: BaseMercadoAbertoLocal, liga: Liga, p: PropostaIA, j: Jogador, compradorId: string, valor: number): void {
  const repor = !elencoContinuaCompleto(posicoesDe(base, p.clubeId), [j.posicao])
  transferir(base, liga, j, compradorId, valor, 'compra')
  if (!repor) return
  const clube = base.clubes.find((c) => c.id === p.clubeId)
  const divisao = clube?.divisao === 'A' || clube?.divisao === 'B' ? clube.divisao : 'C'
  const [g] = jovensDaBaseIA(liga.seed, liga.temporadaAtual * 1000 + liga.rodadaAtual, `${p.clubeId}:repor:${j.id}`, divisao, [])
  if (!g) return
  base.jogadores.push({
    id: gerarId(), ligaId: liga.id, clubeId: p.clubeId, nome: g.nome, posicao: j.posicao, overall: g.overall, potencial: g.potencial, idade: g.idade, tracos: g.tracos,
    ...contratoDaBase(g.overall, g.idade, divisao), origem: 'base', realId: null,
  })
}

export function responderPropostaIALocal(base: BaseMercadoAbertoLocal, propostaId: string, aceitar: boolean, uid: string | null, comecou: RodadaComecou): void {
  const p = base.propostasIA?.find((x) => x.id === propostaId)
  if (p && !aceitar && p.status === 'aberta' && uid && base.clubes.find((c) => c.id === p.clubeId)?.donoId === uid) {
    p.status = 'recusada'
    return
  }
  const { p: prop, j, liga } = propostaAberta(base, propostaId, uid, comecou)
  const comprador = base.clubes.find((c) => c.id === prop.compradorId)
  if (!comprador || comprador.caixa < prop.valor) throw new Error(MSG_PROPOSTA_IA.semCaixa)
  venderPelaProposta(base, liga, prop, j, comprador.id, prop.valor)
  prop.status = 'aceita'
}

export function contrapropostaIALocal(base: BaseMercadoAbertoLocal, propostaId: string, valor: number, uid: string | null, comecou: RodadaComecou): RespostaDaContraproposta {
  const { p, j, liga } = propostaAberta(base, propostaId, uid, comecou)
  if (!(valor > p.valor)) throw new Error(MSG_PROPOSTA_IA.contraMenor)
  const comprador = base.clubes.find((c) => c.id === p.compradorId)
  const resposta = responderContraproposta(valor, tetoDaContraproposta(liga.seed, p.id, p.valor, j.precoBase), comprador?.caixa ?? 0)
  p.contra = valor
  if (resposta === 'aceita' && comprador) {
    venderPelaProposta(base, liga, p, j, comprador.id, valor)
    p.status = 'aceita'
  } else p.status = 'desistiu'
  return resposta
}

export function propostasIADoClube(base: BaseMercadoAbertoLocal, ligaId: string, uid: string | null): PropostaIA[] {
  const meu = uid ? base.clubes.find((c) => c.ligaId === ligaId && c.donoId === uid) : undefined
  if (!meu) return []
  return (base.propostasIA ?? []).filter((p) => p.clubeId === meu.id).slice(-20).reverse()
}

export function observarLocal(base: BaseMercadoAbertoLocal, jogadorId: string, observar: boolean, uid: string | null): void {
  const j = jogador(base, jogadorId, 'Jogador não encontrado.')
  const clube = meuClube(base, j.ligaId, uid)
  const lista = (base.observacoes ??= [])
  const i = lista.findIndex((o) => o.clubeId === clube.id && o.jogadorId === jogadorId)
  if (!observar) {
    if (i >= 0) lista.splice(i, 1)
    return
  }
  const dono = j.clubeId ? base.clubes.find((c) => c.id === j.clubeId) : undefined
  if (!dono?.donoId || dono.id === clube.id) throw new Error('Só dá para ficar de olho em jogadores de outros técnicos.')
  if (i < 0) lista.push({ ligaId: j.ligaId, clubeId: clube.id, jogadorId })
}

export interface DeOlho {
  jogadorId: string
  jogadorNome: string
  clubeId: string | null
  clubeNome: string
  /** Apelido do tecnico que esta de olho (vazio nas minhas observacoes). */
  tecnico: string
  /** true = eu observo; false = alguem esta de olho num jogador meu. */
  meu: boolean
}

export function deOlhoLocal(base: BaseMercadoAbertoLocal, ligaId: string, uid: string | null, apelido: (donoId: string) => string): DeOlho[] {
  const meu = uid ? base.clubes.find((c) => c.ligaId === ligaId && c.donoId === uid) : undefined
  if (!meu) return []
  const lista = (base.observacoes ?? []).filter((o) => o.ligaId === ligaId)
  const saida: DeOlho[] = []
  for (const o of lista) {
    const j = base.jogadores.find((x) => x.id === o.jogadorId)
    if (!j) continue
    const quem = base.clubes.find((c) => c.id === o.clubeId)
    if (j.clubeId === meu.id && quem && quem.id !== meu.id) {
      saida.push({ jogadorId: j.id, jogadorNome: j.nome, clubeId: quem.id, clubeNome: quem.nome, tecnico: quem.donoId ? apelido(quem.donoId) : 'Um técnico', meu: false })
    }
    if (o.clubeId === meu.id) {
      saida.push({ jogadorId: j.id, jogadorNome: j.nome, clubeId: j.clubeId, clubeNome: base.clubes.find((c) => c.id === j.clubeId)?.nome ?? '', tecnico: '', meu: true })
    }
  }
  return saida
}

export function avisosDoClube(base: BaseMercadoAbertoLocal, ligaId: string, uid: string | null): AvisoClube[] {
  const meu = uid ? base.clubes.find((c) => c.ligaId === ligaId && c.donoId === uid) : undefined
  if (!meu) return []
  return (base.avisos ?? []).filter((a) => a.clubeId === meu.id).slice(-30).reverse()
}
