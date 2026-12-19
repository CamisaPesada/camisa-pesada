// Banco de jogadores: preparo deterministico (idade, potencial, tracos, precos)
// e gerador do Elenco Ficticio de Teste (120 Atletas).
import type { JogadorImportado, NovoJogador, OrigemJogador, Posicao } from '../tipos/dominio'
import { OVR_MAXIMO, OVR_MINIMO, precoBasePorOvr, salarioPorRodada } from './economia'
import { criarRng, hashSeed, type Rng } from './prng'
import { sortearTracos } from './tracos'

function limitar(valor: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, valor))
}

/** Idade e potencial oculto sorteados de forma coerente com o OVR. */
function sortearIdadePotencial(rng: Rng, overall: number): { idade: number; potencial: number } {
  // Craques tendem a estar no auge (24-30); OVR baixo tem mais jovens e veteranos
  const media = overall >= 82 ? 27 : 25
  const idade = limitar(Math.round(rng.normal(media, 4.2)), 17, 36)
  let ganho: number
  if (idade <= 20) ganho = rng.inteiro(6, 16)
  else if (idade <= 23) ganho = rng.inteiro(3, 10)
  else if (idade <= 26) ganho = rng.inteiro(0, 5)
  else if (idade <= 29) ganho = rng.inteiro(0, 2)
  else ganho = 0
  return { idade, potencial: limitar(overall + ganho, overall, 99) }
}

/**
 * Transforma linhas importadas em jogadores prontos para o banco.
 * Mesma seed da liga + mesma lista = mesmos tracos/idades em qualquer navegador.
 */
export function prepararJogadores(
  seedLiga: number,
  importados: readonly JogadorImportado[],
  origem: OrigemJogador,
  deslocamento = 0,
): NovoJogador[] {
  return importados.map((j, i) => {
    const rng = criarRng(hashSeed(seedLiga, 'jogador', deslocamento + i, j.nome, j.posicao))
    const overall = limitar(Math.round(j.overall), OVR_MINIMO, OVR_MAXIMO)
    const { idade, potencial } = sortearIdadePotencial(rng, overall)
    const precoBase = precoBasePorOvr(overall)
    return {
      nome: j.nome.trim(),
      posicao: j.posicao,
      overall,
      potencial,
      idade,
      tracos: sortearTracos(rng, idade),
      precoBase,
      salario: salarioPorRodada(precoBase),
      valorMercado: precoBase,
      origem,
    }
  })
}

// ---------------------------------------------------------------------
// Elenco ficticio de teste
// ---------------------------------------------------------------------
const PRENOMES: readonly string[] = [
  'João', 'Pedro', 'Lucas', 'Mateus', 'Gabriel', 'Rafael', 'Thiago', 'Bruno', 'Diego', 'Felipe',
  'Gustavo', 'Henrique', 'Igor', 'Júlio', 'Leandro', 'Marcelo', 'Nicolas', 'Otávio', 'Paulo', 'Renato',
  'Samuel', 'Tiago', 'Vinícius', 'Wesley', 'Yuri', 'André', 'Caio', 'Danilo', 'Everton', 'Fábio',
  'Guilherme', 'Hugo', 'Ítalo', 'Jefferson', 'Kauã', 'Luiz', 'Murilo', 'Nathan', 'Otacílio', 'Raul',
  'Sérgio', 'Valdir', 'Wellington', 'Adriano', 'Cícero', 'Douglas', 'Edson', 'Fernando', 'Geraldo', 'Heitor',
]

const SOBRENOMES: readonly string[] = [
  'Silva', 'Santos', 'Oliveira', 'Souza', 'Lima', 'Pereira', 'Ferreira', 'Costa', 'Rodrigues', 'Almeida',
  'Nascimento', 'Carvalho', 'Araújo', 'Ribeiro', 'Gomes', 'Martins', 'Rocha', 'Barbosa', 'Cardoso', 'Teixeira',
  'Moreira', 'Mendes', 'Cavalcanti', 'Nogueira', 'Bezerra', 'Freitas', 'Pinheiro', 'Macedo', 'Batista', 'Moura',
  'Dantas', 'Brandão', 'Fontes', 'Sampaio', 'Tavares', 'Vieira', 'Quintana', 'Siqueira', 'Lacerda', 'Prates',
]

const APELIDOS: readonly string[] = [
  'Pedrinho', 'Tiquinho', 'Dudu', 'Biro', 'Zé Roberto', 'Juninho', 'Didi', 'Toninho', 'Careca', 'Bebeto',
  'Cacau', 'Fumaça', 'Pelezinho', 'Tchê', 'Nenê', 'Formiga', 'Canhoto', 'Xuxa', 'Bolinha', 'Paçoca',
  'Galego', 'Dentinho', 'Magrão', 'Cabeção', 'Foguete', 'Ratinho', 'Pipoca', 'Tatu', 'Mosquito', 'Bigode',
]

const REGIONAIS: readonly string[] = [
  'Paraíba', 'Baiano', 'Gaúcho', 'Mineiro', 'Pernambuco', 'Carioca', 'Paulista', 'Potiguar', 'Goiano', 'Capixaba',
]

/** Quantidade por posicao no elenco de teste (total 120). */
const DISTRIBUICAO: ReadonlyArray<readonly [Posicao, number]> = [
  ['GOL', 12],
  ['ZAG', 24],
  ['LAT', 20],
  ['VOL', 18],
  ['MEI', 22],
  ['ATA', 24],
]

export function gerarNome(rng: Rng): string {
  const estilo = rng.proximo()
  if (estilo < 0.55) return `${rng.escolher(PRENOMES)} ${rng.escolher(SOBRENOMES)}`
  if (estilo < 0.8) return rng.escolher(APELIDOS)
  return `${rng.escolher(PRENOMES.slice(0, 30))} ${rng.escolher(REGIONAIS)}`
}

/** Gera 120 atletas ficticios com OVR equilibrado (poucos craques, muitos medianos). */
export function gerarElencoFicticio(seed: number): JogadorImportado[] {
  const rng = criarRng(hashSeed(seed, 'elenco-ficticio'))
  const nomesUsados = new Set<string>()
  const lista: JogadorImportado[] = []
  for (const [posicao, quantidade] of DISTRIBUICAO) {
    for (let i = 0; i < quantidade; i++) {
      let nome = gerarNome(rng)
      let tentativa = 0
      while (nomesUsados.has(nome) && tentativa < 40) {
        nome = gerarNome(rng)
        tentativa++
      }
      if (nomesUsados.has(nome)) nome = `${nome} ${nomesUsados.size}`
      nomesUsados.add(nome)
      // Curva: ~8% craques (84-93), ~30% bons (72-83), resto entre 55 e 71
      const sorteio = rng.proximo()
      let overall: number
      if (sorteio < 0.08) overall = rng.inteiro(84, 93)
      else if (sorteio < 0.38) overall = rng.inteiro(72, 83)
      else overall = limitar(Math.round(rng.normal(64, 4.5)), 52, 71)
      lista.push({ nome, posicao, overall })
    }
  }
  return lista
}
