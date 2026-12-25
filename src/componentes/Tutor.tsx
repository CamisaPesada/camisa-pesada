// NPC Tutor "Eurico Melamba": cartola das antigas em pixel art no canto inferior esquerdo,
// com o charuto aceso soltando fumaca. Aparece na PRIMEIRA abertura de cada tela com
// balao de no maximo 2 linhas (Secao 6 do CLAUDE.md).
import { useEffect, useMemo, useState } from 'react'
import { DICAS, NOME_TUTOR, type TelaDica } from '../contexto/dicas'
import { useJogo } from '../contexto/useJogo'
import { QUADROS_FUMACA, TAMANHO_RETRATO, desenharEurico } from '../lib/retratoTutor'
import { som } from '../lib/som'
import { CanvasPixel } from './CanvasPixel'

const MS_FUMACA = 220
const MS_PISCADA = 3200

function prefereMenosMovimento(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
}

export function RetratoTutor({ escala = 2 }: { escala?: number }) {
  const [piscando, setPiscando] = useState(false)
  const [quadro, setQuadro] = useState(0)
  // Todos os quadros sao desenhados uma unica vez (olhos abertos/fechados x fumaca)
  const quadros = useMemo(
    () => ({
      abertos: Array.from({ length: QUADROS_FUMACA }, (_, q) => desenharEurico(false, q)),
      fechados: Array.from({ length: QUADROS_FUMACA }, (_, q) => desenharEurico(true, q)),
    }),
    [],
  )

  useEffect(() => {
    if (prefereMenosMovimento()) return
    let fechar: ReturnType<typeof setTimeout> | undefined
    const piscar = setInterval(() => {
      setPiscando(true)
      fechar = setTimeout(() => setPiscando(false), 160)
    }, MS_PISCADA)
    const fumaca = setInterval(() => setQuadro((q) => (q + 1) % QUADROS_FUMACA), MS_FUMACA)
    return () => {
      clearInterval(piscar)
      clearInterval(fumaca)
      if (fechar) clearTimeout(fechar)
    }
  }, [])

  const pixels = (piscando ? quadros.fechados : quadros.abertos)[quadro]
  return <CanvasPixel largura={TAMANHO_RETRATO} altura={TAMANHO_RETRATO} pixels={pixels} escala={escala} titulo={NOME_TUTOR} />
}

export function Tutor({ tela }: { tela: TelaDica }) {
  const { dicasAtivas, dicaJaVista, marcarDicaVista, dispensarDicas, avisar } = useJogo()
  const visivel = dicasAtivas && !dicaJaVista(tela)

  useEffect(() => {
    if (visivel) som.dica()
  }, [visivel, tela])

  if (!visivel) return null
  const [linha1, linha2] = DICAS[tela]
  return (
    <>
      {/* Espacador no fluxo: o conteudo da tela sempre consegue rolar para cima do balao */}
      <div aria-hidden="true" className="h-56 sm:h-44" />
      <aside className="entrar-pixel fixed bottom-3 left-3 z-40 flex max-w-[calc(100vw-24px)] items-end gap-2" aria-label={`Dica do ${NOME_TUTOR}`}>
        <div className="flutuar-pixel hidden border-4 border-sombra bg-celeste-vivo p-1 shadow-[4px_4px_0_var(--sombra)] sm:block">
          <RetratoTutor escala={2} />
        </div>
        <div className="flutuar-pixel border-4 border-sombra bg-celeste-vivo p-1 shadow-[4px_4px_0_var(--sombra)] sm:hidden">
          <RetratoTutor escala={1} />
        </div>
        <div className="caixa-papel relative mb-2 max-w-[620px] px-3 py-2 sm:px-4 sm:py-3">
          <p className="titulo-pixel mb-2 !text-[20px] !text-perigo-escuro">{NOME_TUTOR.toUpperCase()}</p>
          <p className="font-texto text-[14px] leading-snug">
            {linha1}
            <br />
            {linha2}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <button type="button" className="botao-pixel verde" onClick={() => marcarDicaVista(tela)}>
              Entendi
            </button>
            {/* Caixinha de dispensar (pedido do dono em 2026-12-25): some de vez neste navegador; volta pelo Manual */}
            <label className="flex cursor-pointer items-center gap-2 font-texto text-[13px] font-bold">
              <input
                type="checkbox"
                className="h-5 w-5 shrink-0 cursor-pointer accent-ouro-vivo"
                onChange={(e) => {
                  if (!e.target.checked) return
                  dispensarDicas()
                  avisar('O Eurico foi descansar. Para chamar de volta: botão ? (Manual do Cartola), aba do Eurico.')
                }}
              />
              Não mostrar mais o Eurico
            </label>
          </div>
        </div>
      </aside>
    </>
  )
}
