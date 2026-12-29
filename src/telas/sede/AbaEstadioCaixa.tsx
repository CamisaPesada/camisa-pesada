// Aba 4 da Sede: estadio evolutivo (4 setores, niveis 1 a 5, obras pagas), Banco, previsao da rodada
// e extrato financeiro da temporada (economia decidida pelo dono em 2026-12-16).
import { Building2, CloudSun, Hammer, Lightbulb, Sprout, Stethoscope } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { AvisoVermelho } from '../../componentes/AvisoVermelho'
import { BarraPixel } from '../../componentes/BarraPixel'
import { Dica } from '../../componentes/Dica'
import { EstadioPixel } from '../../componentes/EstadioPixel'
import { lerRegiao } from '../../lib/estadio/cenario'
import { CHANCES_CLIMA, ILUMINACAO_MINIMA_NOITE, NOME_TEMPO, TEMPOS, noitePermitida } from '../../lib/estadio/clima'
import { NOME_ESTADIO_ESPECIAL } from '../../lib/estadio/clubesReais'
import { VISTAS_ESTADIO, type SetorEstadio, type VistaEstadio } from '../../lib/estadio/comum'
import { configInicialLaboratorio, type ConfigLaboratorio } from '../../lib/estadio/laboratorio'
import { DURACAO_OBRA_RODADAS, NIVEL_MAXIMO_ESTADIO, NOME_SETOR, campeonatoEmAndamento, niveisComProximo } from '../../lib/estadio/obras'
import { NOME_VISTA } from '../../lib/estadio/desenhar'
import { salvarVista, vistaSalva } from '../../lib/estadio/preferencia'
import { regiaoDaUf } from '../../lib/cidades'
import { CAPACIDADE_ARQUIBANCADA, NOME_NIVEL_ESTADIO } from '../../lib/economia'
import { custoProximaObra, problemaParaComecarObra } from '../../lib/financas'
import { useJogo } from '../../contexto/useJogo'
import { som } from '../../lib/som'
import { formatarDinheiro, formatarNumero } from '../../lib/formatacao'
import { ferramentasDeTeste } from '../../dados/ambiente'
import type { ClubeDaLiga, Jogador, LigaResumo, NivelEstadio } from '../../tipos/dominio'
import { FinancasDaTemporada } from './FinancasDaTemporada'
import { LaboratorioEstadio } from './LaboratorioEstadio'
import { PainelBanco } from './PainelBanco'
import { PainelIngresso } from './PainelIngresso'

interface Setor {
  chave: keyof NivelEstadio
  nome: string
  icone: ReactNode
  efeito: (nivel: number) => string
}

const SETORES: readonly Setor[] = [
  {
    chave: 'arquibancada',
    nome: 'Arquibancadas',
    icone: <Building2 size={16} />,
    efeito: (n) => `Capacidade ${formatarNumero(CAPACIDADE_ARQUIBANCADA[n])} torcedores. Mais público = mais bilheteria (na obra, cai 25%).`,
  },
  {
    chave: 'gramado',
    nome: 'Gramado',
    icone: <Sprout size={16} />,
    efeito: (n) =>
      n <= 2
        ? 'Esburacado: favorece o jogo físico e DOBRA o risco de lesão.'
        : n === 5
          ? 'Tapete: bônus em passes rápidos e controle de bola.'
          : 'Regular: sem bônus nem penalidade.',
  },
  {
    chave: 'ct',
    nome: 'CT & DM',
    icone: <Stethoscope size={16} />,
    efeito: (n) => `Recuperação de energia +${(n - 1) * 5}% entre rodadas e lesões ${(n - 1) * 10}% mais curtas.`,
  },
  {
    chave: 'iluminacao',
    nome: 'Iluminação',
    icone: <Lightbulb size={16} />,
    efeito: (n) =>
      n <= 1 ? 'Sem refletores: só jogos de dia.' : `Jogos noturnos liberados: +${(n - 1) * 5}% de cota de TV e intimidação ao visitante.`,
  },
]

const mensagem = (e: unknown, padrao: string) => (e instanceof Error ? e.message : padrao)

export function AbaEstadioCaixa({ clube, liga, elenco }: { clube: ClubeDaLiga; liga: LigaResumo; elenco: readonly Jogador[] }) {
  const { repo, avisar } = useJogo()
  const [confirmandoObra, setConfirmandoObra] = useState<SetorEstadio | null>(null)
  const [enviando, setEnviando] = useState(false)
  const comecarObra = async (setor: SetorEstadio) => {
    setEnviando(true)
    try {
      await repo.iniciarObra(clube.id, setor)
      som.confirmar()
      avisar(`Obra começou: ${NOME_SETOR[setor]} fica pronto em ${DURACAO_OBRA_RODADAS} rodadas.`, 'sucesso')
      setPrevia(null)
    } catch (e) {
      som.erro()
      avisar(mensagem(e, 'Não foi possível começar a obra.'), 'erro')
    } finally {
      setEnviando(false)
      setConfirmandoObra(null)
    }
  }
  const nivelGeral = Math.min(...Object.values(clube.estadio))
  const [vista, setVista] = useState<VistaEstadio>(vistaSalva)
  const regiao = lerRegiao(regiaoDaUf(clube.estado))
  // "Ver como fica": mostra no desenho o proximo nivel de um setor, antes de pagar a obra
  const [previa, setPrevia] = useState<SetorEstadio | null>(null)
  const [laboratorio, setLaboratorio] = useState<ConfigLaboratorio | null>(null)
  const escolherVista = (v: VistaEstadio) => {
    setVista(v)
    salvarVista(v)
  }
  const niveisDesenho = laboratorio?.niveis ?? (previa ? niveisComProximo(clube.estadio, previa) : clube.estadio)
  const chances = CHANCES_CLIMA[regiao]
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
      <section className="caixa-rpg">
        <h2 className="titulo-pixel mb-1 text-[30px] text-ouro">{clube.nomeEstadio}</h2>
        <p className="mb-4 font-texto text-[14px] text-apagado">
          {NOME_NIVEL_ESTADIO[nivelGeral]} • {formatarNumero(CAPACIDADE_ARQUIBANCADA[clube.estadio.arquibancada])} lugares
        </p>
        <div className="abas-coladas flex flex-wrap gap-1" role="group" aria-label="Vista do estádio">
          {VISTAS_ESTADIO.map((v) => (
            <button key={v} type="button" className="aba-pixel" aria-pressed={vista === v} onClick={() => escolherVista(v)}>
              {NOME_VISTA[v].letra}. {NOME_VISTA[v].nome}
            </button>
          ))}
        </div>
        <EstadioPixel
          niveis={niveisDesenho}
          regiao={laboratorio?.regiao ?? regiao}
          cores={clube.uniformeTitular.cores}
          nome={laboratorio?.especial ? NOME_ESTADIO_ESPECIAL[laboratorio.especial] : clube.nomeEstadio}
          vista={vista}
          obra={laboratorio ? laboratorio.obra : (clube.obra?.setor ?? null)}
          clima={laboratorio?.clima ?? null}
          especial={laboratorio?.especial ?? null}
          escala={2}
        />
        {previa && !laboratorio ? (
          <p className="mt-2 flex flex-wrap items-center gap-2 font-texto text-[14px] font-bold text-celeste" role="status">
            Prévia: {NOME_SETOR[previa]} no nível {niveisDesenho[previa]} (ainda não construído).
            <button type="button" className="chip-pixel" onClick={() => setPrevia(null)}>
              Ver o atual
            </button>
          </p>
        ) : (
          <p className="mt-2 font-texto text-[13px] text-apagado">
            {NOME_VISTA[vista].descricao} Cenário: região {laboratorio?.regiao ?? regiao}.
          </p>
        )}
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {SETORES.map((s) => {
            const nivel = clube.estadio[s.chave]
            const noMaximo = nivel >= NIVEL_MAXIMO_ESTADIO
            const emObra = clube.obra?.setor === s.chave
            const custo = custoProximaObra(clube.estadio, s.chave)
            const problema = problemaParaComecarObra(liga.status, clube.estadio, clube.obra, s.chave, clube.caixa)
            return (
              <article key={s.chave} className={`flex flex-col border-4 bg-noite-2 p-3 ${emObra ? 'border-ouro' : 'border-sombra'}`} aria-label={s.nome}>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="titulo-pixel flex items-center gap-2 text-[20px]">
                    {s.icone} {s.nome}
                  </span>
                  <Dica texto={`Nível ${nivel} de 5`}>
                    <BarraPixel valor={nivel} maximo={5} segmentos={5} cores="ouro" largura={80} />
                  </Dica>
                </div>
                <p className="font-texto text-[14px]">{s.efeito(nivel)}</p>
                {noMaximo ? (
                  <p className="mt-auto pt-2 font-texto text-[13px] font-bold text-ouro">Nível máximo.</p>
                ) : emObra ? (
                  <p className="mt-auto flex items-center gap-2 pt-2 font-texto text-[14px] font-bold text-ouro" role="status">
                    <Hammer size={16} /> Em obra: nível {nivel + 1} pronto em {clube.obra?.rodadasRestantes ?? DURACAO_OBRA_RODADAS}{' '}
                    {clube.obra?.rodadasRestantes === 1 ? 'rodada' : 'rodadas'}.
                  </p>
                ) : (
                  <div className="mt-auto pt-2">
                    <p className="mb-1 font-texto text-[13px] text-apagado">Nível {nivel + 1}: {s.efeito(nivel + 1)}</p>
                    <p className="mb-2 font-texto text-[14px] font-bold">
                      Obra: {formatarDinheiro(custo ?? 0)} • {DURACAO_OBRA_RODADAS} rodadas
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="chip-pixel"
                        aria-pressed={previa === s.chave}
                        disabled={laboratorio !== null}
                        onClick={() => setPrevia(previa === s.chave ? null : s.chave)}
                      >
                        Ver como fica
                      </button>
                      {campeonatoEmAndamento(liga.status) &&
                        (confirmandoObra === s.chave ? (
                          <>
                            <button type="button" className="chip-pixel !border-gramado font-bold" disabled={enviando} onClick={() => void comecarObra(s.chave)}>
                              Confirmar {formatarDinheiro(custo ?? 0)}
                            </button>
                            <button type="button" className="chip-pixel" disabled={enviando} onClick={() => setConfirmandoObra(null)}>
                              Cancelar
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="chip-pixel"
                            disabled={problema !== null || enviando}
                            title={problema ?? undefined}
                            onClick={() => setConfirmandoObra(s.chave)}
                          >
                            <Hammer size={14} className="mr-1 inline" />
                            Construir
                          </button>
                        ))}
                    </div>
                  </div>
                )}
              </article>
            )
          })}
        </div>
        <p className="mt-4 font-texto text-[13px] text-apagado">
          {campeonatoEmAndamento(liga.status)
            ? clube.obra
              ? `Uma obra por vez: espere ${NOME_SETOR[clube.obra.setor]} ficar pronto para começar outra.`
              : `Cada obra é paga na hora e leva ${DURACAO_OBRA_RODADAS} rodadas, uma por vez. Na obra da arquibancada, o público cai 25%.`
            : `Obras liberadas quando o campeonato começar: o caixa de agora é do Leilão. Cada obra leva ${DURACAO_OBRA_RODADAS} rodadas, uma por vez.`}
        </p>
        <section className="mt-4 border-4 border-sombra bg-noite-2 p-3" aria-label="Clima dos jogos em casa">
          <h3 className="titulo-pixel mb-1 flex items-center gap-2 text-[20px]">
            <CloudSun size={18} /> Clima dos jogos em casa
          </h3>
          <p className="font-texto text-[14px]">
            Sorteado a cada partida, com as chances da região {regiao}:{' '}
            {TEMPOS.map((t) => `${NOME_TEMPO[t]} ${chances[t]}%`).join(' • ')}.
          </p>
          <p className="mt-1 font-texto text-[13px] text-apagado">
            {noitePermitida(clube.estadio.iluminacao)
              ? 'Com refletores, também há jogos à noite.'
              : `Jogos à noite só com Iluminação no nível ${ILUMINACAO_MINIMA_NOITE}.`}{' '}
            Em chuva pesada ou neblina, o time da casa está acostumado e o visitante cansa mais.
          </p>
        </section>
        {ferramentasDeTeste &&
          (laboratorio ? (
            <LaboratorioEstadio config={laboratorio} aoMudar={setLaboratorio} aoVoltar={() => setLaboratorio(null)} />
          ) : (
            <button
              type="button"
              className="chip-pixel mt-4"
              onClick={() => {
                setPrevia(null)
                setLaboratorio(configInicialLaboratorio(regiao, clube.estadio))
              }}
            >
              Abrir o Laboratório do Estádio (teste)
            </button>
          ))}
      </section>

      <div className="flex flex-col gap-6">
        <AvisoVermelho clube={clube} liga={liga} elenco={elenco} />
        <FinancasDaTemporada clube={clube} liga={liga} elenco={elenco} />
        <PainelIngresso clube={clube} />
        <PainelBanco clube={clube} liga={liga} />
      </div>
    </div>
  )
}
