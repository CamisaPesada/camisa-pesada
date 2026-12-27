// Gera e CONGELA os 43 atributos dos jogadores reais (Secao 9 do CLAUDE.md).
// Le src/dados/baseReal.json e grava src/dados/atributosReais.json.
// - Jogador que ja tem ficha no arquivo: NADA muda (atributos congelados; editar so na administracao).
// - Jogador novo na base: ganha ficha gerada.
// - Jogador que saiu da base: a ficha FICA no arquivo (as ligas que ja existem continuam com ele no
//   elenco e o motor le a ficha pelo id; sem ela o jogador viraria ficha sintetica no meio da temporada).
// Rodar (na pasta do projeto):  node --experimental-strip-types ferramentas/gerarAtributos.ts
// Para refazer TODAS as fichas da base (decisao do dono; quem saiu da base guarda a dele):  ... gerarAtributos.ts --refazer-tudo
// Para refazer so alguns jogadores (dado corrigido): ... gerarAtributos.ts --refazer=<id>,<id>

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import type { Divisao } from '../src/tipos/dominio.ts'
import { ATRIBUTOS, fichaDaLista, listaDaFicha, melhorFuncao, ovr } from '../src/lib/atributos.ts'
import { idadeEm, type BaseReal, type ClubeReal } from '../src/lib/baseReal.ts'
import type { DivisaoClube } from '../src/lib/forca.ts'
import { BALANCEAMENTO_ATRIBUTOS, gerarAtributos, ovrDaRegua, type EntradaGerador } from '../src/lib/geradorAtributos.ts'

const BASE = 'src/dados/baseReal.json'
const SAIDA = 'src/dados/atributosReais.json'

export interface FichaCongelada {
  /** Os 43 atributos na ordem de ATRIBUTOS. */
  a: number[]
  /** Nota do pe ruim (1 a 5). */
  peRuim: number
}
interface ArquivoAtributos {
  versao: 1
  ordem: string[]
  jogadores: Record<string, FichaCongelada>
}

const DIVISAO_NUMERO: Readonly<Record<Divisao, DivisaoClube>> = { A: 1, B: 2, C: 3 }

const base = JSON.parse(readFileSync(BASE, 'utf8')) as BaseReal
const refazer = process.argv.includes('--refazer-tudo')
// --refazer=<id>,<id>: refaz so a ficha desses jogadores (ex.: posicao corrigida em dados/coleta/correcoes.json)
const refazerIds = new Set(
  process.argv
    .filter((a) => a.startsWith('--refazer='))
    .flatMap((a) => a.slice('--refazer='.length).split(','))
    .filter((id) => id.length > 0),
)
// O arquivo anterior e lido mesmo com --refazer-tudo: quem saiu da base guarda a ficha (ligas antigas).
const anterior: ArquivoAtributos | null = existsSync(SAIDA) ? (JSON.parse(readFileSync(SAIDA, 'utf8')) as ArquivoAtributos) : null
if (anterior && anterior.ordem.join() !== ATRIBUTOS.join()) {
  throw new Error('A ordem dos atributos mudou: converta o arquivo antes (nunca reinterpretar numeros congelados).')
}

const clubes = new Map<string, ClubeReal>(base.clubes.map((c) => [c.id, c]))
// Forca v2: titular e reserva so contam no clube com os titulares conhecidos (9 ou mais marcados)
const titularesDoClube = new Map<string, number>()
for (const j of base.jogadores) if (j.destaque) titularesDoClube.set(j.clubeId, (titularesDoClube.get(j.clubeId) ?? 0) + 1)
const presos: string[] = []
const jogadores: Record<string, FichaCongelada> = {}
let mantidos = 0
let novos = 0
for (const j of base.jogadores) {
  const congelada = refazer || refazerIds.has(j.id) ? undefined : anterior?.jogadores[j.id]
  if (congelada) {
    jogadores[j.id] = congelada
    mantidos++
    continue
  }
  const clube = clubes.get(j.clubeId)
  if (!clube) throw new Error(`Jogador sem clube: ${j.id}`)
  const entrada: EntradaGerador = {
    id: j.id,
    posicao: j.posicao,
    idade: idadeEm(j.nascimento, base.referenciaIdade),
    caracteristicas: j.caracteristicas,
    pe: j.pe,
    alturaCm: j.alturaCm,
    destaque: j.destaque,
    estrela: j.estrela,
    titularesConhecidos: (titularesDoClube.get(clube.id) ?? 0) >= BALANCEAMENTO_ATRIBUTOS.reguaV2.minimoTitularesConhecidos,
    craqueOvr: j.craque?.ovr ?? null,
    potencial: j.potencial,
    clube: { nivel: clube.nivel, reputacao: clube.reputacao, divisao: clube.divisao ? DIVISAO_NUMERO[clube.divisao] : null, pais: clube.pais },
  }
  const ficha = gerarAtributos(entrada)
  if (j.craque) {
    const regua = ovrDaRegua(entrada)
    const r = BALANCEAMENTO_ATRIBUTOS.reguaV2
    if (j.craque.ovr > regua + r.craqueAcima || j.craque.ovr < regua - r.craqueAbaixo) presos.push(`${j.nome} (${clube.sigla}: lista ${j.craque.ovr}, regua ${regua})`)
  }
  jogadores[j.id] = { a: listaDaFicha(ficha.atributos), peRuim: ficha.peRuim }
  novos++
}
const semJogador = [...refazerIds].filter((id) => !base.jogadores.some((j) => j.id === id))
if (semJogador.length) throw new Error(`--refazer com jogador inexistente: ${semJogador.join(', ')}`)
// Quem saiu da base fica com a ficha congelada (ligas antigas), depois dos jogadores da base
const foraDaBase = anterior ? Object.keys(anterior.jogadores).filter((id) => !(id in jogadores)).sort() : []
for (const id of foraDaBase) jogadores[id] = (anterior as ArquivoAtributos).jogadores[id]

// Um jogador por linha: o arquivo fica leve e as mudancas aparecem claras no GitHub.
const linhas = Object.entries(jogadores)
  .map(([id, f]) => `${JSON.stringify(id)}:${JSON.stringify(f)}`)
  .join(',\n')
writeFileSync(SAIDA, `{"versao":1,"ordem":${JSON.stringify(ATRIBUTOS)},"jogadores":{\n${linhas}\n}}\n`)

// --- relatorio ----------------------------------------------------------------------------------
console.log(`${novos} fichas novas, ${mantidos} mantidas (congeladas), ${foraDaBase.length} de quem saiu da base (guardadas para as ligas antigas) -> ${SAIDA}`)
const comOvr = base.jogadores.map((j) => ({ j, ovr: ovr(fichaDaLista(jogadores[j.id].a), j.posicao) }))
const media = (lista: number[]): string => (lista.length ? (lista.reduce((s, x) => s + x, 0) / lista.length).toFixed(1) : '-')
for (const grupo of ['A', 'B', 'C', 'estrangeiros'] as const) {
  const daqui = comOvr.filter(({ j }) => {
    const c = clubes.get(j.clubeId)
    return grupo === 'estrangeiros' ? c?.divisao === null : c?.divisao === grupo
  })
  const ovrs = daqui.map((x) => x.ovr).sort((a, b) => b - a)
  console.log(`${grupo.padEnd(12)} jogadores ${String(daqui.length).padStart(4)}  OVR medio ${media(ovrs)}  melhor ${ovrs[0]}  pior ${ovrs[ovrs.length - 1]}`)
}
console.log(`craques presos pela regua (${presos.length}): ${presos.join('; ') || 'nenhum'}`)
console.log('Os 15 mais fortes:')
for (const { j, ovr: o } of [...comOvr].sort((a, b) => b.ovr - a.ovr || a.j.id.localeCompare(b.j.id)).slice(0, 15)) {
  const f = melhorFuncao(fichaDaLista(jogadores[j.id].a), j.posicao)
  console.log(`  ${o}  ${j.nome.padEnd(24)} ${j.posicao} ${f.funcao.padEnd(20)} ${clubes.get(j.clubeId)?.nome}`)
}
