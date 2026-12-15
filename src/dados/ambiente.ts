// Onde o jogo esta rodando: Producao (site dos amigos), Previa (link de teste do Pull Request) ou local.
import { supabaseConfigurado } from './supabaseCliente'

declare const __AMBIENTE__: string | undefined

export const AMBIENTE: string = typeof __AMBIENTE__ === 'string' ? __AMBIENTE__ : 'local'

/**
 * Ferramentas de conferencia (Laboratorio do Estadio) aparecem so na Previa de teste e no Modo Local,
 * nunca no site dos amigos.
 */
export const ferramentasDeTeste = AMBIENTE === 'preview' || !supabaseConfigurado
