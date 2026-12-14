// Cliente Supabase (somente chave publica anon/publishable - Regra R3.6).
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? ''
const chave = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? ''

/** true quando o .env tem URL e chave reais (nao os textos de exemplo). */
export const supabaseConfigurado =
  url.startsWith('https://') && !url.includes('SEU-PROJETO') && chave.length > 20 && !chave.startsWith('cole-aqui')

let cliente: SupabaseClient | null = null

export function obterSupabase(): SupabaseClient {
  if (!supabaseConfigurado) {
    throw new Error('Supabase nao configurado: preencha o arquivo .env (veja .env.example).')
  }
  if (!cliente) {
    cliente = createClient(url, chave, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: 'camisapesada_auth' },
      realtime: { params: { eventsPerSecond: 10 } },
    })
  }
  return cliente
}
