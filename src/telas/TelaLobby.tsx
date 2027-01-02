// Tela 1 (parte 2): Lobby da Liga. Vaga automatica (pedido do dono em 2027-01-02: a lista de vagas
// poluia o Lobby e dois amigos podiam escolher o mesmo clube): os tecnicos aparecem como crachas
// pendurados (direcao "Credencial") e "Fundar meu clube" abre a Forja no lugar do clube mais fraco
// da Serie C ainda da IA (`vagaAutomatica`). As 3 Series ficam recolhidas, so para consulta.
import { ChamarGalera } from '../componentes/ChamarGalera'
import { baseDoJogo, linkDoConvite, textoDoConvite } from '../lib/convite'
import { MarcaJogo } from '../componentes/Marca'
import { ArrowLeft, Bot, ChevronDown, Copy, Crown, Hammer, Home, Users } from 'lucide-react'
import { CamisaPixel } from '../componentes/CamisaPixel'
import { BarraDeCredenciais, CredencialDoTecnico } from '../componentes/Credencial'
import { BotaoTema } from '../componentes/BotaoTema'
import { Carregando } from '../componentes/Carregando'
import { Dica } from '../componentes/Dica'
import { EscudoPixel } from '../componentes/EscudoPixel'
import { Tutor } from '../componentes/Tutor'
import { useJogo } from '../contexto/useJogo'
import { useDadosLiga } from '../contexto/useDadosLiga'
import { useResenha } from '../contexto/useMesa'
import { ResenhaDaMesa } from '../componentes/Resenha'
import { estiloPendurado } from '../lib/cracha'
import { COR_TITULO_DIVISAO, DIVISAO_DE_ENTRADA, rodadasPrimeiraFase } from '../lib/divisoes'
import { VAGA_NOVA, vagaAutomatica } from '../lib/vagaAutomatica'
import { formatarDinheiro } from '../lib/formatacao'
import { navegar } from '../lib/rota'
import { som } from '../lib/som'
import type { Clube, Divisao, LigaResumo } from '../tipos/dominio'
import { AdminJogadores } from './AdminJogadores'
import { LargadaMercado } from './LargadaMercado'
import { SaidaDaLiga } from './SaidaDaLiga'
import { SeloModo } from './entrada/CriarLiga'
import { gruposDaCopa } from '../lib/copa'
import { NOME_ESTADIO_ESPECIAL } from '../lib/estadio/clubesReais'
import { usePulso } from '../contexto/usePulso'

interface PropsColuna {
  divisao: Divisao
  clubes: Clube[]
  meuId: string | null
  /** Serie de entrada: lista em 2 colunas no computador */
  destaque?: boolean
  /** Copa Relampago: todos os clubes numa lista so */
  copa?: boolean
}

/** Uma Serie (ou a copa) so para consulta: quem e da IA e quem tem tecnico. */
function ColunaDivisao({ divisao, clubes, meuId, destaque = false, copa = false }: PropsColuna) {
  const lista = clubes.filter((c) => c.divisao === divisao).sort((a, b) => a.vaga - b.vaga)
  const humanos = lista.filter((c) => c.donoId).length
  // So a Serie de entrada aceita tecnicos humanos (Secao 2 do CLAUDE.md); na Copa, qualquer vaga
  const aceitaHumanos = copa || divisao === DIVISAO_DE_ENTRADA
  return (
    <section className={`caixa-rpg !p-3 sm:!p-4 ${destaque ? '' : 'h-fit'}`} aria-label={copa ? 'Clubes da copa' : `Série ${divisao}`}>
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b-4 border-painel-2 pb-3">
        <h2 className={`titulo-pixel text-[30px] ${copa ? 'text-ouro' : COR_TITULO_DIVISAO[divisao]}`}>{copa ? 'Clubes da Copa' : `Série ${divisao}`}</h2>
        <span className="selo-pixel">
          {lista.length} vagas • {aceitaHumanos ? `${humanos} amigo${humanos === 1 ? '' : 's'}` : 'só clubes da IA'}
        </span>
      </header>
      <ol className={destaque ? 'grid gap-2 xl:grid-cols-2' : 'space-y-2'}>
        {lista.map((c) => {
          const souEu = c.donoId !== null && c.donoId === meuId
          const humano = c.donoId !== null
          return (
            <li
              key={c.id}
              className={`flex items-center gap-3 border-4 p-2 ${
                souEu ? 'border-gramado bg-gramado-escuro/40' : humano ? 'border-ouro bg-painel-2' : 'border-sombra bg-noite-2'
              }`}
            >
              <span className="titulo-pixel w-7 shrink-0 text-right text-[20px] text-apagado">{String(c.vaga).padStart(2, '0')}</span>
              <EscudoPixel escudo={c.escudo} escala={2} titulo={`Escudo do ${c.nome}`} />
              <span className="hidden sm:block">
                <CamisaPixel uniforme={c.uniformeTitular} escala={1} titulo="Uniforme titular" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-texto text-[15px] text-texto">{c.nome}</span>
                <span className="font-texto text-[12px] text-apagado">
                  {c.sigla} • {c.cidade}/{c.estado}
                  {c.forcaReal !== null && <> • Força {c.forcaReal}</>}
                </span>
              </span>
              {humano ? (
                <span className={`selo-pixel flex items-center gap-1 ${souEu ? '!bg-gramado-vivo !text-sombra' : '!bg-ouro-vivo !text-sombra'}`}>
                  {souEu ? 'Você' : <><Users size={10} /> {c.donoApelido ?? 'Amigo'}</>}
                </span>
              ) : (
                <span className="selo-pixel flex items-center gap-1 !text-apagado">
                  <Bot size={10} /> Clube IA
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}

const ESTADOS_DA_FORJA = { pronto: 'Forja pronta', esperando: 'Forjando...' } as const

/**
 * Os tecnicos da liga como crachas pendurados (carimbo LIBERADO = Forja pronta) e, para quem ainda nao
 * tem clube, o cracha tracejado "Fundar meu clube" com o clube da IA que sai.
 */
function TecnicosDaLiga({ liga, clubes, meuId, podeFundar }: { liga: LigaResumo; clubes: Clube[]; meuId: string | null; podeFundar: boolean }) {
  const tecnicos = clubes.filter((c) => c.donoId !== null).sort((a, b) => (a.donoId === meuId ? -1 : b.donoId === meuId ? 1 : a.vaga - b.vaga))
  const saiAgora = vagaAutomatica(clubes, liga.modo)
  const daEntrada = clubes.filter((c) => c.divisao === (liga.copa ? 'A' : DIVISAO_DE_ENTRADA)).length
  const ondeEntra = liga.copa ? 'da copa' : 'da Série C'
  const fundar = () => {
    som.clique()
    navegar({ tela: 'forja', ligaId: liga.id, clubeId: VAGA_NOVA })
  }
  return (
    <section aria-label="Técnicos na liga" className="mb-8">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h2 className="titulo-pixel text-[40px] leading-[0.9] tracking-[-0.02em] sm:text-[56px]">Técnicos na liga</h2>
        <p className="font-texto text-[14px] text-apagado">
          {tecnicos.length} de {daEntrada} vagas {ondeEntra} com técnico • o resto fica com a IA
        </p>
      </header>
      <BarraDeCredenciais rotulo="Técnicos da liga">
        {/* Quem ainda nao tem clube ve o Fundar primeiro (no celular nao fica la embaixo) */}
        {podeFundar && (
          <li className="cred-item" style={estiloPendurado(0).style}>
            <button type="button" className="cred-botao-cracha" onClick={fundar} disabled={!saiAgora} aria-label="Fundar meu clube" aria-describedby="quem-sai">
              <span className="cred-novo">
                <Hammer size={22} strokeWidth={3} aria-hidden="true" />
                <span className="titulo-pixel text-[30px] leading-none">Fundar meu clube</span>
                <span id="quem-sai" className="max-w-[16rem] font-texto text-[13px] leading-snug text-apagado">
                  {saiAgora
                    ? `Seu clube entra no lugar do ${saiAgora.nome}, o clube ${ondeEntra} mais fraco ainda da IA.`
                    : `Todas as vagas ${ondeEntra} já têm técnico.`}
                </span>
              </span>
            </button>
          </li>
        )}
        {tecnicos.map((c, i) => (
          <CredencialDoTecnico
            key={c.id}
            clube={c}
            indice={podeFundar ? i + 1 : i}
            pronto={c.forjaConcluida}
            conectado={null}
            estados={ESTADOS_DA_FORJA}
            etiqueta={c.donoId === meuId ? 'VOCÊ' : undefined}
          />
        ))}
      </BarraDeCredenciais>
    </section>
  )
}

/** As Series (ou os clubes da copa) recolhidas, so para consulta. */
function ClubesDaLiga({ liga, clubes, meuId }: { liga: LigaResumo; clubes: Clube[]; meuId: string | null }) {
  return (
    <details className="lobby-clubes group border-4 border-sombra bg-noite-2/60">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-3 sm:p-4">
        <span className="titulo-pixel text-[24px]">{liga.copa ? `Ver os ${clubes.length} clubes da copa` : `Ver os ${clubes.length} clubes da liga`}</span>
        <ChevronDown size={18} strokeWidth={3} aria-hidden="true" className="lobby-seta" />
      </summary>
      <div className="border-t-4 border-sombra p-3 sm:p-5">
        {liga.copa ? (
          <ColunaDivisao divisao="A" copa destaque clubes={clubes} meuId={meuId} />
        ) : (
          <div className="space-y-6">
            <ColunaDivisao divisao="C" destaque clubes={clubes} meuId={meuId} />
            <div className="grid gap-6 lg:grid-cols-2">
              <ColunaDivisao divisao="A" clubes={clubes} meuId={meuId} />
              <ColunaDivisao divisao="B" clubes={clubes} meuId={meuId} />
            </div>
          </div>
        )}
      </div>
    </details>
  )
}

function Cabecalho({ liga, meuClube }: { liga: LigaResumo; meuClube: Clube | null }) {
  const { avisar } = useJogo()
  const pulsoForja = usePulso(liga.id, 'continuar_forja')
  const pulsoSede = usePulso(liga.id, 'ir_sede')
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(liga.codigo)
      avisar(`Código ${liga.codigo} copiado! Mande para os amigos.`, 'sucesso')
    } catch {
      avisar(`Código da liga: ${liga.codigo}`, 'info')
    }
  }
  return (
    <header className="caixa-rpg mb-6 flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        <div className="mb-3 flex items-center gap-2">
          <button type="button" className="botao-pixel fantasma !px-2 !py-1" onClick={() => navegar({ tela: 'entrada' })}>
            <ArrowLeft size={12} strokeWidth={3} /> Ligas
          </button>
          <BotaoTema />
          <MarcaJogo className="ml-2 hidden sm:flex" />
        </div>
        <h1 className="titulo-pixel truncate text-[30px] text-ouro sm:text-[40px]">{liga.nome}</h1>
        {liga.copa ? (
          <p className="font-texto text-[14px] text-apagado">
            <Crown size={12} className="inline" /> Dono: {liga.criadorApelido} • <SeloModo modo="copa" /> {liga.copa.tamanho} clubes em {gruposDaCopa(liga.copa.tamanho)} grupos de 4,
            mata-mata em jogo único e final no {NOME_ESTADIO_ESPECIAL[liga.copa.estadioFinal]} • Orçamento {formatarDinheiro(liga.orcamentoInicial)} •{' '}
            {liga.totalJogadores} atletas no banco
          </p>
        ) : (
        <p className="font-texto text-[14px] text-apagado">
          <Crown size={12} className="inline" /> Dono: {liga.criadorApelido} •{' '}
          Séries A e B em {liga.formato === 'turno_unico' ? 'turno único' : 'turno e returno'} ({rodadasPrimeiraFase('A', liga.formato)} rodadas) • Série C no
          formato real ({rodadasPrimeiraFase('C', liga.formato)} rodadas + 2ª fase) • Orçamento{' '}
          {formatarDinheiro(liga.orcamentoInicial)} • {liga.totalJogadores} atletas no banco
        </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Dica texto="Mande este código para os amigos entrarem na liga.">
          <button type="button" onClick={copiar} className="flex items-center gap-2 border-4 border-sombra bg-ouro-vivo px-4 py-2 text-sombra">
            <span className="titulo-pixel text-[30px]">{liga.codigo}</span>
            <Copy size={16} strokeWidth={3} />
          </button>
        </Dica>
        {liga.status === 'lobby' && <ChamarGalera rotulo="Convidar" texto={textoDoConvite(liga, linkDoConvite(baseDoJogo(), liga.codigo))} />}
        {meuClube && !meuClube.forjaConcluida && (
          <button
            type="button"
            className={`botao-pixel grande verde ${pulsoForja.classe}`}
            onClick={() => {
              pulsoForja.usar()
              navegar({ tela: 'forja', ligaId: liga.id, clubeId: meuClube.id })
            }}
          >
            <Hammer size={18} strokeWidth={3} /> Continuar a Forja
          </button>
        )}
        {meuClube?.forjaConcluida && (
          <button
            type="button"
            className={`botao-pixel grande verde ${pulsoSede.classe}`}
            onClick={() => {
              pulsoSede.usar()
              navegar({ tela: 'sede', ligaId: liga.id, aba: 'time' })
            }}
          >
            <Home size={18} strokeWidth={3} /> Ir para a Sede
          </button>
        )}
      </div>
    </header>
  )
}

export function TelaLobby({ ligaId, aba }: { ligaId: string; aba: 'vagas' | 'jogadores' }) {
  const { perfil, dicaJaVista } = useJogo()
  const { liga, clubes, jogadores, carregando, erro, recarregar } = useDadosLiga(ligaId)
  // Resenha ao vivo: os amigos ja se provocam escolhendo as vagas
  const resenha = useResenha(ligaId, clubes)

  if (carregando) return <Carregando texto="Abrindo o lobby" />
  if (erro || !liga) {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <div className="caixa-rpg max-w-md text-center">
          <p className="mb-4 font-texto text-[16px]">{erro ?? 'Liga não encontrada.'}</p>
          <button type="button" className="botao-pixel" onClick={() => navegar({ tela: 'entrada' })}>
            Voltar
          </button>
        </div>
      </main>
    )
  }

  const meuClube = clubes.find((c) => perfil && c.donoId === perfil.id) ?? null
  const souCriador = perfil?.id === liga.criadorId
  // Eurico: primeiro a dica de fundar o clube; depois, para o criador, o aviso de so abrir o
  // Mercado com todos os amigos conectados e com a Forja pronta (as vagas fecham na abertura)
  const dicaDaVaga = liga.modo === 'copa' ? 'lobby_copa' : 'lobby'
  const dicaDoLobby = souCriador && liga.status === 'lobby' && dicaJaVista(dicaDaVaga) ? 'lobby_criador' : dicaDaVaga
  const podeFundar = !meuClube && liga.status === 'lobby'

  return (
    <main className="mx-auto max-w-7xl px-3 py-6 sm:px-6">
      <Cabecalho liga={liga} meuClube={meuClube} />

      <nav className="abas-coladas flex flex-wrap gap-1" role="tablist" aria-label="Seções do lobby">
        <button
          type="button"
          role="tab"
          aria-selected={aba === 'vagas'}
          className="aba-pixel"
          onClick={() => navegar({ tela: 'lobby', ligaId, aba: 'vagas' })}
        >
          Técnicos e clubes
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={aba === 'jogadores'}
          className="aba-pixel"
          onClick={() => navegar({ tela: 'lobby', ligaId, aba: 'jogadores' })}
        >
          Banco de Jogadores {souCriador ? '(Admin)' : ''}
        </button>
      </nav>

      <div className="border-4 border-sombra bg-noite-2/60 p-3 sm:p-5">
        {aba === 'vagas' ? (
          <>
            <LargadaMercado liga={liga} clubes={clubes} meuClube={meuClube} souCriador={souCriador} />
            {!meuClube && liga.status !== 'lobby' && (
              <p className="mb-4 font-texto text-[15px] text-perigo">Esta liga já começou: as vagas estão fechadas.</p>
            )}
            <TecnicosDaLiga liga={liga} clubes={clubes} meuId={perfil?.id ?? null} podeFundar={podeFundar} />
            <ClubesDaLiga liga={liga} clubes={clubes} meuId={perfil?.id ?? null} />
          </>
        ) : (
          <AdminJogadores liga={liga} jogadores={jogadores} souCriador={souCriador} aoMudar={recarregar} />
        )}
      </div>

      <SaidaDaLiga liga={liga} clubes={clubes} />

      <ResenhaDaMesa resenha={resenha} className="bottom-4 right-4" />
      <Tutor tela={aba === 'jogadores' ? 'jogadores' : dicaDoLobby} />
    </main>
  )
}
