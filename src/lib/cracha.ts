// Credencial do tecnico (pagina inicial e salas de espera, direcao "Credencial" aprovada pelo dono em
// 2027-01-02): numero, iniciais e as cores da faixa do cracha.
import type { CSSProperties } from 'react'
import type { Clube } from '../tipos/dominio'
import { CONTRASTE_MINIMO_TEXTO, razaoContraste } from './contraste'

/** Papel e tinta do cracha: fixos nos dois modos (o cracha e um objeto de papel). */
export const PAPEL_CRACHA = '#fbf6e7'
export const TINTA_CRACHA = '#1d2216'

/** Numero de inscricao de 4 digitos, fixo para cada apelido (mesmo apelido, mesmo numero). */
export function numeroDaCredencial(apelido: string): string {
  let h = 2166136261
  for (const c of apelido.trim().toLowerCase()) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0
  return String(h % 10000).padStart(4, '0')
}

/** Iniciais para o retrato (ate 2 letras; "?" sem apelido). */
export function iniciais(apelido: string): string {
  const partes = apelido.trim().split(/\s+/).filter(Boolean)
  if (partes.length === 0) return '?'
  const letras = partes.length === 1 ? partes[0].slice(0, 2) : partes[0][0] + partes[partes.length - 1][0]
  return letras.toUpperCase()
}

/**
 * Faixa do cracha na cor principal do clube, com o texto que mais contrasta (papel ou tinta).
 * Cor de meio-tom em que nenhum dos dois chega a 4,5:1 (WCAG AA): a faixa fica na tinta com texto papel.
 */
export function faixaDoCracha(cor: string): { fundo: string; texto: string } {
  const valida = /^#[0-9a-f]{6}$/i.test(cor) ? cor : TINTA_CRACHA
  const comPapel = razaoContraste(valida, PAPEL_CRACHA)
  const comTinta = razaoContraste(valida, TINTA_CRACHA)
  if (Math.max(comPapel, comTinta) < CONTRASTE_MINIMO_TEXTO) return { fundo: TINTA_CRACHA, texto: PAPEL_CRACHA }
  return { fundo: valida, texto: comPapel >= comTinta ? PAPEL_CRACHA : TINTA_CRACHA }
}

const ALTURAS = ['34px', '56px', '42px', '50px', '38px'] as const
const GIROS = ['1.6deg', '-2deg', '1.2deg', '-1.4deg', '2deg'] as const

/** Estilo de um cracha pendurado na barra: cordoes de alturas diferentes e um balanco proprio (sem fila igual). */
export function estiloPendurado(i: number): { altura: string; style: CSSProperties } {
  return {
    altura: ALTURAS[i % ALTURAS.length],
    // choreograph: entrada em cascata curta (50 ms, no maximo 200 ms no total)
    style: { '--giro': GIROS[i % GIROS.length], animationDelay: `${Math.min(i * 50, 200)}ms` } as CSSProperties,
  }
}

const CORES_NEUTRAS: readonly [string, string] = ['#5e6650', '#c4bda5']

/** Cores do cordao de um clube (titular); sem clube, cinza neutro. */
export function coresDoClube(clube: Clube | null | undefined): readonly [string, string] {
  return clube ? [clube.uniformeTitular.cores[0], clube.uniformeTitular.cores[1]] : CORES_NEUTRAS
}
