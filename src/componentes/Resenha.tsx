// Resenha ao vivo (botao flutuante, paleta de reacoes e frases, baloes dos amigos) e o Plantao da rodada.
// Regras em lib/resenha.ts e contexto/useMesa.ts. Os baloes sao de papel (o mesmo nos dois modos) e nao
// recebem clique; a paleta fecha no Esc ou clicando fora.
import { MessageCircle, Radio, Volume2, VolumeX, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { NoticiaDoPlantao, ResenhaNaTela } from '../contexto/useMesa'
import { ESPERA_RESENHA_MS, FRASES, REACOES, type ReacaoId } from '../lib/resenha'
import { PALETA_RESENHA, SPRITES_RESENHA } from '../lib/spritesResenha'
import { EscudoPixel } from './EscudoPixel'

export function SpriteResenha({ id, tamanho = 36 }: { id: ReacaoId; tamanho?: number }) {
  const linhas = SPRITES_RESENHA[id]
  return (
    <svg viewBox="0 0 12 12" width={tamanho} height={tamanho} shapeRendering="crispEdges" aria-hidden>
      {linhas.flatMap((linha, y) =>
        [...linha].map((c, x) => (c === '.' ? null : <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={PALETA_RESENHA[c]} />)),
      )}
    </svg>
  )
}

const NOME_REACAO = new Map(REACOES.map((r) => [r.id, r.nome]))

/** Botao flutuante da Resenha com os baloes por cima. `className` posiciona (fixed) na tela. */
export function ResenhaDaMesa({ resenha, className = 'bottom-24 right-4', compacto = false }: { resenha: ResenhaNaTela; className?: string; compacto?: boolean }) {
  const [aberta, setAberta] = useState(false)
  const caixa = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!aberta) return
    const fora = (e: PointerEvent) => {
      if (caixa.current && !caixa.current.contains(e.target as Node)) setAberta(false)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAberta(false)
    }
    document.addEventListener('pointerdown', fora)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', fora)
      document.removeEventListener('keydown', esc)
    }
  }, [aberta])
  if (!resenha.podeMandar) return null
  return (
    <div ref={caixa} className={`pointer-events-none fixed z-30 flex max-w-[calc(100vw-2rem)] flex-col items-end gap-2 ${className}`}>
      <ul className="pointer-events-none flex flex-col items-end gap-1.5" aria-live="polite" aria-label="Resenha dos técnicos">
        {resenha.baloes.map((b) => (
          <li
            key={b.chave}
            className={`balao-resenha flex max-w-[260px] items-center gap-1.5 border-4 bg-papel px-2 py-1 text-tinta shadow-[3px_3px_0_#000] ${b.meu ? 'border-gramado' : 'border-sombra'}`}
          >
            <EscudoPixel escudo={b.clube.escudo} escala={1} titulo={b.clube.nome} />
            <span className="titulo-pixel text-[18px] leading-none">{b.meu ? 'Você' : b.clube.sigla}</span>
            {b.conteudo.tipo === 'reacao' ? (
              <span className="flex items-center gap-1">
                <SpriteResenha id={b.conteudo.id} tamanho={30} />
                <span className="sr-only">{NOME_REACAO.get(b.conteudo.id)}</span>
              </span>
            ) : (
              <span className="font-texto text-[14px] font-extrabold leading-tight">{b.conteudo.texto}</span>
            )}
          </li>
        ))}
      </ul>
      {aberta && (
        <div className="caixa-rpg entrar-pixel pointer-events-auto w-[300px] max-w-full space-y-2 !p-2" role="dialog" aria-label="Mandar resenha">
          <div className="flex items-center gap-2">
            <p className="titulo-pixel flex-1 text-[20px] text-ouro">Resenha da mesa</p>
            <button
              type="button"
              className="botao-pixel fantasma !px-2 !py-1 !text-[11px]"
              aria-pressed={resenha.mudo}
              title={resenha.mudo ? 'Os balões dos amigos estão escondidos' : 'Esconder os balões dos amigos'}
              onClick={resenha.alternarMudo}
            >
              {resenha.mudo ? <VolumeX size={12} strokeWidth={3} /> : <Volume2 size={12} strokeWidth={3} />} {resenha.mudo ? 'Silenciada' : 'Silenciar'}
            </button>
            <button type="button" className="botao-pixel fantasma !px-1.5 !py-1" aria-label="Fechar a resenha" onClick={() => setAberta(false)}>
              <X size={12} strokeWidth={3} />
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1" role="group" aria-label="Reações">
            {REACOES.map((r) => (
              <button
                key={r.id}
                type="button"
                className="grid place-items-center border-4 border-sombra bg-papel p-1 transition hover:-translate-y-0.5 disabled:cursor-wait disabled:hover:translate-y-0"
                title={r.nome}
                aria-label={r.nome}
                disabled={resenha.esperando}
                onClick={() => resenha.mandar({ tipo: 'reacao', id: r.id })}
              >
                <SpriteResenha id={r.id} tamanho={32} />
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Frases">
            {FRASES.map((f) => (
              <button key={f.id} type="button" className="chip-pixel !text-[12px] disabled:cursor-wait" disabled={resenha.esperando} onClick={() => resenha.mandar({ tipo: 'frase', id: f.id })}>
                {f.texto}
              </button>
            ))}
          </div>
          {resenha.esperando ? (
            // Recarga: a barra esvazia em ESPERA_RESENHA_MS (as figurinhas ficam com a cor viva)
            <div className="flex items-center gap-2" aria-live="polite">
              <span className="font-texto text-[11px] font-bold text-apagado">Recarregando...</span>
              <span className="h-2 flex-1 border-2 border-sombra bg-noite-2">
                <span className="titulo-evento-tempo block h-full bg-ouro-vivo" style={{ animationDuration: `${ESPERA_RESENHA_MS}ms` }} />
              </span>
            </div>
          ) : (
            <p className="font-texto text-[11px] text-apagado">Os amigos da liga veem na hora, em qualquer tela do jogo.</p>
          )}
        </div>
      )}
      <button
        type="button"
        className={`botao-pixel azul pointer-events-auto !px-3 !py-2 ${resenha.mudo ? 'opacity-80' : ''}`}
        aria-expanded={aberta}
        aria-label="Resenha: mandar reação ou frase para os amigos"
        onClick={() => setAberta((a) => !a)}
      >
        <MessageCircle size={16} strokeWidth={3} aria-hidden /> {!compacto && 'Resenha'}
        {resenha.mudo && <VolumeX size={12} strokeWidth={3} aria-hidden />}
      </button>
    </div>
  )
}

/** Faixa do Plantao da rodada (nao recebe clique): no alto da Sede; no jogo, no rodape como tarja de TV, longe do placar. */
export function PlantaoNaTela({ noticia, posicao = 'topo' }: { noticia: NoticiaDoPlantao | null; posicao?: 'topo' | 'rodape' }) {
  if (!noticia) return null
  return (
    <div className={`pointer-events-none fixed inset-x-0 z-40 flex justify-center px-2 ${posicao === 'topo' ? 'top-2' : 'bottom-16'}`} role="status" aria-live="polite">
      <div key={noticia.chave} className="titulo-evento flex max-w-[94%] items-stretch border-4 border-[#0b0b0b] bg-[#2e0d08] shadow-[4px_4px_0_#000]">
        <div className="flex items-center gap-1 bg-[#ff7a5c] px-2 text-[#2e0d08]">
          <Radio size={18} strokeWidth={3} aria-hidden />
          <span className="titulo-pixel text-[20px] uppercase leading-none">{noticia.titulo}</span>
        </div>
        <p className="border-l-4 border-[#0b0b0b] px-2 py-1 font-texto text-[14px] font-extrabold text-white sm:text-[16px]">{noticia.texto}</p>
      </div>
    </div>
  )
}
