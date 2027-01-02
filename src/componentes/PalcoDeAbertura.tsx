// Fundo da pagina inicial (prototipo, propostas A a E): o Panorama do Mineirao a noite, cobrindo a tela
// em escala inteira (Regra R1.2), preso no alto da pagina; embaixo, o azul da noite. Desenhado no trabalhador.
// Antes do login o estadio espera no escuro (refletores desligados); quando o tecnico entra em campo os
// refletores acendem em onda, do meio para as pontas, com o estalo das lampadas e a torcida (som.refletores).
// Quem ja chega logado ve o estadio aceso, sem a animacao (so no login, que e raro: cabe o capricho).
import { useEffect, useMemo, useState } from 'react'
import type { ParametrosEstadio } from '../lib/estadio/comum'
import { tamanhoDoEstadio } from '../lib/estadio/desenhar'
import { chaveDoDesenho, desenharEmSegundoPlano, desenhoGuardado } from '../lib/estadio/desenhoEmSegundoPlano'
import { DURACAO_DA_LUZ_MS, SETORES_DA_LUZ, brilhoDasLampadas, comLampadasApagadas } from '../lib/palcoDeAbertura'
import { CanvasPixel } from './CanvasPixel'

const ACESO: ParametrosEstadio = {
  niveis: { arquibancada: 5, gramado: 5, ct: 5, iluminacao: 5 },
  regiao: 'Sudeste',
  cores: ['#c0282c', '#f4f4f4', '#1a1a1a'],
  nome: 'Mineirão',
  obra: null,
  clima: { tempo: 'sol', horario: 'noite' },
  especial: 'mineirao',
}
/** Mesma noite com a iluminacao minima: so a luz da cidade, campo e arquibancada no escuro. */
const APAGADO: ParametrosEstadio = { ...ACESO, niveis: { ...ACESO.niveis, iluminacao: 1 } }

/** Menor escala inteira que cobre a tela inteira. */
function escalaQueCobre(largura: number, altura: number) {
  if (typeof window === 'undefined') return 2
  return Math.max(1, Math.ceil(Math.max(window.innerWidth / largura, window.innerHeight / altura)))
}

function useDesenho(p: ParametrosEstadio) {
  const chave = chaveDoDesenho('panorama', p)
  const [pixels, setPixels] = useState(() => desenhoGuardado(chave) ?? null)
  useEffect(() => {
    if (pixels) return
    let vivo = true
    void desenharEmSegundoPlano('panorama', p).then((d) => {
      if (vivo) setPixels(d)
    })
    return () => {
      vivo = false
    }
  }, [pixels, p])
  return pixels
}

type Fase = 'apagado' | 'acendendo' | 'aceso'

/** `aceso`: null enquanto a sessao carrega (nao decide nada); true logado; false na tela de login. */
export function PalcoDeAbertura({ aceso }: { aceso: boolean | null }) {
  const { largura, altura } = tamanhoDoEstadio('mineirao')
  const pixelsAcesos = useDesenho(ACESO)
  const pixelsApagados = useDesenho(APAGADO)
  const [escala, setEscala] = useState(() => escalaQueCobre(largura, altura))
  // Guarda o ultimo valor visto de `aceso` (padrao do React para comparar com o render anterior)
  const [visto, setVisto] = useState<boolean | null>(null)
  const [acendendo, setAcendendo] = useState(false)
  if (aceso !== null && aceso !== visto) {
    // Primeira decisao: estado parado. Depois, so a passagem do login (apagado -> aceso) anima.
    setAcendendo(visto === false && aceso)
    setVisto(aceso)
  }
  const fase: Fase | null = aceso === null ? null : !aceso ? 'apagado' : acendendo ? 'acendendo' : 'aceso'
  const escuro = useMemo(() => pixelsApagados && comLampadasApagadas(pixelsApagados, largura), [pixelsApagados, largura])
  const brilho = useMemo(() => pixelsAcesos && brilhoDasLampadas(pixelsAcesos, largura, altura), [pixelsAcesos, largura, altura])

  useEffect(() => {
    if (!acendendo) return
    const fim = window.setTimeout(() => setAcendendo(false), DURACAO_DA_LUZ_MS)
    return () => window.clearTimeout(fim)
  }, [acendendo])

  useEffect(() => {
    const medir = () => setEscala(escalaQueCobre(largura, altura))
    window.addEventListener('resize', medir)
    return () => window.removeEventListener('resize', medir)
  }, [largura, altura])

  const pronto = escuro && pixelsAcesos && brilho && fase
  const camadaAcesa = pixelsAcesos && brilho && (
    <>
      <CanvasPixel largura={largura} altura={altura} pixels={pixelsAcesos} escala={escala} />
      <CanvasPixel largura={largura} altura={altura} pixels={brilho} escala={escala} className="absolute left-0 top-0" />
    </>
  )

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-[#0d1424]">
      {pronto && (
        <div className="palco-entrada absolute left-1/2 top-0 -translate-x-1/2">
          <CanvasPixel largura={largura} altura={altura} pixels={escuro} escala={escala} />
          {fase === 'aceso' && <div className="absolute inset-0">{camadaAcesa}</div>}
          {fase === 'acendendo' &&
            SETORES_DA_LUZ.map((s) => (
              <div key={s.recorte} className="luz-acende absolute inset-0" style={{ clipPath: s.recorte, animationDelay: `${s.atrasoMs}ms` }}>
                {camadaAcesa}
              </div>
            ))}
        </div>
      )}
      {/* escurece o palco para o texto ler bem */}
      <div className="absolute inset-x-0 top-0 h-screen bg-[linear-gradient(180deg,rgba(13,20,36,0.3)_0%,rgba(13,20,36,0.5)_60%,#0d1424_100%)]" />
    </div>
  )
}
