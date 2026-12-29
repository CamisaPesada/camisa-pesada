// Ficha do jogador dentro da Ficha do clube (item 38, a pedido do dono em 2026-12-29: "se eu clicar no
// jogador... eu vou conseguir ver as estatisticas dele"). Numeros da temporada por competicao (gols e
// assistencias dos placares), os cartoes que valem agora em cada competicao (item 41), condicao,
// mercado e a mesma ficha da Prancheta (OVR, 6 atributos da funcao, forca em cada posicao). So informa.
import { useMemo } from 'react'
import { ArrowLeft, HeartPulse, Star } from 'lucide-react'
import { useFichasReais } from '../../contexto/useFichasReais'
import { SeloLado } from '../../componentes/SeloLado'
import { formatarDinheiro } from '../../lib/formatacao'
import { jogadorParaPartida } from '../../lib/motor/amistoso'
import { nomeDoTorneio } from '../../lib/competicoes'
import { numerosPorCompeticao } from '../../lib/numerosDoJogador'
import { reputacaoPeloOvr } from '../../lib/precoJogador'
import { REGRAS_CONDICAO } from '../../lib/temporada/condicao'
import type { Clube, Jogador, Partida } from '../../tipos/dominio'
import { PainelDoJogador } from '../partida/ElencoTatico'

interface Props {
  jogador: Jogador
  clube: Clube
  doMeuClube: boolean
  olheiro: boolean
  temporada: number
  partidas: readonly Partida[]
  aoVoltar: () => void
}

function Numero({ rotulo, valor, destaque = false }: { rotulo: string; valor: string | number; destaque?: boolean }) {
  return (
    <div className="border-4 border-borda bg-noite-2 px-2 py-1 text-center">
      <span className="block font-texto text-[10px] font-extrabold uppercase text-apagado">{rotulo}</span>
      <span className={`titulo-pixel text-[24px] leading-none ${destaque ? 'text-ouro' : ''}`}>{valor}</span>
    </div>
  )
}

export function JogadorNaFicha({ jogador: j, clube, doMeuClube, olheiro, temporada, partidas, aoVoltar }: Props) {
  const { fichas, erro } = useFichasReais(true)
  const linhaPainel = useMemo(() => {
    if (!fichas) return null
    const p = jogadorParaPartida(j, fichas, 'oficial')
    // Fora do proprio clube so o Olheiro ve os tracos (jogosNoClube indefinido esconde)
    return { jogador: doMeuClube ? p : { ...p, jogosNoClube: olheiro ? 0 : undefined }, vaga: null }
  }, [j, fichas, doMeuClube, olheiro])
  const numeros = numerosPorCompeticao(j, clube.divisao, partidas)
  const gols = numeros.reduce((s, l) => s + l.gols, 0)
  const assistencias = numeros.reduce((s, l) => s + l.assistencias, 0)
  const estrelas = j.reputacao ?? reputacaoPeloOvr(j.overall)
  const contrato = j.contratoAte ? (j.contratoAte <= temporada ? 'último ano de contrato' : `contrato até a temporada ${j.contratoAte}`) : 'sem prazo de contrato'
  const lesao = j.lesaoRodadas ?? 0

  return (
    <div>
      <button type="button" className="botao-pixel fantasma mb-3 flex items-center gap-1 !px-2 !py-1 !text-[13px]" onClick={aoVoltar}>
        <ArrowLeft size={14} /> Voltar ao elenco do {clube.sigla}
      </button>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="titulo-pixel flex items-center gap-2 text-[28px] leading-none">
            {j.nome} <SeloLado realId={j.realId} />
          </h3>
          <p className="font-texto text-[13px] text-apagado">
            {j.posicao} • {j.idade} anos • {clube.nome}
          </p>
          <p className="mt-0.5 flex items-center gap-0.5 text-ouro" aria-label={`Reputação: ${estrelas} de 5 estrelas`} title="Reputação">
            {[1, 2, 3, 4, 5].map((n) => (
              <Star key={n} size={14} fill={n <= estrelas ? 'currentColor' : 'none'} />
            ))}
          </p>
        </div>
        {lesao > 0 && (
          <span className="selo-pixel flex items-center gap-1 !bg-perigo-vivo !text-white">
            <HeartPulse size={12} /> No DM: {lesao} {lesao === 1 ? 'rodada' : 'rodadas'}
          </span>
        )}
      </div>

      <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Numero rotulo="Jogos na temporada" valor={j.jogosTemporada ?? 0} />
        <Numero rotulo="Gols" valor={gols} destaque={gols > 0} />
        <Numero rotulo="Assistências" valor={assistencias} destaque={assistencias > 0} />
        <Numero rotulo="Energia" valor={`${j.energia ?? 100}%`} />
      </div>

      <section className="mb-3">
        <h4 className="rotulo-pixel">Por competição</h4>
        {numeros.length === 0 ? (
          <p className="font-texto text-[13px] text-apagado">Sem gols, assistências nem cartões pendentes nesta temporada.</p>
        ) : (
          <table className="tabela-pixel w-full table-fixed text-[13px]">
            <thead>
              <tr>
                <th className="!text-left">Competição</th>
                <th className="w-14 !text-center">Gols</th>
                <th className="w-14 !text-center">Assist.</th>
                <th className="w-28 !text-center">Cartões</th>
              </tr>
            </thead>
            <tbody>
              {numeros.map((l) => (
                <tr key={l.competicao}>
                  <td className="!text-left">{nomeDoTorneio(l.competicao)}</td>
                  <td className="!text-center font-bold">{l.gols}</td>
                  <td className="!text-center font-bold">{l.assistencias}</td>
                  <td className="!text-center">
                    {l.suspenso > 0 ? (
                      <span className="selo-pixel !bg-perigo-vivo !px-1 !py-0 !text-[11px] !text-white">Suspenso</span>
                    ) : l.amarelos > 0 ? (
                      <span className={`selo-pixel !px-1 !py-0 !text-[11px] ${l.amarelos === REGRAS_CONDICAO.amarelosParaSuspensao - 1 ? '!bg-ouro-vivo !text-sombra' : ''}`}>
                        {l.amarelos} {l.amarelos === 1 ? 'amarelo' : 'amarelos'}
                        {l.amarelos === REGRAS_CONDICAO.amarelosParaSuspensao - 1 ? ' (pendurado)' : ''}
                      </span>
                    ) : (
                      <span className="text-apagado">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="mt-1 font-texto text-[11px] text-apagado">Os cartões contam separados em cada competição: 3 amarelos ou 1 vermelho suspendem 1 jogo daquela competição.</p>
      </section>

      <p className="mb-3 font-texto text-[13px]">
        <b>Mercado:</b> vale {formatarDinheiro(j.precoBase)} • salário {formatarDinheiro(j.salario)} por rodada • {contrato}
      </p>

      {erro && <p className="font-texto text-[13px] text-perigo">{erro}</p>}
      {!linhaPainel && !erro && <p className="font-texto text-[13px] text-apagado">Abrindo os atributos...</p>}
      {linhaPainel && <PainelDoJogador linha={linhaPainel} aoFechar={aoVoltar} olheiro={olheiro} dica={doMeuClube || olheiro ? undefined : 'Os traços ficam escondidos: só o Olheiro vê.'} />}
    </div>
  )
}
