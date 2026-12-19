// Botao Guia Pulsante (canto inferior direito): mostra a proxima acao obrigatoria.
import { ChevronRight } from 'lucide-react'
import { navegar, type AbaSede } from '../../lib/rota'
import { som } from '../../lib/som'
import type { Clube, Jogador, LigaResumo } from '../../tipos/dominio'
import { ELENCO_MINIMO } from '../../lib/economia'
import { usePulso } from '../../contexto/usePulso'

interface Props {
  liga: LigaResumo
  clube: Clube
  souCriador: boolean
  elenco: Jogador[]
  abaAtual: AbaSede
}

interface Acao {
  texto: string
  executar: () => void
}

function proximaAcao({ liga, clube, souCriador, elenco, abaAtual }: Props): Acao {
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
  if (liga.status === 'mercado' || elenco.length < ELENCO_MINIMO) {
    if (abaAtual === 'mercado') return { texto: 'Ver meu Elenco', executar: () => navegar({ tela: 'sede', ligaId: liga.id, aba: 'time' }) }
    return { texto: 'Ir para o Mercado', executar: () => navegar({ tela: 'sede', ligaId: liga.id, aba: 'mercado' }) }
  }
  return { texto: 'Ver Tabela', executar: () => navegar({ tela: 'sede', ligaId: liga.id, aba: 'liga' }) }
}

export function BotaoGuia(props: Props) {
  const acao = proximaAcao(props)
  // Pulsa so na primeira vez de cada proximo passo nesta liga (menos cansaco visual)
  const pulso = usePulso(props.liga.id, `guia:${acao.texto}`)
  return (
    <button
      type="button"
      className={`botao-pixel grande ${pulso.classe} fixed bottom-4 right-4 z-30 !text-[15px] sm:!text-[19px]`}
      onClick={() => {
        som.confirmar()
        pulso.usar()
        acao.executar()
      }}
    >
      {acao.texto} <ChevronRight size={20} strokeWidth={4} />
    </button>
  )
}
