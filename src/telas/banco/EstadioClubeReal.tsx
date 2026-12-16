// Estadio de um clube real no Banco de Dados: as 3 vistas, os niveis dos 4 setores e o selo dos
// estadios com desenho proprio (Maracana, Mineirao...). Decisao do dono em 2026-12-15.
import { useState } from 'react'
import { EstadioPixel } from '../../componentes/EstadioPixel'
import type { BancoMontado } from '../../lib/bancoDeDados'
import { uniformeDoClubeReal } from '../../lib/bancoDeDados'
import type { ClubeReal } from '../../lib/baseReal'
import { regiaoDaUf } from '../../lib/cidades'
import { lerRegiao } from '../../lib/estadio/cenario'
import { estadioEspecialDoClube, niveisNoBanco, nomeDoEstadioReal } from '../../lib/estadio/clubesReais'
import { VISTAS_ESTADIO, type VistaEstadio } from '../../lib/estadio/comum'
import { NOME_VISTA } from '../../lib/estadio/desenhar'
import { NOME_SETOR } from '../../lib/estadio/obras'
import { salvarVista, vistaSalva } from '../../lib/estadio/preferencia'
import { formatarNumero } from '../../lib/formatacao'
import type { NivelEstadio } from '../../tipos/dominio'

export function EstadioClubeReal({ clube, banco }: { clube: ClubeReal; banco: BancoMontado }) {
  const [vista, setVista] = useState<VistaEstadio>(vistaSalva)
  const niveis = niveisNoBanco(banco, clube)
  if (!niveis) return null
  const especial = estadioEspecialDoClube(clube.id)
  const nome = nomeDoEstadioReal(clube)
  const escolher = (v: VistaEstadio) => {
    setVista(v)
    salvarVista(v)
  }
  return (
    <section className="mb-4 border-4 border-sombra bg-noite-2 p-3" aria-label={`Estádio do ${clube.nome}`}>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="titulo-pixel text-[22px]">{nome}</h3>
        <p className="font-texto text-[13px] text-apagado">
          {clube.estadio?.capacidade ? `${formatarNumero(clube.estadio.capacidade)} lugares na vida real` : 'Capacidade real não informada'}
          {especial && <span className="ml-2 font-extrabold text-ouro">• Desenho próprio</span>}
        </p>
      </div>
      <div className="mb-2 flex flex-wrap gap-2" role="group" aria-label="Vista do estádio do clube">
        {VISTAS_ESTADIO.map((v) => (
          <button key={v} type="button" className="chip-pixel" aria-pressed={vista === v} onClick={() => escolher(v)}>
            {NOME_VISTA[v].letra}. {NOME_VISTA[v].nome}
          </button>
        ))}
      </div>
      <EstadioPixel
        niveis={niveis}
        regiao={lerRegiao(regiaoDaUf(clube.uf ?? ''))}
        cores={uniformeDoClubeReal(clube).cores}
        nome={nome}
        vista={vista}
        especial={especial}
        escala={2}
      />
      <p className="mt-2 font-texto text-[13px]">
        {(Object.keys(NOME_SETOR) as (keyof NivelEstadio)[]).map((s) => `${NOME_SETOR[s]} ${niveis[s]}`).join(' • ')}
      </p>
    </section>
  )
}
