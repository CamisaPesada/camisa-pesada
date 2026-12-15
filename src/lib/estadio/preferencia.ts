// Vista do estadio escolhida pelo jogador, guardada no navegador (como o tema Dia/Noite).
import { VISTAS_ESTADIO, type VistaEstadio } from './comum'

export const CHAVE_VISTA_ESTADIO = 'camisapesada_vista_estadio'
export const VISTA_PADRAO: VistaEstadio = 'maquete'

export function lerVista(valor: string | null | undefined): VistaEstadio {
  return VISTAS_ESTADIO.find((v) => v === valor) ?? VISTA_PADRAO
}

export function vistaSalva(): VistaEstadio {
  try {
    return lerVista(localStorage.getItem(CHAVE_VISTA_ESTADIO))
  } catch {
    return VISTA_PADRAO
  }
}

export function salvarVista(vista: VistaEstadio) {
  try {
    localStorage.setItem(CHAVE_VISTA_ESTADIO, vista)
  } catch {
    // navegador sem armazenamento (aba anonima restrita): a escolha vale so ate fechar a tela
  }
}
