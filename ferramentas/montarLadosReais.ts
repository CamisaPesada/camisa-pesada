// Monta e CONGELA o lado de campo de cada jogador real (Esquerda, Direita ou os dois).
// Le src/dados/baseReal.json, dados/coleta/lados_artigos.json (coletar_lados.py),
// dados/coleta/elencos_brasileiros.json (codigos LD/LE) e src/dados/atributosReais.json (funcao)
// e grava src/dados/ladosReais.json (quem saiu da base guarda o lado: as ligas antigas ainda o tem).
// Ordem das fontes: ficha do artigo pt/es > ficha em ingles > abertura pt/es > abertura em ingles >
// codigo do elenco > palpite pelo pe (estimado; so laterais e pontas, quem joga pelo meio fica sem lado).
// Rodar (na pasta do projeto):  node --experimental-strip-types ferramentas/montarLadosReais.ts

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fichaDaLista, melhorFuncao } from '../src/lib/atributos.ts'
import { slug, type BaseReal } from '../src/lib/baseReal.ts'
import {
  codigoDoLado,
  ladoDoTexto,
  ladoDoCodigoDeElenco,
  ladoEstimadoPeloPe,
  type ArquivoLados,
  type CodigoLado,
  type LadoNatural,
} from '../src/lib/ladoNatural.ts'

const BASE = 'src/dados/baseReal.json'
const ARTIGOS = 'dados/coleta/lados_artigos.json'
const ELENCOS = 'dados/coleta/elencos_brasileiros.json'
const ATRIBUTOS = 'src/dados/atributosReais.json'
const SAIDA = 'src/dados/ladosReais.json'

interface TextoDoArtigo {
  posicao: string
  abertura: string
}
interface ElencoColetado {
  clube: string
  jogadores: { pos: string; nome: string; artigo: string | null }[]
}

const base = JSON.parse(readFileSync(BASE, 'utf8')) as BaseReal
const artigos = JSON.parse(readFileSync(ARTIGOS, 'utf8')) as Record<'pt' | 'es' | 'en', Record<string, TextoDoArtigo>>
const fichas = (JSON.parse(readFileSync(ATRIBUTOS, 'utf8')) as { jogadores: Record<string, { a: number[] }> }).jogadores
const elencos = JSON.parse(readFileSync(ELENCOS, 'utf8')) as ElencoColetado[]

// Codigo LD/LE do elenco da Wikipedia, pelo id que o montador da base da ao jogador (clube-nome)
const peloElenco = new Map<string, LadoNatural>()
for (const c of elencos) {
  for (const j of c.jogadores) {
    const lado = ladoDoCodigoDeElenco(j.pos)
    if (lado) peloElenco.set(`${slug(c.clube)}-${slug(j.nome)}`, lado)
  }
}

const jogadores: Record<string, CodigoLado> = {}
const contagem = { artigo: 0, elenco: 0, estimado: 0, semLado: 0 }
for (const j of base.jogadores) {
  let lado: LadoNatural | null = null
  if (j.artigo && j.posicao !== 'GOL') {
    const preferida = j.fonte === 'wikipedia-pt' ? 'pt' : 'es'
    const texto = artigos[preferida][j.artigo] ?? artigos[preferida === 'pt' ? 'es' : 'pt'][j.artigo]
    const ingles = artigos.en[j.artigo]
    lado =
      ladoDoTexto(texto?.posicao ?? '') ??
      ladoDoTexto(ingles?.posicao ?? '') ??
      ladoDoTexto(texto?.abertura ?? '') ??
      ladoDoTexto(ingles?.abertura ?? '')
  }
  if (lado) contagem.artigo++
  else if (j.posicao !== 'GOL') {
    lado = peloElenco.get(j.id) ?? null
    if (lado) contagem.elenco++
  }
  if (lado) {
    jogadores[j.id] = codigoDoLado(lado, false)
    continue
  }
  const ficha = fichas[j.id]
  const funcao = ficha ? melhorFuncao(fichaDaLista(ficha.a), j.posicao).funcao : 'centroavante'
  const palpite = ladoEstimadoPeloPe(j.pe, j.posicao, funcao)
  if (palpite) {
    jogadores[j.id] = codigoDoLado(palpite, true)
    contagem.estimado++
  } else contagem.semLado++
}

// Quem saiu da base guarda o lado (as ligas que ja existem continuam com ele no elenco)
const naBase = new Set(base.jogadores.map((j) => j.id))
const anterior = existsSync(SAIDA) ? (JSON.parse(readFileSync(SAIDA, 'utf8')) as ArquivoLados).jogadores : {}
for (const [id, codigo] of Object.entries(anterior).sort(([a], [b]) => a.localeCompare(b))) if (!naBase.has(id)) jogadores[id] = codigo

const arquivo: ArquivoLados = {
  versao: 1,
  legenda:
    'Lado de campo: E esquerda, D direita, ED os dois. Maiusculas: dito pela fonte (artigo da Wikipedia pt/es/en, CC BY-SA 4.0, ou codigo LD/LE do elenco). Minusculas: estimado pelo pe preferido real, so para laterais e pontas. Goleiros, quem joga pelo meio sem lado na fonte e jogadores sem pe conhecido ficam fora.',
  jogadores,
}
writeFileSync(SAIDA, JSON.stringify(arquivo) + '\n')
console.log(`Lados gravados em ${SAIDA}:`, contagem)
