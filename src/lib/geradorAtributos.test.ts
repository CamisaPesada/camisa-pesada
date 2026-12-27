import { describe, expect, it } from 'vitest'
import { ATRIBUTOS, FUNCOES, FUNCOES_DA_POSICAO, fichaDaLista, forcaNaFuncao, listaDaFicha, melhorFuncao, ovr } from './atributos'
import { BALANCEAMENTO_ATRIBUTOS, ajusteDeIdade, comTetoSuave, gerarAtributos, ovrAlvo, ovrDaRegua, rngDoJogador, type EntradaGerador } from './geradorAtributos'

const base: EntradaGerador = {
  id: 'teste-meia',
  posicao: 'MEI',
  idade: 27,
  caracteristicas: ['passe', 'armacao'],
  pe: 'direito',
  alturaCm: 178,
  destaque: false,
  estrela: false,
  titularesConhecidos: true,
  craqueOvr: null,
  potencial: 5,
  clube: { nivel: 19, reputacao: 4, divisao: 1, pais: 'BRA' },
}

describe('ficha de 43 atributos', () => {
  it('tem 43 atributos e 14 funcoes (2 por posicao, 3 no meio e no ataque)', () => {
    expect(ATRIBUTOS).toHaveLength(43)
    expect(Object.keys(FUNCOES)).toHaveLength(14)
    expect(Object.values(FUNCOES_DA_POSICAO).flat()).toHaveLength(14)
    for (const [posicao, funcoes] of Object.entries(FUNCOES_DA_POSICAO)) for (const f of funcoes) expect(FUNCOES[f].posicao).toBe(posicao)
  })

  it('forca e a media ponderada e o OVR e a melhor funcao', () => {
    const tudo50 = fichaDaLista(ATRIBUTOS.map(() => 50))
    expect(forcaNaFuncao(tudo50, 'centroavante')).toBe(50)
    const artilheiro = { ...tudo50, finalizacao: 90, cabeceio: 90 }
    expect(melhorFuncao(artilheiro, 'ATA').funcao).toBe('centroavante')
    expect(ovr(artilheiro, 'ATA')).toBeGreaterThan(50)
  })

  it('converte ficha em lista e de volta sem perder nada', () => {
    const ficha = fichaDaLista(ATRIBUTOS.map((_, i) => i + 1))
    expect(fichaDaLista(listaDaFicha(ficha))).toEqual(ficha)
    expect(() => fichaDaLista([1, 2, 3])).toThrow()
  })
})

describe('gerador de atributos', () => {
  it('e deterministico: o mesmo jogador gera sempre a mesma ficha', () => {
    expect(gerarAtributos(base)).toEqual(gerarAtributos(base))
    expect(gerarAtributos(base)).not.toEqual(gerarAtributos({ ...base, id: 'outro' }))
  })

  it('o OVR da ficha bate com o alvo e todo atributo fica entre 1 e 99', () => {
    for (const posicao of ['GOL', 'LAT', 'ZAG', 'VOL', 'MEI', 'ATA'] as const) {
      const e = { ...base, id: `alvo-${posicao}`, posicao, caracteristicas: [] }
      const { atributos, peRuim } = gerarAtributos(e)
      expect(Math.abs(ovr(atributos, posicao) - ovrAlvo(e, rngDoJogador(e.id))), posicao).toBeLessThanOrEqual(1)
      expect(Object.values(atributos).every((v) => Number.isInteger(v) && v >= 1 && v <= 99)).toBe(true)
      expect(peRuim >= 1 && peRuim <= 5).toBe(true)
    }
  })

  it('clube maior, destaque e estrela dao jogadores mais fortes', () => {
    const forca = (e: EntradaGerador): number => ovrAlvo(e, rngDoJogador(e.id))
    const serieC = { ...base, clube: { nivel: 10, reputacao: 1, divisao: 3 as const, pais: 'BRA' } }
    expect(forca(base)).toBeGreaterThan(forca(serieC) + 10)
    expect(forca({ ...base, destaque: true })).toBeGreaterThan(forca(base))
    expect(forca({ ...base, destaque: true, estrela: true })).toBeGreaterThanOrEqual(83)
    // Sem titulares conhecidos, titular e reserva valem o mesmo
    const semLista = { ...base, titularesConhecidos: false }
    expect(ovrDaRegua({ ...semLista, destaque: true })).toBe(ovrDaRegua(semLista))
  })

  it('o craque da lista leva o OVR justo, preso perto da regua', () => {
    const regua = ovrDaRegua(base)
    const forca = (craqueOvr: number): number => ovrAlvo({ ...base, craqueOvr }, rngDoJogador(base.id))
    expect(forca(regua + 4)).toBe(regua + 4)
    expect(forca(regua + 20)).toBe(regua + BALANCEAMENTO_ATRIBUTOS.reguaV2.craqueAcima)
    expect(forca(regua - 20)).toBe(regua - BALANCEAMENTO_ATRIBUTOS.reguaV2.craqueAbaixo)
  })

  it('a regua v2 poe o Brasil abaixo do que era e o pais pesa', () => {
    const regua = (nivel: number, reputacao: number, pais: string): number =>
      ovrDaRegua({ ...base, titularesConhecidos: false, clube: { nivel, reputacao, divisao: pais === 'BRA' ? 1 : null, pais } })
    expect(regua(19, 4, 'BRA')).toBe(78)
    // Clube pequeno (nivel 10): na Serie A ganha o bonus cheio da divisao (+8), na C nao
    expect(regua(10, 1, 'BRA')).toBe(65)
    expect(ovrDaRegua({ ...base, titularesConhecidos: false, clube: { nivel: 10, reputacao: 1, divisao: 3, pais: 'BRA' } })).toBe(57)
    expect(ovrDaRegua({ ...base, titularesConhecidos: false, clube: { nivel: 10, reputacao: 1, divisao: 2, pais: 'BRA' } })).toBe(64)
    // Grande (nivel 18 ou mais): o nivel ja diz quem ele e, a divisao nao soma
    expect(ovrDaRegua({ ...base, titularesConhecidos: false, clube: { nivel: 19, reputacao: 4, divisao: 2, pais: 'BRA' } })).toBe(78)
    expect(regua(19, 4, 'ARG')).toBe(73)
    expect(regua(19, 4, 'VEN')).toBeLessThan(regua(19, 4, 'ARG'))
  })

  it('goleiro defende e nao finaliza; atacante finaliza e nao defende como goleiro', () => {
    const gol = gerarAtributos({ ...base, id: 'gol', posicao: 'GOL', caracteristicas: ['reflexo', 'colocacao'] }).atributos
    const ata = gerarAtributos({ ...base, id: 'ata', posicao: 'ATA', caracteristicas: ['finalizacao', 'velocidade'] }).atributos
    expect(gol.reflexos).toBeGreaterThan(gol.finalizacao + 30)
    expect(ata.finalizacao).toBeGreaterThan(ata.reflexos + 30)
    expect(ata.finalizacao).toBeGreaterThan(ata.desarme)
  })

  it('as caracteristicas viram pontos fortes sem mudar a forca', () => {
    const passador = gerarAtributos({ ...base, caracteristicas: ['passe', 'armacao'] }).atributos
    const driblador = gerarAtributos({ ...base, caracteristicas: ['drible', 'velocidade'] }).atributos
    expect(passador.passeCurto).toBeGreaterThan(driblador.passeCurto)
    expect(driblador.drible).toBeGreaterThan(passador.drible)
    expect(Math.abs(ovr(passador, 'MEI') - ovr(driblador, 'MEI'))).toBeLessThanOrEqual(1)
  })

  it('jovem tem mais potencial que veterano; veterano perdeu velocidade', () => {
    const jovem = gerarAtributos({ ...base, id: 'j', idade: 18, potencial: 9 }).atributos
    const veterano = gerarAtributos({ ...base, id: 'v', idade: 35 }).atributos
    expect(jovem.potencial - ovr(jovem, 'MEI')).toBeGreaterThan(10)
    expect(veterano.potencial).toBeGreaterThanOrEqual(ovr(veterano, 'MEI'))
    expect(veterano.velocidade).toBeLessThan(gerarAtributos({ ...base, id: 'v', idade: 27 }).atributos.velocidade)
    expect(ajusteDeIdade(18)).toBeLessThan(0)
    expect(ajusteDeIdade(27)).toBe(0)
    expect(ajusteDeIdade(36)).toBeLessThan(0)
  })

  it('ambidestro tem nota 5 no pe ruim', () => {
    expect(gerarAtributos({ ...base, pe: 'ambos' }).peRuim).toBe(5)
  })
})

describe('teto suave dos atributos', () => {
  const { joelho, teto } = BALANCEAMENTO_ATRIBUTOS.tetoSuave

  it('nao mexe abaixo do joelho e, acima dele, sobe sempre sem alcancar o teto', () => {
    expect(comTetoSuave(70)).toBe(70)
    expect(comTetoSuave(joelho)).toBe(joelho)
    let anterior: number = joelho
    for (let v = joelho + 1; v <= 140; v++) {
      const c = comTetoSuave(v)
      expect(c).toBeGreaterThan(anterior)
      expect(c).toBeLessThan(teto)
      anterior = c
    }
  })
})
