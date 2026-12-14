// Aba 3 da Sede: classificacao Serie A / Serie B (G4 verde, Z4 vermelho) e chaveamento do Mata-Mata.
import { useState } from 'react'
import { EscudoPixel } from '../../componentes/EscudoPixel'
import type { Clube, Divisao, LigaResumo } from '../../tipos/dominio'

interface Props {
  clube: Clube
  liga: LigaResumo
  clubes: Clube[]
}

function Chaveamento({ divisao }: { divisao: Divisao }) {
  const caixa = (texto: string) => (
    <span className="block border-4 border-sombra bg-noite-2 px-3 py-2 font-pixel text-[14px]">{texto}</span>
  )
  return (
    <section className="caixa-rpg">
      <h3 className="titulo-pixel mb-4 text-[8px] text-ouro">Mata-Mata do G4 — Série {divisao}</h3>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="space-y-4">
          <div>
            <p className="titulo-pixel mb-1 text-[8px] text-apagado">Semifinal 1</p>
            {caixa('1º colocado')}
            {caixa('4º colocado')}
          </div>
          <div>
            <p className="titulo-pixel mb-1 text-[8px] text-apagado">Semifinal 2</p>
            {caixa('2º colocado')}
            {caixa('3º colocado')}
          </div>
        </div>
        <span className="titulo-pixel text-[16px] text-apagado">→</span>
        <div>
          <p className="titulo-pixel mb-1 text-[8px] text-ouro">Final</p>
          {caixa('Vencedor SF1')}
          {caixa('Vencedor SF2')}
          <p className="mt-2 font-pixel text-[13px] text-apagado">Premiação para campeão, vice, 3º e 4º.</p>
        </div>
      </div>
    </section>
  )
}

export function AbaLigaMapa({ clube, liga, clubes }: Props) {
  const [divisao, setDivisao] = useState<Divisao>(clube.divisao)
  // Antes da 1a rodada todos tem 0 pontos: ordem alfabetica
  const tabela = clubes.filter((c) => c.divisao === divisao).sort((a, b) => a.nome.localeCompare(b.nome))

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
      <section className="caixa-rpg">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {(['A', 'B'] as const).map((d) => (
            <button key={d} type="button" className="aba-pixel !border-b-4" aria-selected={divisao === d} onClick={() => setDivisao(d)}>
              Série {d}
            </button>
          ))}
          <span className="ml-auto font-pixel text-[13px] text-apagado">
            Temporada {liga.temporadaAtual} • {liga.formato === 'turno_unico' ? '19' : '38'} rodadas
          </span>
        </div>
        <div className="mb-3 flex flex-wrap gap-3 font-pixel text-[13px]">
          <span className="flex items-center gap-1">
            <span className="inline-block h-3 w-3 bg-gramado" /> G4: Mata-Mata{divisao === 'B' ? ' + acesso' : ''}
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-3 w-3 bg-perigo" /> Z4: {divisao === 'A' ? 'rebaixamento' : 'fim da tabela'}
          </span>
        </div>
        <div className="overflow-x-auto border-4 border-sombra">
          <table className="tabela-pixel">
            <thead>
              <tr>
                <th>#</th>
                <th>Clube</th>
                <th>P</th>
                <th>J</th>
                <th>V</th>
                <th>E</th>
                <th>D</th>
                <th>GP</th>
                <th>GC</th>
                <th>SG</th>
              </tr>
            </thead>
            <tbody>
              {tabela.map((c, i) => {
                const pos = i + 1
                const faixa = pos <= 4 ? 'border-l-gramado' : pos > tabela.length - 4 ? 'border-l-perigo' : 'border-l-transparent'
                const meu = c.id === clube.id
                return (
                  <tr key={c.id} className={meu ? 'bg-painel-2' : ''}>
                    <td className={`border-l-8 ${faixa}`}>{pos}</td>
                    <td>
                      <span className="flex items-center gap-2">
                        <EscudoPixel escudo={c.escudo} escala={1} />
                        <span className={meu ? 'text-ouro' : c.donoId ? 'text-celeste' : ''}>{c.nome}</span>
                      </span>
                    </td>
                    <td className="text-ouro">0</td>
                    <td>0</td>
                    <td>0</td>
                    <td>0</td>
                    <td>0</td>
                    <td>0</td>
                    <td>0</td>
                    <td>0</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 font-pixel text-[13px] text-apagado">
          Nomes em azul = clubes de amigos. O Mapa do Brasil com as rotas de viagem abre junto com o calendário.
        </p>
      </section>
      <div className="space-y-6">
        <Chaveamento divisao={divisao} />
        <section className="caixa-rpg">
          <h3 className="titulo-pixel mb-2 text-[8px] text-ouro">Acesso e Rebaixamento</h3>
          <p className="font-pixel text-[15px]">Os 4 últimos da Série A caem. Os 4 primeiros da Série B sobem.</p>
          <h3 className="titulo-pixel mb-2 mt-4 text-[8px] text-ouro">Histórico de Campeões</h3>
          <p className="font-pixel text-[15px] text-apagado">Temporada {liga.temporadaAtual} em disputa. O primeiro campeão ainda vai nascer.</p>
        </section>
      </div>
    </div>
  )
}
