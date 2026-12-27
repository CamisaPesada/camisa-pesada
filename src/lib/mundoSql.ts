// Texto do supabase_mundo.sql: a tabela mundial (clubes estrangeiros e os seus elencos) gravada uma vez so
// para todas as ligas. As tabelas e as funcoes que as usam ficam no supabase_schema.sql; este arquivo so
// troca os dados (apaga e grava de novo, entao pode rodar quantas vezes precisar). Gerado por
// src/lib/mundoSql.test.ts (npx vitest run -u src/lib/mundoSql.test.ts).
import type { ClubeDoMundo, JogadorDoMundo } from './mundo'

/** Vagas da 1a temporada da liga: os brasileiros da temporada real e a Recopa (Flamengo x Lanus). */
export interface VagaInicial {
  realId: string
  copa: 'LIB' | 'SUL' | 'REC'
  /** Na Recopa, 1 = joga em casa (o campeao da Libertadores) e 2 = visitante; nas outras, 1 */
  ordem: number
}

const COPA_DA_TAG: Readonly<Record<string, 'LIB' | 'SUL'>> = { libertadores: 'LIB', 'sul-americana': 'SUL' }

export function vagasIniciais(brasileiros: readonly { id: string; copas?: readonly string[] }[], clubes: readonly ClubeDoMundo[]): VagaInicial[] {
  const vagas: VagaInicial[] = []
  for (const c of [...brasileiros, ...clubes.map((x) => ({ id: x.realId, copas: x.copas }))]) {
    for (const tag of c.copas ?? []) {
      const copa = COPA_DA_TAG[tag]
      if (copa) vagas.push({ realId: c.id, copa, ordem: 1 })
    }
  }
  vagas.push({ realId: 'flamengo', copa: 'REC', ordem: 1 }, { realId: 'arg-lanus', copa: 'REC', ordem: 2 })
  return vagas.sort((a, b) => (a.copa + a.realId < b.copa + b.realId ? -1 : 1))
}

const texto = (s: string) => `'${s.replace(/'/g, "''")}'`
const json = (v: unknown) => `${texto(JSON.stringify(v))}::jsonb`
const lista = (v: readonly string[]) => `array[${v.map(texto).join(', ')}]::text[]`

export function sqlDoMundo(clubes: readonly ClubeDoMundo[], jogadores: readonly JogadorDoMundo[], vagas: readonly VagaInicial[]): string {
  const linhasClubes = [...clubes]
    .sort((a, b) => a.ordem - b.ordem)
    .map((c) =>
      [
        texto(c.realId),
        c.ordem,
        texto(c.pais),
        texto(c.nome),
        texto(c.sigla),
        texto(c.estado),
        texto(c.cidade),
        c.lat,
        c.lng,
        texto(c.nomeEstadio),
        c.estadio.arquibancada,
        c.estadio.gramado,
        c.estadio.ct,
        c.estadio.iluminacao,
        json(c.escudo),
        json(c.uniformeTitular),
        json(c.uniformeReserva),
        c.forcaReal,
        c.forca,
      ].join(', '),
    )
  const linhasJogadores = [...jogadores]
    .sort((a, b) => (a.realId < b.realId ? -1 : a.realId > b.realId ? 1 : 0))
    .map((j) => [texto(j.realId), texto(j.clubeReal), texto(j.nome), texto(j.posicao), j.overall, j.potencial, j.idade, lista(j.tracos), j.reputacao].join(', '))
  const blocos = (linhas: string[]) => linhas.map((l, i) => `  (${l})${i === linhas.length - 1 ? ';' : ','}`).join('\n')
  return [
    '-- =====================================================================',
    '-- CAMISA PESADA - TABELA MUNDIAL (clubes estrangeiros das copas)',
    '-- Rodar DEPOIS do supabase_schema.sql, no SQL Editor do Supabase (TESTE e Producao).',
    '-- Pode rodar de novo: apaga e grava tudo outra vez. Gerado por src/lib/mundoSql.ts,',
    '-- nao editar a mao. Dados: mega patch do Brasfoot (uso autorizado pelo autor) e base real.',
    '-- =====================================================================',
    '',
    'begin;',
    'delete from public.mundo_vagas_iniciais;',
    'delete from public.mundo_jogadores;',
    'delete from public.mundo_clubes;',
    '',
    'insert into public.mundo_clubes (real_id, ordem, pais, nome, sigla, estado, cidade, lat, lng, nome_estadio,',
    '  estadio_arquibancada, estadio_gramado, estadio_ct, estadio_iluminacao, escudo, uniforme_titular, uniforme_reserva,',
    '  forca_real, forca) values',
    blocos(linhasClubes),
    '',
    'insert into public.mundo_jogadores (real_id, clube_real, nome, posicao, overall, potencial, idade, tracos, reputacao) values',
    blocos(linhasJogadores),
    '',
    'insert into public.mundo_vagas_iniciais (real_id, copa, ordem) values',
    blocos(vagas.map((v) => `${texto(v.realId)}, ${texto(v.copa)}, ${v.ordem}`)),
    'commit;',
    '',
    `select count(*) as clubes_do_mundo from public.mundo_clubes;`,
    '',
  ].join('\n')
}
