// Ficha do clube (item 38 do teste dos amigos, 2026-12-29): tocar num clube na tabela, nos resultados
// ou no mapa da aba Liga & Mapa abre esta janela. So informa: escudo, tecnico, cidade, estadio,
// posicao, ultimos jogos, artilheiro, trofeus e elenco (OVR e posicao; os tracos so o Olheiro ve).
import { useState } from 'react'
import { Building2, ChevronRight, Goal, Shirt, Trophy, UserRound } from 'lucide-react'
import { Modal } from '../../componentes/Modal'
import { EscudoPixel } from '../../componentes/EscudoPixel'
import { SeloLado } from '../../componentes/SeloLado'
import { INFO_ARQUETIPO } from '../../lib/arquetipos'
import { DIVISOES } from '../../lib/divisoes'
import { CAPACIDADE_ARQUIBANCADA } from '../../lib/economia'
import { nomeDoTorneio } from '../../lib/competicoes'
import { INFO_TRACOS, SIGLA_TRACO } from '../../lib/tracos'
import { artilharia } from '../../lib/temporada/classificacao'
import { tabelaDaDivisao } from '../../lib/temporada/rodada'
import { useAbrirFicha } from './abrirFicha'
import { JogadorNaFicha } from './JogadorNaFicha'
import { POSICOES, type Clube, type Divisao, type Jogador, type Partida, type Trofeu } from '../../tipos/dominio'

interface Props {
  clubeId: string | null
  /** Jogador aberto quando a ficha nasce (veio da artilharia). */
  jogadorId?: string | null
  temporada: number
  meuClube: Clube
  clubes: readonly Clube[]
  jogadores: readonly Jogador[]
  partidas: readonly Partida[]
  trofeus: readonly Trofeu[]
  aoFechar: () => void
}

/** Nome (ou sigla, escudo) de clube que abre a Ficha do clube quando ha quem abra. */
export function BotaoFicha({ clubeId, jogadorId, children, className = '' }: { clubeId: string; jogadorId?: string; children: React.ReactNode; className?: string }) {
  const abrir = useAbrirFicha()
  if (!abrir) return <span className={className}>{children}</span>
  return (
    <button type="button" className={`cursor-pointer text-left underline decoration-dotted decoration-2 underline-offset-4 hover:text-ouro ${className}`} onClick={() => abrir(clubeId, jogadorId)}>
      {children}
    </button>
  )
}

const COR_RESULTADO = { V: 'bg-gramado-vivo text-sombra', E: 'bg-ouro-vivo text-sombra', D: 'bg-perigo-vivo text-white' } as const

function Linha({ icone, titulo, children }: { icone: React.ReactNode; titulo: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 font-texto text-[14px]">
      <span className="mt-0.5 text-ouro" aria-hidden>
        {icone}
      </span>
      <span>
        <b>{titulo}:</b> {children}
      </span>
    </div>
  )
}

export function FichaDoClube(props: Props) {
  // A chave remonta a ficha a cada clube/jogador aberto (o jogador escolhido volta ao inicial)
  if (!props.clubeId) return null
  return <ConteudoDaFicha key={`${props.clubeId}:${props.jogadorId ?? ''}`} {...props} />
}

function ConteudoDaFicha({ clubeId, jogadorId, temporada, meuClube, clubes, jogadores, partidas, trofeus, aoFechar }: Props) {
  const [escolhido, setEscolhido] = useState<string | null>(jogadorId ?? null)
  const clube = clubeId ? clubes.find((c) => c.id === clubeId) : undefined
  if (!clube) return null
  const porId = new Map(clubes.map((c) => [c.id, c]))
  const ehMeu = clube.id === meuClube.id
  const olheiro = meuClube.arquetipo === 'olheiro'

  // Posicao na tabela de pontos corridos da serie (clube de fora nao tem)
  const serie = (DIVISOES as readonly string[]).includes(clube.divisao) ? (clube.divisao as Divisao) : null
  const tabela = serie ? tabelaDaDivisao(clubes, partidas, serie) : []
  const posicao = tabela.findIndex((l) => l.clubeId === clube.id) + 1
  const linha = posicao > 0 ? tabela[posicao - 1] : null

  // Ultimos 5 jogos encerrados em qualquer torneio
  const jogos = partidas
    .filter((p) => p.status === 'encerrada' && (p.mandanteId === clube.id || p.visitanteId === clube.id))
    .sort((a, b) => b.rodada - a.rodada)
  const ultimos = jogos.slice(0, 5).map((p) => {
    const casa = p.mandanteId === clube.id
    const pro = casa ? p.golsMandante : p.golsVisitante
    const contra = casa ? p.golsVisitante : p.golsMandante
    const pen = p.penaltis ? (casa ? p.penaltis[0] - p.penaltis[1] : p.penaltis[1] - p.penaltis[0]) : 0
    const r: keyof typeof COR_RESULTADO = pro > contra || (pro === contra && pen > 0) ? 'V' : pro < contra || pen < 0 ? 'D' : 'E'
    return { p, r, pro, contra, casa, rival: porId.get(casa ? p.visitanteId : p.mandanteId) }
  })
  const artilheiro = artilharia(jogos, 200).find((a) => a.clubeId === clube.id)

  const taças = trofeus.filter((t) => t.clubeId === clube.id && t.tipo !== 'acesso').sort((a, b) => b.temporada - a.temporada)
  const acessos = trofeus.filter((t) => t.clubeId === clube.id && t.tipo === 'acesso').length
  const elenco = jogadores
    .filter((j) => j.clubeId === clube.id)
    .sort((a, b) => POSICOES.indexOf(a.posicao) - POSICOES.indexOf(b.posicao) || b.overall - a.overall)
  const forcaMedia = elenco.length ? Math.round([...elenco].sort((a, b) => b.overall - a.overall).slice(0, 11).reduce((s, j) => s + j.overall, 0) / Math.min(11, elenco.length)) : null

  const jogadorAberto = escolhido ? jogadores.find((j) => j.id === escolhido) : undefined
  if (jogadorAberto) {
    return (
      <Modal aberto titulo={`Ficha de ${jogadorAberto.nome}`} aoFechar={aoFechar} largura="lg">
        <JogadorNaFicha jogador={jogadorAberto} clube={clube} doMeuClube={ehMeu} olheiro={olheiro} temporada={temporada} partidas={partidas} aoVoltar={() => setEscolhido(null)} />
      </Modal>
    )
  }

  return (
    <Modal aberto titulo={`Ficha do clube: ${clube.nome}`} aoFechar={aoFechar} largura="lg">
      <div className="mb-4 flex flex-wrap items-center gap-4">
        <EscudoPixel escudo={clube.escudo} escala={3} />
        <div className="min-w-0 flex-1">
          <h3 className="titulo-pixel text-[30px] leading-none text-ouro">{clube.nome}</h3>
          <p className="font-texto text-[14px] text-apagado">
            {clube.sigla} • {clube.cidade} ({clube.estado}) • {serie ? `Série ${serie}` : 'Clube de fora'}
            {linha ? ` • ${posicao}º com ${linha.pontos} pontos` : ''}
          </p>
          <span className={`selo-pixel mt-1 inline-block ${clube.donoId ? '!bg-celeste !text-sombra' : ''}`}>{ehMeu ? 'Seu clube' : clube.donoId ? 'Clube de um amigo' : 'Clube da IA'}</span>
        </div>
        {forcaMedia !== null && (
          <div className="border-4 border-borda bg-noite-2 px-3 py-1 text-center">
            <span className="block font-texto text-[11px] font-extrabold uppercase text-apagado">Força dos 11</span>
            <span className="titulo-pixel text-[30px] leading-none">{forcaMedia}</span>
          </div>
        )}
      </div>

      <div className="mb-4 grid gap-2 sm:grid-cols-2">
        <Linha icone={<UserRound size={16} />} titulo="Técnico">
          {clube.donoId ? (clube.donoApelido ?? 'Amigo') : 'IA (clube real)'}
          {clube.donoId && clube.arquetipo ? ` • ${INFO_ARQUETIPO[clube.arquetipo].nome}` : ''}
        </Linha>
        <Linha icone={<Building2 size={16} />} titulo="Estádio">
          {clube.nomeEstadio || 'Sem nome'} • {(CAPACIDADE_ARQUIBANCADA[clube.estadio.arquibancada] ?? 0).toLocaleString('pt-BR')} lugares
        </Linha>
        <Linha icone={<Building2 size={16} />} titulo="Níveis">
          Arquibancada {clube.estadio.arquibancada}, Gramado {clube.estadio.gramado}, CT {clube.estadio.ct}, Luz {clube.estadio.iluminacao}
        </Linha>
        <Linha icone={<Goal size={16} />} titulo="Artilheiro">
          {artilheiro ? `${artilheiro.nome} (${artilheiro.gols} ${artilheiro.gols === 1 ? 'gol' : 'gols'})` : 'ninguém marcou ainda'}
        </Linha>
      </div>

      <section className="mb-4">
        <h4 className="rotulo-pixel">Últimos jogos</h4>
        {ultimos.length === 0 ? (
          <p className="font-texto text-[13px] text-apagado">Ainda não jogou nesta temporada.</p>
        ) : (
          <ul className="grid gap-1">
            {ultimos.map(({ p, r, pro, contra, casa, rival }) => (
              <li key={p.id} className="flex items-center gap-2 font-texto text-[13px]">
                <span className={`selo-pixel !px-1.5 !py-0 ${COR_RESULTADO[r]}`}>{r}</span>
                <span className="font-extrabold tabular-nums">
                  {pro} x {contra}
                </span>
                <span>
                  {casa ? 'contra' : 'fora, contra'} {rival?.nome ?? '???'}
                </span>
                <span className="ml-auto text-apagado">{nomeDoTorneio(p.divisao)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mb-4">
        <h4 className="rotulo-pixel flex items-center gap-1">
          <Trophy size={14} /> Troféus
        </h4>
        {taças.length === 0 && acessos === 0 ? (
          <p className="font-texto text-[13px] text-apagado">A estante ainda está vazia nesta liga.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5 font-texto text-[12px] font-extrabold">
            {taças.slice(0, 8).map((t) => (
              <span key={t.id} className="border-2 border-ouro bg-noite-2 px-1.5">
                {t.descricao} (T{t.temporada})
              </span>
            ))}
            {acessos > 0 && <span className="border-2 border-gramado bg-noite-2 px-1.5">{acessos} {acessos === 1 ? 'acesso' : 'acessos'}</span>}
          </div>
        )}
      </section>

      <section>
        <h4 className="rotulo-pixel flex items-center gap-1">
          <Shirt size={14} /> Elenco ({elenco.length})
        </h4>
        <p className="mb-1 font-texto text-[12px] text-apagado">
          Toque num jogador para ver os números dele.{!ehMeu && (olheiro ? ' Seu Olheiro mostra os traços de cada um.' : ' Traços escondidos: só o Olheiro vê.')}
        </p>
        <div className="max-h-72 overflow-y-auto border-4 border-borda">
          <table className="tabela-pixel w-full table-fixed text-[13px]">
            <thead>
              <tr>
                <th className="w-20 !text-left">Pos</th>
                <th className="!text-left">Nome</th>
                <th className="w-14 !text-center">OVR</th>
                <th className="w-14 !text-center">Idade</th>
              </tr>
            </thead>
            <tbody>
              {elenco.map((j) => (
                <tr key={j.id}>
                  <td>
                    <span className="flex items-center gap-1">
                      {j.posicao}
                      <SeloLado realId={j.realId} />
                    </span>
                  </td>
                  <td className="!text-left">
                    <button type="button" className="inline-flex max-w-full items-center gap-0.5 text-left font-bold underline decoration-dotted decoration-2 underline-offset-4 hover:text-ouro" onClick={() => setEscolhido(j.id)}>
                      <span className="truncate">{j.nome}</span>
                      <ChevronRight size={12} className="shrink-0" aria-hidden />
                    </button>
                    {olheiro && !ehMeu && j.tracos.length > 0 && (
                      <span className="ml-1 inline-flex gap-0.5">
                        {j.tracos.map((t) => (
                          <span key={t} className="selo-pixel !px-1 !py-0 !text-[10px]" title={INFO_TRACOS[t].nome}>
                            {SIGLA_TRACO[t]}
                          </span>
                        ))}
                      </span>
                    )}
                  </td>
                  <td className="!text-center font-bold">{j.overall}</td>
                  <td className="!text-center">{j.idade}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </Modal>
  )
}
