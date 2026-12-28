// Aba "Stats & Zonas" do painel ao lado do campo (desenho aprovado pelo dono em 2026-12-28): os numeros do
// jogo lado a lado com barras e o Raio-X (corredores, funil, duelos, origem do perigo e goleiro). Todos os
// numeros vem do motor (Estatisticas), contados sem mexer no resultado.
import type { ReactNode } from 'react'
import type { Estatisticas, Tentativas } from '../../lib/motor/tipos'

interface Props {
  stats: [Estatisticas, Estatisticas]
  siglas: [string, string]
  /** Cores principais dos dois times (as barras e as siglas). */
  cores: [string, string]
  /** Gols de cada time (para os gols evitados pelo goleiro). */
  placar: [number, number]
}

const pct = (t: Tentativas) => (t.tentativas > 0 ? Math.round((t.acertos / t.tentativas) * 100) : 0)
const duelo = (t: Tentativas) => `${t.acertos}/${t.tentativas}${t.tentativas > 0 ? ` (${pct(t)}%)` : ''}`
const dec = (v: number) => v.toFixed(2)

function Barra({ a, b, cores }: { a: number; b: number; cores: [string, string] }) {
  const total = a + b
  const pa = total > 0 ? (a / total) * 100 : 50
  return (
    <div className="flex h-1.5 w-full border border-sombra" aria-hidden>
      <div style={{ width: `${pa}%`, background: cores[0] }} />
      <div style={{ width: `${100 - pa}%`, background: cores[1] }} />
    </div>
  )
}

function Linha({ rotulo, a, b, pa, pb, cores }: { rotulo: string; a: string; b: string; pa: number; pb: number; cores: [string, string] }) {
  return (
    <li className="py-1">
      <div className="flex items-baseline justify-between gap-1 font-texto text-[13px]">
        <span className="font-extrabold">{a}</span>
        <span className="text-center text-[12px] text-apagado">{rotulo}</span>
        <span className="text-right font-extrabold">{b}</span>
      </div>
      <Barra a={pa} b={pb} cores={cores} />
    </li>
  )
}

function Bloco({ titulo, dica, children }: { titulo: string; dica: string; children: ReactNode }) {
  return (
    <section className="mt-3 border-t-2 border-dashed border-borda pt-2" aria-label={titulo}>
      <h3 className="titulo-pixel text-[19px] text-ouro">{titulo}</h3>
      <p className="mb-1 font-texto text-[11px] text-apagado">{dica}</p>
      <ul>{children}</ul>
    </section>
  )
}

export function StatsZonas({ stats, siglas, cores, placar }: Props) {
  const [s0, s1] = stats
  const posse = s0.posseMinutos + s1.posseMinutos
  const posse0 = posse > 0 ? Math.round((s0.posseMinutos / posse) * 100) : 50
  const L = (rotulo: string, a: number, b: number, fmt: (v: number) => string = String) => (
    <Linha key={rotulo} rotulo={rotulo} a={fmt(a)} b={fmt(b)} pa={a} pb={b} cores={cores} />
  )
  const D = (rotulo: string, a: Tentativas, b: Tentativas) => <Linha key={rotulo} rotulo={rotulo} a={duelo(a)} b={duelo(b)} pa={a.acertos} pb={b.acertos} cores={cores} />
  // Gols evitados: chance de gol dos chutes no alvo que o goleiro sofreu menos os gols que entraram
  const evitados = (sofrido: number, gols: number) => sofrido - gols
  const sinal = (v: number) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}`
  const ev0 = evitados(s0.psxgSofrido, placar[1])
  const ev1 = evitados(s1.psxgSofrido, placar[0])
  const NOMES_CORREDOR = ['Esquerda', 'Centro', 'Direita'] as const
  return (
    <div aria-label="Stats e Zonas">
      <div className="flex justify-between font-texto text-[13px] font-extrabold">
        {/* Quadradinho na cor do time: a sigla fica na cor do texto (camisa branca nao some no papel) */}
        <span className="flex items-center gap-1">
          <i className="inline-block size-3 border border-sombra" style={{ background: cores[0] }} aria-hidden />
          {siglas[0]}
        </span>
        <span className="flex items-center gap-1">
          {siglas[1]}
          <i className="inline-block size-3 border border-sombra" style={{ background: cores[1] }} aria-hidden />
        </span>
      </div>
      <ul>
        <Linha rotulo="Posse" a={`${posse0}%`} b={`${100 - posse0}%`} pa={posse0} pb={100 - posse0} cores={cores} />
        {L('xG (gols esperados)', s0.xg, s1.xg, dec)}
        {L('Finalizações', s0.finalizacoes, s1.finalizacoes)}
        {L('No alvo', s0.noAlvo, s1.noAlvo)}
        {L('Grandes chances', s0.grandesChances, s1.grandesChances)}
        {L('Defesas do goleiro', s0.defesas, s1.defesas)}
        {L('Escanteios', s0.escanteios, s1.escanteios)}
        {L('Faltas', s0.faltas, s1.faltas)}
        {L('Impedimentos', s0.impedimentos, s1.impedimentos)}
        {L('Amarelos', s0.amarelos, s1.amarelos)}
        {L('Vermelhos', s0.vermelhos, s1.vermelhos)}
      </ul>
      <Bloco titulo="Ataque por corredor" dica="Jogadas que passaram do meio / tentadas em cada lado do time, e o xG que saiu dali">
        {NOMES_CORREDOR.map((nome, i) => (
          <Linha key={nome} rotulo={nome} a={`${duelo(s0.corredores[i])} • ${dec(s0.corredores[i].xg)}`} b={`${duelo(s1.corredores[i])} • ${dec(s1.corredores[i].xg)}`} pa={s0.corredores[i].acertos} pb={s1.corredores[i].acertos} cores={cores} />
        ))}
      </Bloco>
      <Bloco titulo="Funil da construção" dica="Quantas jogadas passaram de cada fase (os duelos do motor)">
        {D('Saída de bola', s0.funil.saida, s1.funil.saida)}
        {D('Meio-campo', s0.funil.meio, s1.funil.meio)}
        {D('Criação (virou chute)', s0.funil.criacao, s1.funil.criacao)}
        {D('Contra-ataques', s0.funil.contra, s1.funil.contra)}
      </Bloco>
      <Bloco titulo="Duelos" dica="Certos / tentados">
        {D('Dribles 1x1', s0.dribles, s1.dribles)}
        {D('Passes enfiados', s0.enfiadas, s1.enfiadas)}
        {D('Cruzamentos (viraram cabeceio)', s0.cruzamentos, s1.cruzamentos)}
        {L('Desarmes', s0.desarmes, s1.desarmes)}
      </Bloco>
      <Bloco titulo="Perigo e goleiro" dica="De onde saiu o xG, bolas perdidas perto do próprio gol e o que o goleiro salvou">
        {L('xG jogada trabalhada', s0.xgOrigem.posicional, s1.xgOrigem.posicional, dec)}
        {L('xG contra-ataque', s0.xgOrigem.transicao, s1.xgOrigem.transicao, dec)}
        {L('xG bola parada', s0.xgOrigem.bolaParada, s1.xgOrigem.bolaParada, dec)}
        {L('Perdas perigosas', s0.perdasPerigosas, s1.perdasPerigosas)}
        {L('Bolas nas costas da defesa', s0.infiltracoes, s1.infiltracoes)}
        <Linha rotulo="Gols evitados pelo goleiro" a={sinal(ev0)} b={sinal(ev1)} pa={Math.max(0, ev0)} pb={Math.max(0, ev1)} cores={cores} />
      </Bloco>
    </div>
  )
}
