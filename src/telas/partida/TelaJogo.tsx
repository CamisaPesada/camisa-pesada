// Jogo do campeonato (vale 3 pontos). Tecnico x IA: ao vivo, com todos os comandos. Amigos x amigos:
// ao vivo SINCRONIZADO (lib/motor/sincronia.ts): os dois comandam o proprio time e veem o mesmo jogo,
// lance a lance; quem some fica com o Auxiliar Tecnico. Ao apito final o resultado vai para o banco.
// Antes do apito inicial vale a Sala da Rodada: com mais de um tecnico na rodada, todos clicam em
// "Estou pronto" e os jogos comecam juntos (sozinho, o clique em "Comecar o jogo" ja basta).
import { ArrowLeft, CheckCircle2, Flame, Play, RotateCcw } from 'lucide-react'
import { type RefObject, useCallback, useEffect, useRef, useState } from 'react'
import { Carregando } from '../../componentes/Carregando'
import { RolagemNaMesa } from '../../componentes/DadoD100'
import { EscudoPixel } from '../../componentes/EscudoPixel'
import { Tutor } from '../../componentes/Tutor'
import { useDadosLiga } from '../../contexto/useDadosLiga'
import { useFichasReais } from '../../contexto/useFichasReais'
import { useJogo } from '../../contexto/useJogo'
import { duracaoDaLiga, type DuracaoPartida } from '../../lib/duracaoPartida'
import { usePartidas } from '../../contexto/usePartidas'
import { usePrancheta } from '../../contexto/usePrancheta'
import { useExtrasDoPreJogo } from '../../contexto/usePreJogo'
import { VERSAO_DO_JOGO } from '../../contexto/usePartidaAoVivo'
import type { RespostaAoVivo } from '../../dados/aoVivoLocal'
import { useSalaDaRodada } from '../../contexto/useSalaDaRodada'
import { useAvisarGol, usePlantao, useResenha } from '../../contexto/useMesa'
import { PlantaoNaTela, ResenhaDaMesa } from '../../componentes/Resenha'
import type { FichaAtributos } from '../../lib/atributos'
import { jogadorParaPartida } from '../../lib/motor/amistoso'
import type { Comando, Lado, ResultadoPartida } from '../../lib/motor/tipos'
import { navegar } from '../../lib/rota'
import { decisaoDoJogo, jogoDeIda, rotuloDoJogo, situacaoAntesDoJogo } from '../../lib/temporada/fases'
import { comPlanosDoJogo, type ExtrasDoPreJogo, type RolagensDoPreJogo } from '../../lib/temporada/preJogo'
import { montarJogoOficial, pranchetaDoClube, registroDoMotor } from '../../lib/temporada/rodada'
import { mandanteNaFinal } from '../../lib/copa'
import { campoNeutro, sedeNeutraDoJogo } from '../../lib/competicoes'
import type { Clube, Jogador, Partida } from '../../tipos/dominio'
import { SalaDaRodadaPainel } from '../sede/SalaDaRodada'
import { AoVivo } from './TelaAmistoso'
import { TracosRevelados } from './TracosRevelados'
import { tracosReveladosNoJogo } from '../../lib/tracos'
import { contasDoJogo, ehClassico, publicoDoJogo } from '../../lib/temporada/contasDoJogo'
import { ContasDoJogo } from './ContasDoJogo'

type Gravacao = { tipo: 'gravando' } | { tipo: 'esperando' } | { tipo: 'gravado' } | { tipo: 'erro'; msg: string }

/** Classico ao vivo: o banco espera o placar do outro navegador (os dois precisam bater). */
const MS_TENTAR_DE_NOVO = 4000

interface PropsMontado {
  partida: Partida
  /** Jogos da temporada (a ida do mata-mata decide se a volta tem penaltis). */
  todas: readonly Partida[]
  clubes: [Clube, Clube]
  meu: Clube
  jogadores: readonly Jogador[]
  fichas: ReadonlyMap<string, FichaAtributos>
  /** Viagem, rituais, coletiva, classico e idolos (lidos depois do apito, iguais para os dois). */
  extras: ExtrasDoPreJogo
  /** Copa Relampago: sem financas por rodada (nem contas nem bilheteria). */
  semFinancas: boolean
  /** Minutos de relogio escolhidos na criacao da liga (contra a IA e entre amigos). */
  duracao: DuracaoPartida
}

/** Rotulo do placar de TV; na volta do mata-mata lembra o placar da ida (o que vale e o somado). */
function rotuloComIda(partida: Partida, todas: readonly Partida[], clubes: readonly [Clube, Clube]): string {
  const rotulo = rotuloDoJogo(partida, todas)
  const ida = jogoDeIda(partida, todas)
  if (!ida || ida.status !== 'encerrada') return rotulo
  // Na ida o mando era o contrario
  return `${rotulo} • Ida: ${clubes[1].sigla} ${ida.golsMandante} x ${ida.golsVisitante} ${clubes[0].sigla}`
}

/** Monta o jogo uma vez: atualizacoes da liga durante a partida nao mexem nos times. */
function JogoOficialMontado({ partida, todas, clubes, meu, jogadores, fichas, extras, semFinancas, duracao }: PropsMontado) {
  const { repo } = useJogo()
  const [minhaPrancheta] = usePrancheta(meu)
  const humano: Lado = clubes[0].id === meu.id ? 0 : 1
  const rival = clubes[1 - humano]
  // Contra outro tecnico: ao vivo sincronizado, os dois com a Prancheta que esta no banco (o jogo
  // precisa nascer igual nos dois navegadores)
  const amigos = !!rival.donoId
  const [entrada, setEntrada] = useState<{ ok: RespostaAoVivo } | { erro: string } | null>(null)
  const [tentativa, setTentativa] = useState(0)
  useEffect(() => {
    if (!amigos) return
    let ativo = true
    repo.aoVivoEntrar(partida.id, VERSAO_DO_JOGO).then(
      (r) => {
        if (ativo) setEntrada({ ok: r })
      },
      (e: unknown) => {
        if (ativo) setEntrada({ erro: e instanceof Error ? e.message : 'Não deu para entrar em campo.' })
      },
    )
    return () => {
      ativo = false
    }
  }, [amigos, repo, partida.id, tentativa])
  const [montado] = useState(() => {
    const elenco = (c: Clube) => jogadores.filter((j) => j.clubeId === c.id).map((j) => jogadorParaPartida(j, fichas, 'oficial'))
    const prancheta = (l: Lado) => (amigos ? pranchetaDoClube(clubes[l]) : l === humano ? minhaPrancheta : null)
    return {
      ...montarJogoOficial(partida, clubes, [elenco(clubes[0]), elenco(clubes[1])], [prancheta(0), prancheta(1)], decisaoDoJogo(partida, todas), extras, situacaoAntesDoJogo(partida, todas)),
      clubes,
      rotulo: rotuloComIda(partida, todas, clubes),
    }
  })
  // Carta de estrada: o tecnico rola o d100 para ver o efeito, e so depois o apito libera
  const chaveDado = `camisapesada_dado_estrada_${partida.id}`
  const [estradaRevelada, setEstradaRevelada] = useState(() => !montado.rolagens.estrada || dadoJaRolado(chaveDado))
  const [pediuDado, setPediuDado] = useState(false)
  const caixaDosAvisos = useRef<HTMLUListElement>(null)
  const revelarEstrada = useCallback(() => {
    guardarDadoRolado(chaveDado)
    setEstradaRevelada(true)
  }, [chaveDado])
  const [contas] = useState(() => {
    if (semFinancas) return null
    const salarios = jogadores.filter((j) => j.clubeId === meu.id).map((j) => j.salario)
    return contasDoJogo({ clubes, lado: humano, salarios, noturno: montado.ctx.clima.horario === 'noite', extras, jogo: partida })
  })
  const publico = semFinancas || campoNeutro(partida) ? undefined : publicoDoJogo(clubes[0], ehClassico(clubes, extras))
  const avisarGol = useAvisarGol(partida.ligaId, partida.id, true)
  const [gravacao, setGravacao] = useState<Gravacao | null>(null)
  const [ultimo, setUltimo] = useState<ResultadoPartida | null>(null)
  const [ultimosComandos, setUltimosComandos] = useState<ReadonlyArray<{ passo: number; comando: Comando }>>([])

  const gravar = useCallback(
    (resultado: ResultadoPartida, comandos: ReadonlyArray<{ passo: number; comando: Comando }>) => {
      setUltimo(resultado)
      setUltimosComandos(comandos)
      setGravacao({ tipo: 'gravando' })
      const registro = registroDoMotor(resultado, montado.ctx.clima.horario === 'noite', false, comandos)
      const tentar = (): void => {
        repo.registrarPartida(partida.id, registro).then(
          (p) => {
            if (p.status === 'encerrada') {
              setGravacao({ tipo: 'gravado' })
              return
            }
            setGravacao({ tipo: 'esperando' })
            window.setTimeout(tentar, MS_TENTAR_DE_NOVO)
          },
          (e: unknown) => {
            const msg = e instanceof Error ? e.message : 'Não deu para gravar o resultado.'
            // O amigo fechou o jogo com o mesmo placar (o banco confere que os dois bateram)
            if (amigos && /encerrad|terminou/i.test(msg)) setGravacao({ tipo: 'gravado' })
            else setGravacao({ tipo: 'erro', msg })
          },
        )
      }
      tentar()
    },
    [repo, partida.id, montado.ctx, amigos],
  )

  const sair = () => navegar({ tela: 'sede', ligaId: partida.ligaId, aba: 'time' })
  const revelados = ultimo
    ? tracosReveladosNoJogo(ultimo.desempenhos, humano, [...montado.times[humano].titulares, ...montado.times[humano].reservas], clubes[humano].arquetipo === 'olheiro')
    : []
  const rodape = (
    <div className="space-y-2 font-texto text-[14px]">
      <TracosRevelados revelados={revelados} />
      <ContasDoJogo ligaId={partida.ligaId} contas={contas} />
      {gravacao?.tipo === 'gravando' && <p className="text-apagado">Mandando a súmula para a federação...</p>}
      {gravacao?.tipo === 'esperando' && <p className="text-apagado">Esperando a súmula do seu rival: o placar vale quando os dois navegadores concordam.</p>}
      {gravacao?.tipo === 'gravado' && (
        <p className="flex items-center gap-2 font-bold text-gramado">
          <CheckCircle2 size={16} strokeWidth={3} /> Resultado gravado: a tabela, a moral e o caixa andam quando a rodada fechar.
        </p>
      )}
      {gravacao?.tipo === 'erro' && (
        <div className="space-y-2">
          <p className="font-bold text-perigo">{gravacao.msg}</p>
          {ultimo && (
            <button type="button" className="botao-pixel" onClick={() => gravar(ultimo, ultimosComandos)}>
              <RotateCcw size={12} strokeWidth={3} /> Tentar gravar de novo
            </button>
          )}
        </div>
      )}
    </div>
  )

  if (amigos && (!entrada || 'erro' in entrada)) {
    if (!entrada) return <Carregando texto="Entrando em campo com o outro técnico" />
    return (
      <div className="caixa-rpg mx-auto max-w-md space-y-3 text-center">
        <p className="font-texto text-[15px] font-bold text-perigo">{entrada.erro}</p>
        <button type="button" className="botao-pixel" onClick={() => setTentativa((t) => t + 1)}>
          <RotateCcw size={12} strokeWidth={3} /> Tentar de novo
        </button>
      </div>
    )
  }
  const sincronia = amigos && entrada && 'ok' in entrada ? { repo, partidaId: partida.id, inicial: entrada.ok } : undefined
  const estrada = montado.rolagens.estrada
  return (
    <>
      <AvisosDoPreJogo
        caixaRef={caixaDosAvisos}
        avisos={montado.avisos}
        estrada={estrada}
        revelada={estradaRevelada}
        rolarAgora={pediuDado}
        aoRolar={() => setPediuDado(true)}
        aoRevelar={revelarEstrada}
      />
      <AoVivo
      times={montado.times}
      ctx={montado.ctx}
      uniformes={montado.uniformes}
      clubes={montado.clubes}
      chave={`camisapesada_jogo_${partida.id}`}
      humano={humano}
      aoSair={sair}
      rotulo={montado.rotulo}
      ritmoFixo={amigos}
      duracaoMin={amigos ? duracao.amigos : duracao.bot}
      sincronia={sincronia}
      aoTerminar={gravar}
      rodapePosJogo={rodape}
      publico={publico}
      semVirada={semFinancas}
      rolagemDoEvento={montado.rolagens.evento}
      aoGolNaTela={avisarGol}
      antesDoApito={
        estrada && !estradaRevelada
          ? {
              sigla: estrada.sigla,
              rolando: pediuDado,
              aoRolar: () => {
                setPediuDado(true)
                caixaDosAvisos.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
              },
            }
          : null
      }
    />
    </>
  )
}

/** Guarda na aba que o dado da estrada desta partida ja foi rolado (o F5 nao pede de novo). */
function dadoJaRolado(chave: string): boolean {
  try {
    return sessionStorage.getItem(chave) === '1'
  } catch {
    return false
  }
}

function guardarDadoRolado(chave: string): void {
  try {
    sessionStorage.setItem(chave, '1')
  } catch {
    // Navegador sem armazenamento: depois de um F5 antes do apito o dado pede o toque de novo
  }
}

interface PropsAvisos {
  caixaRef: RefObject<HTMLUListElement | null>
  avisos: readonly string[]
  estrada: RolagensDoPreJogo['estrada']
  revelada: boolean
  rolarAgora: boolean
  aoRolar: () => void
  aoRevelar: () => void
}

/**
 * O que aconteceu antes do apito: classico, carta de estrada (com o dado da mesa), rituais e coletiva.
 * A carta so aparece depois que o tecnico rola o dado (pedido do dono em 2026-12-25); ate la o apito espera.
 */
function AvisosDoPreJogo({ caixaRef, avisos, estrada, revelada, rolarAgora, aoRolar, aoRevelar }: PropsAvisos) {
  const visiveis = revelada || !estrada?.aviso ? avisos : avisos.filter((a) => a !== estrada.aviso)
  if (visiveis.length === 0 && !estrada) return null
  return (
    <ul ref={caixaRef} className="caixa-rpg aparecer-devagar space-y-1 !py-2 font-texto text-[14px]">
      {estrada && (
        <li>
          <RolagemNaMesa
            rolagem={estrada.rolagem}
            rolar
            jaRolado={revelada}
            rolarAgora={rolarAgora}
            aoRolar={aoRolar}
            aoRevelar={aoRevelar}
            texto={estrada.carta ? `na estrada do ${estrada.sigla}: carta tirada (sai com 1 a ${estrada.rolagem.ate}).` : `na estrada do ${estrada.sigla}: viagem tranquila (carta só com 1 a ${estrada.rolagem.ate}).`}
          />
        </li>
      )}
      {visiveis.map((a) => (
        <li key={a} className={`flex items-start gap-2 ${a.startsWith('CLÁSSICO') ? 'font-bold text-perigo' : ''}`}>
          <Flame size={14} strokeWidth={3} className="mt-0.5 shrink-0" /> {a}
        </li>
      ))}
    </ul>
  )
}

function Aviso({ texto, ligaId, partida, clubes }: { texto: string; ligaId: string; partida?: Partida; clubes?: readonly Clube[] }) {
  const m = partida && clubes?.find((c) => c.id === partida.mandanteId)
  const v = partida && clubes?.find((c) => c.id === partida.visitanteId)
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="caixa-rpg max-w-md space-y-4 text-center">
        {partida && m && v && partida.status === 'encerrada' && (
          <div className="flex items-center justify-center gap-3">
            <EscudoPixel escudo={m.escudo} escala={2} />
            <span className="font-titulo text-[40px] leading-none">
              {partida.golsMandante} x {partida.golsVisitante}
            </span>
            <EscudoPixel escudo={v.escudo} escala={2} />
          </div>
        )}
        <p className="font-texto text-[16px]">{texto}</p>
        <button type="button" className="botao-pixel" onClick={() => navegar({ tela: 'sede', ligaId, aba: 'time' })}>
          Voltar para a Sede
        </button>
      </div>
    </main>
  )
}

export function TelaJogo({ ligaId, partidaId }: { ligaId: string; partidaId: string }) {
  const { perfil } = useJogo()
  const { liga, clubes, jogadores, carregando, erro } = useDadosLiga(ligaId)
  const { fichas, erro: erroFichas } = useFichasReais()
  const { partidas, carregando: carregandoJogos, erro: erroJogos } = usePartidas(ligaId, liga ? liga.temporadaAtual : null)
  // Guarda o jogo da primeira leitura: quando o resultado chega pelo tempo real a partida nao some da tela
  const [emCampo, setEmCampo] = useState<{ partida: Partida; todas: readonly Partida[]; clubes: [Clube, Clube]; extras: ExtrasDoPreJogo } | null>(null)
  const sala = useSalaDaRodada(ligaId, liga?.status === 'temporada' && !emCampo, `${liga?.temporadaAtual ?? 0}:${liga?.rodadaAtual ?? 0}`)
  const [tentativa, setTentativa] = useState(0)
  const preJogo = useExtrasDoPreJogo(ligaId, partidaId, sala.comecou && !emCampo, tentativa)
  // Mesa dos amigos: Resenha ao vivo e o Plantao dos outros jogos da rodada (tambem na Sala da Rodada)
  const resenha = useResenha(ligaId, clubes)
  const plantao = usePlantao(ligaId, clubes, jogadores, partidas, liga?.status === 'temporada' ? liga.rodadaAtual : null)
  const mesa = (
    <>
      <ResenhaDaMesa resenha={resenha} className="bottom-4 right-4" compacto />
      <PlantaoNaTela noticia={plantao} posicao="rodape" />
    </>
  )

  if (carregando || (liga && carregandoJogos) || (!fichas && !erroFichas)) return <Carregando texto="Entrando em campo" />
  const falha = erro ?? erroFichas ?? erroJogos
  if (falha || !liga || !fichas) return <Aviso texto={falha ?? 'Liga não encontrada.'} ligaId={ligaId} />
  const meu = clubes.find((c) => perfil && c.donoId === perfil.id) ?? null
  if (!meu) return <Aviso texto="Você não comanda um clube nesta liga." ligaId={ligaId} />

  if (emCampo) {
    return (
      <div className="min-h-screen pb-24">
        <main className="mx-auto max-w-7xl space-y-3 px-2 py-3 sm:px-4">
          <button type="button" className="botao-pixel fantasma !px-2 !py-1" onClick={() => navegar({ tela: 'sede', ligaId, aba: 'time' })}>
            <ArrowLeft size={12} strokeWidth={3} /> Voltar para a Sede
          </button>
          <JogoOficialMontado partida={emCampo.partida} todas={emCampo.todas} clubes={emCampo.clubes} meu={meu} jogadores={jogadores} fichas={fichas} extras={emCampo.extras} semFinancas={liga.modo === 'copa'} duracao={duracaoDaLiga(liga)} />
        </main>
        {mesa}
        <Tutor tela="partida" />
      </div>
    )
  }

  const partida = partidas.find((p) => p.id === partidaId)
  if (!partida) return <Aviso texto="Jogo não encontrado nesta temporada." ligaId={ligaId} />
  if (partida.status === 'encerrada') return <Aviso texto="Este jogo já terminou." ligaId={ligaId} partida={partida} clubes={clubes} />
  if (partida.mandanteId !== meu.id && partida.visitanteId !== meu.id) return <Aviso texto="Este jogo não é do seu clube." ligaId={ligaId} />
  if (liga.status !== 'temporada' || partida.rodada !== liga.rodadaAtual) {
    return <Aviso texto={`Este jogo é da rodada ${partida.rodada}; a liga está na rodada ${liga.rodadaAtual}.`} ligaId={ligaId} />
  }
  const m = clubes.find((c) => c.id === partida.mandanteId)
  const v = clubes.find((c) => c.id === partida.visitanteId)
  if (!m || !v) return <Aviso texto="Clube do jogo não encontrado." ligaId={ligaId} />
  if (!sala.sala) return <Carregando texto="Abrindo a Sala da Rodada" />
  if (!sala.comecou) {
    const sozinho = sala.sala.pendentes.length <= 1
    return (
      <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-3 p-4">
        <button type="button" className="botao-pixel fantasma self-start !px-2 !py-1" onClick={() => navegar({ tela: 'sede', ligaId, aba: 'time' })}>
          <ArrowLeft size={12} strokeWidth={3} /> Voltar para a Sede
        </button>
        <div className="caixa-rpg space-y-3">
          <p className="titulo-pixel flex items-center justify-center gap-3 text-[28px]">
            <EscudoPixel escudo={m.escudo} escala={2} /> {m.sigla} x {v.sigla} <EscudoPixel escudo={v.escudo} escala={2} />
          </p>
          {sozinho ? (
            <div className="space-y-2 text-center">
              <p className="font-texto text-[15px]">Você é o único técnico com jogo nesta rodada: a bola rola quando você quiser.</p>
              <button type="button" className="botao-pixel verde grande" disabled={sala.ocupado} onClick={() => void sala.marcarPronto(true)}>
                <Play size={16} strokeWidth={3} /> Começar o jogo
              </button>
              {sala.erro && <p className="font-texto text-[14px] font-bold text-perigo">{sala.erro}</p>}
            </div>
          ) : (
            <SalaDaRodadaPainel sala={sala} clubes={clubes} meuClubeId={meu.id} souCriador={liga.criadorId === perfil?.id} liga={liga} />
          )}
        </div>
        {mesa}
      </main>
    )
  }
  if (preJogo.tipo === 'carregando') return <Carregando texto="Lendo a súmula do pré-jogo" />
  if (preJogo.tipo === 'erro') {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <div className="caixa-rpg max-w-md space-y-3 text-center">
          <p className="font-texto text-[15px] font-bold text-perigo">{preJogo.msg}</p>
          <button type="button" className="botao-pixel" onClick={() => setTentativa((t) => t + 1)}>
            <RotateCcw size={12} strokeWidth={3} /> Tentar de novo
          </button>
        </div>
      </main>
    )
  }
  // Primeira leitura valida: congela o jogo (setState durante a renderizacao, padrao do React para estado derivado)
  // Campo neutro (final da Copa Relampago no estadio escolhido pelo criador; finais e Mundial das copas)
  const sede = sedeNeutraDoJogo(partida, liga.copa)
  const casa = sede ? mandanteNaFinal(m, sede) : m
  // Prancheta e treino do rival: o banco so entrega com a bola rolando (chegam junto com o pre-jogo)
  setEmCampo({ partida, todas: partidas, clubes: comPlanosDoJogo([casa, v], preJogo.planos), extras: preJogo.extras })
  return <Carregando texto="Entrando em campo" />
}
