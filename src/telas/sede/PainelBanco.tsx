// Banco do clube (decisao do dono em 2026-12-16): um emprestimo por vez, so com a temporada em
// andamento, 3 planos (curto, medio e longo), parcelas descontadas por rodada e quitacao antecipada.
import { Landmark } from 'lucide-react'
import { useState } from 'react'
import { BarraPixel } from '../../componentes/BarraPixel'
import { useJogo } from '../../contexto/useJogo'
import { campeonatoEmAndamento } from '../../lib/estadio/obras'
import {
  MSG_FINANCAS,
  PLANO,
  PLANOS_EMPRESTIMO,
  limiteEmprestimo,
  limiteSocorro,
  noVermelho,
  problemaNoEmprestimo,
  simularEmprestimo,
  valoresEmprestimo,
  type PlanoEmprestimo,
} from '../../lib/financas'
import { formatarDinheiro } from '../../lib/formatacao'
import { som } from '../../lib/som'
import type { ClubeDaLiga, LigaResumo } from '../../tipos/dominio'

const mensagem = (e: unknown, padrao: string) => (e instanceof Error ? e.message : padrao)

/** Valores de $ 1M ate o limite do socorro, de $ 0,5M em $ 0,5M. */
function valoresAte(limite: number): number[] {
  const v: number[] = []
  for (let x = 1_000_000; x <= limite; x += 500_000) v.push(x)
  return v
}

export function PainelBanco({ clube, liga }: { clube: ClubeDaLiga; liga: LigaResumo }) {
  const { repo, avisar } = useJogo()
  const economia = liga.economia ?? 1
  // Socorro (economia 2): no vermelho o Banco so oferece o socorro, ate o que falta + $ 2M
  const socorro = economia === 2 && noVermelho(clube.caixa)
  const limite = socorro ? limiteSocorro(clube.caixa) : limiteEmprestimo(clube.divisao, economia)
  const [valorEscolhido, setValor] = useState(() => Math.min(limite, 5_000_000))
  const [planoEscolhido, setPlano] = useState<PlanoEmprestimo>('medio')
  const plano: PlanoEmprestimo = socorro ? 'socorro' : planoEscolhido === 'socorro' ? 'medio' : planoEscolhido
  const valores = socorro ? valoresAte(limite) : valoresEmprestimo(clube.divisao, economia)
  const valor = valores.includes(valorEscolhido) ? valorEscolhido : (valores.at(-1) ?? 0)
  const [confirmando, setConfirmando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const emAndamento = campeonatoEmAndamento(liga.status)
  const proposta = simularEmprestimo(valor, plano)
  const problema = problemaNoEmprestimo({ temporadaEmAndamento: emAndamento, caixa: clube.caixa, divisao: clube.divisao, emprestimo: clube.emprestimo, valor, plano, economia })

  const executar = async (acao: () => Promise<unknown>, sucesso: string, falha: string) => {
    setEnviando(true)
    try {
      await acao()
      som.confirmar()
      avisar(sucesso, 'sucesso')
    } catch (e) {
      som.erro()
      avisar(mensagem(e, falha), 'erro')
    } finally {
      setEnviando(false)
      setConfirmando(false)
    }
  }

  const e = clube.emprestimo
  return (
    <section className="caixa-rpg h-fit" aria-label="Banco">
      <h3 className="titulo-pixel mb-1 flex items-center gap-2 text-[22px] text-ouro">
        <Landmark size={20} /> Banco
      </h3>
      {!emAndamento ? (
        <p className="font-texto text-[14px] text-apagado">
          O Banco abre quando a temporada começar, depois do Mercado Inicial. Limite na Série {clube.divisao}: {formatarDinheiro(limite)} (
          {economia === 2 ? 20 : 10} rodadas de cota de TV), um empréstimo por vez.
        </p>
      ) : e ? (
        <div className="font-texto text-[14px]">
          <p className="mb-2">
            Empréstimo no plano <strong>{PLANO[e.plano].nome}</strong>: você pegou {formatarDinheiro(e.valor)} e paga {formatarDinheiro(e.total)} no
            total.
          </p>
          <div className="mb-2 flex items-center justify-between gap-2">
            <span>
              Parcela de {formatarDinheiro(e.parcela)} por rodada • faltam {e.parcelasRestantes} de {PLANO[e.plano].parcelas}
            </span>
            <BarraPixel valor={PLANO[e.plano].parcelas - e.parcelasRestantes} maximo={PLANO[e.plano].parcelas} segmentos={10} cores="ouro" largura={90} />
          </div>
          <p className="mb-3 font-bold">Saldo devedor: {formatarDinheiro(e.saldo)}</p>
          {confirmando ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold">Pagar {formatarDinheiro(e.saldo)} agora?</span>
              <button
                type="button"
                className="botao-pixel verde"
                disabled={enviando}
                onClick={() => void executar(() => repo.quitarEmprestimo(clube.id), 'Empréstimo quitado!', 'Não foi possível quitar o empréstimo.')}
              >
                Confirmar
              </button>
              <button type="button" className="botao-pixel fantasma" disabled={enviando} onClick={() => setConfirmando(false)}>
                Cancelar
              </button>
            </div>
          ) : (
            <>
              <button type="button" className="botao-pixel" disabled={enviando || clube.caixa < e.saldo} onClick={() => setConfirmando(true)}>
                Quitar agora ({formatarDinheiro(e.saldo)})
              </button>
              {clube.caixa < e.saldo && <p className="mt-1 text-[13px] text-apagado">{MSG_FINANCAS.semDinheiroQuitar}</p>}
            </>
          )}
        </div>
      ) : (
        <div className="font-texto text-[14px]">
          {socorro ? (
            <p className="mb-3 border-2 border-perigo p-2 text-[13px]">
              <strong className="text-perigo">Empréstimo de socorro.</strong> No vermelho o Banco só oferece o socorro: até {formatarDinheiro(limite)} (o que
              falta para sair do vermelho + {formatarDinheiro(2_000_000)}), em {PLANO.socorro.parcelas} parcelas, +{Math.round(PLANO.socorro.juros * 100)}%.
            </p>
          ) : (
            <p className="mb-3 text-apagado">
              Para apertos e obras: até {formatarDinheiro(limite)} na Série {clube.divisao}, um por vez. As parcelas saem do caixa a cada rodada; quitar
              antes paga só o que falta.
            </p>
          )}
          <label className="rotulo-pixel" htmlFor="banco-valor">
            Valor
          </label>
          <select
            id="banco-valor"
            className="campo-pixel mb-3 w-full"
            value={valor}
            onChange={(ev) => {
              setValor(Number(ev.target.value))
              setConfirmando(false)
            }}
          >
            {valores.map((v) => (
              <option key={v} value={v}>
                {formatarDinheiro(v)}
              </option>
            ))}
          </select>
          {!socorro && <div className="mb-3 grid grid-cols-3 gap-2" role="group" aria-label="Plano do empréstimo">
            {PLANOS_EMPRESTIMO.map((p) => {
              const s = simularEmprestimo(valor, p)
              return (
                <button
                  key={p}
                  type="button"
                  className="chip-pixel flex flex-col items-start !p-2 text-left"
                  aria-pressed={plano === p}
                  onClick={() => {
                    setPlano(p)
                    setConfirmando(false)
                  }}
                >
                  <span className="font-bold">{PLANO[p].nome}</span>
                  <span className="text-[12px]">
                    {PLANO[p].parcelas} rodadas • +{Math.round(PLANO[p].juros * 100)}%
                  </span>
                  <span className="text-[12px]">{formatarDinheiro(s.parcela)}/rodada</span>
                </button>
              )
            })}
          </div>}
          <p className="mb-3">
            Entra <strong className="text-gramado">{formatarDinheiro(proposta.valor)}</strong> agora e você devolve{' '}
            <strong>{formatarDinheiro(proposta.total)}</strong> em {PLANO[plano].parcelas} parcelas de {formatarDinheiro(proposta.parcela)}.
          </p>
          {problema ? (
            <p className="text-[13px] text-perigo">{problema}</p>
          ) : confirmando ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold">Assinar o empréstimo?</span>
              <button
                type="button"
                className="botao-pixel verde"
                disabled={enviando}
                onClick={() =>
                  void executar(() => repo.pegarEmprestimo(clube.id, plano, valor), `${formatarDinheiro(valor)} no caixa!`, 'Não foi possível pegar o empréstimo.')
                }
              >
                Confirmar
              </button>
              <button type="button" className="botao-pixel fantasma" disabled={enviando} onClick={() => setConfirmando(false)}>
                Cancelar
              </button>
            </div>
          ) : (
            <button type="button" className="botao-pixel azul" disabled={enviando} onClick={() => setConfirmando(true)}>
              Pegar {formatarDinheiro(valor)} (plano {PLANO[plano].nome})
            </button>
          )}
        </div>
      )}
    </section>
  )
}
