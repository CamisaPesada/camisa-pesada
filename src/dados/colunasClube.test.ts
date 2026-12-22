import { describe, expect, it } from 'vitest'
import sql from '../../supabase_schema.sql?raw'
import { COLUNAS_CLUBE_LEGIVEIS } from './colunasClube'

/** Colunas da tabela clubes no supabase_schema.sql (create table + alter table add column). */
function colunasDoSchema(): string[] {
  const inicio = sql.indexOf('create table if not exists public.clubes (')
  const corpo = sql.slice(inicio, sql.indexOf('\n);', inicio))
  const daTabela = corpo
    .split('\n')
    .slice(1)
    .map((l) => /^\s{2}([a-z_]+)\s/.exec(l)?.[1])
    .filter((c): c is string => !!c && c !== 'constraint' && c !== 'unique' && c !== 'primary' && c !== 'check')
  const adicionadas = [...sql.matchAll(/alter table public\.clubes add column if not exists ([a-z_]+)/g)].map((m) => m[1])
  return [...new Set([...daTabela, ...adicionadas])]
}

describe('Colunas de clubes legiveis pelo navegador', () => {
  it('todas as colunas do banco, menos a Prancheta e o treino (segredo ate o apito)', () => {
    const esperado = colunasDoSchema().filter((c) => c !== 'prancheta' && c !== 'treino')
    expect([...COLUNAS_CLUBE_LEGIVEIS].sort()).toEqual(esperado.sort())
  })
})
