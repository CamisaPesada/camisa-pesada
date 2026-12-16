// Vitrine do Mercado: filtros (posicao, origem, nome, ordem) e os cards dos jogadores disponiveis.
// Na Selecao Oculta cada card tem o botao de marcar interesse (borda verde = marcado,
// cinza com cadeado = bloqueado pela trava anti-falencia). Fora dela, so para estudar os alvos.
import { Check, Lock, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Dica } from '../../../componentes/Dica'
import { EscudoPixel } from '../../../componentes/EscudoPixel'
import { JanelaFicha } from '../../../componentes/JanelaFicha'
import { formatarDinheiro, formatarDinheiroCompleto } from '../../../lib/formatacao'
import { FILTRO_VITRINE_PADRAO, filtrarVitrine, type FiltroVitrine, type OrigemVitrine } from '../../../lib/mercado'
import { INFO_TRACOS } from '../../../lib/tracos'
import { NOME_POSICAO, POSICOES, type Clube, type Jogador } from '../../../tipos/dominio'

/** Quantos cards aparecem de cada vez (a lista completa tem quase 2 mil jogadores). */
const POR_PAGINA = 40

export type SituacaoCard = 'marcado' | 'livre' | 'travado'

interface Props {
  disponiveis: Jogador[]
  clubesPorId: ReadonlyMap<string, Clube>
  verTracos: boolean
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

export function VitrineMercado({ disponiveis, clubesPorId, verTracos, marcacao }: Props) {
  const [filtro, setFiltro] = useState<FiltroVitrine>(FILTRO_VITRINE_PADRAO)
  const [limite, setLimite] = useState(POR_PAGINA)
  const [ficha, setFicha] = useState<string | null>(null)
  const marcados = marcacao?.marcados

  const lista = useMemo(
    () => filtrarVitrine(disponiveis, filtro, (id) => clubesPorId.get(id)?.divisao ?? null, marcados),
    [disponiveis, filtro, clubesPorId, marcados],
  )

  // Mudou o filtro: volta para a primeira pagina
  const mudar = (parcial: Partial<FiltroVitrine>) => {
    setFiltro((f) => ({ ...f, ...parcial }))
    setLimite(POR_PAGINA)
  }

  return (
    <section className="caixa-rpg" aria-label="Vitrine do Mercado">
      <div className="mb-3 flex flex-wrap items-center gap-1">
        {(['TODOS', ...POSICOES] as const).map((p) => (
          <button key={p} type="button" className="aba-pixel !border-b-4" aria-pressed={filtro.posicao === p} onClick={() => mudar({ posicao: p })}>
            {p}
          </button>
        ))}
        {marcacao && (
          <button
            type="button"
            className="aba-pixel inline-flex items-center gap-1 !border-b-4"
            aria-pressed={filtro.soMarcados}
            onClick={() => mudar({ soMarcados: !filtro.soMarcados })}
          >
            <Check size={12} strokeWidth={4} /> Meus alvos ({marcacao.marcados.size})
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
          <option value="preco">Ordenar: Preço</option>
        </select>
      </div>

      {marcacao?.bloqueio && <p className="mb-3 font-texto text-[15px] font-extrabold text-celeste">{marcacao.bloqueio}</p>}

      {lista.length === 0 ? (
        <p className="font-texto text-[15px] text-apagado">
          {disponiveis.length === 0
            ? 'Nenhum jogador disponível. Os jogadores chegam quando o criador monta a liga com a base real (ou importa uma lista no lobby).'
            : `Nenhum jogador com esses filtros${filtro.posicao !== 'TODOS' ? ` na posição ${NOME_POSICAO[filtro.posicao]}` : ''}.`}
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

function CardJogador({
  jogador: j,
  origem,
  verTracos,
  marcacao,
  aoVerFicha,
}: {
  jogador: Jogador
  origem: Clube | null
  verTracos: boolean
  marcacao: Props['marcacao']
  aoVerFicha: (realId: string) => void
}) {
  const situacao = marcacao?.situacao(j) ?? 'livre'
  const travado = situacao === 'travado'
  const marcado = situacao === 'marcado'
  const aguardando = marcacao?.aguardando.has(j.id) ?? false
  const moldura = marcado ? 'border-gramado bg-gramado-vivo/15' : travado ? 'border-apagado bg-bloqueado opacity-75' : 'border-sombra bg-noite-2'
  return (
    <Dica
      texto={
        travado
          ? `Bloqueado pela trava anti-falência: com ${j.nome} você ficaria sem dinheiro para completar 18 atletas.`
          : `Preço base ${formatarDinheiroCompleto(j.precoBase)} • salário ${formatarDinheiro(j.salario)} por rodada.`
      }
    >
      <article className={`relative flex w-full flex-col border-4 p-2 ${moldura}`} aria-label={j.nome}>
        {travado && <Lock size={14} className="absolute right-2 top-2 text-apagado" aria-label="Bloqueado" />}
        {marcado && <Check size={18} strokeWidth={4} className="absolute right-2 top-2 text-gramado" aria-label="Marcado" />}
        <p className="titulo-pixel text-[30px] leading-none text-ouro">{j.overall}</p>
        <p className="truncate font-texto text-[15px] font-extrabold">{j.nome}</p>
        <p className="font-texto text-[13px] text-apagado">
          {j.posicao} • {j.idade} anos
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
        <p className="font-texto text-[12px] text-apagado">
          {verTracos ? (j.tracos.length > 0 ? j.tracos.map((t) => INFO_TRACOS[t].nome).join(', ') : 'Sem traços') : 'Traços: ???'}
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
