// Dado da mesa (pedido do dono em 2026-12-25: "jogo com ideia de sessao de RPG"; redesenho no mesmo dia:
// "melhore o design e a animacao da rolagem"): o d100 que decidiu um sorteio e arremessado na tela, gira
// tombando de face, quica duas vezes com a sombra na mesa, amassa ao tocar e para no numero de verdade (o
// mesmo da seed; nada muda no jogo). Saiu na faixa: borda dourada e faiscas; nao saiu: balanca de "nao".
// Pixel art em SVG com quinas retas, vermelho-rubi com numero branco, igual no Modo Dia e no Modo Noite.
import { useEffect, useRef, useState } from 'react'
import { FIM_MS, numeroDePassagem, PARADA_MS, quadroDoDado } from '../lib/dado'
import { acertou, type RolagemD100 } from '../lib/motor/eventosEspeciais'
import { som } from '../lib/som'

/** Um quadro a cada 33 ms: o movimento anda em degraus, como num jogo 16-bit. */
const MS_QUADRO = 33

const semMovimento = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const RUBI = { brilho: '#ffb39a', claro: '#f2654c', medio: '#d8463a', meio: '#b3302a', escuro: '#86201a', fundo: '#5c130f', contorno: '#140808' }
const OURO = { claro: '#fff3b0', medio: '#ffd84a', escuro: '#c99a12' }

/** Faiscas do acerto: direcao (x, y) de cada uma, em fracao do tamanho. */
const FAISCAS: ReadonlyArray<readonly [number, number]> = [
  [0, -1], [0.72, -0.72], [1, 0], [0.72, 0.6], [-0.72, 0.6], [-1, 0], [-0.72, -0.72], [0.38, -0.95], [-0.38, -0.95],
]

interface Props {
  rolagem: RolagemD100
  /** Rola ao aparecer (com o som do dado); sem isto o dado ja aparece parado no numero. */
  rolar?: boolean
  /** Largura do dado em px. */
  tamanho?: number
}

interface PropsDado extends Props {
  /** Parado na mesa esperando o toque: mostra "?" e balanca de leve. */
  esperando?: boolean
  /** Sem a faixa no texto para leitor de tela (dado do mestre). */
  semFaixa?: boolean
}

/** As faces do d20 visto de frente (o triangulo do meio e onde fica o numero). */
function Faces() {
  return (
    <>
      <polygon points="16,2 3,9 3,10 16,6" fill={RUBI.medio} />
      <polygon points="16,2 29,9 29,10 16,6" fill={RUBI.claro} />
      <polygon points="3,10 3,25 5,25 16,6" fill={RUBI.meio} />
      <polygon points="29,10 29,25 27,25 16,6" fill={RUBI.escuro} />
      <polygon points="3,25 5,26 27,26 29,25 16,32" fill={RUBI.fundo} />
      <polygon points="16,6 27,25 5,25" fill={RUBI.claro} />
      {/* Quinas iluminadas e o brilho de pedra preciosa */}
      <polygon points="16,6 17,8 15,8" fill={RUBI.brilho} />
      <rect x="5" y="24" width="22" height="1" fill={RUBI.medio} />
      <rect x="9" y="5" width="2" height="1" fill={RUBI.brilho} />
      <rect x="7" y="6" width="1" height="1" fill={RUBI.brilho} />
      <rect x="4" y="12" width="1" height="6" fill={RUBI.claro} />
      <rect x="21" y="4" width="3" height="1" fill={RUBI.brilho} opacity="0.7" />
    </>
  )
}

export function DadoD100({ rolagem, rolar = false, tamanho = 44, esperando = false, semFaixa = false }: PropsDado) {
  const ok = acertou(rolagem)
  // Decidido uma vez, ao aparecer: o efeito nao pode depender do quadro que o proprio intervalo muda (R5.9)
  const [vaiRolar] = useState(() => rolar && !esperando && !semMovimento())
  const [ms, setMs] = useState(vaiRolar ? 0 : FIM_MS)
  useEffect(() => {
    if (!vaiRolar) return
    som.dado(ok)
    const inicio = performance.now()
    const id = window.setInterval(() => {
      const agora = performance.now() - inicio
      setMs(agora)
      if (agora >= FIM_MS) window.clearInterval(id)
    }, MS_QUADRO)
    return () => window.clearInterval(id)
  }, [vaiRolar, ok])

  const q = quadroDoDado(ms)
  const parado = q.fase !== 'ar' && !esperando
  const mostrado = esperando ? '?' : numeroDePassagem(rolagem.valor, q.passagem)
  const altura = tamanho * (34 / 32)
  // "Nao saiu": balanca de lado a lado em degraus logo depois de parar
  const balanco = q.fase === 'resultado' && !ok && q.progressoResultado < 0.6 ? [0, -2, 2, -2, 2, -1, 1, 0][Math.floor(q.progressoResultado * 13) % 8] : 0
  // Acerto: a borda dourada pisca 2 vezes antes de ficar
  const bordaDourada = parado && ok && !(q.fase === 'resultado' && [1, 3].includes(Math.floor(q.progressoResultado * 6)))
  const faiscas = q.fase === 'resultado' && ok && q.progressoResultado < 0.9
  const pRes = q.progressoResultado

  return (
    <span
      className="relative inline-block shrink-0 align-middle"
      style={{ width: tamanho, height: altura + tamanho * 0.16 }}
      role="img"
      aria-label={semFaixa ? (esperando ? 'Dado d100 esperando' : `Dado d100: ${rolagem.valor}`) : esperando ? `Dado d100 esperando: precisa de ${rolagem.de} a ${rolagem.ate}` : `Dado d100: ${rolagem.valor} (faixa de ${rolagem.de} a ${rolagem.ate}${ok ? ', saiu' : ', não saiu'})`}
    >
      {/* Sombra na mesa: encolhe quando o dado sobe */}
      <span
        aria-hidden
        className="absolute left-1/2 rounded-[50%] bg-black/30"
        style={{ bottom: 0, width: tamanho * q.sombra, height: tamanho * 0.14, transform: `translateX(calc(-50% + ${q.lado * tamanho}px))` }}
      />
      {/* Corpo: sobe, vai de lado e amassa pela base; dentro, gira pelo centro */}
      <span
        aria-hidden
        className={`absolute left-0 top-0 ${esperando ? 'dado-esperando' : ''}`}
        style={{
          width: tamanho,
          height: altura,
          transform: `translate(${q.lado * tamanho + balanco}px, ${-q.altura * tamanho}px) scale(${q.escalaX}, ${q.escalaY})`,
          transformOrigin: '50% 100%',
        }}
      >
        <span className="absolute inset-0" style={{ transform: `rotate(${q.giro}deg)` }}>
          <svg viewBox="0 0 32 34" width={tamanho} height={altura} shapeRendering="crispEdges" className="absolute inset-0 overflow-visible">
            {bordaDourada && (
              <>
                <polygon points="16,-2 33,7.5 33,26.5 16,36 -1,26.5 -1,7.5" fill={OURO.escuro} />
                <polygon points="16,-1.5 32.5,8 32.5,26 16,35.5 -0.5,26 -0.5,8" fill={OURO.medio} />
                <polygon points="16,-1.5 32.5,8 16,1" fill={OURO.claro} />
              </>
            )}
            <polygon points="16,0 31,8 31,26 16,34 1,26 1,8" fill={RUBI.contorno} />
            <g transform={q.face === 1 ? 'rotate(180 16 17)' : undefined}>
              <Faces />
            </g>
          </svg>
          <span
            className="titulo-pixel absolute inset-x-0 text-center leading-none"
            style={{
              // Centro da face do meio: 55% da altura (virada para baixo, 45%)
              top: altura * (q.face === 1 ? 0.45 : 0.56) - tamanho * (mostrado === 100 ? 0.15 : 0.19),
              fontSize: tamanho * (mostrado === 100 ? 0.3 : 0.38),
              color: parado && ok ? OURO.claro : '#ffffff',
              textShadow: '1px 0 0 #140808, -1px 0 0 #140808, 0 1px 0 #140808, 0 -1px 0 #140808, 1px 1px 0 #140808',
            }}
          >
            {mostrado}
          </span>
        </span>
      </span>
      {faiscas &&
        FAISCAS.map(([dx, dy], i) => {
          const d = 0.62 + pRes * 0.45
          const lado = Math.max(2, Math.round(tamanho * 0.08 * (1 - pRes * 0.6)))
          return (
            <span
              key={i}
              aria-hidden
              className="absolute"
              style={{
                left: tamanho / 2 + dx * d * tamanho - lado / 2,
                top: altura / 2 + dy * d * tamanho - lado / 2,
                width: lado,
                height: lado,
                background: i % 2 ? OURO.claro : OURO.medio,
                boxShadow: `0 0 0 1px ${OURO.escuro}`,
              }}
            />
          )
        })}
    </span>
  )
}

type Momento = 'esperando' | 'rolando' | 'revelado'

interface PropsMesa extends Props {
  texto: string
  /** Ja rolado antes (F5): aparece revelado. */
  jaRolado?: boolean
  /** Pedido de fora para rolar (o botao do apito tambem rola o dado). */
  rolarAgora?: boolean
  aoRolar?: () => void
  aoRevelar?: () => void
  /** O que precisa sair, quando nao e uma faixa so ("uma faixa da tabela"); sem isto, "de X a Y". */
  precisa?: string
  /** Dado do mestre (pedido do dono em 2026-12-28: "a tabela nao precisa aparecer"): so o numero que saiu
   * e o efeito, sem dizer o que precisava sair nem "saiu/nao saiu". */
  semFaixa?: boolean
}

/**
 * Dado + a frase da mesa ("d100: 27 ... sai com 1 a 33"). Com `rolar`, o dado espera o toque do tecnico
 * (pedido do dono em 2026-12-25: "para o usuario ver o resultado do sorteio, ele precisa clicar no dado
 * antes"): o numero ja veio da seed, o toque so solta a animacao e o resultado escrito aparece quando o
 * dado para.
 */
export function RolagemNaMesa({ rolagem, rolar = false, texto, tamanho = 36, jaRolado = false, rolarAgora = false, aoRolar, aoRevelar, precisa, semFaixa = false }: PropsMesa) {
  const ok = acertou(rolagem)
  const faixa = precisa ?? `de ${rolagem.de} a ${rolagem.ate}`
  const pede = semFaixa ? '' : ` Precisa ${faixa}`
  const [momentoGuardado, setMomento] = useState<Momento>(rolar && !jaRolado ? 'esperando' : 'revelado')
  const momento: Momento = momentoGuardado === 'esperando' && rolarAgora ? 'rolando' : momentoGuardado
  const avisos = useRef({ aoRevelar })
  useEffect(() => {
    avisos.current = { aoRevelar }
  }, [aoRevelar])
  // So rola com o toque; revela quando o dado para (na hora com "reduzir movimento")
  useEffect(() => {
    if (momento !== 'rolando') return
    const id = window.setTimeout(() => {
      setMomento('revelado')
      avisos.current.aoRevelar?.()
    }, semMovimento() ? 0 : PARADA_MS)
    return () => window.clearTimeout(id)
  }, [momento])

  const dado =
    momento === 'esperando' ? (
      <button
        type="button"
        onClick={() => {
          setMomento('rolando')
          aoRolar?.()
        }}
        className="shrink-0 cursor-pointer rounded-sm outline-offset-2 transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-ouro active:scale-95"
        aria-label={semFaixa ? 'Rolar o dado d100' : `Rolar o dado d100 (precisa ${faixa})`}
      >
        <DadoD100 rolagem={rolagem} tamanho={tamanho} esperando semFaixa={semFaixa} />
      </button>
    ) : (
      <DadoD100 rolagem={rolagem} rolar={momento === 'rolando'} tamanho={tamanho} semFaixa={semFaixa} />
    )

  return (
    <span className="inline-flex items-center gap-2 font-texto text-[13px]">
      {dado}
      <span aria-live="polite">
        {momento === 'revelado' ? (
          <span className={`font-extrabold ${ok ? 'text-gramado' : 'text-apagado'}`}>
            d100: {rolagem.valor}
            {!semFaixa && (ok ? ' • saiu!' : ' • não saiu')}
          </span>
        ) : momento === 'esperando' ? (
          <span className="font-extrabold text-ouro">Toque no dado para rolar!{pede}</span>
        ) : (
          <span className="font-extrabold text-ouro">Rolando o d100...{semFaixa ? '' : ` precisa ${faixa}`}</span>
        )}{' '}
        {momento === 'revelado' && texto}
      </span>
    </span>
  )
}
