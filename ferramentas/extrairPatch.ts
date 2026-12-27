// Extrai do mega patch de dados do Brasfoot (feito por fa, yzpeedro.github.io/brassfoot-patch, uso
// autorizado pelo autor) os clubes que existem na base real e grava dados/coleta/patch_brasfoot.json,
// no mesmo formato que o montador (ferramentas/montarBaseReal.ts) ja le.
//
// Fonte: a pasta teams/ do patch, que fica no repositorio PRIVADO CamisaPesada/camisa-pesada-patch
// (os arquivos do patch nunca entram neste repositorio publico; so o resultado convertido).
// Cada arquivo .ban e um clube gravado no formato de serializacao do Java: este leitor so le (nunca
// executa nada) e so aceita os tipos simples que os arquivos do patch usam.
// A tabela dados/coleta/patch_clubes.json liga cada clube da base ao arquivo do patch. Juniores ficam
// de fora (a base so tem o elenco principal).
//
// Rodar (na pasta do projeto):
//   node --experimental-strip-types ferramentas/extrairPatch.ts ../camisa-pesada-patch/patch/teams
// Deterministico: o mesmo patch gera sempre o mesmo arquivo.

import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const TABELA = 'dados/coleta/patch_clubes.json'
const SAIDA = 'dados/coleta/patch_brasfoot.json'
const FONTE = 'Mega patch de dados do Brasfoot (yzpeedro.github.io/brassfoot-patch), uso autorizado pelo autor; copiado em 27/12/2026'

// --- leitor de serializacao Java (so leitura, so os tipos que o patch usa) ---------------------
type Valor = string | number | boolean | null | Valor[] | Objeto
interface Objeto {
  readonly classe: string
  readonly campos: Record<string, Valor>
}
interface Classe {
  nome: string
  flags: number
  campos: { tipo: string; nome: string }[]
  mae: Classe | null
}

const HANDLE_BASE = 0x7e0000

function lerSerializado(buf: Buffer, arquivo: string): Valor {
  let p = 0
  const handles: (Classe | Valor)[] = []
  const falhar = (msg: string): never => {
    throw new Error(`${arquivo}: ${msg} (byte ${p})`)
  }
  const u8 = (): number => buf.readUInt8(p++)
  const u16 = (): number => {
    const v = buf.readUInt16BE(p)
    p += 2
    return v
  }
  const i32 = (): number => {
    const v = buf.readInt32BE(p)
    p += 4
    return v
  }
  const utf = (): string => {
    const n = u16()
    const s = buf.toString('utf8', p, p + n)
    p += n
    return s
  }
  const handle = (): Classe | Valor => {
    const i = i32() - HANDLE_BASE
    if (i < 0 || i >= handles.length) falhar('referencia invalida')
    return handles[i]
  }
  const primitivo = (tipo: string): Valor => {
    switch (tipo) {
      case 'Z':
        return u8() !== 0
      case 'B':
        return buf.readInt8(p++)
      case 'S': {
        const v = buf.readInt16BE(p)
        p += 2
        return v
      }
      case 'C':
        return u16()
      case 'I':
        return i32()
      case 'F': {
        const v = buf.readFloatBE(p)
        p += 4
        return v
      }
      case 'D': {
        const v = buf.readDoubleBE(p)
        p += 8
        return v
      }
      case 'J': {
        const v = Number(buf.readBigInt64BE(p))
        p += 8
        return v
      }
      default:
        return falhar(`tipo primitivo desconhecido ${tipo}`)
    }
  }
  function classe(): Classe | null {
    const tc = u8()
    if (tc === 0x70) return null
    if (tc === 0x71) return handle() as Classe
    if (tc !== 0x72) return falhar(`descricao de classe esperada, veio ${tc}`)
    const c: Classe = { nome: utf(), flags: 0, campos: [], mae: null }
    p += 8 // serialVersionUID
    handles.push(c)
    c.flags = u8()
    const n = u16()
    for (let k = 0; k < n; k++) {
      const tipo = String.fromCharCode(u8())
      const nome = utf()
      if (tipo === 'L' || tipo === '[') conteudo()
      c.campos.push({ tipo, nome })
    }
    anotacao()
    c.mae = classe()
    return c
  }
  function anotacao(): Valor[] {
    const itens: Valor[] = []
    for (;;) {
      const tc = buf.readUInt8(p)
      if (tc === 0x78) {
        p++
        return itens
      }
      if (tc === 0x77) {
        p++
        const tamanho = u8()
        p += tamanho
        continue
      }
      itens.push(conteudo())
    }
  }
  function conteudo(): Valor {
    const tc = u8()
    switch (tc) {
      case 0x70:
        return null
      case 0x71:
        return handle() as Valor
      case 0x74: {
        const s = utf()
        handles.push(s)
        return s
      }
      case 0x75: {
        const c = classe()
        if (!c) return falhar('vetor sem classe')
        const lista: Valor[] = []
        handles.push(lista)
        const n = i32()
        const tipo = c.nome[1]
        for (let k = 0; k < n; k++) lista.push(tipo === 'L' || tipo === '[' ? conteudo() : primitivo(tipo))
        return lista
      }
      case 0x73: {
        const c = classe()
        if (!c) return falhar('objeto sem classe')
        const campos: Record<string, Valor> = {}
        const objeto: Objeto = { classe: c.nome, campos }
        handles.push(objeto)
        const cadeia: Classe[] = []
        for (let x: Classe | null = c; x; x = x.mae) cadeia.unshift(x)
        let itens: Valor[] | null = null
        for (const x of cadeia) {
          for (const f of x.campos) campos[f.nome] = f.tipo === 'L' || f.tipo === '[' ? conteudo() : primitivo(f.tipo)
          if (x.flags & 0x01) {
            const extra = anotacao()
            if (x.nome === 'java.util.ArrayList') itens = extra
          }
        }
        if (c.nome === 'java.util.ArrayList') return itens ?? []
        return objeto
      }
      default:
        return falhar(`marcador desconhecido ${tc}`)
    }
  }
  if (buf.readUInt16BE(0) !== 0xaced || buf.readUInt16BE(2) !== 5) falhar('nao e um arquivo do patch')
  p = 4
  return conteudo()
}

// --- traducao dos codigos do patch -------------------------------------------------------------
// Conferidas contra a extracao anterior (planilha de 15/12/2026): todos os jogadores que existiam
// nas duas bateram. Codigo novo que nao esta aqui reprova a extracao (para nunca virar texto vazio).
const POSICAO = ['Goleiro', 'Lateral', 'Zagueiro', 'Meia', 'Atacante'] as const
const PE = ['Direito', 'Esquerdo'] as const
const CARACTERISTICA = [
  'Colocação',
  'Defesa Penalty',
  'Reflexo',
  'Saída Gol',
  'Armação',
  'Cabeceio',
  'Cruzamento',
  'Desarme',
  'Drible',
  'Finalização',
  'Marcação',
  'Passe',
  'Resistência',
  'Velocidade',
] as const
// Estados em ordem alfabetica da sigla (o patch usa o indice; clubes estrangeiros ficam sem UF)
const UF = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO'] as const
const PAIS: Readonly<Record<number, string>> = {
  3: 'Alemanha',
  5: 'Angola',
  9: 'Arábia Saudita',
  11: 'Argentina',
  12: 'Armênia',
  21: 'Bélgica',
  26: 'Bolivia',
  29: 'Brasil',
  35: 'Cabo Verde',
  36: 'Camarões',
  42: 'Chile',
  46: 'Colômbia',
  51: 'Costa Rica',
  52: 'Croácia',
  54: 'Dinamarca',
  60: 'Equador',
  65: 'Espanha',
  75: 'Gana',
  79: 'Guatemala',
  81: 'Guiné',
  82: 'Guiné-Bissau',
  84: 'Haiti',
  85: 'Holanda',
  86: 'Honduras',
  87: 'Hong Kong',
  97: 'Inglaterra',
  104: 'Itália',
  107: 'Japão',
  124: 'Malásia',
  129: 'Marrocos',
  131: 'México',
  141: 'Nigéria',
  143: 'Nova Zelândia',
  146: 'Palestina',
  147: 'Panamá',
  150: 'Paraguai',
  151: 'Peru',
  153: 'Porto Rico',
  154: 'Portugal',
  169: 'Senegal',
  174: 'Síria',
  179: 'Suécia',
  195: 'Uruguai',
  198: 'Venezuela',
}

// --- formato de saida (o mesmo da extracao anterior) ------------------------------------------
interface JogadorSaida {
  nome: string
  idade: number | null
  posicao: string
  pe: string
  nacionalidade: string
  caracteristicas: string[]
  estrela: boolean
  destaque: boolean
  potencial: number
}
interface ClubeSaida {
  nome: string
  pais: string
  uf: string | null
  cores: [string | null, string | null]
  estadio: string | null
  capacidade: number | null
  nivel: number
  reputacao: number
  jogadores: JogadorSaida[]
}

function objeto(v: Valor, classe: string, onde: string): Record<string, Valor> {
  if (!v || typeof v !== 'object' || Array.isArray(v) || v.classe !== classe) throw new Error(`${onde}: esperado um objeto ${classe}`)
  return v.campos
}
function inteiro(o: Record<string, Valor>, campo: string, onde: string): number {
  const v = o[campo]
  if (typeof v !== 'number' || !Number.isInteger(v)) throw new Error(`${onde}: campo ${campo} invalido`)
  return v
}
function texto(o: Record<string, Valor>, campo: string): string | null {
  const v = o[campo]
  // O patch usa "-" para "sem estadio"
  return typeof v === 'string' && /[^\s-]/.test(v) ? v.trim() : null
}
function deTabela<T>(tabela: readonly T[] | Readonly<Record<number, T>>, i: number, oQue: string, onde: string): T {
  const v = (tabela as Record<number, T>)[i]
  if (v === undefined) throw new Error(`${onde}: ${oQue} com codigo desconhecido ${i} (acrescentar na tabela de ferramentas/extrairPatch.ts)`)
  return v
}

function clubeDoPatch(arquivo: string, bruto: Valor): ClubeSaida {
  const t = objeto(bruto, 'e.t', arquivo)
  const pais = deTabela(PAIS, inteiro(t, 'a', arquivo), 'pais do clube', arquivo)
  const elenco = t.l
  if (!Array.isArray(elenco)) throw new Error(`${arquivo}: clube sem elenco`)
  const nome = texto(t, 'e')
  if (!nome) throw new Error(`${arquivo}: clube sem nome`)
  const capacidade = inteiro(t, 'g', arquivo)
  return {
    nome,
    pais,
    uf: pais === 'Brasil' ? (UF[inteiro(t, 'b', arquivo)] ?? null) : null,
    cores: [texto(t, 'cor1'), texto(t, 'cor2')],
    estadio: texto(t, 'f'),
    capacidade: capacidade > 0 ? capacidade : null,
    nivel: inteiro(t, 'c', arquivo),
    reputacao: inteiro(t, 'n', arquivo),
    jogadores: elenco.map((bj, k) => {
      const onde = `${arquivo} jogador ${k + 1}`
      const j = objeto(bj, 'e.g', onde)
      const nomeJ = texto(j, 'a')
      if (!nomeJ) throw new Error(`${onde}: jogador sem nome`)
      const idade = inteiro(j, 'd', onde)
      return {
        nome: nomeJ,
        idade: idade > 0 ? idade : null,
        posicao: deTabela(POSICAO, inteiro(j, 'e', onde), 'posicao', onde),
        pe: deTabela(PE, inteiro(j, 'i', onde), 'pe', onde),
        nacionalidade: deTabela(PAIS, inteiro(j, 'c', onde), 'nacionalidade', onde),
        caracteristicas: [inteiro(j, 'g', onde), inteiro(j, 'h', onde)].map((c) => deTabela(CARACTERISTICA, c, 'caracteristica', onde)),
        estrela: j.b === true,
        destaque: inteiro(j, 'f', onde) === 1,
        potencial: inteiro(j, 'hash', onde),
      }
    }),
  }
}

// --- extracao ---------------------------------------------------------------------------------
const pasta = process.argv[2]
if (!pasta) throw new Error('Uso: node --experimental-strip-types ferramentas/extrairPatch.ts <pasta teams do patch>')
const tabela = JSON.parse(readFileSync(TABELA, 'utf8')) as Record<string, string | null>
const pedidos = [...new Set(Object.values(tabela).filter((r): r is string => r !== null))].sort()
const existentes = new Set(readdirSync(pasta).filter((a) => a.endsWith('.ban')).map((a) => a.slice(0, -4)))
const faltando = pedidos.filter((r) => !existentes.has(r))
if (faltando.length) throw new Error(`Clubes da tabela que nao existem no patch: ${faltando.join(', ')}`)

const clubes: Record<string, ClubeSaida> = {}
for (const ref of pedidos) {
  const arquivo = `${ref}.ban`
  clubes[ref] = clubeDoPatch(arquivo, lerSerializado(readFileSync(join(pasta, arquivo)), arquivo))
}
// Um clube por linha: as mudancas de cada janela aparecem claras no GitHub.
const corpo = pedidos.map((r) => `  ${JSON.stringify(r)}: ${JSON.stringify(clubes[r])}`).join(',\n')
writeFileSync(SAIDA, `{\n "fonte": ${JSON.stringify(FONTE)},\n "clubes": {\n${corpo}\n }\n}\n`)
const total = pedidos.reduce((s, r) => s + clubes[r].jogadores.length, 0)
console.log(`${pedidos.length} clubes, ${total} jogadores -> ${SAIDA}`)
