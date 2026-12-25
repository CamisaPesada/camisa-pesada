// Tela 1 (parte 2): Lobby da Liga — Serie C em destaque (onde os amigos assumem as vagas)
// (24 vagas, formato real) e Series A e B lado a lado, so com clubes da IA (20 vagas cada).
import { ChamarGalera } from '../componentes/ChamarGalera'
import { baseDoJogo, linkDoConvite, textoDoConvite } from '../lib/convite'
import { MarcaJogo } from '../componentes/Marca'
import { ArrowLeft, Bot, Copy, Crown, Hammer, Home, Users } from 'lucide-react'
import { CamisaPixel } from '../componentes/CamisaPixel'
import { BotaoTema } from '../componentes/BotaoTema'
import { Carregando } from '../componentes/Carregando'
import { Dica } from '../componentes/Dica'
import { EscudoPixel } from '../componentes/EscudoPixel'
import { Tutor } from '../componentes/Tutor'
import { useJogo } from '../contexto/useJogo'
import { useDadosLiga } from '../contexto/useDadosLiga'
import { useResenha } from '../contexto/useMesa'
import { ResenhaDaMesa } from '../componentes/Resenha'
import { COR_TITULO_DIVISAO, DIVISAO_DE_ENTRADA, rodadasPrimeiraFase } from '../lib/divisoes'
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
  podeAssumir: boolean
  aoEscolher: (clube: Clube) => void
  /** Serie de entrada: lista em 2 colunas no computador */
  destaque?: boolean
  /** Copa Relampago: todos os clubes numa lista so, todos assumiveis */
  copa?: boolean
}

function ColunaDivisao({ divisao, clubes, meuId, podeAssumir, aoEscolher, destaque = false, copa = false }: PropsColuna) {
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
          // Qualquer clube da Serie C ainda da IA pode ser substituido (Secao 9 do CLAUDE.md)
          const assumivel = aceitaHumanos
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
              ) : podeAssumir && assumivel ? (
                <button
                  type="button"
                  className="botao-pixel !px-2 !py-1"
                  onClick={() => {
                    som.clique()
                    aoEscolher(c)
                  }}
                >
                  {c.realId !== null ? 'Entrar aqui' : 'Assumir'}
                </button>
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
  // Eurico: primeiro a dica de como escolher a vaga; depois, para o criador, o aviso de so abrir o
  // Mercado com todos os amigos conectados e com a Forja pronta (as vagas fecham na abertura)
  const dicaDaVaga = liga.modo === 'copa' ? 'lobby_copa' : 'lobby'
  const dicaDoLobby = souCriador && liga.status === 'lobby' && dicaJaVista(dicaDaVaga) ? 'lobby_criador' : dicaDaVaga
  const podeAssumir = !meuClube && liga.status === 'lobby'
  // A vaga escolhida abre a Forja do Clube: o passo 1 (nome e cidade) assina o contrato
  const escolherVaga = (c: Clube) => navegar({ tela: 'forja', ligaId, clubeId: c.id })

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
          Vagas da Liga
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
            {podeAssumir && liga.copa && (
              <p className="mb-4 font-texto text-[15px] text-ouro">
                Escolha qualquer clube da copa e clique em ENTRAR AQUI: o seu clube entra no lugar dele e os jogadores dele vão para o Leilão. Só sobra um campeão!
              </p>
            )}
            {podeAssumir && !liga.copa && (
              <p className="mb-4 font-texto text-[15px] text-ouro">
                {clubes.some((c) => c.divisao === 'C' && c.realId !== null && c.donoId === null)
                  ? 'Toda carreira começa na Série C: escolha o clube real que o seu vai substituir e clique em ENTRAR AQUI. Os jogadores dele vão para o Leilão. Suba até a Série A!'
                  : 'Toda carreira começa na Série C: escolha uma vaga e clique em ASSUMIR para abrir a Forja do Clube. Suba até a Série A!'}
              </p>
            )}
            {!meuClube && liga.status !== 'lobby' && (
              <p className="mb-4 font-texto text-[15px] text-perigo">Esta liga já começou: as vagas estão fechadas.</p>
            )}
            {liga.copa ? (
              <ColunaDivisao divisao="A" copa destaque clubes={clubes} meuId={perfil?.id ?? null} podeAssumir={podeAssumir} aoEscolher={escolherVaga} />
            ) : (
            <div className="space-y-6">
              <ColunaDivisao
                divisao="C"
                destaque
                clubes={clubes}
                meuId={perfil?.id ?? null}
                podeAssumir={podeAssumir}
               
                aoEscolher={escolherVaga}
              />
              <div className="grid gap-6 lg:grid-cols-2">
                <ColunaDivisao divisao="A" clubes={clubes} meuId={perfil?.id ?? null} podeAssumir={podeAssumir} aoEscolher={escolherVaga} />
                <ColunaDivisao divisao="B" clubes={clubes} meuId={perfil?.id ?? null} podeAssumir={podeAssumir} aoEscolher={escolherVaga} />
              </div>
            </div>
            )}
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
