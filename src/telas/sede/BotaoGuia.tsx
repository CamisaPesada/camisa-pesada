// Botao Guia Pulsante (canto inferior direito, posicionado pela TelaSede): mostra a proxima acao obrigatoria.
import { ChevronRight } from 'lucide-react'
import { navegar, type AbaSede } from '../../lib/rota'
import { som } from '../../lib/som'
import type { Clube, Jogador, LigaResumo, Partida } from '../../tipos/dominio'
import { ELENCO_MINIMO } from '../../lib/economia'
import { usePulso } from '../../contexto/usePulso'

interface Props {
  liga: LigaResumo
  clube: Clube
  souCriador: boolean
  elenco: Jogador[]
  abaAtual: AbaSede
  partidas: readonly Partida[]
}

interface Acao {
  texto: string
  executar: () => void
}

function proximaAcao({ liga, clube, souCriador, elenco, abaAtual, partidas }: Props): Acao {
  // Antes de tudo, o clube precisa nascer: escudo, cores e estadio na Forja do Clube
  if (!clube.forjaConcluida) {
    return { texto: 'Forjar o Clube', executar: () => navegar({ tela: 'forja', ligaId: liga.id, clubeId: clube.id }) }
  }
  if (liga.status === 'lobby') {
    if (souCriador && liga.totalJogadores === 0) {
      return { texto: 'Importar Jogadores', executar: () => navegar({ tela: 'lobby', ligaId: liga.id, aba: 'jogadores' }) }
    }
    // O criador da a largada do Mercado Inicial no Lobby (LargadaMercado)
    if (souCriador && abaAtual === 'mercado') {
      return { texto: 'Abrir o Mercado', executar: () => navegar({ tela: 'lobby', ligaId: liga.id, aba: 'vagas' }) }
    }
    if (abaAtual !== 'mercado' && liga.totalJogadores > 0) {
      return { texto: 'Estudar o Mercado', executar: () => navegar({ tela: 'sede', ligaId: liga.id, aba: 'mercado' }) }
    }
    return { texto: 'Ver Lobby da Liga', executar: () => navegar({ tela: 'lobby', ligaId: liga.id, aba: 'vagas' }) }
  }
  // Campeonato: o jogo do clube na rodada atual vem antes de tudo (enquanto nao terminou)
  const meuJogo = liga.status === 'temporada'
    ? partidas.find((p) => p.rodada === liga.rodadaAtual && p.status !== 'encerrada' && (p.mandanteId === clube.id || p.visitanteId === clube.id))
    : undefined
  if (meuJogo) {
    if (abaAtual !== 'time') return { texto: 'Jogar Rodada', executar: () => navegar({ tela: 'sede', ligaId: liga.id, aba: 'time' }) }
    return { texto: 'Jogar Rodada', executar: () => navegar({ tela: 'jogo', ligaId: liga.id, partidaId: meuJogo.id }) }
  }
  // Fim da temporada: aposentadorias, "Estou pronto" e a virada ficam no card da Sede
  if (liga.status === 'entre_temporadas') {
    if (abaAtual !== 'time') return { texto: 'Fim de Temporada', executar: () => navegar({ tela: 'sede', ligaId: liga.id, aba: 'time' }) }
    return { texto: 'Ver Chaveamento', executar: () => navegar({ tela: 'sede', ligaId: liga.id, aba: 'liga' }) }
  }
  // Copa Relampago terminada: o campeao e a chave ficam na aba da Copa
  if (liga.status === 'encerrada') {
    if (abaAtual === 'liga') return { texto: 'Minhas Ligas', executar: () => navegar({ tela: 'entrada' }) }
    return { texto: 'Ver o Campeão', executar: () => navegar({ tela: 'sede', ligaId: liga.id, aba: 'liga' }) }
  }
  if (liga.status === 'mercado' || elenco.length < ELENCO_MINIMO) {
    if (abaAtual === 'mercado') return { texto: 'Ver meu Elenco', executar: () => navegar({ tela: 'sede', ligaId: liga.id, aba: 'time' }) }
    return { texto: 'Ir para o Mercado', executar: () => navegar({ tela: 'sede', ligaId: liga.id, aba: 'mercado' }) }
  }
  if (abaAtual === 'liga' && liga.status === 'temporada') return { texto: 'Ver Próximo Jogo', executar: () => navegar({ tela: 'sede', ligaId: liga.id, aba: 'time' }) }
  return { texto: liga.copa ? 'Ver a Copa' : 'Ver Tabela', executar: () => navegar({ tela: 'sede', ligaId: liga.id, aba: 'liga' }) }
}

export function BotaoGuia(props: Props) {
  const acao = proximaAcao(props)
  // Pulsa so na primeira vez de cada proximo passo nesta liga (menos cansaco visual)
  const pulso = usePulso(props.liga.id, `guia:${acao.texto}`)
  // "Jogar Rodada" para de pulsar depois do 1o jogo do clube, entre pelo botao ou pelo card da rodada
  // (pedido do dono em 2026-12-28: "na primeira vez tudo bem, mas depois da primeira vez nao precisa")
  const jaJogou = props.partidas.some((p) => p.status === 'encerrada' && (p.mandanteId === props.clube.id || p.visitanteId === props.clube.id))
  const classePulso = acao.texto === 'Jogar Rodada' && jaJogou ? '' : pulso.classe
  // No Mercado o botao fica menor para nao cobrir a vitrine e a Prancheta
  const tamanho = props.abaAtual === 'mercado' ? '!px-3 !py-2 !text-[14px]' : 'grande !text-[15px] sm:!text-[19px]'
  return (
    <button
      type="button"
      className={`botao-pixel ${tamanho} ${classePulso}`}
      onClick={() => {
        som.confirmar()
        pulso.usar()
        acao.executar()
      }}
    >
      {acao.texto} <ChevronRight size={props.abaAtual === 'mercado' ? 16 : 20} strokeWidth={4} />
    </button>
  )
}
