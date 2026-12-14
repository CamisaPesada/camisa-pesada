import { describe, expect, it } from 'vitest'
import css from '../index.css?raw'
import html from '../../index.html?raw'
import { CONTRASTE_MINIMO_TEXTO, razaoContraste } from './contraste'
import { CHAVE_TEMA, normalizarTema, temaOposto } from './tema'

/** Le as variaveis "--nome: #rrggbb;" de um bloco do index.css. */
function variaveisDoBloco(seletor: string): Record<string, string> {
  const inicio = css.indexOf(`${seletor} {`)
  if (inicio < 0) throw new Error(`Bloco ${seletor} nao encontrado no index.css`)
  const corpo = css.slice(inicio, css.indexOf('}', inicio))
  const vars: Record<string, string> = {}
  for (const m of corpo.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) vars[m[1]] = m[2]
  return vars
}

const DIA = variaveisDoBloco(':root')
const NOITE = { ...DIA, ...variaveisDoBloco(':root[data-tema="noite"]') }

// Cores usadas como TEXTO sobre os fundos de painel do jogo
const TEXTOS = ['texto', 'apagado', 'ouro', 'celeste', 'gramado', 'perigo', 'rosa']
const FUNDOS = ['noite-2', 'painel', 'painel-2', 'campo']

describe('Tema: contraste de leitura (WCAG AA)', () => {
  for (const [nome, cores] of [
    ['Modo Dia', DIA],
    ['Modo Noite', NOITE],
  ] as const) {
    for (const texto of TEXTOS) {
      for (const fundo of FUNDOS) {
        it(`${nome}: ${texto} sobre ${fundo}`, () => {
          expect(cores[texto], `--${texto} sem cor`).toBeDefined()
          expect(cores[fundo], `--${fundo} sem cor`).toBeDefined()
          expect(razaoContraste(cores[texto], cores[fundo])).toBeGreaterThanOrEqual(CONTRASTE_MINIMO_TEXTO)
        })
      }
    }
    it(`${nome}: texto sobre o fundo da pagina`, () => {
      expect(razaoContraste(cores.texto, cores.noite)).toBeGreaterThanOrEqual(CONTRASTE_MINIMO_TEXTO)
    })
    it(`${nome}: texto escuro sobre botoes e selos coloridos`, () => {
      for (const preenchimento of ['ouro-vivo', 'gramado-vivo', 'celeste-vivo']) {
        expect(razaoContraste(cores.sombra, cores[preenchimento])).toBeGreaterThanOrEqual(CONTRASTE_MINIMO_TEXTO)
      }
      expect(razaoContraste('#ffffff', cores['perigo-vivo'])).toBeGreaterThanOrEqual(CONTRASTE_MINIMO_TEXTO)
      expect(razaoContraste(cores.tinta, cores.papel)).toBeGreaterThanOrEqual(CONTRASTE_MINIMO_TEXTO)
    })
  }
})

describe('Tema: escolha do modo', () => {
  it('qualquer valor desconhecido vira Modo Dia', () => {
    expect(normalizarTema('noite')).toBe('noite')
    expect(normalizarTema('dia')).toBe('dia')
    expect(normalizarTema(null)).toBe('dia')
    expect(normalizarTema(undefined)).toBe('dia')
    expect(normalizarTema('escuro')).toBe('dia')
  })
  it('alterna entre os dois modos', () => {
    expect(temaOposto('dia')).toBe('noite')
    expect(temaOposto('noite')).toBe('dia')
  })
  it('o index.html le a mesma chave salva pelo jogo (sem piscar ao abrir)', () => {
    expect(html).toContain(`localStorage.getItem('${CHAVE_TEMA}') === 'noite'`)
  })
})
