// Escolhe automaticamente o repositorio: Supabase (se o .env estiver preenchido) ou Local (teste).
import { criarRepoLocal } from './repoLocal'
import { criarRepoSupabase } from './repoSupabase'
import type { Repositorio } from './repositorio'
import { supabaseConfigurado } from './supabaseCliente'

export function criarRepositorio(): Repositorio {
  return supabaseConfigurado ? criarRepoSupabase() : criarRepoLocal()
}

export type { Repositorio } from './repositorio'
