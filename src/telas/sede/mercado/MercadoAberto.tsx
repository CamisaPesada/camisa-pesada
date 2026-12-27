// Mercado durante e entre temporadas (Secao 5 e 7.4 da constituicao): abas Contratar, Meu elenco
// (vender e renovar), Multa rescisoria, Trocas diretas e Peneira da Base. Regras em
// lib/mercadoAberto.ts; o banco confere tudo de novo (mercado_aberto_*, troca_* e peneira_*).
import { serieParaPreco } from '../../../lib/competicoes'
import { ArrowLeftRight, BadgeDollarSign, FileSignature, Gavel, HandCoins, MessagesSquare, Repeat, Search, Sparkles, Sprout, UserPlus } from 'lucide-react'
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import { Dica } from '../../../componentes/Dica'
import { EscudoPixel } from '../../../componentes/EscudoPixel'
import { useJogo } from '../../../contexto/useJogo'
import { useLeiloesDivida } from '../../../contexto/useLeiloesDivida'
import { formatarDinheiro } from '../../../lib/formatacao'
import {
  descontoEncalhado,
  descontoLesao,
  exigenciaDaEstrela,
  NOME_SITUACAO,
  pedidoDeRenovacao,
  precoNoMercadoAberto,
  salarioDaRenovacao,
  situacaoNaIA,
  vendaParaIA,
  type NegociacaoDoJogador,
} from '../../../lib/negociacao'
import { reputacaoPeloOvr } from '../../../lib/precoJogador'
import { Negociar } from './Negociar'
import {
  LISTA_NIVEIS_PENEIRA,
  NIVEIS_PENEIRA,
  REGRAS_MERCADO_ABERTO,
  elencoContinuaCompleto,
  luvasDaRenovacao,
  valorDaMulta,
  type NivelPeneira,
  type PeneiraDoClube,
  type PropostaTroca,
} from '../../../lib/mercadoAberto'
import { som } from '../../../lib/som'
import { NOME_POSICAO, POSICOES, type Clube, type ClubeDaLiga, type Jogador, type LigaResumo, type Posicao } from '../../../tipos/dominio'
import { LeilaoDivida } from './LeilaoDivida'
import { VaiEVemIA } from './VaiEVemIA'
import { MercadoMundial } from './MercadoMundial'
import { PosicaoComLado } from '../../../componentes/SeloLado'
import { TracosNaLista } from '../../../componentes/SeloTracos'
import { jogosNoClubeAtual, visaoDosTracos } from '../../../lib/tracos'

type Aba = 'contratar' | 'elenco' | 'multa' | 'trocas' | 'peneira' | 'divida' | 'ia'
const ABAS: ReadonlyArray<{ id: Aba; nome: string; icone: typeof UserPlus }> = [
  { id: 'contratar', nome: 'Contratar', icone: UserPlus },
  { id: 'elenco', nome: 'Vender e renovar', icone: FileSignature },
  { id: 'multa', nome: 'Multa rescisória (2,5x)', icone: BadgeDollarSign },
  { id: 'trocas', nome: 'Trocas diretas', icone: ArrowLeftRight },
  { id: 'peneira', nome: 'Peneira da Base', icone: Sprout },
  { id: 'divida', nome: 'Leilão da Dívida', icone: Gavel },
  { id: 'ia', nome: 'Vai e vem da IA', icone: Repeat },
]

/** Copa Relampago: sem salarios, temporada nem negocios da IA (sem renovar, Peneira, Leilao da Divida e Vai e vem). */
const ABAS_DA_COPA = ABAS.filter((a) => a.id !== 'peneira' && a.id !== 'divida' && a.id !== 'ia').map((a) => (a.id === 'elenco' ? { ...a, nome: 'Vender' } : a))

const mensagem = (e: unknown, padrao: string) => (e instanceof Error ? e.message : padrao)

interface Props {
  liga: LigaResumo
  clube: ClubeDaLiga
  clubes: readonly Clube[]
  jogadores: readonly Jogador[]
}

/** Quem ve os tracos: o Olheiro, todos; os outros, so os do proprio elenco depois de 3 jogos pelo clube. */
function LinhaJogador({ j, extra, acao, meuClube }: { j: Jogador; extra?: string; acao: React.ReactNode; meuClube: Pick<Clube, 'id' | 'arquetipo'> }) {
  const visao = visaoDosTracos(meuClube.arquetipo === 'olheiro', j.clubeId === meuClube.id, jogosNoClubeAtual(j))
  return (
    <li className="flex flex-wrap items-center gap-2 border-2 border-sombra bg-painel px-2 py-1 font-texto text-[13px]">
      <span className="w-[4.75rem] shrink-0 font-extrabold"><PosicaoComLado posicao={j.posicao} realId={j.realId} /></span>
      <span className="min-w-0 flex-1 truncate">
        {j.nome} <span className="text-apagado">• {j.idade} anos</span>
        {extra && <span className="ml-1 text-[12px] text-apagado">• {extra}</span>}
      </span>
      <TracosNaLista tracos={j.tracos} visao={visao} />
      <span className="titulo-pixel w-8 text-right text-[18px]" title="OVR">
        {j.overall}
      </span>
      {acao}
    </li>
  )
}

export function MercadoAberto({ liga, clube, clubes, jogadores }: Props) {
  const { avisar } = useJogo()
  const [aba, setAba] = useState<Aba>('contratar')
  const copa = liga.modo === 'copa'
  const [enviando, setEnviando] = useState(false)
  const [confirmar, setConfirmar] = useState<{ texto: string; acao: () => Promise<unknown>; sucesso: string } | null>(null)
  const clubesPorId = useMemo(() => new Map(clubes.map((c) => [c.id, c])), [clubes])
  const elenco = useMemo(() => jogadores.filter((j) => j.clubeId === clube.id).sort((a, b) => POSICOES.indexOf(a.posicao) - POSICOES.indexOf(b.posicao) || b.overall - a.overall), [jogadores, clube.id])
  const posicoes = useMemo(() => elenco.map((j) => j.posicao), [elenco])
  const { leiloes, recarregar } = useLeiloesDivida(liga.id, `${liga.temporadaAtual}:${liga.rodadaAtual}:${clube.caixa}:${elenco.length}`)
  const emLeilao = useMemo(() => new Set(leiloes.filter((l) => l.status === 'aberto').map((l) => l.jogadorId)), [leiloes])
  const leiloesAbertos = emLeilao.size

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
    }
  }
  const pedir = (texto: string, acao: () => Promise<unknown>, sucesso: string) => setConfirmar({ texto, acao, sucesso })

  return (
    <section className="mt-4 space-y-3" aria-label="Mercado durante a temporada">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="titulo-pixel text-[26px] text-ouro">Mercado Aberto</h3>
        <span className="font-texto text-[13px] text-apagado">
          Caixa: <strong className={clube.caixa < 0 ? 'text-perigo' : 'text-texto'}>{formatarDinheiro(clube.caixa)}</strong> • Elenco: {elenco.length}
        </span>
        <Dica texto={copa ? 'O Mercado fecha enquanto a bola rola: entre uma rodada e outra da copa dá para contratar, vender, pagar multas e trocar.' : 'O Mercado fecha enquanto a bola rola: entre uma rodada e outra (e entre as temporadas) dá para contratar, vender, pagar multas, trocar e fazer a Peneira.'}>
          <span className="cursor-help font-texto text-[12px] text-apagado underline decoration-dotted">Quando abre?</span>
        </Dica>
      </div>
      <nav className="flex flex-wrap gap-1" role="tablist" aria-label="Mercado aberto">
        {(copa ? ABAS_DA_COPA : ABAS).map(({ id, nome, icone: Icone }) => (
          <button key={id} type="button" role="tab" aria-selected={aba === id} className="aba-pixel" onClick={() => setAba(id)}>
            <Icone size={14} className="mr-1 inline" />
            {nome}
            {id === 'divida' && leiloesAbertos > 0 && <span className="ml-1 bg-perigo-escuro px-1 text-white">{leiloesAbertos}</span>}
          </button>
        ))}
      </nav>

      {confirmar && (
        <div className="caixa-papel flex flex-wrap items-center gap-2 p-3 font-texto text-[14px]" role="alertdialog" aria-label="Confirmar">
          <span className="flex-1">{confirmar.texto}</span>
          <button type="button" className="botao-pixel verde !py-1" disabled={enviando} onClick={() => void executar(confirmar.acao, confirmar.sucesso)}>
            Confirmar
          </button>
          <button type="button" className="botao-pixel fantasma !py-1" disabled={enviando} onClick={() => setConfirmar(null)}>
            Cancelar
          </button>
        </div>
      )}

      {aba === 'contratar' && <Contratar liga={liga} clube={clube} jogadores={jogadores} clubesPorId={clubesPorId} emLeilao={emLeilao} enviando={enviando} pedir={pedir} />}
      {aba === 'elenco' && <MeuElenco liga={liga} clube={clube} clubes={clubes} elenco={elenco} posicoes={posicoes} enviando={enviando} pedir={pedir} />}
      {aba === 'multa' && <Multa liga={liga} clube={clube} jogadores={jogadores} clubesPorId={clubesPorId} enviando={enviando} pedir={pedir} />}
      {aba === 'trocas' && <Trocas liga={liga} clube={clube} clubes={clubes} jogadores={jogadores} enviando={enviando} executar={executar} />}
      {aba === 'peneira' && <Peneira liga={liga} clube={clube} enviando={enviando} executar={executar} />}
      {aba === 'divida' && <LeilaoDivida liga={liga} clube={clube} clubesPorId={clubesPorId} jogadores={jogadores} leiloes={leiloes} recarregar={recarregar} enviando={enviando} executar={executar} />}
      {aba === 'ia' && <VaiEVemIA ligaId={liga.id} rodadaAtual={liga.rodadaAtual} clubesPorId={clubesPorId} />}
    </section>
  )

}

function Contratar({ liga, clube, jogadores, clubesPorId, emLeilao, enviando, pedir }: { liga: LigaResumo; clube: ClubeDaLiga; jogadores: readonly Jogador[]; clubesPorId: Map<string, Clube>; emLeilao: ReadonlySet<string>; enviando: boolean; pedir: (t: string, a: () => Promise<unknown>, s: string) => void }) {
  const { repo } = useJogo()
  const [posicao, setPosicao] = useState<Posicao | 'TODOS'>('TODOS')
  const [busca, setBusca] = useState('')
  const [origem, setOrigem] = useState<'livres' | 'ia' | 'mundo'>('livres')
  // Lista de um clube so (o clube de fora que acabou de chegar pelo mercado mundial)
  const [doClube, setDoClube] = useState<string | null>(null)
  const mundial = !!liga.copas && liga.modo !== 'copa'
  const [aberto, setAberto] = useState<string | null>(null)
  // Propostas e pechinchas desta rodada (o pedido mostrado e o mesmo que o banco cobra)
  const [conversas, setConversas] = useState<readonly NegociacaoDoJogador[]>([])
  const [versao, setVersao] = useState(0)
  const recarregar = useCallback(() => setVersao((v) => v + 1), [])
  useEffect(() => {
    let vivo = true
    repo.minhasNegociacoes(liga.id).then((n) => vivo && setConversas(n), () => vivo && setConversas([]))
    return () => {
      vivo = false
    }
  }, [repo, liga.id, liga.temporadaAtual, liga.rodadaAtual, versao, clube.caixa])
  const porJogador = useMemo(() => new Map(conversas.map((n) => [n.jogadorId, n])), [conversas])
  const elencos = useMemo(() => {
    const m = new Map<string, Jogador[]>()
    for (const j of jogadores) if (j.clubeId) (m.get(j.clubeId) ?? m.set(j.clubeId, []).get(j.clubeId))?.push(j)
    return m
  }, [jogadores])
  const lista = jogadores
    .filter((j) => (origem === 'livres' ? j.clubeId === null && !emLeilao.has(j.id) : !!j.clubeId && !clubesPorId.get(j.clubeId)?.donoId && (!doClube || j.clubeId === doClube)))
    .filter((j) => (posicao === 'TODOS' || j.posicao === posicao) && j.nome.toLowerCase().includes(busca.trim().toLowerCase()))
    .sort((a, b) => b.overall - a.overall)
    .slice(0, 40)
  return (
    <div className="caixa-rpg space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="aba-pixel" aria-pressed={origem === 'livres'} onClick={() => setOrigem('livres')}>
          Livres (Preço Base)
        </button>
        <button type="button" className="aba-pixel" aria-pressed={origem === 'ia'} onClick={() => setOrigem('ia')}>
          Clubes da IA (negociável)
        </button>
        {mundial && (
          <button type="button" className="aba-pixel" aria-pressed={origem === 'mundo'} onClick={() => setOrigem('mundo')}>
            Mercado mundial
          </button>
        )}
        {origem === 'ia' && doClube && (
          <button type="button" className="selo-pixel !bg-ouro-vivo !text-sombra" onClick={() => setDoClube(null)} aria-label="Mostrar todos os clubes da IA">
            Só {clubesPorId.get(doClube)?.nome ?? 'o clube'} ✕
          </button>
        )}
        {origem !== 'mundo' && (
          <>
            <select className="campo-pixel !w-auto !py-1" value={posicao} onChange={(e) => setPosicao(e.target.value as Posicao | 'TODOS')} aria-label="Posição">
              <option value="TODOS">Todas as posições</option>
              {POSICOES.map((p) => (
                <option key={p} value={p}>
                  {NOME_POSICAO[p]}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-1">
              <Search size={14} />
              <input className="campo-pixel !w-40 !py-1" placeholder="Nome" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar por nome" />
            </label>
          </>
        )}
      </div>
      {origem === 'mundo' ? (
        <MercadoMundial
          liga={liga}
          clubes={[...clubesPorId.values()]}
          verElenco={(id) => {
            setDoClube(id)
            setOrigem('ia')
          }}
        />
      ) : (
      <>
      <p className="font-texto text-[12px] text-apagado">
        {origem === 'ia'
          ? 'O clube da IA pede pela necessidade: o último da posição sai caro, quem sobra sai barato. Dá para fazer proposta (até 3 por rodada) e pechinchar no d100. Só vende se continuar com 18 e os mínimos; craque da Série A pode recusar divisão menor ou pedir salário dobrado.'
          : 'Livre pelo Preço Base; no DM ou encalhado há algumas rodadas sai mais barato.'}
      </p>
      {lista.length === 0 ? (
        <p className="font-texto text-[14px] text-apagado">Ninguém com esses filtros.</p>
      ) : (
        <ul className="space-y-1">
          {lista.map((j) => {
            const dono = j.clubeId ? clubesPorId.get(j.clubeId) : undefined
            const elencoDono = dono ? (elencos.get(dono.id) ?? []) : null
            const conversa = porJogador.get(j.id)
            const preco = precoNoMercadoAberto(j, elencoDono, conversa?.pechincha ?? null, clube.arquetipo)
            const exige = exigenciaDaEstrela(j.reputacao ?? reputacaoPeloOvr(j.overall), serieParaPreco(dono?.divisao ?? null), clube.divisao)
            const naoVende = !!elencoDono && !elencoContinuaCompleto(elencoDono.map((x) => x.posicao), [j.posicao])
            const descontos = [
              descontoLesao(j.lesaoRodadas ?? 0) > 0 ? `no DM -${descontoLesao(j.lesaoRodadas ?? 0)}%` : '',
              !dono && descontoEncalhado(j.rodadasLivre ?? 0) > 0 ? `encalhado -${descontoEncalhado(j.rodadasLivre ?? 0)}%` : '',
            ].filter(Boolean)
            const extra = [dono ? `${dono.nome} (${NOME_SITUACAO[situacaoNaIA(j, elencoDono ?? [])]})` : 'sem clube', ...descontos, exige === 'salarioDobrado' ? 'pede salário dobrado' : ''].filter(Boolean).join(' • ')
            const bloqueio = exige === 'recusa' ? `O craque não quer jogar na Série ${clube.divisao}` : naoVende ? 'O clube da IA ficaria abaixo de 18 ou sem o mínimo da posição' : ''
            const textoSalario = exige === 'salarioDobrado' ? ` Ele chega pedindo salário dobrado (${formatarDinheiro(j.salario * 2)} por rodada).` : ''
            return (
              <Fragment key={j.id}>
                <LinhaJogador
                  j={j}
                  meuClube={clube}
                  extra={extra}
                  acao={
                    <span className="flex gap-1">
                      {dono && (
                        <button
                          type="button"
                          className="botao-pixel fantasma !px-2 !py-0.5 !text-[12px]"
                          aria-expanded={aberto === j.id}
                          disabled={enviando || !!bloqueio || clube.caixa < 0}
                          title={bloqueio}
                          onClick={() => setAberto(aberto === j.id ? null : j.id)}
                        >
                          <MessagesSquare size={12} /> Negociar
                        </button>
                      )}
                      <button
                        type="button"
                        className="botao-pixel verde !px-2 !py-0.5 !text-[13px]"
                        disabled={enviando || preco > clube.caixa || clube.caixa < 0 || !!bloqueio}
                        title={bloqueio}
                        onClick={() => pedir(`Contratar ${j.nome} (${j.posicao}, OVR ${j.overall}) por ${formatarDinheiro(preco)}?${textoSalario}`, () => repo.mercadoComprar(j.id), `${j.nome} chegou ao clube!`)}
                      >
                        <HandCoins size={12} /> {formatarDinheiro(preco)}
                      </button>
                    </span>
                  }
                />
                {aberto === j.id && dono && (
                  <li>
                    <Negociar j={j} pedido={preco} caixa={clube.caixa} conversa={conversa} salarioDobrado={exige === 'salarioDobrado'} recarregar={recarregar} />
                  </li>
                )}
              </Fragment>
            )
          })}
        </ul>
      )}
      </>
      )}
    </div>
  )
}

function MeuElenco({ liga, clube, clubes, elenco, posicoes, enviando, pedir }: { liga: LigaResumo; clube: ClubeDaLiga; clubes: readonly Clube[]; elenco: readonly Jogador[]; posicoes: readonly Posicao[]; enviando: boolean; pedir: (t: string, a: () => Promise<unknown>, s: string) => void }) {
  const { repo } = useJogo()
  const copa = liga.modo === 'copa'
  // Maior caixa entre os clubes da IA da divisao: a venda so passa se alguem puder pagar
  const maiorCaixaIA = Math.max(0, ...clubes.filter((c) => !c.donoId && c.divisao === clube.divisao).map((c) => c.caixa))
  return (
    <div className="caixa-rpg space-y-2">
      <p className="font-texto text-[13px] text-apagado">
        Vender para a IA rende {Math.round(REGRAS_MERCADO_ABERTO.fatorVendaIA * 100)}% do Preço Base (compra o clube da IA {copa ? 'da copa' : 'da sua divisão'} que mais precisa da posição).
        {' '}Quem está no DM sai mais barato e quem chegou pelo Mercado Aberto só pode ir para a IA depois de 5 rodadas.
        {copa ? ' Na copa não há renovação: qualquer amigo pode pagar a multa rescisória.' : ` A IA junta dinheiro a cada rodada (metade da cota de TV). Renovar custa luvas de ${Math.round(REGRAS_MERCADO_ABERTO.luvasRenovacao * 100)}% do valor de mercado na hora; o jogador pede de -12% a +15% no salário, pela fase dele, e fica protegido da multa rescisória até o fim da temporada.`}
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
          return (
            <LinhaJogador
              key={j.id}
              j={j}
              meuClube={clube}
              extra={protegido ? 'protegido da multa' : `multa ${formatarDinheiro(valorDaMulta(j.valorMercado))}`}
              acao={
                <span className="flex gap-1">
                  {!copa && (
                  <button
                    type="button"
                    className="botao-pixel fantasma !px-2 !py-0.5 !text-[12px]"
                    disabled={enviando || protegido}
                    title={protegido ? 'Já renovado nesta temporada' : `Luvas de ${formatarDinheiro(luvasDaRenovacao(j.valorMercado))} na hora; ele ${textoPede}: salário de ${formatarDinheiro(j.salario)} para ${formatarDinheiro(novoSalario)} por rodada`}
                    onClick={() => pedir(`Renovar com ${j.nome}? Você paga ${formatarDinheiro(luvasDaRenovacao(j.valorMercado))} de luvas agora; ele ${textoPede} e o salário fica em ${formatarDinheiro(novoSalario)} por rodada. Protegido da multa nesta temporada.`, () => repo.renovarContrato(j.id), `Contrato de ${j.nome} renovado!`)}
                  >
                    <FileSignature size={12} /> Renovar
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

function Multa({ liga, clube, jogadores, clubesPorId, enviando, pedir }: { liga: LigaResumo; clube: ClubeDaLiga; jogadores: readonly Jogador[]; clubesPorId: Map<string, Clube>; enviando: boolean; pedir: (t: string, a: () => Promise<unknown>, s: string) => void }) {
  const { repo } = useJogo()
  const amigos = [...clubesPorId.values()].filter((c) => c.donoId && c.id !== clube.id)
  const [alvo, setAlvo] = useState<string>(amigos[0]?.id ?? '')
  const doAlvo = jogadores.filter((j) => j.clubeId === alvo).sort((a, b) => b.overall - a.overall)
  const posicoesAlvo = doAlvo.map((j) => j.posicao)
  if (amigos.length === 0) return <p className="caixa-rpg font-texto text-[14px]">Sem outros técnicos na liga: a multa rescisória é entre amigos.</p>
  return (
    <div className="caixa-rpg space-y-2">
      <p className="font-texto text-[13px] text-apagado">
        Pague à vista 2,5x o valor de mercado e leve o jogador de um amigo. Contrato renovado protege; o elenco dele nunca fica abaixo de 18 nem sem o mínimo da posição.
      </p>
      <div className="flex flex-wrap gap-1">
        {amigos.map((c) => (
          <button key={c.id} type="button" className="aba-pixel flex items-center gap-1" aria-pressed={alvo === c.id} onClick={() => setAlvo(c.id)}>
            <EscudoPixel escudo={c.escudo} escala={1} /> {c.sigla}
          </button>
        ))}
      </div>
      <ul className="space-y-1">
        {doAlvo.map((j) => {
          const multa = valorDaMulta(j.valorMercado)
          const protegido = j.protegidoTemporada === liga.temporadaAtual
          const desfalca = !elencoContinuaCompleto(posicoesAlvo, [j.posicao])
          return (
            <LinhaJogador
              key={j.id}
              j={j}
              meuClube={clube}
              extra={protegido ? 'contrato renovado' : desfalca ? 'elenco dele no mínimo' : undefined}
              acao={
                <button
                  type="button"
                  className="botao-pixel vermelho !px-2 !py-0.5 !text-[12px]"
                  disabled={enviando || protegido || desfalca || multa > clube.caixa || clube.caixa < 0}
                  onClick={() => pedir(`Pagar a multa de ${formatarDinheiro(multa)} e tirar ${j.nome} do ${clubesPorId.get(alvo)?.nome}?`, () => repo.pagarMulta(j.id), `Multa paga: ${j.nome} é seu!`)}
                >
                  <BadgeDollarSign size={12} /> {formatarDinheiro(multa)}
                </button>
              }
            />
          )
        })}
      </ul>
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
  const resumo = (ids: readonly string[]) => (ids.length ? ids.map((id) => porId.get(id)?.nome ?? 'jogador que saiu').join(', ') : 'ninguém')
  const enviar = () =>
    void executar(async () => {
      await repo.proporTroca(para, oferecidos, pedidos, dinheiro)
      setOferecidos([])
      setPedidos([])
      setDinheiro(0)
      await carregar()
    }, 'Proposta enviada! Agora é com ele.')

  if (amigos.length === 0) return <p className="caixa-rpg font-texto text-[14px]">Sem outros técnicos na liga: trocas diretas são entre amigos.</p>
  return (
    <div className="space-y-3">
      {pendentes.length > 0 && (
        <div className="caixa-papel space-y-2 p-3">
          <h4 className="titulo-pixel !text-[22px] !text-tinta">Propostas esperando resposta</h4>
          {pendentes.map((p) => {
            const recebida = p.paraClubeId === clube.id
            const dinheiroTexto = p.dinheiro === 0 ? '' : p.dinheiro > 0 ? ` + ${formatarDinheiro(p.dinheiro)} do ${nomeClube(p.deClubeId)}` : ` + ${formatarDinheiro(-p.dinheiro)} do ${nomeClube(p.paraClubeId)}`
            return (
              <div key={p.id} className="flex flex-wrap items-center gap-2 border-2 border-tinta/30 p-2 font-texto text-[13px]">
                <span className="flex-1">
                  <strong>{nomeClube(p.deClubeId)}</strong> oferece {resumo(p.oferecidos)} por {resumo(p.pedidos)} do <strong>{nomeClube(p.paraClubeId)}</strong>
                  {dinheiroTexto}.
                </span>
                {recebida ? (
                  <>
                    <button type="button" className="botao-pixel verde !py-0.5" disabled={enviando} onClick={() => void executar(async () => { await repo.responderTroca(p.id, true); await carregar() }, 'Troca fechada!')}>
                      Aceitar
                    </button>
                    <button type="button" className="botao-pixel fantasma !py-0.5" disabled={enviando} onClick={() => void executar(async () => { await repo.responderTroca(p.id, false); await carregar() }, 'Proposta recusada.')}>
                      Recusar
                    </button>
                  </>
                ) : (
                  <button type="button" className="botao-pixel fantasma !py-0.5" disabled={enviando} onClick={() => void executar(async () => { await repo.cancelarTroca(p.id); await carregar() }, 'Proposta cancelada.')}>
                    Cancelar
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
      <div className="caixa-rpg space-y-2">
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
              <option key={m} value={m * 1_000_000}>
                {m === 0 ? 'Sem dinheiro' : m > 0 ? `Você paga ${formatarDinheiro(m * 1_000_000)}` : `Você recebe ${formatarDinheiro(-m * 1_000_000)}`}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="botao-pixel verde" disabled={enviando || oferecidos.length + pedidos.length === 0 || !para} onClick={enviar}>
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

  if (peneira === undefined) return <p className="caixa-rpg font-texto text-[14px] text-apagado">Chamando os olheiros...</p>
  if (!peneira) {
    return (
      <div className="caixa-rpg space-y-3">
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
    <div className="caixa-rpg space-y-3">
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
