// Fundo da pagina inicial (proposta A): o Panorama do Mineirao a noite, sob os refletores, cobrindo a tela
// em escala inteira (Regra R1.2), preso no alto da pagina; embaixo, o azul da noite. Desenhado no trabalhador.
import { useEffect, useState } from 'react'
import type { ParametrosEstadio } from '../lib/estadio/comum'
import { tamanhoDoEstadio } from '../lib/estadio/desenhar'
import { chaveDoDesenho, desenharEmSegundoPlano, desenhoGuardado } from '../lib/estadio/desenhoEmSegundoPlano'
import { CanvasPixel } from './CanvasPixel'

const PALCO: ParametrosEstadio = {
  niveis: { arquibancada: 5, gramado: 5, ct: 5, iluminacao: 5 },
  regiao: 'Sudeste',
  cores: ['#c0282c', '#f4f4f4', '#1a1a1a'],
  nome: 'Mineirão',
  obra: null,
  clima: { tempo: 'sol', horario: 'noite' },
  especial: 'mineirao',
}

/** Menor escala inteira que cobre a tela inteira. */
function escalaQueCobre(largura: number, altura: number) {
  if (typeof window === 'undefined') return 2
  return Math.max(1, Math.ceil(Math.max(window.innerWidth / largura, window.innerHeight / altura)))
}

export function PalcoDeAbertura() {
  const { largura, altura } = tamanhoDoEstadio('mineirao')
  const chave = chaveDoDesenho('panorama', PALCO)
  const [pixels, setPixels] = useState(() => desenhoGuardado(chave) ?? null)
  const [escala, setEscala] = useState(() => escalaQueCobre(largura, altura))

  useEffect(() => {
    if (pixels) return
    let vivo = true
    void desenharEmSegundoPlano('panorama', PALCO).then((d) => {
      if (vivo) setPixels(d)
    })
    return () => {
      vivo = false
    }
  }, [pixels])

  useEffect(() => {
    const medir = () => setEscala(escalaQueCobre(largura, altura))
    window.addEventListener('resize', medir)
    return () => window.removeEventListener('resize', medir)
  }, [largura, altura])

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-[#0d1424]">
      {pixels && (
        <div className="palco-entrada absolute left-1/2 top-0 -translate-x-1/2">
          <CanvasPixel largura={largura} altura={altura} pixels={pixels} escala={escala} />
        </div>
      )}
      {/* escurece o palco para o texto ler bem nos dois modos */}
      <div className="absolute inset-x-0 top-0 h-screen bg-[linear-gradient(180deg,rgba(13,20,36,0.35)_0%,rgba(13,20,36,0.55)_60%,#0d1424_100%)]" />
    </div>
  )
}
