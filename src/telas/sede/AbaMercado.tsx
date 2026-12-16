// Aba 2 da Sede: Mercado Inicial por rodadas (Secao 5 e Tela 4 do CLAUDE.md).
// Lobby: vitrine para estudar os alvos. Mercado aberto: Selecao Oculta (marcar, confirmar, encerrar),
// Apuracao e Palco do Leilao ao vivo. Depois: aviso de Mercado encerrado e vitrine para estudo.
// O relogio e as regras sao do servidor (useMercado); aqui as mesmas regras puras de lib/mercado
// so desenham o cadeado e o botao certo antes de perguntar ao banco.
import { CheckCircle2, Clock, Hourglass, Lock, ScrollText } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Dica } from '../../componentes/Dica'
import { Modal } from '../../componentes/Modal'
import { useJogo } from '../../contexto/useJogo'
import { useMercado } from '../../contexto/useMercado'
import { veOcultos } from '../../lib/arquetipos'
import { ELENCO_MINIMO } from '../../lib/economia'
import { formatarDinheiro, formatarDinheiroCompleto } from '../../lib/formatacao'
import {
  disponivelNoMercado,
  MSG_MERCADO,
  podeDarLance,
  podeMarcar,
  proximoLance,
  reservaDasVagas,
  RODADA_PARA_COMPLETAR,
  segundosRestantes,
  TEMPO_MERCADO,
  type ComPreco,
} from '../../lib/mercado'
import { som } from '../../lib/som'
import type { Clube, EstadoMercado, Jogador, LigaResumo } from '../../tipos/dominio'
import { PalcoLeilao, type LanceDisponivel } from './mercado/PalcoLeilao'
import { VitrineMercado, type SituacaoCard } from './mercado/VitrineMercado'

interface Props {
  clube: Clube
  liga: LigaResumo
  clubes: Clube[]
  jogadores: Jogador[]
  elenco: Jogador[]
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

export function AbaMercado({ clube, liga, clubes, jogadores, elenco }: Props) {
  const { repo, avisar } = useJogo()
  const { estado, agora, erro, recarregar } = useMercado(liga.id, liga.status)
  const [aguardando, setAguardando] = useState<ReadonlySet<string>>(new Set())
  const [enviando, setEnviando] = useState(false)
  const [confirmar, setConfirmar] = useState<'encerrar' | 'completar' | null>(null)
  const verTracos = veOcultos(clube.arquetipo)
  const souCriador = liga.criadorId === clube.donoId

  const clubesPorId = useMemo(() => new Map(clubes.map((c) => [c.id, c])), [clubes])
  const jogadoresPorId = useMemo(() => new Map(jogadores.map((j) => [j.id, j])), [jogadores])
  const humanos = useMemo(() => clubes.filter((c) => c.donoId !== null).sort((a, b) => a.vaga - b.vaga), [clubes])
  const disponiveis = useMemo(() => {
    const ehHumano = new Set(humanos.map((c) => c.id))
    return jogadores.filter((j) => disponivelNoMercado(j.clubeId, (id) => ehHumano.has(id)))
  }, [jogadores, humanos])
  const comPreco = useMemo<ComPreco[]>(() => disponiveis.map((j) => ({ id: j.id, preco: j.precoBase })), [disponiveis])
  const tamanhoElenco = useMemo(() => {
    const m = new Map<string, number>()
    for (const j of jogadores) if (j.clubeId) m.set(j.clubeId, (m.get(j.clubeId) ?? 0) + 1)
    return m
  }, [jogadores])

  const reserva = reservaDasVagas(ELENCO_MINIMO - elenco.length, comPreco)
  const caixaLivre = clube.caixa - reserva

  useSonsDoMercado(estado, agora, jogadoresPorId, clubesPorId, clube.id)
  useAvisoDeFechamento(liga.status)

  const rodada = liga.status === 'mercado' ? (estado?.rodada ?? null) : null
  const emSelecao = rodada?.status === 'selecao'
  const marcados = useMemo(() => new Set(estado?.meusInteresses ?? []), [estado])
  const confirmou = estado?.confirmados.includes(clube.id) ?? false

  // ---- Selecao Oculta ----
  const marcadosComPreco = useMemo<ComPreco[]>(
    () => [...marcados].map((id) => ({ id, preco: jogadoresPorId.get(id)?.precoBase ?? 0 })),
    [marcados, jogadoresPorId],
  )
  const custoMarcados = marcadosComPreco.reduce((s, m) => s + m.preco, 0)
  const situacao = (j: Jogador): SituacaoCard => {
    if (marcados.has(j.id)) return 'marcado'
    return podeMarcar(clube.caixa, elenco.length, marcadosComPreco, { id: j.id, preco: j.precoBase }, comPreco) ? 'livre' : 'travado'
  }
  const bloqueioMarcacao = clube.encerrouCompras
    ? 'Você encerrou as compras. Acompanhe os leilões e o fim do Mercado.'
    : confirmou
      ? 'Alvos confirmados! Esperando os outros técnicos (ou o fim do tempo) para a apuração.'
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

  const executar = async (acao: () => Promise<void>, sucesso: string, falha: string) => {
    setEnviando(true)
    try {
      await acao()
      som.confirmar()
      avisar(sucesso, 'sucesso')
    } catch (e) {
      som.erro()
      avisar(mensagem(e, falha), 'erro')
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
    if (ativo.liderClubeId === clube.id) return { valor, bloqueio: MSG_MERCADO.jaLidera }
    if (segundosRestantes(ativo.terminaEm, agora) === 0) return { valor, bloqueio: 'O martelo está batendo...' }
    if (!podeDarLance(clube.caixa, elenco.length, valor, ativo.jogadorId, comPreco)) return { valor, bloqueio: MSG_MERCADO.trava }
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

  return (
    <div className="space-y-6">
      <section className="caixa-rpg">
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-3">
          <Indicador
            titulo="Rodada de Mercado"
            valor={rodada ? `#${rodada.numero}` : liga.status === 'lobby' ? 'Fechado' : 'Encerrado'}
            dica="As rodadas de mercado se repetem até todos os técnicos terem 18 atletas."
            cor={rodada ? 'text-gramado' : 'text-apagado'}
          />
          {emSelecao && (
            <Indicador
              titulo="Tempo"
              valor={mmss(segundosRestantes(rodada.terminaEm, agora))}
              dica={`Cada rodada de seleção dura ${TEMPO_MERCADO.selecao / 60} minutos, ou acaba antes quando todos confirmam os alvos.`}
              cor={segundosRestantes(rodada.terminaEm, agora) <= 30 ? 'text-perigo' : 'text-texto'}
              icone={<Clock size={12} />}
            />
          )}
          <Indicador
            titulo="Elenco Atual"
            valor={`${elenco.length}/${ELENCO_MINIMO}`}
            dica={`Faltam ${Math.max(0, ELENCO_MINIMO - elenco.length)} atletas para o mínimo obrigatório.`}
            cor={elenco.length >= ELENCO_MINIMO ? 'text-gramado' : 'text-ouro'}
          />
          <Indicador
            titulo="Caixa Livre"
            valor={formatarDinheiro(caixaLivre)}
            dica={`Caixa total ${formatarDinheiroCompleto(clube.caixa)} menos a reserva obrigatória.`}
            cor={caixaLivre >= 0 ? 'text-gramado' : 'text-perigo'}
          />
          <Indicador
            titulo={`Reserva (${ELENCO_MINIMO} vagas)`}
            valor={formatarDinheiro(reserva)}
            dica={`Dinheiro travado para completar ${Math.max(0, ELENCO_MINIMO - elenco.length)} vagas com os jogadores mais baratos do Mercado. Nenhuma marcação ou lance pode usar este valor.`}
            cor="text-celeste"
            icone={<Lock size={10} />}
          />
        </div>
        {liga.status === 'lobby' && (
          <p className="mt-4 font-texto text-[15px] text-ouro">
            Mercado Inicial fechado: ele abre quando o criador da liga der a largada no Lobby, depois que todos terminarem a Forja. Estude os alvos!
          </p>
        )}
        {liga.status !== 'lobby' && liga.status !== 'mercado' && (
          <p className="mt-4 font-texto text-[15px] text-ouro">
            Mercado Inicial encerrado. Multas rescisórias, trocas e a Peneira da Base chegam no Mercado durante a temporada.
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
              className="botao-pixel verde pulso-pixel"
              disabled={enviando || confirmou || clube.encerrouCompras}
              onClick={() => void executar(() => repo.confirmarAlvos(liga.id), 'Alvos confirmados!', 'Não foi possível confirmar os alvos.')}
            >
              <CheckCircle2 size={16} strokeWidth={3} /> {confirmou ? 'Alvos confirmados' : 'Confirmar Alvos da Rodada'}
            </button>
            {elenco.length >= ELENCO_MINIMO && !clube.encerrouCompras && (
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
              return (
                <li
                  key={c.id}
                  className={`flex items-center gap-1 border-4 border-sombra px-2 py-1 font-texto text-[14px] font-extrabold ${pronto ? 'bg-gramado-vivo text-sombra' : 'bg-painel-2'}`}
                >
                  {pronto ? <CheckCircle2 size={14} strokeWidth={3} /> : <Hourglass size={14} />}
                  {c.sigla} {tamanhoElenco.get(c.id) ?? 0}/{ELENCO_MINIMO}
                  <span className="font-normal">{c.encerrouCompras ? '• encerrou' : pronto ? '• confirmou' : '• escolhendo'}</span>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {rodada && rodada.status !== 'selecao' && rodada.resumo && (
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
            caixaLivre={caixaLivre}
            reserva={reserva}
          />
        ) : (
          <p className="caixa-rpg font-texto text-[16px] text-apagado">Preparando o próximo leilão...</p>
        ))}

      {rodada?.status !== 'leilao' && (
        <VitrineMercado
          disponiveis={disponiveis}
          clubesPorId={clubesPorId}
          verTracos={verTracos}
          marcacao={emSelecao ? { marcados, aguardando, situacao, alternar: (j) => void alternar(j), bloqueio: bloqueioMarcacao } : undefined}
        />
      )}

      <Modal aberto={confirmar === 'encerrar'} titulo="Encerrar Minhas Compras" aoFechar={() => setConfirmar(null)}>
        <p className="font-texto text-[16px]">
          Você tem {elenco.length} jogadores. Depois de encerrar, você não marca mais ninguém neste Mercado Inicial. O Mercado fecha quando todos encerrarem.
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
          Quem ainda tem menos de {ELENCO_MINIMO} recebe os jogadores mais baratos que faltam (sempre cabendo na reserva da trava). Leilões em andamento
          terminam sem venda. Depois a IA completa os elencos dela e começa a pré-temporada. Não dá para desfazer.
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
      avisar(`Rodada de Mercado #${estado.rodada.numero} aberta: ${TEMPO_MERCADO.selecao / 60} minutos para marcar os alvos.`)
    }
  }, [estado, jogadores, clubes, meuClubeId, avisar])

  // Tique do relogio do leilao nos ultimos segundos (uma vez por segundo)
  const ativo = estado?.rodada?.status === 'leilao' ? estado.leiloes.find((l) => l.status === 'ativo') : undefined
  const segundos = ativo ? segundosRestantes(ativo.terminaEm, agora) : 0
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
