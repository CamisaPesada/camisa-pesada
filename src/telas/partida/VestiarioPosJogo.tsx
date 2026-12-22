// Fase B (Vestiario aos 45') e Fase C (Pos-jogo com o Craque do Jogo) da Tela 6.
import { ArrowLeft, Play, RotateCcw, Shirt, Trophy } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { BonecoPixel } from '../../componentes/BonecoPixel'
import { sortearAparencia } from '../../lib/boneco'
import { EFEITO_PRELECAO, NOME_PRELECAO, type Motor } from '../../lib/motor/partida'
import type { Comando, Estatisticas, Lado, Prelecao, ResultadoPartida } from '../../lib/motor/tipos'
import { criarRng, hashSeed } from '../../lib/prng'
import type { Uniforme } from '../../tipos/dominio'
import { corNota } from './estilos'
import { QuadroDecisivo } from './QuadroDecisivo'

const PRELECOES: readonly Prelecao[] = ['cobrar_raca', 'elogiar', 'corrigir']

interface PropsVestiario {
  motor: Motor
  lado: Lado
  comandar: (c: Comando) => string | null
  aoVoltar: () => void
  aoAbrirTrocas: () => void
  titulo: string
}

export function Vestiario({ motor, lado, comandar, aoVoltar, aoAbrirTrocas, titulo }: PropsVestiario) {
  const emCampo = motor.emCampo(lado).filter((p) => !p.expulso)
  const cansados = emCampo.filter((p) => p.energia < 60 && p.vaga.posicao !== 'GOL')
  const amarelados = emCampo.filter((p) => p.amarelos > 0)
  const estado = motor.estado()
  const intervaloNormal = estado.fase === 'intervalo'
  const [escolhida, setEscolhida] = useState<Prelecao | null>(null)
  return (
    <section className="caixa-rpg entrar-pixel space-y-3" aria-label="Vestiário">
      <div className="border-4 border-sombra bg-[repeating-linear-gradient(90deg,#8a5a30_0_22px,#7a4f28_22px_24px)] p-3 text-center">
        <p className="titulo-pixel text-[34px] text-papel">{titulo}</p>
        <p className="font-texto text-[13px] text-papel">Cabides, cheiro de gelol e o técnico no quadro-negro. Sem preleção, o time ouve um "Corrigir posicionamento".</p>
      </div>
      {(cansados.length > 0 || amarelados.length > 0) && (
        <ul className="space-y-1 font-texto text-[14px]" aria-label="Alertas do vestiário">
          {cansados.map((p) => (
            <li key={`c-${p.id}`} className="font-bold text-perigo">
              ⚠ {p.nome} está exausto ({p.energia}% de energia).
            </li>
          ))}
          {amarelados.map((p) => (
            <li key={`a-${p.id}`} className="font-bold text-ouro">
              ⚠ {p.nome} está pendurado com amarelo.
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="botao-pixel azul" onClick={aoAbrirTrocas}>
        <Shirt size={14} strokeWidth={3} /> Trocas e formação ({intervaloNormal ? 'não gastam parada' : 'prorrogação'})
      </button>
      {intervaloNormal && (
        <fieldset>
          <legend className="font-texto text-[15px] font-extrabold">Preleção</legend>
          <div className="mt-1 grid gap-2 sm:grid-cols-3">
            {PRELECOES.map((p) => (
              <button
                key={p}
                type="button"
                className="flex flex-col items-start border-4 border-sombra bg-painel-2 p-2 text-left font-texto text-[13px] aria-pressed:border-ouro-vivo aria-pressed:bg-ouro-vivo aria-pressed:text-sombra"
                aria-pressed={escolhida === p}
                onClick={() => {
                  if (comandar({ tipo: 'prelecao', time: lado, prelecao: p }) === null) setEscolhida(p)
                }}
              >
                <span className="font-extrabold">{NOME_PRELECAO[p]}</span>
                <span>{EFEITO_PRELECAO[p]}</span>
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <button type="button" className="botao-pixel verde grande w-full" onClick={aoVoltar}>
        <Play size={16} strokeWidth={3} /> {intervaloNormal ? 'Voltar para o 2º tempo' : 'Seguir'}
      </button>
    </section>
  )
}

const LINHAS_STATS: ReadonlyArray<[string, (e: Estatisticas, total: [Estatisticas, Estatisticas]) => string]> = [
  ['Posse de bola', (e, t) => `${Math.round((e.posseMinutos / Math.max(1, t[0].posseMinutos + t[1].posseMinutos)) * 100)}%`],
  ['Finalizações (no alvo)', (e) => `${e.finalizacoes} (${e.noAlvo})`],
  ['Gols esperados (xG)', (e) => e.xg.toFixed(1)],
  ['Faltas', (e) => String(e.faltas)],
  ['Escanteios', (e) => String(e.escanteios)],
  ['Impedimentos', (e) => String(e.impedimentos)],
  ['Amarelos / vermelhos', (e) => `${e.amarelos} / ${e.vermelhos}`],
]

export function TabelaStats({ stats, siglas }: { stats: [Estatisticas, Estatisticas]; siglas: [string, string] }) {
  return (
    <table className="w-full font-texto text-[14px]" aria-label="Estatísticas">
      <thead>
        <tr>
          <th className="text-left">{siglas[0]}</th>
          <th />
          <th className="text-right">{siglas[1]}</th>
        </tr>
      </thead>
      <tbody>
        {LINHAS_STATS.map(([nome, valor]) => (
          <tr key={nome} className="border-t-2 border-dashed border-sombra/40">
            <td className="py-0.5 font-extrabold">{valor(stats[0], stats)}</td>
            <td className="text-center text-apagado">{nome}</td>
            <td className="text-right font-extrabold">{valor(stats[1], stats)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

interface PropsPos {
  resultado: ResultadoPartida
  siglas: [string, string]
  nomes: [string, string]
  uniformes: readonly [Uniforme, Uniforme]
  lado: Lado
  /** Amistoso: revanche e novo jogo; jogo do campeonato: so voltar (o resultado ja vale). */
  aoRevanche?: () => void
  aoNovoJogo?: () => void
  aoVoltar: () => void
  /** "Amistoso" ou "Série C • Rodada 3". */
  rotulo?: string
  /** Rodape do jogo (o amistoso explica que nao vale nada; o oficial mostra se o resultado foi gravado). */
  rodape?: ReactNode
}

export function PosJogo({ resultado, siglas, nomes, uniformes, lado, aoRevanche, aoNovoJogo, aoVoltar, rotulo = 'Amistoso', rodape }: PropsPos) {
  const r = resultado
  const mvp = r.mvp
  const aparencia = useMemo(() => sortearAparencia(criarRng(hashSeed('aparencia', mvp?.id ?? 'x'))), [mvp?.id])
  const venceu = r.vencedor === lado
  const golsDe = (l: Lado) => r.eventos.filter((e) => e.tipo === 'gol' && e.time === l)
  return (
    <section className="caixa-rpg entrar-pixel space-y-4" aria-label="Pós-jogo">
      <div className="text-center">
        <p className="font-texto text-[13px] uppercase text-apagado">Fim de jogo • {rotulo}</p>
        <p className="titulo-pixel text-[44px] leading-none" aria-label="Placar final">
          {siglas[0]} {r.placar[0]} x {r.placar[1]} {siglas[1]}
        </p>
        {r.penaltis && (
          <p className="font-texto text-[15px] font-bold">
            Pênaltis: {r.penaltis[0]} x {r.penaltis[1]}
          </p>
        )}
        <p className={`titulo-pixel text-[26px] ${venceu ? 'text-gramado' : r.vencedor === null ? 'text-ouro' : 'text-perigo'}`}>
          {venceu ? 'Vitória!' : r.vencedor === null ? 'Empate' : 'Derrota'}
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-[220px_1fr]">
        {mvp && (
          <div className="caixa-papel flex flex-col items-center p-3 text-center" aria-label="Craque do Jogo">
            <p className="flex items-center gap-1 font-texto text-[13px] font-extrabold uppercase">
              <Trophy size={14} /> Craque do Jogo
            </p>
            <BonecoPixel uniforme={uniformes[mvp.time]} aparencia={aparencia} escala={4} titulo={`${mvp.nome} comemorando`} />
            <p className="font-texto text-[16px] font-extrabold">{mvp.nome}</p>
            <p className="titulo-pixel text-[34px] leading-none">{mvp.nota.toFixed(1)}</p>
            <p className="font-texto text-[12px]">
              {nomes[mvp.time]} • {mvp.gols} gol(s) • {mvp.assistencias} assist.
              {mvp.defesas > 0 ? ` • ${mvp.defesas} defesas` : ''}
            </p>
          </div>
        )}
        <div className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-2 font-texto text-[14px]">
            {([0, 1] as const).map((l) => (
              <div key={l}>
                <p className="font-extrabold">Gols do {siglas[l]}</p>
                {golsDe(l).length === 0 ? (
                  <p className="text-apagado">Nenhum.</p>
                ) : (
                  <ul>
                    {golsDe(l).map((e, i) => (
                      <li key={i}>
                        {e.minuto}
                        {e.acrescimo > 0 ? `+${e.acrescimo}` : ''}' {r.desempenhos.find((d) => d.id === e.jogadorId)?.nome ?? 'Gol contra'}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
          <TabelaStats stats={r.estatisticas} siglas={siglas} />
        </div>
      </div>
      <QuadroDecisivo fatores={r.fatores} lado={lado} siglas={siglas} />
      <details className="font-texto text-[14px]">
        <summary className="cursor-pointer font-extrabold">Notas de todos os jogadores</summary>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {([0, 1] as const).map((l) => (
            <ul key={l} aria-label={`Notas do ${siglas[l]}`}>
              {r.desempenhos
                .filter((d) => d.time === l)
                .sort((a, b) => b.nota - a.nota)
                .map((d) => (
                  <li key={d.id} className="flex gap-2">
                    <span className="w-8 text-apagado">{d.posicao}</span>
                    <span className="flex-1 truncate">{d.nome}</span>
                    <span className="text-apagado">{d.minutos}'</span>
                    <span className={`w-8 text-right ${corNota(d.nota)}`}>{d.nota.toFixed(1)}</span>
                  </li>
                ))}
            </ul>
          ))}
        </div>
      </details>
      {rodape ?? <p className="font-texto text-[13px] text-apagado">Amistoso não muda caixa, moral, energia nem a tabela: é para testar planos sem medo.</p>}
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" className="botao-pixel fantasma" onClick={aoVoltar}>
          <ArrowLeft size={14} strokeWidth={3} /> Voltar à Sede
        </button>
        {aoRevanche && (
          <button type="button" className="botao-pixel" onClick={aoRevanche}>
            <RotateCcw size={14} strokeWidth={3} /> Revanche no outro campo
          </button>
        )}
        {aoNovoJogo && (
          <button type="button" className="botao-pixel verde" onClick={aoNovoJogo}>
            <Play size={14} strokeWidth={3} /> Jogar de novo
          </button>
        )}
      </div>
    </section>
  )
}
