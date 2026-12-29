// Tela 3: Sede Principal do Clube (HUD Global) com 4 abas limpas.
import { ehClubeDaLiga } from '../../lib/competicoes'
import { ArrowLeft, ClipboardList } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Carregando } from '../../componentes/Carregando'
import { PlantaoNaTela, ResenhaDaMesa } from '../../componentes/Resenha'
import { Tutor } from '../../componentes/Tutor'
import { Sininho } from '../../componentes/Sininho'
import { useSininho } from '../../contexto/useSininho'
import type { Clube, Jogador, LigaResumo, Partida } from '../../tipos/dominio'
import type { TelaDica } from '../../contexto/dicas'
import { useJogo } from '../../contexto/useJogo'
import { useDadosLiga } from '../../contexto/useDadosLiga'
import { useFichasReais } from '../../contexto/useFichasReais'
import { usePartidas } from '../../contexto/usePartidas'
import { useRodada } from '../../contexto/useRodada'
import { useTrofeus } from '../../contexto/useTrofeus'
import { usePresenca } from '../../contexto/usePresenca'
import { usePlantao, useResenha } from '../../contexto/useMesa'
import { navegar, type AbaSede } from '../../lib/rota'
import { som } from '../../lib/som'
import { posicaoNaTabela } from '../../lib/temporada/rodada'
import { AbaCopa } from './AbaCopa'
import { AbaEstadioCaixa } from './AbaEstadioCaixa'
import { AbaLigaMapa } from './AbaLigaMapa'
import { AbaMercado } from './AbaMercado'
import { AbaSedeTime } from './AbaSedeTime'
import { BarraSuperior } from './BarraSuperior'
import { BotaoGuia } from './BotaoGuia'
import { BarraDeEfeitos } from './MomentosDaSede'

const ABAS: ReadonlyArray<[AbaSede, string, TelaDica]> = [
  ['time', '1. Sede & Time', 'sede_time'],
  ['mercado', '2. Mercado', 'sede_mercado'],
  ['liga', '3. Liga & Mapa', 'sede_liga'],
  ['estadio', '4. Estádio & Caixa', 'sede_estadio'],
]

export function TelaSede({ ligaId, aba }: { ligaId: string; aba: AbaSede }) {
  const { perfil } = useJogo()
  const { liga, clubes, jogadores, carregando, erro } = useDadosLiga(ligaId)
  const clube = clubes.filter(ehClubeDaLiga).find((c) => perfil && c.donoId === perfil.id) ?? null
  // Presenca na liga enquanto o Mercado esta aberto (Sala do Mercado e "Fulano desconectou"),
  // em qualquer aba da Sede: quem esta olhando o elenco continua online
  const online = usePresenca(ligaId, liga?.status === 'mercado' || liga?.status === 'temporada')
  // Campeonato rolando: calendario e resultados ao vivo; a rodada fecha sozinha quando o ultimo
  // tecnico termina (em qualquer aba aberta), e para isso a Sede baixa as fichas dos jogadores
  const emTemporada = liga?.status === 'temporada'
  // Copa Relampago encerrada: a chave e o campeao continuam a mostra
  const fimDeTemporada = liga?.status === 'entre_temporadas' || liga?.status === 'encerrada'
  const { partidas } = usePartidas(ligaId, liga && (emTemporada || fimDeTemporada) ? liga.temporadaAtual : null)
  const { fichas } = useFichasReais(emTemporada)
  const rodada = useRodada(liga, clubes, jogadores, partidas, fichas)
  const trofeus = useTrofeus(liga)
  // Canto do Botao Guia: a aba do Mercado poe ali a sobra do caixa e o ok dos alvos (createPortal)
  const [cantoGuia, setCantoGuia] = useState<HTMLDivElement | null>(null)
  // Mesa dos amigos: Resenha ao vivo (em qualquer aba) e o Plantao dos jogos da rodada
  const resenha = useResenha(ligaId, clubes)
  const plantao = usePlantao(ligaId, clubes, jogadores, partidas, emTemporada ? liga.rodadaAtual : null)

  // Sem clube nesta liga: volta para o lobby para assumir uma vaga
  useEffect(() => {
    if (!carregando && liga && !clube) navegar({ tela: 'lobby', ligaId, aba: 'vagas' })
  }, [carregando, liga, clube, ligaId])

  if (carregando) return <Carregando texto="Abrindo a sede" />
  if (erro || !liga || !clube) {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <div className="caixa-rpg max-w-md text-center">
          <p className="mb-4 font-texto text-[16px]">{erro ?? 'Você não comanda um clube nesta liga.'}</p>
          <button type="button" className="botao-pixel" onClick={() => navegar({ tela: 'entrada' })}>
            Voltar
          </button>
        </div>
      </main>
    )
  }

  const elenco = jogadores.filter((j) => j.clubeId === clube.id)
  const livres = jogadores.filter((j) => j.clubeId === null)
  const souCriador = perfil?.id === liga.criadorId
  // Copa Relampago: sem Estadio & Caixa (nao tem obra, bilheteria nem Banco) e a aba 3 e a Copa
  const abas = liga.copa ? ABAS.filter(([id]) => id !== 'estadio').map(([id, nome, dica]): [AbaSede, string, TelaDica] => [id, id === 'liga' ? '3. Copa' : nome, dica]) : ABAS
  const dicaAtual = abas.find(([id]) => id === aba)?.[2] ?? 'sede_time'

  return (
    <div className={`min-h-screen ${resenha.podeMandar ? 'pb-44' : 'pb-28'}`}>
      <BarraSuperior
        clube={clube}
        liga={liga}
        posicao={emTemporada || fimDeTemporada ? posicaoNaTabela(clube, clubes, partidas) : null}
        sininho={<SininhoDaSede liga={liga} clube={clube} clubes={clubes} jogadores={jogadores} partidas={partidas} />}
      />
      <main className="mx-auto max-w-7xl px-3 py-5 sm:px-6">
        {(emTemporada || liga.status === 'entre_temporadas') && <BarraDeEfeitos clube={clube} elenco={elenco} liga={liga} partidas={partidas} />}
        <div className="flex flex-wrap items-end gap-1">
          <button
            type="button"
            className="botao-pixel fantasma mb-2 mr-3 !px-2 !py-1"
            onClick={() => navegar({ tela: 'lobby', ligaId, aba: 'vagas' })}
          >
            <ArrowLeft size={12} strokeWidth={3} /> Lobby
          </button>
          <nav className="abas-coladas flex flex-wrap gap-1" role="tablist" aria-label="Menu da sede">
            {abas.map(([id, nome]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={aba === id}
                className="aba-pixel"
                onClick={() => {
                  som.clique()
                  navegar({ tela: 'sede', ligaId, aba: id })
                }}
              >
                {nome}
              </button>
            ))}
          </nav>
          {/* Prancheta ao lado das abas (pedido do dono em 2026-12-29): abre a tela da Prancheta Tatica */}
          {clube.forjaConcluida && liga.status !== 'lobby' && (
            <div className="abas-coladas flex">
              <button
                type="button"
                className="aba-pixel flex items-center gap-1"
                onClick={() => {
                  som.clique()
                  navegar({ tela: 'prancheta', ligaId })
                }}
                title="Prancheta Tática: escalação, planos A/B/C, batedores e Auxiliar"
              >
                <ClipboardList size={14} strokeWidth={3} aria-hidden /> Prancheta
              </button>
            </div>
          )}
        </div>
        <div className="border-4 border-sombra bg-noite-2/60 p-3 sm:p-5">
          {aba === 'time' && <AbaSedeTime clube={clube} liga={liga} clubes={clubes} elenco={elenco} livres={livres} jogadores={jogadores} fichas={fichas} partidas={partidas} rodada={rodada} souCriador={souCriador} trofeus={trofeus} online={online} />}
          {aba === 'mercado' && <AbaMercado clube={clube} liga={liga} clubes={clubes} jogadores={jogadores} elenco={elenco} online={online} cantoGuia={cantoGuia} />}
          {aba === 'liga' && (liga.copa ? <AbaCopa clube={clube} liga={liga} clubes={clubes} partidas={partidas} /> : <AbaLigaMapa clube={clube} liga={liga} clubes={clubes} partidas={partidas} trofeus={trofeus} />)}
          {aba === 'estadio' && !liga.copa && <AbaEstadioCaixa clube={clube} liga={liga} elenco={elenco} />}
        </div>
      </main>
      <div className="fixed bottom-4 right-4 z-30 flex items-center gap-2">
        <div ref={setCantoGuia} className="contents" />
        <BotaoGuia liga={liga} clube={clube} souCriador={souCriador} elenco={elenco} abaAtual={aba} partidas={partidas} />
      </div>
      {/* No celular, a aba Mercado tem o botao "Meu time" no mesmo canto: a Resenha sobe */}
      <ResenhaDaMesa resenha={resenha} className={aba === 'mercado' ? 'bottom-40 right-4 lg:bottom-24' : 'bottom-24 right-4'} />
      <PlantaoNaTela noticia={plantao} />
      <Tutor tela={dicaAtual} />
    </div>
  )
}

/** Sininho na barra da Sede (componente proprio: o hook so roda com o clube carregado). */
function SininhoDaSede({ liga, clube, clubes, jogadores, partidas }: { liga: LigaResumo; clube: Clube; clubes: readonly Clube[]; jogadores: readonly Jogador[]; partidas: readonly Partida[] }) {
  const sininho = useSininho(liga, clube, clubes, jogadores, partidas)
  if (liga.status !== 'temporada' && liga.status !== 'entre_temporadas') return null
  return <Sininho ligaId={liga.id} sininho={sininho} />
}
