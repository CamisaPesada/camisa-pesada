// Criar Nova Liga em passos (decisao do dono em 2026-12-21, esboco "Modos de jogo" aprovado):
// 1. Modo de jogo (Carreira do Heroi, Clube Real "em breve", Copa Relampago) -> 2. Regras do modo
// -> Criar. Deixa claro que existem 3 modos e que cada um e uma liga separada.
import { NOME_RITMO_MERCADO, RITMOS_MERCADO } from '../../lib/mercado'
import type { RitmoMercado } from '../../tipos/dominio'
import { ArrowLeft, ArrowRight, Trophy } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Modal } from '../../componentes/Modal'
import { useJogo } from '../../contexto/useJogo'
import { carregarBanco } from '../../dados/bancoReal'
import { BASE_DAS_LIGAS_NOVAS } from '../../lib/atributos'
import {
  CONFIG_COPA_PADRAO,
  DICA_VAGAS_IA,
  NOME_FASE_COPA,
  NOME_VAGAS_IA,
  TAMANHOS_COPA,
  VAGAS_IA_COPA,
  FASES_MATA_MATA_COPA,
  clubesDaCopa,
  gruposDaCopa,
  jogosAteAFinal,
  opcoesDeOrcamentoCopa,
  orcamentoRecomendadoCopa,
  primeiraFaseMataMata,
} from '../../lib/copa'
import { CLUBES_POR_DIVISAO, SERIE_C, TOTAL_CLUBES, rodadasPrimeiraFase } from '../../lib/divisoes'
import { ORCAMENTO_PADRAO } from '../../lib/economia'
import { DURACAO_PADRAO, LIMITES_DURACAO, type DuracaoPartida } from '../../lib/duracaoPartida'
import { ESTADIOS_ESPECIAIS, NOME_ESTADIO_ESPECIAL } from '../../lib/estadio/clubesReais'
import { formatarDinheiro } from '../../lib/formatacao'
import { montarLigaReal } from '../../lib/ligaReal'
import { navegar } from '../../lib/rota'
import { som } from '../../lib/som'
import type { ConfigCopa, FormatoLiga, ModoLiga, NovaLiga } from '../../tipos/dominio'

// ------------------------------------------------------------------ icones e selos

const CORES_PIXEL: Readonly<Record<string, string>> = {
  K: '#2b1d12',
  R: '#c0392b',
  W: '#fffcf3',
  b: '#8a6a3a',
  G: '#1b6a2f',
  Y: '#f8d030',
  d: '#c89028',
}

type ModoNaTela = ModoLiga | 'clube_real'

const ICONES: Readonly<Record<ModoNaTela, readonly string[]>> = {
  carreira: [
    '..KKK..KKK..',
    '.KRWRKKRWRK.',
    'KRWRWRWRWRWK',
    'KRWRWRWRWRWK',
    '.KKWRWRWRKK.',
    '..KRWRWRWK..',
    '..KWRbRWRK..',
    '..KRbbbRWK..',
    '..KWRWbbRK..',
    '..KRWRWRWK..',
    '..KKKKKKKK..',
  ],
  clube_real: [
    'KKKKKKKKKKKK',
    'KGGGGGGGGGGK',
    'KGWWGGGGWWGK',
    'KGGGWWWWGGGK',
    'KGGGWYYWGGGK',
    'KGGGWYYWGGGK',
    'KGGGGWWGGGGK',
    '.KGGGGGGGGK.',
    '..KGGGGGGK..',
    '...KKGGKK...',
    '.....KK.....',
  ],
  copa: [
    'KKKKKKKKKKKK',
    'KYYYYYYYYYYK',
    'KYdYYYYYYdYK',
    '.KYYYYYYYYK.',
    '..KYYYYYYK..',
    '...KYYYYK...',
    '....KYYK....',
    '.....KK.....',
    '....KYYK....',
    '...KKKKKK...',
    '..KddddddK..',
    '..KKKKKKKK..',
  ],
}

function IconeModo({ modo, tamanho = 6 }: { modo: ModoNaTela; tamanho?: number }) {
  const linhas = ICONES[modo]
  const largura = linhas[0].length
  return (
    <svg width={largura * tamanho} height={linhas.length * tamanho} viewBox={`0 0 ${largura} ${linhas.length}`} shapeRendering="crispEdges" aria-hidden>
      {linhas.flatMap((linha, y) =>
        [...linha].map((c, x) => (CORES_PIXEL[c] ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={CORES_PIXEL[c]} /> : null)),
      )}
    </svg>
  )
}

/** Selo do modo nos cartoes de Minhas Ligas e Ligas Abertas. */
export function SeloModo({ modo }: { modo: ModoLiga }) {
  return modo === 'copa' ? (
    <span className="selo-pixel !border-sombra !bg-ouro-vivo !text-sombra">COPA</span>
  ) : (
    <span className="selo-pixel !border-sombra !bg-perigo-vivo !text-white">CARREIRA</span>
  )
}

// ------------------------------------------------------------------ passo 1: modo

const MODOS: ReadonlyArray<{ id: ModoNaTela; nome: string; selo: string; texto: string; duracao: string; chips: readonly string[]; pronto: boolean }> = [
  {
    id: 'carreira',
    nome: 'Carreira do Herói',
    selo: 'CLÁSSICO',
    texto: 'Crie seu clube do zero na Forja, monte o elenco no leilão e suba da Série C até a Série A.',
    duracao: 'Longo: temporadas infinitas',
    chips: ['Clube criado', 'Leilão', 'Estádio evolui'],
    pronto: true,
  },
  {
    id: 'clube_real',
    nome: 'Clube Real',
    selo: 'EM BREVE',
    texto: 'Assuma qualquer clube real, da Série A à C, com o elenco de verdade. Cumpra as metas da diretoria ou seja demitido.',
    duracao: 'Longo: temporadas infinitas',
    chips: ['Clube real', 'Metas', 'Demissão'],
    pronto: false,
  },
  {
    id: 'copa',
    nome: 'Copa Relâmpago',
    selo: 'NOVO',
    texto: 'Torneio curto com o seu clube: grupos em pontos corridos e mata-mata até a final.',
    duracao: 'Curto: 1 ou 2 noites',
    chips: ['8, 16 ou 32 clubes', 'Leilão rápido', 'Final em campo neutro'],
    pronto: true,
  },
]

function EscolhaDoModo({ modo, setModo, continuar }: { modo: ModoLiga; setModo: (m: ModoLiga) => void; continuar: () => void }) {
  const escolhido = MODOS.find((m) => m.id === modo)
  return (
    <>
      <span className="rotulo-pixel">Escolha como vocês vão jogar</span>
      <div className="grid gap-3 sm:grid-cols-3">
        {MODOS.map((m) => {
          const sel = m.id === modo
          return (
            <button
              key={m.id}
              type="button"
              disabled={!m.pronto}
              aria-pressed={sel}
              onClick={() => {
                if (m.id === 'clube_real') return
                som.clique()
                setModo(m.id)
              }}
              className={`relative mt-2 flex flex-col gap-2 border-4 p-3 pt-4 text-left ${
                sel ? '-translate-x-0.5 -translate-y-0.5 border-ouro bg-painel-2 shadow-[4px_4px_0_var(--sombra)]' : 'border-sombra bg-noite-2'
              } ${m.pronto ? 'hover:border-ouro' : 'cursor-not-allowed opacity-70'}`}
            >
              <span
                className={`selo-pixel absolute -top-3 right-2 !border-sombra ${
                  m.id === 'copa' ? '!bg-gramado-vivo !text-sombra' : m.pronto ? '!bg-painel !text-texto' : '!bg-noite-2 !text-apagado'
                }`}
              >
                {m.selo}
              </span>
              <span className="flex h-20 items-center justify-center border-2 border-dashed border-borda bg-noite">
                <IconeModo modo={m.id} />
              </span>
              <span className="titulo-pixel text-[26px] leading-none">{m.nome}</span>
              <span className="font-texto text-[14px] leading-snug">{m.texto}</span>
              <span className="font-texto text-[13px] font-extrabold text-ouro">⏱ {m.duracao}</span>
              <span className="mt-auto flex flex-wrap gap-1">
                {m.chips.map((c) => (
                  <span key={c} className="border-2 border-borda bg-painel px-1.5 font-texto text-[11px] font-extrabold">
                    {c}
                  </span>
                ))}
              </span>
            </button>
          )
        })}
      </div>
      <p className="mt-4 border-4 border-borda bg-noite-2 p-3 font-texto text-[14px]">
        <b>Dá para ter várias ligas:</b> cada modo é uma liga separada, e todas aparecem em Minhas Ligas com o selo do modo.
      </p>
      <button type="button" className="botao-pixel grande verde mt-4 w-full" onClick={continuar}>
        Continuar com {escolhido?.nome} <ArrowRight size={18} strokeWidth={3} />
      </button>
    </>
  )
}

// ------------------------------------------------------------------ passo 2: regras

/** Selo das escolhas recomendadas (item 44): ja vem marcado ao abrir o passo 2. */
function SeloRecomendado() {
  return <span className="mt-0.5 block whitespace-nowrap font-texto text-[10px] font-extrabold text-gramado">★ recomendado</span>
}

function Opcao({ ativo, onClick, children, recomendado = false }: { ativo: boolean; onClick: () => void; children: ReactNode; recomendado?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={ativo}
      className={`border-4 p-2 text-center font-texto text-[14px] ${ativo ? 'border-ouro bg-painel-2 text-ouro' : 'border-sombra bg-noite-2'}`}
    >
      {children}
      {recomendado && <SeloRecomendado />}
    </button>
  )
}

function RegrasCarreira({ formato, setFormato, orcamento, setOrcamento, mataMata, setMataMata }: { formato: FormatoLiga; setFormato: (f: FormatoLiga) => void; orcamento: number; setOrcamento: (v: number) => void; mataMata: boolean; setMataMata: (v: boolean) => void }) {
  return (
    <>
      <span className="rotulo-pixel">Formato das Séries A e B</span>
      <div className="mb-5 grid grid-cols-2 gap-3">
        {(
          [
            ['turno_unico', 'Turno Único'],
            ['turno_returno', 'Turno e Returno'],
          ] as const
        ).map(([valor, titulo]) => (
          <button
            key={valor}
            type="button"
            onClick={() => setFormato(valor)}
            className={`border-4 p-3 text-left ${formato === valor ? 'border-ouro bg-painel-2' : 'border-sombra bg-noite-2'}`}
            aria-pressed={formato === valor}
          >
            <span className="titulo-pixel block text-[20px]">{titulo}</span>
            <span className="font-texto text-[14px] text-apagado">{rodadasPrimeiraFase('A', valor)} rodadas{mataMata ? ' + Mata-Mata G4' : ''}</span>
            {valor === 'turno_returno' && <SeloRecomendado />}
          </button>
        ))}
      </div>
      {/* Item 43 (2026-12-29): o padrao continua com o mata-mata do G4 */}
      <span className="rotulo-pixel">Final das Séries A e B</span>
      <div className="mb-5 grid grid-cols-2 gap-2" role="group" aria-label="Final das Séries A e B">
        <Opcao ativo={mataMata} onClick={() => setMataMata(true)} recomendado>
          Mata-mata do G4
        </Opcao>
        <Opcao ativo={!mataMata} onClick={() => setMataMata(false)}>
          Pontos corridos
        </Opcao>
      </div>
      <p className="-mt-3 mb-5 font-texto text-[13px] text-apagado">
        {mataMata
          ? 'Os 4 primeiros jogam semifinal (1º x 4º e 2º x 3º) e final, em ida e volta.'
          : 'Como o Brasileirão de verdade: quem termina em 1º é campeão e os 4 primeiros fazem o pódio.'}
      </p>
      <p className="-mt-3 mb-5 font-texto text-[14px] text-apagado">
        Série C sempre no formato real: {rodadasPrimeiraFase('C', formato)} rodadas em turno único, os {SERIE_C.classificadosSegundaFase} primeiros
        vão para a 2ª fase em 2 grupos de 4 e os líderes decidem o título na final.
      </p>
      <span className="rotulo-pixel">Orçamento inicial (igual para todos)</span>
      <div className="mb-6 grid grid-cols-4 gap-2">
        {[45_000_000, ORCAMENTO_PADRAO, 70_000_000, 100_000_000].map((valor) => (
          <Opcao key={valor} ativo={orcamento === valor} onClick={() => setOrcamento(valor)} recomendado={valor === ORCAMENTO_PADRAO}>
            {formatarDinheiro(valor)}
          </Opcao>
        ))}
      </div>
      <p className="mb-5 font-texto text-[13px] text-apagado">
        {CLUBES_POR_DIVISAO.A} clubes na Série A, {CLUBES_POR_DIVISAO.B} na B e {CLUBES_POR_DIVISAO.C} na C. Os amigos começam na Série C;
        as vagas sem amigos ficam com os clubes reais, geridos pela IA.
      </p>
    </>
  )
}

/** Ritmo do Mercado (item 29): tempo de cada rodada de selecao e do relogio do leilao. */
function RitmoDoMercado({ ritmo, setRitmo }: { ritmo: RitmoMercado; setRitmo: (r: RitmoMercado) => void }) {
  const lista: RitmoMercado[] = ['rapido', 'normal', 'calmo']
  const t = RITMOS_MERCADO[ritmo]
  return (
    <div className="mb-5" role="group" aria-label="Ritmo do Mercado">
      <span className="rotulo-pixel">Ritmo do Mercado</span>
      <div className="grid grid-cols-3 gap-2">
        {lista.map((r) => (
          <Opcao key={r} ativo={ritmo === r} onClick={() => setRitmo(r)} recomendado={r === 'normal'}>
            {NOME_RITMO_MERCADO[r]}
          </Opcao>
        ))}
      </div>
      <span className="mt-1 block font-texto text-[12px] text-apagado">
        1ª rodada de seleção {t.selecaoPrimeira / 60} min, as outras {t.selecao / 60} min; leilão {t.leilaoAbertura} s, volta a {t.leilaoReset} s a cada lance.
      </span>
    </div>
  )
}

/** Duracao real dos jogos oficiais (pedido do dono em 2026-12-25): contra a IA de 2 a 5 min, entre amigos de 4 a 7. */
function DuracaoDosJogos({ duracao, setDuracao }: { duracao: DuracaoPartida; setDuracao: (d: DuracaoPartida) => void }) {
  const faixa = (min: number, max: number) => Array.from({ length: max - min + 1 }, (_, i) => min + i)
  const linha = (chave: 'bot' | 'amigos', titulo: string, dica: string) => (
    <div className="mb-3" role="group" aria-label={titulo}>
      <span className="block font-texto text-[14px] font-extrabold">{titulo}</span>
      <span className="mb-1 block font-texto text-[12px] text-apagado">{dica}</span>
      <div className="grid grid-cols-4 gap-2">
        {faixa(LIMITES_DURACAO[chave].min, LIMITES_DURACAO[chave].max).map((m) => (
          <Opcao key={m} ativo={duracao[chave] === m} onClick={() => setDuracao({ ...duracao, [chave]: m })} recomendado={DURACAO_PADRAO[chave] === m}>
            {m} min
          </Opcao>
        ))}
      </div>
    </div>
  )
  return (
    <>
      <span className="rotulo-pixel">Duração real de cada jogo</span>
      <div className="mb-3" role="group" aria-label="Ritmo contra a IA">
        <span className="block font-texto text-[14px] font-extrabold">Ritmo contra a IA</span>
        <span className="mb-1 block font-texto text-[12px] text-apagado">Ritmo livre: cada um acelera o próprio jogo (1x a Turbo); a rodada fecha quando todos terminam.</span>
        <div className="grid grid-cols-2 gap-2">
          <Opcao ativo={!duracao.livreIA} onClick={() => setDuracao({ bot: duracao.bot, amigos: duracao.amigos })} recomendado>
            Duração da liga
          </Opcao>
          <Opcao ativo={duracao.livreIA === true} onClick={() => setDuracao({ ...duracao, livreIA: true })}>
            Ritmo livre
          </Opcao>
        </div>
      </div>
      {!duracao.livreIA && linha('bot', 'Você contra a IA', 'O jogo dura isso no relógio; só dá para pausar.')}
      {linha('amigos', 'Amigo contra amigo', 'Os dois veem o jogo no mesmo ritmo, sem pausa.')}
      <p className="mb-5 font-texto text-[12px] text-apagado">O vestiário, os pênaltis e as decisões no meio do jogo não contam no tempo. O amistoso continua com as velocidades de sempre.</p>
    </>
  )
}

/** Forca dos clubes reais (para o orcamento recomendado da copa), carregada uma vez. */
function useCandidatosDaCopa() {
  const [candidatos, setCandidatos] = useState<Array<{ id: string; divisao: 'A' | 'B' | 'C'; forca: number }> | null>(null)
  useEffect(() => {
    let ativo = true
    void carregarBanco(BASE_DAS_LIGAS_NOVAS)
      .then((banco) => {
        if (ativo) setCandidatos(montarLigaReal(banco).clubes.map((c) => ({ id: c.realId, divisao: c.divisao, forca: c.forcaReal })))
      })
      .catch(() => {
        if (ativo) setCandidatos([])
      })
    return () => {
      ativo = false
    }
  }, [])
  return candidatos
}

function RegrasCopa({ copa, setCopa, orcamento, setOrcamento }: { copa: ConfigCopa; setCopa: (c: ConfigCopa) => void; orcamento: number | null; setOrcamento: (v: number) => void }) {
  const candidatos = useCandidatosDaCopa()
  const opcoes = useMemo(() => {
    if (!candidatos || candidatos.length < copa.tamanho) return null
    // A previa usa uma seed fixa; a copa de verdade sorteia de novo ao criar (a forca media muda pouco)
    const forcas = clubesDaCopa(candidatos, copa, 1).map((c) => c.forca)
    return { lista: opcoesDeOrcamentoCopa(orcamentoRecomendadoCopa(forcas)), media: forcas.reduce((s, f) => s + f, 0) / forcas.length }
  }, [candidatos, copa])
  // O orcamento acompanha o recomendado sempre que o tamanho ou as vagas mudam
  useEffect(() => {
    if (opcoes) setOrcamento(opcoes.lista[1])
  }, [opcoes, setOrcamento])

  const fases = FASES_MATA_MATA_COPA.slice(FASES_MATA_MATA_COPA.indexOf(primeiraFaseMataMata(copa.tamanho)))
  return (
    <>
      <span className="rotulo-pixel">Tamanho</span>
      <div className="mb-2 grid grid-cols-3 gap-2">
        {TAMANHOS_COPA.map((t) => (
          <Opcao key={t} ativo={copa.tamanho === t} onClick={() => setCopa({ ...copa, tamanho: t })} recomendado={t === CONFIG_COPA_PADRAO.tamanho}>
            <span className="titulo-pixel block text-[24px] leading-none">{t}</span>
            <small className="text-apagado">
              {gruposDaCopa(t)} grupos • {jogosAteAFinal(t)} jogos
            </small>
          </Opcao>
        ))}
      </div>
      <div className="mb-5 flex flex-wrap items-center gap-1.5 font-texto text-[12px] font-extrabold text-apagado">
        <span className="border-2 border-borda bg-noite-2 px-1.5">{gruposDaCopa(copa.tamanho)} grupos de 4</span>
        {fases.map((f) => (
          <span key={f} className="contents">
            <span aria-hidden>→</span>
            <span className="border-2 border-borda bg-noite-2 px-1.5">
              {NOME_FASE_COPA[f]}
              {f === 'final_unica' ? ' 🏆' : ''}
            </span>
          </span>
        ))}
      </div>

      <span className="rotulo-pixel">Quem completa as vagas (clubes da IA)</span>
      <div className="mb-1 grid grid-cols-3 gap-2">
        {VAGAS_IA_COPA.map((v) => (
          <Opcao key={v} ativo={copa.vagasIA === v} onClick={() => setCopa({ ...copa, vagasIA: v })} recomendado={v === CONFIG_COPA_PADRAO.vagasIA}>
            {NOME_VAGAS_IA[v]}
          </Opcao>
        ))}
      </div>
      <p className="mb-5 font-texto text-[13px] text-apagado">{DICA_VAGAS_IA[copa.vagasIA]} Até {copa.tamanho} amigos podem assumir qualquer uma das vagas.</p>

      <span className="rotulo-pixel">Orçamento do leilão</span>
      {opcoes && orcamento !== null ? (
        <>
          <div className="mb-1 grid grid-cols-3 gap-2">
            {opcoes.lista.map((v, i) => (
              <Opcao key={v} ativo={orcamento === v} onClick={() => setOrcamento(v)}>
                <span className="block">{formatarDinheiro(v)}</span>
                <small className="text-apagado">{['Apertado', 'Recomendado', 'Folgado'][i]}</small>
              </Opcao>
            ))}
          </div>
          <p className="mb-5 font-texto text-[13px] text-apagado">
            Calculado pela força dos clubes da copa (média {opcoes.media.toFixed(0)}): o recomendado monta um elenco do nível deles.
          </p>
        </>
      ) : (
        <p className="mb-5 font-texto text-[14px] text-apagado">Calculando pela força dos clubes...</p>
      )}

      <label className="rotulo-pixel" htmlFor="estadio-final">
        Estádio da final (campo neutro)
      </label>
      <select
        id="estadio-final"
        className="campo-pixel mb-5"
        value={copa.estadioFinal}
        onChange={(e) => setCopa({ ...copa, estadioFinal: e.target.value as ConfigCopa['estadioFinal'] })}
      >
        {ESTADIOS_ESPECIAIS.map((e) => (
          <option key={e} value={e}>
            {NOME_ESTADIO_ESPECIAL[e]}
          </option>
        ))}
      </select>
      <p className="mb-5 font-texto text-[13px] text-apagado">
        Na copa não tem salário, bilheteria nem obra: o dinheiro é só do leilão. Empate no mata-mata tem prorrogação e, se continuar, pênaltis.
      </p>
    </>
  )
}

// ------------------------------------------------------------------ modal

export function ModalCriarLiga({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void }) {
  const { repo, perfil, avisar } = useJogo()
  const [passo, setPasso] = useState<1 | 2>(1)
  const [modo, setModo] = useState<ModoLiga>('carreira')
  const [nome, setNome] = useState('Liga dos Amigos')
  const [formato, setFormato] = useState<FormatoLiga>('turno_returno')
  const [orcamento, setOrcamento] = useState(ORCAMENTO_PADRAO)
  const [orcamentoCopa, setOrcamentoCopa] = useState<number | null>(null)
  const [copa, setCopa] = useState<ConfigCopa>(CONFIG_COPA_PADRAO)
  const [duracao, setDuracao] = useState<DuracaoPartida>(DURACAO_PADRAO)
  const [ritmoMercado, setRitmoMercado] = useState<RitmoMercado>('normal')
  const [mataMata, setMataMata] = useState(true)
  const [criando, setCriando] = useState(false)

  const escolherModo = (m: ModoLiga) => {
    setModo(m)
    // Nome sugerido acompanha o modo enquanto o tecnico nao escreveu outro
    setNome((n) => (n === 'Liga dos Amigos' || n === 'Copa dos Amigos' ? (m === 'copa' ? 'Copa dos Amigos' : 'Liga dos Amigos') : n))
  }

  const criar = async () => {
    if (!perfil) return
    if (nome.trim().length < 3) return avisar(`Dê um nome com pelo menos 3 letras para a ${modo === 'copa' ? 'copa' : 'liga'}.`, 'erro')
    if (modo === 'copa' && orcamentoCopa === null) return avisar('Espere o orçamento ser calculado.', 'erro')
    const dados: NovaLiga =
      modo === 'copa'
        ? { nome: nome.trim(), formato: 'turno_unico', orcamentoInicial: orcamentoCopa ?? ORCAMENTO_PADRAO, modo: 'copa', copa, duracao, ritmoMercado }
        : { nome: nome.trim(), formato, orcamentoInicial: orcamento, modo: 'carreira', copa: null, duracao, ritmoMercado, mataMataAB: mataMata }
    setCriando(true)
    try {
      const liga = await repo.criarLiga(perfil, dados)
      avisar(`${modo === 'copa' ? 'Copa' : 'Liga'} criada! Código de convite: ${liga.codigo}`, 'sucesso')
      aoFechar()
      setPasso(1)
      navegar({ tela: 'lobby', ligaId: liga.id, aba: 'vagas' })
    } catch (erro) {
      avisar(erro instanceof Error ? erro.message : 'Erro ao criar liga.', 'erro')
    } finally {
      setCriando(false)
    }
  }

  const resumo =
    modo === 'copa'
      ? [`${copa.tamanho} clubes`, NOME_VAGAS_IA[copa.vagasIA], orcamentoCopa !== null ? formatarDinheiro(orcamentoCopa) : 'orçamento...']
      : [formato === 'turno_returno' ? 'Turno e Returno' : 'Turno Único', mataMata ? 'Mata-mata do G4' : 'Pontos corridos', formatarDinheiro(orcamento)]
  resumo.push(duracao.livreIA ? 'IA: ritmo livre' : `IA ${duracao.bot} min`, `amigos ${duracao.amigos} min`, `Mercado ${NOME_RITMO_MERCADO[ritmoMercado]}`)
  const duracaoPadrao = !duracao.livreIA && duracao.bot === DURACAO_PADRAO.bot && duracao.amigos === DURACAO_PADRAO.amigos
  const recomendadas =
    duracaoPadrao &&
    ritmoMercado === 'normal' &&
    (modo === 'copa'
      ? copa.tamanho === CONFIG_COPA_PADRAO.tamanho && copa.vagasIA === CONFIG_COPA_PADRAO.vagasIA
      : formato === 'turno_returno' && mataMata && orcamento === ORCAMENTO_PADRAO)
  const usarRecomendadas = () => {
    setDuracao(DURACAO_PADRAO)
    setRitmoMercado('normal')
    if (modo === 'copa') setCopa((c) => ({ ...CONFIG_COPA_PADRAO, estadioFinal: c.estadioFinal }))
    else {
      setFormato('turno_returno')
      setMataMata(true)
      setOrcamento(ORCAMENTO_PADRAO)
    }
  }

  const titulo = passo === 1 ? 'Criar Nova Liga' : modo === 'copa' ? 'Copa Relâmpago' : 'Carreira do Herói'
  return (
    <Modal aberto={aberto} titulo={titulo} aoFechar={aoFechar} largura={passo === 1 ? 'lg' : 'md'}>
      <ol className="mb-4 flex flex-wrap gap-2 font-texto text-[12px] font-extrabold uppercase">
        {['1. Modo de jogo', '2. Regras', '3. Criar'].map((p, i) => (
          <li key={p} className={`border-2 px-2 py-0.5 ${i + 1 === passo ? 'border-sombra bg-ouro-vivo text-sombra' : 'border-borda bg-noite-2 text-apagado'}`}>
            {p}
          </li>
        ))}
      </ol>
      {passo === 1 ? (
        <EscolhaDoModo modo={modo} setModo={escolherModo} continuar={() => setPasso(2)} />
      ) : (
        <>
          <label className="rotulo-pixel" htmlFor="nome-liga">
            {modo === 'copa' ? 'Nome da copa' : 'Nome da liga'}
          </label>
          <input id="nome-liga" className="campo-pixel mb-5" maxLength={40} value={nome} onChange={(e) => setNome(e.target.value)} />
          {/* Item 44 (2026-12-29): todas as regras numa caixa so, com o resumo e as recomendadas ja marcadas */}
          <fieldset className="mb-5 border-4 border-borda p-3">
            <legend className="titulo-pixel px-1 text-[22px] text-ouro">Regras da {modo === 'copa' ? 'copa' : 'liga'}</legend>
            <div className="mb-4 flex flex-wrap items-center gap-1.5 font-texto text-[12px] font-extrabold" aria-label="Resumo das regras">
              {resumo.map((r) => (
                <span key={r} className="border-2 border-borda bg-noite-2 px-1.5">
                  {r}
                </span>
              ))}
              {!recomendadas && (
                <button type="button" className="botao-pixel fantasma ml-auto !px-2 !py-0.5 text-[12px]" onClick={usarRecomendadas}>
                  Usar as recomendadas
                </button>
              )}
            </div>
            {modo === 'copa' ? (
              <RegrasCopa copa={copa} setCopa={setCopa} orcamento={orcamentoCopa} setOrcamento={setOrcamentoCopa} />
            ) : (
              <RegrasCarreira formato={formato} setFormato={setFormato} orcamento={orcamento} setOrcamento={setOrcamento} mataMata={mataMata} setMataMata={setMataMata} />
            )}
            <DuracaoDosJogos duracao={duracao} setDuracao={setDuracao} />
            <RitmoDoMercado ritmo={ritmoMercado} setRitmo={setRitmoMercado} />
          </fieldset>
          <div className="flex gap-3">
            <button type="button" className="botao-pixel fantasma" onClick={() => setPasso(1)}>
              <ArrowLeft size={16} strokeWidth={3} /> Voltar
            </button>
            <button type="button" className="botao-pixel grande verde flex-1" onClick={() => void criar()} disabled={criando}>
              <Trophy size={18} strokeWidth={3} />
              {criando ? `Gerando ${modo === 'copa' ? copa.tamanho : TOTAL_CLUBES} clubes...` : modo === 'copa' ? 'Criar a copa' : 'Criar a liga'}
            </button>
          </div>
        </>
      )}
    </Modal>
  )
}
