// Passo 5 da Forja: Bancada do Artista. Grade 32x32 ampliada para retocar o escudo pixel a pixel
// (pincel, balde, borracha, conta-gotas, espelho, desfazer/refazer). Os retoques ficam numa camada
// separada (lib/editorEscudo): "Apagar meus retoques" volta ao escudo montado nos passos anteriores.
import { Brush, Eraser, FlipHorizontal2, PaintBucket, Pipette, Redo2, Trash2, Undo2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { CanvasPixel } from '../../componentes/CanvasPixel'
import {
  baldeDeTinta,
  comporEscudo,
  contaGotas,
  desfazer,
  iniciarHistorico,
  pintarLinha,
  pintarPixel,
  refazer,
  registrar,
  RETOQUES_VAZIOS,
  temRetoques,
  type CorPincel,
  type Historico,
  type Retoques,
} from '../../lib/editorEscudo'
import { escudoParaRgba, TAMANHO_ESCUDO } from '../../lib/escudo'
import { som } from '../../lib/som'
import type { Escudo } from '../../tipos/dominio'
import { SeletorCor } from './PecasForja'

type Ferramenta = 'pincel' | 'balde' | 'borracha' | 'gotas'

const FERRAMENTAS: ReadonlyArray<{ id: Ferramenta; nome: string; Icone: typeof Brush; dica: string }> = [
  { id: 'pincel', nome: 'Pincel', Icone: Brush, dica: 'Pinta pixel a pixel (arraste para fazer linhas).' },
  { id: 'balde', nome: 'Balde', Icone: PaintBucket, dica: 'Pinta toda a área da mesma cor.' },
  { id: 'borracha', nome: 'Borracha', Icone: Eraser, dica: 'Deixa o pixel transparente.' },
  { id: 'gotas', nome: 'Conta-gotas', Icone: Pipette, dica: 'Pega a cor de um pixel do escudo.' },
]

const N = TAMANHO_ESCUDO
/** Xadrez que mostra os pixels transparentes so dentro da bancada (desenho de canvas). */
const XADREZ: ReadonlyArray<readonly [number, number, number]> = [
  [236, 236, 236],
  [206, 206, 206],
]

function pixelsDaBancada(escudo: Escudo): Uint8ClampedArray<ArrayBuffer> {
  const rgba = escudoParaRgba(escudo)
  for (let i = 0; i < N * N; i++) {
    if (rgba[i * 4 + 3] !== 0) continue
    const [r, g, b] = XADREZ[((i % N) + Math.floor(i / N)) % 2]
    rgba.set([r, g, b, 255], i * 4)
  }
  return rgba
}

interface Props {
  /** Escudo montado nos passos 2 a 4 (sem retoques). */
  base: Escudo
  retoques: Retoques
  corInicial: number
  aoMudar: (retoques: Retoques) => void
}

export function BancadaArtista({ base, retoques, corInicial, aoMudar }: Props) {
  const [historico, setHistorico] = useState<Historico>(() => iniciarHistorico(retoques))
  // Traco em andamento (pincel/borracha arrastando): vira 1 passo de desfazer ao soltar
  const [traco, setTraco] = useState<Retoques | null>(null)
  const [ferramenta, setFerramenta] = useState<Ferramenta>('pincel')
  const [cor, setCor] = useState(corInicial)
  const [espelho, setEspelho] = useState(true)
  const ultimo = useRef<[number, number] | null>(null)

  const escudo = useMemo(() => comporEscudo(base, traco ?? historico.atual), [base, traco, historico.atual])
  const pixels = useMemo(() => pixelsDaBancada(escudo), [escudo])
  const corDoPincel: CorPincel = ferramenta === 'borracha' ? null : cor

  const aplicarHistorico = (h: Historico) => {
    setHistorico(h)
    aoMudar(h.atual)
  }
  const gravar = (novo: Retoques) => aplicarHistorico(registrar(historico, novo))

  // Ctrl+Z / Ctrl+Y (e Ctrl+Shift+Z) fora dos campos de texto
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || (e.target as HTMLElement | null)?.closest('input, textarea, select')) return
      const tecla = e.key.toLowerCase()
      const proximo = tecla === 'z' && !e.shiftKey ? desfazer(historico) : tecla === 'y' || (tecla === 'z' && e.shiftKey) ? refazer(historico) : null
      if (!proximo) return
      e.preventDefault()
      setHistorico(proximo)
      aoMudar(proximo.atual)
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [historico, aoMudar])

  const pontoDoEvento = (e: PointerEvent<HTMLDivElement>): [number, number] => {
    const caixa = e.currentTarget.getBoundingClientRect()
    const x = Math.floor(((e.clientX - caixa.left) / caixa.width) * N)
    const y = Math.floor(((e.clientY - caixa.top) / caixa.height) * N)
    return [Math.min(N - 1, Math.max(0, x)), Math.min(N - 1, Math.max(0, y))]
  }

  const aoApertar = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.preventDefault()
    const [x, y] = pontoDoEvento(e)
    if (ferramenta === 'gotas') {
      const pega = contaGotas(escudo, x, y)
      som.clique()
      if (pega === null) setFerramenta('borracha')
      else {
        setCor(pega)
        setFerramenta('pincel')
      }
      return
    }
    if (ferramenta === 'balde') {
      som.clique()
      gravar(baldeDeTinta(base, historico.atual, x, y, corDoPincel, espelho))
      return
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    ultimo.current = [x, y]
    setTraco(pintarPixel(historico.atual, x, y, corDoPincel, espelho))
  }

  const aoMover = (e: PointerEvent<HTMLDivElement>) => {
    const de = ultimo.current
    if (traco === null || !de) return
    const ate = pontoDoEvento(e)
    if (ate[0] === de[0] && ate[1] === de[1]) return
    ultimo.current = ate
    setTraco((t) => (t === null ? t : pintarLinha(t, de, ate, corDoPincel, espelho)))
  }

  const aoSoltar = () => {
    if (traco !== null) gravar(traco)
    setTraco(null)
    ultimo.current = null
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_230px]">
      <div>
        <div
          className="relative mx-auto w-full max-w-[480px] cursor-crosshair touch-none select-none border-4 border-sombra"
          onPointerDown={aoApertar}
          onPointerMove={aoMover}
          onPointerUp={aoSoltar}
          onPointerCancel={aoSoltar}
          role="application"
          aria-label="Bancada do Artista: grade de 32 por 32 pixels do escudo"
        >
          <CanvasPixel largura={N} altura={N} pixels={pixels} escala={16} fluido className="block w-full" titulo="Escudo em edição" />
          {/* Grade de pixels e eixo do espelho por cima do desenho (so visual, sem capturar o toque) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-25"
            style={{
              backgroundImage:
                'linear-gradient(to right, var(--sombra) 1px, transparent 1px), linear-gradient(to bottom, var(--sombra) 1px, transparent 1px)',
              backgroundSize: `${100 / N}% ${100 / N}%`,
            }}
          />
          {espelho && <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-ouro-vivo opacity-80" />}
        </div>
        <p className="mt-2 text-center font-texto text-[13px] text-apagado">
          Dica: pinte onde quiser, até fora da moldura. Trocar a forma ou o símbolo depois mantém seus retoques.
        </p>
      </div>

      <div className="space-y-4">
        <fieldset>
          <legend className="rotulo-pixel">Ferramenta</legend>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
            {FERRAMENTAS.map(({ id, nome, Icone, dica }) => (
              <button
                key={id}
                type="button"
                title={dica}
                aria-pressed={ferramenta === id}
                className={`botao-pixel !justify-start ${ferramenta === id ? 'verde' : 'fantasma'}`}
                onClick={() => {
                  som.clique()
                  setFerramenta(id)
                }}
              >
                <Icone size={16} strokeWidth={3} /> {nome}
              </button>
            ))}
          </div>
        </fieldset>

        <button
          type="button"
          aria-pressed={espelho}
          title="Pinta o mesmo pixel do outro lado do escudo"
          className={`botao-pixel w-full ${espelho ? 'azul' : 'fantasma'}`}
          onClick={() => {
            som.clique()
            setEspelho((v) => !v)
          }}
        >
          <FlipHorizontal2 size={16} strokeWidth={3} /> Espelho {espelho ? 'ligado' : 'desligado'}
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className="botao-pixel fantasma !px-2"
            title="Desfazer (Ctrl+Z)"
            disabled={historico.passado.length === 0}
            onClick={() => aplicarHistorico(desfazer(historico))}
          >
            <Undo2 size={16} strokeWidth={3} /> Desfazer
          </button>
          <button
            type="button"
            className="botao-pixel fantasma !px-2"
            title="Refazer (Ctrl+Y)"
            disabled={historico.futuro.length === 0}
            onClick={() => aplicarHistorico(refazer(historico))}
          >
            <Redo2 size={16} strokeWidth={3} /> Refazer
          </button>
        </div>

        <SeletorCor
          estreito
          rotulo={ferramenta === 'borracha' ? 'Cor (a borracha deixa transparente)' : 'Cor do pincel'}
          cor={cor}
          aoEscolher={(c) => {
            setCor(c)
            if (ferramenta === 'borracha' || ferramenta === 'gotas') setFerramenta('pincel')
          }}
        />

        <button
          type="button"
          className="botao-pixel vermelho w-full"
          disabled={!temRetoques(historico.atual)}
          onClick={() => {
            som.erro()
            gravar(RETOQUES_VAZIOS)
          }}
        >
          <Trash2 size={16} strokeWidth={3} /> Apagar meus retoques
        </button>
      </div>
    </div>
  )
}
