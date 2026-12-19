// Times de laboratorio para os testes e a calibracao do motor (nunca usados no jogo).
import type { Posicao } from '../../tipos/dominio'
import type { FichaAtributos } from '../atributos'
import { FORMACOES, type Formacao } from '../prancheta'
import { criarRng, hashSeed } from '../prng'
import { fichaSintetica } from './jogador'
import { TATICA_PADRAO, type Tatica } from './tatica'
import { AUXILIAR_PADRAO, type ContextoPartida, type JogadorPartida, type TimePartida } from './tipos'

const BANCO: readonly Posicao[] = ['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'MEI', 'ATA', 'ATA', 'ZAG']

export function jogadorDeTeste(id: string, posicao: Posicao, overall: number, ajuste: Partial<FichaAtributos> = {}): JogadorPartida {
  return { id, nome: `Jogador ${id}`, posicao, ficha: { ...fichaSintetica(id, posicao, overall), ...ajuste }, tracos: [], energia: 100 }
}

export interface OpcoesTimeTeste {
  tatica?: Partial<Tatica>
  controle?: 'humano' | 'ia'
  /** Soma estes pontos nos atributos de todos (ex.: { velocidade: 15 }). */
  ajuste?: Partial<Record<keyof FichaAtributos, number>>
  moral?: number
  entrosamento?: number
}

export function timeDeTeste(sigla: string, overall: number, op: OpcoesTimeTeste = {}): TimePartida {
  const tatica: Tatica = { ...TATICA_PADRAO, ...op.tatica }
  const rng = criarRng(hashSeed('time-teste', sigla))
  const ajustar = (j: JogadorPartida): JogadorPartida => {
    if (!op.ajuste) return j
    const ficha = { ...j.ficha }
    for (const [a, v] of Object.entries(op.ajuste) as [keyof FichaAtributos, number][]) ficha[a] = Math.min(99, Math.max(1, ficha[a] + v))
    return { ...j, ficha }
  }
  const titulares = FORMACOES[tatica.formacao as Formacao].map((v, i) => ajustar(jogadorDeTeste(`${sigla}${i}`, v.posicao, overall + rng.inteiro(-2, 2))))
  const reservas = BANCO.map((p, i) => ajustar(jogadorDeTeste(`${sigla}R${i}`, p, overall - 3 + rng.inteiro(-2, 2))))
  return {
    clubeId: sigla,
    nome: `Clube ${sigla}`,
    sigla,
    cor: '#c0392b',
    corSecundaria: '#ffffff',
    arquetipo: null,
    moral: op.moral ?? 70,
    entrosamento: op.entrosamento ?? 50,
    planos: [tatica],
    titulares,
    reservas,
    batedores: { capitao: null, penalti: null, falta: null, escanteio: null },
    auxiliar: AUXILIAR_PADRAO,
    controle: op.controle ?? 'ia',
  }
}

export function contextoDeTeste(seed: number, extra: Partial<ContextoPartida> = {}): ContextoPartida {
  return {
    seed,
    clima: { tempo: 'nublado', horario: 'entardecer' },
    gramado: 3,
    bonusMandante: 0.02,
    importancia: 'normal',
    naZonaDeRebaixamento: [false, false],
    decisao: null,
    ...extra,
  }
}
