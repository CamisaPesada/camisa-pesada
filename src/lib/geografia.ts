// Geografia real do Brasil: UFs, capitais e cidades-sede (coordenadas reais aproximadas).
// Usado no preenchimento por IA e, no Marco 4, no Mapa Vivo do Brasil.

export interface Cidade {
  nome: string
  uf: string
  lat: number
  lng: number
}

export interface UF {
  sigla: string
  nome: string
  regiao: 'Norte' | 'Nordeste' | 'Centro-Oeste' | 'Sudeste' | 'Sul'
  capital: Cidade
}

const uf = (sigla: string, nome: string, regiao: UF['regiao'], capital: string, lat: number, lng: number): UF => ({
  sigla,
  nome,
  regiao,
  capital: { nome: capital, uf: sigla, lat, lng },
})

export const UFS: readonly UF[] = [
  uf('AC', 'Acre', 'Norte', 'Rio Branco', -9.97, -67.81),
  uf('AL', 'Alagoas', 'Nordeste', 'Maceió', -9.67, -35.74),
  uf('AP', 'Amapá', 'Norte', 'Macapá', 0.03, -51.07),
  uf('AM', 'Amazonas', 'Norte', 'Manaus', -3.12, -60.02),
  uf('BA', 'Bahia', 'Nordeste', 'Salvador', -12.97, -38.51),
  uf('CE', 'Ceará', 'Nordeste', 'Fortaleza', -3.73, -38.53),
  uf('DF', 'Distrito Federal', 'Centro-Oeste', 'Brasília', -15.79, -47.88),
  uf('ES', 'Espírito Santo', 'Sudeste', 'Vitória', -20.32, -40.34),
  uf('GO', 'Goiás', 'Centro-Oeste', 'Goiânia', -16.69, -49.26),
  uf('MA', 'Maranhão', 'Nordeste', 'São Luís', -2.53, -44.3),
  uf('MT', 'Mato Grosso', 'Centro-Oeste', 'Cuiabá', -15.6, -56.1),
  uf('MS', 'Mato Grosso do Sul', 'Centro-Oeste', 'Campo Grande', -20.47, -54.62),
  uf('MG', 'Minas Gerais', 'Sudeste', 'Belo Horizonte', -19.92, -43.94),
  uf('PA', 'Pará', 'Norte', 'Belém', -1.46, -48.5),
  uf('PB', 'Paraíba', 'Nordeste', 'João Pessoa', -7.12, -34.86),
  uf('PR', 'Paraná', 'Sul', 'Curitiba', -25.43, -49.27),
  uf('PE', 'Pernambuco', 'Nordeste', 'Recife', -8.05, -34.88),
  uf('PI', 'Piauí', 'Nordeste', 'Teresina', -5.09, -42.8),
  uf('RJ', 'Rio de Janeiro', 'Sudeste', 'Rio de Janeiro', -22.91, -43.17),
  uf('RN', 'Rio Grande do Norte', 'Nordeste', 'Natal', -5.79, -35.21),
  uf('RS', 'Rio Grande do Sul', 'Sul', 'Porto Alegre', -30.03, -51.23),
  uf('RO', 'Rondônia', 'Norte', 'Porto Velho', -8.76, -63.9),
  uf('RR', 'Roraima', 'Norte', 'Boa Vista', 2.82, -60.67),
  uf('SC', 'Santa Catarina', 'Sul', 'Florianópolis', -27.59, -48.55),
  uf('SP', 'São Paulo', 'Sudeste', 'São Paulo', -23.55, -46.63),
  uf('SE', 'Sergipe', 'Nordeste', 'Aracaju', -10.91, -37.07),
  uf('TO', 'Tocantins', 'Norte', 'Palmas', -10.18, -48.33),
]

export const UF_POR_SIGLA: Record<string, UF> = Object.fromEntries(UFS.map((u) => [u.sigla, u]))

const c = (nome: string, ufSigla: string, lat: number, lng: number): Cidade => ({ nome, uf: ufSigla, lat, lng })

/** Cidades do interior que podem sediar clubes IA (alem das 27 capitais). */
const CIDADES_INTERIOR: readonly Cidade[] = [
  c('Campinas', 'SP', -22.91, -47.06), c('Ribeirão Preto', 'SP', -21.18, -47.81),
  c('Santos', 'SP', -23.96, -46.33), c('Sorocaba', 'SP', -23.5, -47.46),
  c('Bauru', 'SP', -22.31, -49.06), c('Piracicaba', 'SP', -22.73, -47.65),
  c('Rio Preto', 'SP', -20.82, -49.38), c('Presidente Prudente', 'SP', -22.12, -51.39),
  c('Araraquara', 'SP', -21.79, -48.18), c('Franca', 'SP', -20.54, -47.4),
  c('Niterói', 'RJ', -22.88, -43.1), c('Campos', 'RJ', -21.75, -41.32),
  c('Volta Redonda', 'RJ', -22.52, -44.1), c('Petrópolis', 'RJ', -22.51, -43.18),
  c('Uberlândia', 'MG', -18.92, -48.28), c('Juiz de Fora', 'MG', -21.76, -43.35),
  c('Montes Claros', 'MG', -16.73, -43.86), c('Ipatinga', 'MG', -19.47, -42.54),
  c('Uberaba', 'MG', -19.75, -47.93), c('Varginha', 'MG', -21.55, -45.43),
  c('Caxias do Sul', 'RS', -29.17, -51.18), c('Pelotas', 'RS', -31.77, -52.34),
  c('Santa Maria', 'RS', -29.68, -53.81), c('Passo Fundo', 'RS', -28.26, -52.41),
  c('Londrina', 'PR', -23.31, -51.16), c('Maringá', 'PR', -23.42, -51.94),
  c('Cascavel', 'PR', -24.96, -53.46), c('Ponta Grossa', 'PR', -25.09, -50.16),
  c('Foz do Iguaçu', 'PR', -25.55, -54.59), c('Joinville', 'SC', -26.3, -48.85),
  c('Blumenau', 'SC', -26.92, -49.07), c('Chapecó', 'SC', -27.1, -52.62),
  c('Criciúma', 'SC', -28.68, -49.37), c('Itajaí', 'SC', -26.91, -48.66),
  c('Feira de Santana', 'BA', -12.27, -38.97), c('Vitória da Conquista', 'BA', -14.86, -40.84),
  c('Juazeiro', 'BA', -9.41, -40.5), c('Ilhéus', 'BA', -14.79, -39.05),
  c('Caruaru', 'PE', -8.28, -35.98), c('Petrolina', 'PE', -9.39, -40.5),
  c('Juazeiro do Norte', 'CE', -7.21, -39.31), c('Sobral', 'CE', -3.69, -40.35),
  c('Anápolis', 'GO', -16.33, -48.95), c('Rio Verde', 'GO', -17.79, -50.92),
  c('Santarém', 'PA', -2.44, -54.71), c('Marabá', 'PA', -5.37, -49.12),
  c('Campina Grande', 'PB', -7.23, -35.88), c('Mossoró', 'RN', -5.19, -37.34),
  c('Imperatriz', 'MA', -5.53, -47.49), c('Rondonópolis', 'MT', -16.47, -54.64),
  c('Sinop', 'MT', -11.86, -55.5), c('Dourados', 'MS', -22.22, -54.81),
  c('Vila Velha', 'ES', -20.33, -40.29), c('Cachoeiro', 'ES', -20.85, -41.11),
  c('Arapiraca', 'AL', -9.75, -36.66), c('Itabaiana', 'SE', -10.69, -37.43),
  c('Araguaína', 'TO', -7.19, -48.21), c('Parintins', 'AM', -2.63, -56.74),
  c('Parnaíba', 'PI', -2.9, -41.78), c('Ji-Paraná', 'RO', -10.88, -61.95),
]

/** Todas as cidades possiveis de sede (capitais + interior). */
export const CIDADES_SEDE: readonly Cidade[] = [...UFS.map((u) => u.capital), ...CIDADES_INTERIOR]

export function cidadesDaUf(ufSigla: string): Cidade[] {
  return CIDADES_SEDE.filter((cidade) => cidade.uf === ufSigla)
}
