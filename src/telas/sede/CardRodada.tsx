// Card da rodada na Sede (aba 1): o proximo jogo do clube, quem ainda falta jogar e o fechamento.
// Tecnico x IA: "Jogar ao vivo" (ou deixar o Auxiliar jogar pela Prancheta). Amigos x amigos: os dois
// entram em campo e jogam o classico ao vivo, sincronizado (cada um comanda o seu time), ou so veem o
// resultado pela Prancheta.
// Com mais de um tecnico com jogo na rodada, a Sala da Rodada vem antes: todos clicam em "Estou
// pronto" e os jogos comecam juntos (decisao do dono em 2026-12-19, "Hora marcada para todos").
import { FaixaDoCard } from '../../componentes/FaixaDoCard'
import { useFocoPedido } from '../../contexto/useFocoPedido'
import { CalendarDays, ClipboardList, FastForward, Hourglass, Lock, Newspaper, Play, ShieldCheck, Swords, Table2, Trophy } from 'lucide-react'
import { EnquantoEspera } from '../../componentes/EnquantoEspera'
import { useState } from 'react'
import { EscudoPixel } from '../../componentes/EscudoPixel'
import type { RodadaNaTela } from '../../contexto/useRodada'
import { useSalaDaRodada } from '../../contexto/useSalaDaRodada'
import { navegar } from '../../lib/rota'
import { som } from '../../lib/som'
import { jogoDeIda, rotuloDoJogo } from '../../lib/temporada/fases'
import { ehFaseDaCopa, mandanteNaFinal } from '../../lib/copa'
import { sedeNeutraDoJogo } from '../../lib/competicoes'
import { proximoJogo, tipoDeJogo } from '../../lib/temporada/rodada'
import type { Clube, ClubeDaLiga, Jogador, LigaResumo, Partida } from '../../tipos/dominio'
import type { FichaAtributos } from '../../lib/atributos'
import { PainelPreJogo } from './PainelPreJogo'
import { SeloCompeticao } from '../../componentes/SeloCompeticao'
import { formatoDoJogo } from '../../lib/seloCompeticao'
import { SalaDaRodadaPainel } from './SalaDaRodada'
import { JogosDosTecnicos, TrilhaDaRodada } from '../../componentes/RodadaEmAndamento'
import { usePlacaresAoVivo } from '../../contexto/useMesa'
import { pedirFoco } from '../../contexto/useFocoPedido'
import { etapaEnquantoEspera, rodadaDosTecnicos, textoDosQueFaltam } from '../../lib/rodadaEmAndamento'

const NENHUM_JOGADOR: readonly Jogador[] = []

interface Props {
  clube: ClubeDaLiga
  liga: LigaResumo
  clubes: readonly Clube[]
  partidas: readonly Partida[]
  rodada: RodadaNaTela
  souCriador: boolean
  /** Ids dos perfis com o jogo aberto agora (bolinha de online na Sala da Rodada). */
  online?: ReadonlySet<string> | null
  /** Todos os jogadores da liga e as fichas reais: passos Escalacao e Plano do passo a passo do jogo. */
  jogadores?: readonly Jogador[]
  fichas?: ReadonlyMap<string, FichaAtributos> | null
}

function Placar({ partida, porId, destaque }: { partida: Partida; porId: ReadonlyMap<string, Clube>; destaque: string }) {
  const m = porId.get(partida.mandanteId)
  const v = porId.get(partida.visitanteId)
  if (!m || !v) return null
  const nome = (c: Clube) => <span className={c.id === destaque ? 'font-bold text-ouro' : c.donoId ? 'text-celeste' : ''}>{c.sigla}</span>
  return (
    <span className="flex items-center gap-2 font-texto text-[14px]">
      <EscudoPixel escudo={m.escudo} escala={1} />
      {nome(m)}
      <span className="titulo-pixel text-[20px]">{partida.status === 'encerrada' ? `${partida.golsMandante} x ${partida.golsVisitante}` : 'x'}</span>
      {nome(v)}
      <EscudoPixel escudo={v.escudo} escala={1} />
    </span>
  )
}

/** O que esta em jogo: fase, placar da ida e a regra do mata-mata. */
function FaseDoJogo({ partida, partidas, porId }: { partida: Partida; partidas: readonly Partida[]; porId: ReadonlyMap<string, Clube> }) {
  if (partida.fase === 'pontos_corridos') return <p className="font-texto text-[14px]">Vale 3 pontos. Ao vivo você muda a postura, faz as trocas e usa as cartas.</p>
  if (ehFaseDaCopa(partida.fase)) {
    return (
      <p className="font-texto text-[14px]">
        <span className="selo-pixel mr-2 !bg-ouro-vivo !text-sombra">{rotuloDoJogo(partida, partidas).replace('Copa • ', '').toUpperCase()}</span>
        {partida.fase === 'grupos'
          ? 'Vale 3 pontos no grupo: os 2 primeiros vão para o mata-mata.'
          : partida.fase === 'final_unica'
            ? 'A final, em campo neutro: jogo único e empate vai direto para os pênaltis.'
            : 'Jogo único: quem vencer passa. Empate vai direto para os pênaltis.'}
      </p>
    )
  }
  const ida = jogoDeIda(partida, partidas)
  const sigla = (id: string) => porId.get(id)?.sigla ?? '???'
  return (
    <div className="space-y-1 font-texto text-[14px]">
      <p>
        <span className="selo-pixel mr-2 !bg-ouro-vivo !text-sombra">{rotuloDoJogo(partida, partidas).replace(`Série ${partida.divisao} • `, '').toUpperCase()}</span>
        {partida.fase === 'segunda_fase'
          ? 'Vale 3 pontos no grupo: os 2 primeiros sobem para a Série B e o líder vai à final.'
          : ida
            ? 'Jogo de volta: vale o placar somado. Empate no somado vai direto para os pênaltis.'
            : 'Jogo de ida: na volta, em casa, joga quem fez a melhor campanha.'}
      </p>
      {ida && ida.status === 'encerrada' && (
        <p className="text-apagado">
          Na ida: {sigla(ida.mandanteId)} {ida.golsMandante} x {ida.golsVisitante} {sigla(ida.visitanteId)}
        </p>
      )}
    </div>
  )
}

function Confronto({ partida, partidas, clube, porId }: { partida: Partida; partidas: readonly Partida[]; clube: ClubeDaLiga; porId: ReadonlyMap<string, Clube> }) {
  const m = porId.get(partida.mandanteId)
  const v = porId.get(partida.visitanteId)
  if (!m || !v) return null
  const emCasa = m.id === clube.id
  const lado = (c: Clube) => (
    <div className="flex flex-col items-center gap-1 text-center">
      <EscudoPixel escudo={c.escudo} escala={3} titulo={c.nome} />
      <span className={`titulo-pixel text-[20px] ${c.id === clube.id ? 'text-ouro' : c.donoId ? 'text-celeste' : ''}`}>{c.sigla}</span>
      <span className="font-texto text-[12px] text-apagado">{c.donoId ? `Téc. ${c.donoApelido ?? 'amigo'}` : 'Clube da IA'}</span>
    </div>
  )
  return (
    <div className="space-y-2">
      <p className="flex justify-center">
        <SeloCompeticao rotulo={rotuloDoJogo(partida, partidas)} formato={formatoDoJogo(partida)} />
      </p>
      <div className="flex items-center justify-center gap-4 sm:gap-8">
        {lado(m)}
        <span className="titulo-pixel text-[40px] text-apagado">x</span>
        {lado(v)}
      </div>
      <p className="text-center font-texto text-[14px]">
        <span className={`selo-pixel mr-2 !text-sombra ${emCasa ? '!bg-gramado-vivo' : '!bg-celeste-vivo'}`}>{emCasa ? 'EM CASA' : 'FORA'}</span>
        {m.nomeEstadio} • {m.cidade}/{m.estado}
      </p>
    </div>
  )
}

export function CardRodada({ clube, liga, clubes, partidas, rodada, souCriador, online, jogadores = NENHUM_JOGADOR, fichas = null }: Props) {
  const focoJogo = useFocoPedido<HTMLElement>('proximo_jogo')
  const [confirmarAuxiliar, setConfirmarAuxiliar] = useState(false)
  const sala = useSalaDaRodada(liga.id, liga.status === 'temporada' && rodada.comTecnicos, `${liga.temporadaAtual}:${liga.rodadaAtual}`)
  // Mais de um tecnico com jogo e a rodada ainda nao comecou: a Sala vem antes dos botoes
  const naSala = !!sala.sala && !sala.comecou && sala.sala.pendentes.length > 1
  /** Sozinho na rodada: o clique ja vale como "Estou pronto" (comeca na hora). */
  const largar = async (): Promise<boolean> => sala.comecou || sala.marcarPronto(true)
  const porId = new Map(clubes.map((c) => [c.id, c]))
  const humanos = new Set(clubes.filter((c) => c.donoId).map((c) => c.id))
  const outrosTecnicos = clubes.filter((c) => c.donoId && c.donoId !== clube.donoId).map((c) => c.donoApelido ?? c.nome)
  const { situacao, comTecnicos, ocupado, erro } = rodada
  const meuJogo = situacao?.jogos.find((p) => p.mandanteId === clube.id || p.visitanteId === clube.id) ?? null
  const proximo = proximoJogo(partidas, clube.id)
  const ultimoMeu = partidas
    .filter((p) => p.status === 'encerrada' && (p.mandanteId === clube.id || p.visitanteId === clube.id))
    .sort((a, b) => b.rodada - a.rodada)[0]
  // Nome da semana do calendario pelo torneio (pedido do dono em 2026-12-29: "Serie C • Rodada 3",
  // "Copa do Brasil • 2a fase"; o numero do calendario nao aparece mais na tela)
  const nomeDaSemana = (n: number): string => {
    const daSemana = partidas.filter((p) => p.rodada === n)
    const meu = daSemana.find((p) => p.mandanteId === clube.id || p.visitanteId === clube.id)
    if (meu) return rotuloDoJogo(meu, partidas)
    const outro = daSemana.find((p) => p.divisao === clube.divisao) ?? daSemana[0]
    return outro ? `Seu clube folga • ${rotuloDoJogo(outro, partidas)}` : 'Semana sem jogos'
  }
  const abrirJogo = async (p: Partida) => {
    som.confirmar()
    if (await largar()) navegar({ tela: 'jogo', ligaId: liga.id, partidaId: p.id })
  }
  const auxiliarJoga = async (jogos: readonly Partida[]) => {
    if (await largar()) await rodada.jogarPelaPrancheta(jogos)
  }
  const salaPainel = <SalaDaRodadaPainel sala={sala} clubes={clubes} meuClubeId={clube.id} souCriador={souCriador} online={online} liga={liga} />
  const semSala = !sala.sala
  // Caminho depois do apito: placar ao vivo dos jogos dos amigos (dos gols que o jogo de cada um avisa)
  const aoVivo = usePlacaresAoVivo(liga.id, clubes, partidas, situacao ? situacao.rodada : null)
  const esperandoAmigos = !!situacao && situacao.jogos.length > 0 && !(meuJogo && meuJogo.status !== 'encerrada') && comTecnicos

  let corpo
  if (partidas.length === 0) {
    corpo = <p className="font-texto text-[15px] text-apagado">Carregando o calendário...</p>
  } else if (meuJogo && meuJogo.status !== 'encerrada') {
    const amigos = tipoDeJogo(meuJogo, humanos) === 'amigos'
    const rivalDoJogo = porId.get(meuJogo.mandanteId === clube.id ? meuJogo.visitanteId : meuJogo.mandanteId)
    const finalNeutraDe = (p: Partida) => {
      const m = porId.get(p.mandanteId)
      const sede = sedeNeutraDoJogo(p, liga.copa)
      return m && sede ? mandanteNaFinal(m, sede) : null
    }
    const acoes = (
      <div className="space-y-3">
        {naSala ? (
          <>
            {!amigos && <FaseDoJogo partida={meuJogo} partidas={partidas} porId={porId} />}
            {salaPainel}
          </>
        ) : amigos ? (
          <>
            <p className="font-texto text-[14px]">
              <Swords size={14} className="mr-1 inline" /> Clássico entre amigos, ao vivo: cada técnico comanda o seu time e o jogo anda junto nos dois navegadores. Se o rival sumir, o Auxiliar Técnico dele assume.
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="botao-pixel verde" disabled={semSala || sala.ocupado} onClick={() => void abrirJogo(meuJogo)}>
                <Play size={14} strokeWidth={3} /> Entrar em campo
              </button>
              <button type="button" className="botao-pixel fantasma" disabled={ocupado || semSala || !rodada.prontoParaSimular} onClick={() => void auxiliarJoga([meuJogo])}>
                <FastForward size={14} strokeWidth={3} /> Só ver o resultado
              </button>
            </div>
          </>
        ) : (
          <>
            <FaseDoJogo partida={meuJogo} partidas={partidas} porId={porId} />
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="botao-pixel verde grande" disabled={semSala || sala.ocupado} onClick={() => void abrirJogo(meuJogo)}>
                <Play size={16} strokeWidth={3} /> Jogar ao vivo
              </button>
              {confirmarAuxiliar ? (
                <span className="flex flex-wrap items-center gap-2 font-texto text-[13px]">
                  O Auxiliar joga com a sua Prancheta, sem você no comando.
                  <button type="button" className="botao-pixel !py-1" disabled={ocupado || semSala || !rodada.prontoParaSimular} onClick={() => void auxiliarJoga([meuJogo])}>
                    Pode jogar
                  </button>
                  <button type="button" className="botao-pixel fantasma !py-1" onClick={() => setConfirmarAuxiliar(false)}>
                    Não
                  </button>
                </span>
              ) : (
                <button type="button" className="botao-pixel fantasma" onClick={() => setConfirmarAuxiliar(true)}>
                  <FastForward size={14} strokeWidth={3} /> Deixar o Auxiliar jogar
                </button>
              )}
            </div>
          </>
        )}
      </div>
    )
    const souPronto = sala.comecou || (!!sala.sala && sala.sala.prontos.includes(clube.id))
    const comPassos = !!rivalDoJogo && meuJogo.rodada === liga.rodadaAtual
    corpo = (
      <div className="space-y-3">
        <Confronto partida={meuJogo} partidas={partidas} clube={clube} porId={porId} />
        {comPassos && rivalDoJogo ? (
          <PainelPreJogo
            partida={meuJogo}
            clube={clube}
            rival={rivalDoJogo}
            gratis={liga.modo === 'copa'}
            finalNeutra={finalNeutraDe(meuJogo)}
            travado={sala.comecou}
            partidas={partidas}
            jogadores={jogadores}
            fichas={fichas}
            final={acoes}
            pronto={souPronto}
          />
        ) : (
          acoes
        )}
      </div>
    )
  } else if (situacao && situacao.jogos.length > 0) {
    const faltam = situacao.faltamTecnicos
    const r = rodadaDosTecnicos(partidas, situacao.rodada, humanos, clube.id)
    const etapa = etapaEnquantoEspera(r)
    const meuPlacar = meuJogo && meuJogo.status === 'encerrada' ? `${meuJogo.golsMandante} x ${meuJogo.golsVisitante}` : null
    const proximoTrancado = proximo && proximo.rodada > situacao.rodada ? proximo : null
    corpo = (
      <div className="space-y-3">
        {comTecnicos ? (
          <div className="space-y-3 border-4 border-ouro-escuro p-3 shadow-[0_0_0_3px_var(--color-ouro-vivo)]" data-teste="rodada-em-andamento">
            <h4 className="titulo-pixel text-[22px] leading-none text-ouro">{nomeDaSemana(situacao.rodada)} em andamento</h4>
            <TrilhaDaRodada etapa={etapa} meuPlacar={meuPlacar} semMeuJogo={!meuJogo} />
            <p className="font-texto text-[15px]">
              {faltam.length > 0
                ? `${textoDosQueFaltam(faltam.length).replace(/^./, (c) => c.toUpperCase())}. A rodada fecha sozinha quando ${faltam.length === 1 ? 'ele terminar' : 'eles terminarem'}: você não precisa clicar em nada.`
                : 'Todos os técnicos jogaram. Agora a rodada fecha: os placares da IA são conferidos e o seu próximo jogo abre aqui.'}
            </p>
            <JogosDosTecnicos jogos={r.jogos} clubes={clubes} aoVivo={aoVivo} daIA={r.daIA} />
            {faltam.length > 0 && <p className="font-texto text-[12px] text-apagado">Os gols dos amigos aparecem aqui na hora em que acontecem na tela deles.</p>}
            {naSala && faltam.length > 0 && salaPainel}
            {souCriador && !naSala && sala.comecou && faltam.length > 0 && (
              <button type="button" className="botao-pixel fantasma" disabled={ocupado || !rodada.prontoParaSimular} onClick={() => void rodada.jogarPelaPrancheta(faltam)}>
                <FastForward size={14} strokeWidth={3} /> Jogar pelos que faltam (pela Prancheta)
              </button>
            )}
            {faltam.length === 0 && rodada.conferindo && (
              <div className="caixa-pixel space-y-2 !p-3" data-teste="rodada-conferindo">
                <p className="flex items-center gap-1.5 font-titulo text-xl leading-none">
                  <ShieldCheck size={18} strokeWidth={2.5} className="text-gramado" /> Placares conferidos por você
                </p>
                <p className="font-texto text-[14px]">
                  Para a rodada {situacao.rodada} valer, o jogo de outro técnico confere os placares da IA. Fecha sozinha assim que um amigo abrir a
                  Sede, sem ele precisar clicar em nada.
                </p>
                <p className="flex items-center gap-1 font-texto text-[12px] text-apagado">
                  <Hourglass size={12} /> Esperando {outrosTecnicos.length === 1 ? outrosTecnicos[0] : 'outro técnico'} entrar. Assim ninguém inventa placar.
                </p>
                <EnquantoEspera lugar="rodada" comeco={situacao.rodada + 3} />
              </div>
            )}
            {faltam.length === 0 && !rodada.conferindo && !erro && (
              <p className="font-texto text-[14px] text-apagado">{ocupado ? 'Conferindo os placares da IA e fechando a rodada...' : 'A rodada fecha em instantes.'}</p>
            )}
            {faltam.length === 0 && erro && (
              <button type="button" className="botao-pixel verde" disabled={ocupado || !rodada.prontoParaSimular} onClick={() => void rodada.fechar()}>
                <FastForward size={14} strokeWidth={3} /> Fechar a rodada
              </button>
            )}
            <div className="flex flex-wrap items-center gap-2 border-t-2 border-dashed border-borda pt-2">
              <span className="font-texto text-[13px] font-extrabold">Enquanto espera:</span>
              <button type="button" className="botao-pixel azul !py-1 !text-[13px]" onClick={() => navegar({ tela: 'prancheta', ligaId: liga.id })}>
                <ClipboardList size={12} strokeWidth={3} /> Prancheta
              </button>
              <button type="button" className="botao-pixel azul !py-1 !text-[13px]" onClick={() => navegar({ tela: 'sede', ligaId: liga.id, aba: 'liga' })}>
                <Table2 size={12} strokeWidth={3} /> Tabela
              </button>
              <button type="button" className="botao-pixel azul !py-1 !text-[13px]" onClick={() => pedirFoco('gazeta')}>
                <Newspaper size={12} strokeWidth={3} /> Gazeta
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="font-texto text-[15px]">Seu clube não joga na rodada {situacao.rodada}: só tem jogos da IA (a sua série terminou a fase dela e as outras seguem).</p>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="botao-pixel verde" disabled={ocupado || !rodada.prontoParaSimular} onClick={() => void rodada.fechar()}>
                <FastForward size={14} strokeWidth={3} /> Simular a rodada {situacao.rodada}
              </button>
              <button type="button" className="botao-pixel azul" disabled={ocupado || !rodada.prontoParaSimular} onClick={() => void rodada.simularSeguidas()}>
                <FastForward size={14} strokeWidth={3} /> Simular rodadas seguidas
              </button>
            </div>
            <p className="font-texto text-[12px] text-apagado">
              {ocupado ? 'Simulando: placares da IA, fases finais e caixa...' : 'As rodadas seguidas param sozinhas no próximo jogo de um técnico ou no fim da temporada.'}
            </p>
          </>
        )}
        {comTecnicos && proximoTrancado && (
          <div className="space-y-1 border-4 border-dashed border-borda p-3 opacity-80" aria-label="Próximo jogo (trancado)">
            <p className="flex flex-wrap items-center gap-2 font-titulo text-[20px] leading-none text-ouro">
              {rotuloDoJogo(proximoTrancado, partidas)} <Placar partida={proximoTrancado} porId={porId} destaque={clube.id} />
            </p>
            <p className="flex items-center gap-1.5 font-texto text-[14px]">
              <Lock size={14} strokeWidth={3} /> Abre quando {nomeDaSemana(situacao.rodada).replace('Seu clube folga • ', '')} fechar. A escalação, o plano, o dado e a viagem ficam aqui.
            </p>
          </div>
        )}
      </div>
    )
  } else {
    corpo = (
      <div className="space-y-2">
        <p className="flex items-center gap-2 font-texto text-[15px]">
          <Trophy size={16} className="text-ouro" /> Nesta semana não há jogos marcados.
        </p>
        <p className="font-texto text-[14px] text-apagado">A próxima fase nasce quando a anterior termina. O chaveamento está na aba Liga & Mapa.</p>
      </div>
    )
  }

  return (
    <section ref={focoJogo} className="caixa-rpg space-y-3" aria-label="Próximo jogo">
      <FaixaDoCard
        icone={CalendarDays}
        cor="verde"
        titulo={nomeDaSemana(liga.rodadaAtual)}
      />
      {corpo}
      {proximo && proximo.id !== meuJogo?.id && !esperandoAmigos && (
        <p className="flex flex-wrap items-center gap-2 font-texto text-[13px] text-apagado">
          Próximo: {rotuloDoJogo(proximo, partidas)} <Placar partida={proximo} porId={porId} destaque={clube.id} />
        </p>
      )}
      {ultimoMeu && (
        <p className="flex flex-wrap items-center gap-2 font-texto text-[13px] text-apagado">
          Último jogo ({rotuloDoJogo(ultimoMeu, partidas)}): <Placar partida={ultimoMeu} porId={porId} destaque={clube.id} />
        </p>
      )}
      {erro && <p className="font-texto text-[14px] font-bold text-perigo">{erro}</p>}
      {!naSala && sala.erro && <p className="font-texto text-[14px] font-bold text-perigo">{sala.erro}</p>}
    </section>
  )
}
