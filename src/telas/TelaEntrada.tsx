// Tela 1 (parte 1): Entrada com apelido/PIN, Criar Nova Liga e lista de ligas abertas.
// Direcao "Credencial" (aprovada pelo dono em 2027-01-02): antes de entrar, o cracha de tecnico pendurado
// no cordao mostra o apelido e o PIN enquanto se digita e ganha o carimbo LIBERADO; depois, "Suas
// credenciais": cada liga e um cracha pendurado na barra. A pagina segue o tema (fundo xadrez e Modo Noite).
import { Database, LogOut, Plus, RefreshCw, Users } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { BotaoTema } from '../componentes/BotaoTema'
import { Carregando } from '../componentes/Carregando'
import { BarraDeCredenciais, Barras, Cordao, Cracha } from '../componentes/Credencial'
import { LogoDeitado } from '../componentes/LogoCamisaPesada'
import { Tutor } from '../componentes/Tutor'
import { useJogo } from '../contexto/useJogo'
import { VAGAS_HUMANAS } from '../lib/divisoes'
import { formatarDinheiro } from '../lib/formatacao'
import { navegar } from '../lib/rota'
import { som } from '../lib/som'
import type { LigaResumo } from '../tipos/dominio'
import { estiloPendurado, iniciais, numeroDaCredencial } from '../lib/cracha'
import { CodigoDaLiga } from './entrada/CodigoDaLiga'
import { CredencialDaLiga } from './entrada/CredencialDaLiga'
import { ModalCriarLiga, SeloModo } from './entrada/CriarLiga'

const NOME_STATUS: Record<LigaResumo['status'], string> = {
  lobby: 'Lobby aberto',
  mercado: 'Mercado Inicial',
  temporada: 'Temporada',
  mata_mata: 'Mata-Mata',
  entre_temporadas: 'Entre temporadas',
  encerrada: 'Encerrada',
}

/** Logo deitado a esquerda e, a direita, o que muda com o login (chamada ou Sair) e o botao do tema. */
function Topo({ direita }: { direita: ReactNode }) {
  return (
    <header className="mx-auto mb-6 flex max-w-6xl flex-wrap items-center justify-between gap-3">
      <h1 className="sr-only">Camisa Pesada</h1>
      <span className="entrada-lead sm:hidden">
        <LogoDeitado escala={1} />
      </span>
      <span className="entrada-lead hidden sm:block">
        <LogoDeitado escala={2} />
      </span>
      <span className="flex flex-wrap items-center justify-end gap-2">
        {direita}
        <BotaoTema />
      </span>
    </header>
  )
}

const CORES_LOGIN: readonly [string, string] = ['#b01818', '#f2c14e']

function FormularioLogin() {
  const { entrar, avisar } = useJogo()
  const [apelido, setApelido] = useState('')
  const [pin, setPin] = useState('')
  const [enviando, setEnviando] = useState(false)
  const nome = apelido.trim()
  const pronto = nome.length >= 2 && pin.length === 4

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (nome.length < 2) return avisar('Escolha um apelido com pelo menos 2 letras.', 'erro')
    if (!/^\d{4}$/.test(pin)) return avisar('O PIN precisa ter 4 números.', 'erro')
    setEnviando(true)
    try {
      await entrar(nome, pin)
      som.confirmar()
    } catch (erro) {
      avisar(erro instanceof Error ? erro.message : 'Não foi possível entrar.', 'erro')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={enviar} className="cred-desce mx-auto flex w-full max-w-[25rem] flex-col items-center" aria-label="Login do Técnico">
      <Cordao cores={CORES_LOGIN} altura="clamp(44px, 12vh, 120px)" className="-mt-6" />
      <Cracha grande cores={CORES_LOGIN} faixa={['CREDENCIAL • TÉCNICO', `N. ${nome ? numeroDaCredencial(nome) : '----'}`]} liberado={pronto}>
        <span className="grid grid-cols-[88px_minmax(0,1fr)] gap-4 p-4 sm:p-[18px]">
          <span aria-hidden="true" className={`cred-foto ${nome ? 'cheia' : ''}`}>
            {iniciais(nome)}
          </span>
          <span className="min-w-0">
            <label className="cred-rotulo" htmlFor="apelido">
              Apelido
            </label>
            <input
              id="apelido"
              className="cred-campo"
              value={apelido}
              maxLength={20}
              autoComplete="nickname"
              placeholder="seu apelido"
              onChange={(e) => setApelido(e.target.value)}
            />
            <span className="mt-2 block text-[12px] font-extrabold uppercase tracking-[0.12em] text-[#6b5a45]">Acesso ao gramado e ao vestiário</span>
            <label className="cred-rotulo mt-3" htmlFor="pin">
              PIN secreto (4 números)
            </label>
            <span className="cred-pin relative mt-1.5 block w-fit">
              <span className="cred-quadros" aria-hidden="true">
                {[0, 1, 2, 3].map((i) => (
                  <i key={i} className={i < pin.length ? 'on' : ''} />
                ))}
              </span>
              <input
                id="pin"
                className="absolute inset-0 h-full w-full cursor-text opacity-0"
                value={pin}
                inputMode="numeric"
                type="password"
                maxLength={4}
                autoComplete="current-password"
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              />
            </span>
          </span>
        </span>
        <span className="flex items-center gap-3 px-4 pb-4 sm:px-[18px]">
          <Barras />
          <button type="submit" className="cred-entrar" disabled={enviando}>
            {enviando ? 'Entrando...' : 'Entrar em Campo'}
          </button>
        </span>
      </Cracha>
      <p className="mt-4 max-w-[34ch] text-center font-texto text-[13px] text-apagado">
        Primeira vez? A credencial nasce agora. Já tem? O mesmo PIN vale em qualquer aparelho.
      </p>
      <button type="button" className="mt-1 font-texto text-[13px] font-bold text-texto underline underline-offset-4" onClick={() => navegar({ tela: 'banco', clubeId: null, jogadorId: null })}>
        Ver o Banco de Dados
      </button>
    </form>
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
  const { repo, perfil, avisar } = useJogo()
  const [criarAberto, setCriarAberto] = useState(false)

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

  const idsMinhas = new Set((minhas ?? []).map((l) => l.id))
  const abertasDeOutros = (abertas ?? []).filter((l) => !idsMinhas.has(l.id))

  return (
    <div className="mx-auto w-full max-w-6xl">
      <div className="entrada-apoio flex flex-wrap items-end justify-between gap-3">
        <h2 className="titulo-pixel text-[44px] leading-[0.9] tracking-[-0.02em] sm:text-[72px]">
          Suas credenciais, <span className="text-perigo">{perfil?.apelido}.</span>
        </h2>
        <button type="button" className="botao-pixel fantasma !px-2" onClick={() => void carregar()} aria-label="Atualizar listas">
          <RefreshCw size={14} strokeWidth={3} />
        </button>
      </div>
      {minhas !== null && minhas.length === 0 && (
        <p className="mt-3 max-w-[60ch] font-texto text-[16px] text-apagado">
          <strong className="text-texto">Sua primeira temporada começa aqui.</strong> Crie uma liga e chame a galera, ou entre com o código que um
          amigo mandou.
        </p>
      )}

      <div className="mt-8">
        <BarraDeCredenciais rotulo="Minhas ligas">
          {(minhas ?? []).map((l, i) => {
            const { altura, style } = estiloPendurado(i)
            return <CredencialDaLiga key={l.id} liga={l} altura={altura} style={style} />
          })}
          <li className="cred-item" style={estiloPendurado(minhas?.length ?? 0).style}>
            <button type="button" className="cred-botao-cracha" onClick={() => setCriarAberto(true)}>
              <span className="cred-novo">
                <span className="titulo-pixel flex items-center gap-1 text-[28px] leading-none">
                  <Plus size={20} strokeWidth={3} aria-hidden /> Criar Nova Liga
                </span>
                <span className="font-texto text-[13px] text-apagado">Uma credencial nova: crie a liga e chame a galera</span>
              </span>
            </button>
          </li>
        </BarraDeCredenciais>
        {minhas === null && <Carregando />}
      </div>

      <section className="caixa-rpg mt-12 max-w-xl" aria-label="Convite">
        <CodigoDaLiga inicial={convite} />
      </section>

      <section className="caixa-rpg mt-6">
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

/** Botoes do topo depois do login: Banco de Dados e Sair. */
function AcoesDoTopo() {
  const { sair } = useJogo()
  return (
    <>
      <button type="button" className="botao-pixel fantasma !px-2 !py-1 text-[13px]" onClick={() => navegar({ tela: 'banco', clubeId: null, jogadorId: null })}>
        <Database size={13} strokeWidth={3} /> Banco de Dados
      </button>
      <button type="button" className="botao-pixel fantasma !px-2 !py-1 text-[13px]" onClick={() => void sair()}>
        <LogOut size={13} strokeWidth={3} /> Sair
      </button>
    </>
  )
}

/** `convite`: codigo do link que o amigo mandou (depois do login entra direto na liga). */
export function TelaEntrada({ convite }: { convite?: string } = {}) {
  const { perfil, carregandoSessao } = useJogo()
  return (
    <main className="relative min-h-[calc(100vh-8rem)] px-4 pb-10 pt-5">
      <Topo
        direita={
          perfil ? (
            <AcoesDoTopo />
          ) : (
            <span className="hidden font-texto text-[11px] font-extrabold uppercase tracking-[0.18em] text-apagado sm:inline">Futebol • RPG • entre amigos</span>
          )
        }
      />
      {carregandoSessao ? (
        <Carregando texto="Conectando" />
      ) : perfil ? (
        <PainelLigas convite={convite} />
      ) : (
        // Computador: chamada a esquerda e o cracha pendurado a direita
        <div className="mx-auto grid max-w-6xl items-start gap-10 lg:grid-cols-[minmax(0,1fr)_25rem] lg:gap-16">
          <div className="entrada-lead lg:pt-[8vh]">
            <h2 className="titulo-pixel text-[52px] leading-[0.86] tracking-[-0.025em] sm:text-[84px] lg:text-[96px]">
              A comissão técnica <span className="block text-perigo">está esperando.</span>
            </h2>
            <p className="mt-5 max-w-[40ch] font-texto text-[18px] leading-relaxed text-apagado">
              Pegue a sua credencial: crie o clube, dispute os craques no leilão contra os amigos, ao vivo, e suba da{' '}
              <strong className="text-texto">Série C</strong> até a taça.
            </p>
          </div>
          <FormularioLogin />
        </div>
      )}
      {/* No celular o Eurico nao tapa o login nem os crachas (aparece do tablet em diante) */}
      {!carregandoSessao && <div className="hidden md:block">{perfil ? <Tutor tela="painel" /> : <Tutor tela="entrada" />}</div>}
    </main>
  )
}
