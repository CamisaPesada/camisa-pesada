import { describe, expect, it } from 'vitest'
import arquivo from '../dados/ladosReais.json'
import base from '../dados/baseReal.json'
import {
  codigoDoLado,
  descricaoLado,
  ladoDoCodigoDeElenco,
  ladoDoTexto,
  ladoEstimadoPeloPe,
  lerCodigoLado,
  type ArquivoLados,
} from './ladoNatural'

describe('lado de campo pelo texto da fonte', () => {
  it('le a posicao da ficha em portugues e em espanhol, inclusive pelo alvo do link', () => {
    expect(ladoDoTexto('[[Lateral (futebol)|lateral-esquerdo]]')).toBe('E')
    expect(ladoDoTexto('[[Ponteiro (futebol)|ponta-direita]]')).toBe('D')
    expect(ladoDoTexto('[[Extremo (fútbol)|extremo izquierdo]]')).toBe('E')
    expect(ladoDoTexto('[[Defensa (fútbol)|Lateral derecho]]')).toBe('D')
    expect(ladoDoTexto('[[Centrocampista|Pivote]]<br />Interior derecho')).toBe('D')
  })

  it('posicao central nao tem lado', () => {
    expect(ladoDoTexto('[[zagueiro]]')).toBeNull()
    expect(ladoDoTexto('[[Volante (futebol)|volante]]')).toBeNull()
    expect(ladoDoTexto('[[Delantero]]')).toBeNull()
  })

  it('o pe nao e o lado: canhoto, pie izquierdo e perna direita nao contam', () => {
    expect(ladoDoTexto('[[canhoto]]')).toBeNull()
    expect(ladoDoTexto('es un futbolista zurdo que patea con el pie izquierdo')).toBeNull()
    expect(ladoDoTexto('chuta forte com a perna direita')).toBeNull()
  })

  it('os dois lados', () => {
    expect(ladoDoTexto('Se desempeña como lateral por ambas bandas')).toBe('ED')
    expect(ladoDoTexto('lateral derecho o lateral izquierdo')).toBe('ED')
    expect(ladoDoTexto('jugando tanto por izquierda, centro o derecha')).toBe('ED')
    expect(ladoDoTexto('ponta-esquerda, meia-atacante e lateral direito')).toBe('ED')
  })

  it('frases da abertura: "pela direita", "por la banda izquierda"', () => {
    expect(ladoDoTexto('Juega como mediocampista por derecha')).toBe('D')
    expect(ladoDoTexto('lateral por el carril izquierdo')).toBe('E')
    expect(ladoDoTexto('atua como meia pela esquerda')).toBe('E')
  })

  it('Wikipedia em ingles', () => {
    expect(ladoDoTexto('[[Full-back (association football)|Left-back]]')).toBe('E')
    expect(ladoDoTexto('[[Winger (association football)|Right winger]]')).toBe('D')
    expect(ladoDoTexto('who plays as a winger on the left flank for Palmeiras')).toBe('E')
    expect(ladoDoTexto('a full-back who can play on the left or right')).toBe('ED')
    expect(ladoDoTexto('[[Midfielder]]')).toBeNull()
    expect(ladoDoTexto('a left-footed centre-forward')).toBeNull()
  })

  it('codigos do elenco da Wikipedia', () => {
    expect(ladoDoCodigoDeElenco('LD')).toBe('D')
    expect(ladoDoCodigoDeElenco('LE')).toBe('E')
    expect(ladoDoCodigoDeElenco('Z/LE')).toBe('E')
    expect(ladoDoCodigoDeElenco('Z')).toBeNull()
  })
})

describe('palpite pelo pe e codigo gravado', () => {
  it('so laterais e pontas ganham palpite; goleiro, meio e pe desconhecido ficam sem lado', () => {
    expect(ladoEstimadoPeloPe('esquerdo', 'GOL', 'goleiro-tradicional')).toBeNull()
    expect(ladoEstimadoPeloPe(null, 'LAT', 'lateral-defensivo')).toBeNull()
    expect(ladoEstimadoPeloPe('esquerdo', 'LAT', 'ala-ofensivo')).toBe('E')
    expect(ladoEstimadoPeloPe('ambos', 'ATA', 'ponta')).toBe('ED')
    expect(ladoEstimadoPeloPe('direito', 'ATA', 'centroavante')).toBeNull()
    expect(ladoEstimadoPeloPe('direito', 'VOL', 'volante-marcador')).toBeNull()
    expect(ladoEstimadoPeloPe('esquerdo', 'ZAG', 'zagueiro-classico')).toBeNull()
    expect(ladoEstimadoPeloPe('direito', 'MEI', 'meia-armador')).toBeNull()
  })

  it('maiusculas = fonte, minusculas = estimado; na tela o palpite aparece como certeza', () => {
    expect(lerCodigoLado(codigoDoLado('ED', true))).toEqual({ lado: 'ED', estimado: true })
    expect(lerCodigoLado(codigoDoLado('E', false))).toEqual({ lado: 'E', estimado: false })
    expect(lerCodigoLado(undefined)).toBeNull()
    expect(descricaoLado({ lado: 'D', estimado: true })).toBe('Joga pela direita')
    expect(descricaoLado({ lado: 'D', estimado: false })).toBe('Joga pela direita')
  })
})

describe('arquivo congelado src/dados/ladosReais.json', () => {
  const lados = (arquivo as unknown as ArquivoLados).jogadores
  const jogadores = base.jogadores as { id: string; posicao: string; nome: string }[]

  it('palpite (minusculas) so em laterais e atacantes', () => {
    const porId = new Map(jogadores.map((j) => [j.id, j]))
    for (const [id, codigo] of Object.entries(lados)) {
      // Quem saiu da base (fica para as ligas antigas) foi conferido quando estava nela
      const j = porId.get(id)
      if (j && codigo === codigo.toLowerCase()) expect(['LAT', 'ATA'], id).toContain(j.posicao)
    }
  })

  it('nenhum goleiro e so codigos validos', () => {
    const porId = new Map(jogadores.map((j) => [j.id, j]))
    for (const [id, codigo] of Object.entries(lados)) {
      expect(porId.get(id)?.posicao, id).not.toBe('GOL')
      expect(['E', 'D', 'ED', 'e', 'd', 'ed']).toContain(codigo)
    }
  })

  it('lados reais conhecidos vieram da fonte (nao do pe)', () => {
    const lado = (nome: string, clube: string) => lados[jogadores.find((j) => j.nome === nome && j.id.startsWith(clube))?.id ?? '']
    expect(lado('Danilo', 'flamengo')).toBe('D')
    expect(lado('Éverton Ribeiro', '')).toBe('D')
  })
})
