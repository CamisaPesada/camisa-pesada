// Card do fim da temporada na Sede (liga 'entre_temporadas'): campeoes das 3 series, o destino do
// clube (acesso, rebaixamento ou o castigo da Serie D), a premiacao, a lista dos veteranos (34+) para
// o tecnico decidir quem se aposenta, quem ja esta pronto e o botao do criador que comeca a temporada nova.
import { ArrowDown, ArrowUp, Check, Crown, Flag, Hourglass, Medal, PartyPopper, Star, Trophy, UserX } from 'lucide-react'
import { useState } from 'react'
import { EscudoPixel } from '../../componentes/EscudoPixel'
import { TacaPixel } from '../../componentes/TacaPixel'
import { useJogo } from '../../contexto/useJogo'
import { DIVISOES } from '../../lib/divisoes'
import { premiacao } from '../../lib/financas'
import { formatarDinheiro } from '../../lib/formatacao'
import { som } from '../../lib/som'
import { destinoNaVirada, resultadoDaDivisao, type DestinoNaVirada } from '../../lib/temporada/fases'
import { BONUS_IDOLO_AUXILIAR, podeTerLegado, temporadasNoClubeAtual } from '../../lib/temporada/preJogo'
import { REGRAS_VIRADA, evolucaoDoOvr, podeAposentar } from '../../lib/temporada/virada'
import type { Clube, ClubeDaLiga, Divisao, Jogador, LigaResumo, Partida, Trofeu } from '../../tipos/dominio'

interface Props {
  clube: ClubeDaLiga
  liga: LigaResumo
  clubes: readonly Clube[]
  elenco: readonly Jogador[]
  partidas: readonly Partida[]
  trofeus: readonly Trofeu[]
  souCriador: boolean
}

const COLOCACAO = ['Campeão', 'Vice-campeão', '3º lugar', '4º lugar']

function TextoDestino({ destino, divisao }: { destino: DestinoNaVirada; divisao: Divisao }) {
  if (destino.tipo === 'sobe') {
    return (
      <p className="flex items-center gap-2 font-texto text-[15px] font-bold text-gramado">
        <ArrowUp size={16} strokeWidth={3} /> Acesso! Na próxima temporada o clube joga a Série {destino.para}.
      </p>
    )
  }
  if (destino.tipo === 'cai') {
    return (
      <p className="flex items-center gap-2 font-texto text-[15px] font-bold text-perigo">
        <ArrowDown size={16} strokeWidth={3} /> Rebaixado: na próxima temporada o clube joga a Série {destino.para}.
      </p>
    )
  }
  if (destino.tipo === 'serie_d') {
    return (
      <p className="font-texto text-[15px] text-perigo">
        <ArrowDown size={16} strokeWidth={3} className="mr-1 inline" />
        <strong>Zona da Série D.</strong> O clube fica na Série C, mas paga o castigo na virada: perde {Math.round(REGRAS_VIRADA.castigoCaixa * 100)}% do caixa positivo e a moral do
        elenco cai para {REGRAS_VIRADA.castigoMoral}.
      </p>
    )
  }
  return <p className="font-texto text-[15px]">O clube continua na Série {divisao} na próxima temporada.</p>
}

/** Previsao do OVR do veterano se ele continuar (a faixa do sorteio da virada). */
function previsao(j: Jogador): string {
  const min = j.overall + evolucaoDoOvr(j.idade, j.overall, j.potencial, 0.999)
  const max = j.overall + evolucaoDoOvr(j.idade, j.overall, j.potencial, 0)
  return min === max ? `${min}` : `${Math.min(min, max)} a ${Math.max(min, max)}`
}

export function CardFimTemporada({ clube, liga, clubes, elenco, partidas, trofeus, souCriador }: Props) {
  const { repo } = useJogo()
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [confirmarVirada, setConfirmarVirada] = useState(false)
  const porId = new Map(clubes.map((c) => [c.id, c]))
  const nome = (id: string) => porId.get(id)?.nome ?? ''
  const resultados = DIVISOES.map((d) =>
    resultadoDaDivisao(
      d,
      clubes.filter((c) => c.divisao === d).map((c) => c.id),
      partidas,
      nome,
      liga.mataMataAB !== false,
    ),
  )
  const meuResultado = resultados.find((r) => r.divisao === clube.divisao)
  const colocacao = meuResultado ? meuResultado.podio.indexOf(clube.id) : -1
  const destino = destinoNaVirada(clube.id, clube.divisao, resultados)
  const meusTrofeus = trofeus.filter((t) => t.clubeId === clube.id && t.temporada === liga.temporadaAtual)
  const veteranos = elenco.filter((j) => podeAposentar(j.idade)).sort((a, b) => b.idade - a.idade || b.overall - a.overall)
  const tecnicos = clubes.filter((c) => c.donoId).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  const proxima = liga.temporadaAtual + 1
  const pronto = clube.prontoTemporada === proxima
  const faltamProntos = tecnicos.filter((c) => c.prontoTemporada !== proxima)

  const executar = async (acao: () => Promise<unknown>) => {
    setOcupado(true)
    setErro(null)
    try {
      await acao()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu certo. Tente de novo.')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <section className="caixa-rpg space-y-4" aria-label="Fim da temporada">
      <h3 className="titulo-pixel flex flex-wrap items-center gap-2 text-[24px] text-ouro">
        <PartyPopper size={18} /> Fim da temporada {liga.temporadaAtual}
      </h3>

      {/* Campeoes das 3 series */}
      <div className="grid gap-2 sm:grid-cols-3">
        {resultados.map((r) => {
          const campeao = porId.get(r.podio[0] ?? '')
          return (
            <div key={r.divisao} className="flex items-center gap-3 border-4 border-sombra bg-painel-2 p-2">
              <TacaPixel tipo="campeao" escala={2} titulo={`Taça da Série ${r.divisao}`} />
              <div className="min-w-0">
                <p className="titulo-pixel text-[18px] text-apagado">Série {r.divisao}</p>
                {campeao ? (
                  <p className="flex items-center gap-1 font-texto text-[14px] font-bold">
                    <EscudoPixel escudo={campeao.escudo} escala={1} />
                    <span className={`truncate ${campeao.id === clube.id ? 'text-ouro' : campeao.donoId ? 'text-celeste' : ''}`}>{campeao.nome}</span>
                  </p>
                ) : (
                  <p className="font-texto text-[13px] text-apagado">Sem campeão (série sem jogos)</p>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* O meu clube */}
      <div className="space-y-2 border-4 border-sombra p-3">
        <p className="titulo-pixel flex items-center gap-2 text-[20px]">
          <EscudoPixel escudo={clube.escudo} escala={1} /> {clube.nome}
        </p>
        {colocacao >= 0 ? (
          <p className="flex flex-wrap items-center gap-2 font-texto text-[15px]">
            {colocacao === 0 ? <Crown size={16} className="text-ouro" /> : <Medal size={16} className="text-ouro" />}
            <strong>{COLOCACAO[colocacao]} da Série {clube.divisao}!</strong>
            <span className="text-apagado">Premiação de {formatarDinheiro(premiacao(clube.divisao, colocacao + 1, liga.economia))} já está no caixa.</span>
          </p>
        ) : null}
        <TextoDestino destino={destino} divisao={clube.divisao} />
        {meusTrofeus.length > 0 && (
          <div className="flex flex-wrap items-end gap-3">
            {meusTrofeus.map((t) => (
              <span key={t.id} className="flex flex-col items-center gap-1 font-texto text-[12px] text-apagado">
                <TacaPixel tipo={t.tipo} escala={2} titulo={t.descricao} />
                {t.descricao}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Aposentadoria dos veteranos */}
      <div className="space-y-2">
        <p className="titulo-pixel flex items-center gap-2 text-[20px] text-ouro">
          <UserX size={14} /> Quem pendura as chuteiras?
        </p>
        {veteranos.length === 0 ? (
          <p className="font-texto text-[14px] text-apagado">Nenhum jogador com 34 anos ou mais no elenco: ninguém precisa decidir nada.</p>
        ) : (
          <>
            <p className="font-texto text-[13px] text-apagado">
              Veteranos de 34 anos ou mais. Quem continuar faz mais 1 ano e, a partir dos 35, perde força. Quem se aposentar sai do elenco na virada (o elenco não pode
              ficar abaixo de 18: o Mercado repõe). Ídolos com 4 temporadas ou mais no clube ganham Legado: a camisa aposentada ou um lugar de Auxiliar Técnico.
            </p>
            <ul className="space-y-1">
              {veteranos.map((j) => (
                <li key={j.id} className="flex flex-wrap items-center gap-2 border-b-2 border-sombra/40 py-1 font-texto text-[14px]">
                  <span className="selo-pixel !px-1">{j.posicao}</span>
                  <span className="min-w-[8rem] flex-1 font-bold">{j.nome}</span>
                  <span className="text-apagado">{j.idade} anos • OVR {j.overall}</span>
                  <span className="text-apagado">Se continuar: OVR {previsao(j)}</span>
                  <button
                    type="button"
                    className={`botao-pixel !py-1 ${j.vaiAposentar ? 'vermelho' : 'fantasma'}`}
                    aria-pressed={!!j.vaiAposentar}
                    disabled={ocupado}
                    onClick={() => {
                      som.clique()
                      void executar(() => repo.marcarAposentadoria(j.id, !j.vaiAposentar))
                    }}
                  >
                    {j.vaiAposentar ? 'Vai se aposentar' : 'Continua'}
                  </button>
                  {podeTerLegado(j) && (
                    <span className="flex w-full flex-wrap items-center gap-2 pl-8 text-[13px]">
                      <Star size={12} className="text-ouro" /> Ídolo ({temporadasNoClubeAtual(j) + 1} temporadas no clube). Legado:
                      {(['camisa_aposentada', 'auxiliar_tecnico'] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          className={`botao-pixel !py-1 ${j.legadoEscolha === t ? 'azul' : 'fantasma'}`}
                          aria-pressed={j.legadoEscolha === t}
                          disabled={ocupado}
                          title={t === 'camisa_aposentada' ? 'A camisa dele vai para a Sala de Troféus para sempre.' : `+${BONUS_IDOLO_AUXILIAR} nos atributos dos jogadores ${j.posicao} do clube, para sempre.`}
                          onClick={() => {
                            som.clique()
                            void executar(() => repo.escolherLegado(j.id, j.legadoEscolha === t ? null : t))
                          }}
                        >
                          {t === 'camisa_aposentada' ? 'Aposentar a camisa' : `Auxiliar Técnico (+${BONUS_IDOLO_AUXILIAR} ${j.posicao})`}
                        </button>
                      ))}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {/* Prontos e a virada */}
      <div className="space-y-2 border-t-4 border-sombra pt-3">
        <p className="flex flex-wrap items-center gap-2 font-texto text-[14px]">
          <Flag size={14} /> Técnicos prontos para a temporada {proxima}:
          {tecnicos.map((c) => (
            <span key={c.id} className={`selo-pixel !text-sombra ${c.prontoTemporada === proxima ? '!bg-gramado-vivo' : '!bg-ouro-vivo'}`}>
              {c.prontoTemporada === proxima ? <Check size={10} strokeWidth={4} className="mr-1 inline" /> : <Hourglass size={10} className="mr-1 inline" />}
              {c.sigla}
            </span>
          ))}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {!pronto && (
            <button
              type="button"
              className="botao-pixel verde"
              disabled={ocupado}
              onClick={() => {
                som.confirmar()
                void executar(() => repo.confirmarVirada(liga.id))
              }}
            >
              <Check size={14} strokeWidth={3} /> Estou pronto
            </button>
          )}
          {pronto && !souCriador && <span className="font-texto text-[14px] text-apagado">Pronto! Agora é com o criador da liga.</span>}
          {souCriador &&
            (confirmarVirada ? (
              <span className="flex flex-wrap items-center gap-2 font-texto text-[13px]">
                {faltamProntos.length > 0 ? `Ainda não confirmaram: ${faltamProntos.map((c) => c.sigla).join(', ')}. ` : ''}
                Aposentadorias, idade, acesso e rebaixamento são aplicados e o calendário novo é sorteado.
                <button
                  type="button"
                  className="botao-pixel verde !py-1"
                  disabled={ocupado}
                  onClick={() => {
                    som.confirmar()
                    void executar(() => repo.virarTemporada(liga.id))
                  }}
                >
                  Começar
                </button>
                <button type="button" className="botao-pixel fantasma !py-1" onClick={() => setConfirmarVirada(false)}>
                  Ainda não
                </button>
              </span>
            ) : (
              <button type="button" className="botao-pixel grande" disabled={ocupado} onClick={() => setConfirmarVirada(true)}>
                <Trophy size={16} strokeWidth={3} /> Começar a temporada {proxima}
              </button>
            ))}
        </div>
      </div>
      {erro && <p className="font-texto text-[14px] font-bold text-perigo">{erro}</p>}
    </section>
  )
}
