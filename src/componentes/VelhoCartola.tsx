// NPC Tutor "Velho Cartola": diretor de futebol em pixel art no canto inferior esquerdo.
// Aparece na PRIMEIRA abertura de cada tela com balao de no maximo 2 linhas.
import { useEffect, useMemo, useState } from 'react'
import { DICAS, type TelaDica } from '../contexto/dicas'
import { useJogo } from '../contexto/JogoContexto'
import { hexParaRgb } from '../lib/paleta'
import { som } from '../lib/som'
import { CanvasPixel } from './CanvasPixel'

// Retrato 48x48 desenhado por primitivas (padrao "16-bit caprichado")
const TAM = 48
const COR = {
  contorno: '#101018',
  cartola: '#2b2230',
  cartolaLuz: '#4a3f58',
  cartolaSombra: '#17121c',
  fita: '#b01818',
  fitaLuz: '#e83838',
  pele: '#e8c898',
  peleLuz: '#f6e0bc',
  peleSombra: '#c89a70',
  peleFunda: '#a87650',
  bochecha: '#e89080',
  branco: '#f4f4f4',
  cinzaClaro: '#c8c8d0',
  cinza: '#7f7f8a',
  olho: '#101848',
  boca: '#6a1028',
  paleto: '#1c2a6a',
  paletoLuz: '#3048a0',
  paletoSombra: '#101848',
  gravata: '#b01818',
  gravataSombra: '#6a1028',
  lenco: '#f8d030',
  lencoSombra: '#c89028',
} as const

function desenharCartola(olhosFechados: boolean): Uint8ClampedArray<ArrayBuffer> {
  const grade: Array<string | null> = new Array(TAM * TAM).fill(null)
  const px = (x: number, y: number, cor: string) => {
    if (x >= 0 && y >= 0 && x < TAM && y < TAM) grade[y * TAM + x] = cor
  }
  const ret = (x0: number, y0: number, x1: number, y1: number, cor: string) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) px(x, y, cor)
  }
  const elipse = (cx: number, cy: number, rx: number, ry: number, cor: (x: number, y: number) => string | null) => {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) {
          const c = cor(x, y)
          if (c) px(x, y, c)
        }
      }
    }
  }

  // Paleto (ombros em trapezio) com lapelas
  for (let y = 37; y < TAM; y++) {
    const meia = 13 + Math.min(7, (y - 37) * 1.4)
    for (let x = Math.round(24 - meia); x < Math.round(24 + meia); x++) {
      const cor = x < 15 ? COR.paletoLuz : x > 33 ? COR.paletoSombra : COR.paleto
      px(x, y, cor)
    }
  }
  // Camisa branca em V + gravata
  for (let y = 35; y <= 45; y++) {
    const meia = Math.max(0, 5 - (y - 35) * 0.5)
    for (let x = Math.round(24 - meia); x < Math.round(24 + meia); x++) px(x, y, x >= 26 ? COR.cinzaClaro : COR.branco)
    // lapelas: borda escura do V
    px(Math.round(24 - meia) - 1, y, COR.paletoSombra)
    px(Math.round(24 + meia), y, COR.paletoSombra)
    px(Math.round(24 - meia) - 2, y, COR.paletoLuz)
  }
  ret(22, 36, 25, 37, COR.gravata)
  px(25, 37, COR.gravataSombra)
  for (let y = 38; y <= 47; y++) {
    const meia = y < 44 ? 1 + (y - 38) * 0.25 : 2.5
    for (let x = Math.round(24 - meia); x < Math.round(24 + meia); x++) px(x, y, x >= 24 ? COR.gravataSombra : COR.gravata)
  }
  // Lenco dourado no bolso
  ret(32, 41, 35, 41, COR.lenco)
  px(33, 40, COR.lenco)
  px(35, 40, COR.lencoSombra)
  ret(31, 42, 36, 42, COR.paletoSombra)
  // botao
  px(21, 45, COR.lencoSombra)

  // Pescoco
  ret(20, 32, 27, 36, COR.peleSombra)
  ret(20, 35, 21, 36, COR.peleFunda)

  // Orelhas
  elipse(14.5, 26, 2, 3, (x) => (x <= 13 ? COR.peleSombra : COR.pele))
  elipse(33.5, 26, 2, 3, (x) => (x >= 34 ? COR.peleFunda : COR.peleSombra))
  px(14, 26, COR.peleFunda)
  px(33, 26, COR.peleFunda)

  // Rosto com luz pela esquerda
  elipse(24, 26, 9.6, 9.4, (x, y) => {
    if (y <= 19) return COR.peleSombra // sombra da aba
    if (x >= 30) return COR.peleSombra
    if (x <= 17 && y >= 21 && y <= 26) return COR.peleLuz
    return COR.pele
  })
  // Costeletas brancas
  ret(14, 19, 16, 25, COR.branco)
  ret(31, 19, 33, 25, COR.cinzaClaro)
  px(16, 25, COR.pele)
  px(31, 25, COR.peleSombra)
  // Sobrancelhas grossas
  ret(17, 21, 21, 21, COR.branco)
  ret(18, 20, 20, 20, COR.branco)
  ret(26, 21, 30, 21, COR.cinzaClaro)
  ret(27, 20, 29, 20, COR.cinzaClaro)
  // Olhos
  if (olhosFechados) {
    ret(18, 24, 21, 24, COR.olho)
    ret(26, 24, 29, 24, COR.olho)
  } else {
    ret(18, 23, 21, 24, COR.branco)
    ret(26, 23, 29, 24, COR.branco)
    ret(19, 23, 20, 24, COR.olho)
    ret(27, 23, 28, 24, COR.olho)
    px(19, 23, COR.branco)
    px(27, 23, COR.branco)
    ret(18, 25, 21, 25, COR.peleSombra) // olheiras de quem viu muito futebol
    ret(26, 25, 29, 25, COR.peleSombra)
  }
  // Nariz
  ret(23, 23, 24, 27, COR.peleSombra)
  ret(22, 27, 26, 28, COR.peleSombra)
  px(23, 24, COR.peleLuz)
  px(22, 28, COR.peleFunda)
  px(26, 28, COR.peleFunda)
  ret(25, 24, 25, 27, COR.peleFunda)
  // Bochechas coradas
  ret(16, 27, 18, 28, COR.bochecha)
  ret(30, 27, 31, 28, COR.bochecha)
  // Bigodao branco com pontas enroladas
  for (let x = 15; x <= 33; x++) {
    const d = Math.abs(x + 0.5 - 24)
    const topo = d < 3 ? 29 : 30
    const base = d < 6 ? 32 : d < 8 ? 31 : 30
    for (let y = topo; y <= base; y++) px(x, y, y === base || x >= 28 ? COR.cinzaClaro : COR.branco)
  }
  px(14, 29, COR.branco)
  px(13, 28, COR.branco)
  px(34, 29, COR.cinzaClaro)
  px(35, 28, COR.cinzaClaro)
  px(24, 29, COR.peleSombra)
  // Boca com sorriso discreto
  ret(21, 33, 26, 33, COR.boca)
  px(20, 32, COR.boca)
  px(27, 32, COR.boca)
  ret(22, 34, 25, 34, COR.peleSombra)

  // Cartola: copa, fita e aba
  for (let y = 1; y <= 15; y++) {
    const meia = y <= 2 ? 9 : 8.5
    for (let x = Math.round(24 - meia); x < Math.round(24 + meia); x++) {
      let cor: string = COR.cartola
      if (x === 17 && y >= 3) cor = COR.cartolaLuz
      else if (x === 18 && y >= 4 && y <= 10) cor = COR.cartolaLuz
      else if (x >= 29) cor = COR.cartolaSombra
      if (y === 1) cor = COR.cartolaLuz
      px(x, y, cor)
    }
  }
  ret(16, 12, 31, 14, COR.fita)
  ret(16, 12, 31, 12, COR.fitaLuz)
  ret(29, 13, 31, 14, COR.gravataSombra)
  for (let y = 16; y <= 18; y++) {
    const meia = y === 17 ? 15.5 : 14.5
    for (let x = Math.round(24 - meia); x < Math.round(24 + meia); x++) {
      px(x, y, y === 16 ? COR.cartolaLuz : y === 18 ? COR.cartolaSombra : COR.cartola)
    }
  }
  px(8, 16, COR.cartolaLuz)
  px(39, 16, COR.cartola)

  // Contorno escuro externo
  const final = [...grade]
  for (let y = 0; y < TAM; y++) {
    for (let x = 0; x < TAM; x++) {
      if (grade[y * TAM + x]) continue
      const vizinho = [
        [x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1],
      ].some(([vx, vy]) => vx >= 0 && vy >= 0 && vx < TAM && vy < TAM && grade[vy * TAM + vx])
      if (vizinho) final[y * TAM + x] = COR.contorno
    }
  }
  const dados = new Uint8ClampedArray(new ArrayBuffer(TAM * TAM * 4))
  final.forEach((cor, i) => {
    if (!cor) return
    const [r, g, b] = hexParaRgb(cor)
    dados[i * 4] = r
    dados[i * 4 + 1] = g
    dados[i * 4 + 2] = b
    dados[i * 4 + 3] = 255
  })
  return dados
}

export function RetratoCartola({ escala = 2 }: { escala?: number }) {
  const [piscando, setPiscando] = useState(false)
  const abertos = useMemo(() => desenharCartola(false), [])
  const fechados = useMemo(() => desenharCartola(true), [])
  useEffect(() => {
    const id = setInterval(() => {
      setPiscando(true)
      setTimeout(() => setPiscando(false), 160)
    }, 3200)
    return () => clearInterval(id)
  }, [])
  return <CanvasPixel largura={TAM} altura={TAM} pixels={piscando ? fechados : abertos} escala={escala} titulo="Velho Cartola" />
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
        <RetratoCartola escala={2} />
      </div>
      <div className="flutuar-pixel border-4 border-sombra bg-celeste p-1 shadow-[4px_4px_0_#05060d] sm:hidden">
        <RetratoCartola escala={1} />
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
