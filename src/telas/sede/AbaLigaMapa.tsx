// Aba 3 da Sede: classificacao Series A, B e C (faixas verde e vermelha) e chaveamento das fases finais.
// A e B: Mata-Mata do G4. C: formato real (2a fase em 2 grupos de 4 e final entre os lideres).
import { ChevronLeft, ChevronRight, Goal } from 'lucide-react'
import { useState } from 'react'
import { EscudoPixel } from '../../componentes/EscudoPixel'
import {
  DIVISOES,
  SERIE_C,
  faixaVerde,
  faixaVermelha,
  formatoDivisao,
  legendaFaixaVerde,
  legendaFaixaVermelha,
  regraAcessoRebaixamento,
  rodadasPrimeiraFase,
} from '../../lib/divisoes'
import { artilharia, type ResultadoLetra } from '../../lib/temporada/classificacao'
import { tabelaDaDivisao, ultimaRodada } from '../../lib/temporada/rodada'
import type { Clube, Divisao, LigaResumo, Partida } from '../../tipos/dominio'

interface Props {
  clube: Clube
  liga: LigaResumo
  clubes: Clube[]
  partidas: readonly Partida[]
}

const COR_FORMA: Record<ResultadoLetra, string> = {
  V: '!bg-gramado-vivo !text-sombra',
  E: '!bg-ouro-vivo !text-sombra',
  D: '!bg-perigo-vivo !text-white',
}

/** Placares de uma rodada da divisao, com setas para andar pelo calendario. */
function ResultadosDaRodada({ divisao, partidas, porId, rodadaAtual, meuId }: { divisao: Divisao; partidas: readonly Partida[]; porId: ReadonlyMap<string, Clube>; rodadaAtual: number; meuId: string }) {
  const total = ultimaRodada(partidas, divisao)
  // Comeca na ultima rodada com placar (ou na 1a): quem chega quer ver o que acabou de acontecer
  const inicial = Math.max(1, Math.min(total, rodadaAtual > 1 ? rodadaAtual - 1 : 1))
  const [escolhida, setEscolhida] = useState<number | null>(null)
  if (total === 0) return null
  const rodada = Math.min(escolhida ?? inicial, total)
  const jogos = partidas.filter((p) => p.divisao === divisao && p.rodada === rodada)
  const sigla = (id: string) => porId.get(id)?.sigla ?? '???'
  const cor = (id: string) => (id === meuId ? 'font-bold text-ouro' : porId.get(id)?.donoId ? 'text-celeste' : '')
  return (
    <section className="caixa-rpg">
      <div className="mb-2 flex items-center gap-2">
        <h3 className="titulo-pixel text-[20px] text-ouro">Rodada {rodada}</h3>
        <span className="font-texto text-[13px] text-apagado">de {total}</span>
        <span className="ml-auto flex gap-1">
          <button type="button" className="botao-pixel fantasma !px-2 !py-1" aria-label="Rodada anterior" disabled={rodada <= 1} onClick={() => setEscolhida(rodada - 1)}>
            <ChevronLeft size={14} strokeWidth={3} />
          </button>
          <button type="button" className="botao-pixel fantasma !px-2 !py-1" aria-label="Próxima rodada" disabled={rodada >= total} onClick={() => setEscolhida(rodada + 1)}>
            <ChevronRight size={14} strokeWidth={3} />
          </button>
        </span>
      </div>
      <ul className="space-y-1">
        {jogos.map((p) => {
          const m = porId.get(p.mandanteId)
          const v = porId.get(p.visitanteId)
          return (
            <li key={p.id} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-b-2 border-sombra/20 py-1 font-texto text-[14px]">
              <span className="flex items-center justify-end gap-2">
                <span className={cor(p.mandanteId)}>{sigla(p.mandanteId)}</span>
                {m && <EscudoPixel escudo={m.escudo} escala={1} />}
              </span>
              <span className="titulo-pixel min-w-[56px] text-center text-[20px]">{p.status === 'encerrada' ? `${p.golsMandante} x ${p.golsVisitante}` : <span className="text-apagado">x</span>}</span>
              <span className="flex items-center gap-2">
                {v && <EscudoPixel escudo={v.escudo} escala={1} />}
                <span className={cor(p.visitanteId)}>{sigla(p.visitanteId)}</span>
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function Artilharia({ divisao, partidas, porId }: { divisao: Divisao; partidas: readonly Partida[]; porId: ReadonlyMap<string, Clube> }) {
  const lista = artilharia(partidas.filter((p) => p.divisao === divisao && p.status === 'encerrada'), 10)
  return (
    <section className="caixa-rpg">
      <h3 className="titulo-pixel mb-2 flex items-center gap-2 text-[20px] text-ouro">
        <Goal size={14} /> Artilharia — Série {divisao}
      </h3>
      {lista.length === 0 ? (
        <p className="font-texto text-[14px] text-apagado">Nenhum gol ainda. A bola vai rolar!</p>
      ) : (
        <ol className="space-y-1">
          {lista.map((a, i) => (
            <li key={a.jogadorId} className="flex items-center gap-2 font-texto text-[14px]">
              <span className="w-5 text-right text-apagado">{i + 1}</span>
              <span className="flex-1 truncate">
                {a.nome} <span className="text-apagado">({porId.get(a.clubeId)?.sigla ?? '???'})</span>
              </span>
              <span className="titulo-pixel text-[20px] text-ouro">{a.gols}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

const caixa = (texto: string) => (
  <span className="block border-4 border-sombra bg-noite-2 px-3 py-2 font-texto text-[14px]">{texto}</span>
)

/** Serie C real: 2a fase com 2 grupos de 4 (ida e volta) e final entre os lideres. */
function SegundaFaseSerieC() {
  return (
    <section className="caixa-rpg">
      <h3 className="titulo-pixel mb-4 text-[20px] text-ouro">2ª Fase — Série C</h3>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="space-y-4">
          {SERIE_C.gruposSegundaFase.map((grupo, i) => (
            <div key={grupo.join('-')}>
              <p className="titulo-pixel mb-1 text-[20px] text-apagado">Grupo {i + 1}</p>
              {grupo.map((pos) => (
                <span key={pos}>{caixa(`${pos}º da 1ª fase`)}</span>
              ))}
            </div>
          ))}
        </div>
        <span className="titulo-pixel text-[30px] text-apagado">→</span>
        <div>
          <p className="titulo-pixel mb-1 text-[20px] text-ouro">Final</p>
          {caixa('Líder do Grupo 1')}
          {caixa('Líder do Grupo 2')}
          <p className="mt-2 font-texto text-[13px] text-apagado">
            Jogos de ida e volta dentro de cada grupo. Os {SERIE_C.sobemPorGrupo} primeiros de cada grupo sobem para a Série B.
          </p>
        </div>
      </div>
    </section>
  )
}

function Chaveamento({ divisao }: { divisao: Divisao }) {
  if (formatoDivisao(divisao) === 'serie_c_real') return <SegundaFaseSerieC />
  return (
    <section className="caixa-rpg">
      <h3 className="titulo-pixel mb-4 text-[20px] text-ouro">Mata-Mata do G4 — Série {divisao}</h3>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="space-y-4">
          <div>
            <p className="titulo-pixel mb-1 text-[20px] text-apagado">Semifinal 1</p>
            {caixa('1º colocado')}
            {caixa('4º colocado')}
          </div>
          <div>
            <p className="titulo-pixel mb-1 text-[20px] text-apagado">Semifinal 2</p>
            {caixa('2º colocado')}
            {caixa('3º colocado')}
          </div>
        </div>
        <span className="titulo-pixel text-[30px] text-apagado">→</span>
        <div>
          <p className="titulo-pixel mb-1 text-[20px] text-ouro">Final</p>
          {caixa('Vencedor SF1')}
          {caixa('Vencedor SF2')}
          <p className="mt-2 font-texto text-[13px] text-apagado">Premiação para campeão, vice, 3º e 4º.</p>
        </div>
      </div>
    </section>
  )
}

export function AbaLigaMapa({ clube, liga, clubes, partidas }: Props) {
  const [divisao, setDivisao] = useState<Divisao>(clube.divisao)
  const porId = new Map(clubes.map((c) => [c.id, c]))
  // Sem jogos encerrados todos tem 0 pontos: o desempate final e a ordem alfabetica
  const tabela = tabelaDaDivisao(clubes, partidas, divisao).flatMap((l) => {
    const c = porId.get(l.clubeId)
    return c ? [{ c, l }] : []
  })

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
      <section className="caixa-rpg">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {DIVISOES.map((d) => (
            <button key={d} type="button" className="aba-pixel !border-b-4" aria-pressed={divisao === d} onClick={() => setDivisao(d)}>
              Série {d}
            </button>
          ))}
          <span className="ml-auto font-texto text-[13px] text-apagado">
            Temporada {liga.temporadaAtual} • {rodadasPrimeiraFase(divisao, liga.formato)} rodadas
            {formatoDivisao(divisao) === 'serie_c_real' ? ' na 1ª fase' : ''}
          </span>
        </div>
        <div className="mb-3 flex flex-wrap gap-3 font-texto text-[13px]">
          <span className="flex items-center gap-1">
            <span className="inline-block h-3 w-3 bg-gramado-vivo" /> {faixaVerde(divisao)} primeiros: {legendaFaixaVerde(divisao)}
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-3 w-3 bg-perigo-vivo" /> {faixaVermelha(divisao)} últimos: {legendaFaixaVermelha(divisao)}
          </span>
        </div>
        <div className="overflow-x-auto border-4 border-sombra">
          <table className="tabela-pixel">
            <thead>
              <tr>
                <th>#</th>
                <th>Clube</th>
                <th>P</th>
                <th>J</th>
                <th>V</th>
                <th>E</th>
                <th>D</th>
                <th>GP</th>
                <th>GC</th>
                <th>SG</th>
                <th className="hidden sm:table-cell">%</th>
                <th className="hidden md:table-cell">Últimos</th>
              </tr>
            </thead>
            <tbody>
              {tabela.map(({ c, l }, i) => {
                const pos = i + 1
                const faixa =
                  pos <= faixaVerde(divisao)
                    ? 'border-l-gramado'
                    : pos > tabela.length - faixaVermelha(divisao)
                      ? 'border-l-perigo'
                      : 'border-l-transparent'
                const meu = c.id === clube.id
                return (
                  <tr key={c.id} className={meu ? 'bg-painel-2' : ''}>
                    <td className={`border-l-8 ${faixa}`}>{pos}</td>
                    <td>
                      <span className="flex items-center gap-2">
                        <EscudoPixel escudo={c.escudo} escala={1} />
                        <span className={meu ? 'text-ouro' : c.donoId ? 'text-celeste' : ''}>{c.nome}</span>
                      </span>
                    </td>
                    <td className="font-bold text-ouro">{l.pontos}</td>
                    <td>{l.jogos}</td>
                    <td>{l.vitorias}</td>
                    <td>{l.empates}</td>
                    <td>{l.derrotas}</td>
                    <td>{l.golsPro}</td>
                    <td>{l.golsContra}</td>
                    <td>{l.saldo > 0 ? `+${l.saldo}` : l.saldo}</td>
                    <td className="hidden sm:table-cell">{l.aproveitamento}</td>
                    <td className="hidden md:table-cell">
                      <span className="flex gap-[2px]">
                        {l.ultimos.map((r, k) => (
                          <span key={k} className={`selo-pixel !px-1 !py-0 !text-[11px] ${COR_FORMA[r]}`}>
                            {r}
                          </span>
                        ))}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 font-texto text-[13px] text-apagado">
          Nomes em azul = clubes de amigos. Desempate: vitórias, saldo, gols pró, confronto direto e ordem alfabética. O Mapa do Brasil com as rotas de viagem chega com as viagens.
        </p>
      </section>
      <div className="space-y-6">
        {liga.status === 'temporada' && (
          <>
            <ResultadosDaRodada key={divisao} divisao={divisao} partidas={partidas} porId={porId} rodadaAtual={liga.rodadaAtual} meuId={clube.id} />
            <Artilharia divisao={divisao} partidas={partidas} porId={porId} />
          </>
        )}
        <Chaveamento divisao={divisao} />
        <section className="caixa-rpg">
          <h3 className="titulo-pixel mb-2 text-[20px] text-ouro">Acesso e Rebaixamento</h3>
          <p className="font-texto text-[15px]">{regraAcessoRebaixamento()}</p>
          <h3 className="titulo-pixel mb-2 mt-4 text-[20px] text-ouro">Histórico de Campeões</h3>
          <p className="font-texto text-[15px] text-apagado">Temporada {liga.temporadaAtual} em disputa. O primeiro campeão ainda vai nascer.</p>
        </section>
      </div>
    </div>
  )
}
