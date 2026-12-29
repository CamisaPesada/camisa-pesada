// Resumo do Elenco clicavel (pedido do dono em 2026-12-29): as 6 posicoes com o numero, o melhor OVR e a
// energia media, e o card inteiro abre o elenco completo (posicao com o lado, nome, idade, OVR, energia,
// DM, cartoes, contrato e salario). So informa.
import { Users } from 'lucide-react'
import { useState } from 'react'
import { BarraPixel } from '../../componentes/BarraPixel'
import { FaixaDoCard } from '../../componentes/FaixaDoCard'
import { Modal } from '../../componentes/Modal'
import { SeloLado } from '../../componentes/SeloLado'
import { ELENCO_MINIMO } from '../../lib/economia'
import { formatarDinheiro } from '../../lib/formatacao'
import { NOME_POSICAO, POSICOES, type ClubeDaLiga, type Jogador } from '../../tipos/dominio'

const energia = (j: Jogador) => j.energia ?? 100

function situacao(j: Jogador): { texto: string; cor: string } | null {
  if ((j.lesaoRodadas ?? 0) > 0) return { texto: `DM ${j.lesaoRodadas}r`, cor: '!bg-perigo-vivo !text-white' }
  if ((j.suspensoRodadas ?? 0) > 0) return { texto: 'Suspenso', cor: '!bg-perigo-vivo !text-white' }
  if ((j.amarelosAcumulados ?? 0) >= 2) return { texto: `${j.amarelosAcumulados} amarelos`, cor: '!bg-ouro-vivo !text-sombra' }
  if (energia(j) < 70) return { texto: 'Cansado', cor: '!bg-ouro-vivo !text-sombra' }
  return null
}

export function ResumoElenco({ clube, elenco }: { clube: ClubeDaLiga; elenco: Jogador[] }) {
  const [aberto, setAberto] = useState(false)
  const folha = elenco.reduce((s, j) => s + j.salario, 0)
  const media = elenco.length ? Math.round(elenco.reduce((s, j) => s + j.overall, 0) / elenco.length) : 0
  const ordenado = [...elenco].sort((a, b) => POSICOES.indexOf(a.posicao) - POSICOES.indexOf(b.posicao) || b.overall - a.overall)
  return (
    <section className="caixa-rpg" aria-label="Resumo do Elenco">
      <FaixaDoCard
        icone={Users}
        cor="vinho"
        titulo="Resumo do Elenco"
        extra={
          <span className={`selo-pixel ${elenco.length >= ELENCO_MINIMO ? '!bg-gramado-vivo !text-sombra' : '!bg-perigo-vivo !text-white'}`} title={`Mínimo obrigatório: ${ELENCO_MINIMO} atletas`}>
            {elenco.length}/{ELENCO_MINIMO}
          </span>
        }
      />
      {elenco.length === 0 ? (
        <p className="font-texto text-[15px] text-apagado">Vestiário vazio. Os primeiros reforços do {clube.sigla} chegam no Mercado Inicial.</p>
      ) : (
        <button type="button" className="group block w-full border-0 bg-transparent p-0 text-left" onClick={() => setAberto(true)} aria-label="Ver o elenco completo">
          <span className="mb-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
            {POSICOES.map((p) => {
              const daPos = elenco.filter((j) => j.posicao === p)
              const melhor = daPos.reduce((m, j) => Math.max(m, j.overall), 0)
              const en = daPos.length ? Math.round(daPos.reduce((s, j) => s + energia(j), 0) / daPos.length) : 0
              return (
                <span key={p} className="flex flex-col items-center gap-1 border-4 border-sombra bg-noite-2 px-1 py-2 transition group-hover:-translate-y-0.5" title={`${NOME_POSICAO[p]}: ${daPos.length}`}>
                  <span className="titulo-pixel text-[20px] text-apagado">{p}</span>
                  <span className="titulo-pixel text-[26px] leading-none">{daPos.length}</span>
                  <span className="font-texto text-[11px] font-extrabold text-apagado">{melhor ? `melhor ${melhor}` : '—'}</span>
                  {daPos.length > 0 && <BarraPixel valor={en} largura={56} segmentos={6} />}
                </span>
              )
            })}
          </span>
          <span className="flex flex-wrap items-center justify-between gap-2 font-texto text-[15px]">
            <span>
              OVR médio {media} • Folha {formatarDinheiro(folha)}/rodada
            </span>
            <span className="botao-pixel !py-1 !text-[13px]">Ver o elenco completo ›</span>
          </span>
        </button>
      )}
      <Modal aberto={aberto} titulo={`Elenco do ${clube.nome}`} aoFechar={() => setAberto(false)} largura="xl">
        <div className="max-h-[70vh] overflow-auto">
          <table className="tabela-pixel w-full font-texto text-[14px]">
            <thead>
              <tr>
                <th>Pos.</th>
                <th className="text-left">Jogador</th>
                <th>Idade</th>
                <th>OVR</th>
                <th>Energia</th>
                <th>Situação</th>
                <th>Contrato</th>
                <th>Salário</th>
              </tr>
            </thead>
            <tbody>
              {ordenado.map((j) => {
                const s = situacao(j)
                return (
                  <tr key={j.id}>
                    <td className="whitespace-nowrap text-center font-extrabold">
                      {j.posicao} <SeloLado realId={j.realId} />
                    </td>
                    <td className="font-extrabold">{j.nome}</td>
                    <td className="text-center">{j.idade}</td>
                    <td className="titulo-pixel text-center text-[20px]">{j.overall}</td>
                    <td>
                      <span className="flex items-center justify-center gap-1">
                        <BarraPixel valor={energia(j)} largura={60} segmentos={6} />
                        <span className="w-7 text-right text-[12px]">{energia(j)}</span>
                      </span>
                    </td>
                    <td className="text-center">{s ? <span className={`selo-pixel !text-[11px] ${s.cor}`}>{s.texto}</span> : <span className="text-apagado">ok</span>}</td>
                    <td className="text-center">{j.contratoAte ? `até T${j.contratoAte}` : '—'}</td>
                    <td className="whitespace-nowrap text-right">{formatarDinheiro(j.salario)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Modal>
    </section>
  )
}
