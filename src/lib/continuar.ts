// Cartao "Continuar" da pagina inicial (prototipo, aguarda aprovacao do dono): o que o tecnico
// precisa saber da liga antes de entrar, tirado dos clubes e das partidas que o jogo ja tem.
import type { Clube, LigaResumo, Partida } from '../tipos/dominio'
import { rotuloDoJogo } from './temporada/fases'

export interface ProximoJogo {
  adversario: Clube
  emCasa: boolean
  rotulo: string
}

export interface ResumoContinuar {
  /** Clube do tecnico na liga (null: ainda nao escolheu a vaga no Lobby). */
  clube: Clube | null
  proximo: ProximoJogo | null
  /** O jogo do tecnico na rodada que esta aberta ainda nao foi jogado. */
  suaVez: boolean
  /** Frase curta do que fazer agora. */
  chamada: string
}

export function resumoParaContinuar(liga: LigaResumo, clubes: readonly Clube[], partidas: readonly Partida[], perfilId: string): ResumoContinuar {
  const clube = clubes.find((c) => c.donoId === perfilId) ?? null
  if (!clube) return { clube, proximo: null, suaVez: false, chamada: liga.status === 'lobby' ? 'Escolha a sua vaga no Lobby' : 'Você ainda não tem clube nesta liga' }
  if (liga.status === 'lobby') return { clube, proximo: null, suaVez: false, chamada: 'Lobby aberto: esperando a galera' }
  if (liga.status === 'mercado') return { clube, proximo: null, suaVez: true, chamada: 'Mercado Inicial aberto: monte o elenco' }
  if (liga.status === 'entre_temporadas') return { clube, proximo: null, suaVez: false, chamada: 'Fim de temporada: prepare a próxima' }
  if (liga.status === 'encerrada') return { clube, proximo: null, suaVez: false, chamada: 'Liga encerrada' }

  const meus = partidas
    .filter((p) => p.status !== 'encerrada' && (p.mandanteId === clube.id || p.visitanteId === clube.id))
    .sort((a, b) => a.rodada - b.rodada)
  const jogo = meus[0]
  if (!jogo) return { clube, proximo: null, suaVez: false, chamada: 'Sem jogo marcado agora' }
  const emCasa = jogo.mandanteId === clube.id
  const adversario = clubes.find((c) => c.id === (emCasa ? jogo.visitanteId : jogo.mandanteId))
  const suaVez = jogo.rodada <= liga.rodadaAtual
  return {
    clube,
    proximo: adversario ? { adversario, emCasa, rotulo: rotuloDoJogo(jogo, partidas) } : null,
    suaVez,
    chamada: suaVez ? 'Sua vez de jogar' : 'Esperando a rodada abrir',
  }
}
