// Tela 1 (parte 1): Entrada com apelido/PIN, Criar Nova Liga e lista de ligas abertas.
import { Database, DoorOpen, KeyRound, LogOut, Plus, RefreshCw, Trophy, Users } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { BotaoTema } from '../componentes/BotaoTema'
import { Carregando } from '../componentes/Carregando'
import { LogoCamisaPesada, LogoDeitado } from '../componentes/LogoCamisaPesada'
import { Modal } from '../componentes/Modal'
import { Tutor } from '../componentes/Tutor'
import { useJogo } from '../contexto/useJogo'
import { ORCAMENTO_PADRAO } from '../lib/economia'
import { CLUBES_POR_DIVISAO, SERIE_C, TOTAL_CLUBES, VAGAS_HUMANAS, rodadasPrimeiraFase } from '../lib/divisoes'
import { formatarDinheiro } from '../lib/formatacao'
import { navegar } from '../lib/rota'
import { som } from '../lib/som'
import type { FormatoLiga, LigaResumo } from '../tipos/dominio'

const NOME_STATUS: Record<LigaResumo['status'], string> = {
  lobby: 'Lobby aberto',
  mercado: 'Mercado Inicial',
  temporada: 'Temporada',
  mata_mata: 'Mata-Mata',
  entre_temporadas: 'Entre temporadas',
}

/**
 * Logo + chamada. "lateral" (antes de entrar): logo em arco, dividindo a tela com o login.
 * "compacto" (Minhas Ligas): logo deitado, "CAMISA PESADA" numa linha com a camisa a direita
 * (decisao do dono em 2026-12-16), em escala 1 no celular e 2 do tablet em diante.
 */
function Logo({ variante }: { variante: 'lateral' | 'compacto' }) {
  if (variante === 'compacto') {
    return (
      <header className="mb-6 flex flex-col items-center text-center">
        <h1 className="sr-only">Camisa Pesada</h1>
        <div className="flutuar-pixel sm:hidden">
          <LogoDeitado escala={1} />
        </div>
        <div className="flutuar-pixel hidden sm:block">
          <LogoDeitado escala={2} />
        </div>
        <p className="titulo-pixel mt-3 text-[18px] text-celeste sm:text-[24px]">FUTEBOL • RPG • ONLINE ENTRE AMIGOS</p>
      </header>
    )
  }
  return (
    <header className="mb-8 flex flex-col items-center text-center lg:mb-0">
      <h1 className="sr-only">Camisa Pesada</h1>
      <div className="flutuar-pixel">
        <LogoCamisaPesada escala={2} />
      </div>
      <p className="titulo-pixel mt-4 text-[20px] text-celeste sm:text-[30px]">FUTEBOL • RPG • ONLINE ENTRE AMIGOS</p>
    </header>
  )
}

function FormularioLogin() {
  const { entrar, avisar } = useJogo()
  const [apelido, setApelido] = useState('')
  const [pin, setPin] = useState('')
  const [enviando, setEnviando] = useState(false)

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (apelido.trim().length < 2) return avisar('Escolha um apelido com pelo menos 2 letras.', 'erro')
    if (!/^\d{4}$/.test(pin)) return avisar('O PIN precisa ter 4 números.', 'erro')
    setEnviando(true)
    try {
      await entrar(apelido.trim(), pin)
      som.fanfarra()
    } catch (erro) {
      avisar(erro instanceof Error ? erro.message : 'Não foi possível entrar.', 'erro')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={enviar} className="caixa-rpg mx-auto w-full max-w-md">
      <h2 className="titulo-pixel mb-5 text-[30px]">Login do Técnico</h2>
      <label className="rotulo-pixel" htmlFor="apelido">
        Apelido
      </label>
      <input
        id="apelido"
        className="campo-pixel mb-4"
        value={apelido}
        maxLength={20}
        autoComplete="nickname"
        placeholder="ex.: Professor Zeca"
        onChange={(e) => setApelido(e.target.value)}
      />
      <label className="rotulo-pixel" htmlFor="pin">
        PIN secreto (4 números)
      </label>
      <input
        id="pin"
        className="campo-pixel mb-2 tracking-[0.5em]"
        value={pin}
        inputMode="numeric"
        type="password"
        maxLength={4}
        autoComplete="current-password"
        placeholder="••••"
        onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
      />
      <p className="mb-5 font-texto text-[13px] text-apagado">
        Primeira vez? O apelido é criado agora. Já tem? Use o mesmo PIN para recuperar seus clubes em qualquer aparelho.
      </p>
      <button type="submit" className="botao-pixel grande w-full" disabled={enviando}>
        <DoorOpen size={18} strokeWidth={3} />
        {enviando ? 'Entrando...' : 'Entrar em Campo'}
      </button>
      <button type="button" className="botao-pixel fantasma mt-3 w-full" onClick={() => navegar({ tela: 'banco', clubeId: null, jogadorId: null })}>
        <Database size={14} strokeWidth={3} /> Ver o Banco de Dados
      </button>
    </form>
  )
}

function ModalCriarLiga({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void }) {
  const { repo, perfil, avisar } = useJogo()
  const [nome, setNome] = useState('Liga dos Amigos')
  const [formato, setFormato] = useState<FormatoLiga>('turno_returno')
  const [orcamento, setOrcamento] = useState(ORCAMENTO_PADRAO)
  const [criando, setCriando] = useState(false)

  const criar = async () => {
    if (!perfil) return
    if (nome.trim().length < 3) return avisar('Dê um nome com pelo menos 3 letras para a liga.', 'erro')
    setCriando(true)
    try {
      const liga = await repo.criarLiga(perfil, { nome: nome.trim(), formato, orcamentoInicial: orcamento })
      avisar(`Liga criada! Código de convite: ${liga.codigo}`, 'sucesso')
      aoFechar()
      navegar({ tela: 'lobby', ligaId: liga.id, aba: 'vagas' })
    } catch (erro) {
      avisar(erro instanceof Error ? erro.message : 'Erro ao criar liga.', 'erro')
    } finally {
      setCriando(false)
    }
  }

  return (
    <Modal aberto={aberto} titulo="Criar Nova Liga" aoFechar={aoFechar}>
      <label className="rotulo-pixel" htmlFor="nome-liga">
        Nome da liga
      </label>
      <input id="nome-liga" className="campo-pixel mb-5" maxLength={40} value={nome} onChange={(e) => setNome(e.target.value)} />

      <span className="rotulo-pixel">Formato das Séries A e B</span>
      <div className="mb-5 grid grid-cols-2 gap-3">
        {(
          [
            ['turno_unico', 'Turno Único'],
            ['turno_returno', 'Turno e Returno'],
          ] as const
        ).map(([valor, titulo]) => (
          <button
            key={valor}
            type="button"
            onClick={() => setFormato(valor)}
            className={`border-4 p-3 text-left ${formato === valor ? 'border-ouro bg-painel-2' : 'border-sombra bg-noite-2'}`}
            aria-pressed={formato === valor}
          >
            <span className="titulo-pixel block text-[20px]">{titulo}</span>
            <span className="font-texto text-[14px] text-apagado">{rodadasPrimeiraFase('A', valor)} rodadas + Mata-Mata G4</span>
          </button>
        ))}
      </div>

      <p className="-mt-3 mb-5 font-texto text-[14px] text-apagado">
        Série C sempre no formato real: {rodadasPrimeiraFase('C', formato)} rodadas em turno único, os {SERIE_C.classificadosSegundaFase} primeiros
        vão para a 2ª fase em 2 grupos de 4 e os líderes decidem o título na final.
      </p>

      <span className="rotulo-pixel">Orçamento inicial (igual para todos)</span>
      <div className="mb-6 grid grid-cols-4 gap-2">
        {[50_000_000, ORCAMENTO_PADRAO, 100_000_000, 150_000_000].map((valor) => (
          <button
            key={valor}
            type="button"
            onClick={() => setOrcamento(valor)}
            aria-pressed={orcamento === valor}
            className={`border-4 px-2 py-3 font-texto text-[15px] ${orcamento === valor ? 'border-ouro bg-painel-2 text-ouro' : 'border-sombra bg-noite-2'}`}
          >
            {formatarDinheiro(valor)}
          </button>
        ))}
      </div>
      <p className="mb-5 font-texto text-[13px] text-apagado">
        {CLUBES_POR_DIVISAO.A} clubes na Série A, {CLUBES_POR_DIVISAO.B} na B e {CLUBES_POR_DIVISAO.C} na C. Os amigos começam na Série C;
        as vagas sem amigos viram clubes IA com nomes, escudos e uniformes próprios.
      </p>
      <button type="button" className="botao-pixel grande verde w-full" onClick={criar} disabled={criando}>
        <Trophy size={18} strokeWidth={3} />
        {criando ? `Gerando ${TOTAL_CLUBES} clubes...` : 'Criar Liga'}
      </button>
    </Modal>
  )
}

function CartaoLiga({ liga, minha }: { liga: LigaResumo; minha: boolean }) {
  return (
    <button
      type="button"
      onClick={() => {
        som.clique()
        navegar({ tela: 'lobby', ligaId: liga.id, aba: 'vagas' })
      }}
      className="flex w-full items-center justify-between gap-3 border-4 border-sombra bg-noite-2 p-3 text-left hover:border-ouro"
    >
      <span className="min-w-0">
        <span className="block truncate font-texto text-[16px] text-texto">{liga.nome}</span>
        <span className="font-texto text-[13px] text-apagado">
          por {liga.criadorApelido} • {liga.formato === 'turno_unico' ? 'Turno único' : 'Turno e returno'} •{' '}
          {formatarDinheiro(liga.orcamentoInicial)}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        <span className="selo-pixel !bg-ouro-vivo !text-sombra">{liga.codigo}</span>
        <span className="flex items-center gap-1 font-texto text-[13px] text-celeste">
          <Users size={12} /> {liga.vagasHumanas}/{VAGAS_HUMANAS} {minha ? '• minha' : ''}
        </span>
        <span className="font-texto text-[12px] text-apagado">{NOME_STATUS[liga.status]}</span>
      </span>
    </button>
  )
}

function PainelLigas() {
  const { repo, perfil, sair, avisar } = useJogo()
  const [criarAberto, setCriarAberto] = useState(false)
  const [codigo, setCodigo] = useState('')
  const [minhas, setMinhas] = useState<LigaResumo[] | null>(null)
  const [abertas, setAbertas] = useState<LigaResumo[] | null>(null)

  // Busca sem mexer no estado; quem chama decide se a resposta ainda vale
  // (evita resposta atrasada sobrescrever outra mais nova - Regra R3.11).
  const buscarListas = useCallback(async (): Promise<[LigaResumo[], LigaResumo[]]> => {
    if (!perfil) return [[], []]
    try {
      return await Promise.all([repo.listarMinhasLigas(perfil.id), repo.listarLigasAbertas()])
    } catch (erro) {
      avisar(erro instanceof Error ? erro.message : 'Erro ao listar ligas.', 'erro')
      return [[], []]
    }
  }, [repo, perfil, avisar])

  useEffect(() => {
    let ativo = true
    void buscarListas().then(([m, a]) => {
      if (!ativo) return
      setMinhas(m)
      setAbertas(a)
    })
    return () => {
      ativo = false
    }
  }, [buscarListas])

  const carregar = async () => {
    const [m, a] = await buscarListas()
    setMinhas(m)
    setAbertas(a)
  }

  const entrarComCodigo = async (e: FormEvent) => {
    e.preventDefault()
    if (codigo.trim().length < 4) return avisar('Digite o código de convite da liga.', 'erro')
    try {
      const liga = await repo.buscarLigaPorCodigo(codigo)
      if (!liga) return avisar('Nenhuma liga com esse código. Confira com o seu amigo.', 'erro')
      som.confirmar()
      navegar({ tela: 'lobby', ligaId: liga.id, aba: 'vagas' })
    } catch (erro) {
      avisar(erro instanceof Error ? erro.message : 'Erro ao buscar a liga.', 'erro')
    }
  }

  const idsMinhas = new Set((minhas ?? []).map((l) => l.id))
  const abertasDeOutros = (abertas ?? []).filter((l) => !idsMinhas.has(l.id))

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-8 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
      <div className="caixa-rpg h-fit">
        <p className="font-texto text-[15px] text-apagado">Técnico logado</p>
        <h2 className="titulo-pixel mb-5 truncate text-[30px] text-ouro">{perfil?.apelido}</h2>
        <button type="button" className="botao-pixel grande verde mb-5 w-full" onClick={() => setCriarAberto(true)}>
          <Plus size={18} strokeWidth={3} /> Criar Nova Liga
        </button>
        <form onSubmit={entrarComCodigo}>
          <label className="rotulo-pixel" htmlFor="codigo">
            Entrar com código
          </label>
          <div className="flex gap-2">
            <input
              id="codigo"
              className="campo-pixel uppercase tracking-[0.3em]"
              placeholder="ABC123"
              maxLength={6}
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
            />
            <button type="submit" className="botao-pixel azul" aria-label="Entrar na liga pelo código">
              <KeyRound size={16} strokeWidth={3} />
            </button>
          </div>
        </form>
        <button type="button" className="botao-pixel azul mt-5 w-full" onClick={() => navegar({ tela: 'banco', clubeId: null, jogadorId: null })}>
          <Database size={16} strokeWidth={3} /> Banco de Dados
        </button>
        <button type="button" className="botao-pixel fantasma mt-6 w-full" onClick={() => void sair()}>
          <LogOut size={14} strokeWidth={3} /> Sair
        </button>
      </div>

      <div className="space-y-6">
        <section className="caixa-rpg">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="titulo-pixel text-[20px] sm:text-[30px]">Minhas Ligas</h2>
            <button type="button" className="botao-pixel fantasma !px-2" onClick={() => void carregar()} aria-label="Atualizar listas">
              <RefreshCw size={14} strokeWidth={3} />
            </button>
          </div>
          {minhas === null ? (
            <Carregando />
          ) : minhas.length === 0 ? (
            <p className="font-texto text-[15px] text-apagado">Você ainda não está em nenhuma liga.</p>
          ) : (
            <div className="space-y-2">
              {minhas.map((l) => (
                <CartaoLiga key={l.id} liga={l} minha />
              ))}
            </div>
          )}
        </section>
        <section className="caixa-rpg">
          <h2 className="titulo-pixel mb-3 text-[20px] sm:text-[30px]">Ligas Abertas</h2>
          {abertas === null ? (
            <Carregando />
          ) : abertasDeOutros.length === 0 ? (
            <p className="font-texto text-[15px] text-apagado">Nenhuma liga aberta agora. Crie a sua e chame a galera!</p>
          ) : (
            <div className="space-y-2">
              {abertasDeOutros.map((l) => (
                <CartaoLiga key={l.id} liga={l} minha={false} />
              ))}
            </div>
          )}
        </section>
      </div>
      <ModalCriarLiga aberto={criarAberto} aoFechar={() => setCriarAberto(false)} />
    </div>
  )
}

export function TelaEntrada() {
  const { perfil, carregandoSessao } = useJogo()
  return (
    <main className="relative min-h-screen px-4 py-10">
      <BotaoTema className="absolute right-3 top-3" />
      {perfil ? (
        <>
          <Logo variante="compacto" />
          {carregandoSessao ? <Carregando texto="Conectando" /> : <PainelLigas />}
        </>
      ) : (
        // Computador: logo a esquerda e login a direita, centralizados na altura da tela
        <div className="mx-auto max-w-5xl lg:grid lg:min-h-[calc(100vh-10rem)] lg:grid-cols-[auto_minmax(0,28rem)] lg:items-center lg:justify-center lg:gap-16">
          <Logo variante="lateral" />
          {carregandoSessao ? <Carregando texto="Conectando" /> : <FormularioLogin />}
        </div>
      )}
      {!carregandoSessao && <Tutor tela={perfil ? 'painel' : 'entrada'} />}
    </main>
  )
}
