// Tela 1 (parte 2): Lobby da Liga — Serie A e Serie B lado a lado (20 vagas cada).
import { ArrowLeft, Bot, Copy, Crown, Home, Users } from 'lucide-react'
import { useState } from 'react'
import { CamisaPixel } from '../componentes/CamisaPixel'
import { Carregando } from '../componentes/Carregando'
import { Dica } from '../componentes/Dica'
import { EscudoPixel } from '../componentes/EscudoPixel'
import { VelhoCartola } from '../componentes/VelhoCartola'
import { useJogo } from '../contexto/JogoContexto'
import { useDadosLiga } from '../contexto/useDadosLiga'
import { formatarDinheiro } from '../lib/formatacao'
import { navegar } from '../lib/rota'
import { som } from '../lib/som'
import type { Clube, Divisao, LigaResumo } from '../tipos/dominio'
import { AdminJogadores } from './AdminJogadores'
import { ModalAssumirVaga } from './ModalAssumirVaga'

interface PropsColuna {
  divisao: Divisao
  clubes: Clube[]
  meuId: string | null
  podeAssumir: boolean
  aoEscolher: (clube: Clube) => void
}

function ColunaDivisao({ divisao, clubes, meuId, podeAssumir, aoEscolher }: PropsColuna) {
  const lista = clubes.filter((c) => c.divisao === divisao).sort((a, b) => a.vaga - b.vaga)
  const humanos = lista.filter((c) => c.donoId).length
  return (
    <section className="caixa-rpg !p-3 sm:!p-4" aria-label={`Série ${divisao}`}>
      <header className="mb-3 flex items-center justify-between border-b-4 border-painel-2 pb-3">
        <h2 className={`titulo-pixel text-[16px] ${divisao === 'A' ? 'text-ouro' : 'text-celeste'}`}>Série {divisao}</h2>
        <span className="selo-pixel">
          20 vagas • {humanos} amigo{humanos === 1 ? '' : 's'}
        </span>
      </header>
      <ol className="space-y-2">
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
              <span className="titulo-pixel w-7 shrink-0 text-right text-[8px] text-apagado">{String(c.vaga).padStart(2, '0')}</span>
              <EscudoPixel escudo={c.escudo} escala={2} titulo={`Escudo do ${c.nome}`} />
              <span className="hidden sm:block">
                <CamisaPixel uniforme={c.uniformeTitular} escala={1} titulo="Uniforme titular" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-pixel text-[15px] text-texto">{c.nome}</span>
                <span className="font-pixel text-[12px] text-apagado">
                  {c.sigla} • {c.cidade}/{c.estado}
                </span>
              </span>
              {humano ? (
                <span className={`selo-pixel flex items-center gap-1 ${souEu ? '!bg-gramado !text-sombra' : '!bg-ouro !text-sombra'}`}>
                  {souEu ? 'Você' : <><Users size={10} /> {c.donoApelido ?? 'Amigo'}</>}
                </span>
              ) : podeAssumir ? (
                <button
                  type="button"
                  className="botao-pixel !px-2 !py-1"
                  onClick={() => {
                    som.clique()
                    aoEscolher(c)
                  }}
                >
                  Assumir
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
        <button type="button" className="botao-pixel fantasma mb-3 !px-2 !py-1" onClick={() => navegar({ tela: 'entrada' })}>
          <ArrowLeft size={12} strokeWidth={3} /> Ligas
        </button>
        <h1 className="titulo-pixel truncate text-[16px] text-ouro sm:text-[24px]">{liga.nome}</h1>
        <p className="font-pixel text-[14px] text-apagado">
          <Crown size={12} className="inline" /> Dono: {liga.criadorApelido} •{' '}
          {liga.formato === 'turno_unico' ? 'Turno único (19 rodadas)' : 'Turno e returno (38 rodadas)'} • Orçamento{' '}
          {formatarDinheiro(liga.orcamentoInicial)} • {liga.totalJogadores} atletas no banco
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Dica texto="Mande este código para os amigos entrarem na liga.">
          <button type="button" onClick={copiar} className="flex items-center gap-2 border-4 border-sombra bg-ouro px-4 py-2 text-sombra">
            <span className="titulo-pixel text-[16px] ![text-shadow:none]">{liga.codigo}</span>
            <Copy size={16} strokeWidth={3} />
          </button>
        </Dica>
        {meuClube && (
          <button
            type="button"
            className="botao-pixel grande verde pulso-pixel"
            onClick={() => navegar({ tela: 'sede', ligaId: liga.id, aba: 'time' })}
          >
            <Home size={18} strokeWidth={3} /> Ir para a Sede
          </button>
        )}
      </div>
    </header>
  )
}

export function TelaLobby({ ligaId, aba }: { ligaId: string; aba: 'vagas' | 'jogadores' }) {
  const { perfil } = useJogo()
  const { liga, clubes, jogadores, carregando, erro, recarregar } = useDadosLiga(ligaId)
  const [vagaEscolhida, setVagaEscolhida] = useState<Clube | null>(null)

  if (carregando) return <Carregando texto="Abrindo o lobby" />
  if (erro || !liga) {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <div className="caixa-rpg max-w-md text-center">
          <p className="mb-4 font-pixel text-[16px]">{erro ?? 'Liga não encontrada.'}</p>
          <button type="button" className="botao-pixel" onClick={() => navegar({ tela: 'entrada' })}>
            Voltar
          </button>
        </div>
      </main>
    )
  }

  const meuClube = clubes.find((c) => perfil && c.donoId === perfil.id) ?? null
  const souCriador = perfil?.id === liga.criadorId
  const podeAssumir = !meuClube && liga.status === 'lobby'

  return (
    <main className="mx-auto max-w-7xl px-3 py-6 sm:px-6">
      <Cabecalho liga={liga} meuClube={meuClube} />

      <nav className="flex flex-wrap gap-1" role="tablist" aria-label="Seções do lobby">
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
            {podeAssumir && (
              <p className="mb-4 font-pixel text-[15px] text-ouro">
                Escolha uma vaga [Clube IA] e clique em ASSUMIR para comandar esse clube.
              </p>
            )}
            {!meuClube && liga.status !== 'lobby' && (
              <p className="mb-4 font-pixel text-[15px] text-perigo">Esta liga já começou: as vagas estão fechadas.</p>
            )}
            <div className="grid gap-6 lg:grid-cols-2">
              <ColunaDivisao divisao="A" clubes={clubes} meuId={perfil?.id ?? null} podeAssumir={podeAssumir} aoEscolher={setVagaEscolhida} />
              <ColunaDivisao divisao="B" clubes={clubes} meuId={perfil?.id ?? null} podeAssumir={podeAssumir} aoEscolher={setVagaEscolhida} />
            </div>
          </>
        ) : (
          <AdminJogadores liga={liga} jogadores={jogadores} souCriador={souCriador} aoMudar={recarregar} />
        )}
      </div>

      {vagaEscolhida && (
        <ModalAssumirVaga
          key={vagaEscolhida.id}
          vaga={vagaEscolhida}
          liga={liga}
          clubes={clubes}
          aoFechar={() => setVagaEscolhida(null)}
          aoAssumir={() => {
            setVagaEscolhida(null)
            void recarregar()
          }}
        />
      )}
      <VelhoCartola tela={aba === 'vagas' ? 'lobby' : 'jogadores'} />
    </main>
  )
}
