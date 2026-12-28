// Dado na mesa: o d100 mostrado e o MESMO numero que ja decidia cada sorteio. Os resultados ficam
// identicos aos de antes do dado (copia congelada da conta antiga abaixo) e o numero da tela sempre
// concorda com o que aconteceu, inclusive nas bordas das faixas.
import { describe, expect, it } from 'vitest'
import { criarRng, hashSeed } from '../prng'
import { cartaDeEstrada, CHANCE_CARTA_DE_ESTRADA, dadoDoPreJogo, faixasDaEstrada } from '../temporada/preJogo'
import { acertou, EVENTOS_ESPECIAIS, ehEventoDePreJogo, eventosElegiveis, noD100, rolagensDosSubEventos, sorteioDoEvento, type ElegibilidadeEvento, type EventoEspecialId, type PlanoEventoEspecial } from './eventosEspeciais'
import type { Lado } from './tipos'

/** A conta de antes do dado (2026-12-20), congelada para comparar. */
function sorteioAntigo(seed: number, e: ElegibilidadeEvento): PlanoEventoEspecial | null {
  const rng = criarRng(hashSeed(seed, 'evento_especial'))
  const rolagem = rng.proximo()
  const ladoSorteado: Lado = rng.chance(0.5) ? 0 : 1
  const elegiveis = eventosElegiveis(e, () => ladoSorteado)
  let faixa = 0
  let escolhido: { id: EventoEspecialId; lado: Lado } | null = null
  for (const ev of elegiveis) {
    faixa += EVENTOS_ESPECIAIS[ev.id].chance
    if (rolagem < faixa) {
      escolhido = ev
      break
    }
  }
  if (!escolhido) return null
  const sub = criarRng(hashSeed(seed, 'evento_especial', 'sub'))
  const F = EVENTOS_ESPECIAIS.festa_torcida
  const C = EVENTOS_ESPECIAIS.churrasco
  const sinalizadores = sub.chance(F.sinalizadores.chance)
  const bubassauro = sub.chance(F.bubassauro.chance)
  const intoxicacao = sub.chance(C.intoxicacao.chance)
  const romario = sub.chance(C.romario.chance)
  const bencao = sub.chance(EVENTOS_ESPECIAIS.caramelo.bencao.chance)
  return {
    id: escolhido.id,
    lado: escolhido.lado,
    sinalizadores: escolhido.id === 'festa_torcida' && sinalizadores,
    bubassauro: escolhido.id === 'festa_torcida' && sinalizadores && bubassauro,
    intoxicacao: escolhido.id === 'churrasco' && intoxicacao,
    romario: escolhido.id === 'churrasco' && intoxicacao && romario,
    bencao: escolhido.id === 'caramelo' && bencao,
  }
}

const CENARIOS: ElegibilidadeEvento[] = [
  { humanos: [true, false], horario: 'noite', importancia: 'classico', iluminacaoMandante: 2, arquibancadaMandante: 1, oficial: true },
  { humanos: [true, true], horario: 'noite', importancia: 'mata_mata', iluminacaoMandante: 1, arquibancadaMandante: 2, oficial: true },
  { humanos: [false, true], horario: 'noite', importancia: 'classico', iluminacaoMandante: 2, arquibancadaMandante: 3, oficial: true },
  { humanos: [true, false], horario: 'dia', importancia: 'normal', iluminacaoMandante: 3, arquibancadaMandante: 1, oficial: true },
  { humanos: [false, true], horario: 'noite', importancia: 'normal', iluminacaoMandante: 1, arquibancadaMandante: 1, oficial: false },
]

const sorteio0TemChurrasco = (e: ElegibilidadeEvento): boolean => sorteioDoEvento(1, e).tabela.some((f) => f.id === 'churrasco')

describe('dado na mesa (d100)', () => {
  it('o sorteio do evento e dos sub-eventos fica identico ao de antes', () => {
    for (const e of CENARIOS) for (let s = 1; s <= 6000; s++) expect(sorteioDoEvento(s, e).plano).toEqual(sorteioAntigo(s, e))
  })

  it('o dado da tela sempre concorda com o evento que saiu (e com a faixa dele)', () => {
    for (const e of CENARIOS) {
      for (let s = 1; s <= 3000; s++) {
        const { plano, rolagem } = sorteioDoEvento(s, e)
        expect(plano === null).toBe(rolagem === null)
        if (!plano || !rolagem) continue
        expect(acertou(rolagem)).toBe(true)
        expect(rolagem.ate - rolagem.de + 1).toBe(Math.round(EVENTOS_ESPECIAIS[plano.id].chance * 100))
        const sub = rolagensDosSubEventos(s)
        if (plano.id === 'festa_torcida') expect(plano.sinalizadores).toBe(acertou(sub.sinalizadores))
        if (plano.id === 'caramelo') expect(plano.bencao).toBe(acertou(sub.bencao))
      }
    }
  })

  it('o dado do card da rodada so acerta quando a festa ou o churrasco sai para aquele tecnico', () => {
    let saiu = 0
    let naoSaiu = 0
    for (const e of CENARIOS) {
      for (let s = 1; s <= 3000; s++) {
        const sorteio = sorteioDoEvento(s, e)
        for (const lado of [0, 1] as const) {
          // Jogo perto (sem viagem): so as faixas da festa e do churrasco
          const dado = dadoDoPreJogo(s, sorteio, lado, 50)
          const podeSair = sorteio.tabela.some((f) => f.lado === lado && ehEventoDePreJogo(f.id))
          expect(dado !== null).toBe(podeSair)
          if (!dado) continue
          const meuEvento = !!sorteio.plano && sorteio.plano.lado === lado && ehEventoDePreJogo(sorteio.plano.id)
          expect(dado.faixas.some((f) => dado.valor >= f.de && dado.valor <= f.ate)).toBe(meuEvento)
          expect(dado.evento).toBe(meuEvento ? sorteio.plano!.id : null)
          expect(dado.valor).toBe(sorteio.valor)
          if (meuEvento) saiu++
          else naoSaiu++
        }
      }
    }
    // O dado aparece tambem quando nao sai (o card nao entrega o resultado antes do toque)
    expect(saiu).toBeGreaterThan(0)
    expect(naoSaiu).toBeGreaterThan(saiu)
  })

  it('nas bordas das faixas o d100 e a conta antiga dizem a mesma coisa', () => {
    // Todas as faixas possiveis (somas das chances na ordem da lista) e os numeros vizinhos da borda
    const chances = (['festa_torcida', 'churrasco', 'apagao', 'caramelo'] as const).map((id) => EVENTOS_ESPECIAIS[id].chance)
    const faixas = new Set<number>()
    for (let mascara = 1; mascara < 16; mascara++) {
      let soma = 0
      chances.forEach((c, i) => {
        if (mascara & (1 << i)) {
          soma += c
          faixas.add(soma)
        }
      })
    }
    for (const sub of [0.2, 0.15, 0.1, 0.35]) faixas.add(sub)
    for (const faixa of faixas) {
      const ate = Math.round(faixa * 100)
      const borda = Math.floor((ate / 100) * 2 ** 32)
      for (let k = borda - 2; k <= borda + 2; k++) {
        const x = k / 2 ** 32
        expect(noD100(x) <= ate).toBe(x < faixa)
      }
    }
  })

  it('dado unico: a carta de estrada le o d100 do jogo sem mudar nenhuma chance', () => {
    // Sem evento possivel, as cartas ficam de 1 a 35 (como o dado antigo da estrada)
    expect(faixasDaEstrada(7, []).map((f) => [f.de, f.ate]).sort((a, b) => a[0] - b[0])).toEqual([[1, 7], [8, 14], [15, 21], [22, 28], [29, 35]])
    expect(cartaDeEstrada(1, 50, [])).toBeNull()
    const N = 20_000
    for (const e of [...CENARIOS, { ...CENARIOS[0], humanos: [false, false] as const }]) {
      let comCarta = 0
      let comChurrasco = 0
      let osDois = 0
      const porCarta = new Map<string, number>()
      for (let s = 1; s <= N; s++) {
        const sorteio = sorteioDoEvento(s, e)
        const carta = cartaDeEstrada(s, 900, sorteio.tabela)!
        // 5 cartas de 7 numeros, dentro do d100, sem se encostar
        const numeros = carta.faixas.flatMap((f) => Array.from({ length: f.ate - f.de + 1 }, (_, i) => f.de + i))
        expect(numeros.length).toBe(Math.round(CHANCE_CARTA_DE_ESTRADA * 100))
        expect(new Set(numeros).size).toBe(numeros.length)
        expect(Math.min(...numeros)).toBeGreaterThanOrEqual(1)
        expect(Math.max(...numeros)).toBeLessThanOrEqual(100)
        // So o churrasco divide numeros com a estrada (7 deles)
        for (const f of sorteio.tabela) {
          const juntos = numeros.filter((n) => n >= f.de && n <= f.ate).length
          expect(juntos).toBe(f.id === 'churrasco' ? 7 : 0)
        }
        // O numero e o mesmo do evento e a tela concorda com a carta
        expect(carta.rolagem.valor).toBe(sorteio.valor)
        expect(acertou(carta.rolagem)).toBe(carta.evento !== null)
        if (carta.evento) {
          comCarta++
          porCarta.set(carta.evento.id, (porCarta.get(carta.evento.id) ?? 0) + 1)
        }
        if (sorteio.plano?.id === 'churrasco') {
          comChurrasco++
          if (carta.evento) osDois++
        }
      }
      // 35% de carta, 7% cada uma; com o churrasco possivel, os dois juntos em 7% (35% x 20%)
      expect(comCarta / N).toBeGreaterThan(0.335)
      expect(comCarta / N).toBeLessThan(0.365)
      expect(porCarta.size).toBe(5)
      for (const n of porCarta.values()) expect(Math.abs(n / N - 0.07)).toBeLessThan(0.008)
      if (sorteio0TemChurrasco(e)) {
        expect(Math.abs(comChurrasco / N - 0.2)).toBeLessThan(0.012)
        expect(Math.abs(osDois / N - 0.07)).toBeLessThan(0.008)
      }
    }
  })
})
