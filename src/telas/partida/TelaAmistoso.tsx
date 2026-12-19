// Tela 6: Partida ao vivo (amistoso contra um clube da liga). Placar de TV, campo animado, narracao,
// painel dos 11, cartas, Vestiario no intervalo, duelo de penaltis e Pos-jogo. Roda no navegador
// (o motor e deterministico pela seed da URL); amistoso nao grava nada no banco.
import { ArrowLeft, BarChart3, Cloud, CloudFog, CloudRain, CloudSun, CloudLightning, Moon, Pause, Play, Sun } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Carregando } from '../../componentes/Carregando'
import { EscudoPixel } from '../../componentes/EscudoPixel'
import { Modal } from '../../componentes/Modal'
import { Tutor } from '../../componentes/Tutor'
import { useDadosLiga } from '../../contexto/useDadosLiga'
import { useFichasReais } from '../../contexto/useFichasReais'
import { useJogo } from '../../contexto/useJogo'
import { usePartidaAoVivo, PAUSA_DO_GOL, type Velocidade } from '../../contexto/usePartidaAoVivo'
import { usePrancheta } from '../../contexto/usePrancheta'
import { bolaDaDisputa, posicoesDaDisputa, posicoesNaTela, type CenarioPartida } from '../../lib/desenhoPartida'
import { NOME_HORARIO, NOME_TEMPO } from '../../lib/estadio/clima'
import { contextoDoAmistoso, efeitoDoClima, forcaEstimada, jogadorParaPartida, montarTime, uniformesDoJogo, type Prancheta } from '../../lib/motor/amistoso'
import type { Motor } from '../../lib/motor/partida'
import { COBRANCAS_REGULARES, dossie, proximoBatedor, rodadaDaDisputa, vezDe, type Disputa } from '../../lib/motor/penaltis'
import type { Evento, JogadorPartida, Lado, TimePartida, TipoEvento } from '../../lib/motor/tipos'
import { novaSeedAleatoria } from '../../lib/prng'
import { navegar } from '../../lib/rota'
import { som } from '../../lib/som'
import type { FichaAtributos } from '../../lib/atributos'
import type { Clube, Jogador, Uniforme } from '../../tipos/dominio'
import { CampoPartida } from './CampoPartida'
import { DueloPenalti, RevelacaoPenalti } from './DueloPenalti'
import { PainelTime, JanelaTrocas } from './PainelTime'
import { PosJogo, TabelaStats, Vestiario } from './VestiarioPosJogo'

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
}

/** Baloes de lance sobre o campo (Secao 7.6). */
const BALAO: Partial<Record<TipoEvento, string>> = {
  trave: 'Na trave!',
  defesa: 'Defesaça!',
  falta_perigosa: 'Falta perigosa!',
  falta: 'Falta!',
  impedimento: 'Impedido!',
  escanteio: 'Escanteio!',
  bloqueio: 'Travou!',
  amarelo: 'Amarelo!',
  vermelho: 'Expulso!',
  penalti: 'PÊNALTI!',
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

type Pendencia =
  | { tipo: 'apito' }
  | { tipo: 'vestiario' }
  | { tipo: 'ordem' }
  | { tipo: 'penalti'; modo: 'bater' | 'defender'; batedorId: string; goleiroId: string; disputa: boolean }
  | null

/** O que o jogo espera do tecnico humano agora (null = a bola pode rolar). */
function pendenciaDe(m: Motor, humano: Lado): Pendencia {
  const e = m.estado()
  if (e.fase === 'pre_jogo') return { tipo: 'apito' }
  if (e.fase === 'intervalo' || e.fase === 'fim_tempo_normal' || e.fase === 'intervalo_prorrogacao') return { tipo: 'vestiario' }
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
  aoRevanche: () => void
  aoNovoJogo: () => void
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

function AoVivo({ times, clubes, uniformes, ctx, chave, humano, aoSair, aoRevanche, aoNovoJogo }: PropsAoVivo) {
  const [trocasAbertas, setTrocasAbertas] = useState(false)
  const [revelando, setRevelando] = useState<Evento | null>(null)
  const [ordemEntregue, setOrdemEntregue] = useState(false)
  const [statsAberto, setStatsAberto] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const pararEm = useCallback((m: Motor) => pendenciaDe(m, humano) !== null, [humano])
  const bloqueado = trocasAbertas || revelando !== null
  const jogo = usePartidaAoVivo(times, ctx, chave, humano, pararEm, bloqueado)
  const { motor, versao, ultimos, avancar } = jogo
  const estado = motor.estado()
  const pendencia = pendenciaDe(motor, humano)
  const fichas = useMemo(() => new Map<string, JogadorPartida>([...times[0].titulares, ...times[0].reservas, ...times[1].titulares, ...times[1].reservas].map((j) => [j.id, j])), [times])
  const nomes = useMemo(() => new Map([...fichas.values()].map((j) => [j.id, j.nome])), [fichas])

  // Sons dos lances
  useEffect(() => {
    for (const e of ultimos) {
      if (e.tipo === 'gol') som.gol()
      else if (e.tipo === 'trave') som.trave()
      else if (e.tipo === 'inicio' || e.tipo === 'inicio_segundo_tempo' || e.tipo === 'intervalo' || e.tipo === 'prorrogacao') som.apito(e.tipo === 'intervalo' ? 2 : 1)
      else if (e.tipo === 'fim') som.apito(3)
      else if (e.tipo === 'falta' || e.tipo === 'penalti') som.apito(1)
      else if (e.tipo === 'defesa') som.torcida()
    }
  }, [ultimos])

  // Revelacao do penalti some sozinha
  useEffect(() => {
    if (!revelando) return
    const id = window.setTimeout(() => setRevelando(null), 2600)
    return () => window.clearTimeout(id)
  }, [revelando])

  const avisar = useCallback((t: string) => {
    setAviso(t)
    window.setTimeout(() => setAviso(null), 2500)
  }, [])

  const cobrar = useCallback(() => {
    avancar()
    const ultimo = [...motor.eventos()].reverse().find((e) => e.escolhasPenalti)
    if (ultimo) setRevelando(ultimo)
  }, [avancar, motor])

  const cenario: CenarioPartida = useMemo(
    () => ({ clima: ctx.clima, gramado: ctx.gramado, seed: ctx.seed, cores: [[uniformes[0].cores[0], uniformes[0].cores[1]], [uniformes[1].cores[0], uniformes[1].cores[1]]] }),
    [ctx, uniformes],
  )
  // Posicoes do campo mudam so a cada passo (versao), nao a cada redesenho da tela
  const quadro = useMemo(() => {
    const e = motor.estado()
    const times = [motor.emCampo(0), motor.emCampo(1)] as const
    const d = e.disputa
    if (d && e.fase === 'penaltis') {
      // Na revelacao o batedor continua na marca e a bola vai para onde foi chutada
      const cobrada = revelando?.escolhasPenalti && revelando.resultadoCobranca && revelando.time !== null ? revelando : null
      const vez = cobrada?.time ?? vezDe(d)
      const batedor = cobrada ? cobrada.jogadorId : vez !== null ? proximoBatedor(d, vez) : null
      const bola = bolaDaDisputa(cobrada?.escolhasPenalti && cobrada.resultadoCobranca ? { zona: cobrada.escolhasPenalti.batedor.zona, resultado: cobrada.resultadoCobranca } : null)
      return { versao, bola, jogadores: posicoesDaDisputa(times, batedor, vez ?? 0, versao) }
    }
    return { versao, bola: e.bola, jogadores: posicoesNaTela(times, e.bola, e.posse, versao) }
  }, [motor, versao, revelando])

  const gol = ultimos.find((e) => e.tipo === 'gol')
  const balao = [...ultimos].reverse().find((e) => BALAO[e.tipo])
  const eventos = motor.eventos()
  const narracao = [...eventos].reverse().slice(0, 60)
  const siglas: [string, string] = [times[0].sigla, times[1].sigla]

  if (motor.terminou() && !revelando) {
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
      />
    )
  }

  const velocidades: ReadonlyArray<[Velocidade, string]> = [
    [0, 'Pausar'],
    [1, '1x'],
    [2, '2x'],
    [4, '4x Turbo'],
  ]

  const penalti = pendencia?.tipo === 'penalti' && !revelando ? pendencia : null
  // A ordem dos batedores e pedida antes da 1a cobranca (cada cobranca ja espera o tecnico)
  const precisaOrdem = estado.fase === 'penaltis' && estado.disputa && estado.disputa.cobrancas.length === 0 && !ordemEntregue

  return (
    <div className="space-y-3">
      {/* 1. Placar TV retro */}
      <header className="caixa-rpg-escura flex flex-wrap items-center gap-x-4 gap-y-2 !p-2" aria-label="Placar">
        <div className="flex items-center gap-2">
          <EscudoPixel escudo={clubes[0].escudo} escala={1} titulo={clubes[0].nome} />
          <span className="h-6 w-2 border-2 border-sombra" style={{ background: uniformes[0].cores[0] }} aria-hidden />
          <span className="titulo-pixel text-[28px]">{siglas[0]}</span>
          <span className="titulo-pixel min-w-[90px] bg-sombra px-2 text-center text-[34px] text-ouro-vivo" aria-label={`Placar ${estado.placar[0]} a ${estado.placar[1]}`}>
            {estado.placar[0]} x {estado.placar[1]}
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
          {estado.disputa && (
            <span className="titulo-pixel bg-sombra px-2 text-[22px] text-ouro-vivo" aria-label="Placar dos pênaltis">
              ({estado.disputa.placar[0]} x {estado.disputa.placar[1]})
            </span>
          )}
        </div>
        <span className="flex items-center gap-1 font-texto text-[12px]" title={efeitoDoClima(ctx.clima)}>
          <IconeClima tempo={ctx.clima.tempo} horario={ctx.clima.horario} /> {NOME_TEMPO[ctx.clima.tempo]} • {NOME_HORARIO[ctx.clima.horario]}
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-1" role="group" aria-label="Velocidade">
          {velocidades.map(([v, n]) => (
            <button key={v} type="button" className="aba-pixel !px-2 !text-[12px]" aria-pressed={jogo.velocidade === v} onClick={() => jogo.mudarVelocidade(v)}>
              {v === 0 ? <Pause size={12} aria-label={n} /> : n}
            </button>
          ))}
          <button type="button" className="botao-pixel fantasma !px-2 !py-1 !text-[12px]" onClick={() => setStatsAberto(true)}>
            <BarChart3 size={12} /> Stats ao Vivo
          </button>
        </div>
      </header>

      <div className="grid gap-3 lg:grid-cols-[1fr_330px]">
        <div className="space-y-3">
          {/* 2. Campo */}
          <CampoPartida cenario={cenario} jogadores={quadro.jogadores} bola={quadro.bola} ms={jogo.msPorPasso} rotulo={`Campo: ${siglas[0]} ${estado.placar[0]} x ${estado.placar[1]} ${siglas[1]}`}>
            {gol && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-black/30" style={{ animationDuration: `${PAUSA_DO_GOL}ms` }}>
                <p className="titulo-pixel entrar-pixel text-[64px] leading-none text-ouro-vivo drop-shadow-[4px_4px_0_#000] sm:text-[96px]">GOOOOL!</p>
                <p className="bg-sombra px-2 font-texto text-[16px] font-extrabold text-white">{gol.texto}</p>
              </div>
            )}
            {!gol && balao && (
              <p className="entrar-pixel pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 border-4 border-sombra bg-papel px-2 font-texto text-[14px] font-extrabold text-tinta">{BALAO[balao.tipo]}</p>
            )}
            {pendencia?.tipo === 'apito' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/45 p-2 text-center">
                <p className="titulo-pixel text-[34px] text-white drop-shadow-[3px_3px_0_#000]">
                  {times[0].nome} x {times[1].nome}
                </p>
                <p className="font-texto text-[13px] text-white">
                  {ctx.soPenaltis ? 'Treino de pênaltis: 5 cobranças para cada lado e depois alternadas. Você bate e defende!' : `${efeitoDoClima(ctx.clima)} Empatou? Decide nos pênaltis!`}
                </p>
                <button type="button" className="botao-pixel verde grande pulso-pixel" onClick={() => jogo.avancar()}>
                  <Play size={16} strokeWidth={3} /> {ctx.soPenaltis ? 'Para a marca da cal' : 'Apito inicial'}
                </button>
              </div>
            )}
          </CampoPartida>
          {aviso && (
            <p role="alert" className="border-4 border-perigo-vivo bg-papel px-2 py-1 font-texto text-[14px] font-bold text-tinta">
              {aviso}
            </p>
          )}

          {revelando?.escolhasPenalti && revelando.resultadoCobranca && (
            <RevelacaoPenalti
              batedor={revelando.escolhasPenalti.batedor}
              goleiro={revelando.escolhasPenalti.goleiro}
              resultado={revelando.resultadoCobranca}
              nome={nomes.get(revelando.jogadorId ?? '') ?? ''}
            />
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
          {pendencia?.tipo === 'vestiario' && (
            <Vestiario
              motor={motor}
              lado={humano}
              comandar={jogo.comandar}
              titulo={estado.fase === 'intervalo' ? `Vestiário • ${siglas[0]} ${estado.placar[0]} x ${estado.placar[1]} ${siglas[1]}` : 'Pausa antes da prorrogação'}
              aoVoltar={() => jogo.avancar()}
              aoAbrirTrocas={() => setTrocasAbertas(true)}
            />
          )}

          {/* 3. Narracao */}
          <section className="caixa-rpg !p-2" aria-label="Narração">
            <h2 className="titulo-pixel mb-1 text-[20px] text-ouro">Narração</h2>
            <ol className="max-h-64 space-y-0.5 overflow-y-auto pr-1" aria-live="polite">
              {narracao.map((e, i) => (
                <li key={`${eventos.length - i}`} className={`px-1 font-texto text-[13px] ${COR_EVENTO[e.tipo] ?? ''}`}>
                  <span className="mr-1 font-extrabold">{relogio(e.minuto, e.acrescimo)}</span>
                  {e.texto}
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* 4. Painel lateral */}
        {estado.disputa && estado.fase === 'penaltis' ? (
          <PlacarDisputa disputa={estado.disputa} siglas={siglas} cores={[uniformes[0].cores[0], uniformes[1].cores[0]]} nomes={nomes} humano={humano} />
        ) : (
          <PainelTime motor={motor} lado={humano} comandar={jogo.comandar} aoAbrirTrocas={setTrocasAbertas} avisar={avisar} />
        )}
      </div>
      {pendencia?.tipo === 'vestiario' && (
        <JanelaTrocas motor={motor} lado={humano} comandar={jogo.comandar} aberta={trocasAbertas} aoFechar={() => setTrocasAbertas(false)} avisar={avisar} />
      )}
      <Modal aberto={statsAberto} titulo="Stats ao Vivo" aoFechar={() => setStatsAberto(false)}>
        <TabelaStats stats={motor.estatisticas()} siglas={siglas} />
      </Modal>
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
  const [prancheta] = usePrancheta(meu.id)
  const humano: Lado = mando === 'casa' ? 0 : 1
  const [montado] = useState(() => {
    const elenco = (c: Clube) => jogadores.filter((j) => j.clubeId === c.id).map((j) => jogadorParaPartida(j, fichas))
    const [mandante, visitante] = mando === 'casa' ? [meu, rival] : [rival, meu]
    const uniformes = uniformesDoJogo(mandante, visitante)
    const forcas = [forcaEstimada(mandante.id, elenco(mandante)), forcaEstimada(visitante.id, elenco(visitante))]
    const montar = (c: Clube, l: Lado, p: Prancheta | null) =>
      montarTime(c, elenco(c), { prancheta: p, controle: p ? 'humano' : 'ia', forcaRival: forcas[1 - l], uniforme: uniformes[l] })
    const times: [TimePartida, TimePartida] = [montar(mandante, 0, humano === 0 ? prancheta : null), montar(visitante, 1, humano === 1 ? prancheta : null)]
    return { times, clubes: [mandante, visitante] as [Clube, Clube], uniformes, ctx: contextoDoAmistoso(seed, mandante, true, soPenaltis) }
  })
  const sair = () => navegar({ tela: 'sede', ligaId, aba: 'time' })
  const chave = `camisapesada_amistoso_${ligaId}_${rival.id}_${seed}_${mando}${soPenaltis ? '_penaltis' : ''}`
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
