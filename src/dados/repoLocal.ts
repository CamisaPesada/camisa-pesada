// MODO LOCAL DE TESTE (sem chaves do Supabase).
// Guarda tudo no localStorage deste navegador e avisa outras abas via BroadcastChannel.
// Cada ABA e um "amigo" diferente (sessao no sessionStorage), otimo para testar o lobby.
// As regras espelham as funcoes RPC do supabase_schema.sql.
import { serieDoClube } from '../lib/competicoes'
import { MSG_ARQ_CLUBE, problemaNoArquetipo } from '../lib/arquetipos'
import * as mercadoAberto from './mercadoAbertoLocal'
import { sincronizarContratos, type AvisoClube, type ObservacaoLocal } from './contratosLocal'
import type { PropostaIA } from '../lib/propostasIA'
import type { PropostaTroca } from '../lib/mercadoAberto'
import { edicaoLivre, escudoValido, mudouDeCidade, normalizarIdentidade, problemaNaIdentidade, situacaoEdicao } from '../lib/identidadeClube'
import { ligaRealParaCriar } from '../lib/ligaPrecificada'
import { duracaoNoConfig } from '../lib/duracaoPartida'
import { MSG_COPA_SEM_FINANCAS, divisaoDeEntrada } from '../lib/copa'
import { vagaAutomatica } from '../lib/vagaAutomatica'
import { hashSeed, novaSeedAleatoria } from '../lib/prng'
import { MSG_CODIGO, MSG_CRIADOR_NAO_SAI, MSG_SEM_CLUBE, MSG_SO_CRIADOR, codigoConfere, saidaDaLiga } from '../lib/saidaLiga'
import { MAX_PATROCINIO, lerUniforme } from '../lib/uniforme'
import { DURACAO_OBRA_RODADAS, NOME_SETOR, campeonatoEmAndamento } from '../lib/estadio/obras'
import { MSG_FINANCAS, PLANO, PLANOS_EMPRESTIMO, custoProximaObra, problemaNoEmprestimo, problemaParaComecarObra, simularEmprestimo, ECONOMIA_DAS_LIGAS_NOVAS, INGRESSOS, MSG_INGRESSO_INVALIDO } from '../lib/financas'
import type { Clube, IdoloLegado, Jogador, LancamentoExtrato, Liga, LigaResumo, NovaLiga, Partida, Perfil, Rivalidade, TransferenciaIA, Trofeu } from '../tipos/dominio'
import { darLanceDividaLocal, type LeilaoDividaLocal } from './leilaoDividaLocal'
import { carregarBanco } from './bancoReal'
import { BASE_DAS_LIGAS_NOVAS, comBase } from '../lib/atributos'
import { carregarMundoLocal } from './mundoLocal'
import { trazerClubeDoMundo } from './copasLocal'
import * as mercadoLocal from './mercadoLocal'
import * as temporadaLocal from './temporadaLocal'
import { MSG_TEMPORADA } from '../lib/temporada/rodada'
import * as preJogoLocal from './preJogoLocal'
import { assumirAusenteAoVivo, entrarAoVivo, sincronizarAoVivo } from './aoVivoLocal'
import type { MercadoLocal } from './mercadoLocal'
import { comDebounce, gerarCodigoLiga, gerarId, type Repositorio } from './repositorio'

// v2 (passo 5): clubes e jogadores reais (realId/forcaReal). Os dados de teste da v1 ficam para tras.
const CHAVE_BANCO = 'camisapesada_local_v2'
const CHAVE_SESSAO = 'camisapesada_local_sessao'
const CANAL = 'camisapesada_local'

interface PerfilLocal extends Perfil {
  pinHash: number
}

interface BancoLocal {
  perfis: PerfilLocal[]
  ligas: Liga[]
  clubes: Clube[]
  jogadores: Jogador[]
  /** Mercado Inicial (criado na primeira abertura; bancos antigos nao tem). */
  mercado?: MercadoLocal
  /** Extrato das obras e do Banco (bancos antigos nao tem). */
  extrato?: Array<LancamentoExtrato & { clubeId: string }>
  /** Calendario e jogos da temporada (Marco 5c; bancos antigos nao tem). */
  partidas?: Partida[]
  /** Rodadas com as contas ja fechadas ("ligaId:temporada:rodada"). */
  financasRodadas?: string[]
  /** Sala de Trofeus (Marco 5d; bancos antigos nao tem). */
  trofeus?: Trofeu[]
  /** Salas da Rodada (bancos antigos nao tem). */
  salasRodada?: temporadaLocal.SalaLocal[]
  /** Mercado durante e entre temporadas (Marco 6; bancos antigos nao tem). */
  propostasTroca?: PropostaTroca[]
  peneiras?: mercadoAberto.PeneiraLocal[]
  /** Pre-jogo RPG, classicos e Legado (Marco 6; bancos antigos nao tem). */
  preparos?: temporadaLocal.PreparoLocal[]
  rivalidades?: Array<Rivalidade & { ligaId: string }>
  legado?: Array<IdoloLegado & { ligaId: string }>
  /** Leilao da Divida e Vai e vem da IA (bancos antigos nao tem). */
  leiloesDivida?: LeilaoDividaLocal[]
  transferenciasIA?: Array<TransferenciaIA & { ligaId: string }>
  /** Negociacao no Mercado Aberto (bancos antigos nao tem). */
  negociacoes?: mercadoAberto.NegociacaoLocal[]
  /** Contratos, propostas da IA, de olho e avisos do sininho (bancos antigos nao tem). */
  propostasIA?: PropostaIA[]
  observacoes?: ObservacaoLocal[]
  avisos?: AvisoClube[]
}

function lerBanco(): BancoLocal {
  try {
    const bruto = localStorage.getItem(CHAVE_BANCO)
    if (bruto) {
      const banco = JSON.parse(bruto) as BancoLocal
      // Ligas gravadas antes dos modos de jogo (2026-12-21) sao Carreira
      for (const l of banco.ligas) {
        l.modo ??= 'carreira'
        l.copa ??= null
      }
      return banco
    }
  } catch {
    // Banco corrompido: recomeca vazio
  }
  return { perfis: [], ligas: [], clubes: [], jogadores: [] }
}

function gravarBanco(banco: BancoLocal): void {
  // Contrato novo a cada chegada a um clube de tecnico (o gatilho jogadores_contrato do banco)
  sincronizarContratos(banco)
  localStorage.setItem(CHAVE_BANCO, JSON.stringify(banco))
}

const ouvintes = new Map<string, Set<() => void>>()
const canal = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CANAL) : null
canal?.addEventListener('message', (evento: MessageEvent<{ ligaId: string }>) => {
  ouvintes.get(evento.data.ligaId)?.forEach((fn) => fn())
})

// Presenca no modo local: cada ABA aberta avisa "estou aqui" a cada 2 s pelo BroadcastChannel;
// quem nao avisa ha mais de 5 s saiu (fechou a aba ou caiu).
const CANAL_PRESENCA = 'camisapesada_local_presenca'
const PULSO_PRESENCA_MS = 2000
const VALIDADE_PRESENCA_MS = 5000

function ouvirPresencaLocal(ligaId: string, perfilId: string, aoMudar: (online: string[]) => void): () => void {
  if (typeof BroadcastChannel === 'undefined') {
    aoMudar([perfilId])
    return () => undefined
  }
  const canalPresenca = new BroadcastChannel(CANAL_PRESENCA)
  const vistos = new Map<string, number>()
  let ultimo = ''
  const avisar = () => {
    const agora = Date.now()
    const online = [perfilId, ...[...vistos].filter(([id, t]) => id !== perfilId && agora - t < VALIDADE_PRESENCA_MS).map(([id]) => id)].sort()
    const chave = online.join(',')
    if (chave !== ultimo) {
      ultimo = chave
      aoMudar(online)
    }
  }
  const pulsar = (saiu = false) => canalPresenca.postMessage({ ligaId, perfilId, saiu })
  canalPresenca.addEventListener('message', (evento: MessageEvent<{ ligaId: string; perfilId: string; saiu: boolean }>) => {
    if (evento.data.ligaId !== ligaId) return
    if (evento.data.saiu) vistos.delete(evento.data.perfilId)
    else vistos.set(evento.data.perfilId, Date.now())
    avisar()
  })
  const intervalo = window.setInterval(() => {
    pulsar()
    avisar()
  }, PULSO_PRESENCA_MS)
  pulsar()
  avisar()
  return () => {
    window.clearInterval(intervalo)
    pulsar(true)
    canalPresenca.close()
  }
}

function avisarMudanca(ligaId: string): void {
  ouvintes.get(ligaId)?.forEach((fn) => fn())
  canal?.postMessage({ ligaId })
}

/** Le, muda o Mercado e grava de uma vez (como uma transacao); avisa as outras abas. */
/**
 * Liga com as copas da Carreira: a tabela mundial precisa estar carregada antes de qualquer acao que
 * possa sortear o calendario, avancar as copas ou virar a temporada (copasLocal le a copia carregada).
 */
async function prepararCopas(ligaId: string): Promise<void> {
  if (lerBanco().ligas.find((l) => l.id === ligaId)?.copas) await carregarMundoLocal()
}

function mudarMercado(ligaId: string, mudar: (banco: BancoLocal) => void): void {
  const banco = lerBanco()
  mudar(banco)
  gravarBanco(banco)
  avisarMudanca(ligaId)
}

type Lancar = (tipo: string, descricao: string, valor: number) => void

/** Muda o clube do tecnico da sessao e grava os lancamentos do extrato de uma vez. */
function mudarFinancas(clubeId: string, mudar: (clube: Clube, liga: Liga, lancar: Lancar) => void): Clube {
  const uid = sessionStorage.getItem(CHAVE_SESSAO)
  const banco = lerBanco()
  const clube = banco.clubes.find((c) => c.id === clubeId)
  const liga = banco.ligas.find((l) => l.id === clube?.ligaId)
  if (!uid || !clube || !liga) throw new Error('Clube não encontrado.')
  if (clube.donoId !== uid) throw new Error('Só o técnico do clube decide as finanças.')
  // bancos antigos do modo local nao tem os campos da economia
  clube.obra ??= null
  clube.emprestimo ??= null
  clube.rodadasNoVermelho ??= 0
  const extrato = (banco.extrato ??= [])
  mudar(clube, liga, (tipo, descricao, valor) => {
    extrato.push({ id: gerarId(), clubeId, temporada: liga.temporadaAtual, rodada: liga.rodadaAtual, tipo, descricao, valor, criadoEm: new Date().toISOString() })
  })
  gravarBanco(banco)
  avisarMudanca(liga.id)
  return { ...clube }
}

/** Acao do Mercado durante a temporada: grava o banco e avisa as telas das ligas mexidas. */
function mudarMercadoAberto<T>(acao: (banco: BancoLocal, uid: string | null, comecou: (liga: Liga) => boolean) => T): T {
  const banco = lerBanco()
  const antes = new Map(banco.jogadores.map((j) => [j.id, j.clubeId]))
  const r = acao(banco, sessionStorage.getItem(CHAVE_SESSAO), (liga) => temporadaLocal.rodadaJaComecou(banco, liga))
  gravarBanco(banco)
  const ligas = new Set(banco.jogadores.filter((j) => antes.get(j.id) !== j.clubeId).map((j) => j.ligaId))
  for (const l of banco.ligas) ligas.add(l.id)
  for (const id of ligas) avisarMudanca(id)
  return r
}

function resumir(banco: BancoLocal, liga: Liga): LigaResumo {
  return {
    ...liga,
    criadorApelido: banco.perfis.find((p) => p.id === liga.criadorId)?.apelido ?? '?',
    vagasHumanas: banco.clubes.filter((c) => c.ligaId === liga.id && c.donoId).length,
    totalJogadores: banco.jogadores.filter((j) => j.ligaId === liga.id).length,
  }
}

function comApelidos(banco: BancoLocal, clube: Clube): Clube {
  return { ...clube, donoApelido: banco.perfis.find((p) => p.id === clube.donoId)?.apelido ?? null, prancheta: clube.prancheta ?? null }
}

/**
 * Trava entre abas (Web Locks): no Modo Local cada acao le o banco inteiro, muda e grava de volta. Duas
 * abas clicando ao mesmo tempo perdiam um dos cliques (auditoria SOC-01). Cada metodo do repositorio
 * roda sozinho; dentro dele, chamadas a outros metodos (this.x) usam o objeto original, sem nova trava.
 */
function comTravaEntreAbas(repo: Repositorio): Repositorio {
  const travas = typeof navigator !== 'undefined' ? navigator.locks : undefined
  if (!travas) return repo
  const alvo = repo as unknown as Record<string, unknown>
  const travado: Record<string, unknown> = { ...alvo }
  for (const [nome, valor] of Object.entries(alvo)) {
    if (typeof valor !== 'function' || nome.startsWith('ouvir')) continue
    const fn = valor as (...a: unknown[]) => unknown
    travado[nome] = (...args: unknown[]) => travas.request('camisapesada-banco-local', () => fn.apply(alvo, args))
  }
  return travado as unknown as Repositorio
}

export function criarRepoLocal(): Repositorio {
  return comTravaEntreAbas(criarRepoLocalSemTrava())
}

function criarRepoLocalSemTrava(): Repositorio {
  const perfilDaSessao = (): string | null => sessionStorage.getItem(CHAVE_SESSAO)

  return {
    modo: 'local',

    async sessaoAtual() {
      const id = perfilDaSessao()
      if (!id) return null
      const perfil = lerBanco().perfis.find((p) => p.id === id)
      return perfil ? { id: perfil.id, apelido: perfil.apelido } : null
    },

    async entrar(apelidoBruto, pin) {
      const apelido = apelidoBruto.trim()
      if (apelido.length < 2 || apelido.length > 20) throw new Error('O apelido precisa ter entre 2 e 20 caracteres.')
      if (!/^\d{4}$/.test(pin)) throw new Error('O PIN precisa ter exatamente 4 números.')
      const banco = lerBanco()
      const hash = hashSeed('pin', pin)
      const existente = banco.perfis.find((p) => p.apelido.toLowerCase() === apelido.toLowerCase())
      if (existente) {
        if (existente.pinHash !== hash) throw new Error(`PIN incorreto para o apelido "${existente.apelido}".`)
        sessionStorage.setItem(CHAVE_SESSAO, existente.id)
        return { id: existente.id, apelido: existente.apelido }
      }
      const novo: PerfilLocal = { id: gerarId(), apelido, pinHash: hash }
      banco.perfis.push(novo)
      gravarBanco(banco)
      sessionStorage.setItem(CHAVE_SESSAO, novo.id)
      return { id: novo.id, apelido: novo.apelido }
    },

    async sair() {
      sessionStorage.removeItem(CHAVE_SESSAO)
    },

    async listarLigasAbertas() {
      const banco = lerBanco()
      return banco.ligas
        .filter((l) => l.status === 'lobby')
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
        .map((l) => resumir(banco, l))
    },

    async listarMinhasLigas(perfilId) {
      const banco = lerBanco()
      const minhas = new Set(banco.clubes.filter((c) => c.donoId === perfilId).map((c) => c.ligaId))
      return banco.ligas
        .filter((l) => l.criadorId === perfilId || minhas.has(l.id))
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
        .map((l) => resumir(banco, l))
    },

    async criarLiga(perfil, dados: NovaLiga) {
      const banco = lerBanco()
      const codigosUsados = new Set(banco.ligas.map((l) => l.codigo))
      let codigo = gerarCodigoLiga()
      while (codigosUsados.has(codigo)) codigo = gerarCodigoLiga()
      const seed = novaSeedAleatoria()
      const liga: Liga = {
        id: gerarId(),
        codigo,
        nome: dados.nome,
        criadorId: perfil.id,
        formato: dados.formato,
        orcamentoInicial: dados.orcamentoInicial,
        modo: dados.modo,
        copa: dados.modo === 'copa' ? dados.copa : null,
        duracao: duracaoNoConfig(dados.duracao),
        // Copas da Carreira (Fases 3-5 do plano do mundo): toda liga nova da Carreira nasce com elas
        copas: dados.modo !== 'copa',
        // Economia 2 (Grupo 3 do teste dos amigos): so nas ligas novas da Carreira
        economia: dados.modo !== 'copa' ? ECONOMIA_DAS_LIGAS_NOVAS : undefined,
        // Banco v2 dos jogadores (2027-01-01): so nas ligas novas
        base: BASE_DAS_LIGAS_NOVAS,
        ritmoMercado: dados.ritmoMercado ?? 'normal',
        mataMataAB: dados.modo === 'copa' || dados.mataMataAB !== false,
        status: 'lobby',
        temporadaAtual: 1,
        rodadaAtual: 0,
        seed,
        criadoEm: new Date().toISOString(),
      }
      // Passo 5: os 64 clubes brasileiros reais e os seus elencos, com o preco da liga (Secao 9 do CLAUDE.md)
      const bancoReal = await carregarBanco(BASE_DAS_LIGAS_NOVAS)
      const real = comBase(BASE_DAS_LIGAS_NOVAS, () => ligaRealParaCriar(bancoReal, seed, liga.modo === 'copa' ? liga.copa : null))
      const clubes: Clube[] = real.clubes.map((c) => ({
        ...c,
        id: gerarId(),
        ligaId: liga.id,
        donoId: null,
        donoApelido: null,
        ehIa: true,
        arquetipo: null,
        forjaConcluida: false,
        identidadeEditadaTemporada: null,
        receitaEscudo: null,
        caixa: 0,
        moral: 70,
        entrosamento: 30,
        formacao: '4-4-2',
        postura: 'equilibrado',
        mantoSagrado: false,
        pressaoArquibancada: false,
        rituaisUsados: [],
        encerrouCompras: false,
        obra: null,
        emprestimo: null,
        rodadasNoVermelho: 0,
      }))
      const idDoClubeReal = new Map(clubes.map((c) => [c.realId, c.id]))
      const jogadores: Jogador[] = real.jogadores.map(({ clubeReal, ...j }) => ({
        ...j,
        id: gerarId(),
        ligaId: liga.id,
        clubeId: idDoClubeReal.get(clubeReal) ?? null,
      }))
      banco.ligas.push(liga)
      banco.clubes.push(...clubes)
      banco.jogadores.push(...jogadores)
      gravarBanco(banco)
      return liga
    },

    async buscarLigaPorCodigo(codigo) {
      const banco = lerBanco()
      const liga = banco.ligas.find((l) => l.codigo === codigo.trim().toUpperCase())
      return liga ? resumir(banco, liga) : null
    },

    async carregarLiga(ligaId) {
      const banco = lerBanco()
      const liga = banco.ligas.find((l) => l.id === ligaId)
      return liga ? resumir(banco, liga) : null
    },

    async listarClubes(ligaId) {
      const banco = lerBanco()
      return banco.clubes
        .filter((c) => c.ligaId === ligaId)
        .sort((a, b) => a.divisao.localeCompare(b.divisao) || a.vaga - b.vaga)
        .map((c) => comApelidos(banco, c))
    },

    async assumirVagaAutomatica(ligaId, dados) {
      const uid = perfilDaSessao()
      const banco = lerBanco()
      if (!uid || !banco.perfis.some((p) => p.id === uid)) throw new Error('Entre com seu apelido antes de assumir uma vaga.')
      const liga = banco.ligas.find((l) => l.id === ligaId)
      if (!liga) throw new Error('Liga não encontrada.')
      if (liga.status !== 'lobby') throw new Error('A liga já começou: as vagas foram fechadas.')
      if (banco.clubes.some((c) => c.ligaId === liga.id && c.donoId === uid)) throw new Error('Você já comanda um clube nesta liga.')
      const vaga = vagaAutomatica(banco.clubes.filter((c) => c.ligaId === liga.id), liga.modo)
      if (!vaga) throw new Error('Não sobrou vaga nesta liga: todos os clubes de entrada já têm técnico.')
      return this.assumirVaga(vaga.id, dados)
    },

    async assumirVaga(clubeId, dados) {
      const uid = perfilDaSessao()
      const banco = lerBanco()
      if (!uid || !banco.perfis.some((p) => p.id === uid)) throw new Error('Entre com seu apelido antes de assumir uma vaga.')
      const clube = banco.clubes.find((c) => c.id === clubeId)
      if (!clube) throw new Error('Vaga não encontrada.')
      const liga = banco.ligas.find((l) => l.id === clube.ligaId)
      if (!liga || liga.status !== 'lobby') throw new Error('A liga já começou: as vagas foram fechadas.')
      if (clube.donoId) throw new Error('Outro técnico acabou de assumir esta vaga. Escolha outra.')
      if (clube.divisao !== divisaoDeEntrada(liga.modo)) throw new Error('Os técnicos começam na Série C: escolha uma vaga da Série C.')
      if (banco.clubes.some((c) => c.ligaId === liga.id && c.donoId === uid)) throw new Error('Você já comanda um clube nesta liga.')
      const nome = dados.nome.trim()
      if (nome.length < 3 || nome.length > 28) throw new Error('O nome do clube precisa ter entre 3 e 28 caracteres.')
      const sigla = dados.sigla.trim().toUpperCase()
      if (!/^[A-Z]{3}$/.test(sigla)) throw new Error('A sigla precisa ter 3 letras (A-Z).')
      if (banco.clubes.some((c) => c.ligaId === liga.id && c.sigla === sigla && c.id !== clube.id)) {
        throw new Error(`A sigla ${sigla} já existe nesta liga.`)
      }
      if (!escudoValido(dados.escudo)) throw new Error('Escudo inválido: refaça o desenho.')
      if (!lerUniforme(dados.uniformeTitular) || !lerUniforme(dados.uniformeReserva)) {
        throw new Error(`Uniforme inválido: confira as cores e o patrocínio (até ${MAX_PATROCINIO} letras).`)
      }
      Object.assign(clube, {
        donoId: uid,
        ehIa: false,
        nome,
        sigla,
        estado: dados.estado,
        cidade: dados.cidade,
        lat: dados.lat,
        lng: dados.lng,
        escudo: dados.escudo,
        uniformeTitular: dados.uniformeTitular,
        uniformeReserva: dados.uniformeReserva,
        caixa: liga.orcamentoInicial,
        forjaConcluida: false,
        identidadeEditadaTemporada: null,
        receitaEscudo: null,
        arquetipo: null,
        // Igualdade inicial: todo tecnico comeca no estadio nivel 1, mesmo no lugar de um clube real
        estadio: { arquibancada: 1, gramado: 1, ct: 1, iluminacao: 1 },
      })
      if (clube.realId !== null) {
        // O clube real sai da liga: o amigo ganha um clube novo e o elenco real vai para o Leilao
        for (const j of banco.jogadores) if (j.clubeId === clube.id) j.clubeId = null
        Object.assign(clube, {
          realId: null,
          forcaReal: null,
          fundacao: new Date().getFullYear(),
          lema: '',
          nomeEstadio: `Campo Municipal de ${dados.cidade}`,
        })
      }
      gravarBanco(banco)
      avisarMudanca(liga.id)
      return comApelidos(banco, clube)
    },

    async definirArquetipo(clubeId, arquetipo) {
      const uid = perfilDaSessao()
      const banco = lerBanco()
      const clube = banco.clubes.find((c) => c.id === clubeId)
      const problema = problemaNoArquetipo(clube, uid, arquetipo)
      if (problema || !clube) throw new Error(problema ?? MSG_ARQ_CLUBE)
      clube.arquetipo = arquetipo
      gravarBanco(banco)
      avisarMudanca(clube.ligaId)
      return { ...clube }
    },

    async sairDaLiga(ligaId) {
      const uid = perfilDaSessao()
      const banco = lerBanco()
      const liga = banco.ligas.find((l) => l.id === ligaId)
      if (!uid || !liga) throw new Error('Liga não encontrada.')
      const clubes = banco.clubes.filter((c) => c.ligaId === ligaId)
      const saida = saidaDaLiga(liga, clubes, uid)
      if (saida?.acao === 'apagar') throw new Error(MSG_CRIADOR_NAO_SAI)
      if (!saida) throw new Error(MSG_SEM_CLUBE)
      if (saida.bloqueio) throw new Error(saida.bloqueio)
      const clube = clubes.find((c) => c.donoId === uid)
      if (!clube) throw new Error(MSG_SEM_CLUBE)
      Object.assign(clube, {
        donoId: null,
        ehIa: true,
        caixa: 0,
        forjaConcluida: false,
        arquetipo: null,
        identidadeEditadaTemporada: null,
        receitaEscudo: null,
      })
      gravarBanco(banco)
      avisarMudanca(ligaId)
    },

    async apagarLiga(ligaId, codigo) {
      const uid = perfilDaSessao()
      const banco = lerBanco()
      const liga = banco.ligas.find((l) => l.id === ligaId)
      if (!uid || !liga) throw new Error('Liga não encontrada.')
      if (liga.criadorId !== uid) throw new Error(MSG_SO_CRIADOR)
      if (!codigoConfere(liga, codigo)) throw new Error(MSG_CODIGO)
      const saida = saidaDaLiga(liga, banco.clubes.filter((c) => c.ligaId === ligaId), uid)
      if (saida?.bloqueio) throw new Error(saida.bloqueio)
      banco.ligas = banco.ligas.filter((l) => l.id !== ligaId)
      banco.clubes = banco.clubes.filter((c) => c.ligaId !== ligaId)
      banco.jogadores = banco.jogadores.filter((j) => j.ligaId !== ligaId)
      gravarBanco(banco)
      avisarMudanca(ligaId)
    },

    async salvarIdentidade(clubeId, dados) {
      const uid = perfilDaSessao()
      if (!uid) throw new Error('Entre com seu apelido antes de mudar o clube.')
      const banco = lerBanco()
      const clube = banco.clubes.find((c) => c.id === clubeId)
      if (!clube) throw new Error('Clube não encontrado.')
      if (clube.donoId !== uid) throw new Error('Só o técnico do clube pode mudar a identidade dele.')
      const liga = banco.ligas.find((l) => l.id === clube.ligaId)
      if (!liga) throw new Error('Liga não encontrada.')
      const siglas = new Set(banco.clubes.filter((c) => c.ligaId === liga.id && c.id !== clube.id).map((c) => c.sigla))
      const problema = problemaNaIdentidade(dados, siglas, new Date().getFullYear())
      if (problema) throw new Error(problema)
      const situacao = situacaoEdicao(clube, liga)
      const livre = edicaoLivre(liga)
      if (!livre && mudouDeCidade(clube, dados)) throw new Error('A cidade do clube não muda depois que o campeonato começa.')
      if (!situacao.pode) throw new Error(situacao.motivo)
      const d = normalizarIdentidade(dados)
      Object.assign(clube, {
        nome: d.nome,
        sigla: d.sigla,
        estado: d.estado,
        cidade: d.cidade,
        lat: d.lat,
        lng: d.lng,
        fundacao: d.fundacao,
        lema: d.lema,
        nomeEstadio: d.nomeEstadio,
        escudo: d.escudo,
        receitaEscudo: d.receitaEscudo,
        uniformeTitular: d.uniformeTitular,
        uniformeReserva: d.uniformeReserva,
        forjaConcluida: true,
        identidadeEditadaTemporada: livre ? clube.identidadeEditadaTemporada : liga.temporadaAtual,
      })
      gravarBanco(banco)
      avisarMudanca(liga.id)
      return comApelidos(banco, clube)
    },

    async listarJogadores(ligaId) {
      return lerBanco()
        .jogadores.filter((j) => j.ligaId === ligaId)
        .sort((a, b) => b.overall - a.overall || a.id.localeCompare(b.id))
    },

    async importarJogadores(ligaId, jogadores, aoProgredir) {
      const uid = perfilDaSessao()
      const banco = lerBanco()
      const liga = banco.ligas.find((l) => l.id === ligaId)
      if (!liga || liga.criadorId !== uid) throw new Error('Apenas o dono da liga pode importar jogadores.')
      banco.jogadores.push(...jogadores.map((j) => ({ ...j, id: gerarId(), ligaId, clubeId: null, realId: null })))
      gravarBanco(banco)
      aoProgredir?.(jogadores.length, jogadores.length)
      avisarMudanca(ligaId)
      return jogadores.length
    },

    async limparJogadoresLivres(ligaId) {
      const uid = perfilDaSessao()
      const banco = lerBanco()
      const liga = banco.ligas.find((l) => l.id === ligaId)
      if (!liga || liga.criadorId !== uid) throw new Error('Apenas o dono da liga pode limpar o banco de jogadores.')
      const antes = banco.jogadores.length
      banco.jogadores = banco.jogadores.filter((j) => !(j.ligaId === ligaId && j.clubeId === null))
      gravarBanco(banco)
      avisarMudanca(ligaId)
      return antes - banco.jogadores.length
    },

    ouvirLiga(ligaId, aoMudar) {
      const aviso = comDebounce(aoMudar, 150)
      if (!ouvintes.has(ligaId)) ouvintes.set(ligaId, new Set())
      ouvintes.get(ligaId)?.add(aviso.disparar)
      return () => {
        aviso.cancelar()
        ouvintes.get(ligaId)?.delete(aviso.disparar)
      }
    },

    // ---- Mercado Inicial (mesmas regras das funcoes RPC; relogio do navegador) ----
    async abrirMercado(ligaId) {
      await prepararCopas(ligaId)
      mudarMercado(ligaId, (b) => mercadoLocal.abrirMercado(b, ligaId, perfilDaSessao(), Date.now()))
    },
    async estadoMercado(ligaId) {
      return mercadoLocal.estadoMercado(lerBanco(), ligaId, perfilDaSessao(), Date.now())
    },
    async marcarInteresse(jogadorId, marcar) {
      const ligaId = lerBanco().jogadores.find((j) => j.id === jogadorId)?.ligaId ?? ''
      await prepararCopas(ligaId)
      mudarMercado(ligaId, (b) => mercadoLocal.marcarInteresse(b, jogadorId, marcar, perfilDaSessao(), Date.now()))
    },
    async confirmarAlvos(ligaId) {
      await prepararCopas(ligaId)
      mudarMercado(ligaId, (b) => mercadoLocal.confirmarAlvos(b, ligaId, perfilDaSessao(), Date.now()))
    },
    async avancarMercado(ligaId) {
      await prepararCopas(ligaId)
      mudarMercado(ligaId, (b) => mercadoLocal.avancarMercado(b, ligaId, Date.now()))
    },
    async darLance(leilaoId, valor) {
      const b = lerBanco()
      const rodadaId = b.mercado?.leiloes.find((l) => l.id === leilaoId)?.rodadaId
      const ligaId = b.mercado?.rodadas.find((r) => r.id === rodadaId)?.ligaId ?? ''
      await prepararCopas(ligaId)
      mudarMercado(ligaId, (x) => mercadoLocal.darLance(x, leilaoId, valor, perfilDaSessao(), Date.now()))
    },
    async encerrarCompras(ligaId) {
      await prepararCopas(ligaId)
      mudarMercado(ligaId, (b) => mercadoLocal.encerrarCompras(b, ligaId, perfilDaSessao(), Date.now()))
    },
    async completarEEncerrarMercado(ligaId) {
      await prepararCopas(ligaId)
      mudarMercado(ligaId, (b) => mercadoLocal.completarEEncerrar(b, ligaId, perfilDaSessao()))
    },
    async marcarPronto(ligaId, pronto) {
      await prepararCopas(ligaId)
      mudarMercado(ligaId, (b) => mercadoLocal.marcarPronto(b, ligaId, pronto, perfilDaSessao(), Date.now()))
    },
    async comecarSemQuemFalta(ligaId) {
      await prepararCopas(ligaId)
      mudarMercado(ligaId, (b) => mercadoLocal.comecarSemQuemFalta(b, ligaId, perfilDaSessao(), Date.now()))
    },
    async pausarMercado(ligaId) {
      await prepararCopas(ligaId)
      mudarMercado(ligaId, (b) => mercadoLocal.pausarMercado(b, ligaId, perfilDaSessao(), Date.now()))
    },
    async retomarMercado(ligaId) {
      await prepararCopas(ligaId)
      mudarMercado(ligaId, (b) => mercadoLocal.retomarMercado(b, ligaId, perfilDaSessao(), Date.now()))
    },
    async definirLanceAutomatico(leilaoId, teto) {
      const b = lerBanco()
      const rodadaId = b.mercado?.leiloes.find((l) => l.id === leilaoId)?.rodadaId
      const ligaId = b.mercado?.rodadas.find((r) => r.id === rodadaId)?.ligaId ?? ''
      await prepararCopas(ligaId)
      mudarMercado(ligaId, (x) => mercadoLocal.definirLanceAutomatico(x, leilaoId, teto, perfilDaSessao(), Date.now()))
    },
    ouvirMercado(ligaId, aoMudar) {
      // no modo local o mesmo aviso cobre a liga e o Mercado
      return this.ouvirLiga(ligaId, aoMudar)
    },
    ouvirMesa(ligaId, aoReceber) {
      // Cada aba e um tecnico: o BroadcastChannel entrega para as outras abas (e para outros ouvintes
      // desta aba, que ignoram o que e do proprio perfil)
      if (typeof BroadcastChannel === 'undefined') return { enviar: () => undefined, parar: () => undefined }
      const c = new BroadcastChannel(`camisapesada_local_mesa_${ligaId}`)
      c.addEventListener('message', (evento: MessageEvent<unknown>) => aoReceber(evento.data))
      return { enviar: (mensagem) => c.postMessage(mensagem), parar: () => c.close() }
    },
    ouvirPresenca(ligaId, perfilId, aoMudar) {
      return ouvirPresencaLocal(ligaId, perfilId, aoMudar)
    },

    // ---- Economia (mesmas regras e mensagens das RPCs iniciar_obra, pegar_emprestimo e quitar_emprestimo)
    async iniciarObra(clubeId, setor) {
      return mudarFinancas(clubeId, (clube, liga, lancar) => {
        if (liga.modo === 'copa') throw new Error(MSG_COPA_SEM_FINANCAS)
        const problema = problemaParaComecarObra(liga.status, clube.estadio, clube.obra, setor, clube.caixa)
        if (problema) throw new Error(problema)
        const custo = custoProximaObra(clube.estadio, setor) ?? 0
        clube.caixa -= custo
        clube.obra = { setor, rodadasRestantes: DURACAO_OBRA_RODADAS }
        lancar('estadio', `Obra: ${NOME_SETOR[setor]} (nível ${clube.estadio[setor] + 1})`, -custo)
      })
    },
    async pegarEmprestimo(clubeId, plano, valor) {
      return mudarFinancas(clubeId, (clube, liga, lancar) => {
        if (liga.modo === 'copa') throw new Error(MSG_COPA_SEM_FINANCAS)
        if (!PLANOS_EMPRESTIMO.includes(plano) && plano !== 'socorro') throw new Error('Plano de empréstimo inválido.')
        const problema = problemaNoEmprestimo({
          temporadaEmAndamento: campeonatoEmAndamento(liga.status),
          caixa: clube.caixa,
          divisao: serieDoClube(clube.divisao),
          emprestimo: clube.emprestimo,
          valor,
          plano,
          economia: liga.economia,
        })
        if (problema) throw new Error(problema)
        clube.emprestimo = simularEmprestimo(valor, plano)
        clube.caixa += valor
        lancar('emprestimo', `Empréstimo do Banco (plano ${PLANO[plano].nome})`, valor)
      })
    },
    async definirIngresso(clubeId, ingresso) {
      return mudarFinancas(clubeId, (clube, liga) => {
        if (liga.modo === 'copa') throw new Error(MSG_COPA_SEM_FINANCAS)
        if (!INGRESSOS.includes(ingresso)) throw new Error(MSG_INGRESSO_INVALIDO)
        clube.ingresso = ingresso
      })
    },
    async quitarEmprestimo(clubeId) {
      return mudarFinancas(clubeId, (clube, _liga, lancar) => {
        if (!clube.emprestimo) throw new Error(MSG_FINANCAS.semEmprestimo)
        const saldo = clube.emprestimo.saldo
        if (clube.caixa < saldo) throw new Error(MSG_FINANCAS.semDinheiroQuitar)
        clube.caixa -= saldo
        clube.emprestimo = null
        lancar('quitacao', 'Empréstimo quitado', -saldo)
      })
    },
    // ---- Temporada (mesmas regras e mensagens de registrar_partida, concluir_rodada e salvar_prancheta)
    async listarPartidas(ligaId, temporada) {
      await prepararCopas(ligaId)
      const banco = lerBanco()
      const liga = banco.ligas.find((l) => l.id === ligaId)
      // Liga local que fechou o Mercado antes do calendario existir: ganha o calendario agora
      if (liga?.status === 'temporada' && !(banco.partidas ?? []).some((p) => p.ligaId === ligaId)) {
        mudarMercado(ligaId, (b) => {
          const l = b.ligas.find((x) => x.id === ligaId)
          if (l) temporadaLocal.gerarCalendario(b, l)
        })
        return this.listarPartidas(ligaId, temporada)
      }
      return (banco.partidas ?? [])
        .filter((p) => p.ligaId === ligaId && p.temporada === temporada)
        .sort((a, b) => a.rodada - b.rodada || a.divisao.localeCompare(b.divisao))
        // Jogos de bancos locais anteriores ao Marco 5d nao tem fase, grupo nem penaltis
        .map((p) => ({ ...p, fase: p.fase ?? 'pontos_corridos', grupo: p.grupo ?? null, penaltis: p.penaltis ?? null, gols: p.gols.map((g) => ({ ...g })) }))
    },
    async salvarPrancheta(clubeId, prancheta) {
      const uid = perfilDaSessao()
      const banco = lerBanco()
      const clube = banco.clubes.find((c) => c.id === clubeId)
      if (!uid || !clube || clube.donoId !== uid) throw new Error('Só o técnico do clube mexe na prancheta.')
      if (typeof prancheta !== 'object' || prancheta === null || Array.isArray(prancheta) || JSON.stringify(prancheta).length > 8000) throw new Error('Prancheta inválida.')
      if (temporadaLocal.pranchetaTravada(banco, clubeId)) throw new Error(MSG_TEMPORADA.pranchetaTravada)
      clube.prancheta = prancheta
      gravarBanco(banco)
      avisarMudanca(clube.ligaId)
    },
    async registrarPartida(partidaId, resultado) {
      const banco = lerBanco()
      const feita = temporadaLocal.registrarPartida(banco, partidaId, resultado, perfilDaSessao())
      gravarBanco(banco)
      avisarMudanca(feita.ligaId)
      return feita
    },
    async concluirRodada(ligaId, rodada, resultadosIA) {
      await prepararCopas(ligaId)
      const banco = lerBanco()
      const aberta = temporadaLocal.concluirRodada(banco, ligaId, rodada, resultadosIA, perfilDaSessao())
      gravarBanco(banco)
      avisarMudanca(ligaId)
      return aberta
    },
    ouvirPartidas(ligaId, aoMudar) {
      return this.ouvirLiga(ligaId, aoMudar)
    },
    async salaDaRodada(ligaId) {
      return temporadaLocal.salaDaRodada(lerBanco(), ligaId, perfilDaSessao())
    },
    async marcarProntoRodada(ligaId, pronto) {
      const banco = lerBanco()
      temporadaLocal.marcarProntoRodada(banco, ligaId, pronto, perfilDaSessao())
      gravarBanco(banco)
      avisarMudanca(ligaId)
    },
    async comecarRodadaSemQuemFalta(ligaId) {
      const banco = lerBanco()
      temporadaLocal.comecarRodadaSemQuemFalta(banco, ligaId, perfilDaSessao())
      gravarBanco(banco)
      avisarMudanca(ligaId)
    },
    ouvirSalaDaRodada(ligaId, aoMudar) {
      return this.ouvirLiga(ligaId, aoMudar)
    },
    async mercadoComprar(jogadorId) {
      mudarMercadoAberto((b, uid, comecou) => mercadoAberto.comprarNoMercadoAberto(b, jogadorId, uid, comecou))
    },
    async mercadoOfertar(jogadorId, oferta) {
      return mudarMercadoAberto((b, uid, comecou) => mercadoAberto.ofertarLocal(b, jogadorId, oferta, uid, comecou))
    },
    async mercadoPechinchar(jogadorId) {
      return mudarMercadoAberto((b, uid, comecou) => mercadoAberto.pechincharLocal(b, jogadorId, uid, comecou))
    },
    async minhasNegociacoes(ligaId) {
      return mercadoAberto.minhasNegociacoesLocal(lerBanco(), ligaId, sessionStorage.getItem(CHAVE_SESSAO))
    },
    async mercadoVender(jogadorId) {
      return mudarMercadoAberto((b, uid, comecou) => mercadoAberto.venderParaIA(b, jogadorId, uid, comecou))
    },
    async pagarMulta(jogadorId) {
      mudarMercadoAberto((b, uid, comecou) => mercadoAberto.pagarMultaLocal(b, jogadorId, uid, comecou))
    },
    async renovarContrato(jogadorId) {
      mudarMercadoAberto((b, uid) => mercadoAberto.renovarContratoLocal(b, jogadorId, uid))
    },
    async listarPropostasIA(ligaId) {
      return mercadoAberto.propostasIADoClube(lerBanco(), ligaId, sessionStorage.getItem(CHAVE_SESSAO)).map((p) => ({ ...p }))
    },
    async responderPropostaIA(propostaId, aceitar) {
      mudarMercadoAberto((b, uid, comecou) => mercadoAberto.responderPropostaIALocal(b, propostaId, aceitar, uid, comecou))
    },
    async contrapropostaIA(propostaId, valor) {
      return mudarMercadoAberto((b, uid, comecou) => mercadoAberto.contrapropostaIALocal(b, propostaId, valor, uid, comecou))
    },
    async observarJogador(jogadorId, observar) {
      mudarMercadoAberto((b, uid) => mercadoAberto.observarLocal(b, jogadorId, observar, uid))
    },
    async listarDeOlho(ligaId) {
      const banco = lerBanco()
      return mercadoAberto.deOlhoLocal(banco, ligaId, sessionStorage.getItem(CHAVE_SESSAO), (id) => banco.perfis.find((p) => p.id === id)?.apelido ?? 'Um técnico')
    },
    async listarAvisos(ligaId) {
      return mercadoAberto.avisosDoClube(lerBanco(), ligaId, sessionStorage.getItem(CHAVE_SESSAO)).map((a) => ({ ...a }))
    },
    async listarPropostasTroca(ligaId) {
      return (lerBanco().propostasTroca ?? [])
        .filter((p) => p.ligaId === ligaId)
        .sort((a, b) => (a.criadaEm < b.criadaEm ? 1 : -1))
        .map((p) => ({ ...p, oferecidos: [...p.oferecidos], pedidos: [...p.pedidos] }))
    },
    async proporTroca(paraClubeId, oferecidos, pedidos, dinheiro) {
      return mudarMercadoAberto((b, uid, comecou) => mercadoAberto.proporTrocaLocal(b, paraClubeId, oferecidos, pedidos, dinheiro, uid, comecou))
    },
    async responderTroca(propostaId, aceitar) {
      mudarMercadoAberto((b, uid, comecou) => mercadoAberto.responderTrocaLocal(b, propostaId, aceitar, uid, comecou))
    },
    async cancelarTroca(propostaId) {
      mudarMercadoAberto((b, uid) => mercadoAberto.cancelarTrocaLocal(b, propostaId, uid))
    },
    async peneiraDaTemporada(ligaId) {
      return mercadoAberto.peneiraDoClube(lerBanco(), ligaId, perfilDaSessao())
    },
    async abrirPeneira(ligaId, nivel) {
      return mudarMercadoAberto((b, uid, comecou) => mercadoAberto.abrirPeneiraLocal(b, ligaId, nivel, uid, comecou))
    },
    async escolherNaPeneira(ligaId, indice) {
      mudarMercadoAberto((b, uid) => mercadoAberto.escolherNaPeneiraLocal(b, ligaId, indice, uid))
    },
    async listarLeiloesDivida(ligaId) {
      return (lerBanco().leiloesDivida ?? [])
        .filter((l) => l.ligaId === ligaId)
        .sort((a, b) => (a.criadoEm < b.criadoEm ? 1 : a.criadoEm > b.criadoEm ? -1 : 0))
        .slice(0, 20)
        .map(({ criadoEm: _criado, ...l }) => l)
    },
    async darLanceDivida(leilaoId, clubeId, valor) {
      mudarMercadoAberto((b, uid) => darLanceDividaLocal(b, leilaoId, clubeId, valor, uid))
    },
    async trazerClubeDoMundo(ligaId, realId) {
      await carregarMundoLocal()
      const uid = perfilDaSessao()
      const banco = lerBanco()
      const liga = banco.ligas.find((l) => l.id === ligaId)
      const membro = !!uid && !!liga && (liga.criadorId === uid || banco.clubes.some((c) => c.ligaId === ligaId && c.donoId === uid))
      if (!membro || !liga) throw new Error('Só quem joga nesta liga usa o mercado mundial.')
      const id = trazerClubeDoMundo(banco, liga, realId)
      gravarBanco(banco)
      avisarMudanca(ligaId)
      return id
    },
    async listarTransferenciasIA(ligaId) {
      return (lerBanco().transferenciasIA ?? [])
        .filter((t) => t.ligaId === ligaId)
        .slice(-60)
        .reverse()
        .map(({ ligaId: _liga, ...t }) => t)
    },
    async aoVivoEntrar(partidaId, versao) {
      const banco = lerBanco()
      const r = entrarAoVivo(banco, partidaId, versao, perfilDaSessao(), (liga) => temporadaLocal.rodadaJaComecou(banco, liga))
      gravarBanco(banco)
      return r
    },
    async aoVivoSincronizar(partidaId, comandos, selar, desde) {
      const banco = lerBanco()
      const r = sincronizarAoVivo(banco, partidaId, comandos, selar, desde, perfilDaSessao())
      gravarBanco(banco)
      return r
    },
    async aoVivoAssumirAusente(partidaId) {
      const banco = lerBanco()
      const r = assumirAusenteAoVivo(banco, partidaId, perfilDaSessao())
      gravarBanco(banco)
      return r
    },
    ouvirAoVivo(partidaId, aoMudar) {
      if (typeof BroadcastChannel === 'undefined') return { avisar: () => undefined, parar: () => undefined }
      const c = new BroadcastChannel(`camisapesada_local_ao_vivo_${partidaId}`)
      c.onmessage = () => aoMudar()
      return { avisar: () => c.postMessage('mudou'), parar: () => c.close() }
    },
    async listarTrofeus(ligaId) {
      return (lerBanco().trofeus ?? []).filter((t) => t.ligaId === ligaId).map((t) => ({ ...t }))
    },
    async marcarAposentadoria(jogadorId, aposentar) {
      const banco = lerBanco()
      temporadaLocal.marcarAposentadoria(banco, jogadorId, aposentar, perfilDaSessao())
      gravarBanco(banco)
      const j = banco.jogadores.find((x) => x.id === jogadorId)
      if (j) avisarMudanca(j.ligaId)
    },
    async escolherLegado(jogadorId, escolha) {
      const banco = lerBanco()
      preJogoLocal.escolherLegadoLocal(banco, jogadorId, escolha, perfilDaSessao())
      gravarBanco(banco)
      const j = banco.jogadores.find((x) => x.id === jogadorId)
      if (j) avisarMudanca(j.ligaId)
    },
    async listarLegado(ligaId) {
      return (lerBanco().legado ?? []).filter((l) => l.ligaId === ligaId).map(({ ligaId: _liga, ...l }) => l)
    },
    async listarRivalidades(ligaId) {
      return (lerBanco().rivalidades ?? []).filter((r) => r.ligaId === ligaId).map((r) => ({ clubeAId: r.clubeAId, clubeBId: r.clubeBId, origem: r.origem }))
    },
    async preparosDoJogo(partidaId) {
      return preJogoLocal.preparosDoJogoLocal(lerBanco(), partidaId, perfilDaSessao())
    },
    async responderEvento(partidaId, evento, aceito) {
      const banco = lerBanco()
      preJogoLocal.responderEventoLocal(banco, partidaId, evento, aceito, perfilDaSessao())
      gravarBanco(banco)
      const p = banco.partidas?.find((x) => x.id === partidaId)
      if (p) avisarMudanca(p.ligaId)
    },
    async salvarPreparo(partidaId, preparo) {
      const banco = lerBanco()
      preJogoLocal.salvarPreparoLocal(banco, partidaId, preparo, perfilDaSessao())
      gravarBanco(banco)
      const p = banco.partidas?.find((x) => x.id === partidaId)
      if (p) avisarMudanca(p.ligaId)
    },
    async confirmarVirada(ligaId) {
      const banco = lerBanco()
      temporadaLocal.confirmarVirada(banco, ligaId, perfilDaSessao())
      gravarBanco(banco)
      avisarMudanca(ligaId)
    },
    async virarTemporada(ligaId) {
      await prepararCopas(ligaId)
      const banco = lerBanco()
      const nova = temporadaLocal.virarTemporada(banco, ligaId, perfilDaSessao())
      gravarBanco(banco)
      avisarMudanca(ligaId)
      return nova
    },
    async listarExtrato(clubeId, temporada) {
      const banco = lerBanco()
      const clube = banco.clubes.find((c) => c.id === clubeId)
      const liga = banco.ligas.find((l) => l.id === clube?.ligaId)
      if (!clube || !liga) return []
      const guardados = (banco.extrato ?? []).filter((l) => l.clubeId === clubeId && l.temporada === temporada)
      // O Mercado do modo local nao lanca cada compra no extrato: a diferenca entra numa linha so
      const linhas: LancamentoExtrato[] = []
      if (clube.donoId && temporada === 1) {
        linhas.push({ id: `${clubeId}-orcamento`, temporada, rodada: null, tipo: 'orcamento_inicial', descricao: 'Orçamento inicial da diretoria', valor: liga.orcamentoInicial, criadoEm: liga.criadoEm })
        const mercado = clube.caixa - liga.orcamentoInicial - guardados.reduce((t, l) => t + l.valor, 0)
        if (mercado !== 0) {
          linhas.push({ id: `${clubeId}-mercado`, temporada, rodada: null, tipo: 'compra', descricao: 'Mercado Inicial (compras e vendas)', valor: mercado, criadoEm: liga.criadoEm })
        }
      }
      return [...linhas, ...guardados.map(({ clubeId: _c, ...l }) => l)]
    },
  }
}
