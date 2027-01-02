// Tela 2: Forja do Clube (Marco 2, opcao B "Passo a passo" aprovada pelo dono em 2026-12-15).
// 1. Nome e cidade -> 2. Forma -> 3. Fundo e cores -> 4. Simbolo -> 5. Retoques (Bancada do
// Artista) -> 6. Uniforme titular -> 7. Uniforme reserva (Estudio) -> 8. Arquetipo (contratos) ->
// Cerimonia de Fundacao. O rascunho fica no navegador a cada mudanca (sobrevive ao F5).
// Quem ainda nao tem clube abre a Forja pela rota #/forja/<liga>/nova (vaga automatica, pedido do dono em
// 2027-01-02): o passo 1 mostra o clube que sai agora (vagaAutomatica) e assina o contrato da vaga
// (assumirVagaAutomatica); o banco escolhe de verdade e o rascunho passa para o clube que veio. O ultimo passo assina o contrato
// do tecnico (definirArquetipo, com o aperto de maos em tela cheia) e salva a identidade.
import { MarcaJogo } from '../../componentes/Marca'
import { ArrowLeft, ChevronLeft, ChevronRight, Dices, Flag, Hammer, Save, Shuffle } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ApertoDeMaos } from '../../componentes/ApertoDeMaos'
import { BoasVindasLiga } from '../../componentes/BoasVindasLiga'
import { BonecoPixel } from '../../componentes/BonecoPixel'
import { BotaoTema } from '../../componentes/BotaoTema'
import { CamisaPixel } from '../../componentes/CamisaPixel'
import { EscudoPixel } from '../../componentes/EscudoPixel'
import { Carregando } from '../../componentes/Carregando'
import { Tutor } from '../../componentes/Tutor'
import { useDadosLiga } from '../../contexto/useDadosLiga'
import { useJogo } from '../../contexto/useJogo'
import { sortearAparencia } from '../../lib/boneco'
import { siglaLegivel, type Retoques } from '../../lib/editorEscudo'
import { LISTA_MOLDURAS, LISTA_PADROES_ESCUDO, LISTA_SIMBOLOS, MOLDURAS, NOMES_PADROES_ESCUDO, SIMBOLOS, type SimboloId } from '../../lib/escudo'
import {
  bloqueioDaForja,
  camisasComCoresDoEscudo,
  chaveRascunho,
  escudoFinal,
  escudoMontado,
  identidadeDoRascunho,
  lerRascunho,
  PASSO_ARQUETIPO,
  PASSO_RESERVA,
  PASSO_TITULAR,
  PASSOS_FORJA,
  rascunhoInicial,
  sortearEscolhas,
  ULTIMO_PASSO,
  type EscolhasEscudo,
  type RascunhoForja,
} from '../../lib/forja'
import { edicaoLivre, normalizarIdentidade, problemaNaIdentidade } from '../../lib/identidadeClube'
import { PALETA_RETRO } from '../../lib/paleta'
import { criarRng, hashSeed } from '../../lib/prng'
import { navegar } from '../../lib/rota'
import { VAGA_NOVA, vagaAutomatica } from '../../lib/vagaAutomatica'
import { som } from '../../lib/som'
import type { Arquetipo, Clube, DadosIdentidade, LigaResumo, Perfil, Uniforme } from '../../tipos/dominio'
import { BancadaArtista } from './BancadaArtista'
import { CerimoniaFundacao, type Fundacao } from './CerimoniaFundacao'
import { PassoArquetipo } from './PassoArquetipo'
import { PassoIdentidade } from './PassoIdentidade'
import { PassoUniforme } from './PassoUniforme'
import { BarraPassos, GradeEscolhas, PreviaEscudo, SeletorCor } from './PecasForja'

const EXPLICACAO_PASSO = [
  'Quem é o seu clube? A sigla já aparece na faixa do escudo.',
  'Escolha a forma do brasão. Dá para trocar depois sem perder nada.',
  'O fundo do escudo e as cores do fundo, da faixa, dos detalhes e da moldura.',
  'O símbolo que vai no peito da camisa. Ou nenhum, se preferir o escudo limpo.',
  'Opcional: retoque pixel a pixel. Se não quiser mexer, é só avançar.',
  'O uniforme principal: padrão, cores, gola, manga, calção, meião e patrocínio. O jogador ao lado mostra como fica.',
  'O uniforme reserva: usado fora de casa quando as camisas dos dois times se confundem.',
  'Quem é você no comando? Escolha o contrato de técnico: o bônus vale para sempre.',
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
  const [fundado, setFundado] = useState<Fundacao | null>(null)

  if (fundado) return <CerimoniaFundacao ligaId={ligaId} fundacao={fundado} />
  if (carregando) return <Carregando texto="Acendendo a Forja" />
  if (erro || !liga || !perfil) return <Bloqueio ligaId={ligaId} texto={erro ?? 'Liga não encontrada.'} irPara={null} />
  const meu = clubes.find((c) => c.donoId === perfil.id)
  const daRota = clubes.find((c) => c.id === clubeId)
  // Sem clube ainda: a vaga e automatica (o clube da rota so vale se ja for seu ou de outro tecnico)
  const novo = !meu && liga.status === 'lobby' && (clubeId === VAGA_NOVA || (daRota !== undefined && daRota.donoId === null))
  const clube = novo ? vagaAutomatica(clubes, liga.modo) ?? undefined : clubeId === VAGA_NOVA ? meu : daRota
  if (novo && !clube) return <Bloqueio ligaId={ligaId} texto="Não sobrou vaga nesta liga: todos os clubes de entrada já têm técnico." irPara={null} />
  const bloqueio = bloqueioDaForja(clube, clubes, liga, perfil.id)
  if (bloqueio || !clube) return <Bloqueio ligaId={ligaId} texto={bloqueio?.motivo ?? 'Vaga não encontrada.'} irPara={bloqueio?.irPara ?? null} />
  // Na vaga nova a chave fica pela liga: se um amigo levar o clube previsto, a tela troca de clube sem perder o rascunho
  return (
    <Forja
      key={novo ? `${VAGA_NOVA}-${liga.id}` : clube.id}
      novo={novo}
      liga={liga}
      clube={clube}
      clubes={clubes}
      perfil={perfil}
      aoAssinar={recarregar}
      aoFundar={setFundado}
    />
  )
}

interface PropsForja {
  /** Vaga automatica: o clube e so a previsao de quem sai; o banco escolhe na assinatura. */
  novo: boolean
  liga: LigaResumo
  clube: Clube
  clubes: Clube[]
  perfil: Perfil
  aoAssinar: () => Promise<void>
  aoFundar: (fundado: Fundacao) => void
}

function Forja({ novo, liga, clube, clubes, perfil, aoAssinar, aoFundar }: PropsForja) {
  const { repo, avisar } = useJogo()
  const chave = chaveRascunho(novo ? `${VAGA_NOVA}-${liga.id}` : clube.id)
  const [anoAtual] = useState(() => new Date().getFullYear())
  const siglasUsadas = useMemo(() => new Set(clubes.filter((c) => c.id !== clube.id).map((c) => c.sigla)), [clubes, clube.id])
  const [r, setR] = useState<RascunhoForja>(() => {
    const inicial = rascunhoInicial({ clube, seedLiga: liga.seed, perfilId: perfil.id, apelido: perfil.apelido, siglasUsadas, anoAtual })
    return lerRascunho(lerDoNavegador(chave), inicial) ?? inicial
  })
  // Jogador que veste o uniforme na previa (botao "Outro jogador" sorteia outro)
  const [jogador, setJogador] = useState(0)
  const aparencia = useMemo(() => sortearAparencia(criarRng(hashSeed(liga.seed, perfil.id, 'boneco', jogador))), [liga.seed, perfil.id, jogador])
  const [variacao, setVariacao] = useState(0)
  const [enviando, setEnviando] = useState(false)
  // Depois de assinar, o clube ainda pode chegar sem dono por alguns instantes (tempo real)
  const [assinou, setAssinou] = useState(false)
  // Aperto de maos em tela cheia enquanto o contrato do tecnico e gravado
  const [aperto, setAperto] = useState<Arquetipo | null>(null)
  const fimDoAperto = useRef<(() => void) | null>(null)

  const dono = clube.donoId === perfil.id || assinou
  const passo = dono ? r.passo : 0
  const livre = edicaoLivre(liga)
  const jaFundado = clube.forjaConcluida

  useEffect(() => {
    try {
      localStorage.setItem(chave, JSON.stringify(r))
    } catch {
      // Navegador sem espaco ou em modo privado: a Forja segue funcionando, so nao sobrevive ao F5
    }
  }, [r, chave])

  const atualizar = useCallback((parcial: Partial<RascunhoForja>) => setR((atual) => ({ ...atual, ...parcial })), [])
  // As camisas que o tecnico ainda nao mexeu acompanham as cores do escudo
  const mudarEscudo = (parcial: Partial<EscolhasEscudo>) => setR((atual) => camisasComCoresDoEscudo({ ...atual, escudo: { ...atual.escudo, ...parcial } }))
  const mudarRetoques = useCallback((retoques: Retoques) => setR((atual) => ({ ...atual, retoques })), [])
  const mudarTitular = useCallback((titular: Uniforme) => setR((atual) => ({ ...atual, titular, camisasMexidas: { ...atual.camisasMexidas, titular: true } })), [])
  const mudarReserva = useCallback((reserva: Uniforme) => setR((atual) => ({ ...atual, reserva, camisasMexidas: { ...atual.camisasMexidas, reserva: true } })), [])
  const coresEscudo: [string, string, string] = [PALETA_RETRO[r.escudo.primaria], PALETA_RETRO[r.escudo.secundaria], PALETA_RETRO[r.escudo.detalhe]]
  const noEstudio = passo === PASSO_TITULAR || passo === PASSO_RESERVA
  // contrato que vale: o gravado no banco (definitivo) ou o escolhido agora no passo 8
  const arquetipo = clube.arquetipo ?? r.arquetipo
  const outroJogador = () => {
    som.clique()
    setJogador((j) => j + 1)
  }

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
    mudarEscudo(sortearEscolhas(liga.seed, perfil.id, v))
  }

  const conferir = (): DadosIdentidade | null => {
    const identidade = normalizarIdentidade(identidadeDoRascunho(r))
    const problema = problemaNaIdentidade(identidade, siglasUsadas, anoAtual)
    if (!problema) return identidade
    som.erro()
    avisar(problema, 'erro')
    irPara(problema.startsWith('Uniforme') ? PASSO_TITULAR : 0)
    return null
  }

  const assinar = async () => {
    const identidade = conferir()
    if (!identidade) return
    setEnviando(true)
    try {
      const assinado = await repo.assumirVagaAutomatica(liga.id, {
        nome: identidade.nome,
        sigla: identidade.sigla,
        estado: identidade.estado,
        cidade: identidade.cidade,
        lat: identidade.lat,
        lng: identidade.lng,
        escudo: identidade.escudo,
        uniformeTitular: identidade.uniformeTitular,
        uniformeReserva: identidade.uniformeReserva,
      })
      som.confirmar()
      const saiu = clubes.find((c) => c.id === assinado.id)?.nome ?? clube.nome
      avisar(`Contrato assinado! Seu clube entra no lugar do ${saiu}. Agora vamos forjar o escudo.`, 'sucesso')
      // O rascunho passa para o clube que o banco entregou e a Forja segue no passo 2
      try {
        localStorage.setItem(chaveRascunho(assinado.id), JSON.stringify({ ...r, passo: 1 }))
        localStorage.removeItem(chave)
      } catch {
        // sem acesso ao navegador: a Forja recomeca do rascunho inicial do clube
      }
      setAssinou(true)
      await aoAssinar()
      window.scrollTo({ top: 0 })
      navegar({ tela: 'forja', ligaId: liga.id, clubeId: assinado.id })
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
    if (!arquetipo) {
      som.erro()
      avisar('Escolha um dos 4 contratos de técnico.', 'erro')
      return
    }
    // contrato novo: o aperto de maos comeca ja (no clique, com som) enquanto o banco grava
    const novoContrato = clube.arquetipo === null
    const apertoAcabou = novoContrato
      ? new Promise<void>((resolver) => {
          fimDoAperto.current = resolver
        })
      : Promise.resolve()
    setEnviando(true)
    if (novoContrato) setAperto(arquetipo)
    try {
      if (novoContrato) await repo.definirArquetipo(clube.id, arquetipo)
      await repo.salvarIdentidade(clube.id, identidade)
      try {
        localStorage.removeItem(chave)
      } catch {
        // sem acesso ao navegador: o rascunho velho so e ignorado na proxima vez
      }
      await apertoAcabou
      if (jaFundado) {
        som.confirmar()
        avisar(novoContrato ? 'Contrato assinado e identidade do clube atualizada!' : 'Identidade do clube atualizada!', 'sucesso')
        navegar({ tela: 'sede', ligaId: liga.id, aba: 'time' })
      } else {
        aoFundar({ clube: identidade, aparencia, arquetipo, assinatura: perfil.apelido })
      }
    } catch (e) {
      setAperto(null)
      fimDoAperto.current = null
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
            ? clube.arquetipo === null
              ? 'Assinar e salvar'
              : 'Salvar mudanças'
            : 'Assinar e fundar o clube'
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
            <MarcaJogo className="ml-2 hidden sm:flex" />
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
          {passo === PASSO_TITULAR && (
            <PassoUniforme key="titular" uniforme={r.titular} aoMudar={mudarTitular} coresEscudo={coresEscudo} aparencia={aparencia} aoOutroJogador={outroJogador} />
          )}
          {passo === PASSO_RESERVA && (
            <PassoUniforme
              key="reserva"
              uniforme={r.reserva}
              aoMudar={mudarReserva}
              titular={r.titular}
              coresEscudo={coresEscudo}
              aparencia={aparencia}
              aoOutroJogador={outroJogador}
            />
          )}

          {passo === PASSO_ARQUETIPO && (
            <PassoArquetipo
              escolhido={arquetipo}
              assinado={clube.arquetipo}
              assinatura={perfil.apelido}
              aoEscolher={(escolhido) => atualizar({ arquetipo: escolhido })}
            />
          )}

          {passo >= 1 && passo <= 3 && (
            <button type="button" className="botao-pixel fantasma mt-4" onClick={sortear}>
              <Dices size={14} strokeWidth={3} /> Sortear de novo
            </button>
          )}
        </section>

        {noEstudio ? (
          <aside className="caixa-rpg hidden h-fit lg:sticky lg:top-4 lg:block" aria-label="Prévia do uniforme no jogador">
            <div className="flex flex-col items-center gap-3">
              <div className="caixa-papel flex w-full justify-center p-3">
                <BonecoPixel
                  uniforme={passo === PASSO_RESERVA ? r.reserva : r.titular}
                  aparencia={aparencia}
                  escala={4}
                  titulo="Jogador com o uniforme"
                />
              </div>
              <button
                type="button"
                className="botao-pixel fantasma"
                onClick={outroJogador}
              >
                <Shuffle size={14} strokeWidth={3} /> Outro jogador
              </button>
              <div className="flex items-end gap-3" aria-label="Escudo e uniformes">
                <EscudoPixel escudo={escudo} escala={2} />
                <figure className="flex flex-col items-center">
                  <CamisaPixel uniforme={r.titular} escala={2} titulo="Uniforme titular" />
                  <figcaption className="font-texto text-[12px] font-bold text-apagado">Titular</figcaption>
                </figure>
                <figure className="flex flex-col items-center">
                  <CamisaPixel uniforme={r.reserva} escala={2} titulo="Uniforme reserva" />
                  <figcaption className="font-texto text-[12px] font-bold text-apagado">Reserva</figcaption>
                </figure>
              </div>
              <p className="titulo-pixel text-center text-[24px] leading-tight text-ouro">{r.nome || 'Seu clube'}</p>
            </div>
          </aside>
        ) : (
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
        )}
      </div>

      <nav className="mt-4 flex flex-wrap items-center justify-between gap-3" aria-label="Navegação da Forja">
        {passo > 0 ? (
          <button type="button" className="botao-pixel fantasma" onClick={() => irPara(passo - 1)}>
            <ChevronLeft size={16} strokeWidth={3} /> Voltar
          </button>
        ) : (
          <span />
        )}
        <button type="button" className="botao-pixel grande verde" disabled={enviando || (passo === ULTIMO_PASSO && !arquetipo)} onClick={avancar}>
          {passo === ULTIMO_PASSO ? jaFundado ? <Save size={18} strokeWidth={3} /> : <Flag size={18} strokeWidth={3} /> : null}
          {textoAvancar}
          {passo < ULTIMO_PASSO && <ChevronRight size={18} strokeWidth={3} />}
        </button>
      </nav>
      {passo === ULTIMO_PASSO && !livre && (
        <p className="mt-2 text-right font-texto text-[13px] font-bold text-perigo">Salvar usa a sua única mudança desta temporada.</p>
      )}

      <Tutor tela="forja" />
      <BoasVindasLiga ligaId={liga.id} perfilId={perfil.id} apelido={perfil.apelido} nomeLiga={liga.nome} copa={liga.modo === 'copa'} />
      {aperto && (
        <ApertoDeMaos
          arquetipo={aperto}
          uniforme={r.titular}
          clubeNome={r.nome}
          aoTerminar={() => fimDoAperto.current?.()}
        />
      )}
    </main>
  )
}
