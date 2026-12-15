// Montador da lista de cidades da Forja do Clube (decisao do dono em 2026-12-15: as capitais e
// algumas cidades medias de cada estado, nao todos os municipios).
// Escolha por estado: a capital + as maiores cidades acima de 100 mil habitantes (ate
// MEDIAS_POR_ESTADO) + as cidades-sede dos clubes reais + reforcos dos estados pequenos.
// Fontes: coordenadas do IBGE (kelvins/municipios-brasileiros, licenca MIT) e populacao do IBGE
// copiada da Wikipedia (pt, CC BY-SA 4.0), ambas em dados/coleta/municipios/.
// Rodar (na pasta do projeto):  node --experimental-strip-types ferramentas/montarCidades.ts
// Deterministico: os mesmos arquivos geram sempre a mesma lista (ordem por UF e nome).

import { readFileSync, writeFileSync } from 'node:fs'

const MEDIAS_POR_ESTADO = 8
const escolhidasDoDf: string[] = []

/** Codigo IBGE do estado -> sigla da UF. */
const UF_DO_CODIGO: Record<string, string> = {
  '11': 'RO', '12': 'AC', '13': 'AM', '14': 'RR', '15': 'PA', '16': 'AP', '17': 'TO',
  '21': 'MA', '22': 'PI', '23': 'CE', '24': 'RN', '25': 'PB', '26': 'PE', '27': 'AL', '28': 'SE', '29': 'BA',
  '31': 'MG', '32': 'ES', '33': 'RJ', '35': 'SP',
  '41': 'PR', '42': 'SC', '43': 'RS',
  '50': 'MS', '51': 'MT', '52': 'GO', '53': 'DF',
}
const UF_DO_NOME: Record<string, string> = {
  'Acre': 'AC', 'Alagoas': 'AL', 'Amapá': 'AP', 'Amazonas': 'AM', 'Bahia': 'BA', 'Ceará': 'CE',
  'Distrito Federal': 'DF', 'Espírito Santo': 'ES', 'Goiás': 'GO', 'Maranhão': 'MA', 'Mato Grosso': 'MT',
  'Mato Grosso do Sul': 'MS', 'Minas Gerais': 'MG', 'Pará': 'PA', 'Paraíba': 'PB', 'Paraná': 'PR',
  'Pernambuco': 'PE', 'Piauí': 'PI', 'Rio de Janeiro': 'RJ', 'Rio Grande do Norte': 'RN',
  'Rio Grande do Sul': 'RS', 'Rondônia': 'RO', 'Roraima': 'RR', 'Santa Catarina': 'SC',
  'São Paulo': 'SP', 'Sergipe': 'SE', 'Tocantins': 'TO',
}
/** Estados com poucas cidades acima de 100 mil: cidades medias conhecidas para ter opcoes. */
const REFORCOS: Record<string, readonly string[]> = {
  AC: ['Cruzeiro do Sul', 'Sena Madureira', 'Tarauacá'],
  AP: ['Santana', 'Laranjal do Jari', 'Oiapoque'],
  RR: ['Rorainópolis', 'Caracaraí'],
  RO: ['Ariquemes', 'Vilhena', 'Cacoal'],
  TO: ['Gurupi', 'Porto Nacional', 'Paraíso do Tocantins'],
  AM: ['Itacoatiara', 'Manacapuru', 'Tefé'],
  SE: ['Lagarto', 'Itabaiana', 'Estância'],
  AL: ['Palmeira dos Índios', 'Penedo', 'Rio Largo'],
  PI: ['Picos', 'Floriano', 'Piripiri'],
  MS: ['Corumbá', 'Três Lagoas', 'Ponta Porã'],
  MT: ['Sinop', 'Tangará da Serra', 'Cáceres'],
  RN: ['Caicó', 'Parnamirim', 'São Gonçalo do Amarante'],
  PB: ['Patos', 'Sousa', 'Cajazeiras'],
  ES: ['Linhares', 'Colatina', 'Cachoeiro de Itapemirim'],
}

const chave = (uf: string, nome: string) =>
  `${uf}|${nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[-'\s]+/g, ' ').toLowerCase()}`

// Coordenadas de todos os municipios (IBGE)
const linhas = readFileSync('dados/coleta/municipios/municipios.csv', 'utf8').trim().split('\n')
const cabecalho = linhas[0].split(',')
const col = (nome: string) => {
  const i = cabecalho.indexOf(nome)
  if (i < 0) throw new Error(`Coluna ${nome} nao encontrada no CSV`)
  return i
}
const [iNome, iLat, iLng, iCapital, iUf] = ['nome', 'latitude', 'longitude', 'capital', 'codigo_uf'].map(col)
interface Municipio { nome: string; uf: string; lat: number; lng: number; capital: boolean }
const municipios = new Map<string, Municipio>()
for (const linha of linhas.slice(1)) {
  const c = linha.split(',')
  if (c.length !== cabecalho.length) throw new Error(`Linha com virgula no nome: ${linha}`)
  const uf = UF_DO_CODIGO[c[iUf]]
  if (!uf) throw new Error(`UF desconhecida: ${linha}`)
  const duas = (v: string) => Math.round(Number(v) * 100) / 100
  municipios.set(chave(uf, c[iNome]), { nome: c[iNome], uf, lat: duas(c[iLat]), lng: duas(c[iLng]), capital: c[iCapital] === '1' })
}
// O Distrito Federal e um municipio so (Brasilia): as regioes administrativas mais conhecidas,
// sedes de clubes reais, entram como cidades (coordenadas aproximadas do centro)
const REGIOES_DF: ReadonlyArray<[string, number, number]> = [
  ['Gama', -16.02, -48.06], ['Taguatinga', -15.83, -48.06], ['Ceilândia', -15.82, -48.11],
  ['Sobradinho', -15.65, -47.79], ['Planaltina', -15.62, -47.65],
]
for (const [nome, lat, lng] of REGIOES_DF) municipios.set(chave('DF', nome), { nome, uf: 'DF', lat, lng, capital: false })
for (const [nome] of REGIOES_DF) escolhidasDoDf.push(nome)
const achar = (uf: string, nome: string, origem: string): Municipio => {
  const m = municipios.get(chave(uf, nome))
  if (!m) throw new Error(`${origem}: ${nome} (${uf}) nao existe no IBGE`)
  return m
}

const escolhidas = new Map<string, Municipio>()
const incluir = (m: Municipio) => escolhidas.set(chave(m.uf, m.nome), m)

// 1. Capitais
for (const m of municipios.values()) if (m.capital) incluir(m)

// 2. Maiores cidades de cada estado acima de 100 mil habitantes (ja vem em ordem de populacao)
const grandes = JSON.parse(readFileSync('dados/coleta/municipios/acima_100mil.json', 'utf8')) as { municipios: Array<[string, string, number]> }
const porEstado = new Map<string, number>()
for (const [nome, estado] of grandes.municipios) {
  const uf = UF_DO_NOME[estado]
  if (!uf) throw new Error(`Estado desconhecido na lista da Wikipedia: ${estado}`)
  const m = achar(uf, nome, 'Lista de 100 mil')
  if (m.capital) continue
  const n = porEstado.get(uf) ?? 0
  if (n >= MEDIAS_POR_ESTADO) continue
  porEstado.set(uf, n + 1)
  incluir(m)
}

// 3. Cidades-sede dos clubes reais brasileiros (o usuario pode fundar um rival na mesma cidade)
const base = JSON.parse(readFileSync('src/dados/baseReal.json', 'utf8')) as { clubes: Array<{ pais: string; uf: string | null; sede: { cidade: string } }> }
for (const clube of base.clubes) {
  if (clube.pais !== 'BRA' || !clube.uf) continue
  incluir(achar(clube.uf, clube.sede.cidade, 'Sede de clube real'))
}

// 4. Reforcos dos estados pequenos
for (const nome of escolhidasDoDf) incluir(achar('DF', nome, 'Regiao do DF'))
for (const [uf, nomes] of Object.entries(REFORCOS)) for (const nome of nomes) incluir(achar(uf, nome, 'Reforco'))

const cidades = [...escolhidas.values()]
  .sort((a, b) => a.uf.localeCompare(b.uf) || a.nome.localeCompare(b.nome, 'pt-BR'))
  .map((m) => [m.nome, m.uf, m.lat, m.lng, m.capital ? 1 : 0] as const)

const saida = {
  fonte: 'Coordenadas e população: IBGE (dados abertos), via kelvins/municipios-brasileiros (licença MIT) e Wikipedia (CC BY-SA 4.0)',
  formato: '[nome, uf, latitude, longitude, capital]',
  cidades,
}
writeFileSync('src/dados/cidades.json', JSON.stringify(saida).replace(/\],\[/g, '],\n[') + '\n')
console.log(`${cidades.length} cidades gravadas em src/dados/cidades.json`)
