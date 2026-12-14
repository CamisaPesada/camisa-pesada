// NPC Tutor "Velho Cartola": diretor de futebol em pixel art no canto inferior esquerdo.
// Aparece na PRIMEIRA abertura de cada tela com balao de no maximo 2 linhas.
import { useEffect, useMemo, useState } from 'react'
import { DICAS, type TelaDica } from '../contexto/dicas'
import { useJogo } from '../contexto/JogoContexto'
import { hexParaRgb } from '../lib/paleta'
import { som } from '../lib/som'
import { CanvasPixel } from './CanvasPixel'

const CORES_RETRATO: Record<string, string> = {
  k: '#101018', // contorno
  h: '#6a4020', // chapeu
  r: '#b01818', // fita do chapeu
  s: '#e8c898', // pele
  n: '#c89070', // nariz
  w: '#f4f4f4', // bigode e cabelo branco
  e: '#101018', // olhos
  b: '#101848', // paleto
  c: '#f4f4f4', // camisa
  t: '#b01818', // gravata
}

const linha = (margem: number, miolo: string) => '.'.repeat(margem) + 'k' + miolo + 'k' + '.'.repeat(margem)

function montarRetrato(olhosFechados: boolean): string[] {
  const olhos = olhosFechados ? 'ssssssssss' : 'ssessssess'
  return [
    '........kkkkkkkk........',
    linha(7, 'hhhhhhhh'),
    linha(6, 'hhhhhhhhhh'),
    linha(6, 'hhhhhhhhhh'),
    linha(6, 'rrrrrrrrrr'),
    linha(3, 'hhhhhhhhhhhhhhhh'),
    '....kkkkkkkkkkkkkkkk....',
    linha(6, 'wwssssssww'),
    linha(6, 'swwwsswwws'),
    linha(6, olhos),
    linha(6, 'ssssnnssss'),
    linha(6, 'swwwwwwwws'),
    linha(6, 'sswwkkwwss'),
    linha(7, 'ssssssss'),
    linha(8, 'ssssss'),
    linha(3, 'bbbbbcwttwcbbbbb'),
    linha(2, 'bbbbbbcwttwcbbbbbb'),
    linha(1, 'bbbbbbbbcttcbbbbbbbb'),
    linha(1, 'bbbbbbbbbttbbbbbbbbb'),
    linha(1, 'bbbbbbbbbttbbbbbbbbb'),
    linha(1, 'bbbbbbbbbttbbbbbbbbb'),
    linha(1, 'bbbbbbbbbbbbbbbbbbbb'),
    linha(1, 'bbbbbbbbbbbbbbbbbbbb'),
    linha(1, 'bbbbbbbbbbbbbbbbbbbb'),
  ]
}

function retratoParaRgba(linhas: string[]): Uint8ClampedArray<ArrayBuffer> {
  const dados = new Uint8ClampedArray(new ArrayBuffer(24 * 24 * 4))
  linhas.forEach((l, y) => {
    for (let x = 0; x < 24; x++) {
      const cor = CORES_RETRATO[l[x] ?? '.']
      if (!cor) continue
      const [r, g, b] = hexParaRgb(cor)
      const i = (y * 24 + x) * 4
      dados[i] = r
      dados[i + 1] = g
      dados[i + 2] = b
      dados[i + 3] = 255
    }
  })
  return dados
}

export function RetratoCartola({ escala = 3 }: { escala?: number }) {
  const [piscando, setPiscando] = useState(false)
  const abertos = useMemo(() => retratoParaRgba(montarRetrato(false)), [])
  const fechados = useMemo(() => retratoParaRgba(montarRetrato(true)), [])
  useEffect(() => {
    const id = setInterval(() => {
      setPiscando(true)
      setTimeout(() => setPiscando(false), 160)
    }, 3200)
    return () => clearInterval(id)
  }, [])
  return <CanvasPixel largura={24} altura={24} pixels={piscando ? fechados : abertos} escala={escala} titulo="Velho Cartola" />
}

export function VelhoCartola({ tela }: { tela: TelaDica }) {
  const { dicasAtivas, dicaJaVista, marcarDicaVista, dispensarDicas } = useJogo()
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
    <aside className="entrar-pixel fixed bottom-3 left-3 z-40 flex max-w-[calc(100vw-24px)] items-end gap-2" aria-label="Dica do Velho Cartola">
      <div className="flutuar-pixel hidden border-4 border-sombra bg-celeste p-1 shadow-[4px_4px_0_#05060d] sm:block">
        <RetratoCartola escala={3} />
      </div>
      <div className="flutuar-pixel border-4 border-sombra bg-celeste p-1 shadow-[4px_4px_0_#05060d] sm:hidden">
        <RetratoCartola escala={2} />
      </div>
      <div className="caixa-papel relative mb-2 max-w-[620px] px-3 py-2 sm:px-4 sm:py-3">
        <p className="titulo-pixel mb-2 !text-[8px] !text-perigo-escuro ![text-shadow:none]">VELHO CARTOLA</p>
        <p className="font-pixel text-[14px] leading-snug">
          {linha1}
          <br />
          {linha2}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="botao-pixel verde" onClick={() => marcarDicaVista(tela)}>
            Entendi
          </button>
          <button type="button" className="botao-pixel fantasma" onClick={dispensarDicas}>
            Dispensar Dicas
          </button>
        </div>
      </div>
    </aside>
    </>
  )
}
