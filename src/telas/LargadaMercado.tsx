// Lobby: largada do Mercado Inicial. O criador abre quando todos terminaram a Forja (as vagas fecham);
// os amigos veem quem falta e, com o Mercado aberto, um atalho direto para ele.
import { Check, Gavel, Hourglass } from 'lucide-react'
import { useState } from 'react'
import { useJogo } from '../contexto/useJogo'
import { situacaoLargada } from '../lib/mercado'
import { navegar } from '../lib/rota'
import { som } from '../lib/som'
import type { Clube, LigaResumo } from '../tipos/dominio'
import { usePulso } from '../contexto/usePulso'

export function LargadaMercado({ liga, clubes, meuClube, souCriador }: { liga: LigaResumo; clubes: Clube[]; meuClube: Clube | null; souCriador: boolean }) {
  const { repo, avisar } = useJogo()
  const [abrindo, setAbrindo] = useState(false)
  const pulsoMercado = usePulso(liga.id, 'ir_mercado')

  if (liga.status === 'mercado') {
    return (
      <section className="caixa-rpg mb-5 flex flex-wrap items-center justify-between gap-3" aria-label="Mercado Inicial">
        <p className="font-texto text-[16px] font-extrabold text-gramado">O Mercado Inicial está aberto! As vagas foram fechadas.</p>
        {meuClube && (
          <button
            type="button"
            className={`botao-pixel verde ${pulsoMercado.classe}`}
            onClick={() => {
              pulsoMercado.usar()
              navegar({ tela: 'sede', ligaId: liga.id, aba: 'mercado' })
            }}
          >
            <Gavel size={16} strokeWidth={3} /> Ir para o Mercado
          </button>
        )}
      </section>
    )
  }
  if (liga.status !== 'lobby') return null

  const humanos = clubes.filter((c) => c.donoId !== null).sort((a, b) => a.vaga - b.vaga)
  const largada = situacaoLargada(clubes)

  const abrir = async () => {
    setAbrindo(true)
    try {
      await repo.abrirMercado(liga.id)
      som.fanfarra()
      avisar('Mercado aberto! Todos para a Sala do Mercado: o relógio da 1ª rodada (15 minutos) só começa quando todos estiverem prontos.', 'sucesso')
      navegar({ tela: 'sede', ligaId: liga.id, aba: 'mercado' })
    } catch (e) {
      som.erro()
      avisar(e instanceof Error ? e.message : 'Não foi possível abrir o Mercado.', 'erro')
    } finally {
      setAbrindo(false)
    }
  }

  return (
    <section className="caixa-rpg mb-5" aria-label="Largada do Mercado">
      <h2 className="titulo-pixel text-[30px] text-ouro">Mercado Inicial</h2>
      <p className="font-texto text-[15px] text-apagado">
        {souCriador
          ? 'Quando todos os amigos terminarem a Forja, abra o Mercado. As vagas fecham e todos entram na Sala do Mercado; a 1ª rodada começa quando todos estiverem prontos.'
          : `O Mercado abre quando ${liga.criadorApelido} der a largada, depois que todos terminarem a Forja.`}
      </p>
      {humanos.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {humanos.map((c) => (
            <li
              key={c.id}
              className={`flex items-center gap-1 border-4 px-2 py-1 font-texto text-[14px] font-extrabold ${c.forjaConcluida ? 'border-sombra bg-gramado-vivo text-sombra' : 'border-sombra bg-painel-2'}`}
            >
              {c.forjaConcluida ? <Check size={14} strokeWidth={4} /> : <Hourglass size={14} strokeWidth={3} />}
              {c.nome} {c.forjaConcluida ? '' : '(na Forja)'}
            </li>
          ))}
        </ul>
      )}
      {souCriador && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" className="botao-pixel grande verde" disabled={!largada.pode || abrindo} onClick={() => void abrir()}>
            <Gavel size={18} strokeWidth={3} /> {abrindo ? 'Abrindo...' : 'Abrir o Mercado'}
          </button>
          {largada.motivo && <span className="font-texto text-[14px] text-perigo">{largada.motivo}</span>}
        </div>
      )}
    </section>
  )
}
