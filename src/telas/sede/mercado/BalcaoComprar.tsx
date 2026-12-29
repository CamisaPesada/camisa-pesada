// Aba Comprar do Mercado Aberto (layout "Balcao de negocios", aprovado pelo dono em 2026-12-27): uma vitrine
// so, em cartas, com todos os caminhos de compra (livres, clubes da IA, multa dos amigos e mundo), filtros
// de origem e posicao, a comparacao com o titular e o "Meu time" ao lado. Negociar abre a Mesa de
// negociacao numa janela. Regras de preco em lib/negociacao e lib/mercadoAberto (as mesmas do banco).
import { FichaDoMercado } from './FichaDoMercado'
import { BadgeDollarSign, Bot, Check, Eye, Globe2, HandCoins, Lock, MessagesSquare, Search, User, UserPlus } from 'lucide-react'
import type { DeOlho } from '../../../dados/mercadoAbertoLocal'
import { useMemo, useState, type ReactNode } from 'react'
import { EscudoPixel } from '../../../componentes/EscudoPixel'
import { PosicaoComLado } from '../../../componentes/SeloLado'
import { TracosNaLista } from '../../../componentes/SeloTracos'
import { useJogo } from '../../../contexto/useJogo'
import { serieParaPreco } from '../../../lib/competicoes'
import { formatarDinheiro } from '../../../lib/formatacao'
import { elencoContinuaCompleto, valorDaMulta } from '../../../lib/mercadoAberto'
import {
  descontoEncalhado,
  descontoLesao,
  exigenciaDaEstrela,
  precoNoMercadoAberto,
  situacaoNaIA,
  type NegociacaoDoJogador,
  type SituacaoNaIA,
} from '../../../lib/negociacao'
import { chaveFormacao, comparacaoComTitular, escalar, lerFormacao, textoGanho, type Escalacao } from '../../../lib/prancheta'
import { reputacaoPeloOvr } from '../../../lib/precoJogador'
import { jogosNoClubeAtual, visaoDosTracos } from '../../../lib/tracos'
import { POSICOES, type Clube, type ClubeDaLiga, type Jogador, type LigaResumo, type Posicao } from '../../../tipos/dominio'
import { MercadoMundial } from './MercadoMundial'
import { ReguaDupla } from '../../../componentes/ReguaDupla'
import { FAIXAS_LIVRES, type FaixasDoComprar } from './faixasDoComprar'
import { MesaNegociacao } from './MesaNegociacao'
import { ENTROSAMENTO } from '../../../lib/temporada/entrosamento'

export type OrigemOferta = 'livre' | 'ia' | 'amigo' | 'mundo'
type FiltroOrigem = 'todos' | OrigemOferta
type Ordem = 'time' | 'ovr' | 'barato' | 'caro'

export interface Selo {
  texto: string
  cor: 'bom' | 'ruim' | 'neutro'
}

/** Um jogador a venda, ja com o preco que o banco cobra e o motivo de nao poder comprar (se houver). */
export interface Oferta {
  j: Jogador
  origem: OrigemOferta
  dono: Clube | undefined
  preco: number
  situacao: SituacaoNaIA | null
  selos: Selo[]
  /** Texto curto no botao travado ('' = pode). */
  bloqueio: string
  salarioDobrado: boolean
  conversa: NegociacaoDoJogador | undefined
}

const SELO_ORIGEM: Readonly<Record<OrigemOferta, { texto: string; classe: string; icone: ReactNode }>> = {
  livre: { texto: 'LIVRE', classe: 'bg-gramado text-papel', icone: <UserPlus size={11} strokeWidth={3} /> },
  ia: { texto: 'CLUBE DA IA', classe: 'bg-celeste text-papel', icone: <MessagesSquare size={11} strokeWidth={3} /> },
  amigo: { texto: 'AMIGO • MULTA', classe: 'bg-perigo text-papel', icone: <BadgeDollarSign size={11} strokeWidth={3} /> },
  mundo: { texto: 'MUNDO', classe: 'bg-ouro-escuro text-papel', icone: <Globe2 size={11} strokeWidth={3} /> },
}

const SELO_SITUACAO: Readonly<Record<SituacaoNaIA, Selo>> = {
  carenciaForte: { texto: 'último da posição: muito caro', cor: 'ruim' },
  carencia: { texto: 'melhor da posição: caro', cor: 'ruim' },
  normal: { texto: 'peça do elenco', cor: 'neutro' },
  sobra: { texto: 'sobra no elenco: barato', cor: 'bom' },
}

const LEGENDA_PRECO: Readonly<Record<OrigemOferta, string>> = { livre: 'Preço Base', ia: 'pedido do clube', mundo: 'pedido do clube', amigo: 'multa à vista' }
const NOME_ORIGEM: Readonly<Record<FiltroOrigem, string>> = { todos: 'Todos', livre: 'Livres', ia: 'Clubes da IA', amigo: 'Amigos (multa)', mundo: 'Mundo' }
/** Cartas mostradas de cada vez ("Mostrar mais" soma outras tantas). */
const POR_PAGINA = 24

function lerGuardado(chave: string): string | null {
  try {
    return localStorage.getItem(chave)
  } catch {
    return null
  }
}

interface Props {
  liga: LigaResumo
  clube: ClubeDaLiga
  jogadores: readonly Jogador[]
  clubesPorId: ReadonlyMap<string, Clube>
  emLeilao: ReadonlySet<string>
  conversas: readonly NegociacaoDoJogador[]
  recarregarConversas: () => void
  /** Quem eu observo (estrela "de olho" nos jogadores dos amigos; o dono fica sabendo quem). */
  deOlho: readonly DeOlho[]
  observar: (jogadorId: string, ligar: boolean) => void
  enviando: boolean
  pedir: (texto: string, acao: () => Promise<unknown>, sucesso: string) => void
  /** Faixas das reguas (item 31): guardadas no Mercado Aberto, ficam ate sair do Mercado. */
  faixas: FaixasDoComprar
  setFaixas: (f: FaixasDoComprar) => void
}

type ChaveFaixa = keyof FaixasDoComprar
const PASSO_FAIXA: Record<ChaveFaixa, number> = { ovr: 1, idade: 1, preco: 50_000, salario: 1_000 }

/** Limites da regua pelos jogadores na vitrine (preco e salario arredondados ao passo). */
function limitesDe(valores: number[], passo: number): [number, number] {
  if (valores.length === 0) return [0, passo]
  const min = Math.floor(Math.min(...valores) / passo) * passo
  const max = Math.ceil(Math.max(...valores) / passo) * passo
  return [min, Math.max(max, min + passo)]
}

export function BalcaoComprar({ liga, clube, jogadores, clubesPorId, emLeilao, conversas, recarregarConversas, deOlho, observar, enviando, pedir, faixas, setFaixas }: Props) {
  const observados = useMemo(() => new Set(deOlho.filter((o) => o.meu).map((o) => o.jogadorId)), [deOlho])
  const { repo } = useJogo()
  const copa = liga.modo === 'copa'
  const mundial = !!liga.copas && !copa
  const [origem, setOrigem] = useState<FiltroOrigem>('todos')
  const [posicao, setPosicao] = useState<Posicao | 'TODOS'>('TODOS')
  const [busca, setBusca] = useState('')
  const [ordem, setOrdem] = useState<Ordem>('time')
  const [soCabe, setSoCabe] = useState(false)
  const [doClube, setDoClube] = useState<string | null>(null)
  const [mostrar, setMostrar] = useState(POR_PAGINA)
  const [mesa, setMesa] = useState<string | null>(null)
  const [ficha, setFicha] = useState<Jogador | null>(null)

  const elenco = useMemo(() => jogadores.filter((j) => j.clubeId === clube.id), [jogadores, clube.id])
  const escalacao = useMemo(() => escalar(elenco, lerFormacao(lerGuardado(chaveFormacao(clube.id)))), [elenco, clube.id])
  const porJogador = useMemo(() => new Map(conversas.map((n) => [n.jogadorId, n])), [conversas])
  const elencos = useMemo(() => {
    const m = new Map<string, Jogador[]>()
    for (const j of jogadores) if (j.clubeId) (m.get(j.clubeId) ?? m.set(j.clubeId, []).get(j.clubeId))?.push(j)
    return m
  }, [jogadores])

  // Todas as ofertas (preco e travas calculados uma vez; os filtros so escolhem)
  const ofertas = useMemo<Oferta[]>(() => {
    const lista: Oferta[] = []
    for (const j of jogadores) {
      if (j.clubeId === clube.id) continue
      const dono = j.clubeId ? clubesPorId.get(j.clubeId) : undefined
      if (!dono) {
        if (j.clubeId || emLeilao.has(j.id)) continue
        const lesao = descontoLesao(j.lesaoRodadas ?? 0)
        const encalhado = descontoEncalhado(j.rodadasLivre ?? 0)
        lista.push({
          j,
          origem: 'livre',
          dono,
          preco: precoNoMercadoAberto(j, null, null, clube.arquetipo),
          situacao: null,
          selos: [...(lesao > 0 ? [{ texto: `no DM -${lesao}%`, cor: 'bom' } as Selo] : []), ...(encalhado > 0 ? [{ texto: `encalhado -${encalhado}%`, cor: 'bom' } as Selo] : [])],
          bloqueio: '',
          salarioDobrado: false,
          conversa: undefined,
        })
        continue
      }
      const elencoDono = elencos.get(dono.id) ?? []
      if (dono.donoId) {
        const protegido = j.protegidoTemporada === liga.temporadaAtual
        const desfalca = !elencoContinuaCompleto(elencoDono.map((x) => x.posicao), [j.posicao])
        lista.push({
          j,
          origem: 'amigo',
          dono,
          preco: valorDaMulta(j.valorMercado),
          situacao: null,
          selos: [{ texto: 'multa 2,5x', cor: 'neutro' }],
          bloqueio: protegido ? 'Contrato renovado' : desfalca ? 'Elenco dele no mínimo' : '',
          salarioDobrado: false,
          conversa: undefined,
        })
        continue
      }
      const conversa = porJogador.get(j.id)
      const situacao = situacaoNaIA(j, elencoDono)
      const exige = exigenciaDaEstrela(j.reputacao ?? reputacaoPeloOvr(j.overall), serieParaPreco(dono.divisao), clube.divisao)
      const naoVende = !elencoContinuaCompleto(elencoDono.map((x) => x.posicao), [j.posicao])
      const lesao = descontoLesao(j.lesaoRodadas ?? 0)
      const pechincha = conversa?.pechincha
      const selos: Selo[] = [SELO_SITUACAO[situacao]]
      if (pechincha != null && pechincha !== 100) selos.push({ texto: `pechincha ${pechincha < 100 ? '-' : '+'}${Math.abs(100 - pechincha)}%`, cor: pechincha < 100 ? 'bom' : 'ruim' })
      if (lesao > 0) selos.push({ texto: `no DM -${lesao}%`, cor: 'bom' })
      if (exige === 'salarioDobrado') selos.push({ texto: 'pede salário dobrado', cor: 'ruim' })
      if (dono.divisao === 'X') selos.push({ texto: 'clube de fora', cor: 'neutro' })
      lista.push({
        j,
        origem: dono.divisao === 'X' ? 'mundo' : 'ia',
        dono,
        preco: precoNoMercadoAberto(j, elencoDono, pechincha ?? null, clube.arquetipo),
        situacao,
        selos,
        bloqueio: exige === 'recusa' ? `Recusa a Série ${clube.divisao}` : naoVende ? 'Clube não vende' : '',
        salarioDobrado: exige === 'salarioDobrado',
        conversa,
      })
    }
    return lista
  }, [jogadores, clube.id, clube.arquetipo, clube.divisao, clubesPorId, emLeilao, elencos, porJogador, liga.temporadaAtual])

  const ganho = (o: Oferta) => {
    const c = comparacaoComTitular(o.j, escalacao)
    return c.tipo === 'vaga' ? 100 : c.tipo === 'fora' ? -100 : c.diferenca
  }
  const termo = busca.trim().toLowerCase()
  const salarioDe = (o: Oferta) => (o.salarioDobrado ? o.j.salario * 2 : o.j.salario)
  const valorDe: Record<ChaveFaixa, (o: Oferta) => number> = { ovr: (o) => o.j.overall, idade: (o) => o.j.idade, preco: (o) => o.preco, salario: salarioDe }
  const limites = {} as Record<ChaveFaixa, [number, number]>
  for (const k of Object.keys(PASSO_FAIXA) as ChaveFaixa[]) limites[k] = limitesDe(ofertas.map(valorDe[k]), PASSO_FAIXA[k])
  /** A faixa vale dentro dos limites de agora (a vitrine muda de uma rodada para outra). */
  const faixaDe = (k: ChaveFaixa): [number, number] => {
    const [a, b] = limites[k]
    const f = faixas[k]
    if (!f) return [a, b]
    const de = Math.min(Math.max(f[0], a), b)
    return [de, Math.max(de, Math.min(f[1], b))]
  }
  const reguasMexidas = (Object.keys(PASSO_FAIXA) as ChaveFaixa[]).filter((k) => faixas[k] !== null)
  const dentroDasFaixas = (o: Oferta) =>
    reguasMexidas.every((k) => {
      const [de, ate] = faixaDe(k)
      const v = valorDe[k](o)
      return v >= de && v <= ate
    })
  const mudarFaixa = (k: ChaveFaixa, v: [number, number]) => {
    const [a, b] = limites[k]
    trocarFiltro(() => setFaixas({ ...faixas, [k]: v[0] <= a && v[1] >= b ? null : v }))
  }
  const filtradas = ofertas
    .filter((o) => origem === 'todos' || o.origem === origem)
    .filter((o) => !doClube || o.dono?.id === doClube)
    .filter((o) => (posicao === 'TODOS' || o.j.posicao === posicao) && (!termo || o.j.nome.toLowerCase().includes(termo)))
    .filter((o) => !soCabe || o.preco <= clube.caixa)
    .filter(dentroDasFaixas)
    .sort((a, b) =>
      ordem === 'barato' ? a.preco - b.preco || b.j.overall - a.j.overall : ordem === 'caro' ? b.preco - a.preco : ordem === 'ovr' ? b.j.overall - a.j.overall || a.preco - b.preco : ganho(b) - ganho(a) || b.j.overall - a.j.overall || a.preco - b.preco,
    )
  const naMesa = mesa ? ofertas.find((o) => o.j.id === mesa) : undefined
  const origens: FiltroOrigem[] = ['todos', 'livre', 'ia', 'amigo', ...(mundial ? (['mundo'] as const) : [])]
  const trocarFiltro = (f: () => void) => {
    f()
    setMostrar(POR_PAGINA)
  }

  const contratar = (o: Oferta) => {
    if (o.origem === 'amigo') pedir(`Pagar a multa de ${formatarDinheiro(o.preco)} e tirar ${o.j.nome} do ${o.dono?.nome}?`, () => repo.pagarMulta(o.j.id), `Multa paga: ${o.j.nome} é seu!`)
    else {
      const salario = o.salarioDobrado ? ` Ele chega pedindo salário dobrado (${formatarDinheiro(o.j.salario * 2)} por rodada).` : ''
      pedir(`Contratar ${o.j.nome} (${o.j.posicao}, OVR ${o.j.overall}) por ${formatarDinheiro(o.preco)}?${salario}`, () => repo.mercadoComprar(o.j.id), `${o.j.nome} chegou ao clube!`)
    }
  }

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_250px] lg:items-start lg:gap-3">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="De onde">
          <span className="mr-1 font-texto text-[12px] font-extrabold text-apagado">DE ONDE</span>
          {origens.map((o) => (
            <button key={o} type="button" className="aba-pixel !px-2 !py-1 !text-[13px]" aria-pressed={origem === o} onClick={() => trocarFiltro(() => { setOrigem(o); setDoClube(null) })}>
              {NOME_ORIGEM[o]}
            </button>
          ))}
          {doClube && (
            <button type="button" className="selo-pixel !bg-ouro-vivo !text-sombra" onClick={() => trocarFiltro(() => setDoClube(null))} aria-label="Mostrar todos os clubes">
              Só {clubesPorId.get(doClube)?.nome ?? 'o clube'} ✕
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Posição">
          <span className="mr-1 font-texto text-[12px] font-extrabold text-apagado">POSIÇÃO</span>
          {(['TODOS', ...POSICOES] as const).map((p) => (
            <button key={p} type="button" className="aba-pixel !px-2 !py-1 !text-[13px]" aria-pressed={posicao === p} onClick={() => trocarFiltro(() => setPosicao(p))}>
              {p}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1">
            <Search size={14} />
            <input className="campo-pixel !w-40 !py-1" placeholder="Nome" value={busca} onChange={(e) => trocarFiltro(() => setBusca(e.target.value))} aria-label="Buscar por nome" />
          </label>
          <select className="campo-pixel !w-auto !py-1" value={ordem} onChange={(e) => trocarFiltro(() => setOrdem(e.target.value as Ordem))} aria-label="Ordenar">
            <option value="time">Ordenar: melhor para o meu time</option>
            <option value="ovr">Ordenar: maior OVR</option>
            <option value="barato">Ordenar: mais barato</option>
            <option value="caro">Ordenar: mais caro</option>
          </select>
          <button type="button" className="aba-pixel !px-2 !py-1 !text-[13px]" aria-pressed={soCabe} onClick={() => trocarFiltro(() => setSoCabe(!soCabe))}>
            Só quem cabe no caixa
          </button>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 border-2 border-sombra bg-painel px-3 pb-2 pt-1 sm:grid-cols-4" role="group" aria-label="Faixas">
          <ReguaDupla titulo="OVR" min={limites.ovr[0]} max={limites.ovr[1]} valor={faixaDe('ovr')} aoMudar={(v) => mudarFaixa('ovr', v)} />
          <ReguaDupla titulo="Idade" min={limites.idade[0]} max={limites.idade[1]} valor={faixaDe('idade')} aoMudar={(v) => mudarFaixa('idade', v)} />
          <ReguaDupla titulo="Preço" min={limites.preco[0]} max={limites.preco[1]} passo={PASSO_FAIXA.preco} valor={faixaDe('preco')} aoMudar={(v) => mudarFaixa('preco', v)} formatar={formatarDinheiro} />
          <ReguaDupla titulo="Salário" min={limites.salario[0]} max={limites.salario[1]} passo={PASSO_FAIXA.salario} valor={faixaDe('salario')} aoMudar={(v) => mudarFaixa('salario', v)} formatar={formatarDinheiro} />
          {reguasMexidas.length > 0 && (
            <button type="button" className="col-span-2 justify-self-start font-texto text-[12px] font-extrabold text-celeste underline sm:col-span-4" onClick={() => trocarFiltro(() => setFaixas(FAIXAS_LIVRES))}>
              Limpar as faixas
            </button>
          )}
        </div>
        {origem === 'mundo' && !doClube && (
          <details className="border-2 border-sombra bg-painel p-2" open={filtradas.length === 0}>
            <summary className="cursor-pointer font-texto text-[14px] font-extrabold">
              <Globe2 size={14} className="mr-1 inline" /> Trazer um clube de fora para negociar
            </summary>
            <div className="mt-2">
              <MercadoMundial
                liga={liga}
                clubes={[...clubesPorId.values()]}
                verElenco={(id) => trocarFiltro(() => { setOrigem('mundo'); setDoClube(id) })}
              />
            </div>
          </details>
        )}
        {filtradas.length === 0 ? (
          <p className="font-texto text-[14px] text-apagado">{origem === 'mundo' ? 'Nenhum clube de fora na liga ainda: traga um acima.' : origem === 'amigo' ? 'Sem jogadores de outros técnicos com esses filtros.' : 'Ninguém com esses filtros.'}</p>
        ) : (
          <>
            <ul className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-4" aria-label="Jogadores à venda">
              {filtradas.slice(0, mostrar).map((o) => (
                <li key={o.j.id}>
                  <CartaOferta o={o} clube={clube} escalacao={escalacao} enviando={enviando} aoNegociar={() => setMesa(o.j.id)} aoContratar={() => contratar(o)} aoVerFicha={() => setFicha(o.j)} deOlho={observados.has(o.j.id)} aoObservar={o.origem === 'amigo' ? () => observar(o.j.id, !observados.has(o.j.id)) : undefined} />
                </li>
              ))}
            </ul>
            <p className="flex flex-wrap items-center gap-2 font-texto text-[12px] text-apagado">
              Mostrando {Math.min(mostrar, filtradas.length)} de {filtradas.length.toLocaleString('pt-BR')}
              {mostrar < filtradas.length && (
                <button type="button" className="botao-pixel fantasma !px-2 !py-0.5 !text-[12px]" onClick={() => setMostrar(mostrar + POR_PAGINA)}>
                  Mostrar mais
                </button>
              )}
            </p>
          </>
        )}
      </div>
      <MeuTime clube={clube} escalacao={escalacao} elenco={elenco.length} conversas={conversas} jogadores={jogadores} aoProcurar={(p) => trocarFiltro(() => setPosicao(p))} />
      {naMesa && (
        <MesaNegociacao
          oferta={naMesa}
          clube={clube}
          escalacao={escalacao}
          elenco={elenco}
          enviando={enviando}
          recarregar={recarregarConversas}
          aoFechar={() => setMesa(null)}
          aoPagar={() => {
            setMesa(null)
            contratar(naMesa)
          }}
        />
      )}
      <FichaDoMercado jogador={ficha} olheiro={clube.arquetipo === 'olheiro'} temporada={liga.temporadaAtual} aoFechar={() => setFicha(null)} />
    </div>
  )
}

export function SeloOrigem({ origem, centro = false }: { origem: OrigemOferta; centro?: boolean }) {
  const s = SELO_ORIGEM[origem]
  return (
    <span className={`flex w-fit items-center gap-1 px-1.5 py-0.5 font-texto text-[10px] font-extrabold ${s.classe} ${centro ? 'mx-auto' : ''}`}>
      {s.icone} {s.texto}
    </span>
  )
}

function CartaOferta({ o, clube, escalacao, enviando, aoNegociar, aoContratar, aoVerFicha, deOlho, aoObservar }: { o: Oferta; clube: ClubeDaLiga; escalacao: Escalacao; enviando: boolean; aoNegociar: () => void; aoContratar: () => void; aoVerFicha: () => void; deOlho: boolean; aoObservar?: () => void }) {
  const { j, dono } = o
  const ganho = textoGanho(j, escalacao)
  const visao = visaoDosTracos(clube.arquetipo === 'olheiro', false, jogosNoClubeAtual(j))
  const semCaixa = clube.caixa < 0 ? 'Caixa no vermelho' : ''
  const negocia = o.origem === 'ia' || o.origem === 'mundo'
  const travado = o.bloqueio || semCaixa || (!negocia && o.preco > clube.caixa ? 'Falta caixa' : '')
  return (
    <article className={`flex h-full flex-col border-4 p-2 ${o.conversa ? 'border-ouro bg-ouro-vivo/15' : 'border-sombra bg-noite-2'}`} aria-label={`${j.nome}, ${j.posicao}, OVR ${j.overall}`}>
      <div className="mb-1 flex min-h-5 items-center justify-end gap-1">
        <span className="flex items-center gap-1">
          <TracosNaLista tracos={j.tracos} visao={visao} />
          {aoObservar && (
            <button
              type="button"
              className={`border-2 px-1 py-0.5 ${deOlho ? 'border-ouro bg-ouro-vivo text-sombra' : 'border-apagado text-apagado hover:text-ouro'}`}
              disabled={enviando}
              onClick={aoObservar}
              aria-pressed={deOlho}
              aria-label={deOlho ? `Tirar o olho de ${j.nome}` : `Ficar de olho em ${j.nome}`}
              title={deOlho ? 'Você está de olho (o dono sabe que é você). Toque para tirar.' : 'Ficar de olho: o dono dele recebe o aviso de que você está de olho (sem valor).'}
            >
              <Eye size={12} strokeWidth={3} />
            </button>
          )}
        </span>
      </div>
      <div className="flex items-end gap-2">
        <p className="titulo-pixel text-[32px] leading-none text-ouro" title="OVR">
          {j.overall}
        </p>
        <p className="pb-0.5 font-texto text-[13px] font-extrabold text-apagado">
          <PosicaoComLado posicao={j.posicao} realId={j.realId} /> • {j.idade} anos
        </p>
      </div>
      <button type="button" className="truncate text-left font-texto text-[15px] font-extrabold underline decoration-dotted underline-offset-2 hover:text-ouro" title={`Ver a ficha de ${j.nome}`} aria-label={`Ver a ficha de ${j.nome}`} onClick={aoVerFicha}>
        {j.nome}
      </button>
      <p className="flex min-h-8 items-center gap-1 font-texto text-[12px] text-apagado">
        {dono ? <EscudoPixel escudo={dono.escudo} escala={1} titulo={dono.nome} /> : <span className="inline-block h-8 w-8 shrink-0 border-2 border-dashed border-apagado" aria-hidden />}
        {/* Pedido do dono em 2026-12-28: robozinho = clube da IA, bonequinho = clube de um tecnico (sem o selo grande) */}
        {dono && (o.origem === 'amigo' ? <User size={13} strokeWidth={3} className="shrink-0 text-perigo" aria-label="Clube de um técnico" /> : <Bot size={13} strokeWidth={3} className="shrink-0 text-celeste" aria-label="Clube da IA" />)}
        <span className="truncate" title={dono ? (o.origem === 'amigo' ? `Clube de ${dono.donoApelido ?? 'um amigo'}` : 'Clube da IA') : undefined}>
          {dono ? (o.origem === 'amigo' ? `${dono.nome} (${dono.donoApelido ?? 'amigo'})` : dono.nome) : 'Sem clube'}
        </span>
      </p>
      <p className={`mt-1 font-texto text-[12px] font-extrabold ${ganho.bom ? 'text-gramado' : 'text-apagado'}`}>{ganho.texto}</p>
      <div className="mt-1 flex min-h-[2.4rem] flex-wrap content-start gap-1">
        {o.selos.map((s) => (
          <span key={s.texto} className={`border-2 px-1 font-texto text-[10px] font-extrabold ${s.cor === 'bom' ? 'border-gramado text-gramado' : s.cor === 'ruim' ? 'border-perigo text-perigo' : 'border-apagado text-apagado'}`}>
            {s.texto}
          </span>
        ))}
      </div>
      <p className="titulo-pixel mt-auto text-[22px] leading-none text-gramado">{formatarDinheiro(o.preco)}</p>
      <p className="font-texto text-[10px] text-apagado">{LEGENDA_PRECO[o.origem]}</p>
      <div className="mt-2">
        {travado ? (
          <button type="button" disabled className="botao-pixel fantasma !w-full !px-2 !py-1 !text-[12px]" title={travado}>
            <Lock size={12} /> {travado}
          </button>
        ) : negocia ? (
          <button type="button" className="botao-pixel !w-full !px-2 !py-1 !text-[13px]" disabled={enviando} onClick={aoNegociar}>
            <MessagesSquare size={13} /> Negociar
          </button>
        ) : o.origem === 'amigo' ? (
          <button type="button" className="botao-pixel !w-full !bg-perigo !px-2 !py-1 !text-[13px] !text-papel" disabled={enviando} onClick={aoContratar}>
            <BadgeDollarSign size={13} /> Pagar multa
          </button>
        ) : (
          <button type="button" className="botao-pixel verde !w-full !px-2 !py-1 !text-[13px]" disabled={enviando} onClick={aoContratar}>
            <HandCoins size={13} /> Contratar
          </button>
        )}
      </div>
    </article>
  )
}

function MeuTime({ clube, escalacao, elenco, conversas, jogadores, aoProcurar }: { clube: ClubeDaLiga; escalacao: Escalacao; elenco: number; conversas: readonly NegociacaoDoJogador[]; jogadores: readonly Jogador[]; aoProcurar: (p: Posicao) => void }) {
  const linhas = POSICOES.flatMap((p) => {
    const vagas = escalacao.vagas.filter((v) => v.posicao === p)
    if (vagas.length === 0) return []
    const titulares = vagas.flatMap((v) => (v.jogador ? [v.jogador] : []))
    const pior = titulares.length < vagas.length ? null : Math.min(...titulares.map((t) => t.overall))
    return [{ p, nomes: titulares.map((t) => t.nome.split(' ').slice(-1)[0]).join(' • ') || 'vaga aberta', pior }]
  })
  const fraco = [...linhas].sort((a, b) => (a.pior ?? -1) - (b.pior ?? -1))[0]
  const negociando = conversas.flatMap((n) => {
    const j = jogadores.find((x) => x.id === n.jogadorId && x.clubeId !== clube.id)
    return j ? [j.nome] : []
  })
  return (
    <aside className="mt-3 space-y-2 border-4 border-sombra bg-painel p-2 lg:sticky lg:top-28 lg:mt-0" aria-label="Meu time">
      <div className="flex items-center gap-2">
        <EscudoPixel escudo={clube.escudo} escala={1} titulo={clube.nome} />
        <div>
          <h4 className="titulo-pixel text-[22px] leading-none text-ouro">Meu time</h4>
          <p className="font-texto text-[11px] text-apagado">
            {escalacao.formacao} • {elenco} no elenco
          </p>
        </div>
      </div>
      <p className="font-texto text-[11px] text-apagado">Titulares por posição (o número é o pior titular da linha). Toque numa linha para ver só essa posição.</p>
      <ul className="space-y-1">
        {linhas.map((l) => (
          <li key={l.p}>
            <button type="button" className="flex w-full items-center gap-2 border-2 border-sombra bg-noite-2 px-2 py-1 text-left font-texto text-[12px]" onClick={() => aoProcurar(l.p)}>
              <span className="w-8 font-extrabold">{l.p}</span>
              <span className="min-w-0 flex-1 truncate">{l.nomes}</span>
              <span className={`titulo-pixel text-[16px] ${l.pior === null ? 'text-perigo' : ''}`}>{l.pior ?? '—'}</span>
              {l.pior !== null && <Check size={12} className="text-gramado" strokeWidth={4} aria-hidden />}
            </button>
          </li>
        ))}
      </ul>
      {fraco && (
        <button type="button" className="w-full border-2 border-dashed border-ouro p-2 text-left font-texto text-[12px]" onClick={() => aoProcurar(fraco.p)}>
          <b className="text-ouro">Ponto fraco:</b> {fraco.p} ({fraco.pior ?? 'vaga aberta'}). Toque para ver só essa posição.
        </button>
      )}
      {negociando.length > 0 && <p className="font-texto text-[12px] text-apagado">Negociando nesta rodada: {negociando.join(', ')}</p>}
      {/* Reforco custa entrosamento (auditoria INV-05) */}
      <p className="font-texto text-[12px] text-apagado">
        Entrosamento <b className="text-tinta">{clube.entrosamento}</b>: cada reforço que chega tira {ENTROSAMENTO.porChegada} na próxima rodada (até {ENTROSAMENTO.chegadasQueContam} contam), e cada jogo devolve +{ENTROSAMENTO.porJogo}.
      </p>
    </aside>
  )
}
