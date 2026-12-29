// Tela 6: Partida ao vivo (amistoso contra um clube da liga). Placar de TV, campo animado, narracao,
// painel dos 11, cartas, Vestiario no intervalo, duelo de penaltis e Pos-jogo. Roda no navegador
// (o motor e deterministico pela seed da URL); amistoso nao grava nada no banco.
import { SeloCompeticao } from '../../componentes/SeloCompeticao'
import { ArrowLeft, BarChart3, Cloud, CloudFog, CloudRain, CloudSun, CloudLightning, Moon, Pause, Play, Radar, RotateCcw, Sun, Users, Video } from 'lucide-react'
import { formatarDinheiro } from '../../lib/formatacao'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Carregando } from '../../componentes/Carregando'
import { EscudoPixel } from '../../componentes/EscudoPixel'
import { Tutor } from '../../componentes/Tutor'
import { useDadosLiga } from '../../contexto/useDadosLiga'
import { useFichasReais } from '../../contexto/useFichasReais'
import { useJogo } from '../../contexto/useJogo'
import { usePartidaAoVivo, type OpcoesSincronia, type Velocidade } from '../../contexto/usePartidaAoVivo'
import { rotuloDuracao } from '../../lib/duracaoPartida'
import { textoDeEspera } from '../../lib/motor/sincronia'
import { usePrancheta } from '../../contexto/usePrancheta'
import type { CenarioPartida } from '../../lib/desenhoPartida'
import { lerRegiao } from '../../lib/estadio/cenario'
import { regiaoDaUf } from '../../lib/cidades'
import { NOME_HORARIO, NOME_TEMPO } from '../../lib/estadio/clima'
import { contextoDoAmistoso, efeitoDoClima, forcaEstimada, jogadorParaPartida, montarTime, uniformesDoJogo, type Prancheta } from '../../lib/motor/amistoso'
import type { Motor } from '../../lib/motor/partida'
import { eventoDoJogo, rolagensDosSubEventos, sorteioDoEvento, type RolagemD100 } from '../../lib/motor/eventosEspeciais'
import { efeitoDoLaboratorio, efeitoVisual } from '../../lib/transmissao/camadaEspecial'
import { tituloDoEvento } from '../../lib/transmissao/tituloEvento'
import { TituloEventoNaTela } from './TituloEventoNaTela'
import { useTitulosDeEvento } from './useTitulosDeEvento'
import type { EventoLaboratorio } from './LaboratorioTransmissao'
import { EscolhaApagao } from './EscolhaApagao'
import { COBRANCAS_REGULARES, dossie, proximoBatedor, rodadaDaDisputa, vezDe, type Disputa } from '../../lib/motor/penaltis'
import type { Comando, Evento, JogadorPartida, Lado, ResultadoPartida, TimePartida, TipoEvento } from '../../lib/motor/tipos'
import { novaSeedAleatoria } from '../../lib/prng'
import { navegar } from '../../lib/rota'
import { som } from '../../lib/som'
import type { FichaAtributos } from '../../lib/atributos'
import type { Clube, Jogador, Uniforme } from '../../tipos/dominio'
import { DueloPenalti, RevelacaoPenalti } from './DueloPenalti'
import { PainelTime, JanelaTrocas } from './PainelTime'
import { BarraDeComando } from './BarraDeComando'
import { LaboratorioTransmissao, type VisualLaboratorio } from './LaboratorioTransmissao'
import { guardarRitmoDoLaboratorio, lerRitmoDoLaboratorio, type RitmoLaboratorio } from '../../lib/transmissao/ritmoLaboratorio'
import { TransmissaoAoVivo } from './TransmissaoAoVivo'
import { RadarPosicionamento } from './RadarPosicionamento'
import { ferramentasDeTeste } from '../../dados/ambiente'
import { PosJogo, Vestiario } from './VestiarioPosJogo'
import { StatsZonas } from './StatsZonas'
import { NOME_CAMERA, type ModoCamera } from '../../lib/transmissao/cameras'
import type { ConfigCena } from '../../lib/transmissao/cena'
import { radarLigado, salvarRadar, type CoresRadar } from '../../lib/transmissao/radar'
import { replayLigado, salvarReplay } from '../../lib/transmissao/replayLigado'
import { sentidoNaTela } from '../../lib/transmissao/ladoDoCampo'

const NOME_FASE: Record<string, string> = {
  pre_jogo: 'PRÉ-JOGO',
  primeiro_tempo: '1º TEMPO',
  intervalo: 'INTERVALO',
  segundo_tempo: '2º TEMPO',
  fim_tempo_normal: 'FIM DO TEMPO NORMAL',
  prorrogacao_1: 'PRORROGAÇÃO 1',
  intervalo_prorrogacao: 'INTERVALO DA PRORROGAÇÃO',
  prorrogacao_2: 'PRORROGAÇÃO 2',
  penaltis: 'PÊNALTIS',
  encerrada: 'FIM DE JOGO',
}

const COR_EVENTO: Partial<Record<TipoEvento, string>> = {
  gol: 'bg-ouro-vivo text-sombra font-extrabold',
  amarelo: 'border-l-8 border-ouro-vivo',
  vermelho: 'border-l-8 border-perigo-vivo font-bold',
  penalti: 'border-l-8 border-perigo-vivo font-bold',
  penalti_perdido: 'border-l-8 border-celeste-vivo font-bold',
  trave: 'border-l-8 border-white font-bold',
  defesa: 'border-l-8 border-celeste-vivo',
  substituicao: 'text-apagado',
  tatica: 'text-celeste',
  carta: 'text-celeste font-bold',
  lesao: 'text-perigo',
  intervalo: 'bg-painel-2 font-bold',
  fim: 'bg-painel-2 font-bold',
  inicio: 'bg-painel-2 font-bold',
  cobranca: 'border-l-8 border-ouro-vivo font-bold',
  especial: 'border-l-8 border-ouro bg-ouro/15 font-bold',
}

/** Lances que ganham a legenda de TV no pe da transmissao (o gol tem o banner proprio). */
const LEGENDA: ReadonlySet<TipoEvento> = new Set<TipoEvento>(['especial', 'defesa', 'fora', 'trave', 'bloqueio', 'chance', 'falta_perigosa', 'amarelo', 'vermelho', 'penalti', 'penalti_perdido', 'lesao', 'substituicao', 'impedimento', 'escanteio'])

/**
 * Faixa de lance no alto do campo (Secao 7.6). Trave, defesa, falta, impedimento e penalti aparecem
 * como balao dentro da propria cena, em cima do lance; aqui ficam os que nao tem balao na cena.
 */
const BALAO: Partial<Record<TipoEvento, string>> = {
  falta_perigosa: 'Falta perigosa!',
  escanteio: 'Escanteio!',
  amarelo: 'Amarelo!',
  vermelho: 'Expulso!',
}

/** Laboratorio da Transmissao: o titulo que cada evento forcado mostra (como no jogo de verdade). */
const MOMENTO_DO_LABORATORIO: Readonly<Record<EventoLaboratorio, Evento['especial'] | null>> = {
  nenhum: null,
  fumaca: 'sinalizadores',
  bubassauro: 'bubassauro',
  escuro: 'apagao',
}

const CHAVE_CARAMELO_LAB = 'camisapesada_lab_caramelo'
/** Laboratorio: guarda o pedido do Caramelo para o proximo amistoso (sobrevive a troca de tela). */
function pedirCarameloNoLaboratorio(bencao: boolean) {
  sessionStorage.setItem(CHAVE_CARAMELO_LAB, bencao ? 'bencao' : 'caramelo')
}
/** Pedido do Caramelo: true = com Bencao, false = sem, null = nenhum (o jogo apaga depois de montar). */
function carameloPedidoNoLaboratorio(): boolean | null {
  const v = sessionStorage.getItem(CHAVE_CARAMELO_LAB)
  return v === null ? null : v === 'bencao'
}

function IconeClima({ tempo, horario }: { tempo: string; horario: string }) {
  if (horario === 'noite' && (tempo === 'sol' || tempo === 'nublado')) return <Moon size={18} />
  if (tempo === 'sol') return horario === 'entardecer' ? <CloudSun size={18} /> : <Sun size={18} />
  if (tempo === 'nublado') return <Cloud size={18} />
  if (tempo === 'chuva') return <CloudRain size={18} />
  if (tempo === 'chuvaPesada') return <CloudLightning size={18} />
  return <CloudFog size={18} />
}

function relogio(minuto: number, acrescimo: number): string {
  return `${String(minuto).padStart(2, '0')}'${acrescimo > 0 ? `+${acrescimo}` : ''}`
}

/** Nome que aparece sobre o portador da bola: o sobrenome (ou os dois ultimos, como "Neto 2"). */
function nomeCurto(nome: string): string {
  const partes = nome.trim().split(/\s+/)
  if (partes.length <= 1) return nome
  const ultimo = partes[partes.length - 1]
  return ultimo.length <= 3 || /^\d+$/.test(ultimo) ? partes.slice(-2).join(' ') : ultimo
}

/** A disputa sem as ultimas `n` cobrancas (as que ainda estao passando na tela). */
function esconderCobrancas(d: Disputa, n: number): Disputa {
  if (n <= 0) return d
  const cobrancas = d.cobrancas.slice(0, Math.max(0, d.cobrancas.length - n))
  const placar: [number, number] = [0, 1].map((l) => cobrancas.filter((c) => c.time === l && c.resultado === 'gol').length) as [number, number]
  return { ...d, cobrancas, placar, vencedor: null }
}

type Pendencia =
  | { tipo: 'apito' }
  | { tipo: 'vestiario' }
  | { tipo: 'ordem' }
  | { tipo: 'penalti'; modo: 'bater' | 'defender'; batedorId: string; goleiroId: string; disputa: boolean }
  /** Apagao do refletor: o tecnico escolhe esfriar ou pressionar no escuro. */
  | { tipo: 'apagao' }
  | null

/** O que o jogo espera do tecnico humano agora (null = a bola pode rolar). */
function pendenciaDe(m: Motor, humano: Lado): Pendencia {
  const e = m.estado()
  if (e.fase === 'pre_jogo') return { tipo: 'apito' }
  if (e.fase === 'intervalo' || e.fase === 'fim_tempo_normal' || e.fase === 'intervalo_prorrogacao') return { tipo: 'vestiario' }
  if (e.especial?.apagaoPendente && e.especial.lado === humano) return { tipo: 'apagao' }
  if (e.penaltiPendente) {
    const p = e.penaltiPendente
    return { tipo: 'penalti', modo: p.time === humano ? 'bater' : 'defender', batedorId: p.batedorId, goleiroId: p.goleiroId, disputa: false }
  }
  if (e.fase === 'penaltis' && e.disputa) {
    const vez = vezDe(e.disputa)
    if (vez === null) return null
    const goleiro = m.emCampo(vez === 0 ? 1 : 0).find((p) => p.vaga.posicao === 'GOL' && !p.expulso)
    return {
      tipo: 'penalti',
      modo: vez === humano ? 'bater' : 'defender',
      batedorId: proximoBatedor(e.disputa, vez),
      goleiroId: goleiro?.id ?? '',
      disputa: true,
    }
  }
  return null
}

interface PropsAoVivo {
  times: [TimePartida, TimePartida]
  clubes: [Clube, Clube]
  uniformes: readonly [Uniforme, Uniforme]
  ctx: ReturnType<typeof contextoDoAmistoso>
  chave: string
  humano: Lado
  aoSair: () => void
  aoRevanche?: () => void
  aoNovoJogo?: () => void
  /** "Amistoso" ou "Série C • Rodada 3" (placar de TV e Pos-jogo). */
  rotulo?: string
  /** Jogo pela Prancheta (amigos x amigos): o tecnico so assiste, o Auxiliar Tecnico comanda. */
  soAssistir?: boolean
  /**
   * Usuario x usuario (decisao do dono em 2026-12-19): sem pausar nem acelerar, o jogo corre no mesmo
   * ritmo para os dois tecnicos.
   */
  ritmoFixo?: boolean
  /**
   * Jogo oficial: minutos de relogio escolhidos na criacao da liga (lib/duracaoPartida.ts). Contra a IA
   * so sobra a pausa; entre amigos o ritmo e o da liga para os dois. Sem isso (amistoso), as velocidades.
   */
  duracaoMin?: number
  /** Laboratorio (so na Previa): o ritmo do motor e a duracao deste jogo. */
  ritmoDoLaboratorio?: RitmoLaboratorio
  /** Chamado uma vez quando o jogo termina (o campeonato grava o resultado). */
  aoTerminar?: (resultado: ResultadoPartida, comandos: ReadonlyArray<{ passo: number; comando: Comando }>) => void
  /** Rodape do Pos-jogo (o campeonato mostra se o resultado foi gravado). */
  rodapePosJogo?: ReactNode
  /** Logo abaixo do placar do Pos-jogo (o campeonato mostra o quadro "E agora?"). */
  destaquePosJogo?: (resultado: ResultadoPartida) => ReactNode
  /** Jogo ao vivo entre amigos (os dois comandam; lib/motor/sincronia.ts). */
  sincronia?: OpcoesSincronia
  /** Jogo oficial com bilheteria: publico pagante e renda do mandante no placar de TV. */
  publico?: { publico: number; renda: number }
  /** Copa Relampago: sem virada de temporada (a ficha nao fala da evolucao dos jovens). */
  semVirada?: boolean
  /** Dado da mesa que tirou o Evento Aleatorio deste jogo (aparece no titulo do evento). */
  rolagemDoEvento?: RolagemD100 | null
  /** Cada gol que aparece na tela (placar ja com ele): o jogo oficial avisa o Plantao dos amigos. */
  aoGolNaTela?: (placar: [number, number], lado: Lado, minuto: number, jogadorId: string | null) => void
}

function OrdemBatedores({ ordem, nomes, aoConfirmar }: { ordem: readonly string[]; nomes: ReadonlyMap<string, string>; aoConfirmar: (o: string[]) => void }) {
  const [lista, setLista] = useState([...ordem])
  const mover = (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= lista.length) return
    const nova = [...lista]
    ;[nova[i], nova[j]] = [nova[j], nova[i]]
    setLista(nova)
  }
  return (
    <section className="caixa-rpg space-y-2" aria-label="Ordem dos batedores">
      <h2 className="titulo-pixel text-[28px] text-ouro">Disputa de pênaltis!</h2>
      <p className="font-texto text-[14px]">Entregue a ordem ao árbitro. Os melhores já estão em cima (o goleiro por último).</p>
      <ol className="space-y-1">
        {lista.map((id, i) => (
          <li key={id} className="flex items-center gap-2 border-2 border-sombra bg-painel px-2 py-0.5 font-texto text-[14px]">
            <span className="w-5 font-extrabold">{i + 1}</span>
            <span className="flex-1 truncate">{nomes.get(id) ?? id}</span>
            <button type="button" className="botao-pixel fantasma !px-2 !py-0 !text-[12px]" onClick={() => mover(i, -1)} aria-label={`Subir ${nomes.get(id)}`}>
              ▲
            </button>
            <button type="button" className="botao-pixel fantasma !px-2 !py-0 !text-[12px]" onClick={() => mover(i, 1)} aria-label={`Descer ${nomes.get(id)}`}>
              ▼
            </button>
          </li>
        ))}
      </ol>
      <button type="button" className="botao-pixel verde grande w-full" onClick={() => aoConfirmar(lista)}>
        Entregar a ordem
      </button>
    </section>
  )
}

/** Painel da disputa: uma bolinha por cobranca (verde = gol, vermelha = perdeu) e quem bate a seguir. */
function PlacarDisputa({ disputa, siglas, cores, nomes, humano }: { disputa: Disputa; siglas: [string, string]; cores: [string, string]; nomes: ReadonlyMap<string, string>; humano: Lado }) {
  const vez = vezDe(disputa)
  return (
    <aside className="caixa-rpg h-fit space-y-3" aria-label="Disputa de pênaltis">
      <h2 className="titulo-pixel text-[24px] text-ouro">Disputa de pênaltis</h2>
      {([0, 1] as const).map((l) => {
        const minhas = disputa.cobrancas.filter((c) => c.time === l)
        const casas = Math.max(COBRANCAS_REGULARES, minhas.length + (vez === l ? 1 : 0))
        return (
          <div key={l} className="space-y-1">
            <p className="flex items-center gap-2 font-texto text-[15px] font-extrabold">
              <span className="h-4 w-2 border-2 border-sombra" style={{ background: cores[l] }} aria-hidden />
              {siglas[l]} {l === humano && <span className="selo-pixel !text-[11px]">você</span>}
              <span className="titulo-pixel ml-auto text-[26px]">{disputa.placar[l]}</span>
            </p>
            <ol className="flex flex-wrap gap-1" aria-label={`Cobranças de ${siglas[l]}`}>
              {Array.from({ length: casas }, (_, i) => {
                const c = minhas[i]
                const texto = c ? `${i + 1}ª: ${c.batedorNome}, ${c.resultado === 'gol' ? 'gol' : 'perdeu'}` : `${i + 1}ª: a bater`
                return (
                  <li
                    key={i}
                    title={texto}
                    aria-label={texto}
                    className={`h-5 w-5 rounded-full border-2 border-sombra ${c ? (c.resultado === 'gol' ? 'bg-gramado-vivo' : 'bg-perigo-vivo') : 'bg-[var(--barra-vazia)]'}`}
                  />
                )
              })}
            </ol>
          </div>
        )
      })}
      {vez !== null && (
        <p className="border-t-4 border-dashed border-sombra pt-2 font-texto text-[14px]">
          Na marca: <strong>{nomes.get(proximoBatedor(disputa, vez)) ?? ''}</strong> ({siglas[vez]})
        </p>
      )}
      <p className="font-texto text-[12px] text-apagado">
        {COBRANCAS_REGULARES} cobranças para cada lado; se empatar, alternadas até alguém errar. Mind game: 1 por rodada.
      </p>
    </aside>
  )
}

export function AoVivo({ times, clubes, uniformes, ctx, chave, humano, aoSair, aoRevanche, aoNovoJogo, rotulo = 'Amistoso', soAssistir = false, ritmoFixo = false, duracaoMin, aoTerminar, rodapePosJogo, destaquePosJogo, sincronia, publico, semVirada = false, rolagemDoEvento = null, aoGolNaTela, ritmoDoLaboratorio }: PropsAoVivo) {
  const [trocasAbertas, setTrocasAbertas] = useState(false)
  const [revelando, setRevelando] = useState<Evento | null>(null)
  const [ordemEntregue, setOrdemEntregue] = useState(false)
  // Painel ao lado do campo em abas (desenho aprovado pelo dono em 2026-12-28)
  const [abaLado, setAbaLado] = useState<'narracao' | 'stats' | 'campo'>('narracao')
  const painelRef = useRef<HTMLDivElement>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [camera, setCamera] = useState<ModoCamera>('tv')
  // Na duracao da liga a camera automatica segue os momentos (momentos.ts): lance quente na TV, o resto nas bolinhas
  const [cameraAuto, setCameraAuto] = useState(true)
  const [comRadar, setComRadar] = useState(radarLigado)
  const [comReplay, setComReplay] = useState(replayLigado)
  // Jogador que o tecnico tocou no painel: fica destacado em campo por alguns segundos
  const [destaque, setDestaque] = useState<{ id: string; vez: number } | null>(null)
  useEffect(() => {
    if (!destaque) return
    const id = window.setTimeout(() => setDestaque(null), 6000)
    return () => window.clearTimeout(id)
  }, [destaque])
  // Laboratorio: o titulo do evento escolhido aparece como no jogo (a Bencao quando o cachorro chega na trave)
  const [titulosDoLaboratorio, setTitulosDoLaboratorio] = useState<readonly Evento[]>([])
  const [laboratorio, setLaboratorio] = useState<VisualLaboratorio>(() => ({ estadio: clubes[0].estadio, regiao: lerRegiao(regiaoDaUf(clubes[0].estado)), clima: ctx.clima, evento: 'nenhum' }))
  // Assistindo (jogo pela Prancheta): so o apito inicial espera; o resto o Auxiliar e o motor decidem
  const pendenciaAgora = useCallback((m: Motor): Pendencia => {
    const p = pendenciaDe(m, humano)
    return soAssistir && p?.tipo !== 'apito' ? null : p
  }, [humano, soAssistir])
  const pararEm = useCallback((m: Motor) => pendenciaAgora(m) !== null, [pendenciaAgora])
  // Cobranca pedida pelo tecnico: o passo que vier com as escolhas do duelo vira a revelacao
  const cobrou = useRef(false)
  const aoPassar = useCallback((novos: readonly Evento[]) => {
    if (!cobrou.current) return
    const e = [...novos].reverse().find((x) => x.escolhasPenalti)
    if (!e) return
    cobrou.current = false
    setRevelando(e)
  }, [])
  // A revelacao do penalti segura o proximo passo; a janela de trocas pausa ate a animacao (no jogo
  // entre amigos ninguem pausa: a troca vale no proximo lance)
  const jogo = usePartidaAoVivo(times, ctx, chave, humano, pararEm, revelando !== null, trocasAbertas && !ritmoFixo, aoPassar, sincronia, duracaoMin !== undefined ? duracaoMin * 60 : null)
  const sinc = jogo.sincronia
  const { motor, ultimos, revelados, emLance, emReplay, avancar, tv } = jogo
  const estado = motor.estado()
  // O tecnico so decide depois que o lance termina de passar na tela
  // Esperando o outro tecnico fechar o lance: nada para decidir ate o passo ser jogado
  const pendencia = emLance || sinc?.esperando ? null : pendenciaAgora(motor)
  const outroLado: Lado = humano === 0 ? 1 : 0
  const motivoEspera = sinc?.esperando && !emLance ? (estado.especial?.apagaoPendente && estado.especial.lado !== humano ? 'apagao' : (pendenciaAgora(motor)?.tipo ?? 'lance')) : null
  const fichas = useMemo(() => new Map<string, JogadorPartida>([...times[0].titulares, ...times[0].reservas, ...times[1].titulares, ...times[1].reservas].map((j) => [j.id, j])), [times])
  const nomes = useMemo(() => new Map([...fichas.values()].map((j) => [j.id, j.nome])), [fichas])

  // Eventos do ultimo passo que a animacao ainda nao mostrou (somem do placar e da narracao)
  const ocultos = useMemo(() => new Set(ultimos.filter((e) => !revelados.includes(e))), [ultimos, revelados])

  // Sons de cada lance no momento em que ele aparece na tela (uma vez por evento)
  const tocados = useRef(new WeakSet<Evento>())
  useEffect(() => {
    if (emReplay) return
    for (const e of revelados) {
      if (tocados.current.has(e)) continue
      tocados.current.add(e)
      if (e.tipo === 'gol') som.gol()
      else if (e.tipo === 'trave') som.trave()
      else if (e.tipo === 'inicio' || e.tipo === 'inicio_segundo_tempo' || e.tipo === 'intervalo' || e.tipo === 'prorrogacao') som.apito(e.tipo === 'intervalo' ? 2 : 1)
      else if (e.tipo === 'fim') som.apito(3)
      else if (e.tipo === 'falta' || e.tipo === 'penalti' || e.tipo === 'impedimento') som.apito(1)
      else if (e.tipo === 'defesa') som.torcida()
      else if (e.especial === 'caramelo') som.latido()
      else if (e.especial === 'apagao') som.apagao()
      else if (e.especial === 'sinalizadores') som.sinalizador()
    }
  }, [revelados, emReplay])

  // Penalti esperando o duelo secreto: a cena ja arruma batedor na marca e goleiro na linha
  // (so depois da revelacao da cobranca anterior: a bola fica na rede enquanto o resultado aparece)
  const penaltiPendente = pendencia?.tipo === 'penalti' && revelando === null ? pendencia : null
  useEffect(() => {
    if (!penaltiPendente) return
    const timeBatedor: Lado = penaltiPendente.modo === 'bater' ? humano : humano === 0 ? 1 : 0
    tv.prepararPenalti(timeBatedor, penaltiPendente.batedorId)
  }, [penaltiPendente, tv, humano])

  // O cartao da revelacao entra quando a bola chega no gol (a cobranca passa na tela antes)
  const revelacaoVisivel = revelando !== null && !ocultos.has(revelando)
  useEffect(() => {
    if (!revelacaoVisivel) return
    const id = window.setTimeout(() => setRevelando(null), 2600)
    return () => window.clearTimeout(id)
  }, [revelacaoVisivel])

  const avisar = useCallback((t: string) => {
    setAviso(t)
    window.setTimeout(() => setAviso(null), 2500)
  }, [])

  const cobrar = useCallback(() => {
    cobrou.current = true
    avancar()
  }, [avancar])

  const cenario: CenarioPartida = useMemo(
    () => ({ clima: ctx.clima, gramado: ctx.gramado, seed: ctx.seed, cores: [[uniformes[0].cores[0], uniformes[0].cores[1]], [uniformes[1].cores[0], uniformes[1].cores[1]]] }),
    [ctx, uniformes],
  )
  const coresRadar: CoresRadar | null = useMemo(
    () => (comRadar ? { times: [uniformes[0].cores[0], uniformes[1].cores[0]], humano } : null),
    [comRadar, uniformes, humano],
  )
  const configCena: ConfigCena = useMemo(
    () => ({
      // Visual do estadio do mandante (o Laboratorio, so na Previa, troca para conferir)
      clima: laboratorio.clima,
      estadio: laboratorio.estadio,
      regiao: laboratorio.regiao,
      uniformes,
      siglas: [times[0].sigla, times[1].sigla],
      nomes: new Map([...fichas.values()].map((j) => [j.id, nomeCurto(j.nome)])),
      seed: ctx.seed,
      humano,
    }),
    [ctx, laboratorio, uniformes, times, fichas, humano],
  )

  // Fim de jogo na tela: avisa uma vez (o campeonato grava o resultado com os comandos do tecnico)
  const terminouNaTela = motor.terminou() && !emLance && !revelando
  const avisouFimRef = useRef(false)
  useEffect(() => {
    if (!terminouNaTela || avisouFimRef.current || !aoTerminar) return
    avisouFimRef.current = true
    aoTerminar(motor.resultado(), jogo.comandos())
  }, [terminouNaTela, aoTerminar, motor, jogo])

  const eventos = motor.eventos()
  // Evento Aleatorio de Partida na tela: comeca quando a narracao dele aparece (a animacao chegou la)
  const momentoVisto = (m: Evento['especial']) => eventos.some((e) => e.especial === m && !ocultos.has(e))
  const esp = estado.especial
  const efeitoDoJogo = efeitoVisual(
    esp
      ? {
          ...esp,
          escuro: esp.escuro && momentoVisto('apagao'),
          bubassauro: esp.bubassauro && momentoVisto('bubassauro'),
        }
      : null,
    momentoVisto('bencao'),
  )
  // Laboratorio (so na Previa): forca o visual de um evento para conferir a camada, sem mudar o jogo
  const efeitoNaTela = ferramentasDeTeste && laboratorio.evento !== 'nenhum' ? efeitoDoLaboratorio(laboratorio.evento) : efeitoDoJogo
  const fumacaNaTela = efeitoNaTela?.fumaca ?? false
  const mostrarTituloDoLaboratorio = (evento: EventoLaboratorio) => {
    const falso = (especial: NonNullable<Evento['especial']>): Evento => ({ minuto: 0, acrescimo: 0, tipo: 'especial', time: humano, jogadorId: null, outroId: null, texto: '', bola: { x: 50, y: 50 }, especial })
    const primeiro = MOMENTO_DO_LABORATORIO[evento]
    setTitulosDoLaboratorio(primeiro ? [falso(primeiro)] : [])
  }
  const rolagensDaMesa = useMemo(() => ({ evento: rolagemDoEvento, sub: rolagensDosSubEventos(ctx.seed) }), [rolagemDoEvento, ctx.seed])
  const gol = revelados.find((e) => e.tipo === 'gol')
  // O titulo some atras do banner de gol e do duelo de penalti: o tempo dele espera (nao vence escondido)
  const eventoDoTitulo = useTitulosDeEvento(ferramentasDeTeste ? [...revelados, ...titulosDoLaboratorio] : revelados, emReplay, !!gol || !!penaltiPendente)
  const titulo = eventoDoTitulo
    ? tituloDoEvento(eventoDoTitulo, { nomes: [times[0].nome, times[1].nome], nomeDoJogador: (id) => (id ? (nomes.get(id) ?? null) : null), escolhaApagao: esp?.escolhaApagao ?? null, rolagens: rolagensDaMesa })
    : null
  const balao = [...revelados].reverse().find((e) => BALAO[e.tipo])
  const legenda = emReplay ? null : ([...revelados].reverse().find((e) => LEGENDA.has(e.tipo)) ?? null)
  const narracao = eventos.filter((e) => !ocultos.has(e)).reverse().slice(0, 60)
  const siglas: [string, string] = [times[0].sigla, times[1].sigla]
  // Camera automatica: so com a bola rolando no tempo normal (penaltis e prorrogacao na TV)
  const automatica = jogo.momento !== null && cameraAuto
  const tempoNormal = estado.fase === 'primeiro_tempo' || estado.fase === 'segundo_tempo'
  const cameraNaTela: ModoCamera = automatica ? (tempoNormal && jogo.momento === 'resto' ? 'tatica' : 'tv') : camera
  // Placar da tela: o do motor menos os gols que a animacao ainda nao mostrou
  const placar: [number, number] = [0, 1].map((l) => estado.placar[l] - ultimos.filter((e) => e.tipo === 'gol' && e.time === l && ocultos.has(e)).length) as [number, number]
  // Plantao da rodada: cada gol vai para os amigos quando aparece na tela (o primeiro placar lido, como
  // depois de um F5 no meio do jogo, nao repete os gols antigos)
  const placarAvisado = useRef<string | null>(null)
  const chavePlacar = `${placar[0]}-${placar[1]}`
  useEffect(() => {
    if (!aoGolNaTela || emReplay) return
    const antes = placarAvisado.current
    placarAvisado.current = chavePlacar
    if (antes === null || antes === chavePlacar) return
    const gol = [...motor.eventos()].reverse().find((e) => e.tipo === 'gol' && !ocultos.has(e))
    if (!gol) return
    const [m, v] = chavePlacar.split('-').map(Number)
    aoGolNaTela([m, v], gol.time ?? 0, gol.minuto, gol.jogadorId)
  }, [chavePlacar, aoGolNaTela, emReplay, motor, ocultos])

  if (terminouNaTela) {
    return (
      <PosJogo
        resultado={motor.resultado()}
        siglas={siglas}
        nomes={[times[0].nome, times[1].nome]}
        uniformes={uniformes}
        lado={humano}
        aoRevanche={aoRevanche}
        aoNovoJogo={aoNovoJogo}
        aoVoltar={aoSair}
        rotulo={rotulo}
        rodape={rodapePosJogo}
        destaque={destaquePosJogo}
      />
    )
  }

  const velocidades: ReadonlyArray<[Velocidade, string]> = [
    [0, 'Pausar'],
    [1, '1x'],
    [2, '2x'],
    [4, '4x'],
    [6, '6x'],
    [16, 'Turbo'],
  ]

  const penalti = pendencia?.tipo === 'penalti' && !revelando ? pendencia : null
  // Troca de lado (item 12): letreiro nos primeiros minutos do 2o tempo (e do 2o tempo da prorrogacao)
  const letreiroDoLado =
    (estado.fase === 'segundo_tempo' && estado.minuto <= 49) || (estado.fase === 'prorrogacao_2' && estado.minuto <= 109)
      ? { rotulo: estado.fase === 'segundo_tempo' ? '2º TEMPO' : '2º TEMPO DA PRORROGAÇÃO', sentido: sentidoNaTela(humano, true) }
      : null
  // O radar some no penalti e quando a visibilidade cai (fumaca, apagao)
  const radarNaTela = coresRadar !== null && !(penalti || revelacaoVisivel || fumacaNaTela || efeitoNaTela?.escuro)
  // A ordem dos batedores e pedida antes da 1a cobranca (cada cobranca ja espera o tecnico)
  const precisaOrdem = !emLance && estado.fase === 'penaltis' && estado.disputa && estado.disputa.cobrancas.length === 0 && !ordemEntregue
  // Disputa: a cobranca que ainda esta passando na tela nao entra nas bolinhas
  const disputaVisivel = estado.disputa ? esconderCobrancas(estado.disputa, ultimos.filter((e) => e.tipo === 'cobranca' && ocultos.has(e)).length) : null

  return (
    <div className="space-y-3">
      {/* 1. Placar TV retro */}
      <header className="caixa-rpg-escura flex flex-wrap items-center gap-x-4 gap-y-2 !p-2" aria-label="Placar">
        <div className="flex items-center gap-2">
          <EscudoPixel escudo={clubes[0].escudo} escala={1} titulo={clubes[0].nome} />
          <span className="h-6 w-2 border-2 border-sombra" style={{ background: uniformes[0].cores[0] }} aria-hidden />
          <span className="titulo-pixel text-[28px]">{siglas[0]}</span>
          <span className="titulo-pixel min-w-[90px] bg-sombra px-2 text-center text-[34px] text-ouro-vivo" aria-label={`Placar ${placar[0]} a ${placar[1]}`}>
            {placar[0]} x {placar[1]}
          </span>
          <span className="titulo-pixel text-[28px]">{siglas[1]}</span>
          <span className="h-6 w-2 border-2 border-sombra" style={{ background: uniformes[1].cores[0] }} aria-hidden />
          <EscudoPixel escudo={clubes[1].escudo} escala={1} titulo={clubes[1].nome} />
        </div>
        <div className="flex items-center gap-2">
          <span className="titulo-pixel bg-sombra px-2 text-[26px] text-gramado-vivo" aria-label="Relógio">
            {relogio(estado.minuto, estado.acrescimo)}
          </span>
          <span className="font-texto text-[12px] font-extrabold">{NOME_FASE[estado.fase]}</span>
          {disputaVisivel && (
            <span className="titulo-pixel bg-sombra px-2 text-[22px] text-ouro-vivo" aria-label="Placar dos pênaltis">
              ({disputaVisivel.placar[0]} x {disputaVisivel.placar[1]})
            </span>
          )}
        </div>
        <SeloCompeticao rotulo={rotulo} pequeno />
        <span className="flex items-center gap-1 font-texto text-[12px]" title={efeitoDoClima(ctx.clima)}>
          <IconeClima tempo={ctx.clima.tempo} horario={ctx.clima.horario} /> {NOME_TEMPO[ctx.clima.tempo]} • {NOME_HORARIO[ctx.clima.horario]}
        </span>
        {publico && (
          <span className="flex items-center gap-1 font-texto text-[12px]" title="Público pagante e renda da bilheteria do mandante">
            <Users size={13} strokeWidth={3} aria-hidden="true" /> {publico.publico.toLocaleString('pt-BR')} • {formatarDinheiro(publico.renda)}
          </span>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-1" role="group" aria-label="Velocidade">
          {ritmoFixo ? (
            <span className="selo-pixel !text-[11px]" title="Jogo entre técnicos: ninguém pausa nem acelera, o jogo corre igual para os dois.">
              {duracaoMin !== undefined ? `Liga • ${rotuloDuracao(duracaoMin)} • ritmo igual para os dois` : 'Ritmo igual para os dois técnicos'}
            </span>
          ) : duracaoMin !== undefined ? (
            <>
              <button
                type="button"
                className="aba-pixel !px-2 !text-[12px]"
                aria-pressed={jogo.velocidade === 0}
                onClick={() => jogo.mudarVelocidade(jogo.velocidade === 0 ? 2 : 0)}
                title={jogo.velocidade === 0 ? 'Continuar o jogo' : 'Pausar o jogo (a pausa não conta no tempo)'}
              >
                {jogo.velocidade === 0 ? <Play size={12} aria-label="Continuar" /> : <Pause size={12} aria-label="Pausar" />}
              </button>
              <span className="selo-pixel !text-[11px]" title="Duração escolhida na criação da liga. O vestiário, os pênaltis e as pausas não contam.">
                Liga • {rotuloDuracao(duracaoMin)}
              </span>
            </>
          ) : (
            velocidades.map(([v, n]) => (
              <button key={v} type="button" className="aba-pixel !px-2 !text-[12px]" aria-pressed={jogo.velocidade === v} onClick={() => jogo.mudarVelocidade(v)} title={v === 16 ? 'Turbo: o jogo passa rapidinho, para quem só quer o resultado' : undefined}>
                {v === 0 ? <Pause size={12} aria-label={n} /> : n}
              </button>
            ))
          )}
          <button type="button" className="botao-pixel fantasma !px-2 !py-1 !text-[12px]" onClick={() => {
              setAbaLado('stats')
              painelRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
            }}>
            <BarChart3 size={12} /> Stats ao Vivo
          </button>
        </div>
        <div className="flex w-full flex-wrap items-center gap-1" role="group" aria-label="Câmera">
          <Video size={14} aria-hidden />
          {jogo.momento !== null && (
            <button type="button" className="aba-pixel !px-2 !text-[12px]" aria-pressed={automatica} title="Lances de perigo na Transmissão TV, no ritmo de gente; o resto adiantado na Visão Tática" onClick={() => setCameraAuto(true)}>
              Automática
            </button>
          )}
          {(Object.keys(NOME_CAMERA) as ModoCamera[]).map((c) => (
            <button
              key={c}
              type="button"
              className="aba-pixel !px-2 !text-[12px]"
              aria-pressed={!automatica && camera === c}
              onClick={() => {
                setCameraAuto(false)
                setCamera(c)
              }}
            >
              {NOME_CAMERA[c]}
            </button>
          ))}
          <button
            type="button"
            className="aba-pixel !px-2 !text-[12px]"
            aria-pressed={comRadar}
            title="Mostra o campo inteiro visto de cima no canto da transmissão, com os 22 na posição exata"
            onClick={() => {
              salvarRadar(!comRadar)
              setComRadar(!comRadar)
            }}
          >
            <Radar size={12} aria-hidden /> Radar
          </button>
          <button
            type="button"
            className="aba-pixel !px-2 !text-[12px]"
            aria-pressed={comReplay}
            title="Repetir o gol sozinho (nas velocidades 1x e 2x). Desligado, o botão Ver o lance de novo continua valendo"
            onClick={() => {
              salvarReplay(!comReplay)
              setComReplay(!comReplay)
            }}
          >
            <RotateCcw size={12} aria-hidden /> Replays
          </button>
          {jogo.temReplay && !ritmoFixo && (
            <button
              type="button"
              className="botao-pixel fantasma ml-auto !px-2 !py-1 !text-[12px]"
              disabled={emReplay}
              title="Repete o último gol, bola na trave ou defesa assim que o lance atual terminar"
              onClick={() => jogo.replay()}
            >
              <RotateCcw size={12} /> Ver o lance de novo
            </button>
          )}
        </div>
      </header>

      <div className="grid gap-3 lg:grid-cols-[1fr_330px]">
        <div className="space-y-3">
          {/* 2. Campo (transmissao 2.5D) */}
          <TransmissaoAoVivo config={configCena} cenario2D={cenario} camera={emReplay ? 'bola' : cameraNaTela} desenhoRef={jogo.desenhoRef} radar={radarNaTela ? coresRadar : null} destaque={destaque?.id ?? null} especial={emReplay ? null : efeitoNaTela} rotulo={`Campo: ${siglas[0]} ${placar[0]} x ${placar[1]} ${siglas[1]}`}>
            {emReplay && <span className="titulo-pixel pointer-events-none absolute right-2 top-2 bg-perigo-vivo px-2 text-[22px] text-white drop-shadow-[2px_2px_0_#000]">REPLAY</span>}
            {gol && !emReplay && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-black/25">
                <p className="titulo-pixel entrar-pixel text-[64px] leading-none text-ouro-vivo drop-shadow-[4px_4px_0_#000] sm:text-[96px]">GOOOOL!</p>
                <p className="bg-sombra px-2 font-texto text-[16px] font-extrabold text-white">{gol.texto}</p>
              </div>
            )}
            {letreiroDoLado && !gol && !penalti && !emReplay && (
              <div className="pointer-events-none absolute inset-x-0 top-[18%] flex justify-center" role="status">
                <p className="entrar-pixel flex items-center gap-2 border-4 border-sombra bg-sombra/85 px-3 py-1 font-texto text-[15px] font-extrabold text-white shadow-[4px_4px_0_#000] sm:text-[18px]">
                  <span className="titulo-pixel text-[22px] leading-none text-ouro-vivo sm:text-[28px]">{letreiroDoLado.rotulo}</span>
                  o seu time ataca para a <span className="text-ouro-vivo">{letreiroDoLado.sentido}</span>
                  <span aria-hidden className="titulo-pixel text-[24px] leading-none text-ouro-vivo">{letreiroDoLado.sentido === 'ESQUERDA' ? '◀' : '▶'}</span>
                </p>
              </div>
            )}
            {titulo && !gol && !penalti && <TituloEventoNaTela key={`${eventoDoTitulo?.minuto}-${titulo.titulo}`} titulo={titulo} aoLadoDoRadar={radarNaTela} />}
            {!gol && !penalti && legenda && (
              <p
                key={`${legenda.minuto}-${legenda.texto}`}
                className="entrar-pixel pointer-events-none absolute bottom-1 left-1/2 max-w-[94%] -translate-x-1/2 truncate border-2 border-sombra bg-sombra/85 px-2 py-0.5 font-texto text-[12px] font-bold text-white sm:text-[13px]"
                aria-hidden
              >
                <span className="mr-1 text-ouro-vivo">{relogio(legenda.minuto, legenda.acrescimo)}</span>
                {legenda.texto}
              </p>
            )}
            {!gol && !titulo && balao && (
              <p className="entrar-pixel pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 border-4 border-sombra bg-papel px-2 font-texto text-[14px] font-extrabold text-tinta">{BALAO[balao.tipo]}</p>
            )}
            {/* Intervalo (pedido do dono em 2026-12-28): o campo parado some atras de uma mascara preta */}
            {!emLance && !emReplay && (estado.fase === 'intervalo' || estado.fase === 'fim_tempo_normal' || estado.fase === 'intervalo_prorrogacao') && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black" aria-label="Intervalo">
                <p className="titulo-pixel entrar-pixel text-[64px] leading-none text-white sm:text-[112px]">INTERVALO</p>
                <p className="titulo-pixel text-[26px] leading-none text-ouro-vivo sm:text-[36px]">
                  {siglas[0]} {placar[0]} x {placar[1]} {siglas[1]}
                </p>
              </div>
            )}
            {motivoEspera && (
              <p role="status" className="aparecer-devagar pointer-events-none absolute left-1/2 top-1/2 max-w-[90%] -translate-x-1/2 -translate-y-1/2 border-4 border-sombra bg-papel px-3 py-2 text-center font-texto text-[15px] font-extrabold text-tinta">
                {textoDeEspera(siglas[outroLado], motivoEspera === 'ordem' ? 'lance' : motivoEspera)}
              </p>
            )}
            {pendencia?.tipo === 'apito' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/45 p-2 text-center">
                <p className="titulo-pixel text-[34px] text-white drop-shadow-[3px_3px_0_#000]">
                  {times[0].nome} x {times[1].nome}
                </p>
                <p className="font-texto text-[13px] text-white">
                  {ctx.soPenaltis
                    ? 'Treino de pênaltis: 5 cobranças para cada lado e depois alternadas. Você bate e defende!'
                    : ctx.decisao
                      ? `${efeitoDoClima(ctx.clima)} Empatou? Decide nos pênaltis!`
                      : soAssistir
                        ? `${efeitoDoClima(ctx.clima)} Vale 3 pontos! Os dois times jogam pela Prancheta e o Auxiliar Técnico.`
                        : sincronia
                          ? `${efeitoDoClima(ctx.clima)} Vale 3 pontos! Os dois técnicos comandam ao vivo: o jogo começa quando os dois entrarem em campo.`
                        : `${efeitoDoClima(ctx.clima)} Vale 3 pontos!`}
                </p>
                <button type="button" className="botao-pixel verde grande pulso-pixel" onClick={() => jogo.avancar()}>
                  <Play size={16} strokeWidth={3} /> {ctx.soPenaltis ? 'Para a marca da cal' : 'Apito inicial'}
                </button>
              </div>
            )}
            {pendencia?.tipo === 'apagao' && (
              <EscolhaApagao
                key={`apagao-${eventos.length}`}
                aoEscolher={(escolha) => {
                  jogo.comandar({ tipo: 'apagao', time: humano, escolha })
                  jogo.avancar()
                }}
                aoEsgotar={() => jogo.avancar()}
              />
            )}
            {trocasAbertas && (
              <p className="pointer-events-none absolute left-2 top-2 bg-sombra px-2 font-texto text-[12px] font-extrabold text-white">Jogo parado para a substituição</p>
            )}
            {revelacaoVisivel && revelando?.escolhasPenalti && revelando.resultadoCobranca && (
              <RevelacaoPenalti
                batedor={revelando.escolhasPenalti.batedor}
                goleiro={revelando.escolhasPenalti.goleiro}
                resultado={revelando.resultadoCobranca}
                nome={nomes.get(revelando.jogadorId ?? '') ?? ''}
              />
            )}
            {penalti && !precisaOrdem && (
              <DueloPenalti
                key={`pen-${eventos.length}`}
                modo={penalti.modo}
                titulo={penalti.disputa ? `Cobrança ${(estado.disputa?.cobrancas.length ?? 0) + 1} • ${penalti.modo === 'bater' ? 'sua vez de bater' : 'defenda!'}` : `Pênalti ${penalti.modo === 'bater' ? 'a favor' : 'contra'} aos ${estado.minuto}'`}
                batedor={{ nome: fichas.get(penalti.batedorId)?.nome ?? '', ficha: (fichas.get(penalti.batedorId) ?? times[0].titulares[0]).ficha, energia: motor.emCampo(penalti.modo === 'bater' ? humano : (1 - humano) as Lado).find((p) => p.id === penalti.batedorId)?.energia ?? 100 }}
                goleiro={{ nome: fichas.get(penalti.goleiroId)?.nome ?? '', ficha: (fichas.get(penalti.goleiroId) ?? times[0].titulares[0]).ficha, energia: motor.emCampo(penalti.modo === 'bater' ? (1 - humano) as Lado : humano).find((p) => p.id === penalti.goleiroId)?.energia ?? 100 }}
                dossie={dossie(fichas.get(penalti.batedorId)?.historicoPenaltis).resumo}
                aoBater={(e) => {
                  jogo.comandar({ tipo: 'penalti_batedor', time: humano, escolha: e })
                  cobrar()
                }}
                aoDefender={(e) => {
                  jogo.comandar({ tipo: 'penalti_goleiro', time: humano, escolha: e })
                  cobrar()
                }}
                aoEsgotar={cobrar}
                mindGame={
                  penalti.disputa && estado.disputa
                    ? {
                        disponivel: estado.disputa.mindGameNaRodada[humano] !== rodadaDaDisputa(estado.disputa),
                        aoUsar: (m) => {
                          jogo.comandar({ tipo: 'mind_game', time: humano, mindGame: m })
                          avisar(m === 'provocar' ? 'Você provocou o próximo batedor rival.' : 'Você pediu calma ao seu próximo batedor.')
                        },
                      }
                    : undefined
                }
              />
            )}
          </TransmissaoAoVivo>
          {!soAssistir && pendencia?.tipo !== 'vestiario' && estado.fase !== 'intervalo' && estado.fase !== 'penaltis' && estado.fase !== 'encerrada' && <BarraDeComando motor={motor} lado={humano} comandar={jogo.comandar} avisar={avisar} />}
          {ferramentasDeTeste && (
            <LaboratorioTransmissao
              visual={laboratorio}
              aoMudar={(v) => {
                if (v.evento !== laboratorio.evento) mostrarTituloDoLaboratorio(v.evento)
                setLaboratorio(v)
              }}
              aoForcarCaramelo={
                aoNovoJogo
                  ? (bencao) => {
                      pedirCarameloNoLaboratorio(bencao)
                      aoNovoJogo()
                    }
                  : undefined
              }
              ritmo={ritmoDoLaboratorio}
              aoMudarRitmo={
                aoNovoJogo && ritmoDoLaboratorio
                  ? (r) => {
                      guardarRitmoDoLaboratorio(r)
                      aoNovoJogo()
                    }
                  : undefined
              }
            />
          )}
          {sinc && (sinc.retomou || sinc.foraDoComando || sinc.outroAusente || sinc.versaoDiferente || sinc.montagemDiferente || sinc.erro || sinc.adiadas > 0) && (
            <div className="caixa-rpg space-y-2 !p-2" aria-label="Jogo ao vivo entre técnicos">
              {sinc.foraDoComando && (
                <div className="flex flex-wrap items-center gap-2">
                  <p className="flex-1 font-texto text-[14px] font-bold text-perigo">A conexão caiu e o Auxiliar Técnico assumiu o seu time. Voltando ao comando...</p>
                  <button type="button" className="botao-pixel verde" onClick={sinc.voltarAoComando}>
                    Voltar ao comando
                  </button>
                </div>
              )}
              {sinc.retomou && !sinc.foraDoComando && (
                <p className="font-texto text-[14px] font-bold text-ouro" role="status">
                  A conexão caiu e o Auxiliar segurou o seu time por um instante: você voltou ao comando e o jogo alcançou o placar certo.
                </p>
              )}
              {sinc.perdidos.length > 0 && !sinc.foraDoComando && (
                <ul className="list-disc pl-5 font-texto text-[13px]" aria-label="Enquanto a conexão caiu">
                  {sinc.perdidos.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              )}
              {sinc.outroAusente && (
                <p className="font-texto text-[14px]">
                  O técnico do <strong>{siglas[outroLado]}</strong> sumiu: o Auxiliar Técnico dele está no comando. Se ele voltar, retoma dali.
                </p>
              )}
              {sinc.versaoDiferente && (
                <p className="font-texto text-[14px] font-bold text-perigo">Vocês estão com versões diferentes do jogo: os dois precisam recarregar a página (F5) para o jogo ficar igual.</p>
              )}
              {sinc.montagemDiferente && (
                <p className="font-texto text-[14px] font-bold text-perigo">
                  As duas telas montaram este jogo diferente (escalação ou pré-jogo desatualizado numa delas): os dois recarregam a página (F5) para o jogo ficar igual.
                </p>
              )}
              {sinc.adiadas > 0 && <p className="font-texto text-[13px] text-apagado">Sua ordem vale no próximo lance.</p>}
              {sinc.erro && !sinc.foraDoComando && <p className="font-texto text-[13px] text-perigo">{sinc.erro} Tentando de novo...</p>}
            </div>
          )}
          {aviso && (
            <p role="alert" className="border-4 border-perigo-vivo bg-papel px-2 py-1 font-texto text-[14px] font-bold text-tinta">
              {aviso}
            </p>
          )}

          {precisaOrdem && estado.disputa && (
            <OrdemBatedores
              ordem={estado.disputa.ordem[humano]}
              nomes={nomes}
              aoConfirmar={(o) => {
                jogo.comandar({ tipo: 'ordem_penaltis', time: humano, ordem: o })
                setOrdemEntregue(true)
              }}
            />
          )}
          {pendencia?.tipo === 'vestiario' && (
            <Vestiario
              motor={motor}
              lado={humano}
              comandar={jogo.comandar}
              titulo={estado.fase === 'intervalo' ? `Vestiário • ${siglas[0]} ${placar[0]} x ${placar[1]} ${siglas[1]}` : 'Pausa antes da prorrogação'}
              aoVoltar={() => jogo.avancar()}
              aoAbrirTrocas={() => setTrocasAbertas(true)}
              uniforme={uniformes[humano]}
              capitaoId={times[humano].batedores.capitao}
            />
          )}

        </div>

        {/* 3. Painel ao lado do campo: Narracao, Stats & Zonas e Em campo (as tres ficam montadas; so a aba escolhida aparece) */}
        <div ref={painelRef} className="min-w-0 scroll-mt-2">
          <div className="abas-coladas flex" role="tablist" aria-label="Painel do jogo">
            {([['narracao', 'Narração'], ['stats', 'Stats & Zonas'], ['campo', 'Em campo']] as const).map(([aba, nome]) => (
              <button key={aba} type="button" role="tab" className="aba-pixel flex-1 !px-1 !text-[13px]" aria-selected={abaLado === aba} aria-pressed={abaLado === aba} onClick={() => setAbaLado(aba)}>
                {nome}
              </button>
            ))}
          </div>
          <section className="caixa-rpg !p-2" aria-label="Narração" hidden={abaLado !== 'narracao'}>
            <ol className="max-h-[520px] space-y-0.5 overflow-y-auto pr-1" aria-live="polite">
              {narracao.map((e) => (
                <li key={eventos.indexOf(e)} className={`px-1 font-texto text-[13px] ${COR_EVENTO[e.tipo] ?? ''}`}>
                  <span className="mr-1 font-extrabold">{relogio(e.minuto, e.acrescimo)}</span>
                  {e.texto}
                </li>
              ))}
            </ol>
          </section>
          <section className="caixa-rpg max-h-[620px] overflow-y-auto !p-2" aria-label="Stats ao Vivo" hidden={abaLado !== 'stats'}>
            {fumacaNaTela ? (
              <p className="border-4 border-dashed border-borda p-4 text-center font-texto text-[15px] font-bold">Visibilidade prejudicada pela fumaça. Os números voltam quando a fumaça baixar (18' do 1º tempo).</p>
            ) : (
              abaLado === 'stats' && (
                <>
                  <StatsZonas stats={jogo.numeros.stats} siglas={siglas} cores={[uniformes[0].cores[0], uniformes[1].cores[0]]} placar={placar} />
                  <div className="mt-3 border-t-2 border-dashed border-borda pt-2">
                    <RadarPosicionamento medias={jogo.posicoes.medias()} cores={[uniformes[0].cores[0], uniformes[1].cores[0]]} siglas={siglas} nomes={nomes} humano={humano} />
                  </div>
                </>
              )
            )}
          </section>
          <div hidden={abaLado !== 'campo'}>
            {disputaVisivel && estado.fase === 'penaltis' ? (
              <PlacarDisputa disputa={disputaVisivel} siglas={siglas} cores={[uniformes[0].cores[0], uniformes[1].cores[0]]} nomes={nomes} humano={humano} />
            ) : (
              <PainelTime motor={motor} lado={humano} comandar={jogo.comandar} aoAbrirTrocas={setTrocasAbertas} avisar={avisar} emCampoVisivel={jogo.numeros.emCampo[humano]} rivalVisivel={jogo.numeros.emCampo[outroLado]} siglaRival={siglas[outroLado]} aoDestacar={(id) => setDestaque((d) => ({ id, vez: (d?.vez ?? 0) + 1 }))} somenteLeitura={soAssistir} fichas={fichas} olheiro={times[humano].arquetipo === 'olheiro'} semVirada={semVirada} />
            )}
          </div>
        </div>
      </div>
      {pendencia?.tipo === 'vestiario' && (
        <JanelaTrocas motor={motor} lado={humano} comandar={jogo.comandar} aberta={trocasAbertas} aoFechar={() => setTrocasAbertas(false)} avisar={avisar} />
      )}
    </div>
  )
}

interface PropsMontar {
  meu: Clube
  rival: Clube
  jogadores: readonly Jogador[]
  fichas: ReadonlyMap<string, FichaAtributos>
  ligaId: string
  seed: number
  mando: 'casa' | 'fora'
  soPenaltis: boolean
}

/** Monta o jogo uma vez (com os dados do apito): atualizacoes da liga durante o jogo nao mexem nele. */
function JogoMontado({ meu, rival, jogadores, fichas, ligaId, seed, mando, soPenaltis }: PropsMontar) {
  const [prancheta] = usePrancheta(meu)
  const humano: Lado = mando === 'casa' ? 0 : 1
  const [montado] = useState(() => {
    const elenco = (c: Clube) => jogadores.filter((j) => j.clubeId === c.id).map((j) => jogadorParaPartida(j, fichas))
    const [mandante, visitante] = mando === 'casa' ? [meu, rival] : [rival, meu]
    const uniformes = uniformesDoJogo(mandante, visitante)
    const forcas = [forcaEstimada(mandante.id, elenco(mandante)), forcaEstimada(visitante.id, elenco(visitante))]
    const montar = (c: Clube, l: Lado, p: Prancheta | null) =>
      montarTime(c, elenco(c), { prancheta: p, controle: p ? 'humano' : 'ia', forcaRival: forcas[1 - l], uniforme: uniformes[l] })
    const times: [TimePartida, TimePartida] = [montar(mandante, 0, humano === 0 ? prancheta : null), montar(visitante, 1, humano === 1 ? prancheta : null)]
    const ctx = contextoDoAmistoso(seed, mandante, true, soPenaltis)
    // Amistoso: so os eventos de dentro de campo (apagao e caramelo); festa e churrasco sao do campeonato
    const sorteio = sorteioDoEvento(seed, {
      humanos: [humano === 0, humano === 1],
      horario: ctx.clima.horario,
      importancia: ctx.importancia,
      iluminacaoMandante: mandante.estadio.iluminacao,
      arquibancadaMandante: mandante.estadio.arquibancada,
      oficial: false,
      soPenaltis,
    })
    // Laboratorio (so na Previa): o Caramelo pedido entra de verdade neste jogo
    const pedido = ferramentasDeTeste ? carameloPedidoNoLaboratorio() : null
    const planoDoJogo = pedido === null ? sorteio.plano : { id: 'caramelo' as const, lado: humano, sinalizadores: false, bubassauro: false, intoxicacao: false, romario: false, bencao: pedido }
    // Laboratorio: ritmo antigo do motor (1 minuto por passo, para comparar) e duracao como a da liga
    const ritmo = ferramentasDeTeste ? lerRitmoDoLaboratorio() : null
    const passoMinutos = ritmo?.passo === 1 ? (1 as const) : undefined
    return {
      times,
      clubes: [mandante, visitante] as [Clube, Clube],
      uniformes,
      ctx: { ...ctx, eventoEspecial: eventoDoJogo(planoDoJogo, null), ...(passoMinutos ? { passoMinutos } : {}) },
      rolagemDoEvento: pedido === null ? sorteio.rolagem : null,
      ritmoDoLaboratorio: ritmo ?? undefined,
      duracaoMin: ritmo?.duracao ?? undefined,
    }
  })
  // O pedido do Laboratorio vale para 1 jogo so (apaga depois de montar, fora do useState do modo estrito)
  useEffect(() => {
    if (ferramentasDeTeste) sessionStorage.removeItem(CHAVE_CARAMELO_LAB)
  }, [])
  const sair = () => navegar({ tela: 'sede', ligaId, aba: 'time' })
  const ritmoLab = montado.ritmoDoLaboratorio
  const sufixoLab = ritmoLab && (ritmoLab.passo === 1 || ritmoLab.duracao !== null) ? `_lab${ritmoLab.passo}_${ritmoLab.duracao ?? 0}` : ''
  const chave = `camisapesada_amistoso_${ligaId}_${rival.id}_${seed}_${mando}${soPenaltis ? '_penaltis' : ''}${sufixoLab}`
  return (
    <AoVivo
      {...montado}
      chave={chave}
      humano={humano}
      aoSair={sair}
      aoRevanche={() => navegar({ tela: 'amistoso', ligaId, rivalId: rival.id, seed: novaSeedAleatoria(), mando: mando === 'casa' ? 'fora' : 'casa', soPenaltis })}
      aoNovoJogo={() => navegar({ tela: 'amistoso', ligaId, rivalId: rival.id, seed: novaSeedAleatoria(), mando, soPenaltis })}
    />
  )
}

export function TelaAmistoso({ ligaId, rivalId, seed, mando, soPenaltis }: { ligaId: string; rivalId: string; seed: number; mando: 'casa' | 'fora'; soPenaltis: boolean }) {
  const { perfil } = useJogo()
  const { liga, clubes, jogadores, carregando, erro } = useDadosLiga(ligaId)
  const { fichas, erro: erroFichas } = useFichasReais()
  const meu = clubes.find((c) => perfil && c.donoId === perfil.id) ?? null
  const rival = clubes.find((c) => c.id === rivalId) ?? null
  const sair = () => navegar({ tela: 'sede', ligaId, aba: 'time' })
  if (carregando || (!fichas && !erroFichas)) return <Carregando texto="Entrando em campo" />
  if (erro || erroFichas || !liga || !meu || !rival || !fichas) {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <div className="caixa-rpg max-w-md text-center">
          <p className="mb-4 font-texto text-[16px]">{erro ?? erroFichas ?? (!rival ? 'Adversário não encontrado nesta liga.' : 'Você não comanda um clube nesta liga.')}</p>
          <button type="button" className="botao-pixel" onClick={sair}>
            Voltar
          </button>
        </div>
      </main>
    )
  }
  return (
    <div className="min-h-screen pb-16">
      <main className="mx-auto max-w-7xl space-y-3 px-2 py-3 sm:px-4">
        <button type="button" className="botao-pixel fantasma !px-2 !py-1" onClick={sair}>
          <ArrowLeft size={12} strokeWidth={3} /> Sair do amistoso
        </button>
        <JogoMontado meu={meu} rival={rival} jogadores={jogadores} fichas={fichas} ligaId={ligaId} seed={seed} mando={mando} soPenaltis={soPenaltis} />
      </main>
      <Tutor tela="partida" />
    </div>
  )
}
