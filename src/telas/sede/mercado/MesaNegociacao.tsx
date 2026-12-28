// Mesa de negociacao (layout "Balcao de negocios", aprovado pelo dono em 2026-12-27): abre numa janela por
// cima da vitrine ao clicar em Negociar. A esquerda a carta do jogador e a comparacao com o seu titular nos
// atributos da funcao; a direita o pedido do clube e o porque, a proposta, a pechincha no d100 e o botao de
// pagar o pedido. As regras continuam em lib/negociacao (o banco confere tudo de novo).
import { HandCoins } from 'lucide-react'
import { EscudoPixel } from '../../../componentes/EscudoPixel'
import { Modal } from '../../../componentes/Modal'
import { PosicaoComLado } from '../../../componentes/SeloLado'
import { useFichasReais } from '../../../contexto/useFichasReais'
import { atributosPrincipais, melhorFuncao, NOME_ATRIBUTO } from '../../../lib/atributos'
import { formatarDinheiro } from '../../../lib/formatacao'
import { jogadorParaPartida } from '../../../lib/motor/amistoso'
import { REGRAS_NEGOCIACAO, type SituacaoNaIA } from '../../../lib/negociacao'
import { textoGanho, type Escalacao } from '../../../lib/prancheta'
import type { ClubeDaLiga, Jogador } from '../../../tipos/dominio'
import { SeloOrigem, type Oferta } from './BalcaoComprar'
import { Negociar, type ReacaoDoDirigente } from './Negociar'
import { RetratoDirigente } from '../../../componentes/RetratoArquetipo'
import { hashSeed } from '../../../lib/prng'
import { useState } from 'react'

/** Por que o clube pede esse valor (as faixas sao as mesmas da regra). */
function porqueDoPedido(s: SituacaoNaIA | null, posicao: string): string {
  const f = s ? REGRAS_NEGOCIACAO.faixas[s] : null
  const faixa = f ? ` (${f[0]}% a ${f[1]}% do Preço Base)` : ''
  if (s === 'carenciaForte') return `É o último ${posicao} que o clube pode vender sem ficar abaixo do mínimo: sai muito caro${faixa}.`
  if (s === 'carencia') return `É o melhor ${posicao} do elenco deles: sai caro${faixa}.`
  if (s === 'sobra') return `Sobra no elenco deles (veterano ou reserva demais na posição): sai barato${faixa}.`
  return `Peça normal do elenco deles${faixa}.`
}

const ondeJoga = (divisao: string, pais: string) => (divisao === 'X' ? `clube de fora (${pais})` : `Série ${divisao}`)

/** Primeira fala do dirigente pela carencia do elenco dele (a mesma faixa do pedido). */
function falaDeAbertura(s: SituacaoNaIA | null, nome: string): ReacaoDoDirigente {
  if (s === 'carenciaForte') return { humor: 'bravo', fala: `O ${nome}? Sem ele eu fico sem ninguém na posição. Só por muito dinheiro.` }
  if (s === 'carencia') return { humor: 'neutro', fala: `O ${nome} é o melhor que eu tenho ali. Vai custar caro, professor.` }
  if (s === 'sobra') return { humor: 'sorriso', fala: `O ${nome}? Pode levar, aqui ele sobra. Faço preço camarada.` }
  return { humor: 'neutro', fala: `O ${nome} tem mercado. Qual é a sua proposta?` }
}

const estrelas = (n: number) => '★'.repeat(Math.max(1, Math.min(5, n)))

function Barrinha({ rotulo, a, b }: { rotulo: string; a: number | null; b: number }) {
  return (
    <div className="font-texto text-[12px]">
      <p className="flex justify-between">
        <span>{rotulo}</span>
        <span>
          {a !== null && (
            <>
              <b className="text-apagado">{a}</b> →{' '}
            </>
          )}
          <b className={a === null ? 'text-texto' : b >= a ? 'text-gramado' : 'text-perigo'}>{b}</b>
        </span>
      </p>
      <div className="relative h-2 bg-sombra/15">
        <div className="absolute inset-y-0 left-0 bg-gramado" style={{ width: `${b}%` }} />
        {a !== null && <div className="absolute inset-y-0 left-0 border-r-2 border-sombra bg-apagado/70" style={{ width: `${a}%` }} />}
      </div>
    </div>
  )
}

/** Comparacao nos atributos da funcao: o pior titular da posicao (cinza) contra ele (verde). */
function Comparacao({ j, titular }: { j: Jogador; titular: Jogador | null }) {
  const { fichas } = useFichasReais()
  if (!fichas) return <p className="font-texto text-[12px] text-apagado">Carregando a ficha...</p>
  const ficha = jogadorParaPartida(j, fichas).ficha
  const fichaTitular = titular ? jogadorParaPartida(titular, fichas).ficha : null
  const atributos = atributosPrincipais(melhorFuncao(ficha, j.posicao).funcao).slice(0, 4)
  return (
    <div className="border-2 border-sombra bg-painel p-2">
      <p className="mb-1 font-texto text-[11px] font-extrabold uppercase text-apagado">{titular ? `Seu titular (${titular.nome}, cinza) → ele (verde)` : 'Atributos da função (vaga aberta no seu time)'}</p>
      <div className="space-y-1.5">
        {atributos.map((a) => (
          <Barrinha key={a} rotulo={NOME_ATRIBUTO[a]} a={fichaTitular ? Math.round(fichaTitular[a]) : null} b={Math.round(ficha[a])} />
        ))}
      </div>
    </div>
  )
}

interface Props {
  oferta: Oferta
  clube: ClubeDaLiga
  escalacao: Escalacao
  elenco: readonly Jogador[]
  enviando: boolean
  recarregar: () => void
  aoFechar: () => void
  aoPagar: () => void
}

export function MesaNegociacao({ oferta, clube, escalacao, elenco, enviando, recarregar, aoFechar, aoPagar }: Props) {
  const { j, dono, preco } = oferta
  // O pior titular da posicao (o mesmo da comparacao "+N sobre seu titular")
  const porId = new Map(elenco.map((x) => [x.id, x]))
  const titulares = escalacao.vagas.flatMap((v) => (v.posicao === j.posicao && v.jogador && !v.alvo ? [porId.get(v.jogador.id)].filter((x): x is Jogador => !!x) : []))
  const titular = titulares.length > 0 && titulares.length === escalacao.vagas.filter((v) => v.posicao === j.posicao).length ? titulares.reduce((a, b) => (b.overall < a.overall ? b : a)) : null
  const ganho = textoGanho(j, escalacao)
  const podePagar = !oferta.bloqueio && preco <= clube.caixa && clube.caixa >= 0
  const [reacao, setReacao] = useState<ReacaoDoDirigente>(() => falaDeAbertura(oferta.situacao, j.nome))
  return (
    <Modal aberto titulo="Mesa de negociação" aoFechar={aoFechar} largura="xl">
      <div className="grid gap-4 md:grid-cols-[250px_minmax(0,1fr)]">
        <div className="space-y-2">
          <article className="border-4 border-ouro bg-noite-2 p-3 text-center" aria-label={`Carta de ${j.nome}`}>
            <SeloOrigem origem={oferta.origem} centro />
            <p className="titulo-pixel mt-1 text-[48px] leading-none text-ouro">{j.overall}</p>
            <p className="font-texto text-[17px] font-extrabold">{j.nome}</p>
            <p className="font-texto text-[13px] text-apagado">
              <PosicaoComLado posicao={j.posicao} realId={j.realId} /> • {j.idade} anos • <span title="Reputação">{estrelas(j.reputacao ?? 1)}</span>
            </p>
            {dono && (
              <p className="mt-1 flex items-center justify-center gap-1 font-texto text-[12px] text-apagado">
                <EscudoPixel escudo={dono.escudo} escala={1} /> {dono.nome} • {ondeJoga(dono.divisao, dono.estado)}
              </p>
            )}
            <p className={`mt-1 font-texto text-[12px] font-extrabold ${ganho.bom ? 'text-gramado' : 'text-apagado'}`}>{ganho.texto}</p>
            <p className="mt-1 font-texto text-[12px]">
              Salário: {formatarDinheiro(oferta.salarioDobrado ? j.salario * 2 : j.salario)} por rodada{oferta.salarioDobrado ? ' (dobrado)' : ''}
            </p>
          </article>
          <Comparacao j={j} titular={titular} />
        </div>
        <div className="space-y-3">
          {dono && (
            <div className="flex items-end gap-3" aria-label={`Dirigente do ${dono.nome}`}>
              <span className="shrink-0 border-4 border-sombra bg-[radial-gradient(circle,var(--color-painel-2)_0%,var(--color-noite-2)_100%)]">
                <RetratoDirigente semente={hashSeed('dirigente', dono.id)} cores={[dono.uniformeTitular.cores[0], dono.uniformeTitular.cores[1]]} humor={reacao.humor} escala={2} titulo={`Presidente do ${dono.nome}`} />
              </span>
              <p key={reacao.fala} className="balao-pixel entrar-devagar mb-2 flex-1 font-texto text-[14px]" role="status">
                <b>Presidente do {dono.sigla}:</b> “{reacao.fala}”
              </p>
            </div>
          )}
          <div className="flex flex-wrap items-end gap-3 border-4 border-sombra bg-painel p-3">
            <div>
              <p className="font-texto text-[12px] font-extrabold uppercase text-apagado">Pedido do {dono?.nome ?? 'clube'}</p>
              <p className="titulo-pixel text-[40px] leading-none text-gramado">{formatarDinheiro(preco)}</p>
            </div>
            <p className="min-w-[12rem] flex-1 font-texto text-[12px] text-apagado">
              {porqueDoPedido(oferta.situacao, j.posicao)}
              {oferta.conversa?.pechincha != null && oferta.conversa.pechincha !== 100 && ` A pechincha desta rodada mudou ${oferta.conversa.pechincha < 100 ? '-' : '+'}${Math.abs(100 - oferta.conversa.pechincha)}%.`}
            </p>
          </div>
          {oferta.bloqueio ? (
            <p className="border-2 border-perigo p-2 font-texto text-[14px] text-perigo">{oferta.bloqueio}: não dá para negociar este jogador agora.</p>
          ) : (
            <Negociar j={j} pedido={preco} caixa={clube.caixa} conversa={oferta.conversa} salarioDobrado={oferta.salarioDobrado} recarregar={recarregar} aoReagir={setReacao} />
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="botao-pixel verde !px-4 !py-2" disabled={enviando || !podePagar} onClick={aoPagar}>
              <HandCoins size={15} /> Pagar o pedido: {formatarDinheiro(preco)}
            </button>
            <span className={`font-texto text-[12px] ${clube.caixa - preco < 0 ? 'text-perigo' : 'text-apagado'}`}>
              {clube.caixa - preco < 0 ? `Faltam ${formatarDinheiro(preco - clube.caixa)} no caixa` : `Sobra no caixa: ${formatarDinheiro(clube.caixa - preco)}`}
            </span>
          </div>
        </div>
      </div>
    </Modal>
  )
}
