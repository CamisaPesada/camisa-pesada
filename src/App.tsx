// Raiz do jogo: escolhe a tela pela rota (#/...) e exibe camadas globais
// (avisos, Manual do Cartola e faixa do modo local de teste).
import { RodapeMarca } from './componentes/Marca'
import { Avisos } from './componentes/Avisos'
import { Carregando } from './componentes/Carregando'
import { ManualCartola } from './componentes/ManualCartola'
import { JogoProvider } from './contexto/JogoContexto'
import { useJogo } from './contexto/useJogo'
import { useRota } from './lib/rota'
import { TelaBancoDeDados } from './telas/banco/TelaBancoDeDados'
import { TelaEntrada } from './telas/TelaEntrada'
import { TelaForja } from './telas/forja/TelaForja'
import { TelaLobby } from './telas/TelaLobby'
import { TelaAmistoso } from './telas/partida/TelaAmistoso'
import { TelaJogo } from './telas/partida/TelaJogo'
import { TelaPrancheta } from './telas/partida/TelaPrancheta'
import { TelaSede } from './telas/sede/TelaSede'

function FaixaModoLocal() {
  const { repo } = useJogo()
  if (repo.modo !== 'local') return null
  return (
    <div className="border-b-4 border-sombra bg-ouro-vivo px-3 py-1 text-center font-texto text-[13px] text-sombra">
      MODO LOCAL DE TESTE (sem Supabase): dados só neste navegador. Cada aba = um amigo. Preencha o .env para jogar online.
    </div>
  )
}

function Roteador() {
  const rota = useRota()
  const { perfil, carregandoSessao } = useJogo()

  // Banco de Dados: so dados publicos dos clubes reais, abre mesmo sem login
  if (rota.tela === 'banco') return <TelaBancoDeDados key="banco" clubeId={rota.clubeId} jogadorId={rota.jogadorId} />
  if (carregandoSessao) return <Carregando texto="Conectando" />
  // Lobby, Forja e Sede exigem login. A URL e mantida: depois do login o tecnico
  // cai direto na liga do link que recebeu do amigo.
  if (!perfil) return <TelaEntrada />
  switch (rota.tela) {
    case 'entrada':
      return <TelaEntrada />
    case 'convite':
      return <TelaEntrada convite={rota.codigo} />
    case 'lobby':
      return <TelaLobby key={rota.ligaId} ligaId={rota.ligaId} aba={rota.aba} />
    case 'forja':
      return <TelaForja key={`${rota.ligaId}/${rota.clubeId}`} ligaId={rota.ligaId} clubeId={rota.clubeId} />
    case 'sede':
      return <TelaSede key={rota.ligaId} ligaId={rota.ligaId} aba={rota.aba} />
    case 'prancheta':
      return <TelaPrancheta key={rota.ligaId} ligaId={rota.ligaId} />
    case 'amistoso':
      return (
        <TelaAmistoso
          key={`${rota.ligaId}/${rota.rivalId}/${rota.seed}/${rota.mando}/${rota.soPenaltis}`}
          ligaId={rota.ligaId}
          rivalId={rota.rivalId}
          seed={rota.seed}
          mando={rota.mando}
          soPenaltis={rota.soPenaltis}
        />
      )
    case 'jogo':
      return <TelaJogo key={`${rota.ligaId}/${rota.partidaId}`} ligaId={rota.ligaId} partidaId={rota.partidaId} />
  }
}

export default function App() {
  return (
    <JogoProvider>
      <FaixaModoLocal />
      <Roteador />
      <RodapeMarca />
      <ManualCartola />
      <Avisos />
    </JogoProvider>
  )
}
