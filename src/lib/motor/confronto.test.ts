import { describe, expect, it } from 'vitest'
import { criarMotor } from './partida'
import { LISTA_FORMACOES } from '../prancheta'
import { contextoDeTeste, timeDeTeste } from './paraTestes'
import { ESTILOS, LINHAS, MARCACOES, FOCOS, lerConfronto, melhorResposta, TATICA_PADRAO, vantagemNoConfronto, type Tatica } from './tatica'

const plano = (p: Partial<Tatica>): Tatica => ({ ...TATICA_PADRAO, ...p })

/** Gols do time B (visitante) com o plano dado contra o plano do mandante, em N jogos com elencos variados. */
function golsDoVisitante(a: Partial<Tatica>, b: Partial<Tatica>, n: number) {
  let gols = 0
  for (let s = 0; s < n; s++) {
    // Os dois sob comando 'humano' (sem tecnico mexendo): mede o counter puro, sem a IA reagir
    const ma = timeDeTeste(`A${String.fromCharCode(65 + (s % 8))}A`, 70, { tatica: a, controle: 'humano' })
    const mb = timeDeTeste(`B${String.fromCharCode(65 + ((s * 3) % 8))}B`, 70, { tatica: b, controle: 'humano' })
    const m = criarMotor([ma, mb], contextoDeTeste(52000 + s))
    let g = 0
    while (!m.terminou() && g++ < 400) m.avancar()
    gols += m.resultado().placar[1]
  }
  return gols / n
}

describe('duelo tatico (pedra, papel e tesoura)', () => {
  it('ninguem e forte contra tudo: todo plano tem um plano rival que o vence no confronto', () => {
    for (const estilo of ESTILOS)
      for (const linha of LINHAS)
        for (const marcacao of MARCACOES)
          for (const foco of FOCOS) {
            const meu = plano({ estilo, linha, marcacao, foco })
            const temCounter = LISTA_FORMACOES.some((formacao) => ESTILOS.some((e) => LINHAS.some((l) => MARCACOES.some((mc) => FOCOS.some((f) => lerConfronto(meu, plano({ formacao, estilo: e, linha: l, marcacao: mc, foco: f })).saldo < 0)))))
            expect(temCounter, `${estilo}/${linha}/${marcacao}/${foco}`).toBe(true)
          }
  })

  it('a leitura da tela usa os mesmos numeros do motor e mostra os dois lados', () => {
    const contra = plano({ estilo: 'contra_ataque' })
    const linhaAlta = plano({ linha: 'alta' })
    expect(vantagemNoConfronto(contra, linhaAlta)).toBeGreaterThan(0)
    const meu = lerConfronto(contra, linhaAlta)
    expect(meu.saldo).toBeGreaterThan(0)
    expect(meu.fortes.join(' ')).toMatch(/Linha Alta/)
    const deles = lerConfronto(linhaAlta, contra)
    expect(deles.saldo).toBe(-meu.saldo)
    expect(deles.riscos.join(' ')).toMatch(/Contra-ataque/)
    expect(lerConfronto(TATICA_PADRAO, TATICA_PADRAO).saldo).toBe(0)
  })

  it('a IA acha a resposta: contra Linha Alta ela troca para um estilo que ataca as costas', () => {
    const r = melhorResposta(plano({ estilo: 'posse' }), plano({ linha: 'alta' }))
    expect(r).not.toBeNull()
    expect(lerConfronto(plano({ estilo: 'posse', ...r }), plano({ linha: 'alta' })).saldo).toBeGreaterThan(0)
    // Sem counter em jogo, nada muda
    expect(melhorResposta(TATICA_PADRAO, plano({ estilo: 'jogo_direto', linha: 'baixa' }))).not.toEqual({ estilo: 'contra_ataque' })
  })

  it('em campo o counter pesa: Contra-ataque faz mais gols na Linha Alta do que na Linha Baixa', () => {
    const naAlta = golsDoVisitante({ linha: 'alta' }, { estilo: 'contra_ataque' }, 250)
    const naBaixa = golsDoVisitante({ linha: 'baixa' }, { estilo: 'contra_ataque' }, 250)
    expect(naAlta).toBeGreaterThan(naBaixa + 0.3)
  }, 120_000)
})
