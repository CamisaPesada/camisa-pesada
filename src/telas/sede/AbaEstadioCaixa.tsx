// Aba 4 da Sede: estadio evolutivo (4 setores, niveis 1 a 5) e extrato financeiro da temporada.
import { Building2, Lightbulb, Sprout, Stethoscope } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { BarraPixel } from '../../componentes/BarraPixel'
import { Dica } from '../../componentes/Dica'
import { EstadioPixel } from '../../componentes/EstadioPixel'
import { lerRegiao } from '../../lib/estadio/cenario'
import { VISTAS_ESTADIO, type VistaEstadio } from '../../lib/estadio/comum'
import { NOME_VISTA } from '../../lib/estadio/desenhar'
import { salvarVista, vistaSalva } from '../../lib/estadio/preferencia'
import { regiaoDaUf } from '../../lib/cidades'
import { CAPACIDADE_ARQUIBANCADA, NOME_NIVEL_ESTADIO } from '../../lib/economia'
import { formatarDinheiro, formatarNumero } from '../../lib/formatacao'
import type { Clube, LigaResumo, NivelEstadio } from '../../tipos/dominio'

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
    efeito: (n) => `Capacidade ${formatarNumero(CAPACIDADE_ARQUIBANCADA[n])} torcedores. Mais público = mais bilheteria.`,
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
  const escolherVista = (v: VistaEstadio) => {
    setVista(v)
    salvarVista(v)
  }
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
          niveis={clube.estadio}
          regiao={regiao}
          cores={clube.uniformeTitular.cores}
          nome={clube.nomeEstadio}
          vista={vista}
          escala={2}
        />
        <p className="mt-2 font-texto text-[13px] text-apagado">
          {NOME_VISTA[vista].descricao} Cenário: região {regiao}.
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {SETORES.map((s) => {
            const nivel = clube.estadio[s.chave]
            return (
              <article key={s.chave} className="border-4 border-sombra bg-noite-2 p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="titulo-pixel flex items-center gap-2 text-[20px]">
                    {s.icone} {s.nome}
                  </span>
                  <Dica texto={`Nível ${nivel} de 5`}>
                    <BarraPixel valor={nivel} maximo={5} segmentos={5} cores="ouro" largura={80} />
                  </Dica>
                </div>
                <p className="font-texto text-[14px]">{s.efeito(nivel)}</p>
              </article>
            )
          })}
        </div>
        <p className="mt-4 font-texto text-[13px] text-apagado">
          As obras de evolução são pagas com bilheteria e premiações conquistadas durante a temporada.
        </p>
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
