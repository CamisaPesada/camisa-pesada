// Tela 1 (parte 1): Entrada com apelido/PIN, Criar Nova Liga e lista de ligas abertas.
import { ChevronRight, Database, DoorOpen, Gavel, KeyRound, LogOut, Plus, RefreshCw, Shield, Shirt, Trophy, Users } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { BotaoTema } from '../componentes/BotaoTema'
import { Carregando } from '../componentes/Carregando'
import { LogoCamisaPesada, LogoDeitado } from '../componentes/LogoCamisaPesada'
import { PalcoDeAbertura } from '../componentes/PalcoDeAbertura'
import { Tutor } from '../componentes/Tutor'
import { useJogo } from '../contexto/useJogo'
import { VAGAS_HUMANAS } from '../lib/divisoes'
import { formatarDinheiro } from '../lib/formatacao'
import { navegar } from '../lib/rota'
import { som } from '../lib/som'
import type { LigaResumo } from '../tipos/dominio'
import { ModalCriarLiga, SeloModo } from './entrada/CriarLiga'

const NOME_STATUS: Record<LigaResumo['status'], string> = {
  lobby: 'Lobby aberto',
  mercado: 'Mercado Inicial',
  temporada: 'Temporada',
  mata_mata: 'Mata-Mata',
  entre_temporadas: 'Entre temporadas',
  encerrada: 'Encerrada',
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
        <div className="entrada-lead sm:hidden">
          <LogoDeitado escala={1} />
        </div>
        <div className="entrada-lead hidden sm:block">
          <LogoDeitado escala={2} />
        </div>
        <p className="titulo-pixel mt-3 text-[18px] text-[#9fd3f0] sm:text-[24px]">FUTEBOL • RPG • ONLINE ENTRE AMIGOS</p>
      </header>
    )
  }
  return (
    <header className="mb-8 flex flex-col items-center text-center lg:mb-0">
      <h1 className="sr-only">Camisa Pesada</h1>
      <div className="entrada-lead">
        <LogoCamisaPesada escala={2} />
      </div>
      <p className="titulo-pixel mt-4 text-[20px] text-[#9fd3f0] sm:text-[30px]">FUTEBOL • RPG • ONLINE ENTRE AMIGOS</p>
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
    <form onSubmit={enviar} className="caixa-rpg entrada-apoio mx-auto w-full max-w-md">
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

/** Proposta B: o que se faz no jogo, em 3 cartas, para quem chega pelo link de um amigo. */
const PASSOS = [
  { icone: Shield, titulo: 'Forje o clube', texto: 'Desenhe o escudo, as camisas e batize o estádio.' },
  { icone: Gavel, titulo: 'Dispute o leilão', texto: 'Monte o elenco com jogadores reais, contra os amigos, ao vivo.' },
  { icone: Trophy, titulo: 'Suba da C para a A', texto: 'Temporada após temporada, até a taça.' },
] as const

function TresCartas() {
  return (
    <section aria-label="Como funciona" className="mx-auto mt-10 grid max-w-5xl gap-4 sm:grid-cols-3">
      {PASSOS.map(({ icone: Icone, titulo, texto }, i) => (
        <div key={titulo} className="caixa-rpg entrada-enfeite flex items-start gap-3" style={{ animationDelay: `${[220, 270, 300][i]}ms` }}>
          <span className="flex h-12 w-12 shrink-0 items-center justify-center border-4 border-sombra bg-ouro-vivo text-sombra">
            <Icone size={24} strokeWidth={2.5} />
          </span>
          <span>
            <span className="titulo-pixel block text-[22px]">{i + 1}. {titulo}</span>
            <span className="font-texto text-[14px] text-apagado">{texto}</span>
          </span>
        </div>
      ))}
    </section>
  )
}

/** Proposta C: a liga do tecnico como cartao grande com "Continuar". */
function CartaoContinuar({ liga }: { liga: LigaResumo }) {
  return (
    <button
      type="button"
      onClick={() => {
        som.clique()
        navegar({ tela: 'lobby', ligaId: liga.id, aba: 'vagas' })
      }}
      className="cartao-afunda group flex w-full items-center gap-4 border-4 border-sombra bg-noite-2 p-4 text-left hover:border-ouro"
    >
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-2">
          <SeloModo modo={liga.modo} />
          <span className="truncate font-titulo text-[26px] leading-none text-texto">{liga.nome}</span>
        </span>
        <span className="mt-1 block font-texto text-[14px] text-apagado">
          {NOME_STATUS[liga.status]} • {liga.vagasHumanas}/{liga.copa ? liga.copa.tamanho : VAGAS_HUMANAS} técnicos • código {liga.codigo}
        </span>
      </span>
      <span className="botao-pixel verde shrink-0">
        Continuar <ChevronRight size={16} strokeWidth={3} />
      </span>
    </button>
  )
}

/** Proposta E: lista vazia com convite (a camisa no cabide). */
function PrimeiraTemporada({ aoCriar }: { aoCriar: () => void }) {
  return (
    <div className="flex flex-col items-center py-4 text-center">
      <span className="relative mb-3 flex flex-col items-center text-ouro" aria-hidden="true">
        <span className="h-3 w-8 border-x-4 border-t-4 border-sombra" />
        <Shirt size={56} strokeWidth={2} />
      </span>
      <p className="titulo-pixel text-[26px]">Sua primeira temporada começa aqui</p>
      <p className="mb-4 font-texto text-[14px] text-apagado">Crie uma liga e chame a galera, ou entre com o código que um amigo mandou.</p>
      <button type="button" className="botao-pixel grande verde" onClick={aoCriar}>
        <Plus size={18} strokeWidth={3} /> Criar minha liga
      </button>
    </div>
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
        <span className="flex min-w-0 items-center gap-2">
          <SeloModo modo={liga.modo} />
          <span className="truncate font-texto text-[16px] text-texto">{liga.nome}</span>
        </span>
        <span className="font-texto text-[13px] text-apagado">
          por {liga.criadorApelido} • {liga.copa ? `${liga.copa.tamanho} clubes` : liga.formato === 'turno_unico' ? 'Turno único' : 'Turno e returno'} •{' '}
          {formatarDinheiro(liga.orcamentoInicial)}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        <span className="selo-pixel !bg-ouro-vivo !text-sombra">{liga.codigo}</span>
        <span className="flex items-center gap-1 font-texto text-[13px] text-celeste">
          <Users size={12} /> {liga.vagasHumanas}/{liga.copa ? liga.copa.tamanho : VAGAS_HUMANAS} {minha ? '• minha' : ''}
        </span>
        <span className="font-texto text-[12px] text-apagado">{NOME_STATUS[liga.status]}</span>
      </span>
    </button>
  )
}

function PainelLigas({ convite }: { convite?: string }) {
  const { repo, perfil, sair, avisar } = useJogo()
  const [criarAberto, setCriarAberto] = useState(false)
  const [codigo, setCodigo] = useState(convite ?? '')

  // Link de convite (Chamar a galera): entra direto no Lobby da liga do codigo
  useEffect(() => {
    if (!convite || !perfil) return
    let ativo = true
    repo.buscarLigaPorCodigo(convite).then(
      (liga) => {
        if (!ativo) return
        if (liga) return navegar({ tela: 'lobby', ligaId: liga.id, aba: 'vagas' })
        // O codigo fica no campo para conferir; o endereco volta para a entrada (o F5 nao repete o erro)
        avisar(`Nenhuma liga com o código ${convite}. Confira o convite com o seu amigo.`, 'erro')
        navegar({ tela: 'entrada' })
      },
      (erro: unknown) => {
        if (!ativo) return
        avisar(erro instanceof Error ? erro.message : 'Erro ao abrir o convite.', 'erro')
        navegar({ tela: 'entrada' })
      },
    )
    return () => {
      ativo = false
    }
  }, [convite, perfil, repo, avisar])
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
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-texto text-[15px] text-[#e8e2d0]">
          Técnico <strong className="titulo-pixel text-[24px] text-ouro-vivo">{perfil?.apelido}</strong>
        </p>
        <span className="flex gap-2">
          <button type="button" className="botao-pixel fantasma !px-2 !py-1 text-[13px]" onClick={() => navegar({ tela: 'banco', clubeId: null, jogadorId: null })}>
            <Database size={13} strokeWidth={3} /> Banco de Dados
          </button>
          <button type="button" className="botao-pixel fantasma !px-2 !py-1 text-[13px]" onClick={() => void sair()}>
            <LogOut size={13} strokeWidth={3} /> Sair
          </button>
        </span>
      </div>

      <section className="caixa-rpg entrada-apoio">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="titulo-pixel text-[24px] sm:text-[32px]">Continuar</h2>
          <button type="button" className="botao-pixel fantasma !px-2" onClick={() => void carregar()} aria-label="Atualizar listas">
            <RefreshCw size={14} strokeWidth={3} />
          </button>
        </div>
        {minhas === null ? (
          <Carregando />
        ) : minhas.length === 0 ? (
          <PrimeiraTemporada aoCriar={() => setCriarAberto(true)} />
        ) : (
          <div className="space-y-3">
            {minhas.map((l) => (
              <CartaoContinuar key={l.id} liga={l} />
            ))}
          </div>
        )}
      </section>

      <section className="caixa-rpg grid items-end gap-4 sm:grid-cols-[auto_minmax(0,1fr)]">
        <button type="button" className="botao-pixel grande verde" onClick={() => setCriarAberto(true)}>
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
      </section>

      <section className="caixa-rpg">
        <h2 className="titulo-pixel mb-3 text-[20px] sm:text-[26px]">Ligas Abertas</h2>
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
      <ModalCriarLiga aberto={criarAberto} aoFechar={() => setCriarAberto(false)} />
    </div>
  )
}

/** `convite`: codigo do link que o amigo mandou (depois do login entra direto na liga). */
export function TelaEntrada({ convite }: { convite?: string } = {}) {
  const { perfil, carregandoSessao } = useJogo()
  return (
    <main className="relative isolate min-h-screen px-4 py-10">
      <PalcoDeAbertura />
      <BotaoTema className="absolute right-3 top-3" />
      {perfil ? (
        <>
          <Logo variante="compacto" />
          {carregandoSessao ? <Carregando texto="Conectando" /> : <PainelLigas convite={convite} />}
        </>
      ) : (
        // Computador: logo a esquerda e login a direita, centralizados na altura da tela
        <div className="mx-auto max-w-5xl lg:grid lg:min-h-[calc(100vh-10rem)] lg:grid-cols-[auto_minmax(0,28rem)] lg:items-center lg:justify-center lg:gap-16">
          <Logo variante="lateral" />
          {carregandoSessao ? <Carregando texto="Conectando" /> : <FormularioLogin />}
        </div>
      )}
      {!perfil && !carregandoSessao && <TresCartas />}
      {/* Proposta D: no celular o Eurico da entrada nao tapa o login (aparece do tablet em diante) */}
      {!carregandoSessao && (perfil ? <Tutor tela="painel" /> : <div className="hidden md:block"><Tutor tela="entrada" /></div>)}
    </main>
  )
}
