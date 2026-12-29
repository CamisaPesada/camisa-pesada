// Replay automatico do gol ligado ou desligado (item 20 do teste dos amigos, 2026-12-29), guardado no navegador.
// Desligado, o gol nao repete sozinho; o botao "Ver o lance de novo" continua valendo.
const CHAVE_REPLAY = 'camisa-pesada:replay-automatico'

export function replayLigado(): boolean {
  try {
    return localStorage.getItem(CHAVE_REPLAY) !== '0'
  } catch {
    return true
  }
}

export function salvarReplay(ligado: boolean) {
  try {
    localStorage.setItem(CHAVE_REPLAY, ligado ? '1' : '0')
  } catch {
    // Navegador sem armazenamento (aba anonima restrita): vale so nesta tela
  }
}
