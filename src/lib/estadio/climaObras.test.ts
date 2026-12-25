import { describe, expect, it } from 'vitest'
import { CAPACIDADE_ARQUIBANCADA } from '../economia'
import { REGIOES } from './cenario'
import {
  CHANCES_CLIMA,
  FATOR_CASA,
  TEMPOS,
  bonusMandante,
  efeitoDaArquibancada,
  climaForte,
  desgasteExtraVisitante,
  noitePermitida,
  sortearClima,
  type Tempo,
} from './clima'
import { aplicarClima } from './camadaClima'
import { ALTURA_ESTADIO, LARGURA_ESTADIO, type ParametrosEstadio } from './comum'
import { desenharEstadio } from './desenhar'
import { configInicialLaboratorio } from './laboratorio'
import {
  DURACAO_OBRA_RODADAS,
  MSG_OBRA_CAMPEONATO,
  MSG_OBRA_MAXIMO,
  MSG_OBRA_OUTRA,
  avancarObra,
  niveisComProximo,
  problemaNaObra,
  publicoMaximo,
} from './obras'

const niveis1 = { arquibancada: 1, gramado: 1, ct: 1, iluminacao: 1 }

describe('clima sorteado a cada partida', () => {
  it('as chances de cada regiao somam 100%', () => {
    for (const r of REGIOES) expect(TEMPOS.reduce((s, t) => s + CHANCES_CLIMA[r][t], 0)).toBe(100)
  })

  it('a mesma seed da sempre o mesmo clima (todos os navegadores veem igual)', () => {
    for (let s = 0; s < 50; s++) expect(sortearClima(s, 'Sul', 3)).toEqual(sortearClima(s, 'Sul', 3))
  })

  it('varia entre os jogos e segue as chances da regiao', () => {
    for (const r of REGIOES) {
      const contagem: Record<Tempo, number> = { sol: 0, nublado: 0, chuva: 0, chuvaPesada: 0, neblina: 0 }
      const n = 6000
      for (let s = 0; s < n; s++) contagem[sortearClima(s * 7919 + 13, r, 3).tempo]++
      for (const t of TEMPOS) expect(Math.abs((contagem[t] / n) * 100 - CHANCES_CLIMA[r][t])).toBeLessThan(2.5)
    }
  })

  it('sem refletores (iluminacao 1) nunca tem jogo a noite; com refletores tem', () => {
    expect(noitePermitida(1)).toBe(false)
    expect(noitePermitida(2)).toBe(true)
    let noitesSem = 0
    let noitesCom = 0
    for (let s = 0; s < 2000; s++) {
      if (sortearClima(s, 'Sudeste', 1).horario === 'noite') noitesSem++
      if (sortearClima(s, 'Sudeste', 2).horario === 'noite') noitesCom++
    }
    expect(noitesSem).toBe(0)
    expect(noitesCom).toBeGreaterThan(400)
  })
})

describe('Fator Casa', () => {
  it('da +2% ao mandante e nunca passa de +5% somando os efeitos do estadio', () => {
    expect(bonusMandante()).toBeCloseTo(FATOR_CASA.base)
    expect(bonusMandante([0.01])).toBeCloseTo(0.03)
    expect(bonusMandante([0.02, 0.02, 0.02])).toBeCloseTo(FATOR_CASA.teto)
    expect(bonusMandante([-0.5])).toBeCloseTo(FATOR_CASA.base)
  })

  it('a arquibancada empurra o time da casa: +0,5% por nivel acima do 1, dentro do teto', () => {
    expect(efeitoDaArquibancada(1)).toBe(0)
    expect(bonusMandante([efeitoDaArquibancada(3)])).toBeCloseTo(0.03)
    expect(bonusMandante([efeitoDaArquibancada(5)])).toBeCloseTo(0.04)
    // com a Festa da Torcida (+1%) chega no teto de +5%, nunca passa
    expect(bonusMandante([efeitoDaArquibancada(5), 0.02])).toBeCloseTo(FATOR_CASA.teto)
  })

  it('so o clima forte (chuva pesada ou neblina) desgasta mais o visitante', () => {
    expect(climaForte({ tempo: 'chuvaPesada', horario: 'dia' })).toBe(true)
    expect(desgasteExtraVisitante({ tempo: 'neblina', horario: 'noite' })).toBe(FATOR_CASA.desgasteVisitanteClimaForte)
    expect(desgasteExtraVisitante({ tempo: 'chuva', horario: 'dia' })).toBe(0)
    expect(desgasteExtraVisitante({ tempo: 'sol', horario: 'dia' })).toBe(0)
  })
})

describe('obras do estadio', () => {
  it('so libera com o campeonato em andamento, uma por vez e ate o nivel 5', () => {
    expect(problemaNaObra('lobby', niveis1, null, 'gramado')).toBe(MSG_OBRA_CAMPEONATO)
    expect(problemaNaObra('mercado', niveis1, null, 'gramado')).toBe(MSG_OBRA_CAMPEONATO)
    expect(problemaNaObra('temporada', niveis1, null, 'gramado')).toBeNull()
    expect(problemaNaObra('mata_mata', niveis1, null, 'gramado')).toBeNull()
    expect(problemaNaObra('temporada', niveis1, { setor: 'ct', rodadasRestantes: 1 }, 'gramado')).toBe(MSG_OBRA_OUTRA)
    expect(problemaNaObra('temporada', { ...niveis1, gramado: 5 }, null, 'gramado')).toBe(MSG_OBRA_MAXIMO)
  })

  it('a obra da arquibancada tira 25% do publico; as outras nao', () => {
    expect(publicoMaximo(1, null)).toBe(CAPACIDADE_ARQUIBANCADA[1])
    expect(publicoMaximo(1, { setor: 'arquibancada', rodadasRestantes: 2 })).toBe(Math.round(CAPACIDADE_ARQUIBANCADA[1] * 0.75))
    expect(publicoMaximo(1, { setor: 'gramado', rodadasRestantes: 2 })).toBe(CAPACIDADE_ARQUIBANCADA[1])
  })

  it('leva 2 rodadas e so entao o setor sobe 1 nivel', () => {
    let estado = { niveis: niveis1, obra: { setor: 'iluminacao' as const, rodadasRestantes: DURACAO_OBRA_RODADAS } }
    const r1 = avancarObra(estado.niveis, estado.obra)
    expect(r1.niveis.iluminacao).toBe(1)
    expect(r1.obra?.rodadasRestantes).toBe(1)
    const r2 = avancarObra(r1.niveis, r1.obra)
    expect(r2.niveis.iluminacao).toBe(2)
    expect(r2.obra).toBeNull()
    estado = { niveis: { ...niveis1, iluminacao: 5 }, obra: { setor: 'iluminacao', rodadasRestantes: 1 } }
    expect(avancarObra(estado.niveis, estado.obra).niveis.iluminacao).toBe(5)
    expect(avancarObra(niveis1, null)).toEqual({ niveis: niveis1, obra: null })
  })

  it('"Ver como fica" sobe so o setor escolhido, sem passar do 5', () => {
    expect(niveisComProximo(niveis1, 'ct')).toEqual({ ...niveis1, ct: 2 })
    expect(niveisComProximo({ ...niveis1, ct: 5 }, 'ct').ct).toBe(5)
  })

  it('o laboratorio comeca no estadio atual, de dia e com sol, sem mexer no original', () => {
    const cfg = configInicialLaboratorio('Norte', niveis1)
    expect(cfg).toEqual({ regiao: 'Norte', niveis: niveis1, obra: null, clima: { tempo: 'sol', horario: 'dia' }, especial: null })
    expect(cfg.niveis).not.toBe(niveis1)
  })
})

describe('camada do clima no desenho', () => {
  const base: ParametrosEstadio = {
    niveis: { arquibancada: 3, gramado: 3, ct: 3, iluminacao: 3 },
    regiao: 'Sudeste',
    cores: ['#1c6a2c', '#f4f4f4', '#14121a'],
    nome: 'Alçapão do Mar',
  }
  const brilho = (d: Uint8ClampedArray) => {
    let s = 0
    for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]
    return s
  }

  it('sol de dia nao muda nada; os outros climas mudam, e a noite escurece', () => {
    for (const vista of ['panorama', 'maquete', 'postal'] as const) {
      const limpo = desenharEstadio(vista, base)
      expect(desenharEstadio(vista, { ...base, clima: { tempo: 'sol', horario: 'dia' } })).toEqual(limpo)
      for (const tempo of TEMPOS.filter((t) => t !== 'sol')) {
        expect(desenharEstadio(vista, { ...base, clima: { tempo, horario: 'dia' } })).not.toEqual(limpo)
      }
      const noite = desenharEstadio(vista, { ...base, clima: { tempo: 'sol', horario: 'noite' } })
      expect(brilho(noite)).toBeLessThan(brilho(limpo) * 0.8)
    }
  })

  it('mais iluminacao deixa a noite mais clara e as lampadas continuam acesas', () => {
    const fraco = desenharEstadio('maquete', { ...base, niveis: { ...base.niveis, iluminacao: 2 }, clima: { tempo: 'sol', horario: 'noite' } })
    const forte = desenharEstadio('maquete', { ...base, niveis: { ...base.niveis, iluminacao: 5 }, clima: { tempo: 'sol', horario: 'noite' } })
    expect(brilho(forte)).toBeGreaterThan(brilho(fraco))
    // tela inteira de grama verde com uma lampada no canto de cima (longe da luz do campo)
    const dados = new Uint8ClampedArray(LARGURA_ESTADIO * ALTURA_ESTADIO * 4)
    for (let i = 0; i < dados.length; i += 4) dados.set([40, 120, 40, 255], i)
    dados.set([250, 240, 180, 255], 0)
    aplicarClima(dados, { tempo: 'sol', horario: 'noite' }, 'panorama', 3)
    expect([dados[0], dados[1], dados[2]]).toEqual([250, 240, 180])
    expect(dados[5]).toBeLessThan(120)
  })
})
