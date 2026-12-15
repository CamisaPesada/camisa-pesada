// Preenchimento automatico por IA: 64 clubes (20 na Serie A, 20 na B e 24 na C) com nomes
// brasileiros coerentes, sedes reais, escudos pixel art e uniformes distintos.
// 100% deterministico pela seed da liga (Regra R2).
import type { Divisao, NovoClube } from '../tipos/dominio'
import { CLUBES_POR_DIVISAO, DIVISOES, TOTAL_CLUBES } from './divisoes'
import { CIDADES_SEDE, type Cidade } from './geografia'
import { CORES_DETALHE_CLARAS, gerarEscudo, sortearEscudo, sortearOpcoesEscudo } from './escudo'
import { semAcentos } from './formatacao'
import { PALETA_RETRO } from './paleta'
import { criarRng, hashSeed, type Rng } from './prng'
import { sortearUniformeReserva, sortearUniformeTitular } from './uniforme'


const PREFIXOS: readonly string[] = [
  'Esporte Clube', 'Sport Club', 'Clube Atlético', 'Associação Atlética', 'Grêmio Esportivo',
  'Sociedade Esportiva', 'União', 'Operário', 'Ferroviário', 'Independente', 'Comercial',
  'Estrela', 'Atlético', 'Real', 'Desportiva', 'Recreativo',
]

const MASCOTES: readonly string[] = [
  'Tubarões', 'Carcarás', 'Leões', 'Jacarés', 'Gaviões', 'Lobos-Guará', 'Corujas', 'Onças',
  'Falcões', 'Tucanos', 'Piranhas', 'Capivaras', 'Tamanduás', 'Sucuris', 'Seriemas', 'Guarás',
  'Sabiás', 'Jaguatiricas', 'Araras', 'Pintados',
]

const SUFIXOS: readonly string[] = ['Futebol Clube', 'Esporte Clube', 'Atlético Clube', 'F.C.', 'E.C.']

const LEMAS: readonly string[] = [
  'Raça, Amor e Paixão', 'Nunca Desistir', 'Força do Interior', 'Glória e Tradição',
  'Unidos Venceremos', 'Garra e Coração', 'Pela Camisa', 'Honra e Suor', 'Sangue no Olho',
  'Aqui Ninguém Passa', 'Orgulho da Cidade', 'Fé, Bola e Arquibancada', 'Lutar Até o Fim',
  'Tradição Não Se Compra', 'O Gigante Acordou', 'Coragem e Lealdade',
]

/** Combinacoes classicas [primaria, secundaria, detalhe] (indices da PALETA_RETRO). */
const COMBOS_CORES: ReadonlyArray<readonly [number, number, number]> = [
  [4, 0, 1], [10, 1, 8], [13, 1, 8], [0, 1, 1], [6, 1, 9], [8, 10, 1], [15, 1, 8],
  [7, 0, 1], [17, 1, 8], [16, 4, 1], [4, 1, 8], [12, 8, 1], [14, 8, 1], [22, 1, 8],
  [9, 0, 1], [13, 4, 1], [11, 1, 8], [19, 0, 1], [16, 8, 1], [20, 8, 1], [5, 16, 1], [1, 0, 8],
]

/** Gera uma sigla de 3 letras a partir do nome da cidade, evitando repetidas. */
export function gerarSigla(base: string, usadas: Set<string>, rng: Rng): string {
  const palavras = semAcentos(base)
    .toUpperCase()
    .replace(/[^A-Z ]/g, ' ')
    .split(/\s+/)
    .filter((p) => p.length > 0 && !['DO', 'DA', 'DE', 'DOS', 'DAS', 'E'].includes(p))
  const junto = palavras.join('')
  const candidatas: string[] = []
  if (junto.length >= 3) candidatas.push(junto.slice(0, 3))
  if (palavras.length >= 2) {
    candidatas.push(palavras[0][0] + palavras[1].slice(0, 2))
    candidatas.push(palavras[0].slice(0, 2) + palavras[1][0])
  }
  if (palavras.length >= 3) candidatas.push(palavras[0][0] + palavras[1][0] + palavras[2][0])
  const consoantes = junto.replace(/[AEIOU]/g, '')
  if (consoantes.length >= 3) candidatas.push(consoantes.slice(0, 3))
  for (let i = 2; i < junto.length; i++) candidatas.push(junto.slice(0, 2) + junto[i])
  for (const s of candidatas) {
    if (s.length === 3 && !usadas.has(s)) return s
  }
  const letras = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
  for (;;) {
    const s = (junto[0] ?? 'X') + rng.escolher(letras.split('')) + rng.escolher(letras.split(''))
    if (!usadas.has(s)) return s
  }
}

function gerarNomeClube(rng: Rng, cidade: Cidade, usados: Set<string>): string {
  for (let tentativa = 0; tentativa < 20; tentativa++) {
    const estilo = rng.inteiro(0, 2)
    let nome: string
    if (estilo === 0) nome = `${rng.escolher(PREFIXOS)} ${cidade.nome}`
    else if (estilo === 1) nome = `${rng.escolher(MASCOTES)} de ${cidade.nome}`
    else nome = `${cidade.nome} ${rng.escolher(SUFIXOS)}`
    if (nome.length > 28) nome = `${cidade.nome} F.C.`
    if (!usados.has(nome)) return nome
  }
  return `${cidade.nome} ${usados.size}`
}

/** Divisao e vaga do i-esimo clube na ordem Serie A, B e C (as series podem ter tamanhos diferentes). */
export function divisaoEVagaDoIndice(indice: number): { divisao: Divisao; vaga: number } {
  let resto = indice
  for (const divisao of DIVISOES) {
    if (resto < CLUBES_POR_DIVISAO[divisao]) return { divisao, vaga: resto + 1 }
    resto -= CLUBES_POR_DIVISAO[divisao]
  }
  throw new Error(`Indice de clube fora da liga: ${indice}`)
}

/** Gera os clubes IA de uma liga a partir da seed (ordem: Serie A, B e C). */
export function gerarClubesIA(seedLiga: number): NovoClube[] {
  const rng = criarRng(hashSeed(seedLiga, 'clubes-ia'))
  const cidades = rng.embaralhar(CIDADES_SEDE).slice(0, TOTAL_CLUBES)
  const combinacoesUsadas = new Set<string>()
  const siglasUsadas = new Set<string>()
  const nomesUsados = new Set<string>()
  const clubes: NovoClube[] = []

  cidades.forEach((cidade, i) => {
    const r = criarRng(hashSeed(seedLiga, 'clube', i, cidade.nome))
    const { divisao, vaga } = divisaoEVagaDoIndice(i)
    const nome = gerarNomeClube(r, cidade, nomesUsados)
    nomesUsados.add(nome)
    const sigla = gerarSigla(cidade.nome, siglasUsadas, r)
    siglasUsadas.add(sigla)

    // Cores distintas: nunca repete a mesma (combo + padrao)
    let combo = r.escolher(COMBOS_CORES)
    let titular = sortearUniformeTitular(r, [
      PALETA_RETRO[combo[0]], PALETA_RETRO[combo[1]], PALETA_RETRO[combo[2]],
    ])
    for (let t = 0; t < 30 && combinacoesUsadas.has(`${combo.join('-')}|${titular.padrao}`); t++) {
      combo = r.escolher(COMBOS_CORES)
      titular = sortearUniformeTitular(r, [PALETA_RETRO[combo[0]], PALETA_RETRO[combo[1]], PALETA_RETRO[combo[2]]])
    }
    combinacoesUsadas.add(`${combo.join('-')}|${titular.padrao}`)

    const detalhe = CORES_DETALHE_CLARAS.includes(combo[2]) ? combo[2] : 1
    clubes.push({
      divisao,
      vaga,
      nome,
      sigla,
      estado: cidade.uf,
      cidade: cidade.nome,
      lat: cidade.lat,
      lng: cidade.lng,
      fundacao: r.inteiro(1901, 1995),
      lema: r.escolher(LEMAS),
      nomeEstadio: `Campo Municipal de ${cidade.nome}`,
      escudo: sortearEscudo(r, combo[0], combo[1], detalhe, sigla),
      uniformeTitular: titular,
      uniformeReserva: sortearUniformeReserva(r, titular),
    })
  })
  return clubes
}

/** Escudo e uniformes provisorios de um tecnico humano (refeitos na Forja do Clube). */
export function gerarIdentidadeProvisoria(seed: number, sigla: string) {
  const r = criarRng(hashSeed(seed, 'provisorio', sigla))
  const combo = r.escolher(COMBOS_CORES)
  const detalhe = CORES_DETALHE_CLARAS.includes(combo[2]) ? combo[2] : 1
  const titular = sortearUniformeTitular(r, [PALETA_RETRO[combo[0]], PALETA_RETRO[combo[1]], PALETA_RETRO[combo[2]]])
  // Mesma ordem de sorteio de sempre (Regra R2): as escolhas do escudo abrem a Forja do Clube
  const opcoesEscudo = sortearOpcoesEscudo(r, combo[0], combo[1], detalhe, sigla)
  return {
    escudo: gerarEscudo(opcoesEscudo),
    opcoesEscudo,
    uniformeTitular: titular,
    uniformeReserva: sortearUniformeReserva(r, titular),
  }
}
