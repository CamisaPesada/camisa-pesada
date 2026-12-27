// Vitrine do Mercado: filtros (posicoes, faixa de OVR, faixa de preco, quem cabe no caixa, origem,
// nome, ordem) e os cards dos jogadores disponiveis.
// Na Selecao Oculta cada card tem o botao de marcar interesse (borda verde = marcado,
// cinza com cadeado = bloqueado pela trava anti-falencia). Fora dela, so para estudar os alvos.
// Cada card compara o jogador com o titular da posicao e tem a estrela da lista de observacao.
import { serieParaPreco } from '../../../lib/competicoes'
import { Check, Lock, Search, Star, Wallet, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Dica } from '../../../componentes/Dica'
import { EscudoPixel } from '../../../componentes/EscudoPixel'
import { JanelaFicha } from '../../../componentes/JanelaFicha'
import { formatarDinheiro, formatarDinheiroCompleto } from '../../../lib/formatacao'
import {
  alternarPosicaoFiltro,
  FILTRO_VITRINE_PADRAO,
  filtrarVitrine,
  filtrosAtivos,
  type FiltroVitrine,
  type OrigemVitrine,
} from '../../../lib/mercado'
import { textoComparacao, type Comparacao } from '../../../lib/prancheta'
import { JOGOS_PARA_REVELAR_TRACOS } from '../../../lib/tracos'
import { TracosNaLista } from '../../../componentes/SeloTracos'
import { POSICOES, type Clube, type Jogador } from '../../../tipos/dominio'
import { PosicaoComLado } from '../../../componentes/SeloLado'

/** Quantos cards aparecem de cada vez (a lista completa tem quase 2 mil jogadores). */
const POR_PAGINA = 40

/** Opcoes dos filtros de faixa (escolher e mais rapido que digitar, principalmente no celular). */
const OPCOES_OVR = [45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95]
const M = 1_000_000
const OPCOES_PRECO = [0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60].map((v) => v * M)

export type SituacaoCard = 'marcado' | 'livre' | 'travado'

interface Props {
  disponiveis: Jogador[]
  clubesPorId: ReadonlyMap<string, Clube>
  verTracos: boolean
  /** Filtro controlado pela aba (a Prancheta tambem muda a posicao). */
  filtro: FiltroVitrine
  aoMudarFiltro: (f: FiltroVitrine) => void
  /** O jogador cabe no caixa agora (trava anti-falencia)? Liga o filtro "So quem cabe no caixa". */
  cabe?: (j: Jogador) => boolean
  /** Comparacao com o titular da posicao (Prancheta). */
  comparar?: (j: Jogador) => Comparacao
  /** Lista de observacao (estrela, guardada no navegador). */
  observacao?: {
    observados: ReadonlySet<string>
    alternar: (j: Jogador) => void
  }
  /** Sem esta funcao a vitrine e so para estudar (Mercado fechado ou rodada sem selecao). */
  marcacao?: {
    marcados: ReadonlySet<string>
    /** Card esperando a resposta do servidor. */
    aguardando: ReadonlySet<string>
    situacao: (j: Jogador) => SituacaoCard
    alternar: (j: Jogador) => void
    /** Motivo para nao poder mexer (confirmou, encerrou as compras); null = pode. */
    bloqueio: string | null
  }
}

const ORIGENS: ReadonlyArray<[OrigemVitrine, string]> = [
  ['todos', 'Todas as origens'],
  ['livres', 'Livres'],
  ['A', 'Clubes da Série A'],
  ['B', 'Clubes da Série B'],
  ['C', 'Clubes da Série C'],
]

export function VitrineMercado({ disponiveis, clubesPorId, verTracos, filtro, aoMudarFiltro, cabe, comparar, observacao, marcacao }: Props) {
  const [limite, setLimite] = useState(POR_PAGINA)
  const [ficha, setFicha] = useState<string | null>(null)
  const marcados = marcacao?.marcados
  const observados = observacao?.observados

  const lista = useMemo(
    () => filtrarVitrine(disponiveis, filtro, (id) => serieParaPreco(clubesPorId.get(id)?.divisao ?? null), marcados, observados, cabe),
    [disponiveis, filtro, clubesPorId, marcados, observados, cabe],
  )
  const ativos = filtrosAtivos(filtro)
  const limpar = () => mudar({ ...FILTRO_VITRINE_PADRAO, ordem: filtro.ordem })

  // Mudou o filtro: volta para a primeira pagina
  const mudar = (parcial: Partial<FiltroVitrine>) => {
    aoMudarFiltro({ ...filtro, ...parcial })
    setLimite(POR_PAGINA)
  }

  return (
    <section className="caixa-rpg scroll-mt-4" aria-label="Vitrine do Mercado" id="vitrine-mercado">
      <div className="mb-3 flex flex-wrap items-center gap-1">
        {(['TODOS', ...POSICOES] as const).map((p) => (
          <button
            key={p}
            type="button"
            className="aba-pixel"
            aria-pressed={p === 'TODOS' ? filtro.posicoes.length === 0 : filtro.posicoes.includes(p)}
            title={p === 'TODOS' ? 'Todas as posições' : 'Clique em mais de uma posição para ver juntas (ex.: ZAG + LAT)'}
            onClick={() => mudar({ posicoes: alternarPosicaoFiltro(filtro.posicoes, p) })}
          >
            {p}
          </button>
        ))}
        {marcacao && (
          <button
            type="button"
            className="aba-pixel inline-flex items-center gap-1"
            aria-pressed={filtro.soMarcados}
            onClick={() => mudar({ soMarcados: !filtro.soMarcados })}
          >
            <Check size={12} strokeWidth={4} /> Meus alvos ({marcacao.marcados.size})
          </button>
        )}
        {observacao && (
          <button
            type="button"
            className="aba-pixel inline-flex items-center gap-1"
            aria-pressed={filtro.soObservados}
            onClick={() => mudar({ soObservados: !filtro.soObservados })}
          >
            <Star size={12} strokeWidth={3} /> Observados ({observacao.observados.size})
          </button>
        )}
      </div>
      <div className="mb-4 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
        <label className="relative">
          <span className="sr-only">Buscar pelo nome</span>
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-apagado" aria-hidden />
          <input
            className="campo-pixel !pl-9"
            placeholder="Buscar pelo nome"
            value={filtro.busca}
            onChange={(e) => mudar({ busca: e.target.value })}
          />
        </label>
        <select className="campo-pixel" value={filtro.origem} onChange={(e) => mudar({ origem: e.target.value as OrigemVitrine })} aria-label="Origem">
          {ORIGENS.map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </select>
        <select className="campo-pixel" value={filtro.ordem} onChange={(e) => mudar({ ordem: e.target.value as FiltroVitrine['ordem'] })} aria-label="Ordenar">
          <option value="ovr">Ordenar: OVR</option>
          <option value="preco">Ordenar: Preço (mais caro)</option>
          <option value="barato">Ordenar: Preço (mais barato)</option>
        </select>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2" role="group" aria-label="Filtros de OVR e preço">
        <Faixa
          rotulo="OVR"
          nomeMin="OVR mínimo"
          nomeMax="OVR máximo"
          opcoes={OPCOES_OVR}
          texto={String}
          min={filtro.ovrMin}
          max={filtro.ovrMax}
          aoMudar={(ovrMin, ovrMax) => mudar({ ovrMin, ovrMax })}
        />
        <Faixa
          rotulo="Preço"
          nomeMin="Preço mínimo"
          nomeMax="Preço máximo"
          opcoes={OPCOES_PRECO}
          texto={formatarDinheiro}
          min={filtro.precoMin}
          max={filtro.precoMax}
          aoMudar={(precoMin, precoMax) => mudar({ precoMin, precoMax })}
        />
        {cabe && (
          <button
            type="button"
            className="aba-pixel inline-flex items-center gap-1"
            aria-pressed={filtro.soQueCabe}
            title="Esconde quem a trava anti-falência bloqueia agora"
            onClick={() => mudar({ soQueCabe: !filtro.soQueCabe })}
          >
            <Wallet size={12} strokeWidth={3} /> Só quem cabe no caixa
          </button>
        )}
        {ativos > 0 && (
          <button type="button" className="botao-pixel fantasma inline-flex items-center gap-1 !px-2 !py-1 !text-[14px]" onClick={limpar}>
            <X size={14} strokeWidth={3} /> Limpar filtros ({ativos})
          </button>
        )}
      </div>

      {marcacao?.bloqueio && <p className="mb-3 font-texto text-[15px] font-extrabold text-celeste">{marcacao.bloqueio}</p>}

      {lista.length === 0 ? (
        <p className="font-texto text-[15px] text-apagado">
          {disponiveis.length === 0
            ? 'Nenhum jogador disponível. Os jogadores chegam quando o criador monta a liga com a base real (ou importa uma lista no lobby).'
            : 'Nenhum jogador com esses filtros. Afrouxe a faixa de OVR ou de preço, ou clique em "Limpar filtros".'}
        </p>
      ) : (
        <>
          <p className="mb-2 font-texto text-[14px] text-apagado">
            {lista.length} jogador{lista.length === 1 ? '' : 'es'} • mostrando {Math.min(limite, lista.length)}
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {lista.slice(0, limite).map((j) => (
              <CardJogador
                key={j.id}
                jogador={j}
                origem={j.clubeId ? (clubesPorId.get(j.clubeId) ?? null) : null}
                verTracos={verTracos}
                marcacao={marcacao}
                comparacao={comparar?.(j) ?? null}
                observacao={observacao}
                aoVerFicha={setFicha}
              />
            ))}
          </div>
          {lista.length > limite && (
            <button type="button" className="botao-pixel fantasma mt-4 !w-full" onClick={() => setLimite((l) => l + POR_PAGINA)}>
              Mostrar mais ({lista.length - limite} restantes)
            </button>
          )}
        </>
      )}
      {ficha !== null && <JanelaFicha realId={ficha} aoFechar={() => setFicha(null)} verOcultos={verTracos} />}
    </section>
  )
}

/** Faixa "de X a Y" com duas listas; cada lista so oferece valores que fazem sentido com a outra. */
function Faixa({
  rotulo,
  nomeMin,
  nomeMax,
  opcoes,
  texto,
  min,
  max,
  aoMudar,
}: {
  rotulo: string
  nomeMin: string
  nomeMax: string
  opcoes: readonly number[]
  texto: (v: number) => string
  min: number | null
  max: number | null
  aoMudar: (min: number | null, max: number | null) => void
}) {
  const ler = (v: string) => (v === '' ? null : Number(v))
  return (
    <div className="flex w-full items-center gap-1.5 font-texto text-[14px] font-extrabold sm:w-auto">
      <span className="w-12 sm:w-auto">{rotulo}</span>
      <select className="campo-pixel min-w-0 flex-1 !px-2 !py-1 !text-[14px] sm:!w-auto sm:flex-none" aria-label={nomeMin} value={min ?? ''} onChange={(e) => aoMudar(ler(e.target.value), max)}>
        <option value="">mín.</option>
        {opcoes
          .filter((v) => max === null || v <= max)
          .map((v) => (
            <option key={v} value={v}>
              de {texto(v)}
            </option>
          ))}
      </select>
      <select className="campo-pixel min-w-0 flex-1 !px-2 !py-1 !text-[14px] sm:!w-auto sm:flex-none" aria-label={nomeMax} value={max ?? ''} onChange={(e) => aoMudar(min, ler(e.target.value))}>
        <option value="">máx.</option>
        {opcoes
          .filter((v) => min === null || v >= min)
          .map((v) => (
            <option key={v} value={v}>
              até {texto(v)}
            </option>
          ))}
      </select>
    </div>
  )
}

function CardJogador({
  jogador: j,
  origem,
  verTracos,
  marcacao,
  comparacao,
  observacao,
  aoVerFicha,
}: {
  jogador: Jogador
  origem: Clube | null
  verTracos: boolean
  marcacao: Props['marcacao']
  comparacao: Comparacao | null
  observacao: Props['observacao']
  aoVerFicha: (realId: string) => void
}) {
  const observado = observacao?.observados.has(j.id) ?? false
  const textoComp = comparacao ? textoComparacao(comparacao) : null
  const corComp = comparacao?.tipo === 'melhora' ? 'text-gramado' : comparacao?.tipo === 'vaga' ? 'text-ouro' : 'text-apagado'
  const situacao = marcacao?.situacao(j) ?? 'livre'
  const travado = situacao === 'travado'
  const marcado = situacao === 'marcado'
  const aguardando = marcacao?.aguardando.has(j.id) ?? false
  const moldura = marcado ? 'border-gramado bg-gramado-vivo/15' : travado ? 'border-apagado bg-bloqueado opacity-75' : 'border-sombra bg-noite-2'
  return (
    <Dica
      texto={
        travado
          ? `Bloqueado pela trava anti-falência: com ${j.nome} você ficaria sem dinheiro para completar 18 atletas com os mínimos por posição.`
          : `Preço base ${formatarDinheiroCompleto(j.precoBase)} • salário ${formatarDinheiro(j.salario)} por rodada.`
      }
    >
      <article className={`relative flex w-full flex-col border-4 p-2 ${moldura}`} aria-label={j.nome}>
        {travado && <Lock size={14} className="absolute right-9 top-3 text-apagado" aria-label="Bloqueado" />}
        {marcado && <Check size={18} strokeWidth={4} className="absolute right-9 top-2 text-gramado" aria-label="Marcado" />}
        {observacao && (
          <button
            type="button"
            className={`absolute right-1 top-1 p-1 ${observado ? 'text-ouro' : 'text-apagado'}`}
            aria-pressed={observado}
            aria-label={observado ? `Deixar de observar ${j.nome}` : `Observar ${j.nome}`}
            onClick={() => observacao.alternar(j)}
          >
            <Star size={18} strokeWidth={3} fill={observado ? 'currentColor' : 'none'} />
          </button>
        )}
        <p className="titulo-pixel text-[30px] leading-none text-ouro">{j.overall}</p>
        <p className="truncate font-texto text-[15px] font-extrabold">{j.nome}</p>
        <p className="font-texto text-[13px] text-apagado">
          <PosicaoComLado posicao={j.posicao} realId={j.realId} /> • {j.idade} anos
        </p>
        <p className="flex items-center gap-1 truncate font-texto text-[13px] text-apagado">
          {origem ? (
            <>
              <EscudoPixel escudo={origem.escudo} escala={1} titulo={origem.nome} />
              <span className="truncate">
                {origem.sigla} • Série {origem.divisao}
              </span>
            </>
          ) : (
            'Livre'
          )}
        </p>
        <p className="font-texto text-[15px] font-extrabold text-gramado">{formatarDinheiro(j.precoBase)}</p>
        {textoComp && <p className={`font-texto text-[12px] font-extrabold ${corComp}`}>{textoComp}</p>}
        <p className="font-texto text-[12px] text-apagado">
          {verTracos ? (
            <TracosNaLista tracos={j.tracos} visao={{ revelado: true }} />
          ) : (
            <span title={`Você descobre os traços depois de ${JOGOS_PARA_REVELAR_TRACOS} jogos dele pelo seu clube (o Olheiro vê na hora).`}>Traços: descobre em {JOGOS_PARA_REVELAR_TRACOS} jogos</span>
          )}
        </p>
        <div className="mt-2 flex flex-col gap-1">
          {marcacao && (
            <button
              type="button"
              className={`botao-pixel !w-full !px-2 !py-1 ${marcado ? 'verde' : 'fantasma'}`}
              aria-pressed={marcado}
              aria-label={marcado ? `Desmarcar ${j.nome}` : `Marcar ${j.nome}`}
              disabled={aguardando || marcacao.bloqueio !== null || (travado && !marcado)}
              onClick={() => marcacao.alternar(j)}
            >
              {marcado ? (
                <>
                  <Check size={14} strokeWidth={4} /> Marcado
                </>
              ) : travado ? (
                <>
                  <Lock size={14} /> Sem caixa
                </>
              ) : (
                'Marcar'
              )}
            </button>
          )}
          {j.realId !== null && (
            <button
              type="button"
              className="botao-pixel fantasma !w-full !px-2 !py-1"
              aria-label={`Ver a ficha de ${j.nome}`}
              onClick={() => j.realId && aoVerFicha(j.realId)}
            >
              Ver ficha
            </button>
          )}
        </div>
      </article>
    </Dica>
  )
}
