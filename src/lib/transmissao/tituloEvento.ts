// Titulo na tela dos Eventos Aleatorios de Partida (pedido do dono em 2026-12-20: "e necessario uma
// legenda (titulo na tela) avisando da bencao"). Cada momento especial ganha um titulo grande por cima
// da transmissao, com um icone, a cor do evento e o efeito em numeros (o que muda no jogo), como os
// letreiros de TV. A narracao conta a historia; o titulo diz em 1 linha o que o tecnico precisa saber.
import { acertou, EVENTOS_ESPECIAIS, type EscolhaApagao, type RolagemD100, type RolagensDosSubEventos } from '../motor/eventosEspeciais'
import type { Evento, Lado, MomentoEspecial } from '../motor/tipos'

export type IconeTitulo = 'festa' | 'chama' | 'fantasma' | 'vento' | 'churrasco' | 'enjoo' | 'alvo' | 'apagao' | 'gelo' | 'pressao' | 'luz' | 'cachorro' | 'bencao' | 'pegadas'

/** Cores fixas (o titulo fica sobre o campo, igual no Modo Dia e no Modo Noite). */
export interface CoresTitulo {
  /** Cor do titulo e da moldura do icone. */
  destaque: string
  /** Faixa de fundo. */
  fundo: string
}

export interface TituloEvento {
  titulo: string
  detalhe: string
  icone: IconeTitulo
  cores: CoresTitulo
  /** O d100 da mesa que fez o momento acontecer (dado na mesa; so quando o dado concorda com o jogo). */
  dado?: RolagemD100
}

/** Quanto tempo o titulo fica na tela (segundos reais). */
export const SEGUNDOS_TITULO = 4.5

const OURO: CoresTitulo = { destaque: '#ffd84a', fundo: '#2a1f08' }
const VERMELHO: CoresTitulo = { destaque: '#ff7a5c', fundo: '#2e0d08' }
const VERDE: CoresTitulo = { destaque: '#8be36a', fundo: '#0e2410' }
const CELESTE: CoresTitulo = { destaque: '#8fd3ff', fundo: '#0a1a2a' }
const CARAMELO: CoresTitulo = { destaque: '#f0b45a', fundo: '#2a1606' }
const BENCAO: CoresTitulo = { destaque: '#fff27a', fundo: '#1e1a40' }
const ROXO: CoresTitulo = { destaque: '#c7a2ff', fundo: '#170c2a' }

export interface ContextoTitulo {
  /** Nomes dos dois times (mandante, visitante). */
  nomes: readonly [string, string]
  /** Nome de cada jogador pelo id (intoxicados, Romario). */
  nomeDoJogador: (id: string | null) => string | null
  escolhaApagao: EscolhaApagao | null
  /** Dados da mesa do jogo: o do sorteio do evento e os dos sub-eventos (pela seed). */
  rolagens?: { evento: RolagemD100 | null; sub: RolagensDosSubEventos }
}

/** Qual dado fez cada momento acontecer (os outros momentos sao consequencia, sem dado proprio). */
function dadoDoMomento(m: MomentoEspecial, r: ContextoTitulo['rolagens']): RolagemD100 | null {
  if (!r) return null
  switch (m) {
    case 'festa':
    case 'churrasco':
    case 'apagao':
    case 'caramelo':
      return r.evento
    case 'sinalizadores':
      return r.sub.sinalizadores
    case 'bubassauro':
      return r.sub.bubassauro
    case 'intoxicacao':
      return r.sub.intoxicacao
    case 'romario':
      return r.sub.romario
    case 'bencao':
      return r.sub.bencao
    default:
      return null
  }
}

/** Titulo de um momento especial com o dado da mesa (null = o evento nao tem titulo). */
export function tituloDoEvento(e: Evento, ctx: ContextoTitulo): TituloEvento | null {
  const t = textoDoTitulo(e, ctx)
  if (!t || !e.especial) return t
  const dado = dadoDoMomento(e.especial, ctx.rolagens)
  // Um dado que nao bate com o que aconteceu (Laboratorio da Previa forca eventos) nao aparece
  return dado && acertou(dado) ? { ...t, dado } : t
}

const pct = (f: number) => `${Math.round(f * 100)}%`

function textoDoTitulo(e: Evento, ctx: ContextoTitulo): TituloEvento | null {
  const m: MomentoEspecial | undefined = e.especial
  if (!m) return null
  const lado: Lado = e.time ?? 0
  const time = ctx.nomes[lado]
  const rival = ctx.nomes[lado === 0 ? 1 : 0]
  const F = EVENTOS_ESPECIAIS.festa_torcida
  const C = EVENTOS_ESPECIAIS.churrasco
  const A = EVENTOS_ESPECIAIS.apagao
  const K = EVENTOS_ESPECIAIS.caramelo
  switch (m) {
    case 'festa':
      return { titulo: 'Festa da Torcida', detalhe: `Mosaico e bandeirão: +${pct(F.bonus)} de força para o ${time}`, icone: 'festa', cores: OURO }
    case 'sinalizadores':
      return { titulo: 'Sinalizadores!', detalhe: `+${pct(F.sinalizadores.bonus)} de força e fumaça no campo até os ${F.sinalizadores.fumacaAte}' (sem Stats e Radar)`, icone: 'chama', cores: VERMELHO }
    case 'bubassauro':
      return { titulo: 'Efeito Flávio Bubassauro', detalhe: `Sumiu na neblina e levou o +${pct(F.bonus + F.sinalizadores.bonus)} da festa`, icone: 'fantasma', cores: VERDE }
    case 'fumaca_some':
      return { titulo: 'A fumaça baixou', detalhe: 'Stats ao Vivo e Radar de volta', icone: 'vento', cores: CELESTE }
    case 'churrasco':
      return { titulo: 'Churrasco liberado', detalhe: `${time}: +${C.moral} de moral e +${C.entrosamento} de entrosamento`, icone: 'churrasco', cores: CARAMELO }
    case 'intoxicacao': {
      const nomes = [ctx.nomeDoJogador(e.jogadorId), ctx.nomeDoJogador(e.outroId)].filter((n): n is string => !!n).join(' e ')
      return { titulo: 'Intoxicação alimentar', detalhe: `${nomes || time}: -${C.intoxicacao.energia} de energia e cansaço 50% maior`, icone: 'enjoo', cores: VERDE }
    }
    case 'romario':
      return {
        titulo: 'Modo Romário 94',
        detalhe: `${ctx.nomeDoJogador(e.jogadorId) ?? 'O centroavante'}: ${pct(1 - C.romario.lentidao)} mais lento, finalização ${C.romario.finalizacao} na área`,
        icone: 'alvo',
        cores: ROXO,
      }
    case 'apagao':
      return { titulo: 'Apagão!', detalhe: `Relógio parado (+${A.acrescimo} de acréscimo). ${time}: esfriar ou pressionar?`, icone: 'apagao', cores: { destaque: '#ffe14a', fundo: '#050505' } }
    case 'apagao_escolha':
      return ctx.escolhaApagao === 'pressionar'
        ? { titulo: 'Pressão no escuro', detalhe: `${A.pressionar.minutos} min de marcação x${A.pressionar.fator}, mas falta = ${pct(A.pressionar.vermelhoNaFalta)} de vermelho`, icone: 'pressao', cores: VERMELHO }
        : { titulo: 'Esfriar o jogo', detalhe: `${A.esfriar.minutos} min: ${rival} com ataque -${-A.esfriar.ataqueRival} e jogo travado`, icone: 'gelo', cores: CELESTE }
    case 'luz_volta':
      return { titulo: 'A luz voltou', detalhe: 'Refletores acesos: jogo normal de novo', icone: 'luz', cores: OURO }
    case 'caramelo':
      return { titulo: 'Cachorro em campo!', detalhe: `Contra-ataque do ${rival} anulado, ${K.minutos} min sem a bola rolar (o relógio segue)`, icone: 'cachorro', cores: CARAMELO }
    case 'bencao':
      return { titulo: 'Bênção do Caramelo', detalhe: `Xixi na trave do ${time}: as ${K.bencao.defesas} próximas bolas do ${rival} que iam entrar batem na trave`, icone: 'bencao', cores: BENCAO }
    case 'caramelo_sai':
      return { titulo: 'O caramelo saiu', detalhe: 'O gandula levou no colo: bola ao chão', icone: 'pegadas', cores: CARAMELO }
    case 'bencao_trave': {
      // O evento da trave e do time que chutou; a Bencao e do outro
      const restam = e.bencaoRestante ?? 0
      const fim = restam === 0 ? 'Foi a última: a Bênção acabou' : `Ainda ${restam === 1 ? 'resta 1 bola salva' : `restam ${restam} bolas salvas`}`
      return { titulo: 'Salvo pela Bênção!', detalhe: `Bola do ${time} na trave abençoada. ${fim}`, icone: 'bencao', cores: BENCAO }
    }
  }
}
