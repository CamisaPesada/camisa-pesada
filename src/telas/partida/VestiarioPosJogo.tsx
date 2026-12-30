import { emOrdemDeCampo } from '../../lib/prancheta'
// Fase B (Vestiario aos 45') e Fase C (Pos-jogo com o Craque do Jogo) da Tela 6.
import { ArrowLeft, ChevronRight, Play, RotateCcw, Shirt, Trophy } from 'lucide-react'
import { CanvasPixel } from '../../componentes/CanvasPixel'
import { RetratoTutor } from '../../componentes/Tutor'
import { ALTURA_VESTIARIO, desenharVestiario, LARGURA_VESTIARIO, linhasDaFormacao } from '../../lib/cenaVestiario'
import { useMemo, useState, type ReactNode } from 'react'
import { BonecoPose } from '../../componentes/BonecoPose'
import { sortearAparencia } from '../../lib/boneco'
import { BarraDeComando } from './BarraDeComando'
import { EFEITO_PRELECAO, NOME_PRELECAO, type Motor } from '../../lib/motor/partida'
import type { Comando, Estatisticas, Lado, Prelecao, ResultadoPartida } from '../../lib/motor/tipos'
import { criarRng, hashSeed } from '../../lib/prng'
import type { Uniforme } from '../../tipos/dominio'
import { corNota } from './estilos'
import { QuadroDecisivo } from './QuadroDecisivo'
import { QuadroDoAuxiliar } from './QuadroDoAuxiliar'
import { FogosPixel } from '../../componentes/FogosPixel'
import { FRASES_POS_JOGO, frasePelaSeed } from '../../lib/rpg'

const PRELECOES: readonly Prelecao[] = ['cobrar_raca', 'elogiar', 'corrigir']

const UNIFORME_NEUTRO: Uniforme = { padrao: 'liso', cores: ['#b8302a', '#f0e8d8', '#1f1f2e'], gola: 'redonda', manga: 'curta', patrocinio: '' }

interface PropsVestiario {
  motor: Motor
  lado: Lado
  comandar: (c: Comando) => string | null
  aoVoltar: () => void
  aoAbrirTrocas: () => void
  titulo: string
  /** Uniforme do time no jogo (pinta a sala e as camisas penduradas). */
  uniforme?: Uniforme
  /** Capitao escolhido na Prancheta (sem ele, fala o de melhor nota em campo). */
  capitaoId?: string | null
}

/** Fala do capitao pelo placar do 1o tempo (so clima: o efeito vem da prelecao). */
function falaDoCapitao(saldo: number): string {
  if (saldo < 0) return 'Ninguém baixa a cabeça aqui! Tem 45 minutos e a gente vai buscar!'
  if (saldo === 0) return 'Tá tudo aberto, rapaziada. Quem errar menos leva.'
  return 'Ninguém relaxa! Jogo só acaba no apito, cabeça no lugar.'
}

function falaDoEurico(saldo: number): string {
  if (saldo < 0) return 'Perdendo, chefe? O elenco espera um puxão de orelha... ou um ajuste no quadro.'
  if (saldo === 0) return 'Empate no intervalo. Uma palavra certa aqui vale mais que um reforço.'
  return 'Na frente! Hora de segurar o vestiário e não deixar o time se achar.'
}

export function Vestiario({ motor, lado, comandar, aoVoltar, aoAbrirTrocas, titulo, uniforme, capitaoId }: PropsVestiario) {
  const emCampo = emOrdemDeCampo(motor.emCampo(lado).filter((p) => !p.expulso))
  const cansados = emCampo.filter((p) => p.energia < 60 && p.vaga.posicao !== 'GOL')
  const amarelados = emCampo.filter((p) => p.amarelos > 0)
  const estado = motor.estado()
  const intervaloNormal = estado.fase === 'intervalo'
  const [escolhida, setEscolhida] = useState<Prelecao | null>(null)
  const nosso = estado.placar[lado]
  const deles = estado.placar[lado === 0 ? 1 : 0]
  const saldo = nosso - deles
  const formacao = motor.tatica(lado).formacao
  const cena = useMemo(
    () => desenharVestiario({ uniforme: uniforme ?? UNIFORME_NEUTRO, linhas: linhasDaFormacao(formacao), placar: [nosso, deles] }),
    [uniforme, formacao, nosso, deles],
  )
  const capitao = emCampo.find((p) => p.id === capitaoId) ?? [...emCampo].sort((a, b) => b.nota - a.nota)[0]
  return (
    <section className="caixa-rpg entrar-pixel space-y-3" aria-label="Vestiário">
      <div className="overflow-hidden border-4 border-sombra bg-sombra">
        <div className="placa-madeira border-b-4 border-sombra px-3 py-2 text-center">
          <p className="titulo-pixel text-[28px] leading-tight sm:text-[34px]">{titulo}</p>
          <p className="font-texto text-[13px]">Cabides, cheiro de gelol e o técnico no quadro-negro. Sem preleção, o time ouve um "Corrigir posicionamento".</p>
        </div>
        <CanvasPixel
          largura={LARGURA_VESTIARIO}
          altura={ALTURA_VESTIARIO}
          pixels={cena}
          escala={4}
          fluido
          titulo={`Vestiário com as camisas do time penduradas e o quadro-negro no ${formacao}`}
          className="mx-auto block"
        />
      </div>
      <div className="grid gap-2 md:grid-cols-2">
        {capitao && (
          <div className="flex items-start gap-2">
            <span className="shrink-0 border-4 border-sombra bg-painel-2">
              <BonecoPose uniforme={uniforme ?? UNIFORME_NEUTRO} aparencia={sortearAparencia(criarRng(hashSeed('aparencia', capitao.id)))} jeito="parado" escala={2} titulo={capitao.nome} />
            </span>
            <p className="balao-pixel entrar-devagar font-texto text-[14px]">
              <b>{capitao.nome}{capitao.id === capitaoId ? ' (capitão)' : ''}:</b> “{falaDoCapitao(saldo)}”
            </p>
          </div>
        )}
        <div className="flex items-start gap-2">
          <span className="shrink-0 border-4 border-sombra bg-painel-2 p-1">
            <RetratoTutor escala={1} />
          </span>
          <p className="balao-pixel entrar-devagar font-texto text-[14px]">
            <b>Eurico:</b> “{falaDoEurico(saldo)}” <span className="text-apagado">Sem preleção, o time ouve um “Corrigir posicionamento”.</span>
          </p>
        </div>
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
      {/* Planos A/B/C no vestiario: a barra de baixo do campo some no intervalo (no intervalo a troca e de graca) */}
      <BarraDeComando motor={motor} lado={lado} comandar={comandar} soPlanos />
      {intervaloNormal && (
        <fieldset>
          <legend className="font-texto text-[15px] font-extrabold">Preleção: o que você diz ao time?</legend>
          <div className="mt-1 grid gap-2 sm:grid-cols-3">
            {PRELECOES.map((p) => (
              <button
                key={p}
                type="button"
                className="group flex flex-col items-start border-4 border-sombra bg-papel p-2 text-left font-texto text-[13px] text-tinta shadow-[3px_3px_0_var(--color-sombra)] transition-transform hover:-translate-y-0.5 aria-pressed:border-ouro-escuro aria-pressed:bg-ouro-vivo aria-pressed:text-sombra"
                aria-pressed={escolhida === p}
                onClick={() => {
                  if (comandar({ tipo: 'prelecao', time: lado, prelecao: p }) === null) setEscolhida(p)
                }}
              >
                <span className="flex items-center gap-1 font-extrabold">
                  <ChevronRight size={14} strokeWidth={3} className="text-ouro-escuro group-aria-pressed:text-sombra" aria-hidden /> {NOME_PRELECAO[p]}
                </span>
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
  /** Logo abaixo do placar: o quadro "E agora?" do jogo oficial (caminho depois do apito). */
  destaque?: (resultado: ResultadoPartida) => ReactNode
}

export function PosJogo({ resultado, siglas, nomes, uniformes, lado, aoRevanche, aoNovoJogo, aoVoltar, rotulo = 'Amistoso', rodape, destaque }: PropsPos) {
  const r = resultado
  const mvp = r.mvp
  const aparencia = useMemo(() => sortearAparencia(criarRng(hashSeed('aparencia', mvp?.id ?? 'x'))), [mvp?.id])
  const venceu = r.vencedor === lado
  const clima: 'vitoria' | 'empate' | 'derrota' = venceu ? 'vitoria' : r.vencedor === null ? 'empate' : 'derrota'
  const golsDe = (l: Lado) => r.eventos.filter((e) => e.tipo === 'gol' && e.time === l)
  const semente = hashSeed('pos-jogo', `${siglas.join('-')}-${r.placar.join('-')}-${mvp?.id ?? ''}`)
  // os 3 melhores do time do tecnico em campo: pulam na vitoria, ficam parados no empate e cabisbaixos na derrota
  const destaques = useMemo(
    () => [...r.desempenhos].filter((d) => d.time === lado).sort((a, b) => b.nota - a.nota).slice(0, 3),
    [r.desempenhos, lado],
  )
  const jeitoDoTime = clima === 'vitoria' ? 'comemorando' : clima === 'empate' ? 'parado' : 'triste'
  const craquePerdeu = mvp !== null && r.vencedor !== null && r.vencedor !== mvp.time
  const fundo = {
    vitoria: 'border-ouro-escuro bg-[radial-gradient(circle_at_50%_0%,var(--color-ouro-vivo)_0%,transparent_70%)]',
    empate: 'border-sombra bg-painel-2',
    derrota: 'border-sombra bg-sombra/15',
  }[clima]
  return (
    <section className="caixa-rpg entrar-pixel space-y-4" aria-label="Pós-jogo">
      {clima === 'vitoria' && <FogosPixel cores={uniformes[lado].cores} semente={semente} />}
      <div className={`relative overflow-hidden border-4 px-3 py-4 text-center ${fundo}`}>
        <p className="font-texto text-[13px] uppercase text-apagado">Fim de jogo • {rotulo}</p>
        <p className="titulo-pixel text-[44px] leading-none" aria-label="Placar final">
          {siglas[0]} {r.placar[0]} x {r.placar[1]} {siglas[1]}
        </p>
        {r.penaltis && (
          <p className="font-texto text-[15px] font-bold">
            Pênaltis: {r.penaltis[0]} x {r.penaltis[1]}
          </p>
        )}
        <p
          className={`carimbo-resultado mx-auto mt-2 inline-block -rotate-3 border-4 px-3 py-0.5 titulo-pixel text-[30px] leading-none shadow-[3px_3px_0_var(--color-sombra)] ${
            clima === 'vitoria' ? 'border-gramado-escuro bg-gramado-vivo text-sombra' : clima === 'empate' ? 'border-ouro-escuro bg-ouro-vivo text-sombra' : 'border-perigo-escuro bg-perigo-vivo text-papel'
          }`}
        >
          {venceu ? 'Vitória!' : r.vencedor === null ? 'Empate' : 'Derrota'}
        </p>
        {destaques.length > 0 && (
          <div className="mt-2 flex items-end justify-center gap-1" aria-label={clima === 'vitoria' ? 'Jogadores comemorando' : clima === 'empate' ? 'Jogadores de pé' : 'Jogadores cabisbaixos'}>
            {destaques.map((d, i) => (
              <BonecoPose
                key={d.id}
                uniforme={uniformes[lado]}
                aparencia={sortearAparencia(criarRng(hashSeed('aparencia', d.id)))}
                jeito={jeitoDoTime}
                atraso={i * 170}
                escala={2}
                titulo={d.nome}
              />
            ))}
          </div>
        )}
        <div className="mx-auto mt-3 flex max-w-xl items-start justify-center gap-2 text-left">
          <span className="shrink-0">
            <RetratoTutor escala={1} />
          </span>
          <p className="balao-pixel entrar-devagar font-texto text-[14px]">
            <b>Eurico:</b> “{frasePelaSeed(semente, FRASES_POS_JOGO[clima])}”
          </p>
        </div>
      </div>
      {destaque?.(r)}
      <div className="grid gap-4 md:grid-cols-[220px_1fr]">
        {mvp && (
          <div className="caixa-papel flex flex-col items-center p-3 text-center" aria-label="Craque do Jogo">
            <p className="flex items-center gap-1 font-texto text-[13px] font-extrabold uppercase">
              <Trophy size={14} className="text-ouro-escuro" /> Craque do Jogo
            </p>
            <span className="relative my-1 flex items-end justify-center">
              <span className="absolute inset-x-2 bottom-0 top-3 rounded-full bg-[radial-gradient(circle,var(--color-ouro-vivo)_0%,transparent_70%)] opacity-70" aria-hidden />
              <BonecoPose
                uniforme={uniformes[mvp.time]}
                aparencia={aparencia}
                jeito={craquePerdeu ? 'parado' : 'comemorando'}
                escala={3}
                titulo={craquePerdeu ? mvp.nome : `${mvp.nome} comemorando`}
                className="relative"
              />
            </span>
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
      {r.auxiliar && <QuadroDoAuxiliar acoes={r.auxiliar[lado]} />}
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
