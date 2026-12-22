// Quadro "O que decidiu o jogo" (Pos-jogo): transforma os fatores medidos pelo motor em linhas para a tela.
import { FATORES_DO_JOGO, type FatorDoJogo, type FatoresDoJogo, type Lado } from './tipos'

export const NOME_FATOR: Readonly<Record<FatorDoJogo, string>> = {
  elenco: 'Elenco em campo',
  mando: 'Mando de campo',
  moral: 'Moral, entrosamento e preleção',
  plano: 'Plano treinado e encaixe',
  counter: 'Duelo tático (counter)',
  cartas: 'Cartas de grito',
  rituais: 'Rituais',
  trocas: 'Trocas de plano no jogo',
}

export const DICA_FATOR: Readonly<Record<FatorDoJogo, string>> = {
  elenco: 'Força média dos 11 nas vagas em que jogaram (expulsão conta como vaga vazia).',
  mando: 'Bônus de quem joga em casa (some no apagão para quem esfriou).',
  moral: 'Moral do elenco, entrosamento e o efeito da preleção no 2º tempo.',
  plano: 'Quanto o time treinou o plano (estilo da casa) e o encaixe com a formação.',
  counter: 'Pedra, papel e tesoura: o seu plano contra o plano do rival nos duelos do ataque.',
  cartas: 'Blitz, Chuveirinho e Anular Craque enquanto estavam valendo.',
  rituais: 'Bicho Dobrado e Caldeirão Lotado.',
  trocas: 'Time se reorganizando depois de mudar o plano com a bola rolando.',
}

/** Fatores que dependem das escolhas do tecnico (o resto e elenco e mando). */
export const FATORES_DO_TECNICO: readonly FatorDoJogo[] = ['moral', 'plano', 'counter', 'cartas', 'rituais', 'trocas']

export interface LinhaFator {
  fator: FatorDoJogo
  meu: number
  rival: number
  /** Meu menos o do rival (positivo = vantagem minha). */
  saldo: number
}

export interface QuadroDecisivo {
  linhas: LinhaFator[]
  /** Fator com o maior saldo (a favor ou contra). */
  maisPesou: LinhaFator | null
  /** Saldo somado das escolhas do tecnico. */
  saldoTecnico: number
}

const umaCasa = (n: number) => Math.round(n * 10) / 10

/** Linhas do quadro, da maior diferenca para a menor; some com o que nao pesou para ninguem. */
export function montarQuadroDecisivo(fatores: readonly [FatoresDoJogo, FatoresDoJogo], lado: Lado): QuadroDecisivo {
  const meu = fatores[lado]
  const rival = fatores[lado === 0 ? 1 : 0]
  const linhas = FATORES_DO_JOGO.map((fator) => ({ fator, meu: meu[fator], rival: rival[fator], saldo: umaCasa(meu[fator] - rival[fator]) }))
    .filter((l) => l.meu !== 0 || l.rival !== 0)
    .sort((a, b) => Math.abs(b.saldo) - Math.abs(a.saldo) || FATORES_DO_JOGO.indexOf(a.fator) - FATORES_DO_JOGO.indexOf(b.fator))
  const maisPesou = linhas[0] && linhas[0].saldo !== 0 ? linhas[0] : null
  const saldoTecnico = umaCasa(linhas.filter((l) => FATORES_DO_TECNICO.includes(l.fator)).reduce((s, l) => s + l.saldo, 0))
  return { linhas, maisPesou, saldoTecnico }
}

/** "+2,1", "-0,5" ou "0,0". */
export function formatarSaldo(n: number): string {
  const v = umaCasa(n)
  const texto = Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  return v > 0 ? `+${texto}` : v < 0 ? `−${texto}` : texto
}
