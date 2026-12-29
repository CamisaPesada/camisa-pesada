// Aba 2 da Sede: Mercado Inicial por rodadas (Secao 5 e Tela 4 do CLAUDE.md).
// Lobby: vitrine para estudar os alvos. Mercado aberto: Sala do Mercado (todos prontos antes do
// relogio), Selecao Oculta (marcar, confirmar, encerrar), Apuracao e Palco do Leilao ao vivo, com a
// Prancheta ao lado (no celular, botao "Meu time"). O criador pausa e retoma o relogio.
// O relogio e as regras sao do servidor (useMercado); aqui as mesmas regras puras de lib/mercado
// so desenham o cadeado e o botao certo antes de perguntar ao banco.
import { Check, CheckCircle2, Clock, Hourglass, Lock, Pause, Play, ScrollText, Shirt, Star, WifiOff } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Dica } from '../../componentes/Dica'
import { Modal } from '../../componentes/Modal'
import { useJogo } from '../../contexto/useJogo'
import { useMercado } from '../../contexto/useMercado'
import { usePulso } from '../../contexto/usePulso'
import { veOcultos } from '../../lib/arquetipos'
import { ELENCO_MINIMO } from '../../lib/economia'
import { bilheteria, cotaTv, folhaSalarial } from '../../lib/financas'
import { formatarDinheiro, formatarDinheiroCompleto } from '../../lib/formatacao'
import {
  disponivelNoMercado,
  elencoCompleto,
  FILTRO_VITRINE_PADRAO,
  faltasPorPosicao,
  MSG_MERCADO,
  podeDarLance,
  testadorDeMarcacao,
  proximoLance,
  reservaDoElenco,
  RODADA_PARA_COMPLETAR,
  segundosRestantes,
  TEMPO_MERCADO,
  temposDoMercado,
  duracaoSelecao,
  type ComPreco,
  type FiltroVitrine,
} from '../../lib/mercado'
import { chaveFormacao, chaveObservados, comparacaoComTitular, escalar, lerFormacao, lerObservados, type Formacao } from '../../lib/prancheta'
import { som } from '../../lib/som'
import { POSICOES, type Clube, type ClubeDaLiga, type EstadoMercado, type Jogador, type LigaResumo, type Posicao } from '../../tipos/dominio'
import { MercadoAberto } from './mercado/MercadoAberto'
import { PalcoLeilao, type LanceDisponivel } from './mercado/PalcoLeilao'
import { PranchetaMercado } from './mercado/PranchetaMercado'
import { ContagemLargada, SalaMercado } from './mercado/SalaMercado'
import { VitrineMercado, type SituacaoCard } from './mercado/VitrineMercado'

interface Props {
  clube: ClubeDaLiga
  liga: LigaResumo
  clubes: Clube[]
  jogadores: Jogador[]
  elenco: Jogador[]
  /** Perfis com o jogo aberto agora (null = ainda carregando). */
  online: ReadonlySet<string> | null
  /** Canto do Botao Guia (TelaSede): recebe a sobra do caixa e o ok dos alvos. */
  cantoGuia?: HTMLElement | null
}

function Indicador({ titulo, valor, dica, cor = 'text-texto', icone }: { titulo: string; valor: string; dica: string; cor?: string; icone?: ReactNode }) {
  return (
    <Dica texto={dica}>
      <span className="flex h-full w-full flex-col border-4 border-sombra bg-noite-2 px-3 py-2 sm:min-w-[140px]">
        <span className="titulo-pixel flex items-center gap-1 text-[20px] text-apagado">
          {icone}
          {titulo}
        </span>
        <span className={`font-texto text-[18px] font-extrabold ${cor}`}>{valor}</span>
      </span>
    </Dica>
  )
}

function mmss(segundos: number): string {
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`
}

const mensagem = (e: unknown, padrao: string) => (e instanceof Error ? e.message : padrao)
const comPreco = (j: Jogador): ComPreco => ({ id: j.id, preco: j.precoBase, posicao: j.posicao })

/** Valor guardado no navegador (formacao e lista de observacao); sem localStorage, so na memoria. */
function lerGuardado(chave: string): string | null {
  try {
    return localStorage.getItem(chave)
  } catch {
    return null
  }
}
function guardar(chave: string, valor: string): void {
  try {
    localStorage.setItem(chave, valor)
  } catch {
    // navegador sem espaco ou em modo privado: segue so na memoria
  }
}

const contarPorPosicao = (js: readonly Jogador[]): Record<Posicao, number> => {
  const c = Object.fromEntries(POSICOES.map((p) => [p, 0])) as Record<Posicao, number>
  for (const j of js) c[j.posicao]++
  return c
}

export function AbaMercado({ clube, liga, clubes, jogadores, elenco, online, cantoGuia = null }: Props) {
  const { repo, avisar } = useJogo()
  const pulsoConfirmar = usePulso(liga.id, 'confirmar_alvos')
  const { estado, agora, erro, recarregar } = useMercado(liga.id, liga.status)
  const [aguardando, setAguardando] = useState<ReadonlySet<string>>(new Set())
  const [enviando, setEnviando] = useState(false)
  const [confirmar, setConfirmar] = useState<'encerrar' | 'completar' | null>(null)
  const [filtro, setFiltro] = useState<FiltroVitrine>(FILTRO_VITRINE_PADRAO)
  const [verPrancheta, setVerPrancheta] = useState(false)
  const [formacao, setFormacao] = useState<Formacao>(() => lerFormacao(lerGuardado(chaveFormacao(clube.id))))
  const [observados, setObservados] = useState<ReadonlySet<string>>(() => new Set(lerObservados(lerGuardado(chaveObservados(liga.id, clube.id)))))
  const verTracos = veOcultos(clube.arquetipo)
  const souCriador = liga.criadorId === clube.donoId

  const clubesPorId = useMemo(() => new Map(clubes.map((c) => [c.id, c])), [clubes])
  const jogadoresPorId = useMemo(() => new Map(jogadores.map((j) => [j.id, j])), [jogadores])
  const humanos = useMemo(() => clubes.filter((c) => c.donoId !== null).sort((a, b) => a.vaga - b.vaga), [clubes])
  const disponiveis = useMemo(() => {
    const ehHumano = new Set(humanos.map((c) => c.id))
    return jogadores.filter((j) => disponivelNoMercado(j.clubeId, (id) => ehHumano.has(id)))
  }, [jogadores, humanos])
  const disponivelPorId = useMemo(() => new Set(disponiveis.map((j) => j.id)), [disponiveis])
  const disponiveisComPreco = useMemo(() => disponiveis.map(comPreco), [disponiveis])
  const posicoesElenco = useMemo(() => elenco.map((j) => j.posicao), [elenco])
  const completo = elencoCompleto(posicoesElenco)
  const faltas = faltasPorPosicao(posicoesElenco)
  const tamanhoElenco = useMemo(() => {
    const m = new Map<string, number>()
    for (const j of jogadores) if (j.clubeId) m.set(j.clubeId, (m.get(j.clubeId) ?? 0) + 1)
    return m
  }, [jogadores])

  const reserva = reservaDoElenco(posicoesElenco, [], disponiveisComPreco)
  const caixaLivre = clube.caixa - reserva

  useSonsDoMercado(estado, agora, jogadoresPorId, clubesPorId, clube.id, liga.ritmoMercado)
  useAvisoDeFechamento(liga.status)
  useAvisoDeQueda(liga.status === 'mercado' ? humanos : [], online, clube.id, souCriador)

  const rodada = liga.status === 'mercado' ? (estado?.rodada ?? null) : null
  const naSala = rodada?.status === 'espera'
  const pausado = Boolean(rodada?.pausadaEm)
  const emSelecao = rodada?.status === 'selecao'
  const antesDaLargada = emSelecao && rodada.comecaEm !== null && agora < Date.parse(rodada.comecaEm)
  const marcados = useMemo(() => new Set(estado?.meusInteresses ?? []), [estado])
  const confirmou = !naSala && (estado?.confirmados.includes(clube.id) ?? false)
  const prontos = useMemo(() => new Set(naSala ? (estado?.confirmados ?? []) : []), [naSala, estado])
  const desconectados = online ? humanos.filter((c) => c.donoId !== null && !online.has(c.donoId)) : []

  // ---- Prancheta ----
  const alvos = useMemo(
    () => [...marcados].flatMap((id) => (disponivelPorId.has(id) ? [jogadoresPorId.get(id)].filter((j): j is Jogador => j !== undefined) : [])),
    [marcados, disponivelPorId, jogadoresPorId],
  )
  const escalacao = useMemo(() => escalar(elenco, formacao, alvos), [elenco, formacao, alvos])
  const mudarFormacao = (f: Formacao) => {
    setFormacao(f)
    guardar(chaveFormacao(clube.id), f)
  }
  const procurar = (p: Posicao) => {
    setFiltro((f) => ({ ...f, posicoes: [p], soMarcados: false, soObservados: false }))
    setVerPrancheta(false)
    document.getElementById('vitrine-mercado')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const prancheta = (aoProcurar?: (p: Posicao) => void, semMoldura = false) => (
    <PranchetaMercado
      semMoldura={semMoldura}
      escalacao={escalacao}
      doElenco={contarPorPosicao(elenco)}
      alvos={contarPorPosicao(alvos)}
      totalElenco={elenco.length}
      aoMudarFormacao={mudarFormacao}
      aoProcurar={aoProcurar}
    />
  )

  // ---- Lista de observacao (estrela) ----
  const alternarObservado = useCallback(
    (j: Jogador) => {
      setObservados((atual) => {
        const n = new Set(atual)
        if (n.has(j.id)) n.delete(j.id)
        else n.add(j.id)
        guardar(chaveObservados(liga.id, clube.id), JSON.stringify([...n]))
        return n
      })
      som.clique()
    },
    [liga.id, clube.id],
  )
  const observadosParaMarcar = [...observados].filter((id) => disponivelPorId.has(id) && !marcados.has(id))

  // ---- Selecao Oculta ----
  const marcadosComPreco = useMemo<ComPreco[]>(
    () => [...marcados].flatMap((id) => {
      const j = jogadoresPorId.get(id)
      return j ? [comPreco(j)] : []
    }),
    [marcados, jogadoresPorId],
  )
  const custoMarcados = marcadosComPreco.reduce((s, m) => s + m.preco, 0)
  const sobraSeVieremTodos = clube.caixa - custoMarcados
  // Folha de salarios por rodada do elenco atual + marcados, contra a receita de uma rodada comum (auditoria E2: o
  // time de veteranos quebrava o caixa sem o tecnico perceber). Na Copa nao ha salarios.
  const divisaoDaFolha = clube.divisao === 'A' || clube.divisao === 'B' ? clube.divisao : 'C'
  const folha = folhaSalarial(
    [...elenco.map((j) => j.salario), ...marcadosComPreco.map((m) => jogadoresPorId.get(m.id)?.salario ?? 0)],
    clube.arquetipo,
  )
  const receitaMedia = cotaTv(divisaoDaFolha, false, 1, liga.economia) + Math.round(bilheteria(divisaoDaFolha, 1, null) / 2)
  // Trava anti-falencia de toda a vitrine (cadeados e "So quem cabe no caixa"): ordena uma vez so
  const cabeMarcar = useMemo(
    () => testadorDeMarcacao(clube.caixa, posicoesElenco, marcadosComPreco, disponiveisComPreco),
    [clube.caixa, posicoesElenco, marcadosComPreco, disponiveisComPreco],
  )
  const situacao = (j: Jogador): SituacaoCard => {
    if (marcados.has(j.id)) return 'marcado'
    return cabeMarcar(comPreco(j)) ? 'livre' : 'travado'
  }
  const cabeNaVitrine = useCallback((j: Jogador) => marcados.has(j.id) || cabeMarcar(comPreco(j)), [marcados, cabeMarcar])
  const bloqueioMarcacao = clube.encerrouCompras
    ? 'Você encerrou as compras. Acompanhe os leilões e o fim do Mercado.'
    : pausado
      ? MSG_MERCADO.pausado
      : confirmou
        ? 'Alvos confirmados! Esperando os outros técnicos (ou o fim do tempo) para a apuração.'
        : antesDaLargada
          ? 'Prepare-se: a rodada começa em instantes.'
          : null

  const alternar = async (j: Jogador) => {
    const marcar = !marcados.has(j.id)
    setAguardando((s) => new Set(s).add(j.id))
    try {
      await repo.marcarInteresse(j.id, marcar)
      som.clique()
    } catch (e) {
      som.erro()
      avisar(mensagem(e, 'Não foi possível marcar este jogador.'), 'erro')
    } finally {
      setAguardando((s) => {
        const n = new Set(s)
        n.delete(j.id)
        return n
      })
      recarregar()
    }
  }

  const executar = async (acao: () => Promise<void>, sucesso: string | null, falha: string) => {
    setEnviando(true)
    try {
      await acao()
      som.confirmar()
      if (sucesso) avisar(sucesso, 'sucesso')
    } catch (e) {
      som.erro()
      avisar(mensagem(e, falha), 'erro')
    } finally {
      setEnviando(false)
      recarregar()
    }
  }

  const naoConfirma = enviando || confirmou || clube.encerrouCompras || pausado || antesDaLargada
  const confirmarAlvos = () => {
    pulsoConfirmar.usar()
    void executar(() => repo.confirmarAlvos(liga.id), 'Alvos confirmados!', 'Não foi possível confirmar os alvos.')
  }

  /** Marca de novo os observados que continuam disponiveis (para na trava, sem perder os ja marcados). */
  const remarcarObservados = async () => {
    setEnviando(true)
    let feitos = 0
    try {
      for (const id of observadosParaMarcar) {
        await repo.marcarInteresse(id, true)
        feitos++
      }
      som.confirmar()
      avisar(`${feitos} observado${feitos === 1 ? '' : 's'} marcado${feitos === 1 ? '' : 's'} de novo.`, 'sucesso')
    } catch (e) {
      som.erro()
      avisar(`${feitos} marcado${feitos === 1 ? '' : 's'}. ${mensagem(e, 'Não foi possível marcar os outros.')}`, 'erro')
    } finally {
      setEnviando(false)
      recarregar()
    }
  }

  // ---- Leilao ----
  const leiloesDaRodada = useMemo(
    () => (estado && rodada ? estado.leiloes.filter((l) => l.rodadaId === rodada.id).sort((a, b) => a.ordem - b.ordem) : []),
    [estado, rodada],
  )
  const ativo = leiloesDaRodada.find((l) => l.status === 'ativo') ?? null
  const jogadorAtivo = ativo ? (jogadoresPorId.get(ativo.jogadorId) ?? null) : null
  const lance: LanceDisponivel = (() => {
    if (!ativo) return { valor: 0, bloqueio: null }
    const valor = proximoLance(ativo, jogadorAtivo?.precoBase ?? ativo.lanceAtual, clube.arquetipo)
    if (pausado) return { valor, bloqueio: MSG_MERCADO.pausado }
    if (ativo.liderClubeId === clube.id) return { valor, bloqueio: MSG_MERCADO.jaLidera }
    if (segundosRestantes(ativo.terminaEm, agora) === 0) return { valor, bloqueio: 'O martelo está batendo...' }
    if (jogadorAtivo && !podeDarLance(clube.caixa, posicoesElenco, valor, comPreco(jogadorAtivo), disponiveisComPreco)) {
      return { valor, bloqueio: MSG_MERCADO.trava }
    }
    return { valor, bloqueio: null }
  })()
  const darLance = () => {
    if (!ativo) return
    setEnviando(true)
    repo
      .darLance(ativo.id, lance.valor)
      .catch((e: unknown) => {
        som.erro()
        avisar(mensagem(e, 'Não foi possível dar o lance.'), 'erro')
      })
      .finally(() => {
        setEnviando(false)
        recarregar()
      })
  }
  const definirTeto = (leilaoId: string, teto: number | null) =>
    void executar(
      () => repo.definirLanceAutomatico(leilaoId, teto),
      teto ? `Lance automático ligado: cobre até ${formatarDinheiro(teto)}.` : 'Lance automático desligado.',
      'Não foi possível mudar o lance automático.',
    )

  const segundosSelecao = emSelecao ? segundosRestantes(rodada.terminaEm, agora, rodada.pausadaEm) : 0

  // Temporada e entre temporadas: so o Mercado Aberto (layout "Balcao de negocios", aprovado pelo dono em
  // 2026-12-27), sem os indicadores, a vitrine e a Prancheta do Mercado Inicial
  if (liga.status !== 'lobby' && liga.status !== 'mercado') return <MercadoAberto liga={liga} clube={clube} clubes={clubes} jogadores={jogadores} />

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-6">
      {cantoGuia &&
        emSelecao &&
        !clube.encerrouCompras &&
        createPortal(
          <>
            <div
              className="border-4 border-sombra bg-painel px-2 py-1 text-right shadow-[3px_3px_0_0_rgba(0,0,0,0.35)]"
              title={`Caixa ${formatarDinheiroCompleto(clube.caixa)} menos o Preço Base dos ${marcados.size} marcados (${formatarDinheiroCompleto(custoMarcados)}). Em leilão o preço pode subir.`}
              aria-label={`Sobra se vierem todos os marcados: ${formatarDinheiro(sobraSeVieremTodos)}`}
            >
              <p className="font-texto text-[11px] font-extrabold leading-tight text-apagado">Sobra se vierem todos</p>
              <p className="font-texto text-[15px] font-extrabold leading-tight text-gramado">{formatarDinheiro(sobraSeVieremTodos)}</p>
            </div>
            <button
              type="button"
              className="botao-pixel verde !px-2 !py-2"
              disabled={naoConfirma}
              onClick={confirmarAlvos}
              aria-label={confirmou ? 'Ok: alvos confirmados' : 'Ok: confirmar alvos'}
              title={confirmou ? 'Alvos confirmados' : 'Confirmar Alvos da Rodada'}
            >
              <Check size={18} strokeWidth={4} />
            </button>
          </>,
          cantoGuia,
        )}
      <div className="space-y-6">
        <section className="caixa-rpg">
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-3">
            <Indicador
              titulo="Rodada de Mercado"
              valor={rodada ? (naSala ? 'Sala' : `#${rodada.numero}`) : liga.status === 'lobby' ? 'Fechado' : 'Encerrado'}
              dica="As rodadas de mercado se repetem até todos os técnicos terem 18 atletas com os mínimos por posição."
              cor={rodada ? 'text-gramado' : 'text-apagado'}
            />
            {emSelecao && (
              <Indicador
                titulo={pausado ? 'Pausado' : 'Tempo'}
                valor={mmss(segundosSelecao)}
                dica={`A 1ª rodada de seleção dura ${temposDoMercado(liga.ritmoMercado).selecaoPrimeira / 60} minutos e as outras ${temposDoMercado(liga.ritmoMercado).selecao / 60}; acaba antes quando todos confirmam os alvos.`}
                cor={pausado ? 'text-celeste' : segundosSelecao <= 30 ? 'text-perigo' : 'text-texto'}
                icone={pausado ? <Pause size={12} /> : <Clock size={12} />}
              />
            )}
            <Indicador
              titulo="Elenco Atual"
              valor={`${elenco.length}/${ELENCO_MINIMO}`}
              dica={
                completo
                  ? 'Elenco completo: 18 ou mais e os mínimos por posição cumpridos. O banco é livre.'
                  : `Mínimo: ${ELENCO_MINIMO} atletas, com 2 GOL, 3 ZAG, 2 LAT, 2 VOL, 2 MEI e 2 ATA. Faltam: ${
                      POSICOES.filter((p) => faltas[p] > 0)
                        .map((p) => `${faltas[p]} ${p}`)
                        .join(', ') || `${ELENCO_MINIMO - elenco.length} de qualquer posição`
                    }.`
              }
              cor={completo ? 'text-gramado' : 'text-ouro'}
            />
            <Indicador
              titulo="Caixa Livre"
              valor={formatarDinheiro(caixaLivre)}
              dica={`Caixa total ${formatarDinheiroCompleto(clube.caixa)} menos a reserva obrigatória.`}
              cor={caixaLivre >= 0 ? 'text-gramado' : 'text-perigo'}
            />
            {liga.modo !== 'copa' && (
              <Indicador
                titulo="Folha por rodada"
                valor={formatarDinheiro(folha)}
                dica={`Salários por rodada do elenco${marcados.size > 0 ? ' e dos marcados' : ''}: ${formatarDinheiroCompleto(folha)}. Uma rodada comum da Série ${divisaoDaFolha} rende ~${formatarDinheiroCompleto(receitaMedia)} (cota de TV + metade da bilheteria do estádio nível 1). Veterano é barato para comprar e caro para manter.`}
                cor={folha > receitaMedia ? 'text-perigo' : 'text-texto'}
              />
            )}
            <Indicador
              titulo="Reserva (18 + mínimos)"
              valor={formatarDinheiro(reserva)}
              dica="Dinheiro travado para cumprir os mínimos por posição e completar 18 com os jogadores mais baratos do Mercado. Nenhuma marcação ou lance pode usar este valor."
              cor="text-celeste"
              icone={<Lock size={10} />}
            />
          </div>
          {souCriador && rodada && (rodada.status === 'selecao' || rodada.status === 'leilao') && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {pausado ? (
                <button
                  type="button"
                  className="botao-pixel verde"
                  disabled={enviando}
                  onClick={() => void executar(() => repo.retomarMercado(liga.id), 'Mercado retomado!', 'Não foi possível retomar.')}
                >
                  <Play size={16} strokeWidth={3} /> Retomar o Mercado
                </button>
              ) : (
                <button
                  type="button"
                  className="botao-pixel fantasma"
                  disabled={enviando}
                  onClick={() => void executar(() => repo.pausarMercado(liga.id), 'Mercado pausado: o relógio parou para todos.', 'Não foi possível pausar.')}
                >
                  <Pause size={16} strokeWidth={3} /> Pausar o Mercado
                </button>
              )}
              <span className="font-texto text-[13px] text-apagado">Só o criador pausa. O tempo que faltava volta igual para todos.</span>
            </div>
          )}
          {pausado && (
            <p className="mt-3 flex items-center gap-2 border-4 border-sombra bg-celeste-vivo/20 p-2 font-texto text-[16px] font-extrabold" role="status">
              <Pause size={18} strokeWidth={3} aria-hidden /> Mercado pausado pelo criador da liga: o relógio está parado para todos.
            </p>
          )}
          {liga.status === 'mercado' && !naSala && desconectados.length > 0 && (
            <p className="mt-3 flex items-center gap-2 font-texto text-[15px] font-extrabold text-perigo" role="status">
              <WifiOff size={16} strokeWidth={3} aria-hidden />
              Desconectado{desconectados.length === 1 ? '' : 's'}: {desconectados.map((c) => c.donoApelido ?? c.sigla).join(', ')}
              {souCriador && !pausado ? ' • você pode pausar o Mercado até voltarem' : ''}
            </p>
          )}
          {liga.status === 'lobby' && (
            <p className="mt-4 font-texto text-[15px] text-ouro">
              Mercado Inicial fechado: ele abre quando o criador da liga der a largada no Lobby, depois que todos terminarem a Forja. Estude os alvos!
            </p>
          )}
          {liga.status === 'mercado' && erro && (
            <p className="mt-4 font-texto text-[15px] font-extrabold text-perigo">
              {erro}{' '}
              <button type="button" className="botao-pixel fantasma !px-2 !py-1" onClick={recarregar}>
                Tentar de novo
              </button>
            </p>
          )}
          {liga.status === 'mercado' && !estado && !erro && <p className="mt-4 font-texto text-[15px] text-apagado">Conectando ao Mercado...</p>}
        </section>

        {naSala && (
          <SalaMercado
            humanos={humanos}
            prontos={prontos}
            online={online ?? new Set()}
            meuClube={clube}
            souCriador={souCriador}
            abertaEm={rodada.abertaEm}
            agora={agora}
            enviando={enviando}
            aoPronto={(pronto) => void executar(() => repo.marcarPronto(liga.id, pronto), null, 'Não foi possível avisar que você está pronto.')}
            aoComecarSemQuemFalta={() =>
              void executar(() => repo.comecarSemQuemFalta(liga.id), 'Valendo! A 1ª rodada vai começar.', 'Não foi possível começar.')
            }
            liga={liga}
          />
        )}

        {emSelecao && (
          <section className="caixa-rpg" aria-label="Seleção Oculta">
            <h2 className="titulo-pixel text-[30px] text-ouro">Seleção Oculta • Rodada #{rodada.numero}</h2>
            <p className="font-texto text-[15px] text-apagado">
              Marque em segredo quem você quer. 1 interessado compra direto pelo Preço Base; 2 ou mais vão a leilão ao vivo.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <span className="font-texto text-[16px] font-extrabold">
                Alvos marcados: {marcados.size} • se todos vierem: {formatarDinheiro(custoMarcados)}
              </span>
              <button
                type="button"
                className={`botao-pixel verde ${pulsoConfirmar.classe}`}
                disabled={naoConfirma}
                onClick={confirmarAlvos}
              >
                <CheckCircle2 size={16} strokeWidth={3} /> {confirmou ? 'Alvos confirmados' : 'Confirmar Alvos da Rodada'}
              </button>
              {observadosParaMarcar.length > 0 && !confirmou && !clube.encerrouCompras && (
                <button type="button" className="botao-pixel fantasma" disabled={enviando || pausado || antesDaLargada} onClick={() => void remarcarObservados()}>
                  <Star size={16} strokeWidth={3} /> Remarcar observados ({observadosParaMarcar.length})
                </button>
              )}
              {completo && !clube.encerrouCompras && (
                <button type="button" className="botao-pixel fantasma" disabled={enviando} onClick={() => setConfirmar('encerrar')}>
                  Encerrar Minhas Compras
                </button>
              )}
              {souCriador && rodada.numero >= RODADA_PARA_COMPLETAR && (
                <button type="button" className="botao-pixel vermelho" disabled={enviando} onClick={() => setConfirmar('completar')}>
                  Completar e encerrar o Mercado
                </button>
              )}
            </div>
            <ul className="mt-3 flex flex-wrap gap-2" aria-label="Técnicos">
              {humanos.map((c) => {
                const pronto = c.encerrouCompras || (estado?.confirmados.includes(c.id) ?? false)
                const fora = online !== null && c.donoId !== null && !online.has(c.donoId)
                return (
                  <li
                    key={c.id}
                    className={`flex items-center gap-1 border-4 border-sombra px-2 py-1 font-texto text-[14px] font-extrabold ${pronto ? 'bg-gramado-vivo text-sombra' : 'bg-painel-2'}`}
                  >
                    {pronto ? <CheckCircle2 size={14} strokeWidth={3} /> : fora ? <WifiOff size={14} strokeWidth={3} /> : <Hourglass size={14} />}
                    {c.sigla} {tamanhoElenco.get(c.id) ?? 0}/{ELENCO_MINIMO}
                    <span className="font-normal">{c.encerrouCompras ? '• encerrou' : pronto ? '• confirmou' : fora ? '• desconectado' : '• escolhendo'}</span>
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        {rodada && rodada.status !== 'selecao' && rodada.status !== 'espera' && rodada.resumo && (
          <section className="caixa-papel flex items-start gap-3 p-4" aria-label="Apuração">
            <ScrollText size={28} className="shrink-0" aria-hidden />
            <div>
              <h2 className="titulo-pixel text-[26px]">Apuração da Rodada #{rodada.numero}</h2>
              <p className="font-texto text-[16px]">
                {rodada.resumo.interesses} interesse{rodada.resumo.interesses === 1 ? '' : 's'} • {rodada.resumo.diretas} compra
                {rodada.resumo.diretas === 1 ? '' : 's'} direta{rodada.resumo.diretas === 1 ? '' : 's'} • {rodada.resumo.disputas} leil
                {rodada.resumo.disputas === 1 ? 'ão' : 'ões'}
              </p>
              {leiloesDaRodada.some((l) => l.status === 'encerrado') && (
                <ul className="mt-1 font-texto text-[15px]">
                  {leiloesDaRodada
                    .filter((l) => l.status === 'encerrado')
                    .map((l) => {
                      const v = l.vencedorClubeId ? clubesPorId.get(l.vencedorClubeId) : null
                      return (
                        <li key={l.id}>
                          {jogadoresPorId.get(l.jogadorId)?.nome ?? 'Jogador'}:{' '}
                          {v ? `${v.sigla} por ${formatarDinheiro(l.lanceAtual)}` : 'ninguém abriu, volta na próxima rodada'}
                        </li>
                      )
                    })}
                </ul>
              )}
            </div>
          </section>
        )}

        {rodada?.status === 'leilao' &&
          (ativo ? (
            <PalcoLeilao
              abertura={temposDoMercado(liga.ritmoMercado).leilaoAbertura}
              leilao={ativo}
              jogador={jogadorAtivo}
              numero={leiloesDaRodada.indexOf(ativo) + 1}
              total={leiloesDaRodada.length}
              rodada={rodada.numero}
              clubesPorId={clubesPorId}
              meuClube={clube}
              agora={agora}
              lances={estado?.lances ?? []}
              fila={leiloesDaRodada.filter((l) => l.status === 'fila').map((l) => ({ leilao: l, jogador: jogadoresPorId.get(l.jogadorId) ?? null }))}
              lance={lance}
              enviando={enviando}
              aoDarLance={darLance}
              caixa={clube.caixa}
              caixaLivre={caixaLivre}
              reserva={reserva}
              pausadaEm={rodada.pausadaEm}
              meusAutomaticos={estado?.meusAutomaticos ?? {}}
              aoDefinirTeto={definirTeto}
            />
          ) : (
            <p className="caixa-rpg font-texto text-[16px] text-apagado">Preparando o próximo leilão...</p>
          ))}

        {rodada?.status !== 'leilao' && (
          <VitrineMercado
            disponiveis={disponiveis}
            clubesPorId={clubesPorId}
            verTracos={verTracos}
            filtro={filtro}
            aoMudarFiltro={setFiltro}
            cabe={cabeNaVitrine}
            comparar={(j) => comparacaoComTitular(j, escalacao)}
            observacao={{ observados, alternar: alternarObservado }}
            marcacao={emSelecao ? { marcados, aguardando, situacao, alternar: (j) => void alternar(j), bloqueio: bloqueioMarcacao } : undefined}
          />
        )}
      </div>

      <aside className="hidden lg:sticky lg:top-28 lg:block">{prancheta(rodada?.status !== 'leilao' ? procurar : undefined)}</aside>

      <button
        type="button"
        className="botao-pixel fixed bottom-24 right-4 z-30 lg:hidden"
        onClick={() => setVerPrancheta(true)}
        aria-label={`Meu time: ${elenco.length} de ${ELENCO_MINIMO}`}
      >
        <Shirt size={16} strokeWidth={3} /> Meu time {elenco.length}/{ELENCO_MINIMO}
      </button>
      <Modal aberto={verPrancheta} titulo="Prancheta do Mercado" aoFechar={() => setVerPrancheta(false)}>
        {prancheta(rodada?.status !== 'leilao' ? procurar : undefined, true)}
      </Modal>

      {emSelecao && <ContagemLargada comecaEm={rodada.comecaEm} agora={agora} />}

      <Modal aberto={confirmar === 'encerrar'} titulo="Encerrar Minhas Compras" aoFechar={() => setConfirmar(null)}>
        <p className="font-texto text-[16px]">
          Você tem {elenco.length} jogadores e os mínimos por posição. Depois de encerrar, você não marca mais ninguém neste Mercado Inicial. O
          Mercado fecha quando todos encerrarem.
        </p>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button type="button" className="botao-pixel fantasma" onClick={() => setConfirmar(null)}>
            Voltar
          </button>
          <button
            type="button"
            className="botao-pixel verde"
            disabled={enviando}
            onClick={() => {
              setConfirmar(null)
              void executar(() => repo.encerrarCompras(liga.id), 'Compras encerradas!', 'Não foi possível encerrar as compras.')
            }}
          >
            Encerrar compras
          </button>
        </div>
      </Modal>
      <Modal aberto={confirmar === 'completar'} titulo="Completar e encerrar o Mercado" aoFechar={() => setConfirmar(null)}>
        <p className="font-texto text-[16px]">
          Quem ainda não tem {ELENCO_MINIMO} com os mínimos por posição recebe os jogadores mais baratos que faltam, primeiro nas posições
          obrigatórias (sempre cabendo na reserva da trava). Leilões em andamento terminam sem venda. Depois a IA completa os elencos dela e
          começa a pré-temporada. Não dá para desfazer.
        </p>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button type="button" className="botao-pixel fantasma" onClick={() => setConfirmar(null)}>
            Voltar
          </button>
          <button
            type="button"
            className="botao-pixel vermelho"
            disabled={enviando}
            onClick={() => {
              setConfirmar(null)
              void executar(() => repo.completarEEncerrarMercado(liga.id), 'Mercado encerrado! Elencos completos.', 'Não foi possível encerrar o Mercado.')
            }}
          >
            Completar e encerrar
          </button>
        </div>
      </Modal>
    </div>
  )
}

/**
 * "Fulano desconectou": compara quem estava online com quem esta agora (Presence). So avisa depois
 * da primeira lista e nunca de si mesmo; "voltou" so vale para quem ja tinha sido visto online.
 */
function useAvisoDeQueda(humanos: readonly Clube[], online: ReadonlySet<string> | null, meuClubeId: string, souCriador: boolean) {
  const { avisar } = useJogo()
  const antes = useRef<ReadonlySet<string> | null>(null)
  const jaVistos = useRef(new Set<string>())
  useEffect(() => {
    const anterior = antes.current
    antes.current = online
    if (!online) return
    const vistosAntes = new Set(jaVistos.current)
    for (const id of online) jaVistos.current.add(id)
    if (!anterior) return
    for (const c of humanos) {
      if (c.id === meuClubeId || c.donoId === null) continue
      const nome = c.donoApelido ?? c.nome
      if (anterior.has(c.donoId) && !online.has(c.donoId)) {
        avisar(`${nome} desconectou.${souCriador ? ' Você pode pausar o Mercado enquanto isso.' : ''}`, 'erro')
      } else if (!anterior.has(c.donoId) && online.has(c.donoId) && vistosAntes.has(c.donoId)) {
        avisar(`${nome} voltou ao Mercado.`)
      }
    }
  }, [online, humanos, meuClubeId, souCriador, avisar])
}

/**
 * Sons e avisos do Mercado ao vivo: plim a cada lance novo, tique nos ultimos 3 segundos,
 * martelo quando um leilao e vendido e aviso de nova rodada. Compara com o que ja tinha visto
 * (refs mexidas so dentro dos efeitos) para nao tocar nada na primeira carga.
 */
function useSonsDoMercado(
  estado: EstadoMercado | null,
  agora: number,
  jogadores: ReadonlyMap<string, Jogador>,
  clubes: ReadonlyMap<string, Clube>,
  meuClubeId: string,
  ritmo: LigaResumo['ritmoMercado'],
) {
  const { avisar } = useJogo()
  const visto = useRef<{ lance: string | null; leiloes: Map<string, string>; rodada: string | null } | null>(null)
  const ultimoTique = useRef('')

  useEffect(() => {
    if (!estado) return
    const leiloes = new Map(estado.leiloes.map((l) => [l.id, l.status]))
    const antes = visto.current
    visto.current = { lance: estado.lances[0]?.id ?? null, leiloes, rodada: estado.rodada?.id ?? null }
    if (!antes) return
    if (estado.lances[0] && estado.lances[0].id !== antes.lance) som.lance()
    for (const l of estado.leiloes) {
      if (antes.leiloes.get(l.id) !== 'ativo' || l.status !== 'encerrado') continue
      const nome = jogadores.get(l.jogadorId)?.nome ?? 'Jogador'
      const vencedor = l.vencedorClubeId ? clubes.get(l.vencedorClubeId) : null
      if (vencedor) {
        som.martelo()
        avisar(
          `Vendido! ${nome} vai para ${vencedor.id === meuClubeId ? 'o seu clube' : vencedor.nome} por ${formatarDinheiro(l.lanceAtual)}.`,
          vencedor.id === meuClubeId ? 'sucesso' : 'info',
        )
      } else {
        avisar(`Ninguém abriu o leilão de ${nome}: ele volta na próxima rodada.`)
      }
    }
    if (estado.rodada && estado.rodada.id !== antes.rodada && estado.rodada.status === 'selecao') {
      som.dica()
      avisar(`Rodada de Mercado #${estado.rodada.numero} aberta: ${duracaoSelecao(estado.rodada.numero, ritmo) / 60} minutos para marcar os alvos.`)
    }
  }, [estado, jogadores, clubes, meuClubeId, avisar, ritmo])

  // Tique do relogio do leilao nos ultimos segundos (uma vez por segundo)
  const ativo = estado?.rodada?.status === 'leilao' ? estado.leiloes.find((l) => l.status === 'ativo') : undefined
  const segundos = ativo && !estado?.rodada?.pausadaEm ? segundosRestantes(ativo.terminaEm, agora) : 0
  useEffect(() => {
    if (!ativo || segundos < 1 || segundos > TEMPO_MERCADO.martelo) return
    const chave = `${ativo.id}:${ativo.terminaEm}:${segundos}`
    if (ultimoTique.current === chave) return
    ultimoTique.current = chave
    som.tique()
  }, [ativo, segundos])
}

/** Fanfarra quando o Mercado Inicial fecha com a tela aberta. */
function useAvisoDeFechamento(status: LigaResumo['status']) {
  const { avisar } = useJogo()
  const anterior = useRef(status)
  useEffect(() => {
    const antes = anterior.current
    anterior.current = status
    if (antes === 'mercado' && status !== 'mercado') {
      som.fanfarra()
      avisar('Mercado Inicial encerrado! A IA completou os elencos e começa a pré-temporada.', 'sucesso')
    }
  }, [status, avisar])
}
