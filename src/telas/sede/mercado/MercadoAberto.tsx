// Mercado durante e entre temporadas (Secao 5 e 7.4 da constituicao), no layout "Balcao de negocios"
// aprovado pelo dono em 2026-12-27: indicadores no topo, faixa do Leilao da Divida, 5 abas numa linha
// (Comprar, Meu elenco, Trocas, Base, Vai e vem) e uma vitrine so de compra (livres, clubes da IA, multa
// dos amigos e mundo) em BalcaoComprar. Regras em lib/mercadoAberto.ts e lib/negociacao.ts; o banco confere
// tudo de novo (mercado_aberto_*, negociacao_*, troca_* e peneira_*).
import { useFocoPedido } from '../../../contexto/useFocoPedido'
import { useCutucarSininho } from '../../../contexto/useMesa'
import { ArrowLeftRight, DoorOpen, FileSignature, Gavel, MessagesSquare, Repeat, Sparkles, Sprout, UserPlus, Users, Wallet } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { EscudoPixel } from '../../../componentes/EscudoPixel'
import { Modal } from '../../../componentes/Modal'
import { useJogo } from '../../../contexto/useJogo'
import { useLeiloesDivida } from '../../../contexto/useLeiloesDivida'
import { ELENCO_MINIMO } from '../../../lib/economia'
import { formatarDinheiro } from '../../../lib/formatacao'
import { elencoCompleto } from '../../../lib/mercado'
import { pedidoDeRenovacao, salarioDaRenovacao, vendaParaIA, type NegociacaoDoJogador } from '../../../lib/negociacao'
import {
  LISTA_NIVEIS_PENEIRA,
  NIVEIS_PENEIRA,
  dinheiroMaximoNaTroca,
  REGRAS_MERCADO_ABERTO,
  elencoContinuaCompleto,
  valorDaMulta,
  type NivelPeneira,
  type PeneiraDoClube,
  type PropostaTroca,
} from '../../../lib/mercadoAberto'
import { som } from '../../../lib/som'
import { NOME_POSICAO, POSICOES, type Clube, type ClubeDaLiga, type Jogador, type LigaResumo, type Posicao } from '../../../tipos/dominio'
import { BalcaoComprar } from './BalcaoComprar'
import { FAIXAS_LIVRES, type FaixasDoComprar } from './faixasDoComprar'
import { LeilaoDivida } from './LeilaoDivida'
import { VaiEVemIA } from './VaiEVemIA'
import { PropostasIA } from './PropostasIA'
import { CONTRATOS, contratoDepoisDaRenovacao, ehUltimoAno, luvasDoContrato, respostaDaRenovacao, temporadasRestantes } from '../../../lib/contratos'
import type { PropostaIA } from '../../../lib/propostasIA'
import { reputacaoPeloOvr } from '../../../lib/precoJogador'
import { serieParaPreco } from '../../../lib/competicoes'
import { ABA_DO_MERCADO, lerAbaPedida } from '../../../lib/notificacoes'
import type { DeOlho } from '../../../dados/mercadoAbertoLocal'
import { PosicaoComLado } from '../../../componentes/SeloLado'
import { TracosNaLista } from '../../../componentes/SeloTracos'
import { jogosNoClubeAtual, visaoDosTracos } from '../../../lib/tracos'

export type Aba = 'comprar' | 'elenco' | 'trocas' | 'base' | 'ia'
const ABAS: ReadonlyArray<{ id: Aba; nome: string; icone: typeof UserPlus }> = [
  { id: 'comprar', nome: 'Comprar', icone: UserPlus },
  { id: 'elenco', nome: 'Meu elenco', icone: FileSignature },
  { id: 'trocas', nome: 'Trocas', icone: ArrowLeftRight },
  { id: 'base', nome: 'Base', icone: Sprout },
  { id: 'ia', nome: 'Vai e vem', icone: Repeat },
]

/** Copa Relampago: sem salarios, temporada nem negocios da IA (sem renovar, Peneira, Leilao da Divida e Vai e vem). */
const ABAS_DA_COPA = ABAS.filter((a) => a.id !== 'base' && a.id !== 'ia')

const mensagem = (e: unknown, padrao: string) => (e instanceof Error ? e.message : padrao)

interface Props {
  liga: LigaResumo
  clube: ClubeDaLiga
  clubes: readonly Clube[]
  jogadores: readonly Jogador[]
}

/** Quem ve os tracos: o Olheiro, todos; os outros, so os do proprio elenco depois de 3 jogos pelo clube. */
function LinhaJogador({ j, extra, acao, meuClube, selo }: { j: Jogador; extra?: string; acao: React.ReactNode; meuClube: Pick<Clube, 'id' | 'arquetipo'>; selo?: ReactNode }) {
  const visao = visaoDosTracos(meuClube.arquetipo === 'olheiro', j.clubeId === meuClube.id, jogosNoClubeAtual(j))
  // Contrato no ultimo ano e "de olho" no sininho: a linha do jogador brilha
  const foco = useFocoPedido<HTMLLIElement>(`jogador:${j.id}`)
  return (
    <li ref={foco} className="flex flex-wrap items-center gap-2 border-2 border-sombra bg-painel px-2 py-1 font-texto text-[13px]">
      <span className="w-[4.75rem] shrink-0 font-extrabold"><PosicaoComLado posicao={j.posicao} realId={j.realId} /></span>
      <span className="min-w-0 flex-1 truncate">
        {j.nome} <span className="text-apagado">• {j.idade} anos</span>
        {extra && <span className="ml-1 text-[12px] text-apagado">• {extra}</span>}
      </span>
      {selo}
      <TracosNaLista tracos={j.tracos} visao={visao} />
      <span className="titulo-pixel w-8 text-right text-[18px]" title="OVR">
        {j.overall}
      </span>
      {acao}
    </li>
  )
}

function Indicador({ icone, titulo, valor, extra, cor = 'text-texto' }: { icone: ReactNode; titulo: string; valor: string; extra: string; cor?: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2 border-4 border-sombra bg-painel px-3 py-2">
      <span className="shrink-0 text-ouro" aria-hidden>
        {icone}
      </span>
      <div className="min-w-0">
        <p className="font-texto text-[12px] font-extrabold uppercase text-apagado">{titulo}</p>
        <p className={`titulo-pixel text-[24px] leading-none ${cor}`}>{valor}</p>
        <p className="font-texto text-[11px] text-apagado">{extra}</p>
      </div>
    </div>
  )
}

export function MercadoAberto({ liga, clube, clubes, jogadores }: Props) {
  const { avisar, repo } = useJogo()
  // O sininho pode pedir uma aba (ex.: propostas da IA ficam em Meu elenco)
  const [aba, setAba] = useState<Aba>(() => lerAbaPedida() ?? 'comprar')
  // Faixas das reguas do Comprar (item 31): ficam ao trocar de aba dentro do Mercado e somem ao sair dele
  const [faixas, setFaixas] = useState<FaixasDoComprar>(FAIXAS_LIVRES)
  useEffect(() => {
    const ouvir = () => {
      const pedida = lerAbaPedida()
      if (pedida) setAba(pedida)
    }
    window.addEventListener(ABA_DO_MERCADO, ouvir)
    return () => window.removeEventListener(ABA_DO_MERCADO, ouvir)
  }, [])
  const [verLeilao, setVerLeilao] = useState(false)
  const copa = liga.modo === 'copa'
  const [enviando, setEnviando] = useState(false)
  const [confirmar, setConfirmar] = useState<{ texto: string; acao: () => Promise<unknown>; sucesso: string } | null>(null)
  const clubesPorId = useMemo(() => new Map(clubes.map((c) => [c.id, c])), [clubes])
  const elenco = useMemo(() => jogadores.filter((j) => j.clubeId === clube.id).sort((a, b) => POSICOES.indexOf(a.posicao) - POSICOES.indexOf(b.posicao) || b.overall - a.overall), [jogadores, clube.id])
  const posicoes = useMemo(() => elenco.map((j) => j.posicao), [elenco])
  const { leiloes, recarregar } = useLeiloesDivida(liga.id, `${liga.temporadaAtual}:${liga.rodadaAtual}:${clube.caixa}:${elenco.length}`)
  const abertos = useMemo(() => leiloes.filter((l) => l.status === 'aberto'), [leiloes])
  const emLeilao = useMemo(() => new Set(abertos.map((l) => l.jogadorId)), [abertos])

  // Conversas com a IA desta rodada (o pedido mostrado e o mesmo que o banco cobra) e trocas esperando resposta
  const [conversas, setConversas] = useState<readonly NegociacaoDoJogador[]>([])
  const [trocasPendentes, setTrocasPendentes] = useState(0)
  const [propostasIA, setPropostasIA] = useState<readonly PropostaIA[]>([])
  const [deOlho, setDeOlho] = useState<readonly DeOlho[]>([])
  const [versao, setVersao] = useState(0)
  const recarregarConversas = useCallback(() => setVersao((v) => v + 1), [])
  useEffect(() => {
    let vivo = true
    repo.minhasNegociacoes(liga.id).then((n) => vivo && setConversas(n), () => vivo && setConversas([]))
    repo.listarPropostasTroca(liga.id).then(
      (ps) => vivo && setTrocasPendentes(ps.filter((p) => p.status === 'pendente' && p.paraClubeId === clube.id).length),
      () => vivo && setTrocasPendentes(0),
    )
    repo.listarPropostasIA(liga.id).then((ps) => vivo && setPropostasIA(ps), () => vivo && setPropostasIA([]))
    repo.listarDeOlho(liga.id).then((o) => vivo && setDeOlho(o), () => vivo && setDeOlho([]))
    return () => {
      vivo = false
    }
  }, [repo, liga.id, liga.temporadaAtual, liga.rodadaAtual, versao, clube.caixa, clube.id, aba])

  const executar = async (acao: () => Promise<unknown>, sucesso: string) => {
    setEnviando(true)
    try {
      await acao()
      som.confirmar()
      avisar(sucesso, 'sucesso')
    } catch (e) {
      som.erro()
      avisar(mensagem(e, 'Não deu certo. Tente de novo.'), 'erro')
    } finally {
      setEnviando(false)
      setConfirmar(null)
      recarregarConversas()
    }
  }
  const pedir = (texto: string, acao: () => Promise<unknown>, sucesso: string) => setConfirmar({ texto, acao, sucesso })

  const salarios = elenco.reduce((s, j) => s + j.salario, 0)
  const completo = elencoCompleto(posicoes)
  const entre = liga.status === 'entre_temporadas'
  const propostasAbertas = propostasIA.filter((p) => p.status === 'aberta').length
  const negocios = conversas.length + trocasPendentes + propostasAbertas
  const responderIA = (p: PropostaIA, aceitar: boolean) =>
    aceitar
      ? pedir(`Vender ${p.jogadorNome} para ${clubesPorId.get(p.compradorId)?.nome ?? 'o clube da IA'} por ${formatarDinheiro(p.valor)}?`, () => repo.responderPropostaIA(p.id, true), `${p.jogadorNome} vendido por ${formatarDinheiro(p.valor)}.`)
      : void executar(() => repo.responderPropostaIA(p.id, false), 'Proposta recusada.')
  const contraproporIA = async (p: PropostaIA, valor: number) => {
    setEnviando(true)
    try {
      const r = await repo.contrapropostaIA(p.id, valor)
      if (r === 'aceita') {
        som.confirmar()
        avisar(`Fechado! ${p.jogadorNome} vendido por ${formatarDinheiro(valor)}.`, 'sucesso')
      } else {
        som.erro()
        avisar(`${clubesPorId.get(p.compradorId)?.nome ?? 'A IA'} achou caro demais e desistiu de ${p.jogadorNome}.`, 'info')
      }
    } catch (e) {
      som.erro()
      avisar(mensagem(e, 'Não deu certo. Tente de novo.'), 'erro')
    } finally {
      setEnviando(false)
      recarregarConversas()
    }
  }
  const observar = (jogadorId: string, ligar: boolean) => void executar(() => repo.observarJogador(jogadorId, ligar), ligar ? 'De olho! O dono dele fica sabendo que é você.' : 'Você tirou o olho dele.')
  const primeiro = abertos[0]
  // O aviso do Leilao da Divida no sininho abre a janela de lances direto
  const focoLeilao = useFocoPedido<HTMLDivElement>('leilao', () => setVerLeilao(true), !!primeiro)
  const jogadorLeilao = primeiro ? jogadores.find((j) => j.id === primeiro.jogadorId) : undefined
  const vendedorLeilao = primeiro ? clubesPorId.get(primeiro.vendedorId) : undefined
  const liderLeilao = primeiro?.liderClubeId ? clubesPorId.get(primeiro.liderClubeId) : undefined

  return (
    <section className="space-y-3" aria-label="Mercado durante a temporada">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h3 className="titulo-pixel text-[30px] text-ouro">Mercado Aberto</h3>
        <span className="font-texto text-[13px] text-apagado">
          temporada {liga.temporadaAtual}
          {entre ? ' • entre temporadas' : ` • rodada ${liga.rodadaAtual}`}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Indicador icone={<Wallet size={22} />} titulo="Caixa" valor={formatarDinheiro(clube.caixa)} cor={clube.caixa < 0 ? 'text-perigo' : 'text-gramado'} extra={copa ? 'dinheiro do leilão' : `salários: ${formatarDinheiro(salarios)} por rodada`} />
        <Indicador icone={<Users size={22} />} titulo="Elenco" valor={`${elenco.length} / ${ELENCO_MINIMO}`} cor={completo ? 'text-texto' : 'text-perigo'} extra={completo ? 'mínimos por posição ok' : 'falta gente: veja os mínimos'} />
        <Indicador
          icone={<DoorOpen size={22} />}
          titulo="Janela"
          valor="Aberta"
          cor="text-gramado"
          extra={entre ? 'até a temporada começar' : 'fecha com a bola rolando'}
        />
        <Indicador
          icone={<MessagesSquare size={22} />}
          titulo="Negócios"
          valor={String(negocios)}
          extra={`${trocasPendentes} troca${trocasPendentes === 1 ? '' : 's'} • ${conversas.length} com a IA${propostasAbertas ? ` • ${propostasAbertas} proposta${propostasAbertas === 1 ? '' : 's'}` : ''}`}
        />
      </div>

      {primeiro && (
        <div ref={focoLeilao} className="flex flex-wrap items-center gap-3 border-4 border-ouro bg-ouro-vivo/20 px-3 py-2" role="region" aria-label="Leilão da Dívida no Mercado">
          <Gavel size={22} className="text-ouro" aria-hidden />
          {vendedorLeilao && <EscudoPixel escudo={vendedorLeilao.escudo} escala={1} titulo={vendedorLeilao.nome} />}
          <p className="min-w-[14rem] flex-1 font-texto text-[14px]">
            <b>Leilão da Dívida aberto{abertos.length > 1 ? ` (${abertos.length})` : ''}:</b> {jogadorLeilao?.nome ?? 'Jogador'}
            {jogadorLeilao && ` (${jogadorLeilao.posicao} ${jogadorLeilao.overall})`} do {primeiro.vendedorId === clube.id ? 'seu clube' : (vendedorLeilao?.nome ?? '?')} •{' '}
            {liderLeilao ? `${liderLeilao.id === clube.id ? 'você lidera' : `${liderLeilao.nome} lidera`} com ${formatarDinheiro(primeiro.lanceAtual)}` : `lance mínimo ${formatarDinheiro(primeiro.precoMinimo)}`}
          </p>
          <button type="button" className="botao-pixel !px-3 !py-1 !text-[13px]" onClick={() => setVerLeilao(true)}>
            <Gavel size={13} /> Dar lance
          </button>
        </div>
      )}

      <div>
        <nav className="abas-coladas flex flex-wrap gap-1" role="tablist" aria-label="Mercado aberto">
          {(copa ? ABAS_DA_COPA : ABAS).map(({ id, nome, icone: Icone }) => (
            <button key={id} type="button" role="tab" aria-selected={aba === id} className="aba-pixel flex items-center gap-1" onClick={() => setAba(id)}>
              <Icone size={14} aria-hidden />
              {copa && id === 'elenco' ? 'Vender' : nome}
              {id === 'trocas' && trocasPendentes > 0 && <span className="ml-1 bg-perigo px-1 font-texto text-[10px] font-extrabold text-papel">{trocasPendentes}</span>}
              {id === 'elenco' && propostasAbertas > 0 && <span className="ml-1 bg-perigo px-1 font-texto text-[10px] font-extrabold text-papel">{propostasAbertas}</span>}
            </button>
          ))}
        </nav>
        <div className="caixa-rpg">
          {aba === 'comprar' && (
            <BalcaoComprar
              faixas={faixas}
              setFaixas={setFaixas}
              liga={liga}
              clube={clube}
              jogadores={jogadores}
              clubesPorId={clubesPorId}
              emLeilao={emLeilao}
              conversas={conversas}
              recarregarConversas={recarregarConversas}
              deOlho={deOlho}
              observar={observar}
              enviando={enviando}
              pedir={pedir}
            />
          )}
          {aba === 'elenco' && !copa && <PropostasIA propostas={propostasIA} clubes={clubes} elenco={elenco} enviando={enviando} responder={responderIA} contrapropor={(p, v) => void contraproporIA(p, v)} />}
          {aba === 'elenco' && <MeuElenco liga={liga} clube={clube} clubes={clubes} elenco={elenco} posicoes={posicoes} enviando={enviando} pedir={pedir} />}
          {aba === 'trocas' && <Trocas liga={liga} clube={clube} clubes={clubes} jogadores={jogadores} enviando={enviando} executar={executar} />}
          {aba === 'base' && <Peneira liga={liga} clube={clube} enviando={enviando} executar={executar} />}
          {aba === 'ia' && <VaiEVemIA ligaId={liga.id} rodadaAtual={liga.rodadaAtual} clubesPorId={clubesPorId} />}
        </div>
      </div>

      <Modal aberto={verLeilao} titulo="Leilão da Dívida" aoFechar={() => setVerLeilao(false)} largura="lg">
        <LeilaoDivida liga={liga} clube={clube} clubesPorId={clubesPorId} jogadores={jogadores} leiloes={leiloes} recarregar={recarregar} enviando={enviando} executar={executar} />
      </Modal>

      {confirmar && (
        <div className="fixed inset-x-0 bottom-0 z-[60] p-3">
          <div className="caixa-papel mx-auto flex max-w-3xl flex-wrap items-center gap-2 p-3 font-texto text-[14px] shadow-[4px_4px_0_0_rgba(0,0,0,0.45)]" role="alertdialog" aria-label="Confirmar">
            <span className="flex-1">{confirmar.texto}</span>
            <button type="button" className="botao-pixel verde !py-1" disabled={enviando} onClick={() => void executar(confirmar.acao, confirmar.sucesso)}>
              Confirmar
            </button>
            <button type="button" className="botao-pixel fantasma !py-1" disabled={enviando} onClick={() => setConfirmar(null)}>
              Cancelar
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

function MeuElenco({ liga, clube, clubes, elenco, posicoes, enviando, pedir }: { liga: LigaResumo; clube: ClubeDaLiga; clubes: readonly Clube[]; elenco: readonly Jogador[]; posicoes: readonly Posicao[]; enviando: boolean; pedir: (t: string, a: () => Promise<unknown>, s: string) => void }) {
  const { repo } = useJogo()
  const copa = liga.modo === 'copa'
  // Maior caixa entre os clubes da IA da divisao: a venda so passa se alguem puder pagar
  const maiorCaixaIA = Math.max(0, ...clubes.filter((c) => !c.donoId && c.divisao === clube.divisao).map((c) => c.caixa))
  return (
    <div className="space-y-2">
      <p className="font-texto text-[13px] text-apagado">
        Vender para a IA rende {Math.round(REGRAS_MERCADO_ABERTO.fatorVendaIA * 100)}% do Preço Base (compra o clube da IA {copa ? 'da copa' : 'da sua divisão'} que mais precisa da posição).
        {' '}Quem está no DM sai mais barato e quem chegou pelo Mercado Aberto só pode ir para a IA depois de 5 rodadas.
        {copa ? ' Na copa não há renovação: qualquer amigo pode pagar a multa rescisória.' : ` A IA junta dinheiro a cada rodada (25% da cota de TV, até 30 cotas). Contratos duram de 1 a 4 temporadas: no último ano, renove ou ele sai de graça na virada (se sair deixar o elenco abaixo de 18 ou sem o mínimo da posição, ele fica mais 1 temporada). Renovar custa luvas de ${Math.round(CONTRATOS.luvas * 100)}% do valor de mercado na hora (o craque grande demais para a sua série pede o dobro, e o muito maior recusa), estende o contrato por 2 temporadas, o jogador pede de -12% a +15% no salário, pela fase dele, e fica protegido da multa rescisória até o fim da temporada.`}
      </p>
      <ul className="space-y-1">
        {elenco.map((j) => {
          const protegido = j.protegidoTemporada === liga.temporadaAtual
          const podeVender = elencoContinuaCompleto(posicoes, [j.posicao])
          const venda = vendaParaIA(j.precoBase, j.lesaoRodadas ?? 0)
          const trava = j.travaRevenda ?? 0
          const novoSalario = salarioDaRenovacao(j.salario, j.momento ?? 100)
          const pede = pedidoDeRenovacao(j.momento ?? 100)
          const textoPede = pede === 0 ? 'mantém o salário' : pede > 0 ? `pede +${pede}%` : `aceita ${pede}%`
          // Contrato com prazo (lib/contratos): o craque olha o tamanho do clube antes de renovar
          const resposta = respostaDaRenovacao(j.reputacao ?? reputacaoPeloOvr(j.overall), serieParaPreco(clube.divisao) ?? 'C')
          const luvas = luvasDoContrato(j.valorMercado, resposta)
          const restam = temporadasRestantes(j.contratoAte, liga.temporadaAtual)
          const ultimoAno = !copa && ehUltimoAno(j.contratoAte, liga.temporadaAtual)
          const textoContrato = copa || restam === null ? null : ultimoAno ? 'contrato acaba nesta temporada' : `contrato até a temporada ${j.contratoAte} (${restam} temporadas)`
          const tituloRenovar = protegido
            ? 'Já renovado nesta temporada'
            : resposta === 'recusa'
              ? `${j.nome} acha o clube pequeno demais para a fama dele e não quer renovar (suba de divisão)`
              : `Luvas de ${formatarDinheiro(luvas)}${resposta === 'luvasDobradas' ? ' (em dobro: ele se acha grande demais para a sua série)' : ''} na hora; ele ${textoPede}: salário de ${formatarDinheiro(j.salario)} para ${formatarDinheiro(novoSalario)} por rodada; contrato até a temporada ${contratoDepoisDaRenovacao(liga.temporadaAtual)}`
          return (
            <LinhaJogador
              key={j.id}
              j={j}
              meuClube={clube}
              selo={ultimoAno ? <span className="selo-pixel !border-perigo !bg-perigo !px-1 !py-0 !text-[11px] !text-papel" title="O contrato acaba nesta temporada: renove ou ele sai de graça na virada">Último ano</span> : undefined}
              extra={[protegido ? 'protegido da multa' : `multa ${formatarDinheiro(valorDaMulta(j.valorMercado))}`, textoContrato].filter(Boolean).join(' • ')}
              acao={
                <span className="flex gap-1">
                  {!copa && (
                  <button
                    type="button"
                    className="botao-pixel fantasma !px-2 !py-0.5 !text-[12px]"
                    disabled={enviando || protegido || resposta === 'recusa'}
                    title={tituloRenovar}
                    onClick={() => pedir(`Renovar com ${j.nome}? Você paga ${formatarDinheiro(luvas)} de luvas agora${resposta === 'luvasDobradas' ? ' (em dobro: ele se acha grande demais para a sua série)' : ''}; ele ${textoPede} e o salário fica em ${formatarDinheiro(novoSalario)} por rodada. Contrato até a temporada ${contratoDepoisDaRenovacao(liga.temporadaAtual)} e protegido da multa nesta temporada.`, () => repo.renovarContrato(j.id), `Contrato de ${j.nome} renovado!`)}
                  >
                    <FileSignature size={12} /> {resposta === 'recusa' ? 'Não renova' : resposta === 'luvasDobradas' ? 'Renovar (luvas x2)' : 'Renovar'}
                  </button>
                  )}
                  <button
                    type="button"
                    className="botao-pixel !px-2 !py-0.5 !text-[12px]"
                    disabled={enviando || !podeVender || venda > maiorCaixaIA || trava > 0}
                    title={trava > 0 ? `Chegou pelo Mercado Aberto: pode ir para a IA daqui a ${trava} rodada${trava > 1 ? 's' : ''}` : !podeVender ? 'O elenco ficaria abaixo de 18 ou sem o mínimo da posição' : venda > maiorCaixaIA ? `Nenhum clube da IA ${copa ? 'da copa' : 'da sua divisão'} tem ${formatarDinheiro(venda)} em caixa agora (a IA junta dinheiro a cada rodada)` : ''}
                    onClick={() => pedir(`Vender ${j.nome} para a IA por ${formatarDinheiro(venda)}?`, () => repo.mercadoVender(j.id), `${j.nome} vendido por ${formatarDinheiro(venda)}.`)}
                  >
                    Vender {formatarDinheiro(venda)}
                  </button>
                </span>
              }
            />
          )
        })}
      </ul>
    </div>
  )
}

/** Cartinhas dos jogadores de um lado da troca: posicao com o lado, OVR, idade, salario e valor. */
function LadoDaTroca({ titulo, ids, porId }: { titulo: string; ids: readonly string[]; porId: ReadonlyMap<string, Jogador> }) {
  return (
    <div className="space-y-1">
      <p className="text-[12px] font-extrabold uppercase text-apagado">{titulo}</p>
      {ids.length === 0 ? (
        <p className="text-[12px] text-apagado">Ninguém (só dinheiro)</p>
      ) : (
        <ul className="space-y-1">
          {ids.map((id) => {
            const j = porId.get(id)
            if (!j) return <li key={id} className="border-2 border-sombra bg-painel px-2 py-1 text-[12px] text-apagado">Jogador que já saiu do clube</li>
            return (
              <li key={id} className="flex items-center gap-2 border-2 border-sombra bg-painel px-2 py-1">
                <span className="titulo-pixel w-9 shrink-0 border-2 border-sombra bg-ouro-vivo/30 text-center text-[18px] leading-6" title="OVR">{j.overall}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-extrabold">{j.nome}</span>
                  <span className="block text-[11px] text-apagado">
                    <PosicaoComLado posicao={j.posicao} realId={j.realId} /> • {j.idade} anos • salário {formatarDinheiro(j.salario)} • vale {formatarDinheiro(j.valorMercado)}
                  </span>
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function Trocas({ liga, clube, clubes, jogadores, enviando, executar }: { liga: LigaResumo; clube: ClubeDaLiga; clubes: readonly Clube[]; jogadores: readonly Jogador[]; enviando: boolean; executar: (a: () => Promise<unknown>, s: string) => Promise<void> }) {
  const { repo } = useJogo()
  const amigos = clubes.filter((c) => c.donoId && c.id !== clube.id)
  const [propostas, setPropostas] = useState<PropostaTroca[]>([])
  const [para, setPara] = useState(amigos[0]?.id ?? '')
  const [oferecidos, setOferecidos] = useState<string[]>([])
  const [pedidos, setPedidos] = useState<string[]>([])
  const [dinheiro, setDinheiro] = useState(0)
  const cutucar = useCutucarSininho(liga.id)
  const porId = useMemo(() => new Map(jogadores.map((j) => [j.id, j])), [jogadores])
  const nomeClube = (id: string) => clubes.find((c) => c.id === id)?.nome ?? '?'

  const carregar = useCallback(async () => {
    try {
      setPropostas(await repo.listarPropostasTroca(liga.id))
    } catch {
      // sem rede: tenta de novo no proximo ciclo
    }
  }, [repo, liga.id])
  useEffect(() => {
    let ativo = true
    const tick = () => {
      if (ativo) void carregar()
    }
    tick()
    const id = window.setInterval(tick, 10_000)
    return () => {
      ativo = false
      window.clearInterval(id)
    }
  }, [carregar])

  const alternar = (lista: string[], definir: (l: string[]) => void, id: string) =>
    definir(lista.includes(id) ? lista.filter((x) => x !== id) : lista.length < REGRAS_MERCADO_ABERTO.maxJogadoresNaTroca ? [...lista, id] : lista)
  const meus = jogadores.filter((j) => j.clubeId === clube.id).sort((a, b) => b.overall - a.overall)
  const dele = jogadores.filter((j) => j.clubeId === para).sort((a, b) => b.overall - a.overall)
  const pendentes = propostas.filter((p) => p.status === 'pendente' && (p.deClubeId === clube.id || p.paraClubeId === clube.id))
  const historico = propostas.filter((p) => p.status !== 'pendente' && (p.deClubeId === clube.id || p.paraClubeId === clube.id)).slice(0, 6)
  const focoTrocas = useFocoPedido<HTMLDivElement>('trocas_pendentes', undefined, pendentes.length > 0)
  // Auditoria E5: o dinheiro da troca vai ate 2,5x o Preco Base dos jogadores envolvidos
  const tetoDinheiro = dinheiroMaximoNaTroca([...oferecidos, ...pedidos].reduce((s, id) => s + (porId.get(id)?.precoBase ?? 0), 0))
  const resumo = (ids: readonly string[]) => (ids.length ? ids.map((id) => porId.get(id)?.nome ?? 'jogador que saiu').join(', ') : 'ninguém')
  const enviar = () =>
    void executar(async () => {
      await repo.proporTroca(para, oferecidos, pedidos, dinheiro)
      cutucar(para)
      setOferecidos([])
      setPedidos([])
      setDinheiro(0)
      await carregar()
    }, 'Proposta enviada! Agora é com ele.')

  if (amigos.length === 0) return <p className="font-texto text-[14px]">Sem outros técnicos na liga: trocas diretas são entre amigos.</p>
  return (
    <div className="space-y-3">
      {pendentes.length > 0 && (
        <div ref={focoTrocas} className="caixa-papel space-y-2 p-3">
          <h4 className="titulo-pixel !text-[22px] !text-tinta">Propostas esperando resposta</h4>
          {pendentes.map((p) => {
            const recebida = p.paraClubeId === clube.id
            const dinheiroTexto = p.dinheiro === 0 ? '' : p.dinheiro > 0 ? ` + ${formatarDinheiro(p.dinheiro)} do ${nomeClube(p.deClubeId)}` : ` + ${formatarDinheiro(-p.dinheiro)} do ${nomeClube(p.paraClubeId)}`
            return (
              <div key={p.id} className="flex flex-wrap items-center gap-2 border-2 border-tinta/30 p-2 font-texto text-[13px]">
                <div className="min-w-[16rem] flex-1 space-y-1.5">
                  <p>
                    <strong>{nomeClube(p.deClubeId)}</strong> oferece {resumo(p.oferecidos)} por {resumo(p.pedidos)} do <strong>{nomeClube(p.paraClubeId)}</strong>
                    {dinheiroTexto}.
                  </p>
                  {/* Teste dos amigos em 2026-12-29: a proposta nao mostrava quem eram os jogadores */}
                  <div className="grid gap-2 sm:grid-cols-[1fr_auto_1fr] sm:items-start">
                    <LadoDaTroca titulo={`Sai do ${nomeClube(p.deClubeId)}`} ids={p.oferecidos} porId={porId} />
                    <ArrowLeftRight size={18} className="mx-auto mt-5 hidden text-apagado sm:block" aria-hidden />
                    <LadoDaTroca titulo={`Sai do ${nomeClube(p.paraClubeId)}`} ids={p.pedidos} porId={porId} />
                  </div>
                </div>
                {recebida ? (
                  <>
                    <button type="button" className="botao-pixel verde !py-0.5" disabled={enviando} onClick={() => void executar(async () => { await repo.responderTroca(p.id, true); cutucar(p.deClubeId); await carregar() }, 'Troca fechada!')}>
                      Aceitar
                    </button>
                    <button type="button" className="botao-pixel fantasma !py-0.5" disabled={enviando} onClick={() => void executar(async () => { await repo.responderTroca(p.id, false); cutucar(p.deClubeId); await carregar() }, 'Proposta recusada.')}>
                      Recusar
                    </button>
                  </>
                ) : (
                  <button type="button" className="botao-pixel fantasma !py-0.5" disabled={enviando} onClick={() => void executar(async () => { await repo.cancelarTroca(p.id); cutucar(p.paraClubeId); await carregar() }, 'Proposta cancelada.')}>
                    Cancelar
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
      <div className="space-y-2 border-2 border-sombra bg-painel p-2">
        <h4 className="titulo-pixel text-[22px]">Nova proposta</h4>
        <div className="flex flex-wrap gap-1">
          {amigos.map((c) => (
            <button key={c.id} type="button" className="aba-pixel flex items-center gap-1" aria-pressed={para === c.id} onClick={() => { setPara(c.id); setPedidos([]) }}>
              <EscudoPixel escudo={c.escudo} escala={1} /> {c.sigla}
            </button>
          ))}
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {[
            { titulo: 'Você oferece', lista: meus, marcados: oferecidos, definir: setOferecidos },
            { titulo: `Você pede do ${nomeClube(para)}`, lista: dele, marcados: pedidos, definir: setPedidos },
          ].map(({ titulo, lista, marcados, definir }) => (
            <div key={titulo}>
              <h5 className="font-texto text-[14px] font-extrabold">
                {titulo} ({marcados.length}/{REGRAS_MERCADO_ABERTO.maxJogadoresNaTroca})
              </h5>
              <ul className="mt-1 max-h-64 space-y-1 overflow-y-auto pr-1">
                {lista.map((j) => (
                  <li key={j.id}>
                    <label className={`flex cursor-pointer items-center gap-2 border-2 px-1 py-0.5 font-texto text-[13px] ${marcados.includes(j.id) ? 'border-ouro-vivo bg-ouro-vivo/25' : 'border-sombra bg-painel'}`}>
                      <input type="checkbox" checked={marcados.includes(j.id)} onChange={() => alternar(marcados, definir, j.id)} />
                      <span className="w-[4.75rem] shrink-0 font-extrabold"><PosicaoComLado posicao={j.posicao} realId={j.realId} /></span>
                      <span className="flex-1 truncate">{j.nome}</span>
                      <span className="font-extrabold">{j.overall}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <label className="flex flex-wrap items-center gap-2 font-texto text-[14px]">
          Dinheiro na troca
          <select className="campo-pixel !w-auto !py-1" value={dinheiro} onChange={(e) => setDinheiro(Number(e.target.value))} aria-label="Dinheiro na troca">
            {[-20, -10, -5, -2, -1, 0, 1, 2, 5, 10, 20].map((m) => (
              <option key={m} value={m * 1_000_000} disabled={Math.abs(m * 1_000_000) > tetoDinheiro}>
                {m === 0 ? 'Sem dinheiro' : m > 0 ? `Você paga ${formatarDinheiro(m * 1_000_000)}` : `Você recebe ${formatarDinheiro(-m * 1_000_000)}`}
              </option>
            ))}
          </select>
          <span className="text-[12px] text-apagado">até {formatarDinheiro(tetoDinheiro)} (2,5x o valor dos jogadores)</span>
        </label>
        <button type="button" className="botao-pixel verde" disabled={enviando || oferecidos.length + pedidos.length === 0 || !para || Math.abs(dinheiro) > tetoDinheiro} onClick={enviar}>
          <ArrowLeftRight size={14} /> Enviar proposta
        </button>
      </div>
      {historico.length > 0 && (
        <ul className="space-y-1 font-texto text-[12px] text-apagado">
          {historico.map((p) => (
            <li key={p.id}>
              {nomeClube(p.deClubeId)} → {nomeClube(p.paraClubeId)}: {resumo(p.oferecidos)} por {resumo(p.pedidos)} — {p.status === 'aceita' ? 'aceita' : p.status === 'recusada' ? 'recusada' : 'cancelada'}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Peneira({ liga, clube, enviando, executar }: { liga: LigaResumo; clube: ClubeDaLiga; enviando: boolean; executar: (a: () => Promise<unknown>, s: string) => Promise<void> }) {
  const { repo } = useJogo()
  const [peneira, setPeneira] = useState<PeneiraDoClube | null | undefined>(undefined)
  const [nivel, setNivel] = useState<NivelPeneira>('boa')
  useEffect(() => {
    let ativo = true
    repo
      .peneiraDaTemporada(liga.id)
      .then((p) => {
        if (ativo) setPeneira(p)
      })
      .catch(() => {
        if (ativo) setPeneira(null)
      })
    return () => {
      ativo = false
    }
  }, [repo, liga.id, liga.temporadaAtual])

  if (peneira === undefined) return <p className="font-texto text-[14px] text-apagado">Chamando os olheiros...</p>
  if (!peneira) {
    return (
      <div className="space-y-3">
        <p className="font-texto text-[14px]">
          Uma vez por temporada o clube abre os portões para a garotada: 3 cartas misteriosas de jovens de 17 a 19 anos, e você escolhe 1 para subir ao elenco. Quanto mais investe, melhores os garotos.
        </p>
        <div className="grid gap-2 sm:grid-cols-3">
          {LISTA_NIVEIS_PENEIRA.map((n) => {
            const d = NIVEIS_PENEIRA[n]
            return (
              <button key={n} type="button" className={`caixa-papel p-3 text-left ${nivel === n ? 'outline outline-4 outline-ouro-vivo' : ''}`} aria-pressed={nivel === n} onClick={() => setNivel(n)}>
                <span className="titulo-pixel block !text-[22px] !text-tinta">{d.nome}</span>
                <span className="block font-texto text-[13px]">
                  OVR {d.ovr[0]} a {d.ovr[1]} • crescem +{d.crescimento[0]} a +{d.crescimento[1]}
                </span>
                <span className="mt-1 block font-texto text-[15px] font-extrabold">{formatarDinheiro(d.custo)}</span>
              </button>
            )
          })}
        </div>
        <button
          type="button"
          className="botao-pixel verde grande"
          disabled={enviando || NIVEIS_PENEIRA[nivel].custo > clube.caixa || clube.caixa < 0}
          onClick={() => void executar(async () => setPeneira(await repo.abrirPeneira(liga.id, nivel)), 'As 3 cartas foram reveladas!')}
        >
          <Sparkles size={16} /> Abrir a peneira ({formatarDinheiro(NIVEIS_PENEIRA[nivel].custo)})
        </button>
      </div>
    )
  }
  return (
    <div className="space-y-3">
      <p className="font-texto text-[14px]">
        {peneira.escolhida === null ? 'Escolha 1 garoto para subir ao elenco (os outros dois seguem a vida).' : 'O garoto escolhido já subiu ao elenco. A próxima peneira é na temporada que vem.'}
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        {peneira.cartas.map((c, i) => {
          const escolhida = peneira.escolhida === i
          const apagada = peneira.escolhida !== null && !escolhida
          return (
            <div
              key={`${c.nome}-${i}`}
              className={`carta-peneira aparecer-devagar caixa-papel flex flex-col items-center gap-1 p-3 text-center ${apagada ? 'opacity-40' : ''} ${escolhida ? 'outline outline-4 outline-ouro-vivo' : ''}`}
              style={{ animationDelay: `${i * 250}ms` }}
            >
              <span className="titulo-pixel !text-[40px] !text-tinta leading-none">{c.overall}</span>
              <span className="font-texto text-[12px] font-extrabold uppercase">{NOME_POSICAO[c.posicao]}</span>
              <span className="font-texto text-[15px] font-extrabold">{c.nome}</span>
              <span className="font-texto text-[12px]">
                {c.idade} anos • potencial {c.potencial}
              </span>
              {peneira.escolhida === null && (
                <button type="button" className="botao-pixel verde mt-1 !py-1" disabled={enviando} onClick={() => void executar(async () => { await repo.escolherNaPeneira(liga.id, i); setPeneira({ ...peneira, escolhida: i }) }, `${c.nome} subiu da base!`)}>
                  Subir ao elenco
                </button>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
