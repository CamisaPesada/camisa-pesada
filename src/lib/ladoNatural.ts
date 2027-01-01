// Lado de campo em que o jogador real joga naturalmente: Esquerda (E), Direita (D) ou os dois (E/D).
// O lado vem do que a fonte diz da POSICAO (ficha ou abertura do artigo da Wikipedia, codigos LD/LE
// dos elencos), nunca do pe: "lateral-esquerdo", "extremo derecho", "pela direita". Quando nenhuma
// fonte fala do lado, o pe preferido real vira um palpite marcado como estimado (canhoto -> E).
// O montador (ferramentas/montarLadosReais.ts) congela o resultado em src/dados/ladosReais.json.
// Importado por ferramenta do node: imports relativos com extensao .ts.
import type { Posicao } from '../tipos/dominio.ts'
import type { Funcao } from './atributos.ts'
import type { Pe } from './baseReal.ts'

export type LadoNatural = 'E' | 'D' | 'ED'

export interface LadoDoJogador {
  lado: LadoNatural
  /** true = palpite pelo pe (nenhuma fonte disse o lado). */
  estimado: boolean
}

/** Codigo gravado no arquivo: maiusculas = fonte; minusculas = estimado pelo pe. */
export type CodigoLado = 'E' | 'D' | 'ED' | 'e' | 'd' | 'ed'

export interface ArquivoLados {
  versao: 1
  legenda: string
  jogadores: Record<string, CodigoLado>
}

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/<[^>]*>|\[\[|\]\]|[|#_{}()'"]/g, ' ')
    .replace(/\s+/g, ' ')
}

// Palavra de posicao seguida do lado ("lateral-esquerdo", "extremo derecho", "volante izquierdo").
// Pe, perna e perfil NAO entram: "pie izquierdo" e "pe esquerdo" falam do pe, nao do lado.
const FUNCOES =
  'lateral|laterais|ponta|ponteiro|extremo|ala|carrilero|carrileiro|volante|interior|meia|meio-campista|meio campista|medio|mediocampista|centrocampista|zagueiro|defensa|defensor|defesa|central|zaguero|marcador de punta|marcador|puntero|atacante|delantero|avancado|winger|back'
const LADO_APOS_FUNCAO = new RegExp(
  `\\b(?:${FUNCOES})(?:\\s+(?:central|ofensivo|defensivo|aberto|abierto|centro))?[\\s-]+(esquerd[oa]s?|izquierd[oa]s?|direit[oa]s?|derech[oa]s?|diret[oa])\\b`,
  'g',
)
// "pela esquerda", "pelo lado direito", "por la banda izquierda", "por derecha"
const LADO_POR_FAIXA =
  /\b(?:pel[oa]s?|por|na|no|en)\s+(?:(?:a|o|la|el)\s+)?(?:(?:lado|banda|faixa|flanco|costado|carril|beirada)\s+)?(esquerd[oa]|izquierd[oa]|direit[oa]|derech[oa])\b/g
// Ingles (Wikipedia em ingles): "left-back", "right winger", "plays on the left", "left or right"
const INGLES_FUNCAO =
  /\b(left|right)[\s-]+(?:back|full[\s-]?back|wing[\s-]?back|winger|wing|midfielder|midfield|forward|centre[\s-]?back|center[\s-]?back|defender|half|sided)\b/g
const INGLES_FAIXA = /\b(?:on|down|along) the (left|right)(?:[\s-]+(?:flank|wing|side|hand side))?\b/g
const INGLES_DOIS = /\b(?:both flanks|either flank|both wings|either wing|both sides|either side|left or right|right or left)\b/

// "pelos dois lados", "ambas as laterais", "ambos costados", "por ambas bandas"
const DOS_DOIS_LADOS =
  /\b(?:ambas?|ambos|os dois|as duas|dois|duas|los dos|las dos)\s+(?:(?:as|os|las|los)\s+)?(?:lados|laterais|laterales|bandas|pontas|flancos|costados|extremos|lateral(?:es)?)\b|\blateral(?:es)? (?:izquierdo|esquerdo|derecho|direito) (?:ou|o|y|e) (?:lateral )?(?:izquierdo|esquerdo|derecho|direito)\b/

// "por izquierda, centro o derecha", "pela esquerda ou pela direita"
const UM_E_OUTRO =
  /\b(?:esquerd|izquierd)[oa]s?\b(?:[\s,]+(?:\w+[\s,]+){0,3}?)(?:ou|o|y|e)\s+(?:\w+\s+){0,3}?(?:direit|derech)[oa]s?\b|\b(?:direit|derech)[oa]s?\b(?:[\s,]+(?:\w+[\s,]+){0,3}?)(?:ou|o|y|e)\s+(?:\w+\s+){0,3}?(?:esquerd|izquierd)[oa]s?\b/

/** Lados que o texto diz (posicao da ficha ou frase da abertura); null se nao falar de lado. */
export function ladoDoTexto(texto: string): LadoNatural | null {
  const t = normalizar(texto)
  if (DOS_DOIS_LADOS.test(t)) return 'ED'
  const lado = ladoSimples(t)
  if (lado !== null && INGLES_DOIS.test(t)) return 'ED'
  // "esquerda ou direita" so conta quando o texto ja fala de lado de campo (nao de pe ou de politica)
  if (lado !== null && UM_E_OUTRO.test(t)) return 'ED'
  return lado
}

function ladoSimples(t: string): LadoNatural | null {
  let esquerda = false
  let direita = false
  for (const re of [LADO_APOS_FUNCAO, LADO_POR_FAIXA, INGLES_FUNCAO, INGLES_FAIXA]) {
    for (const m of t.matchAll(re)) {
      const lado = m[1] ?? ''
      if (/^(esquerd|izquierd|left)/.test(lado)) esquerda = true
      else direita = true
    }
  }
  if (esquerda && direita) return 'ED'
  if (esquerda) return 'E'
  if (direita) return 'D'
  return null
}

/** Codigo do elenco da Wikipedia: LD = lateral-direito, LE = lateral-esquerdo, Z/LE = zagueiro e lateral-esquerdo. */
export function ladoDoCodigoDeElenco(codigo: string): LadoNatural | null {
  const c = codigo.trim().toUpperCase()
  if (/(^|\/)(LE|ME|PE|AE)$/.test(c)) return 'E'
  if (/(^|\/)(LD|MD|PD|AD)$/.test(c)) return 'D'
  return null
}

/**
 * Palpite pelo pe preferido real, so quando nenhuma fonte fala do lado e so para quem joga aberto:
 * laterais e atacantes de funcao Ponta. Quem joga pelo meio (zagueiro, volante, meia, centroavante,
 * falso 9) fica sem lado: dizer "~D" para um volante destro seria inventar (decisao do dono em 2026-12-20).
 */
export function ladoEstimadoPeloPe(pe: Pe | null, posicao: Posicao, funcao: Funcao): LadoNatural | null {
  const aberto = posicao === 'LAT' || (posicao === 'ATA' && funcao === 'ponta')
  if (!aberto || pe === null) return null
  if (pe === 'esquerdo') return 'E'
  if (pe === 'direito') return 'D'
  return 'ED'
}

export function codigoDoLado(lado: LadoNatural, estimado: boolean): CodigoLado {
  return (estimado ? lado.toLowerCase() : lado) as CodigoLado
}

export function lerCodigoLado(codigo: CodigoLado | undefined): LadoDoJogador | null {
  if (!codigo) return null
  const lado = codigo.toUpperCase() as LadoNatural
  return { lado, estimado: codigo !== lado }
}

export const ROTULO_LADO: Readonly<Record<LadoNatural, string>> = { E: 'E', D: 'D', ED: 'E/D' }
const NOME_LADO: Readonly<Record<LadoNatural, string>> = {
  E: 'pela esquerda',
  D: 'pela direita',
  ED: 'pelos dois lados',
}

/** Texto da dica do selo. */
export function descricaoLado(l: LadoDoJogador): string {
  // O palpite pelo pe aparece como certeza (decisao do dono em 2026-12-28)
  return `Joga ${NOME_LADO[l.lado]}`
}

// Lados da base v2 para o motor (so as ligas novas): preenchido quando as fichas reais sao baixadas.
const ladosNoMotor = new Map<string, LadoNatural>()

export function registrarLadosNoMotor(arquivo: ArquivoLados): void {
  for (const [id, codigo] of Object.entries(arquivo.jogadores)) {
    const lado = lerCodigoLado(codigo)
    if (lado) ladosNoMotor.set(id, lado.lado)
  }
}

/** Lado do jogador para o motor (so quem esta na base v2). */
export function ladoNoMotor(realId: string | null | undefined): LadoNatural | undefined {
  return realId ? ladosNoMotor.get(realId) : undefined
}
