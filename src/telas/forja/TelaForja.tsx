// Tela 2: Forja do Clube (Marco 2, opcao B "Passo a passo" aprovada pelo dono em 2026-12-15).
// 1. Nome e cidade -> 2. Forma -> 3. Fundo e cores -> 4. Simbolo -> 5. Retoques (Bancada do
// Artista) -> Cerimonia de Fundacao. O rascunho fica no navegador a cada mudanca (sobrevive ao F5).
// Na vaga livre, o passo 1 assina o contrato (assumirVaga); o ultimo passo salva a identidade.
import { ArrowLeft, ChevronLeft, ChevronRight, Dices, Flag, Hammer, Save } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { BotaoTema } from '../../componentes/BotaoTema'
import { Carregando } from '../../componentes/Carregando'
import { Tutor } from '../../componentes/Tutor'
import { useDadosLiga } from '../../contexto/useDadosLiga'
import { useJogo } from '../../contexto/useJogo'
import { gerarIdentidadeProvisoria } from '../../lib/clubesIA'
import { siglaLegivel, type Retoques } from '../../lib/editorEscudo'
import { LISTA_MOLDURAS, LISTA_PADROES_ESCUDO, LISTA_SIMBOLOS, MOLDURAS, NOMES_PADROES_ESCUDO, SIMBOLOS, type SimboloId } from '../../lib/escudo'
import {
  bloqueioDaForja,
  chaveRascunho,
  escudoFinal,
  escudoMontado,
  identidadeDoRascunho,
  lerRascunho,
  PASSOS_FORJA,
  rascunhoInicial,
  sortearEscolhas,
  ULTIMO_PASSO,
  type EscolhasEscudo,
  type RascunhoForja,
} from '../../lib/forja'
import { edicaoLivre, normalizarIdentidade, problemaNaIdentidade } from '../../lib/identidadeClube'
import { hashSeed } from '../../lib/prng'
import { navegar } from '../../lib/rota'
import { som } from '../../lib/som'
import type { Clube, DadosIdentidade, LigaResumo, Perfil } from '../../tipos/dominio'
import { BancadaArtista } from './BancadaArtista'
import { CerimoniaFundacao } from './CerimoniaFundacao'
import { PassoIdentidade } from './PassoIdentidade'
import { BarraPassos, GradeEscolhas, PreviaEscudo, SeletorCor } from './PecasForja'

const EXPLICACAO_PASSO = [
  'Quem é o seu clube? A sigla já aparece na faixa do escudo.',
  'Escolha a forma do brasão. Dá para trocar depois sem perder nada.',
  'O fundo do escudo e as cores do fundo, da faixa, dos detalhes e da moldura.',
  'O símbolo que vai no peito da camisa. Ou nenhum, se preferir o escudo limpo.',
  'Opcional: retoque pixel a pixel. Se não quiser mexer, é só fundar o clube.',
]

const SEM_SIMBOLO = 'nenhum'

function lerDoNavegador(chave: string): string | null {
  try {
    return localStorage.getItem(chave)
  } catch {
    return null
  }
}

function Bloqueio({ ligaId, texto, irPara }: { ligaId: string; texto: string; irPara: Clube | null }) {
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="caixa-rpg max-w-md text-center">
        <p className="mb-4 font-texto text-[16px]">{texto}</p>
        <div className="flex flex-wrap justify-center gap-2">
          {irPara && (
            <button type="button" className="botao-pixel verde" onClick={() => navegar({ tela: 'forja', ligaId, clubeId: irPara.id })}>
              <Hammer size={14} strokeWidth={3} /> Forja do {irPara.nome}
            </button>
          )}
          <button type="button" className="botao-pixel fantasma" onClick={() => navegar({ tela: 'lobby', ligaId, aba: 'vagas' })}>
            <ArrowLeft size={14} strokeWidth={3} /> Lobby
          </button>
        </div>
      </div>
    </main>
  )
}

export function TelaForja({ ligaId, clubeId }: { ligaId: string; clubeId: string }) {
  const { perfil } = useJogo()
  const { liga, clubes, carregando, erro, recarregar } = useDadosLiga(ligaId)
  // Fica acima das checagens: depois de salvar, o clube muda (forja concluida) e a festa continua
  const [fundado, setFundado] = useState<DadosIdentidade | null>(null)

  if (fundado) return <CerimoniaFundacao ligaId={ligaId} clube={fundado} />
  if (carregando) return <Carregando texto="Acendendo a Forja" />
  if (erro || !liga || !perfil) return <Bloqueio ligaId={ligaId} texto={erro ?? 'Liga não encontrada.'} irPara={null} />
  const clube = clubes.find((c) => c.id === clubeId)
  const bloqueio = bloqueioDaForja(clube, clubes, liga, perfil.id)
  if (bloqueio || !clube) return <Bloqueio ligaId={ligaId} texto={bloqueio?.motivo ?? 'Vaga não encontrada.'} irPara={bloqueio?.irPara ?? null} />
  return <Forja key={clube.id} liga={liga} clube={clube} clubes={clubes} perfil={perfil} aoAssinar={recarregar} aoFundar={setFundado} />
}

interface PropsForja {
  liga: LigaResumo
  clube: Clube
  clubes: Clube[]
  perfil: Perfil
  aoAssinar: () => Promise<void>
  aoFundar: (clube: DadosIdentidade) => void
}

function Forja({ liga, clube, clubes, perfil, aoAssinar, aoFundar }: PropsForja) {
  const { repo, avisar } = useJogo()
  const [anoAtual] = useState(() => new Date().getFullYear())
  const siglasUsadas = useMemo(() => new Set(clubes.filter((c) => c.id !== clube.id).map((c) => c.sigla)), [clubes, clube.id])
  const [r, setR] = useState<RascunhoForja>(
    () =>
      lerRascunho(lerDoNavegador(chaveRascunho(clube.id))) ??
      rascunhoInicial({ clube, seedLiga: liga.seed, perfilId: perfil.id, apelido: perfil.apelido, siglasUsadas, anoAtual }),
  )
  const [variacao, setVariacao] = useState(0)
  const [enviando, setEnviando] = useState(false)
  // Depois de assinar, o clube ainda pode chegar sem dono por alguns instantes (tempo real)
  const [assinou, setAssinou] = useState(false)

  const dono = clube.donoId === perfil.id || assinou
  const passo = dono ? r.passo : 0
  const livre = edicaoLivre(liga.status)
  const jaFundado = clube.forjaConcluida

  useEffect(() => {
    try {
      localStorage.setItem(chaveRascunho(clube.id), JSON.stringify(r))
    } catch {
      // Navegador sem espaco ou em modo privado: a Forja segue funcionando, so nao sobrevive ao F5
    }
  }, [r, clube.id])

  const atualizar = useCallback((parcial: Partial<RascunhoForja>) => setR((atual) => ({ ...atual, ...parcial })), [])
  const mudarEscudo = (parcial: Partial<EscolhasEscudo>) => setR((atual) => ({ ...atual, escudo: { ...atual.escudo, ...parcial } }))
  const mudarRetoques = useCallback((retoques: Retoques) => setR((atual) => ({ ...atual, retoques })), [])

  const escudo = useMemo(() => escudoFinal(r), [r])
  const montado = useMemo(() => escudoMontado(r), [r])

  // Miniaturas do passo atual: cada opcao ja com as outras escolhas e os retoques
  const { molduras, padroes, simbolos } = useMemo(() => {
    const com = (parcial: Partial<EscolhasEscudo>) => escudoFinal({ ...r, escudo: { ...r.escudo, ...parcial } })
    return {
      molduras: passo === 1 ? LISTA_MOLDURAS.map((id) => ({ id, nome: MOLDURAS[id].nome, escudo: com({ moldura: id }) })) : [],
      padroes: passo === 2 ? LISTA_PADROES_ESCUDO.map((id) => ({ id, nome: NOMES_PADROES_ESCUDO[id], escudo: com({ padrao: id }) })) : [],
      simbolos:
        passo === 3
          ? [
              { id: SEM_SIMBOLO as string, nome: 'Sem símbolo', escudo: com({ simbolo: null }) },
              ...LISTA_SIMBOLOS.map((id) => ({ id: id as string, nome: SIMBOLOS[id].nome, escudo: com({ simbolo: id }) })),
            ]
          : [],
    }
  }, [passo, r])

  const irPara = (p: number) => {
    atualizar({ passo: p })
    window.scrollTo({ top: 0 })
  }

  const sortear = () => {
    som.clique()
    const v = variacao + 1
    setVariacao(v)
    atualizar({ escudo: sortearEscolhas(liga.seed, perfil.id, v) })
  }

  const conferir = (): DadosIdentidade | null => {
    const identidade = normalizarIdentidade(identidadeDoRascunho(r))
    const problema = problemaNaIdentidade(identidade, siglasUsadas, anoAtual)
    if (!problema) return identidade
    som.erro()
    avisar(problema, 'erro')
    irPara(0)
    return null
  }

  const assinar = async () => {
    const identidade = conferir()
    if (!identidade) return
    setEnviando(true)
    try {
      const provisorio = gerarIdentidadeProvisoria(hashSeed(liga.seed, perfil.id, 'forja', 0), identidade.sigla)
      await repo.assumirVaga(clube.id, {
        nome: identidade.nome,
        sigla: identidade.sigla,
        estado: identidade.estado,
        cidade: identidade.cidade,
        lat: identidade.lat,
        lng: identidade.lng,
        escudo: identidade.escudo,
        uniformeTitular: provisorio.uniformeTitular,
        uniformeReserva: provisorio.uniformeReserva,
      })
      som.confirmar()
      avisar(`Contrato assinado! Agora vamos forjar o escudo do ${identidade.nome}.`, 'sucesso')
      setAssinou(true)
      irPara(1)
      void aoAssinar()
    } catch (e) {
      som.erro()
      avisar(e instanceof Error ? e.message : 'Não foi possível assumir a vaga.', 'erro')
    } finally {
      setEnviando(false)
    }
  }

  const salvar = async () => {
    const identidade = conferir()
    if (!identidade) return
    setEnviando(true)
    try {
      await repo.salvarIdentidade(clube.id, identidade)
      try {
        localStorage.removeItem(chaveRascunho(clube.id))
      } catch {
        // sem acesso ao navegador: o rascunho velho so e ignorado na proxima vez
      }
      if (jaFundado) {
        som.confirmar()
        avisar('Identidade do clube atualizada!', 'sucesso')
        navegar({ tela: 'sede', ligaId: liga.id, aba: 'time' })
      } else {
        aoFundar(identidade)
      }
    } catch (e) {
      som.erro()
      avisar(e instanceof Error ? e.message : 'Não foi possível salvar o clube.', 'erro')
      setEnviando(false)
    }
  }

  const avancar = () => {
    if (enviando) return
    if (passo === 0 && !dono) return void assinar()
    if (passo === ULTIMO_PASSO) return void salvar()
    som.clique()
    irPara(passo + 1)
  }

  const textoAvancar =
    passo === 0 && !dono
      ? enviando
        ? 'Assinando contrato...'
        : 'Assinar e continuar'
      : passo === ULTIMO_PASSO
        ? enviando
          ? 'Salvando...'
          : jaFundado
            ? 'Salvar mudanças'
            : 'Fundar o Clube'
        : 'Avançar'

  return (
    <main className="mx-auto max-w-6xl px-3 py-6 sm:px-6">
      <header className="caixa-rpg mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-2 flex items-center gap-2">
            <button
              type="button"
              className="botao-pixel fantasma !px-2 !py-1"
              onClick={() => navegar(dono && jaFundado ? { tela: 'sede', ligaId: liga.id, aba: 'time' } : { tela: 'lobby', ligaId: liga.id, aba: 'vagas' })}
            >
              <ArrowLeft size={12} strokeWidth={3} /> {dono && jaFundado ? 'Sede' : 'Lobby'}
            </button>
            <BotaoTema />
          </div>
          <h1 className="titulo-pixel text-[34px] text-ouro sm:text-[44px]">Forja do Clube</h1>
          <p className="font-texto text-[14px] text-apagado">
            {liga.nome} • {livre ? 'Tudo pode mudar até a 1ª rodada do campeonato.' : 'Campeonato rolando: 1 mudança por temporada.'}
          </p>
        </div>
      </header>

      <BarraPassos passo={passo} liberados={dono ? ULTIMO_PASSO : 0} aoIr={irPara} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section className="caixa-rpg min-w-0" aria-labelledby="titulo-passo">
          <h2 id="titulo-passo" className="titulo-pixel text-[28px] text-ouro">
            {passo + 1}. {PASSOS_FORJA[passo]}
          </h2>
          <p className="mb-4 font-texto text-[14px] text-apagado">{EXPLICACAO_PASSO[passo]}</p>

          {passo === 0 && (
            <PassoIdentidade
              r={r}
              atualizar={atualizar}
              siglasUsadas={siglasUsadas}
              cidadeFixa={!livre}
              clubeQueSai={!dono && clube.realId !== null ? clube : null}
              anoAtual={anoAtual}
            />
          )}
          {passo === 1 && <GradeEscolhas rotulo="Forma do escudo" itens={molduras} escolhido={r.escudo.moldura} aoEscolher={(moldura) => mudarEscudo({ moldura })} />}
          {passo === 2 && (
            <div className="space-y-4">
              <GradeEscolhas rotulo="Fundo do escudo" itens={padroes} escolhido={r.escudo.padrao} aoEscolher={(padrao) => mudarEscudo({ padrao })} />
              <div className="grid gap-x-6 xl:grid-cols-2">
                <SeletorCor rotulo="Cor do fundo" cor={r.escudo.primaria} aoEscolher={(primaria) => mudarEscudo({ primaria })} />
                <SeletorCor
                  rotulo={r.escudo.padrao === 'liso' ? 'Cor da faixa (escolha um fundo com faixa)' : 'Cor da faixa'}
                  cor={r.escudo.secundaria}
                  aoEscolher={(secundaria) => mudarEscudo({ secundaria })}
                />
                <SeletorCor
                  rotulo="Cor da sigla e do símbolo"
                  cor={r.escudo.detalhe}
                  aoEscolher={(detalhe) => mudarEscudo({ detalhe })}
                  aviso={
                    !siglaLegivel(r.escudo.detalhe) && (
                      <p className="mt-1 font-texto text-[13px] font-bold text-perigo">Cor escura demais: a sigla some na faixa preta. Prefira uma cor clara.</p>
                    )
                  }
                />
                <SeletorCor rotulo="Cor da moldura" cor={r.escudo.anel} aoEscolher={(anel) => mudarEscudo({ anel })} />
              </div>
            </div>
          )}
          {passo === 3 && (
            <GradeEscolhas
              rotulo="Símbolo do escudo"
              itens={simbolos}
              escolhido={r.escudo.simbolo ?? SEM_SIMBOLO}
              aoEscolher={(id) => mudarEscudo({ simbolo: id === SEM_SIMBOLO ? null : (id as SimboloId) })}
            />
          )}
          {passo === 4 && <BancadaArtista base={montado} retoques={r.retoques} corInicial={r.escudo.detalhe} aoMudar={mudarRetoques} />}

          {passo >= 1 && passo <= 3 && (
            <button type="button" className="botao-pixel fantasma mt-4" onClick={sortear}>
              <Dices size={14} strokeWidth={3} /> Sortear de novo
            </button>
          )}
        </section>

        <aside className="caixa-rpg h-fit lg:sticky lg:top-4" aria-label="Prévia do escudo">
          <PreviaEscudo
            escudo={escudo}
            sigla={r.sigla}
            rodape={
              <div className="text-center">
                <p className="titulo-pixel text-[24px] leading-tight text-ouro">{r.nome || 'Seu clube'}</p>
                <p className="font-texto text-[13px] text-apagado">
                  {r.cidade}/{r.estado} • {r.fundacao || '----'}
                </p>
                {r.lema && <p className="font-texto text-[14px] text-celeste">"{r.lema}"</p>}
              </div>
            }
          />
        </aside>
      </div>

      <nav className="mt-4 flex flex-wrap items-center justify-between gap-3" aria-label="Navegação da Forja">
        {passo > 0 ? (
          <button type="button" className="botao-pixel fantasma" onClick={() => irPara(passo - 1)}>
            <ChevronLeft size={16} strokeWidth={3} /> Voltar
          </button>
        ) : (
          <span />
        )}
        <button type="button" className="botao-pixel grande verde" disabled={enviando} onClick={avancar}>
          {passo === ULTIMO_PASSO ? jaFundado ? <Save size={18} strokeWidth={3} /> : <Flag size={18} strokeWidth={3} /> : null}
          {textoAvancar}
          {passo < ULTIMO_PASSO && <ChevronRight size={18} strokeWidth={3} />}
        </button>
      </nav>
      {passo === ULTIMO_PASSO && !livre && (
        <p className="mt-2 text-right font-texto text-[13px] font-bold text-perigo">Salvar usa a sua única mudança desta temporada.</p>
      )}

      <Tutor tela="forja" />
    </main>
  )
}
