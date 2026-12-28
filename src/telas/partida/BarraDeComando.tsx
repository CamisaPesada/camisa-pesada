// Barra de comando embaixo do campo (pedido do dono em 2026-12-28, prototipo aprovado: "atalhos para o
// plano A, plano B, plano C, um do lado do outro... embaixo, 4 cartas, que sao as cartas de grito... com
// a estetica de cartas de taro, em pixel art"). So muda onde e como os botoes aparecem: os comandos sao
// os mesmos de antes (plano com confirmacao do custo com a bola rolando; carta com 3 cargas por tempo).
import { useEffect, useRef, useState } from 'react'
import { ALTURA_CARTA, ARCANO_DA_CARTA, FAIXA_DO_NOME, LARGURA_CARTA, desenharCartaTaro } from '../../lib/cartasTarot'
import { NOME_PLANO } from '../../lib/motor/amistoso'
import { BALANCEAMENTO_MOTOR, EFEITO_CARTA, NOME_CARTA, type Motor } from '../../lib/motor/partida'
import { dominioDoPlano, pontosDoTreino } from '../../lib/motor/planoDeJogo'
import { NOME_ESTILO, type Tatica } from '../../lib/motor/tatica'
import type { CartaTatica, Comando, Lado } from '../../lib/motor/tipos'
import { som } from '../../lib/som'
import { AvisoDeCusto } from './PainelTime'

const CARTAS: readonly CartaTatica[] = ['blitz', 'cera', 'chuveirinho', 'anular_craque']
const B = BALANCEAMENTO_MOTOR

/** Nome curto na faixa da carta (o nome completo fica na dica e no leitor de tela). */
const NOME_NA_FAIXA: Readonly<Record<CartaTatica, string>> = {
  blitz: 'BLITZ',
  cera: 'CERA',
  chuveirinho: 'CHUVEIRINHO',
  anular_craque: 'ANULAR CRAQUE',
}

/** O efeito em 2 linhas curtas embaixo da carta (os numeros sao os do motor). */
const RESUMO_CARTA: Readonly<Record<CartaTatica, readonly [string, string]>> = {
  blitz: [`Ataque +${B.carta.blitzAtaque}`, `pressão +${B.carta.blitz} • ${B.carta.duracao}'`],
  cera: ['Segura o placar', `vencendo • ${B.carta.duracao}'`],
  chuveirinho: [`Bola alta +${B.carta.chuveirinho}`, `ataque +${B.carta.chuveirinhoAtaque} • ${B.carta.duracao}'`],
  anular_craque: [`Craque rival −${Math.abs(B.carta.anular)}`, `menos bola • ${B.carta.duracao}'`],
}

const sinalPts = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(Math.round(n * 10) / 10).toString().replace('.', ',')}`
const mesmoPlano = (a: Tatica, b: Tatica) => a.formacao === b.formacao && a.estilo === b.estilo && a.linha === b.linha && a.marcacao === b.marcacao && a.foco === b.foco

/** Pixels de cada carta: desenhados uma vez por pagina. */
const PIXELS = new Map<CartaTatica, ImageData>()
function pixelsDaCarta(carta: CartaTatica): ImageData {
  let p = PIXELS.get(carta)
  if (!p) {
    p = new ImageData(desenharCartaTaro(carta), LARGURA_CARTA, ALTURA_CARTA)
    PIXELS.set(carta, p)
  }
  return p
}

function DesenhoDaCarta({ carta }: { carta: CartaTatica }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    ref.current?.getContext('2d')?.putImageData(pixelsDaCarta(carta), 0, 0)
  }, [carta])
  return <canvas ref={ref} width={LARGURA_CARTA} height={ALTURA_CARTA} className="block aspect-[48/80] w-full" aria-hidden />
}

interface Props {
  motor: Motor
  lado: Lado
  comandar: (c: Comando) => string | null
  avisar?: (texto: string) => void
  /** No vestiario (pedido do dono em 2026-12-28): so os planos, sem as cartas (no intervalo nao se usa carta). */
  soPlanos?: boolean
}

export function BarraDeComando({ motor, lado, comandar, avisar, soPlanos = false }: Props) {
  const [planoPedido, setPlanoPedido] = useState<number | null>(null)
  const tatica = motor.tatica(lado)
  const planos = motor.planos(lado)
  const treino = motor.treino(lado)
  const estado = motor.estado()
  const rolando = estado.fase === 'primeiro_tempo' || estado.fase === 'segundo_tempo' || estado.fase === 'prorrogacao_1' || estado.fase === 'prorrogacao_2'
  const ativas = motor.cartasAtivas(lado)
  const cargas = motor.cargasRestantes(lado)
  const usarCarta = (c: CartaTatica) => {
    const motivo = comandar({ tipo: 'carta', time: lado, carta: c })
    if (motivo) {
      som.erro()
      avisar?.(motivo)
    } else som.confirmar()
  }
  const pedido = planoPedido !== null ? planos[planoPedido] : undefined

  return (
    <section className={`w-full space-y-3 ${soPlanos ? '' : 'mx-auto max-w-[672px] pt-1'}`} aria-label={soPlanos ? 'Planos para o 2º tempo' : 'Planos e cartas de grito'}>
      <div className="flex items-center gap-2">
        <h3 className="titulo-pixel text-[22px] leading-none">{soPlanos ? 'Planos para o 2º tempo' : 'Planos'}</h3>
        <span className="fio-ouro h-1 flex-1" aria-hidden />
        <span className="hidden font-texto text-[12px] font-bold text-apagado sm:inline">
          {soPlanos ? `trocar agora: −${String(B.trocaDePlano.pontos * B.trocaDePlano.noIntervalo).replace('.', ',')} por ${B.trocaDePlano.minutos}'` : `trocar com a bola rolando: −${B.trocaDePlano.pontos} por ${B.trocaDePlano.minutos}'`}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:gap-4" role="group" aria-label="Planos da prancheta">
        {NOME_PLANO.map((n, i) => {
          const p = planos[i]
          if (!p) return <span key={n} aria-hidden />
          const ativo = mesmoPlano(p, tatica)
          const pts = pontosDoTreino(treino, p)
          return (
            <button
              key={n}
              type="button"
              aria-pressed={ativo}
              aria-label={`${n}: ${p.formacao}, ${NOME_ESTILO[p.estilo]}`}
              title={treino ? `Domínio ${dominioDoPlano(treino, p)}/100 (${sinalPts(pts)} em tudo)` : undefined}
              className={`plano-comando ${ativo ? 'ativo' : ''}`}
              onClick={() => {
                if (ativo) return
                som.clique()
                // Com a bola rolando a troca custa: confirma antes (no intervalo e antes do apito vai direto)
                if (rolando) setPlanoPedido(i)
                else comandar({ tipo: 'plano', time: lado, plano: i })
              }}
            >
              {ativo && <span className="plano-comando-selo">EM CAMPO</span>}
              <span className="titulo-pixel w-7 shrink-0 text-center text-[36px] leading-none sm:text-[44px]">{n.slice(-1)}</span>
              <span className="flex min-w-0 flex-col text-left leading-tight">
                <span className="text-[13px] font-extrabold sm:text-[14px]">{p.formacao}</span>
                <span className="plano-comando-estilo hidden truncate text-[12px] sm:block">{NOME_ESTILO[p.estilo]}</span>
              </span>
              {treino && <span className="plano-comando-pontos ml-auto shrink-0">{sinalPts(pts)}</span>}
            </button>
          )
        })}
      </div>
      {pedido && planoPedido !== null && (
        <div className="space-y-1 border-4 border-sombra bg-papel p-2 font-texto text-[13px]" role="alertdialog" aria-label="Confirmar troca de plano">
          <p>
            Trocar para o <b>{NOME_PLANO[planoPedido]}</b> ({pedido.formacao})? O time fica <b>−{B.trocaDePlano.pontos} em tudo por {B.trocaDePlano.minutos}'</b>
            {treino ? <> e joga com o treino do plano: <b>{sinalPts(pontosDoTreino(treino, pedido))}</b> (o Plano A é o mais treinado).</> : '.'}
          </p>
          <div className="flex gap-1">
            <button
              type="button"
              className="botao-pixel verde !px-2 !py-1 !text-[12px]"
              onClick={() => {
                comandar({ tipo: 'plano', time: lado, plano: planoPedido })
                setPlanoPedido(null)
              }}
            >
              Trocar
            </button>
            <button type="button" className="botao-pixel fantasma !px-2 !py-1 !text-[12px]" onClick={() => setPlanoPedido(null)}>
              Cancelar
            </button>
          </div>
        </div>
      )}
      <AvisoDeCusto motor={motor} lado={lado} />
      {!soPlanos && (
        <>
      <div className="flex items-center gap-2">
        <h3 className="titulo-pixel text-[22px] leading-none">Cartas de grito</h3>
        <span className="fio-ouro h-1 flex-1" aria-hidden />
        <span className="flex items-center gap-1 font-texto text-[12px] font-extrabold" aria-label={`${cargas} de ${B.carta.cargasPorTempo} cargas neste tempo`}>
          <span className="hidden sm:inline">cargas neste tempo</span>
          {Array.from({ length: B.carta.cargasPorTempo }, (_, i) => (
            <span key={i} className={`carga-losango ${i < cargas ? '' : 'gasta'}`} aria-hidden />
          ))}
        </span>
      </div>
      <div className="grid grid-cols-4 gap-2 pt-2 sm:gap-8">
        {CARTAS.map((c) => {
          const ativa = ativas.find((a) => a.carta === c)
          const fora = !rolando || !!ativa || cargas <= 0
          const [linha1, linha2] = RESUMO_CARTA[c]
          return (
            <button
              key={c}
              type="button"
              className={`carta-taro ${ativa ? 'ativa' : fora ? 'apagada' : ''}`}
              title={`${ARCANO_DA_CARTA[c]}: ${EFEITO_CARTA[c]}`}
              aria-label={`${NOME_CARTA[c]}${ativa ? `, valendo por mais ${Math.max(0, ativa.ate - estado.minuto + 1)} minutos` : ''}`}
              disabled={fora}
              onClick={() => usarCarta(c)}
            >
              <span className="carta-taro-arte">
                <DesenhoDaCarta carta={c} />
                <span
                  className={`carta-taro-nome ${NOME_NA_FAIXA[c].length > 10 ? 'longo' : ''}`}
                  style={{
                    left: `${(FAIXA_DO_NOME.x / LARGURA_CARTA) * 100}%`,
                    top: `${(FAIXA_DO_NOME.y / ALTURA_CARTA) * 100}%`,
                    width: `${(FAIXA_DO_NOME.largura / LARGURA_CARTA) * 100}%`,
                    height: `${(FAIXA_DO_NOME.altura / ALTURA_CARTA) * 100}%`,
                  }}
                  aria-hidden
                >
                  {NOME_NA_FAIXA[c]}
                </span>
                {ativa && <span className="carta-taro-valendo">VALENDO {Math.max(0, ativa.ate - estado.minuto + 1)}'</span>}
              </span>
              <span className="carta-taro-efeito">
                {linha1}
                <small className="hidden sm:block">{linha2}</small>
              </span>
            </button>
          )
        })}
      </div>
        </>
      )}
    </section>
  )
}
