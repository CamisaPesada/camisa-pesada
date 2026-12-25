// Forja do Clube (Marco 2, opcao B aprovada pelo dono em 2026-12-15): passo a passo
// 1. Nome e cidade, 2. Forma, 3. Fundo e cores, 4. Simbolo, 5. Retoques (Bancada do Artista),
// 6. Uniforme titular, 7. Uniforme reserva (Estudio de Uniformes), 8. Arquetipo (contrato do tecnico) e a Cerimonia de Fundacao. Aqui fica so a logica pura: o rascunho (guardado no navegador para
// sobreviver ao F5), a receita do escudo (guardada no banco para reabrir a Forja) e as sugestoes.
import type { Arquetipo, Clube, DadosIdentidade, Liga, ReceitaEscudo, Uniforme } from '../tipos/dominio'
import { lerArquetipo } from './arquetipos'
import { acharCidade, cidadesDoEstado } from './cidades'
import { gerarIdentidadeProvisoria, gerarSigla } from './clubesIA'
import { divisaoDeEntrada } from './copa'
import { DIVISAO_DE_ENTRADA } from './divisoes'
import {
  comporEscudo,
  RETOQUES_VAZIOS,
  retoquesValidos,
  type Retoques,
} from './editorEscudo'
import {
  gerarEscudo,
  LISTA_MOLDURAS,
  LISTA_PADROES_ESCUDO,
  LISTA_SIMBOLOS,
  type MolduraId,
  type OpcoesEscudo,
  type PadraoEscudo,
  type SimboloId,
} from './escudo'
import { semAcentos } from './formatacao'
import { situacaoEdicao } from './identidadeClube'
import { PALETA_RETRO } from './paleta'
import { criarRng, hashSeed } from './prng'
import { ehPadraoMeioAMeio, lerUniforme, uniformesParecidos } from './uniforme'

export const PASSOS_FORJA = ['Nome e cidade', 'Forma', 'Fundo e cores', 'Símbolo', 'Retoques', 'Uniforme titular', 'Uniforme reserva', 'Arquétipo'] as const
export const PASSO_TITULAR = 5
export const PASSO_RESERVA = 6
export const PASSO_ARQUETIPO = 7
export const ULTIMO_PASSO = PASSOS_FORJA.length - 1

/** Escolhas do escudo nos passos 2 a 4 (a sigla vem do passo 1). */
export type EscolhasEscudo = Omit<OpcoesEscudo, 'sigla'>

export interface RascunhoForja {
  versao: 1
  passo: number
  nome: string
  sigla: string
  estado: string
  cidade: string
  fundacao: number
  lema: string
  nomeEstadio: string
  escudo: EscolhasEscudo
  retoques: Retoques
  titular: Uniforme
  reserva: Uniforme
  /** Camisas que o tecnico ja mexeu no Estudio; as outras acompanham as cores do escudo (camisasComCoresDoEscudo). */
  camisasMexidas: CamisasMexidas
  /** Contrato escolhido no passo 8 (so vai para o banco ao fundar; depois e definitivo). */
  arquetipo: Arquetipo | null
}

export interface CamisasMexidas {
  titular: boolean
  reserva: boolean
}

export interface UniformesForja {
  titular: Uniforme
  reserva: Uniforme
}

const CHAVE_RASCUNHO = 'camisapesada_forja_'

export function chaveRascunho(clubeId: string): string {
  return CHAVE_RASCUNHO + clubeId
}

const corValida = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < PALETA_RETRO.length

/** Le escolhas de escudo vindas de fora (banco ou navegador); null se algo nao bate. */
export function lerEscolhas(x: unknown): EscolhasEscudo | null {
  if (!x || typeof x !== 'object') return null
  const e = x as Record<string, unknown>
  if (!LISTA_MOLDURAS.includes(e.moldura as MolduraId)) return null
  if (!LISTA_PADROES_ESCUDO.includes(e.padrao as PadraoEscudo)) return null
  if (e.simbolo !== null && !LISTA_SIMBOLOS.includes(e.simbolo as SimboloId)) return null
  if (![e.primaria, e.secundaria, e.detalhe, e.anel].every(corValida)) return null
  return {
    moldura: e.moldura as MolduraId,
    padrao: e.padrao as PadraoEscudo,
    primaria: e.primaria as number,
    secundaria: e.secundaria as number,
    detalhe: e.detalhe as number,
    anel: e.anel as number,
    simbolo: e.simbolo as SimboloId | null,
  }
}

export function receitaDoRascunho(r: RascunhoForja): ReceitaEscudo {
  return { ...r.escudo, retoques: r.retoques }
}

/** Receita gravada no banco -> escolhas + retoques (null se for de outra versao ou estiver estragada). */
export function lerReceita(receita: unknown): { escudo: EscolhasEscudo; retoques: Retoques } | null {
  const escudo = lerEscolhas(receita)
  const retoques = (receita as { retoques?: unknown } | null)?.retoques
  if (!escudo || !retoquesValidos(retoques)) return null
  return { escudo, retoques }
}

/** Sigla na faixa enquanto o usuario ainda digita (menos de 3 letras: completa com espaco). */
function siglaDoDesenho(sigla: string): string {
  return sigla.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3).padEnd(3, ' ')
}

export function opcoesDoRascunho(r: Pick<RascunhoForja, 'escudo' | 'sigla'>): OpcoesEscudo {
  return { ...r.escudo, sigla: siglaDoDesenho(r.sigla) }
}

/** Escudo montado nos passos 2 a 4, sem os retoques. */
export function escudoMontado(r: Pick<RascunhoForja, 'escudo' | 'sigla'>) {
  return gerarEscudo(opcoesDoRascunho(r))
}

/** Escudo final: montado + retoques a mao. */
export function escudoFinal(r: Pick<RascunhoForja, 'escudo' | 'sigla' | 'retoques'>) {
  return comporEscudo(escudoMontado(r), r.retoques)
}

/** Sorteio do botao "Sortear de novo" (mesma liga + mesmo tecnico + variacao = mesmo escudo). */
export function sortearEscolhas(seedLiga: number, perfilId: string, variacao: number): EscolhasEscudo {
  const { opcoesEscudo } = gerarIdentidadeProvisoria(hashSeed(seedLiga, perfilId, 'forja', variacao), 'XXX')
  const { sigla: _sigla, ...escolhas } = opcoesEscudo
  return escolhas
}

/** Sigla sugerida a partir do nome (3 letras, sem repetir as da liga). */
export function siglaSugerida(nome: string, usadas: Set<string>): string {
  const limpo = semAcentos(nome).toUpperCase().replace(/[^A-Z ]/g, '').trim()
  if (limpo.length < 3) return ''
  return gerarSigla(limpo, usadas, criarRng(hashSeed('sigla', limpo)))
}

interface Contexto {
  clube: Clube
  seedLiga: number
  perfilId: string
  apelido: string
  siglasUsadas: Set<string>
  anoAtual: number
}

/**
 * Rascunho com que a Forja abre: o clube do tecnico (com a receita salva, se houver) ou uma vaga
 * nova com sugestoes (nome do apelido, sigla, cidade da vaga) e o escudo provisorio sorteado.
 */
export function rascunhoInicial({ clube, seedLiga, perfilId, apelido, siglasUsadas, anoAtual }: Contexto): RascunhoForja {
  const meu = clube.donoId === perfilId
  const salvo = meu ? lerReceita(clube.receitaEscudo) : null
  const escudo = salvo?.escudo ?? sortearEscolhas(seedLiga, perfilId, 0)
  const provisorios = uniformesProvisorios(seedLiga, perfilId)
  if (meu) {
    const rascunho: RascunhoForja = {
      versao: 1,
      passo: 0,
      nome: clube.nome,
      sigla: clube.sigla,
      estado: clube.estado,
      cidade: clube.cidade,
      fundacao: clube.fundacao,
      lema: clube.lema,
      nomeEstadio: clube.forjaConcluida ? clube.nomeEstadio : '',
      escudo,
      retoques: salvo?.retoques ?? RETOQUES_VAZIOS,
      titular: lerUniforme(clube.uniformeTitular) ?? provisorios.titular,
      reserva: lerUniforme(clube.uniformeReserva) ?? provisorios.reserva,
      // Clube ja fundado: as camisas sao as que o tecnico escolheu (nunca repinta)
      camisasMexidas: { titular: clube.forjaConcluida, reserva: clube.forjaConcluida },
      arquetipo: clube.arquetipo,
    }
    return camisasComCoresDoEscudo(rascunho)
  }
  const nome = `${apelido} F.C.`.slice(0, 28)
  const naLista = acharCidade(clube.estado, clube.cidade)
  const cidade = naLista ?? cidadesDoEstado('SP')[0]
  return camisasComCoresDoEscudo({
    versao: 1,
    passo: 0,
    nome,
    sigla: siglaSugerida(nome, siglasUsadas),
    estado: cidade.uf,
    cidade: cidade.nome,
    fundacao: anoAtual,
    lema: '',
    nomeEstadio: '',
    escudo,
    retoques: RETOQUES_VAZIOS,
    ...provisorios,
    camisasMexidas: { titular: false, reserva: false },
    arquetipo: null,
  })
}

/**
 * Camisas ja nas cores do clube (pedido do dono em 2026-12-25): enquanto o tecnico nao mexe numa camisa no
 * Estudio, a titular usa a cor do fundo do escudo (primaria) como principal e a da faixa (secundaria) como
 * segunda cor, e a reserva as mesmas invertidas; a terceira e a da sigla e do simbolo (o mesmo do botao "Usar as
 * cores do escudo"). Padrao, gola, manga e patrocinio continuam os sorteados. Se a inversao fizer as duas se
 * confundirem em campo (padrao meio a meio com as cores trocadas), a camisa nao mexida que esta em meio a meio
 * vira lisa, para nao abrir o Estudio com o aviso de "parecidas". Camisa mexida nunca muda.
 */
export function camisasComCoresDoEscudo(r: RascunhoForja): RascunhoForja {
  const { titular: tMexida, reserva: rMexida } = r.camisasMexidas
  if (tMexida && rMexida) return r
  const p = PALETA_RETRO[r.escudo.primaria]
  const s = PALETA_RETRO[r.escudo.secundaria]
  const d = PALETA_RETRO[r.escudo.detalhe]
  let titular = tMexida ? r.titular : { ...r.titular, cores: [p, s, d] as [string, string, string] }
  let reserva = rMexida ? r.reserva : { ...r.reserva, cores: [s, p, d] as [string, string, string] }
  if (uniformesParecidos(titular, reserva)) {
    if (!tMexida && ehPadraoMeioAMeio(titular.padrao)) titular = { ...titular, padrao: 'liso' }
    if (!rMexida && ehPadraoMeioAMeio(reserva.padrao)) reserva = { ...reserva, padrao: 'liso' }
  }
  return { ...r, titular, reserva }
}

/** Uniformes com que a vaga nova comeca: os do escudo provisorio sorteado (os mesmos gravados ao assinar). */
export function uniformesProvisorios(seedLiga: number, perfilId: string): UniformesForja {
  const { uniformeTitular, uniformeReserva } = gerarIdentidadeProvisoria(hashSeed(seedLiga, perfilId, 'forja', 0), 'XXX')
  return { titular: uniformeTitular, reserva: uniformeReserva }
}

/**
 * Le o rascunho guardado no navegador; null se nao existir ou estiver estragado.
 * Rascunho de antes do Estudio de Uniformes (sem titular/reserva) recebe os uniformes do clube;
 * rascunho de antes dos Arquetipos (ou com um arquetipo que nao existe) volta sem contrato escolhido.
 */
export function lerRascunho(texto: string | null, uniformes: UniformesForja): RascunhoForja | null {
  if (!texto) return null
  let x: unknown
  try {
    x = JSON.parse(texto)
  } catch {
    return null
  }
  if (!x || typeof x !== 'object') return null
  const r = x as Record<string, unknown>
  const textos = ['nome', 'sigla', 'estado', 'cidade', 'lema', 'nomeEstadio'] as const
  if (r.versao !== 1 || !textos.every((k) => typeof r[k] === 'string')) return null
  if (!Number.isInteger(r.passo) || (r.passo as number) < 0 || (r.passo as number) > ULTIMO_PASSO) return null
  if (!Number.isInteger(r.fundacao)) return null
  const escudo = lerEscolhas(r.escudo)
  if (!escudo || !retoquesValidos(r.retoques)) return null
  const titular = r.titular === undefined ? uniformes.titular : lerUniforme(r.titular)
  const reserva = r.reserva === undefined ? uniformes.reserva : lerUniforme(r.reserva)
  if (!titular || !reserva) return null
  // Rascunho de antes das camisas nas cores do escudo: quem ja passou pelo Estudio fica com as que tem
  const passou = (r.passo as number) > PASSO_TITULAR
  const lida = r.camisasMexidas as Partial<CamisasMexidas> | undefined
  const camisasMexidas: CamisasMexidas = {
    titular: typeof lida?.titular === 'boolean' ? lida.titular : passou,
    reserva: typeof lida?.reserva === 'boolean' ? lida.reserva : passou,
  }
  return {
    versao: 1,
    passo: r.passo as number,
    nome: r.nome as string,
    sigla: r.sigla as string,
    estado: r.estado as string,
    cidade: r.cidade as string,
    fundacao: r.fundacao as number,
    lema: r.lema as string,
    nomeEstadio: r.nomeEstadio as string,
    escudo,
    retoques: r.retoques as Retoques,
    titular,
    reserva,
    camisasMexidas,
    arquetipo: lerArquetipo(r.arquetipo),
  }
}

/** Identidade pronta para salvar (coordenadas da cidade escolhida na lista). */
export function identidadeDoRascunho(r: RascunhoForja): DadosIdentidade {
  const cidade = acharCidade(r.estado, r.cidade)
  return {
    nome: r.nome,
    sigla: r.sigla,
    estado: r.estado,
    cidade: r.cidade,
    lat: cidade?.lat ?? Number.NaN,
    lng: cidade?.lng ?? Number.NaN,
    fundacao: r.fundacao,
    lema: r.lema,
    nomeEstadio: r.nomeEstadio,
    escudo: escudoFinal(r),
    receitaEscudo: receitaDoRascunho(r),
    uniformeTitular: r.titular,
    uniformeReserva: r.reserva,
  }
}

export interface BloqueioForja {
  motivo: string
  /** Para onde mandar o tecnico (a Forja do proprio clube ou a vaga que esta livre agora). */
  irPara: Clube | null
}

/**
 * Se o tecnico pode abrir a Forja deste clube (null = pode). Mesmas regras do lobby e do banco:
 * editar so o proprio clube (com o limite por temporada) e criar so numa vaga livre da Serie C
 * (qualquer clube real da Serie C ainda da IA pode ser substituido).
 */
export function bloqueioDaForja(
  clube: Clube | undefined,
  clubes: readonly Clube[],
  liga: Pick<Liga, 'status' | 'temporadaAtual' | 'rodadaAtual'> & Partial<Pick<Liga, 'modo'>>,
  perfilId: string,
): BloqueioForja | null {
  if (!clube) return { motivo: 'Esta vaga não existe nesta liga.', irPara: null }
  if (clube.donoId === perfilId) {
    const s = situacaoEdicao(clube, liga)
    return s.pode ? null : { motivo: s.motivo, irPara: null }
  }
  if (clube.donoId !== null) return { motivo: `O ${clube.nome} já tem técnico.`, irPara: null }
  const meu = clubes.find((c) => c.donoId === perfilId)
  if (meu) return { motivo: `Você já comanda o ${meu.nome} nesta liga.`, irPara: meu }
  if (liga.status !== 'lobby') return { motivo: 'Esta liga já começou: as vagas estão fechadas.', irPara: null }
  if (clube.divisao !== divisaoDeEntrada(liga.modo)) return { motivo: `Toda carreira começa na Série ${DIVISAO_DE_ENTRADA}.`, irPara: null }
  return null
}
