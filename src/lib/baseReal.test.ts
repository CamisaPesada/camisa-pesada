import { describe, expect, it } from 'vitest'
import {
  alturaDoTexto,
  completarPosicoes,
  idadeEm,
  limparNome,
  nacionalidadeDoTexto,
  nascimentoDoTexto,
  nascimentoEstimado,
  peDoTexto,
  posicaoDaSigla,
  posicaoPeloNumero,
  posicoesDoTexto,
  caracteristicaDoPatch,
  casarElencos,
  nascimentoPelaIdadeDoPatch,
  posicaoCombinaComPatch,
  posicaoDoPatch,
  semelhancaDeNome,
  semelhancaComPatch,
  meioGenerico,
  mesmaPessoa,
  statusDoPatchConfiavel,
  titularesPelasSumulas,
  repetidosParaRemover,
  type OcorrenciaJogador,
  siglaAutomatica,
  slug,
  type CandidatoPosicao,
} from './baseReal'

describe('limparNome', () => {
  it('tira marcacao de wiki, desambiguacao e numero de camisa da CBF', () => {
    expect(limparNome('[[Agustín Rossi|Rossi]]')).toBe('Rossi')
    expect(limparNome('Jorginho (meio-campista)')).toBe('Jorginho')
    expect(limparNome('Paulinho (futebolista, 2000)')).toBe('Paulinho')
    expect(limparNome("'''Gastón Olveira''' {{Capitán|12px}} ³")).toBe('Gastón Olveira')
    expect(limparNome('Negueba - 7')).toBe('Negueba')
    expect(limparNome('30 - Ronald Carvalho')).toBe('Ronald Carvalho')
  })
})

describe('slug', () => {
  it('gera identificador sem acento', () => {
    expect(slug('São Paulo FC')).toBe('sao-paulo-fc')
    expect(slug('Atlético-MG')).toBe('atletico-mg')
  })
})

describe('posicaoDaSigla', () => {
  it('le siglas exatas (pt) e grupos (es)', () => {
    expect(posicaoDaSigla('G')).toBe('GOL')
    expect(posicaoDaSigla('LD')).toBe('LAT')
    expect(posicaoDaSigla('LE')).toBe('LAT')
    expect(posicaoDaSigla('Z')).toBe('ZAG')
    expect(posicaoDaSigla('Z/LE')).toBe('ZAG')
    expect(posicaoDaSigla('V')).toBe('VOL')
    expect(posicaoDaSigla('M')).toBe('MEI')
    expect(posicaoDaSigla('A')).toBe('ATA')
    expect(posicaoDaSigla('POR')).toBe('GOL')
    expect(posicaoDaSigla('ARQ')).toBe('GOL')
    expect(posicaoDaSigla('DEL')).toBe('ATA')
    expect(posicaoDaSigla('DEF')).toBe('DEF')
    expect(posicaoDaSigla('MED')).toBe('MED')
    expect(posicaoDaSigla('?')).toBeNull()
  })
})

describe('posicoesDoTexto', () => {
  it('le fichas em portugues, com posicao natural primeiro', () => {
    expect(posicoesDoTexto('[[goleiro]]', 'pt')).toEqual(['GOL'])
    expect(posicoesDoTexto('[[Volante (futebol)|volante]]', 'pt')).toEqual(['VOL'])
    expect(posicoesDoTexto('[[Meia (futebol)|meia-atacante]]', 'pt')).toEqual(['MEI'])
    expect(posicoesDoTexto('[[Meia (futebol)|meia]]', 'pt')).toEqual(['MEI'])
    expect(posicoesDoTexto('[[zagueiro]]', 'pt')).toEqual(['ZAG'])
    expect(posicoesDoTexto('[[Ponta (futebol)|ponta]] / [[centroavante]]', 'pt')).toEqual(['ATA'])
  })

  it('termos genericos dizem so o grupo (meio-campo ou defesa)', () => {
    expect(posicoesDoTexto('[[Lateral (futebol)|lateral-direito]] ou [[meio-campista]]', 'pt')).toEqual(['LAT', 'MED'])
    expect(posicoesDoTexto('[[Defesa (futebol)|defensor]]', 'pt')).toEqual(['DEF'])
    expect(posicoesDoTexto('[[Centrocampista|Mediocampista]]', 'es')).toEqual(['MED'])
    expect(posicoesDoTexto('[[Centrocampista|Volante]]', 'es')).toEqual(['MED'])
    expect(posicoesDoTexto('[[Defensa (fútbol)|Defensa]]', 'es')).toEqual(['DEF'])
  })

  it('le fichas em espanhol', () => {
    expect(posicoesDoTexto('[[Guardameta (fútbol)|Arquero]]', 'es')).toEqual(['GOL'])
    expect(posicoesDoTexto('[[Delantero]]', 'es')).toEqual(['ATA'])
    expect(posicoesDoTexto('[[Defensa (fútbol)|Defensa central]]', 'es')).toEqual(['ZAG'])
    expect(posicoesDoTexto('Lateral derecho', 'es')).toEqual(['LAT'])
    expect(posicoesDoTexto('Mediocentro defensivo y [[Defensa central]]', 'es')).toEqual(['VOL', 'ZAG'])
    expect(posicoesDoTexto('Volante central', 'es')).toEqual(['VOL'])
    expect(posicoesDoTexto('Volante ofensivo', 'es')).toEqual(['MEI'])
    expect(posicoesDoTexto('[[Extremo (fútbol)|Extremo]] izquierdo', 'es')).toEqual(['ATA'])
    expect(posicoesDoTexto('Mediapunta', 'es')).toEqual(['MEI'])
  })

  it('devolve lista vazia quando nao reconhece', () => {
    expect(posicoesDoTexto('treinador', 'pt')).toEqual([])
  })
})

describe('meioGenerico', () => {
  it('sigla unica do meio-campo vira grupo; com as duas (ou com MED) nada muda', () => {
    expect(meioGenerico(['GOL', 'DEF', 'VOL', 'ATA'])).toBe('VOL')
    expect(meioGenerico(['GOL', 'ZAG', 'MEI', 'ATA'])).toBe('MEI')
    expect(meioGenerico(['GOL', 'ZAG', 'VOL', 'MEI', 'ATA'])).toBeNull()
    expect(meioGenerico(['GOL', 'DEF', 'VOL', 'MED', 'ATA'])).toBeNull()
    expect(meioGenerico([])).toBeNull()
  })
})

describe('patch do Brasfoot', () => {
  it('le as 14 caracteristicas com ou sem acento', () => {
    expect(caracteristicaDoPatch('Saída Gol')).toBe('saida-gol')
    expect(caracteristicaDoPatch('Defesa Penalty')).toBe('defesa-penalti')
    expect(caracteristicaDoPatch('Finalização')).toBe('finalizacao')
    expect(caracteristicaDoPatch('Chute')).toBeNull()
  })

  it('separa volante de meia pelas caracteristicas; sem pista clara fica o grupo', () => {
    expect(posicaoDoPatch('Goleiro', [])).toBe('GOL')
    expect(posicaoDoPatch('Lateral', ['cruzamento'])).toBe('LAT')
    expect(posicaoDoPatch('Meia', ['marcacao', 'velocidade'])).toBe('VOL')
    expect(posicaoDoPatch('Meia', ['armacao', 'drible'])).toBe('MEI')
    expect(posicaoDoPatch('Meia', ['passe', 'resistencia'])).toBe('MED')
    expect(posicaoDoPatch('Tecnico', [])).toBeNull()
  })

  it('meia do patch combina com volante e com meia, mas nao com zagueiro', () => {
    expect(posicaoCombinaComPatch('VOL', 'MED')).toBe(true)
    expect(posicaoCombinaComPatch('MEI', 'VOL')).toBe(true)
    expect(posicaoCombinaComPatch('ZAG', 'MED')).toBe(false)
    expect(posicaoCombinaComPatch('LAT', 'LAT')).toBe(true)
  })

  it('reconhece o mesmo jogador escrito de jeitos diferentes', () => {
    expect(semelhancaDeNome('Rossi', 'Agustín Daniel Rossi', 'Agustin Rossi')).toBe(2)
    expect(semelhancaDeNome('De Arrascaeta', 'Giorgian Daniel de Arrascaeta Benedetti', 'Giorgian de Arrascaeta')).toBe(2)
    expect(semelhancaDeNome('Léo Ortiz', null, 'Leo Ortiz')).toBe(3)
    expect(semelhancaDeNome('Ziyech', null, 'Hakim Ziyech')).toBe(1)
    expect(semelhancaDeNome('Pedro', null, 'Bruno Henrique')).toBe(0)
  })

  it('com o patch: grafia parecida e apelido que e o primeiro nome', () => {
    expect(semelhancaComPatch('Felipe Jonathan', null, 'Felipe Jonatan')).toBe(2)
    expect(semelhancaComPatch('Andrés Shmalbach', null, 'Andres Schmalbach')).toBe(2)
    expect(semelhancaComPatch('João Victor', null, 'João Vitor')).toBe(2)
    expect(semelhancaComPatch('Ruan', null, 'Ruan Tressoldi')).toBe(1)
    expect(semelhancaComPatch('Kadu Santos', null, 'Kadu')).toBe(1)
    expect(semelhancaComPatch('Léo Ortiz', null, 'Leo Ortiz')).toBe(3)
    // Apelido curto (3 ou 4 letras) so vale quando e o primeiro nome
    expect(semelhancaComPatch('Léo', null, 'Felipe Léo')).toBe(0)
    expect(semelhancaComPatch('Gabriel Pires', null, 'Gabriel Knesowitsch')).toBe(0)
  })

  it('casa elencos so com os candidatos aceitos (o recusado nao toma a vaga de outro)', () => {
    const nossos = [{ nome: 'Bruno', nomeCompleto: null }]
    // "Bruno Silva" vem antes, mas nao confere; "Bruno Baldini" fica com o par
    expect(casarElencos(nossos, ['Bruno Silva', 'Bruno Baldini'], semelhancaDeNome, (_a, b) => b === 1)).toEqual([{ a: 0, b: 1, nota: 1 }])
  })

  it('casa elencos um para um, pela nota mais alta', () => {
    const nossos = [
      { nome: 'Gabriel', nomeCompleto: null },
      { nome: 'Gabriel Barbosa', nomeCompleto: null },
    ]
    expect(casarElencos(nossos, ['Gabriel Barbosa', 'Gabriel'])).toEqual([
      { a: 0, b: 1, nota: 3 },
      { a: 1, b: 0, nota: 3 },
    ])
    expect(casarElencos(nossos, ['Fulano'])).toEqual([])
  })

  it('converte a idade do patch em nascimento aproximado', () => {
    expect(nascimentoPelaIdadeDoPatch(31)).toBe('1995-07-01')
    expect(nascimentoPelaIdadeDoPatch(0)).toBeNull()
  })
})

describe('posicaoPeloNumero', () => {
  it('usa a convencao brasileira (2 e 6 laterais) e a platina (3 e 4 laterais)', () => {
    expect(posicaoPeloNumero(2, 'BRA')).toBe('LAT')
    expect(posicaoPeloNumero(3, 'BRA')).toBe('ZAG')
    expect(posicaoPeloNumero(2, 'ARG')).toBe('ZAG')
    expect(posicaoPeloNumero(3, 'ARG')).toBe('LAT')
    expect(posicaoPeloNumero(5, 'URU')).toBe('VOL')
    expect(posicaoPeloNumero(9, 'BRA')).toBe('ATA')
    expect(posicaoPeloNumero(21, 'BRA')).toBeNull()
  })
})

describe('completarPosicoes', () => {
  const desconhecido = (numero: number | null = null, golsPorJogo: number | null = null): CandidatoPosicao => ({
    posicao: null,
    grupo: null,
    numero,
    golsPorJogo,
  })

  it('mantem as posicoes conhecidas e marca so as estimadas', () => {
    const r = completarPosicoes(
      [{ posicao: 'GOL', grupo: null, numero: 1, golsPorJogo: null }, { posicao: 'ZAG', grupo: null, numero: 21, golsPorJogo: null }, desconhecido()],
      'BRA',
    )
    expect(r[0]).toEqual({ posicao: 'GOL', estimada: false })
    expect(r[1]).toEqual({ posicao: 'ZAG', estimada: false })
    expect(r[2].estimada).toBe(true)
    expect(r[2].posicao).not.toBe('GOL')
  })

  it('respeita o grupo das paginas em espanhol e a dica do numero', () => {
    const r = completarPosicoes(
      [
        { posicao: null, grupo: 'DEF', numero: 3, golsPorJogo: null },
        { posicao: null, grupo: 'DEF', numero: 2, golsPorJogo: null },
        { posicao: null, grupo: 'MED', numero: 5, golsPorJogo: null },
        { posicao: null, grupo: 'MED', numero: 10, golsPorJogo: null },
      ],
      'ARG',
    )
    expect(r.map((x) => x.posicao)).toEqual(['LAT', 'ZAG', 'VOL', 'MEI'])
  })

  it('quem faz muitos gols vira atacante', () => {
    const r = completarPosicoes([desconhecido(27, 0.4)], 'BRA')
    expect(r[0].posicao).toBe('ATA')
  })

  it('equilibra um elenco inteiro sem posicao na composicao alvo', () => {
    const r = completarPosicoes(Array.from({ length: 22 }, () => desconhecido()), 'BRA')
    const conta = (p: string): number => r.filter((x) => x.posicao === p).length
    expect(conta('GOL')).toBe(0)
    expect(conta('LAT')).toBe(4)
    expect(conta('ZAG')).toBe(5)
    expect(conta('VOL')).toBe(4)
    expect(conta('MEI')).toBe(4)
    expect(conta('ATA')).toBe(5)
  })

  it('e deterministico', () => {
    const lista = Array.from({ length: 15 }, (_, i) => desconhecido(i % 3 === 0 ? i : null, i % 4 === 0 ? 0.3 : null))
    expect(completarPosicoes(lista, 'BRA')).toEqual(completarPosicoes(lista, 'BRA'))
  })
})

describe('campos das fichas', () => {
  it('pe preferido', () => {
    expect(peDoTexto('[[destro]]')).toBe('direito')
    expect(peDoTexto('canhoto')).toBe('esquerdo')
    expect(peDoTexto('Zurdo')).toBe('esquerdo')
    expect(peDoTexto('ambidestro')).toBe('ambos')
    expect(peDoTexto('')).toBeNull()
  })

  it('data de nascimento nos formatos comuns', () => {
    expect(nascimentoDoTexto('{{Dni|21|8|1995}}')).toBe('1995-08-21')
    expect(nascimentoDoTexto('{{fecha|29|03|1995|edad}}')).toBe('1995-03-29')
    expect(nascimentoDoTexto('{{data de nascimento e idade|1991|12|20}}')).toBe('1991-12-20')
    expect(nascimentoDoTexto('{{fecha de nacimiento|2002|9|21}}')).toBe('2002-09-21')
    expect(nascimentoDoTexto('20 de dezembro de 1991')).toBe('1991-12-20')
    expect(nascimentoDoTexto('9 de marzo de 1995')).toBe('1995-03-09')
    expect(nascimentoDoTexto('[[Belo Horizonte]], [[23 de julho]] de [[1999]]')).toBe('1999-07-23')
    expect(nascimentoDoTexto('Rosario, 1.º de enero de 2001')).toBe('2001-01-01')
    expect(nascimentoDoTexto('sem data')).toBeNull()
    expect(nascimentoDoTexto('{{dni|31|13|1995}}')).toBeNull()
  })

  it('altura em centimetros', () => {
    expect(alturaDoTexto('1,93 m')).toBe(193)
    expect(alturaDoTexto('{{altura|m=1.88}}')).toBe(188)
    expect(alturaDoTexto('{{altura|m=2}}')).toBe(200)
    expect(alturaDoTexto('185 cm')).toBe(185)
    expect(alturaDoTexto('alto')).toBeNull()
  })

  it('nacionalidade em codigo FIFA', () => {
    expect(nacionalidadeDoTexto('{{ARGn|o}}')).toBe('ARG')
    expect(nacionalidadeDoTexto('{{URYn|o}}')).toBe('URU')
    expect(nacionalidadeDoTexto('{{BRAn|o}}<br/>{{ITAn|o}}')).toBe('BRA')
    expect(nacionalidadeDoTexto('COL')).toBe('COL')
    expect(nacionalidadeDoTexto('PRY')).toBe('PAR')
    expect(nacionalidadeDoTexto('Paraguay')).toBe('PAR')
    expect(nacionalidadeDoTexto('Perú')).toBe('PER')
    expect(nacionalidadeDoTexto('[[Nacionalidad uruguaya|Uruguaya]]<br>[[Ciudadanía italiana|Italiana]]')).toBe('URU')
    expect(nacionalidadeDoTexto('[[Colombiano]]')).toBe('COL')
    expect(nacionalidadeDoTexto('Brasil')).toBe('BRA')
  })
})

describe('idade', () => {
  it('nascimento estimado da a idade pedida na referencia', () => {
    const ref = '2027-01-01'
    expect(nascimentoEstimado(26, ref)).toBe('2000-07-01')
    expect(idadeEm(nascimentoEstimado(26, ref), ref)).toBe(26)
    expect(idadeEm(nascimentoEstimado(22, ref), ref)).toBe(22)
  })

  it('conta aniversario ainda nao feito', () => {
    expect(idadeEm('1995-03-09', '2027-01-01')).toBe(31)
    expect(idadeEm('1995-01-01', '2027-01-01')).toBe(32)
  })
})

describe('siglaAutomatica', () => {
  it('usa a 1a palavra util e evita repetir', () => {
    const usadas = new Set<string>()
    const a = siglaAutomatica('Club Atlético Boca Juniors', usadas)
    usadas.add(a)
    expect(a).toBe('BOC')
    const b = siglaAutomatica('Universidad Católica', usadas)
    usadas.add(b)
    const c = siglaAutomatica('Universitario de Deportes', usadas)
    expect(b).toBe('UNI')
    expect(c).not.toBe('UNI')
    expect(c).toMatch(/^[A-Z]{3}$/)
  })
})

describe('jogador repetido em dois clubes', () => {
  const o = (nome: string, nascimentoExato: string | null, prioridade: number, extra: Partial<OcorrenciaJogador> = {}): OcorrenciaJogador => ({
    nome,
    nomeCompleto: null,
    nascimentoExato,
    artigo: null,
    prioridade,
    ...extra,
  })

  it('reconhece a mesma pessoa pelo nome e pela data exata', () => {
    expect(mesmaPessoa(o('Hulk', '1986-07-25', 0), o('Hulk', '1986-07-25', 0, { nomeCompleto: 'Givanildo Vieira de Sousa' }))).toBe(true)
    expect(mesmaPessoa(o('Rossi', '1995-08-21', 0, { nomeCompleto: 'Agustin Rossi' }), o('Agustin Rossi', '1995-08-21', 0))).toBe(true)
  })

  it('nao junta homonimos de datas diferentes nem datas tiradas da idade', () => {
    expect(mesmaPessoa(o('Vitinho', '2001-07-01', 0), o('Vitinho', '2001-08-02', 0))).toBe(false)
    expect(mesmaPessoa(o('Vitinho', null, 0), o('Vitinho', null, 0))).toBe(false)
    expect(mesmaPessoa(o('Pedro Silva', '2000-01-01', 0), o('Joao Souza', '2000-01-01', 0))).toBe(false)
  })

  it('junta pelo mesmo artigo da Wikipedia mesmo com nomes escritos diferente', () => {
    expect(mesmaPessoa(o('Tiquinho', '1991-01-17', 0, { artigo: 'Tiquinho Soares' }), o('Francisco Soares', '1991-01-17', 0, { artigo: 'Tiquinho Soares' }))).toBe(true)
  })

  it('fica so a ocorrencia de maior prioridade e, no empate, a primeira', () => {
    const lista = [o('Hulk', '1986-07-25', 1), o('Hulk', '1986-07-25', 6), o('Outro', '1986-07-25', 9), o('Mina', '1995-03-28', 1), o('Mina', '1995-03-28', 1)]
    expect([...repetidosParaRemover(lista)].sort()).toEqual([0, 4])
  })
})

describe('titulares (destaque)', () => {
  const elenco = [
    { nome: 'De Arrascaeta', nomeCompleto: 'Giorgian Daniel de Arrascaeta Benedetti' },
    { nome: 'Pedro', nomeCompleto: 'Pedro Guilherme Abreu dos Santos' },
    { nome: 'Rossi', nomeCompleto: 'Agustin Daniel Rossi' },
    { nome: 'Joao Victor', nomeCompleto: null },
  ]

  it('titular e quem entrou jogando em quase metade dos jogos lidos, casando por apelido ou nome completo', () => {
    const atletas = [
      { nome: 'Giorgian Daniel de Arrascaeta Benedetti', apelido: 'Arrascaeta', titular: 12 },
      { nome: 'Pedro Guilherme Abreu dos Santos', apelido: 'Pedro', titular: 7 },
      { nome: 'Agustin Daniel Rossi', apelido: 'Rossi', titular: 15 },
      { nome: 'Joao Victor da Silva', apelido: 'Joao Victor', titular: 6 },
    ]
    // 15 jogos: precisa de 7 (45%)
    expect([...titularesPelasSumulas(elenco, atletas, 15)].sort()).toEqual([0, 1, 2])
  })

  it('o Status do patch so vale com uma quantidade plausivel de titulares', () => {
    expect(statusDoPatchConfiavel(11)).toBe(true)
    expect(statusDoPatchConfiavel(37)).toBe(false)
    expect(statusDoPatchConfiavel(4)).toBe(false)
  })
})
