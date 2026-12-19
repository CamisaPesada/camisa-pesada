// Monta e CONGELA o lado de campo de cada jogador real (Esquerda, Direita ou os dois).
// Le src/dados/baseReal.json, dados/coleta/lados_artigos.json (coletar_lados.py) e
// dados/coleta/elencos_brasileiros.json (codigos LD/LE) e grava src/dados/ladosReais.json.
// Ordem das fontes: ficha do artigo > abertura do artigo > codigo do elenco > palpite pelo pe (estimado).
// Rodar (na pasta do projeto):  node --experimental-strip-types ferramentas/montarLadosReais.ts

import { readFileSync, writeFileSync } from 'node:fs'
import { slug, type BaseReal } from '../src/lib/baseReal.ts'
import {
  codigoDoLado,
  ladoDoArtigo,
  ladoDoCodigoDeElenco,
  ladoEstimadoPeloPe,
  type ArquivoLados,
  type CodigoLado,
  type LadoNatural,
} from '../src/lib/ladoNatural.ts'

const BASE = 'src/dados/baseReal.json'
const ARTIGOS = 'dados/coleta/lados_artigos.json'
const ELENCOS = 'dados/coleta/elencos_brasileiros.json'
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
const artigos = JSON.parse(readFileSync(ARTIGOS, 'utf8')) as Record<'pt' | 'es', Record<string, TextoDoArtigo>>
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
    if (texto) lado = ladoDoArtigo(texto.posicao, texto.abertura)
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
  const palpite = ladoEstimadoPeloPe(j.pe, j.posicao)
  if (palpite) {
    jogadores[j.id] = codigoDoLado(palpite, true)
    contagem.estimado++
  } else contagem.semLado++
}

const arquivo: ArquivoLados = {
  versao: 1,
  legenda:
    'Lado de campo: E esquerda, D direita, ED os dois. Maiusculas: dito pela fonte (artigo da Wikipedia pt/es, CC BY-SA 4.0, ou codigo LD/LE do elenco). Minusculas: estimado pelo pe preferido real. Goleiros e jogadores sem pe conhecido ficam fora.',
  jogadores,
}
writeFileSync(SAIDA, JSON.stringify(arquivo) + '\n')
console.log(`Lados gravados em ${SAIDA}:`, contagem)
