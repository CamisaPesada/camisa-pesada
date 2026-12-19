// Cameras da transmissao (Secao 7.6): fica fora da cena para a tela nao carregar o three antes da hora.
export type ModoCamera = 'tv' | 'tatica' | 'bola'

export const NOME_CAMERA: Record<ModoCamera, string> = { tv: 'Transmissão TV', tatica: 'Visão Tática', bola: 'Foco na Bola' }
