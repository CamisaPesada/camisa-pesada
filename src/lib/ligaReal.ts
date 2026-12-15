// Passo 5 (Secao 9 do CLAUDE.md): a liga nasce com os 64 clubes brasileiros REAIS (Series A, B e C
// da temporada) e os seus elencos reais. Regras puras: a mesma base gera a mesma liga em qualquer
// navegador (nada de sorteio fora de criarRng; os atributos sao os congelados do arquivo).
//  * vaga 1 = clube mais forte da divisao; na Serie C, os tecnicos humanos entram no lugar do
//    clube real mais fraco ainda geridos pela IA (proximoClubeASair);
//  * OVR = forca na melhor funcao, calculada dos atributos (nunca gravada no arquivo de dados);
//  * potencial e Tracos RPG saem dos atributos OCULTOS da ficha (iguais em todas as ligas).
import type { Clube, NivelEstadio, NovoClube, NovoJogador, TracoRPG } from '../tipos/dominio'
import { fichaDaLista, type FichaAtributos } from './atributos'
import { escudoDoClubeReal, uniformeDoClubeReal, type BancoMontado, type LinhaJogador } from './bancoDeDados'
import { niveisDoClubeReal } from './estadio/clubesReais'
import { DIVISOES } from './divisoes'
import { precoBasePorOvr, salarioPorRodada } from './economia'
import { criarRng, hashSeed } from './prng'
import { sortearUniformeReserva } from './uniforme'

/** Clube real pronto para a liga (o id da base real liga o clube aos seus jogadores). */
export interface NovoClubeReal extends NovoClube {
  realId: string
  /** Niveis do estadio real (gravados pela funcao definir_estadios_reais do banco). */
  estadio: NivelEstadio
  /** Forca do time titular (media dos 11 melhores OVR): decide quem sai quando um amigo entra. */
  forcaReal: number
}

/** Jogador real pronto para a liga, ainda sem o id do clube no banco (vem de clubeReal). */
export interface NovoJogadorReal extends NovoJogador {
  realId: string
  /** Id do clube na base real (ex.: 'flamengo'). */
  clubeReal: string
}

export interface LigaRealMontada {
  clubes: NovoClubeReal[]
  jogadores: NovoJogadorReal[]
}

/** Faixas aceitas pelo banco (constraints de jogadores no supabase_schema.sql). */
export const LIMITES_JOGADOR_NO_BANCO = { overallMin: 40, overallMax: 99, idadeMin: 15, idadeMax: 45 } as const

/**
 * Tracos RPG pelos atributos ocultos (cerca de 10% dos jogadores brasileiros em cada um, medido na
 * base de 2026). Ordem = prioridade; no maximo TRACOS_MAXIMOS por jogador.
 */
export const TRACOS_PELOS_ATRIBUTOS: ReadonlyArray<{ traco: TracoRPG; atributo: keyof FichaAtributos; regra: 'minimo' | 'maximo'; valor: number }> = [
  { traco: 'copero', atributo: 'jogosGrandes', regra: 'minimo', valor: 65 },
  { traco: 'lider', atributo: 'lideranca', regra: 'minimo', valor: 57 },
  { traco: 'irregular', atributo: 'regularidade', regra: 'maximo', valor: 41 },
  { traco: 'canela_vidro', atributo: 'propensaoALesao', regra: 'minimo', valor: 53 },
]
export const TRACOS_MAXIMOS = 2

/** Ano de fundacao desconhecido (clubes reais): a tela nao mostra "Fundado em". */
export const FUNDACAO_DESCONHECIDA = 0

function limitar(valor: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, valor))
}

export function tracosPelosAtributos(ficha: Pick<FichaAtributos, 'jogosGrandes' | 'lideranca' | 'regularidade' | 'propensaoALesao'>): TracoRPG[] {
  const tracos: TracoRPG[] = []
  for (const t of TRACOS_PELOS_ATRIBUTOS) {
    const v = ficha[t.atributo as 'jogosGrandes']
    if (t.regra === 'minimo' ? v >= t.valor : v <= t.valor) tracos.push(t.traco)
    if (tracos.length === TRACOS_MAXIMOS) break
  }
  return tracos
}

/** Jogador da liga a partir da linha do Banco de Dados (OVR, idade e valor ja calculados). */
export function jogadorDaLiga(linha: LinhaJogador, ficha: FichaAtributos): NovoJogadorReal {
  const { overallMin, overallMax, idadeMin, idadeMax } = LIMITES_JOGADOR_NO_BANCO
  const overall = limitar(linha.ovr, overallMin, overallMax)
  const precoBase = precoBasePorOvr(overall)
  return {
    realId: linha.jogador.id,
    clubeReal: linha.jogador.clubeId,
    nome: linha.jogador.nome,
    posicao: linha.jogador.posicao,
    overall,
    potencial: limitar(Math.max(ficha.potencial, overall), overall, overallMax),
    idade: limitar(linha.idade, idadeMin, idadeMax),
    tracos: tracosPelosAtributos(ficha),
    precoBase,
    salario: salarioPorRodada(precoBase),
    valorMercado: precoBase,
    origem: 'real',
  }
}

/** Os 64 clubes brasileiros (vaga 1 = mais forte de cada divisao) e os seus jogadores. */
export function montarLigaReal(banco: BancoMontado): LigaRealMontada {
  const clubes: NovoClubeReal[] = []
  const jogadores: NovoJogadorReal[] = []
  for (const divisao of DIVISOES) {
    const daDivisao = banco.clubesDoGrupo[divisao]
    daDivisao.forEach((c, i) => {
      if (!c.uf || !c.sede) throw new Error(`Clube brasileiro sem UF ou cidade-sede: ${c.nome}`)
      const titular = uniformeDoClubeReal(c)
      clubes.push({
        realId: c.id,
        forcaReal: banco.forca(c.id),
        divisao,
        vaga: i + 1,
        nome: c.nome,
        sigla: c.sigla,
        estado: c.uf,
        cidade: c.sede.cidade,
        lat: c.sede.lat,
        lng: c.sede.lng,
        fundacao: FUNDACAO_DESCONHECIDA,
        lema: '',
        nomeEstadio: c.estadio?.nome ?? `Estádio do ${c.nome}`,
        estadio: niveisDoClubeReal({ id: c.id, divisao, posicao: i, total: daDivisao.length, capacidade: c.estadio?.capacidade }),
        escudo: escudoDoClubeReal(c),
        uniformeTitular: titular,
        uniformeReserva: sortearUniformeReserva(criarRng(hashSeed('reserva-real', c.id)), titular),
      })
      for (const linha of banco.elenco(c.id)) {
        const registro = banco.atributos.jogadores[linha.jogador.id]
        jogadores.push(jogadorDaLiga(linha, fichaDaLista(registro.a)))
      }
    })
  }
  return { clubes, jogadores }
}

/**
 * Clube real da Serie C que sai quando o proximo amigo entra: o mais fraco ainda gerido pela IA
 * (empate: a maior vaga). null quando nao sobra clube real (liga ficticia ou todas as vagas tomadas).
 * A mesma regra e conferida no banco (assumir_vaga no supabase_schema.sql).
 */
export function proximoClubeASair<T extends Pick<Clube, 'divisao' | 'vaga' | 'donoId' | 'realId' | 'forcaReal'>>(
  clubes: readonly T[],
): T | null {
  let escolhido: T | null = null
  for (const c of clubes) {
    if (c.divisao !== 'C' || c.donoId !== null || c.realId === null) continue
    const forca = c.forcaReal ?? 0
    const forcaEscolhido = escolhido?.forcaReal ?? 0
    if (!escolhido || forca < forcaEscolhido || (forca === forcaEscolhido && c.vaga > escolhido.vaga)) escolhido = c
  }
  return escolhido
}
