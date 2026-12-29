// Aba 1 da Sede: identidade do clube, proximo adversario, Gazeta, Sala de Trofeus e resumo do elenco.
import type { FichaAtributos } from '../../lib/atributos'
import { AvisoVermelho } from '../../componentes/AvisoVermelho'
import { AvisoLeilaoDivida } from './AvisoLeilaoDivida'
import { CalendarDays, ClipboardList, Hammer, Swords, Target, Trophy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { CamisaPixel } from '../../componentes/CamisaPixel'
import { Dica } from '../../componentes/Dica'
import { EscudoPixel } from '../../componentes/EscudoPixel'
import { Modal } from '../../componentes/Modal'
import { RetratoArquetipo } from '../../componentes/RetratoArquetipo'
import { INFO_ARQUETIPO } from '../../lib/arquetipos'
import { formatoDivisao, rodadasPrimeiraFase } from '../../lib/divisoes'
import { nomeDoTorneio } from '../../lib/competicoes'
import { ELENCO_MINIMO } from '../../lib/economia'
import { formatarDinheiro } from '../../lib/formatacao'
import { UF_POR_SIGLA } from '../../lib/geografia'
import { situacaoEdicao } from '../../lib/identidadeClube'
import { novaSeedAleatoria } from '../../lib/prng'
import { navegar } from '../../lib/rota'
import { NOME_POSICAO, POSICOES, type Clube, type ClubeDaLiga, type IdoloLegado, type Jogador, type LigaResumo, type Partida, type TipoTrofeu, type Trofeu } from '../../tipos/dominio'
import type { RodadaNaTela } from '../../contexto/useRodada'
import { TacaPixel } from '../../componentes/TacaPixel'
import { useJogo } from '../../contexto/useJogo'
import { BONUS_IDOLO_AUXILIAR } from '../../lib/temporada/preJogo'
import { CardFimTemporada } from './CardFimTemporada'
import { CardRodada } from './CardRodada'
import { CardGazeta } from './Gazeta'
import { ConquistasDoTecnico, MomentosDaRodada } from './MomentosDaSede'
import { posicaoNaTabela } from '../../lib/temporada/rodada'

interface Props {
  clube: ClubeDaLiga
  liga: LigaResumo
  clubes: Clube[]
  elenco: Jogador[]
  livres: Jogador[]
  partidas: readonly Partida[]
  rodada: RodadaNaTela
  souCriador: boolean
  trofeus: readonly Trofeu[]
  /** Ids dos perfis com o jogo aberto agora (Sala da Rodada). */
  online?: ReadonlySet<string> | null
  /** Todos os jogadores da liga e as fichas reais (passo a passo do jogo: forca dos dois titulares). */
  jogadores?: readonly Jogador[]
  fichas?: ReadonlyMap<string, FichaAtributos> | null
}


function BotaoForja({ clube, liga }: { clube: ClubeDaLiga; liga: LigaResumo }) {
  const situacao = situacaoEdicao(clube, liga)
  const abrir = () => navegar({ tela: 'forja', ligaId: liga.id, clubeId: clube.id })
  if (!clube.forjaConcluida) {
    return (
      <button type="button" className="botao-pixel verde" onClick={abrir}>
        <Hammer size={14} strokeWidth={3} /> Forjar o Clube
      </button>
    )
  }
  if (!situacao.pode) return <p className="font-texto text-[13px] text-apagado">{situacao.motivo}</p>
  return (
    <div className="flex flex-col items-center gap-1">
      <button type="button" className="botao-pixel fantasma" onClick={abrir}>
        <Hammer size={14} strokeWidth={3} /> Mudar na Forja
      </button>
      <p className="font-texto text-[12px] text-apagado">
        {situacao.livre ? 'Livre até a 1ª rodada do campeonato.' : 'Com o campeonato rolando: 1 mudança por temporada.'}
      </p>
    </div>
  )
}

function CardIdentidade({ clube, liga, clubes, partidas, trofeus }: { clube: ClubeDaLiga; liga: LigaResumo; clubes: readonly Clube[]; partidas: readonly Partida[]; trofeus: readonly Trofeu[] }) {
  return (
    <section className="caixa-rpg flex flex-col items-center gap-3 text-center">
      <EscudoPixel escudo={clube.escudo} escala={4} titulo={`Escudo do ${clube.nome}`} />
      <h2 className="titulo-pixel text-[30px] text-ouro">{clube.nome}</h2>
      <p className="font-texto text-[14px] text-apagado">
        {clube.cidade} / {UF_POR_SIGLA[clube.estado]?.nome ?? clube.estado} • Fundado em {clube.fundacao}
      </p>
      {clube.lema && <p className="font-texto text-[15px] text-celeste">"{clube.lema}"</p>}
      <div className="flex gap-4">
        <div>
          <CamisaPixel uniforme={clube.uniformeTitular} escala={2} titulo="Uniforme titular" />
          <p className="font-texto text-[12px] text-apagado">Titular</p>
        </div>
        <div>
          <CamisaPixel uniforme={clube.uniformeReserva} escala={2} titulo="Uniforme reserva" />
          <p className="font-texto text-[12px] text-apagado">Reserva</p>
        </div>
      </div>
      <div className="w-full space-y-1 text-left font-texto text-[14px]">
        <p>
          <span className="text-apagado">Estádio:</span> {clube.nomeEstadio}
        </p>
        <p>
          <span className="text-apagado">Patrocínio:</span> {clube.uniformeTitular.patrocinio}
        </p>
        {clube.arquetipo ? (
          <div className="flex items-center gap-3 pt-1" aria-label="Arquétipo do técnico">
            <span className="shrink-0 border-4 border-sombra" style={{ background: INFO_ARQUETIPO[clube.arquetipo].fundo }}>
              <RetratoArquetipo arquetipo={clube.arquetipo} escala={1} />
            </span>
            <span className="min-w-0">
              <span className="block font-bold">{INFO_ARQUETIPO[clube.arquetipo].nome}</span>
              <span className="block text-[13px] text-apagado">
                {INFO_ARQUETIPO[clube.arquetipo].resumo} • {INFO_ARQUETIPO[clube.arquetipo].vale}
              </span>
            </span>
          </div>
        ) : (
          <p>
            <span className="text-apagado">Arquétipo:</span> <span className="text-ouro">a definir na Forja do Clube</span>
          </p>
        )}
      </div>
      <ConquistasDoTecnico liga={liga} clube={clube} clubes={clubes} partidas={partidas} trofeus={trofeus} />
      <BotaoForja clube={clube} liga={liga} />
    </section>
  )
}

function CardProximoAdversario({ clube, liga, clubes }: { clube: ClubeDaLiga; liga: LigaResumo; clubes: Clube[] }) {
  // Regra R1b: numeros de rodadas vem de src/lib/divisoes.ts (a Serie C tem 1a fase de 23 rodadas)
  const rodadas = rodadasPrimeiraFase(clube.divisao, liga.formato)
  const fase = formatoDivisao(clube.divisao) === 'serie_c_real' ? '1ª fase da ' : ''
  const vizinhos = clubes.filter((c) => c.id !== clube.id && c.divisao === clube.divisao && c.estado === clube.estado)
  return (
    <section className="caixa-rpg">
      <h3 className="titulo-pixel mb-3 flex items-center gap-2 text-[20px] text-ouro">
        <CalendarDays size={14} /> Próximo Adversário
      </h3>
      <p className="font-texto text-[15px]">
        O calendário de {rodadas} rodadas da {fase}Série {clube.divisao} é sorteado assim que o Mercado Inicial terminar.
      </p>
      {vizinhos.length > 0 ? (
        <div className="mt-3">
          <p className="mb-2 font-texto text-[14px] text-apagado">Vizinhos de estado na sua série (cheiro de clássico):</p>
          <div className="flex flex-wrap gap-2">
            {vizinhos.map((c) => (
              <span key={c.id} className="flex items-center gap-2 border-4 border-sombra bg-noite-2 px-2 py-1">
                <EscudoPixel escudo={c.escudo} escala={1} />
                <span className="font-texto text-[14px]">{c.nome}</span>
              </span>
            ))}
          </div>
        </div>
      ) : (
        <p className="mt-3 font-texto text-[14px] text-apagado">Nenhum rival do seu estado na Série {clube.divisao}: toda viagem será longa!</p>
      )}
    </section>
  )
}

const ORDEM_TROFEU: Readonly<Record<TipoTrofeu, number>> = { campeao: 0, vice: 1, terceiro: 2, quarto: 3, acesso: 4 }

function Prateleira({ titulo, trofeus, vazio }: { titulo: string; trofeus: readonly Trofeu[]; vazio: string }) {
  return (
    <div className="mb-4 last:mb-0">
      <div className="flex min-h-20 flex-wrap items-end justify-center gap-x-5 gap-y-2 px-2">
        {trofeus.length === 0 ? (
          <p className="pb-2 text-center font-texto text-[14px] text-[#d8b890]">{vazio}</p>
        ) : (
          trofeus.map((t) => (
            <span key={t.id} className="flex flex-col items-center gap-1">
              <TacaPixel tipo={t.tipo} escala={3} titulo={`${t.descricao} (temporada ${t.temporada})`} />
              <span className="font-texto text-[11px] font-bold text-papel">T{t.temporada} • {nomeDoTorneio(t.divisao)}</span>
            </span>
          ))
        )}
      </div>
      <div className="h-3 border-y-4 border-[#1e1008] bg-[#8a5a30]" />
      <p className="pt-1 text-center font-texto text-[12px] text-[#d8b890]">{titulo}</p>
    </div>
  )
}

/** Camisas aposentadas e Auxiliares Tecnicos idolos (Legado de Idolos). */
function PrateleiraIdolos({ clube, aberta }: { clube: ClubeDaLiga; aberta: boolean }) {
  const { repo } = useJogo()
  const [idolos, setIdolos] = useState<{ ligaId: string; lista: IdoloLegado[] } | null>(null)
  useEffect(() => {
    if (!aberta) return
    let ativo = true
    repo.listarLegado(clube.ligaId).then(
      (lista) => {
        if (ativo) setIdolos({ ligaId: clube.ligaId, lista })
      },
      () => {
        if (ativo) setIdolos({ ligaId: clube.ligaId, lista: [] })
      },
    )
    return () => {
      ativo = false
    }
  }, [repo, clube.ligaId, aberta])
  const meus = (idolos?.ligaId === clube.ligaId ? idolos.lista : []).filter((i) => i.clubeId === clube.id)
  return (
    <div className="mb-4 last:mb-0">
      <div className="flex min-h-20 flex-wrap items-end justify-center gap-x-5 gap-y-2 px-2">
        {meus.length === 0 ? (
          <p className="pb-2 text-center font-texto text-[14px] text-[#d8b890]">Os ídolos do clube vão aparecer aqui.</p>
        ) : (
          meus.map((i) => (
            <span key={i.id} className="flex max-w-[7rem] flex-col items-center gap-1 text-center">
              {i.tipo === 'camisa_aposentada' ? (
                <CamisaPixel uniforme={clube.uniformeTitular} escala={2} titulo={`Camisa aposentada de ${i.nome}`} />
              ) : (
                <span className="selo-pixel !bg-celeste-vivo !text-sombra">AUX. {i.posicao} +{BONUS_IDOLO_AUXILIAR}</span>
              )}
              <span className="font-texto text-[11px] font-bold text-papel">{i.nome}</span>
              <span className="font-texto text-[10px] text-[#d8b890]">
                {i.posicao} • {i.temporadas} temporadas • até T{i.temporada}
              </span>
            </span>
          ))
        )}
      </div>
      <div className="h-3 border-y-4 border-[#1e1008] bg-[#8a5a30]" />
      <p className="pt-1 text-center font-texto text-[12px] text-[#d8b890]">Legado: camisas aposentadas e Auxiliares Técnicos ídolos</p>
    </div>
  )
}

function SalaDeTrofeus({ clube, trofeus }: { clube: ClubeDaLiga; trofeus: readonly Trofeu[] }) {
  const [aberta, setAberta] = useState(false)
  const meus = trofeus
    .filter((t) => t.clubeId === clube.id)
    .sort((a, b) => a.temporada - b.temporada || ORDEM_TROFEU[a.tipo] - ORDEM_TROFEU[b.tipo])
  const tacas = meus.filter((t) => t.tipo !== 'acesso')
  const acessos = meus.filter((t) => t.tipo === 'acesso')
  const titulos = meus.filter((t) => t.tipo === 'campeao').length
  return (
    <>
      <button type="button" className="botao-pixel grande w-full" onClick={() => setAberta(true)}>
        <Trophy size={18} strokeWidth={3} /> Sala de Troféus{meus.length > 0 ? ` (${meus.length})` : ''}
      </button>
      <Modal aberto={aberta} titulo={`Sala de Troféus — ${clube.sigla}`} aoFechar={() => setAberta(false)} largura="lg">
        {meus.length > 0 && (
          <p className="mb-3 font-texto text-[15px]">
            {titulos > 0 ? `${titulos} ${titulos === 1 ? 'título' : 'títulos'}` : 'Nenhum título ainda'} • {acessos.length} {acessos.length === 1 ? 'acesso' : 'acessos'} •{' '}
            {tacas.length - titulos} {tacas.length - titulos === 1 ? 'pódio' : 'pódios'}
          </p>
        )}
        <div className="border-4 border-sombra bg-[#3a2414] p-4">
          <Prateleira titulo="Taças (campeão, vice, 3º e 4º)" trofeus={tacas} vazio={`Estante vazia. A história do ${clube.nome} começa agora.`} />
          <Prateleira titulo="Troféus de acesso" trofeus={acessos} vazio="O primeiro acesso ainda vai chegar." />
          <PrateleiraIdolos clube={clube} aberta={aberta} />
        </div>
      </Modal>
    </>
  )
}

function CardJogoTreino({ clube, liga, clubes }: { clube: ClubeDaLiga; liga: LigaResumo; clubes: Clube[] }) {
  // Adversarios: a propria serie primeiro (os mais fortes em cima), depois as outras
  const opcoes = clubes
    .filter((c) => c.id !== clube.id)
    .sort((a, b) => Number(b.divisao === clube.divisao) - Number(a.divisao === clube.divisao) || a.divisao.localeCompare(b.divisao) || (b.forcaReal ?? 0) - (a.forcaReal ?? 0))
  const [rivalId, setRivalId] = useState(opcoes[0]?.id ?? '')
  const [mando, setMando] = useState<'casa' | 'fora'>('casa')
  const rival = clubes.find((c) => c.id === rivalId)
  return (
    <section className="caixa-rpg" aria-label="Prancheta e amistoso">
      <h3 className="titulo-pixel mb-2 flex items-center gap-2 text-[20px] text-ouro">
        <ClipboardList size={14} /> Prancheta & Jogo-treino
      </h3>
      <p className="mb-3 font-texto text-[14px]">
        Monte 3 planos táticos, escolha os batedores e as regras do Auxiliar. Depois teste tudo num amistoso ao vivo contra qualquer clube da liga
        (não vale pontos nem dinheiro).
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <button type="button" className="botao-pixel azul" onClick={() => navegar({ tela: 'prancheta', ligaId: liga.id })}>
          <ClipboardList size={14} strokeWidth={3} /> Prancheta Tática
        </button>
        <label className="flex min-w-[200px] flex-1 flex-col gap-1 font-texto text-[13px] font-extrabold">
          Adversário
          <select className="campo-pixel !py-1" value={rivalId} onChange={(e) => setRivalId(e.target.value)} aria-label="Adversário do amistoso">
            {opcoes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome} (Série {c.divisao}{c.forcaReal ? ` • força ${Math.round(c.forcaReal)}` : ''}{c.donoId ? ' • amigo' : ''})
              </option>
            ))}
          </select>
        </label>
        <div className="flex gap-1" role="group" aria-label="Mando do amistoso">
          <button type="button" className="aba-pixel !text-[13px]" aria-pressed={mando === 'casa'} onClick={() => setMando('casa')}>
            Em casa
          </button>
          <button type="button" className="aba-pixel !text-[13px]" aria-pressed={mando === 'fora'} onClick={() => setMando('fora')}>
            Fora
          </button>
        </div>
        <button
          type="button"
          className="botao-pixel verde"
          disabled={!rival}
          onClick={() => rival && navegar({ tela: 'amistoso', ligaId: liga.id, rivalId: rival.id, seed: novaSeedAleatoria(), mando, soPenaltis: false })}
        >
          <Swords size={14} strokeWidth={3} /> Jogar amistoso
        </button>
        <button
          type="button"
          className="botao-pixel"
          disabled={!rival}
          onClick={() => rival && navegar({ tela: 'amistoso', ligaId: liga.id, rivalId: rival.id, seed: novaSeedAleatoria(), mando, soPenaltis: true })}
        >
          <Target size={14} strokeWidth={3} /> Treino de pênaltis
        </button>
      </div>
    </section>
  )
}

function ResumoElenco({ clube, elenco }: { clube: ClubeDaLiga; elenco: Jogador[] }) {
  const folha = elenco.reduce((s, j) => s + j.salario, 0)
  const media = elenco.length ? Math.round(elenco.reduce((s, j) => s + j.overall, 0) / elenco.length) : 0
  return (
    <section className="caixa-rpg">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="titulo-pixel text-[20px] text-ouro">Resumo do Elenco</h3>
        <Dica texto={`Mínimo obrigatório: ${ELENCO_MINIMO} atletas para disputar o campeonato.`}>
          <span className={`selo-pixel ${elenco.length >= ELENCO_MINIMO ? '!bg-gramado-vivo !text-sombra' : '!bg-perigo-vivo !text-white'}`}>
            {elenco.length}/{ELENCO_MINIMO}
          </span>
        </Dica>
      </div>
      <div className="mb-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
        {POSICOES.map((p) => (
          <Dica key={p} texto={`${NOME_POSICAO[p]}: ${elenco.filter((j) => j.posicao === p).length} no elenco`}>
            <span className="flex w-full flex-col items-center border-4 border-sombra bg-noite-2 py-2">
              <span className="titulo-pixel text-[20px] text-apagado">{p}</span>
              <span className="font-texto text-[18px]">{elenco.filter((j) => j.posicao === p).length}</span>
            </span>
          </Dica>
        ))}
      </div>
      {elenco.length === 0 ? (
        <p className="font-texto text-[15px] text-apagado">
          Vestiário vazio. Os primeiros reforços do {clube.sigla} chegam no Mercado Inicial.
        </p>
      ) : (
        <p className="font-texto text-[15px]">
          OVR médio {media} • Folha salarial {formatarDinheiro(folha)}/rodada
        </p>
      )}
    </section>
  )
}

export function AbaSedeTime({ clube, liga, clubes, elenco, livres, jogadores, fichas, partidas, rodada, souCriador, trofeus, online }: Props) {
  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <div className="space-y-6">
        <CardIdentidade clube={clube} liga={liga} clubes={clubes} partidas={partidas} trofeus={trofeus} />
        <SalaDeTrofeus clube={clube} trofeus={trofeus} />
      </div>
      <div className="space-y-6">
        <MomentosDaRodada liga={liga} clube={clube} clubes={clubes} elenco={elenco} partidas={partidas} posicao={liga.status === 'temporada' || liga.status === 'entre_temporadas' ? posicaoNaTabela(clube, clubes, partidas) : null} />
        <AvisoVermelho caixa={clube.caixa} rodadasNoVermelho={clube.rodadasNoVermelho} />
        {liga.status !== 'lobby' && liga.status !== 'mercado' && <AvisoLeilaoDivida liga={liga} clube={clube} clubes={clubes} jogadores={[...elenco, ...livres]} />}
        {liga.status === 'entre_temporadas' ? (
          <CardFimTemporada clube={clube} liga={liga} clubes={clubes} elenco={elenco} partidas={partidas} trofeus={trofeus} souCriador={souCriador} />
        ) : liga.status === 'encerrada' ? (
          <section className="caixa-rpg">
            <h3 className="titulo-pixel mb-2 text-[24px] text-ouro">A copa terminou!</h3>
            <p className="mb-3 font-texto text-[15px]">O campeão, a chave e a artilharia ficam guardados na aba 3. Copa. Que tal uma revanche numa copa nova?</p>
            <button type="button" className="botao-pixel" onClick={() => navegar({ tela: 'sede', ligaId: liga.id, aba: 'liga' })}>
              Ver o campeão
            </button>
          </section>
        ) : liga.status === 'temporada' ? (
          <CardRodada clube={clube} liga={liga} clubes={clubes} partidas={partidas} rodada={rodada} souCriador={souCriador} online={online} jogadores={jogadores} fichas={fichas} />
        ) : (
          <CardProximoAdversario clube={clube} liga={liga} clubes={clubes} />
        )}
        <CardJogoTreino clube={clube} liga={liga} clubes={clubes} />
        <CardGazeta clube={clube} liga={liga} clubes={clubes} partidas={partidas} livres={livres} elenco={elenco} />
        <ResumoElenco clube={clube} elenco={elenco} />
      </div>
    </div>
  )
}
