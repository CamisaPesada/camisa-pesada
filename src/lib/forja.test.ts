import { describe, expect, it } from 'vitest'
import type { Clube } from '../tipos/dominio'
import { decodificarEscudo, gerarEscudo, TAMANHO_ESCUDO } from './escudo'
import { pintarPixel, RETOQUES_VAZIOS } from './editorEscudo'
import {
  bloqueioDaForja,
  camisasComCoresDoEscudo,
  escudoFinal,
  escudoMontado,
  identidadeDoRascunho,
  lerReceita,
  lerRascunho,
  rascunhoInicial,
  receitaDoRascunho,
  siglaSugerida,
  sortearEscolhas,
  uniformesProvisorios,
  PASSO_ARQUETIPO,
  PASSO_RESERVA,
  PASSOS_FORJA,
  ULTIMO_PASSO,
  type RascunhoForja,
} from './forja'
import { problemaNaIdentidade } from './identidadeClube'
import { PALETA_RETRO } from './paleta'
import { uniformesParecidos } from './uniforme'

const vaga = {
  id: 'c1', ligaId: 'l1', donoId: null, donoApelido: null, ehIa: true, divisao: 'C', vaga: 24, realId: 'real-x', forcaReal: 50,
  nome: 'Clube Real', sigla: 'REA', estado: 'PE', cidade: 'Recife', lat: -8.05, lng: -34.88, fundacao: 1905, lema: '',
  nomeEstadio: 'Estádio Real', escudo: { versao: 2, pixels: '.'.repeat(1024) }, uniformeTitular: {} as Clube['uniformeTitular'],
  uniformeReserva: {} as Clube['uniformeReserva'], arquetipo: null, forjaConcluida: false, identidadeEditadaTemporada: null,
  receitaEscudo: null, estadio: { arquibancada: 1, gramado: 1, ct: 1, iluminacao: 1 }, caixa: 0, moral: 70, entrosamento: 30,
  formacao: '4-4-2', postura: 'equilibrado', mantoSagrado: false, pressaoArquibancada: false, rituaisUsados: [], encerrouCompras: false,
  obra: null, emprestimo: null, rodadasNoVermelho: 0,
} satisfies Clube
const ctx = { seedLiga: 42, perfilId: 'p1', apelido: 'Zeca', siglasUsadas: new Set(['ZFC']), anoAtual: 2026 }

describe('Rascunho inicial da Forja', () => {
  it('vaga nova: sugestoes a partir do apelido e da cidade da vaga, estadio para o usuario batizar', () => {
    const r = rascunhoInicial({ ...ctx, clube: vaga })
    expect(r.passo).toBe(0)
    expect(r.nome).toBe('Zeca F.C.')
    expect(r.sigla).toMatch(/^[A-Z]{3}$/)
    expect(r.sigla).not.toBe('ZFC')
    expect([r.estado, r.cidade]).toEqual(['PE', 'Recife'])
    expect(r.fundacao).toBe(2026)
    expect(r.nomeEstadio).toBe('')
    expect(r.retoques).toBe(RETOQUES_VAZIOS)
  })

  it('cidade fora da lista cai na capital de SP', () => {
    const r = rascunhoInicial({ ...ctx, clube: { ...vaga, estado: 'XX', cidade: 'Lugar Nenhum' } })
    expect([r.estado, r.cidade]).toEqual(['SP', 'São Paulo'])
  })

  it('o proprio clube abre com o contrato que ja assinou', () => {
    const meu = { ...vaga, donoId: 'p1', ehIa: false, arquetipo: 'paizao' as const }
    expect(rascunhoInicial({ ...ctx, clube: meu }).arquetipo).toBe('paizao')
  })

  it('o proprio clube abre com a receita salva', () => {
    const receita = { moldura: 'portugues', padrao: 'vertical', primaria: 1, secundaria: 0, detalhe: 4, anel: 0, simbolo: 'galo', retoques: pintarPixel(RETOQUES_VAZIOS, 0, 0, 8, false) }
    const meu = { ...vaga, donoId: 'p1', nome: 'Meu Clube', sigla: 'MEU', forjaConcluida: true, nomeEstadio: 'Alçapão', receitaEscudo: receita }
    const r = rascunhoInicial({ ...ctx, clube: meu })
    expect(r.nome).toBe('Meu Clube')
    expect(r.nomeEstadio).toBe('Alçapão')
    expect(r.escudo.moldura).toBe('portugues')
    expect(r.retoques).toBe(receita.retoques)
  })

  it('receita estragada nao quebra: volta ao sorteio', () => {
    expect(lerReceita({ moldura: 'inexistente' })).toBeNull()
    expect(lerReceita(null)).toBeNull()
    const meu = { ...vaga, donoId: 'p1', receitaEscudo: { moldura: 'x', padrao: 'liso', primaria: 1, secundaria: 1, detalhe: 1, anel: 1, simbolo: null, retoques: '' } }
    expect(rascunhoInicial({ ...ctx, clube: meu }).escudo).toEqual(sortearEscolhas(42, 'p1', 0))
  })
})

describe('Escudo do rascunho', () => {
  const r: RascunhoForja = { ...rascunhoInicial({ ...ctx, clube: vaga }), sigla: 'CPS' }

  it('a sigla do passo 1 vai para a faixa do escudo', () => {
    expect(escudoMontado(r)).toEqual(gerarEscudo({ ...r.escudo, sigla: 'CPS' }))
    expect(escudoMontado({ ...r, sigla: 'X' })).not.toEqual(escudoMontado(r))
  })

  it('retoques entram no escudo final e na receita', () => {
    const comRetoque = { ...r, retoques: pintarPixel(RETOQUES_VAZIOS, 0, 0, 8, false) }
    expect(decodificarEscudo(escudoFinal(comRetoque))[0]).toBe(8)
    expect(receitaDoRascunho(comRetoque).retoques).toBe(comRetoque.retoques)
    expect(lerReceita(receitaDoRascunho(comRetoque))).toEqual({ escudo: r.escudo, retoques: comRetoque.retoques })
  })

  it('identidade pronta para salvar passa nas regras do banco', () => {
    const d = identidadeDoRascunho({ ...r, nomeEstadio: 'Alçapão do Barro' })
    expect([d.lat, d.lng]).toEqual([-8.05, -34.88])
    expect(d.escudo.pixels).toHaveLength(TAMANHO_ESCUDO * TAMANHO_ESCUDO)
    expect(problemaNaIdentidade(d, new Set(), 2026)).toBeNull()
  })

  it('sorteio: mesma variacao = mesmo escudo; outra variacao muda', () => {
    expect(sortearEscolhas(1, 'p', 0)).toEqual(sortearEscolhas(1, 'p', 0))
    const varios = new Set(Array.from({ length: 8 }, (_, i) => JSON.stringify(sortearEscolhas(1, 'p', i))))
    expect(varios.size).toBeGreaterThan(4)
  })
})

describe('Camisas nas cores do escudo', () => {
  const cor = (i: number) => PALETA_RETRO[i]

  it('a vaga nova abre com a titular na primaria/secundaria e a reserva invertida', () => {
    for (let s = 1; s <= 40; s++) {
      const r = rascunhoInicial({ ...ctx, seedLiga: s, clube: vaga })
      const { primaria: p, secundaria: sec, detalhe: d } = r.escudo
      expect(r.titular.cores).toEqual([cor(p), cor(sec), cor(d)])
      expect(r.reserva.cores).toEqual([cor(sec), cor(p), cor(d)])
      expect(r.camisasMexidas).toEqual({ titular: false, reserva: false })
      // Nunca abre o Estudio com o aviso de "parecidas" so por causa da inversao
      expect(uniformesParecidos(r.titular, r.reserva)).toBe(false)
    }
  })

  it('trocar as cores do escudo repinta so as camisas que o tecnico nao mexeu', () => {
    const r = rascunhoInicial({ ...ctx, clube: vaga })
    const novo = camisasComCoresDoEscudo({ ...r, escudo: { ...r.escudo, primaria: 4, secundaria: 1, detalhe: 8 } })
    expect(novo.titular.cores).toEqual([cor(4), cor(1), cor(8)])
    expect(novo.reserva.cores).toEqual([cor(1), cor(4), cor(8)])
    const mexida = { ...r, titular: { ...r.titular, cores: [cor(12), cor(12), cor(12)] as [string, string, string] }, camisasMexidas: { titular: true, reserva: false } }
    const depois = camisasComCoresDoEscudo({ ...mexida, escudo: { ...r.escudo, primaria: 4, secundaria: 1, detalhe: 8 } })
    expect(depois.titular).toEqual(mexida.titular)
    expect(depois.reserva.cores).toEqual([cor(1), cor(4), cor(8)])
  })

  it('clube ja fundado nunca tem as camisas repintadas', () => {
    const t = { padrao: 'listras_verticais', cores: ['#111111', '#222222', '#333333'], gola: 'redonda', manga: 'curta', patrocinio: 'X' } as const
    const fundado = { ...vaga, donoId: 'p1', forjaConcluida: true, uniformeTitular: { ...t, cores: [...t.cores] }, uniformeReserva: { ...t, cores: [...t.cores] } } as unknown as Clube
    const r = rascunhoInicial({ ...ctx, clube: fundado })
    expect(r.titular.cores).toEqual(['#111111', '#222222', '#333333'])
    expect(r.camisasMexidas).toEqual({ titular: true, reserva: true })
  })

  it('rascunho de antes desta mudanca: quem ja passou pelo Estudio fica com as camisas que tem', () => {
    const r = rascunhoInicial({ ...ctx, clube: vaga })
    const { camisasMexidas: _c, ...antigo } = r
    expect(lerRascunho(JSON.stringify({ ...antigo, passo: PASSO_RESERVA + 1 }), r)?.camisasMexidas).toEqual({ titular: true, reserva: true })
    expect(lerRascunho(JSON.stringify({ ...antigo, passo: 2 }), r)?.camisasMexidas).toEqual({ titular: false, reserva: false })
  })
})

describe('Rascunho no navegador (sobrevive ao F5)', () => {
  const r = rascunhoInicial({ ...ctx, clube: vaga })
  const doClube = uniformesProvisorios(1, 'outro')
  const ler = (texto: string | null) => lerRascunho(texto, doClube)

  it('ida e volta', () => {
    expect(ler(JSON.stringify({ ...r, passo: 3 }))).toEqual({ ...r, passo: 3 })
    expect(ler(JSON.stringify({ ...r, passo: PASSO_RESERVA }))?.passo).toBe(PASSO_RESERVA)
  })

  it('rascunho de antes do Estudio de Uniformes ganha os uniformes do clube', () => {
    const { titular: _t, reserva: _r, ...antigo } = r
    expect(ler(JSON.stringify(antigo))).toEqual({ ...r, ...doClube })
  })

  it('guarda o contrato escolhido no passo 8 (o ultimo passo)', () => {
    expect(PASSOS_FORJA[PASSO_ARQUETIPO]).toBe('Arquétipo')
    expect(ULTIMO_PASSO).toBe(PASSO_ARQUETIPO)
    expect(r.arquetipo).toBeNull()
    const escolhido = { ...r, passo: PASSO_ARQUETIPO, arquetipo: 'olheiro' as const }
    expect(ler(JSON.stringify(escolhido))).toEqual(escolhido)
  })

  it('rascunho de antes dos Arquetipos (ou com arquetipo que nao existe) volta sem contrato', () => {
    const { arquetipo: _a, ...antigo } = r
    expect(ler(JSON.stringify(antigo))).toEqual(r)
    expect(ler(JSON.stringify({ ...r, arquetipo: 'presidente' }))?.arquetipo).toBeNull()
  })

  it('lixo ou versao antiga e ignorado', () => {
    expect(ler(null)).toBeNull()
    expect(ler('{quebrado')).toBeNull()
    expect(ler(JSON.stringify({ ...r, versao: 2 }))).toBeNull()
    expect(ler(JSON.stringify({ ...r, passo: 9 }))).toBeNull()
    expect(ler(JSON.stringify({ ...r, retoques: 'abc' }))).toBeNull()
    expect(ler(JSON.stringify({ ...r, escudo: { ...r.escudo, anel: 99 } }))).toBeNull()
    expect(ler(JSON.stringify({ ...r, titular: { ...r.titular, gola: 'role' } }))).toBeNull()
  })
})

describe('Sigla sugerida', () => {
  it('3 letras do nome, sem repetir as da liga', () => {
    expect(siglaSugerida('Clube Pesado', new Set())).toMatch(/^[A-Z]{3}$/)
    const usada = siglaSugerida('Clube Pesado', new Set())
    expect(siglaSugerida('Clube Pesado', new Set([usada]))).not.toBe(usada)
    expect(siglaSugerida('Z', new Set())).toBe('')
  })
})

describe('Quem pode abrir a Forja', () => {
  const lobby = { status: 'lobby' as const, temporadaAtual: 1, rodadaAtual: 0 }
  const fraco = { ...vaga, id: 'fraco', vaga: 24, forcaReal: 40 }
  const forte = { ...vaga, id: 'forte', vaga: 1, forcaReal: 70 }
  const clubes = [forte, fraco]

  it('qualquer clube real da Serie C ainda da IA pode ser substituido (o mais forte tambem)', () => {
    expect(bloqueioDaForja(fraco, clubes, lobby, 'p1')).toBeNull()
    expect(bloqueioDaForja(forte, clubes, lobby, 'p1')).toBeNull()
  })

  it('quem ja tem clube vai para a Forja do proprio clube', () => {
    const meu = { ...fraco, donoId: 'p1' }
    expect(bloqueioDaForja(meu, [forte, meu], lobby, 'p1')).toBeNull()
    expect(bloqueioDaForja(forte, [forte, meu], lobby, 'p1')?.irPara?.id).toBe('fraco')
    expect(bloqueioDaForja(forte, [forte, meu], lobby, 'p1')?.motivo).toMatch(/Você já comanda/)
    expect(bloqueioDaForja(meu, [forte, meu], lobby, 'p2')?.motivo).toMatch(/já tem técnico/)
  })

  it('liga comecada: vaga fechada; o proprio clube so muda 1 vez por temporada', () => {
    const rolando = { status: 'temporada' as const, temporadaAtual: 3, rodadaAtual: 5 }
    expect(bloqueioDaForja(fraco, clubes, rolando, 'p1')?.motivo).toMatch(/já começou/)
    expect(bloqueioDaForja({ ...fraco, donoId: 'p1' }, clubes, rolando, 'p1')).toBeNull()
    expect(bloqueioDaForja({ ...fraco, donoId: 'p1', identidadeEditadaTemporada: 3 }, clubes, rolando, 'p1')?.motivo).toMatch(/temporada/)
  })

  it('fora da Serie C ou vaga inexistente: bloqueado', () => {
    expect(bloqueioDaForja({ ...fraco, divisao: 'A' }, clubes, lobby, 'p1')).not.toBeNull()
    expect(bloqueioDaForja(undefined, clubes, lobby, 'p1')).not.toBeNull()
  })
})
