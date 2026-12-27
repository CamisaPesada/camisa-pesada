// Leitor de CSV (Excel BR com ";" ou "," ou TAB) e JSON de jogadores: nome, posicao, overall.
import type { JogadorImportado, Posicao } from '../tipos/dominio'
import { OVR_MAXIMO, OVR_MINIMO } from './economia'
import { semAcentos } from './formatacao'

export interface ErroImportacao {
  linha: number
  conteudo: string
  motivo: string
}

export interface ResultadoImportacao {
  validos: JogadorImportado[]
  erros: ErroImportacao[]
}

/** Aceita siglas em portugues, nomes por extenso e siglas em ingles comuns em planilhas. */
const MAPA_POSICOES: Record<string, Posicao> = {
  GOL: 'GOL', GOLEIRO: 'GOL', GK: 'GOL', G: 'GOL', GOLEIRA: 'GOL',
  ZAG: 'ZAG', ZAGUEIRO: 'ZAG', CB: 'ZAG', DEF: 'ZAG', Z: 'ZAG', BEQUE: 'ZAG',
  LAT: 'LAT', LATERAL: 'LAT', LD: 'LAT', LE: 'LAT', RB: 'LAT', LB: 'LAT', ALA: 'LAT', RWB: 'LAT', LWB: 'LAT',
  VOL: 'VOL', VOLANTE: 'VOL', CDM: 'VOL', DM: 'VOL', V: 'VOL',
  MEI: 'MEI', MEIA: 'MEI', MEIO: 'MEI', MC: 'MEI', CM: 'MEI', CAM: 'MEI', AM: 'MEI', MD: 'MEI', ME: 'MEI', RM: 'MEI', LM: 'MEI', M: 'MEI',
  ATA: 'ATA', ATACANTE: 'ATA', ST: 'ATA', CF: 'ATA', PD: 'ATA', PE: 'ATA', RW: 'ATA', LW: 'ATA', CA: 'ATA', A: 'ATA', CENTROAVANTE: 'ATA', PONTA: 'ATA',
}

export function normalizarPosicao(texto: string): Posicao | null {
  const chave = semAcentos(texto).toUpperCase().replace(/[^A-Z]/g, '')
  return MAPA_POSICOES[chave] ?? null
}

function validarLinha(
  nomeBruto: unknown,
  posicaoBruta: unknown,
  overallBruto: unknown,
  linha: number,
  conteudo: string,
): JogadorImportado | ErroImportacao {
  const nome = String(nomeBruto ?? '').trim().replace(/\s+/g, ' ')
  if (nome.length < 2) return { linha, conteudo, motivo: 'Nome vazio ou muito curto' }
  if (nome.length > 40) return { linha, conteudo, motivo: 'Nome com mais de 40 caracteres' }
  const posicao = normalizarPosicao(String(posicaoBruta ?? ''))
  if (!posicao) return { linha, conteudo, motivo: `Posição "${String(posicaoBruta ?? '')}" inválida (use GOL, ZAG, LAT, VOL, MEI ou ATA)` }
  const overall = Number(String(overallBruto ?? '').replace(',', '.').trim())
  if (!Number.isFinite(overall)) return { linha, conteudo, motivo: 'Overall não é um número' }
  const ovr = Math.round(overall)
  if (ovr < OVR_MINIMO || ovr > OVR_MAXIMO) {
    return { linha, conteudo, motivo: `Overall ${ovr} fora da escala ${OVR_MINIMO}-${OVR_MAXIMO}` }
  }
  return { nome, posicao, overall: ovr }
}

/** Divide uma linha CSV respeitando aspas ("Silva, Jr."). */
function dividirLinhaCsv(linha: string, separador: string): string[] {
  const campos: string[] = []
  let atual = ''
  let entreAspas = false
  for (let i = 0; i < linha.length; i++) {
    const ch = linha[i]
    if (ch === '"') {
      if (entreAspas && linha[i + 1] === '"') {
        atual += '"'
        i++
      } else entreAspas = !entreAspas
    } else if (ch === separador && !entreAspas) {
      campos.push(atual)
      atual = ''
    } else atual += ch
  }
  campos.push(atual)
  return campos.map((c) => c.trim())
}

function detectarSeparador(linha: string): string {
  const candidatos = ['\t', ';', ',', '|']
  let melhor = ','
  let maior = 0
  for (const sep of candidatos) {
    const qtd = linha.split(sep).length - 1
    if (qtd > maior) {
      maior = qtd
      melhor = sep
    }
  }
  return melhor
}

function indiceColuna(cabecalho: string[], opcoes: string[]): number {
  return cabecalho.findIndex((c) => opcoes.some((o) => semAcentos(c).toLowerCase().replace(/[^a-z]/g, '').startsWith(o)))
}

export function lerCsv(texto: string): ResultadoImportacao {
  const linhas = texto.replace(/^﻿/, '').split(/\r?\n/)
  const primeiraUtil = linhas.find((l) => l.trim().length > 0) ?? ''
  const separador = detectarSeparador(primeiraUtil)
  const validos: JogadorImportado[] = []
  const erros: ErroImportacao[] = []

  let iNome = 0
  let iPos = 1
  let iOvr = 2
  let comecou = false
  const vistos = new Set<string>()

  linhas.forEach((bruta, idx) => {
    const numeroLinha = idx + 1
    if (bruta.trim().length === 0) return
    const campos = dividirLinhaCsv(bruta, separador)
    if (!comecou) {
      comecou = true
      const cab = campos.map((c) => semAcentos(c).toLowerCase())
      const temNumero = campos.some((c) => /^\d+([.,]\d+)?$/.test(c))
      const pareceCabecalho = !temNumero && cab.some((c) => /nome|name|jogador|posi|pos|overall|ovr|forca|geral/.test(c))
      if (pareceCabecalho) {
        const n = indiceColuna(campos, ['nome', 'name', 'jogador', 'atleta'])
        const p = indiceColuna(campos, ['posicao', 'pos', 'position'])
        const o = indiceColuna(campos, ['overall', 'ovr', 'forca', 'geral', 'rating', 'nivel'])
        if (n >= 0) iNome = n
        if (p >= 0) iPos = p
        if (o >= 0) iOvr = o
        return
      }
    }
    const resultado = validarLinha(campos[iNome], campos[iPos], campos[iOvr], numeroLinha, bruta.trim())
    if ('motivo' in resultado) {
      erros.push(resultado)
      return
    }
    const chave = `${semAcentos(resultado.nome).toLowerCase()}|${resultado.posicao}`
    if (vistos.has(chave)) {
      erros.push({ linha: numeroLinha, conteudo: bruta.trim(), motivo: 'Jogador repetido no arquivo (mesmo nome e posição)' })
      return
    }
    vistos.add(chave)
    validos.push(resultado)
  })
  return { validos, erros }
}

function pegarCampo(obj: Record<string, unknown>, opcoes: string[]): unknown {
  for (const [chave, valor] of Object.entries(obj)) {
    const k = semAcentos(chave).toLowerCase().replace(/[^a-z]/g, '')
    if (opcoes.some((o) => k.startsWith(o))) return valor
  }
  return undefined
}

export function lerJson(texto: string): ResultadoImportacao {
  let dados: unknown
  try {
    dados = JSON.parse(texto)
  } catch {
    return { validos: [], erros: [{ linha: 1, conteudo: texto.slice(0, 60), motivo: 'JSON inválido (confira vírgulas e aspas)' }] }
  }
  const lista: unknown[] = Array.isArray(dados)
    ? dados
    : dados && typeof dados === 'object' && Array.isArray((dados as Record<string, unknown>).jogadores)
      ? ((dados as Record<string, unknown>).jogadores as unknown[])
      : []
  if (lista.length === 0) {
    return { validos: [], erros: [{ linha: 1, conteudo: texto.slice(0, 60), motivo: 'Esperado uma lista: [{"nome","posicao","overall"}]' }] }
  }
  const validos: JogadorImportado[] = []
  const erros: ErroImportacao[] = []
  const vistos = new Set<string>()
  lista.forEach((item, i) => {
    const conteudo = JSON.stringify(item).slice(0, 80)
    if (!item || typeof item !== 'object') {
      erros.push({ linha: i + 1, conteudo, motivo: 'Item não é um objeto' })
      return
    }
    const obj = item as Record<string, unknown>
    const r = validarLinha(
      pegarCampo(obj, ['nome', 'name', 'jogador', 'atleta']),
      pegarCampo(obj, ['posicao', 'pos', 'position']),
      pegarCampo(obj, ['overall', 'ovr', 'forca', 'geral', 'rating', 'nivel']),
      i + 1,
      conteudo,
    )
    if ('motivo' in r) {
      erros.push(r)
      return
    }
    const chave = `${semAcentos(r.nome).toLowerCase()}|${r.posicao}`
    if (vistos.has(chave)) {
      erros.push({ linha: i + 1, conteudo, motivo: 'Jogador repetido no arquivo (mesmo nome e posição)' })
      return
    }
    vistos.add(chave)
    validos.push(r)
  })
  return { validos, erros }
}

/** Detecta automaticamente se o texto e JSON ou CSV. */
export function lerTextoJogadores(texto: string): ResultadoImportacao {
  const inicio = texto.trimStart()[0]
  return inicio === '[' || inicio === '{' ? lerJson(texto) : lerCsv(texto)
}

export const EXEMPLO_CSV = `nome;posicao;overall
Zé Tanque;ZAG;78
Pedrinho Raio;ATA;84
Muralha Silva;GOL;81
Cabeção;VOL;72`
