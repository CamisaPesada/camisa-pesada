// Credencial do tecnico (direcao "Credencial" aprovada pelo dono em 2027-01-02): o cracha de papel
// pendurado no cordao nas cores do clube. E o mesmo objeto na pagina inicial (login e "Suas credenciais")
// e nas salas de espera (Sala do Mercado e Sala da Rodada), onde o "Estou pronto" carimba LIBERADO.
// O cracha e papel nos dois modos (Dia e Noite); so a pagina em volta segue o tema.
// Movimento (emil-design-eng): so transform/opacity, ease-out, uma entrada por bloco; o carimbo bate uma
// vez quando o estado muda; parado com "reduzir movimento" (regras em index.css, ".cred-*").
import type { CSSProperties, ReactNode } from 'react'
import { coresDoClube, estiloPendurado, faixaDoCracha } from '../lib/cracha'
import type { Clube } from '../tipos/dominio'
import { EscudoPixel } from './EscudoPixel'

/** As duas fitas do cordao (cores do uniforme titular) saindo do alto, com o mosquetao. */
export function Cordao({ cores, altura, className = '' }: { cores: readonly [string, string]; altura: string; className?: string }) {
  return (
    <span aria-hidden="true" className={`flex flex-col items-center ${className}`}>
      <span className="cred-cordao" style={{ height: altura, '--c1': cores[0], '--c2': cores[1] } as CSSProperties}>
        <i />
        <i />
      </span>
      <span className="cred-mosquetao" />
    </span>
  )
}

interface PropsCracha {
  /** Cor principal (faixa) e as duas fitas do cordao. */
  cores: readonly [string, string]
  /** Texto da faixa: a esquerda e a direita. */
  faixa: readonly [ReactNode, ReactNode]
  children: ReactNode
  /** Rodape do cracha (codigo de barras + estado a direita). */
  rodape?: ReactNode
  /** Carimbo LIBERADO (bate uma vez quando aparece). */
  liberado?: boolean
  /** Etiqueta vermelha pendurada no canto (ex.: SUA VEZ). */
  etiqueta?: string
  grande?: boolean
}

/** O cracha (capa plastica + papel), sem o cordao. */
export function Cracha({ cores, faixa, children, rodape, liberado = false, etiqueta, grande = false }: PropsCracha) {
  const f = faixaDoCracha(cores[0])
  return (
    <span className={`cred-capa ${grande ? 'grande' : ''}`}>
      <span className="cred-furo" aria-hidden="true" />
      <span className="cred-papel">
        <span className="cred-faixa" style={{ background: f.fundo, color: f.texto }}>
          <span>{faixa[0]}</span>
          <span className="cred-faixa-direita">{faixa[1]}</span>
        </span>
        {children}
        {rodape && <span className="cred-rodape">{rodape}</span>}
        {liberado && (
          <span className="cred-carimbo" aria-hidden="true">
            LIBERADO
          </span>
        )}
      </span>
      {etiqueta && <span className="cred-etiqueta">{etiqueta}</span>}
    </span>
  )
}

/** Codigo de barras de pixel (so enfeite). */
export function Barras({ className = '' }: { className?: string }) {
  return <span aria-hidden="true" className={`cred-barras ${className}`} />
}

/** Barra de metal onde os crachas ficam pendurados (lista). */
export function BarraDeCredenciais({ children, rotulo, compacta = false }: { children: ReactNode; rotulo: string; compacta?: boolean }) {
  return (
    <div className={`cred-suporte ${compacta ? 'compacta' : ''}`}>
      <span className="cred-barra-metal" aria-hidden="true" />
      <ul className="cred-penduradas" aria-label={rotulo}>
        {children}
      </ul>
    </div>
  )
}

const ESTADOS_DA_SALA = { pronto: 'Pronto', esperando: 'Esperando...' } as const

/**
 * Cracha de um tecnico numa sala de espera: escudo, clube, apelido, online e o carimbo LIBERADO quando
 * ele clicou em "Estou pronto".
 */
export function CredencialDoTecnico({
  clube,
  indice,
  pronto,
  conectado,
  escalaEscudo = 2,
  estados = ESTADOS_DA_SALA,
  etiqueta,
}: {
  clube: Clube
  indice: number
  pronto: boolean
  /** null: sem a bolinha de online. */
  conectado: boolean | null
  escalaEscudo?: number
  /** Textos do rodape (pronto / esperando); no Lobby: Forja pronta / Forjando... */
  estados?: { readonly pronto: string; readonly esperando: string }
  /** Etiqueta vermelha no canto (ex.: VOCE). */
  etiqueta?: string
}) {
  const { altura, style } = estiloPendurado(indice)
  const estadoOnline = conectado === null ? '' : conectado ? 'online, ' : 'desconectado, '
  return (
    <li className="cred-item" style={style} aria-label={`${clube.nome}: ${estadoOnline}${pronto ? 'pronto' : 'esperando'}`}>
      <Cordao cores={coresDoClube(clube)} altura={altura} />
      <Cracha
        cores={coresDoClube(clube)}
        faixa={['TÉCNICO', clube.sigla]}
        liberado={pronto}
        etiqueta={etiqueta}
        rodape={
          <>
            <Barras className="max-w-[90px]" />
            <span className={`cred-estado ${pronto ? 'pronto' : ''}`}>{pronto ? estados.pronto : estados.esperando}</span>
          </>
        }
      >
        <span className="cred-corpo">
          <EscudoPixel escudo={clube.escudo} escala={escalaEscudo} titulo={clube.nome} />
          <span className="min-w-0">
            <span className="cred-nome">{clube.nome}</span>
            <span className="cred-linha">
              {conectado !== null && <span className={`cred-online ${conectado ? 'on' : ''}`} aria-hidden="true" />}
              {clube.donoApelido ?? 'Técnico'}
              {conectado !== null && ` • ${conectado ? 'online' : 'fora'}`}
            </span>
          </span>
        </span>
      </Cracha>
    </li>
  )
}
