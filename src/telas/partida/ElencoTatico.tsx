// Elenco com os atributos na Prancheta (e na Prancheta ao vivo): ao lado de cada nome, os 3 atributos
// que mais pesam na funcao do jogador; clicando, a ficha completa aparece no painel (os 6 principais,
// a forca em cada posicao e a bola parada) para o tecnico decidir quem entra e onde.
import { GripVertical, X } from 'lucide-react'
import type { PropsPeca } from '../../contexto/useArrastar'
import { BarraPixel } from '../../componentes/BarraPixel'
import { NOME_FAMILIARIDADE, familiaridade } from '../../lib/motor/jogador'
import { forcaNaVaga } from '../../lib/motor/partida'
import type { JogadorPartida } from '../../lib/motor/tipos'
import { atributosDeBolaParada, resumoDoJogador } from '../../lib/resumoJogador'
import { NOME_POSICAO, POSICOES, type Posicao } from '../../tipos/dominio'
import { PosicaoComLado } from '../../componentes/SeloLado'
import { TracosNaFicha, TracosNaLista } from '../../componentes/SeloTracos'
import { REGRAS_VIRADA } from '../../lib/temporada/virada'
import { visaoDosTracos, type VisaoTracos } from '../../lib/tracos'

/** Os tracos do jogador do proprio elenco, como o tecnico pode ve-los (null: sem contagem, ex. Garoto da Base). */
function visaoDoMeu(j: JogadorPartida, olheiro: boolean): VisaoTracos | null {
  return j.jogosNoClube === undefined ? null : visaoDosTracos(olheiro, true, j.jogosNoClube)
}

/** Cor do numero (classes de texto do tema, legiveis no Dia e na Noite). */
function classeNota(valor: number): string {
  if (valor >= 80) return 'text-gramado font-extrabold'
  if (valor >= 65) return 'text-celeste font-bold'
  if (valor >= 50) return 'font-bold'
  return 'text-perigo font-bold'
}

export interface LinhaElenco {
  jogador: JogadorPartida
  /** Vaga em campo (titulares) ou null (banco). */
  vaga: Posicao | null
  /** Energia agora (ao vivo); sem ela, a do apito inicial. */
  energia?: number
  /** Ja saiu do jogo (ao vivo): nao pode voltar. */
  saiu?: boolean
}

interface PropsLista {
  titulo: string
  linhas: readonly LinhaElenco[]
  selecionado: string | null
  aoClicar: (id: string) => void
  /** Mostra a energia (ao vivo). */
  comEnergia?: boolean
  /** O tecnico e o Olheiro: ve os tracos na hora. */
  olheiro?: boolean
  /** Arrastar e soltar (Prancheta): props de cada linha; sem isso, so o clique. */
  peca?: (id: string) => PropsPeca
  /** Id de quem esta sendo arrastado (fica apagado na lista). */
  arrastando?: string | null
}

export function ListaDoElenco({ titulo, linhas, selecionado, aoClicar, comEnergia = false, olheiro = false, peca, arrastando = null }: PropsLista) {
  return (
    <section aria-label={titulo}>
      <h3 className="titulo-pixel mt-3 text-[20px]">
        {titulo} ({linhas.length})
      </h3>
      <ul className="@container mt-1 space-y-1">
        {linhas.map(({ jogador: j, vaga, energia, saiu }) => {
          const r = resumoDoJogador(j.ficha, j.posicao)
          const posicao = vaga ?? j.posicao
          const fam = familiaridade(j.posicao, posicao, j.ficha)
          const forca = Math.round(forcaNaVaga(j, posicao))
          const escolhido = selecionado === j.id
          const visao = visaoDoMeu(j, olheiro)
          return (
            <li key={j.id}>
              <button
                type="button"
                disabled={saiu}
                className={`flex w-full items-center gap-1.5 border-2 px-1 py-0.5 text-left font-texto text-[13px] disabled:opacity-50 ${escolhido ? 'border-ouro-vivo bg-ouro-vivo/25' : 'border-sombra bg-painel'} ${peca ? 'cursor-grab select-none' : ''} ${arrastando === j.id ? 'opacity-40' : ''}`}
                {...(peca && !saiu ? peca(j.id) : { onClick: () => aoClicar(j.id) })}
                aria-pressed={escolhido}
                aria-label={`${j.nome}, ${NOME_POSICAO[j.posicao]}${vaga ? ` jogando de ${NOME_POSICAO[vaga]}` : ''}, força ${forca}`}
                title={`${j.nome} • ${r.nomeFuncao}${vaga && vaga !== j.posicao ? ` • de ${NOME_POSICAO[vaga]} (${NOME_FAMILIARIDADE[fam]})` : ''}`}
              >
                {peca && (
                  <span data-alca className="-my-0.5 -ml-1 flex shrink-0 touch-none self-stretch items-center px-0.5 text-apagado" aria-hidden title="Segure e arraste">
                    <GripVertical size={14} />
                  </span>
                )}
                <span className="w-[4.1rem] shrink-0 font-extrabold"><PosicaoComLado posicao={vaga ?? j.posicao} realId={j.realId} /></span>
                {/* OVR ao lado do nome (item 36 do teste dos amigos); a forca na vaga fica no fim da linha */}
                <span className="w-7 shrink-0 border border-sombra bg-ouro-vivo/30 text-center text-[11px] font-extrabold" title={`OVR ${r.ovr} (${r.nomeFuncao})`} aria-label={`OVR ${r.ovr}`}>
                  {r.ovr}
                </span>
                <span className="min-w-[5.5rem] flex-1 truncate">
                  {j.nome}
                  {vaga && vaga !== j.posicao && <span className="ml-1 text-[11px] text-apagado">({j.posicao})</span>}
                </span>
                {visao && (
                  <span className="inline-flex shrink-0">
                    <TracosNaLista tracos={j.tracos} visao={visao} compacto />
                  </span>
                )}
                <span className="hidden shrink-0 gap-1 text-[11px] @[30rem]:flex" aria-label="Atributos principais">
                  {r.naLista.map((a) => (
                    <span key={a.atributo} title={a.nome} className="w-[42px] text-right">
                      <span className="text-apagado">{a.sigla}</span> <span className={classeNota(a.valor)}>{a.valor}</span>
                    </span>
                  ))}
                </span>
                {comEnergia && energia !== undefined && (
                  <span className={`w-9 shrink-0 text-right text-[11px] ${energia < 55 ? 'font-extrabold text-perigo' : 'text-apagado'}`} title="Energia">
                    {Math.round(energia)}%
                  </span>
                )}
                <span className="w-7 shrink-0 text-right font-extrabold" title="Força na vaga">
                  {forca}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Ficha completa do jogador escolhido: funcao, 6 principais, forca por posicao e bola parada. */
export function PainelDoJogador({ linha, aoFechar, dica, olheiro = false, semVirada = false }: { linha: LinhaElenco; aoFechar: () => void; dica?: string; olheiro?: boolean; semVirada?: boolean }) {
  const j = linha.jogador
  const visao = visaoDoMeu(j, olheiro)
  const r = resumoDoJogador(j.ficha, j.posicao)
  return (
    <section className="border-4 border-ouro-vivo bg-papel p-2 text-tinta" aria-label={`Ficha de ${j.nome}`}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="titulo-pixel truncate text-[24px] leading-none">{j.nome}</p>
          <p className="font-texto text-[13px]">
            {NOME_POSICAO[j.posicao]} • {r.nomeFuncao}
            {linha.energia !== undefined && ` • energia ${Math.round(linha.energia)}%`}
          </p>
        </div>
        <span className="flex shrink-0 flex-col items-center border-4 border-sombra bg-ouro-vivo px-2 text-sombra" title="Força na melhor função">
          <span className="font-texto text-[10px] font-extrabold">OVR</span>
          <span className="titulo-pixel text-[30px] leading-none">{r.ovr}</span>
        </span>
        <button type="button" className="botao-pixel fantasma !px-1.5 !py-0.5" onClick={aoFechar} aria-label="Fechar a ficha">
          <X size={12} strokeWidth={3} />
        </button>
      </div>
      <ul className="mt-2 space-y-1" aria-label="Atributos principais da função">
        {r.principais.map((a) => (
          <li key={a.atributo} className="flex items-center gap-2 font-texto text-[13px]">
            <span className="w-28 shrink-0 truncate">{a.nome}</span>
            <BarraPixel valor={a.valor} largura={110} />
            <span className={`w-7 text-right ${classeNota(a.valor)}`}>{a.valor}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 font-texto text-[12px] font-extrabold">Força em cada posição</p>
      <ul className="mt-0.5 grid grid-cols-6 gap-1 text-center font-texto text-[11px]" aria-label="Força em cada posição">
        {POSICOES.map((p) => {
          const fam = familiaridade(j.posicao, p, j.ficha)
          return (
            <li key={p} className={`border-2 ${fam === 'natural' ? 'border-gramado-vivo' : fam === 'competente' ? 'border-celeste-vivo' : fam === 'improvisado' ? 'border-ouro-vivo' : 'border-perigo-vivo'} ${linha.vaga === p ? 'bg-ouro-vivo/30' : ''}`} title={NOME_FAMILIARIDADE[fam]}>
              <span className="block font-extrabold">{p}</span>
              <span className="titulo-pixel text-[18px] leading-none">{Math.round(forcaNaVaga(j, p))}</span>
            </li>
          )
        })}
      </ul>
      <p className="mt-2 font-texto text-[12px]">
        <span className="font-extrabold">Bola parada e liderança: </span>
        {atributosDeBolaParada(j.ficha)
          .map((a) => `${a.nome} ${a.valor}`)
          .join(' • ')}
      </p>
      {visao && <TracosNaFicha tracos={j.tracos} visao={visao} />}
      {visao && !semVirada && j.idade !== undefined && j.idade <= REGRAS_VIRADA.jovemAte && (
        <p className="border-l-4 border-gramado bg-papel px-2 py-1 font-texto text-[12px]">
          <span className="font-extrabold">Jovem ({j.idade} anos):</span> {j.jogosTemporada ?? 0} {(j.jogosTemporada ?? 0) === 1 ? 'jogo' : 'jogos'} na temporada.{' '}
          {(j.jogosTemporada ?? 0) >= REGRAS_VIRADA.jogosParaCrescerMais
            ? 'Já garantiu +1 de evolução extra na virada.'
            : `Com ${REGRAS_VIRADA.jogosParaCrescerMais} jogos cresce +1 a mais na virada; com menos de ${REGRAS_VIRADA.jogosDePoucoUso}, cresce 1 a menos.`}
        </p>
      )}
      {dica && <p className="mt-1 font-texto text-[12px] text-apagado">{dica}</p>}
    </section>
  )
}
