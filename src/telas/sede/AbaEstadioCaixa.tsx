// Aba 4 da Sede: estadio evolutivo (4 setores, niveis 1 a 5) e extrato financeiro da temporada.
import { Building2, CloudSun, Lightbulb, Sprout, Stethoscope } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { BarraPixel } from '../../componentes/BarraPixel'
import { Dica } from '../../componentes/Dica'
import { EstadioPixel } from '../../componentes/EstadioPixel'
import { lerRegiao } from '../../lib/estadio/cenario'
import { CHANCES_CLIMA, ILUMINACAO_MINIMA_NOITE, NOME_TEMPO, TEMPOS, noitePermitida } from '../../lib/estadio/clima'
import { NOME_ESTADIO_ESPECIAL } from '../../lib/estadio/clubesReais'
import { VISTAS_ESTADIO, type SetorEstadio, type VistaEstadio } from '../../lib/estadio/comum'
import { configInicialLaboratorio, type ConfigLaboratorio } from '../../lib/estadio/laboratorio'
import { DURACAO_OBRA_RODADAS, NIVEL_MAXIMO_ESTADIO, NOME_SETOR, niveisComProximo, problemaNaObra } from '../../lib/estadio/obras'
import { NOME_VISTA } from '../../lib/estadio/desenhar'
import { salvarVista, vistaSalva } from '../../lib/estadio/preferencia'
import { regiaoDaUf } from '../../lib/cidades'
import { CAPACIDADE_ARQUIBANCADA, NOME_NIVEL_ESTADIO } from '../../lib/economia'
import { formatarDinheiro, formatarNumero } from '../../lib/formatacao'
import { ferramentasDeTeste } from '../../dados/ambiente'
import type { Clube, LigaResumo, NivelEstadio } from '../../tipos/dominio'
import { LaboratorioEstadio } from './LaboratorioEstadio'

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

export function AbaEstadioCaixa({ clube, liga }: { clube: Clube; liga: LigaResumo }) {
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
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Vista do estádio">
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
          obra={laboratorio?.obra ?? null}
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
            return (
              <article key={s.chave} className="flex flex-col border-4 border-sombra bg-noite-2 p-3">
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
                ) : (
                  <div className="mt-auto pt-2">
                    <p className="mb-1 font-texto text-[13px] text-apagado">Nível {nivel + 1}: {s.efeito(nivel + 1)}</p>
                    <button
                      type="button"
                      className="chip-pixel"
                      aria-pressed={previa === s.chave}
                      disabled={laboratorio !== null}
                      onClick={() => setPrevia(previa === s.chave ? null : s.chave)}
                    >
                      Ver como fica no nível {nivel + 1}
                    </button>
                  </div>
                )}
              </article>
            )
          })}
        </div>
        <p className="mt-4 font-texto text-[13px] text-apagado">
          {problemaNaObra(liga.status, clube.estadio, null, 'arquibancada') ?? 'Escolha um setor para a próxima obra.'} Cada obra leva{' '}
          {DURACAO_OBRA_RODADAS} rodadas, uma por vez, paga com bilheteria e premiações; o custo de cada nível entra junto com a economia do jogo.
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

      <section className="caixa-rpg h-fit">
        <h3 className="titulo-pixel mb-3 text-[20px] text-ouro">Extrato — Temporada {liga.temporadaAtual}</h3>
        <table className="tabela-pixel">
          <thead>
            <tr>
              <th>Lançamento</th>
              <th className="!text-right">Valor</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Orçamento inicial da diretoria</td>
              <td className="whitespace-nowrap text-right text-gramado">+{formatarDinheiro(liga.orcamentoInicial)}</td>
            </tr>
            {clube.caixa !== liga.orcamentoInicial && (
              <tr>
                <td>Movimentações do mercado</td>
                <td className={`whitespace-nowrap text-right ${clube.caixa - liga.orcamentoInicial >= 0 ? 'text-gramado' : 'text-perigo'}`}>
                  {formatarDinheiro(clube.caixa - liga.orcamentoInicial)}
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr>
              <td className="titulo-pixel !pt-3 text-[20px]">Saldo em caixa</td>
              <td className="whitespace-nowrap !pt-3 text-right font-texto text-[18px] text-ouro">{formatarDinheiro(clube.caixa)}</td>
            </tr>
          </tfoot>
        </table>
        <p className="mt-3 font-texto text-[13px] text-apagado">
          A cada rodada entram aqui bilheteria e cota de TV, e saem salários e viagens.
        </p>
      </section>
    </div>
  )
}
