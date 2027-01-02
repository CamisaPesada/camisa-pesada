import { describe, expect, it } from 'vitest'
import { REGIOES, lerRegiao } from './cenario'
import { ESTADIOS_ESPECIAIS, NIVEIS_ESPECIAIS, NOME_ESTADIO_ESPECIAL, type EstadioEspecial } from './clubesReais'
import { VISTAS_ESTADIO, nivelSeguro, type ParametrosEstadio } from './comum'
import { NOME_VISTA, desenharEstadio, tamanhoDoEstadio } from './desenhar'
import { VISTA_PADRAO, lerVista } from './preferencia'
import { Tela, larguraLetreiro, textoParaLetreiro } from './tela'

const base: ParametrosEstadio = {
  niveis: { arquibancada: 1, gramado: 1, ct: 1, iluminacao: 1 },
  regiao: 'Sudeste',
  cores: ['#1c6a2c', '#f4f4f4', '#14121a'],
  nome: 'Alçapão do Mar',
}

const diferentes = (a: Uint8ClampedArray, b: Uint8ClampedArray) => {
  // tamanhos diferentes (motor novo x desenho de 320x180): tudo conta como diferente
  if (a.length !== b.length) return Math.max(a.length, b.length) / 4
  let n = 0
  for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++
  return n
}

describe('letreiro 3x5', () => {
  it('tira acentos, poe em maiusculas e troca o que nao sabe desenhar por espaco', () => {
    expect(textoParaLetreiro('Alçapão do Mar')).toBe('ALCAPAO DO MAR')
    expect(textoParaLetreiro('Estádio  "Zé"!')).toBe('ESTADIO ZE')
  })
  it('mede 4 pixels por letra sem o espaco final', () => {
    expect(larguraLetreiro('CT')).toBe(7)
    expect(larguraLetreiro('')).toBe(0)
  })
  it('desenha ampliado em escala inteira', () => {
    const t = new Tela(40, 20)
    expect(t.letreiro('CT', 0, 0, '#ffffff', 2)).toBe(14)
    expect(t.dados[3]).toBe(255) // C comeca no canto
  })
})

describe('poligono', () => {
  it('preenche um quadrado exatamente', () => {
    const t = new Tela(10, 10)
    t.poligono([[2, 2], [6, 2], [6, 6], [2, 6]], '#ff0000')
    let pintados = 0
    for (let i = 3; i < t.dados.length; i += 4) if (t.dados[i] === 255) pintados++
    expect(pintados).toBe(16)
  })
})

describe('parametros do estadio', () => {
  it('nivel sempre entre 1 e 5', () => {
    expect(nivelSeguro(0)).toBe(1)
    expect(nivelSeguro(7)).toBe(5)
    expect(nivelSeguro(Number.NaN)).toBe(1)
    expect(nivelSeguro(3)).toBe(3)
  })
  it('regiao desconhecida vira Sudeste', () => {
    expect(lerRegiao('Sul')).toBe('Sul')
    expect(lerRegiao(null)).toBe('Sudeste')
    expect(lerRegiao('Marte')).toBe('Sudeste')
  })
  it('vista guardada invalida volta para a padrao (B, Maquete)', () => {
    expect(lerVista('postal')).toBe('postal')
    expect(lerVista('xyz')).toBe(VISTA_PADRAO)
    expect(VISTA_PADRAO).toBe('maquete')
    expect(NOME_VISTA.panorama.letra).toBe('A')
    expect(NOME_VISTA.maquete.letra).toBe('B')
    expect(NOME_VISTA.postal.letra).toBe('C')
  })
})

// cada vista do motor novo leva perto de 1 s
const LENTO = 120_000

describe('desenho das 3 vistas do estadio generico (motor novo)', () => {
  it.each(VISTAS_ESTADIO)('%s: preenche a tela inteira e e deterministico', (vista) => {
    const a = desenharEstadio(vista, base)
    const b = desenharEstadio(vista, base)
    expect(a.length).toBe(480 * 270 * 4)
    expect(diferentes(a, b)).toBe(0)
    for (let i = 3; i < a.length; i += 4) expect(a[i]).toBe(255)
  }, LENTO)

  it.each(VISTAS_ESTADIO)('%s: cada setor que evolui muda o desenho', (vista) => {
    const antes = desenharEstadio(vista, base)
    // o CT fica atras da arquibancada; no Cartao-postal (de fora) so aparecem a fachada e as torres
    const visiveis = { panorama: ['arquibancada', 'gramado', 'iluminacao'], maquete: ['arquibancada', 'gramado', 'ct', 'iluminacao'], postal: ['arquibancada', 'iluminacao'] } as const
    for (const setor of visiveis[vista]) {
      const depois = desenharEstadio(vista, { ...base, niveis: { ...base.niveis, [setor]: 5 } })
      expect(diferentes(antes, depois), setor).toBeGreaterThan(40)
    }
  }, LENTO)

  it.each(VISTAS_ESTADIO)('%s: cada regiao tem cenario proprio', (vista) => {
    const desenhos = REGIOES.map((regiao) => desenharEstadio(vista, { ...base, regiao }))
    for (let i = 0; i < desenhos.length; i++) {
      for (let j = i + 1; j < desenhos.length; j++) expect(diferentes(desenhos[i], desenhos[j])).toBeGreaterThan(500)
    }
  }, LENTO)

  it.each(VISTAS_ESTADIO)('%s: setor em obra ganha andaimes', (vista) => {
    const meio = { ...base, niveis: { arquibancada: 3, gramado: 3, ct: 3, iluminacao: 3 } }
    const sem = desenharEstadio(vista, meio)
    for (const obra of ['arquibancada', 'gramado', 'ct', 'iluminacao'] as const) {
      expect(diferentes(sem, desenharEstadio(vista, { ...meio, obra })), obra).toBeGreaterThan(100)
    }
  }, LENTO)

  it('nivel fora da faixa nao quebra o desenho', () => {
    const px = desenharEstadio('maquete', { ...base, niveis: { arquibancada: 9, gramado: -1, ct: 2.6, iluminacao: 0 } })
    expect(px.length).toBe(480 * 270 * 4)
  }, LENTO)

  it('nome comprido do estadio cabe na placa do Cartao-postal', () => {
    const px = desenharEstadio('postal', { ...base, nome: 'Estadio Municipal Governador Doutor Fulano' })
    expect(px.length).toBe(480 * 270 * 4)
  }, LENTO)
})

describe('os 11 estadios com desenho proprio (motor novo)', () => {
  const especial = (e: EstadioEspecial): ParametrosEstadio => ({ ...base, niveis: NIVEIS_ESPECIAIS[e], nome: NOME_ESTADIO_ESPECIAL[e], especial: e })

  it.each(VISTAS_ESTADIO)('%s: cada um preenche a tela, foge do generico, e deterministico e e diferente dos outros', (vista) => {
    // cada vista do motor novo leva perto de 1 s: desenha cada estadio uma vez so
    const desenhos = ESTADIOS_ESPECIAIS.map((e) => {
      const a = desenharEstadio(vista, especial(e))
      expect(tamanhoDoEstadio(e), e).toEqual({ largura: 480, altura: 270 })
      expect(a.length).toBe(480 * 270 * 4)
      for (let i = 3; i < a.length; i += 4) expect(a[i]).toBe(255)
      return a
    })
    expect(diferentes(desenhos[0]!, desenharEstadio(vista, especial(ESTADIOS_ESPECIAIS[0]!)))).toBe(0)
    for (let i = 0; i < desenhos.length; i++) {
      for (let j = i + 1; j < desenhos.length; j++) expect(diferentes(desenhos[i]!, desenhos[j]!), `${ESTADIOS_ESPECIAIS[i]} x ${ESTADIOS_ESPECIAIS[j]}`).toBeGreaterThan(20000)
    }
  })

  it('clima tambem aparece nos especiais; obra so no estadio generico', () => {
    const sem = desenharEstadio('postal', especial('beiraRio'))
    expect(diferentes(sem, desenharEstadio('postal', { ...especial('beiraRio'), clima: { tempo: 'chuva', horario: 'noite' } }))).toBeGreaterThan(5000)
    expect(diferentes(sem, desenharEstadio('postal', { ...especial('beiraRio'), obra: 'arquibancada' }))).toBe(0)
  })
})

describe('motor novo (Mineirao em 480x270)', () => {
  const p: ParametrosEstadio = { ...base, niveis: NIVEIS_ESPECIAIS.mineirao, nome: NOME_ESTADIO_ESPECIAL.mineirao, especial: 'mineirao' }

  it('todos os estadios usam o desenho de 480x270', () => {
    expect(tamanhoDoEstadio('mineirao')).toEqual({ largura: 480, altura: 270 })
    expect(tamanhoDoEstadio('maracana')).toEqual({ largura: 480, altura: 270 })
    expect(tamanhoDoEstadio(null)).toEqual({ largura: 480, altura: 270 })
  })

  it.each(VISTAS_ESTADIO)('%s: a noite escurece longe dos refletores e a chuva cobre a tela toda', (vista) => {
    const dia = desenharEstadio(vista, p)
    const noite = desenharEstadio(vista, { ...p, clima: { tempo: 'sol', horario: 'noite' } })
    const chuva = desenharEstadio(vista, { ...p, clima: { tempo: 'chuvaPesada', horario: 'dia' } })
    expect(diferentes(dia, noite)).toBeGreaterThan(480 * 270 * 0.5)
    expect(diferentes(dia, chuva)).toBeGreaterThan(480 * 270 * 0.8)
    // pingos em baixo tambem (a chuva nao para na altura antiga de 180)
    let embaixo = 0
    for (let y = 200; y < 270; y++) for (let x = 0; x < 480; x++) if (chuva[(y * 480 + x) * 4 + 2] !== dia[(y * 480 + x) * 4 + 2]) embaixo++
    expect(embaixo).toBeGreaterThan(480 * 70 * 0.5)
  })
})
