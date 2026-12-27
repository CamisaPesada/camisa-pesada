// Monta os clubes do MUNDO (fora da America do Sul) a partir do mega patch do Brasfoot (uso autorizado
// pelo autor): Europa (Inglaterra, Espanha, Italia, Alemanha, Franca, Portugal, Holanda), Mexico, Asia e
// Africa. Eles servem ao Mundial de Clubes e ao mercado mundial (competicoes de 2026-12-27, decisao do
// dono: "Tabela mundial"). Os sul-americanos continuam na base real (src/dados/baseReal.json).
//
// Saida (pedaco separado do site, so baixado quando alguem precisa do mundo):
//   src/dados/mundoReal.json      clubes e jogadores, no mesmo formato da base real
//   src/dados/mundoAtributos.json fichas congeladas (43 atributos), no mesmo formato de atributosReais.json
// As fichas ja geradas ficam congeladas (como em gerarAtributos.ts); --refazer-tudo gera de novo.
//
// Rodar (na pasta do projeto):
//   node --experimental-strip-types ferramentas/montarMundo.ts ../camisa-pesada-patch/patch/teams
// Deterministico: o mesmo patch gera sempre os mesmos arquivos.

import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Posicao } from '../src/tipos/dominio.ts'
import { listaDaFicha } from '../src/lib/atributos.ts'
import {
  REGRAS_BASE_REAL,
  caracteristicaDoPatch,
  completarPosicoes,
  eGrupo,
  idadeEm,
  limparNome,
  nacionalidadeDoTexto,
  nascimentoEstimado,
  nascimentoPelaIdadeDoPatch,
  peDoTexto,
  posicaoDoPatch,
  siglaAutomatica,
  slug,
  type BaseReal,
  type Caracteristica,
  type CampoEstimado,
  type ClubeReal,
  type JogadorReal,
} from '../src/lib/baseReal.ts'
import { BALANCEAMENTO_ATRIBUTOS, gerarAtributos } from '../src/lib/geradorAtributos.ts'
import { clubeDoPatch, lerSerializado, type ClubeSaida } from './leitorPatch.ts'

const BASE = 'src/dados/baseReal.json'
const SAIDA = 'src/dados/mundoReal.json'
const SAIDA_ATRIBUTOS = 'src/dados/mundoAtributos.json'
const FONTE = 'Mega patch de dados do Brasfoot (yzpeedro.github.io/brassfoot-patch), uso autorizado pelo autor; copiado em 27/12/2026'

/** Codigo do pais no patch -> codigo FIFA e quantos clubes entram (os de maior nivel e reputacao). */
const PAISES_DO_MUNDO: ReadonlyArray<{ codigo: number; fifa: string; clubes: number }> = [
  { codigo: 97, fifa: 'ENG', clubes: 20 },
  { codigo: 65, fifa: 'ESP', clubes: 20 },
  { codigo: 104, fifa: 'ITA', clubes: 20 },
  { codigo: 3, fifa: 'GER', clubes: 8 },
  { codigo: 72, fifa: 'FRA', clubes: 8 },
  { codigo: 154, fifa: 'POR', clubes: 6 },
  { codigo: 85, fifa: 'NED', clubes: 6 },
  { codigo: 131, fifa: 'MEX', clubes: 5 },
  { codigo: 9, fifa: 'KSA', clubes: 4 },
  { codigo: 107, fifa: 'JPN', clubes: 4 },
  { codigo: 49, fifa: 'KOR', clubes: 4 },
  { codigo: 39, fifa: 'QAT', clubes: 3 },
  { codigo: 57, fifa: 'EGY', clubes: 4 },
  { codigo: 129, fifa: 'MAR', clubes: 4 },
  { codigo: 190, fifa: 'TUN', clubes: 3 },
  { codigo: 1, fifa: 'RSA', clubes: 3 },
]
/** Nacionalidades que aparecem nas ligas do mundo e nao estao na tabela do leitor (codigo do patch -> FIFA). */
const NACIONALIDADE_EXTRA: Readonly<Record<number, string>> = {
  1: 'RSA', 39: 'QAT', 49: 'KOR', 57: 'EGY', 72: 'FRA', 190: 'TUN', 162: 'RUS', 192: 'TUR', 62: 'SCO', 15: 'AUT', 180: 'SUI',
  152: 'POL', 159: 'CZE', 171: 'SRB', 88: 'HUN', 160: 'ROU', 78: 'GRE', 193: 'UKR', 142: 'NOR', 70: 'FIN', 63: 'SVK', 64: 'SVN',
  31: 'BUL', 27: 'BIH', 76: 'GEO', 102: 'ISL', 68: 'USA', 10: 'ALG', 98: 'IRN', 14: 'AUS', 43: 'CHN', 59: 'UAE', 157: 'COD',
  50: 'CIV', 2: 'ALB', 16: 'AZE', 110: 'KOS', 122: 'MKD', 105: 'MNE', 44: 'CYP', 103: 'ISR', 100: 'IRL', 101: 'NIR', 145: 'WAL',
}

const pasta = process.argv[2]
if (!pasta) throw new Error('Uso: node --experimental-strip-types ferramentas/montarMundo.ts <pasta teams do patch>')
const refazer = process.argv.includes('--refazer-tudo')
const base = JSON.parse(readFileSync(BASE, 'utf8')) as BaseReal

// --- escolhe os clubes: por pais, os de maior nivel, depois reputacao, depois nome ------------
interface Lido {
  ref: string
  pais: number
  nivel: number
  reputacao: number
  nome: string
  bruto: ReturnType<typeof lerSerializado>
}
const lidos: Lido[] = []
const codigos = new Set(PAISES_DO_MUNDO.map((p) => p.codigo))
for (const arquivo of readdirSync(pasta).filter((a) => a.endsWith('.ban')).sort()) {
  const bruto = lerSerializado(readFileSync(join(pasta, arquivo)), arquivo)
  const t = (bruto as { campos: Record<string, unknown> }).campos
  if (!codigos.has(t.a as number)) continue
  lidos.push({ ref: arquivo.slice(0, -4), pais: t.a as number, nivel: t.c as number, reputacao: t.n as number, nome: String(t.e).trim(), bruto })
}

// Escudos do patch convertidos em pixel art 32x32 (ferramentas/escudosDoPatch.py; chave = arquivo do patch)
const ESCUDOS_PATCH = 'dados/coleta/escudos_patch.json'
const escudosDoPatch: Record<string, string> = existsSync(ESCUDOS_PATCH) ? (JSON.parse(readFileSync(ESCUDOS_PATCH, 'utf8')) as { escudos: Record<string, string> }).escudos : {}
// --refs: so lista os arquivos dos clubes escolhidos (entrada do conversor de escudos)
const soRefs = process.argv.includes('--refs')
const refsEscolhidas: string[] = []
const usadas = new Set(base.clubes.map((c) => c.sigla))
const clubes: ClubeReal[] = []
const jogadores: JogadorReal[] = []
const titulares = new Map<string, number>()
const COR = /^#[0-9a-f]{6}$/i

for (const pais of PAISES_DO_MUNDO) {
  const escolhidos = lidos
    .filter((l) => l.pais === pais.codigo)
    .sort((a, b) => b.nivel - a.nivel || b.reputacao - a.reputacao || a.nome.localeCompare(b.nome))
    .slice(0, pais.clubes)
  if (escolhidos.length < pais.clubes) throw new Error(`${pais.fifa}: so ${escolhidos.length} clubes no patch (pedido ${pais.clubes})`)
  for (const l of escolhidos) {
    refsEscolhidas.push(l.ref)
    if (soRefs) continue
    const c: ClubeSaida = clubeDoPatch(`${l.ref}.ban`, l.bruto, '?')
    const nome = limparNome(c.nome)
    const id = `${pais.fifa.toLowerCase()}-${slug(nome)}`
    if (clubes.some((x) => x.id === id) || base.clubes.some((x) => x.id === id)) throw new Error(`Clube repetido: ${id}`)
    const sigla = siglaAutomatica(nome, usadas)
    usadas.add(sigla)
    const [c1, c2] = c.cores
    const clube: ClubeReal = {
      id,
      nome,
      sigla,
      pais: pais.fifa,
      uf: null,
      divisao: null,
      copas: [],
      fonte: FONTE,
      cores: c1 && c2 && COR.test(c1) && COR.test(c2) ? { primaria: c1.toLowerCase(), secundaria: c2.toLowerCase() } : null,
      estadio: c.estadio ? { nome: c.estadio.trim(), capacidade: c.capacidade } : null,
      nivel: c.nivel,
      reputacao: c.reputacao,
      escudo: /^[a-x.]{1024}$/.test(escudosDoPatch[l.ref] ?? '') ? { versao: 2, pixels: escudosDoPatch[l.ref] } : null,
      sede: null,
    }
    clubes.push(clube)
    // Elenco: posicoes do patch (meia vira volante ou meia pelas caracteristicas) e o equilibrio do elenco
    const rascunhos = c.jogadores
      .map((p, k) => ({ p, k, nome: limparNome(p.nome), caracteristicas: p.caracteristicas.map(caracteristicaDoPatch).filter((x): x is Caracteristica => x !== null) }))
      .filter((r) => r.nome.length >= 2)
    const posicoes = completarPosicoes(
      rascunhos.map((r) => {
        const pos = posicaoDoPatch(r.p.posicao, r.caracteristicas)
        return { posicao: pos && !eGrupo(pos) ? pos : null, grupo: pos && eGrupo(pos) ? pos : null, numero: null, golsPorJogo: null }
      }),
      pais.fifa,
    )
    const ids = new Set<string>()
    rascunhos.forEach((r, i) => {
      const estimados: CampoEstimado[] = []
      if (posicoes[i].estimada) estimados.push('posicao')
      let nascimento = r.p.idade ? nascimentoPelaIdadeDoPatch(r.p.idade) : null
      if (!nascimento) {
        nascimento = nascimentoEstimado(REGRAS_BASE_REAL.idadeEstimadaPadrao, base.referenciaIdade)
        estimados.push('nascimento')
      }
      let nacionalidade = r.p.nacionalidade.startsWith('?')
        ? (NACIONALIDADE_EXTRA[Number(r.p.nacionalidade.slice(1))] ?? null)
        : nacionalidadeDoTexto(r.p.nacionalidade)
      if (!nacionalidade) {
        nacionalidade = pais.fifa
        estimados.push('nacionalidade')
      }
      const baseId = `${id}-${slug(r.nome)}`
      let jid = baseId
      for (let n = 2; ids.has(jid); n++) jid = `${baseId}-${n}`
      ids.add(jid)
      if (r.p.destaque) titulares.set(id, (titulares.get(id) ?? 0) + 1)
      jogadores.push({
        id: jid,
        clubeId: id,
        nome: r.nome,
        nomeCompleto: null,
        posicao: posicoes[i].posicao as Posicao,
        posicoesSecundarias: [],
        nascimento,
        nacionalidade,
        pe: peDoTexto(r.p.pe),
        alturaCm: null,
        numero: null,
        fonte: 'patch-brasfoot',
        artigo: null,
        caracteristicas: r.caracteristicas,
        estrela: r.p.estrela,
        destaque: r.p.destaque,
        potencial: Number.isInteger(r.p.potencial) && r.p.potencial >= 0 && r.p.potencial <= 10 ? r.p.potencial : null,
        estimados,
      })
    })
  }
}

// --- fichas (congeladas: quem ja tem ficha mantem) ------------------------------------------
interface ArquivoAtributos {
  versao: 1
  ordem: string[]
  jogadores: Record<string, { a: number[]; peRuim: number }>
}
if (soRefs) {
  console.log(JSON.stringify(refsEscolhidas))
  process.exit(0)
}
const anterior: ArquivoAtributos | null = !refazer && existsSync(SAIDA_ATRIBUTOS) ? (JSON.parse(readFileSync(SAIDA_ATRIBUTOS, 'utf8')) as ArquivoAtributos) : null
const porClube = new Map(clubes.map((c) => [c.id, c]))
const fichas: ArquivoAtributos['jogadores'] = {}
let novas = 0
for (const j of jogadores) {
  const antiga = anterior?.jogadores[j.id]
  if (antiga) {
    fichas[j.id] = antiga
    continue
  }
  const clube = porClube.get(j.clubeId) as ClubeReal
  const ficha = gerarAtributos({
    id: j.id,
    posicao: j.posicao,
    idade: idadeEm(j.nascimento, base.referenciaIdade),
    caracteristicas: j.caracteristicas,
    pe: j.pe,
    alturaCm: j.alturaCm,
    destaque: j.destaque,
    estrela: j.estrela,
    titularesConhecidos: (titulares.get(clube.id) ?? 0) >= BALANCEAMENTO_ATRIBUTOS.reguaV2.minimoTitularesConhecidos,
    craqueOvr: null,
    potencial: j.potencial,
    clube: { nivel: clube.nivel, reputacao: clube.reputacao, divisao: null, pais: clube.pais },
  })
  fichas[j.id] = { a: listaDaFicha(ficha.atributos), peRuim: ficha.peRuim }
  novas++
}

const mundo = {
  versao: 1,
  coletadaEm: base.coletadaEm,
  referenciaIdade: base.referenciaIdade,
  creditos: [FONTE],
  clubes,
  jogadores,
}
writeFileSync(SAIDA, `{"versao":1,"coletadaEm":${JSON.stringify(mundo.coletadaEm)},"referenciaIdade":${JSON.stringify(mundo.referenciaIdade)},"creditos":${JSON.stringify(mundo.creditos)},\n"clubes":[\n${clubes.map((c) => JSON.stringify(c)).join(',\n')}\n],\n"jogadores":[\n${jogadores.map((j) => JSON.stringify(j)).join(',\n')}\n]}\n`)
const ordem = (JSON.parse(readFileSync('src/dados/atributosReais.json', 'utf8')) as ArquivoAtributos).ordem
writeFileSync(SAIDA_ATRIBUTOS, `{"versao":1,"ordem":${JSON.stringify(ordem)},"jogadores":{\n${Object.entries(fichas).map(([id, f]) => `${JSON.stringify(id)}:${JSON.stringify(f)}`).join(',\n')}\n}}\n`)
console.log(`${clubes.length} clubes, ${jogadores.length} jogadores (${novas} fichas novas) -> ${SAIDA} e ${SAIDA_ATRIBUTOS}`)
