// Modo Dia (padrao) e Modo Noite. A escolha fica salva no navegador e vira o
// atributo data-tema="noite" na tag <html>: o CSS (src/index.css) troca as cores.
// O index.html aplica o modo salvo ANTES do jogo desenhar, para nao piscar.

export type Tema = 'dia' | 'noite'

/** Mesma chave usada pelo script do index.html (mantenha as duas iguais). */
export const CHAVE_TEMA = 'camisapesada_tema'

/** Qualquer valor desconhecido ou ausente vira o Modo Dia. */
export function normalizarTema(valor: unknown): Tema {
  return valor === 'noite' ? 'noite' : 'dia'
}

export function temaOposto(tema: Tema): Tema {
  return tema === 'noite' ? 'dia' : 'noite'
}

/** Modo que esta valendo agora na pagina. */
export function temaDoDocumento(): Tema {
  return normalizarTema(document.documentElement.dataset.tema)
}

/** Troca as cores da pagina e lembra a escolha neste navegador. */
export function aplicarTema(tema: Tema): void {
  if (tema === 'noite') document.documentElement.dataset.tema = 'noite'
  else delete document.documentElement.dataset.tema
  try {
    localStorage.setItem(CHAVE_TEMA, tema)
  } catch {
    // Navegador sem localStorage (aba anonima bloqueada): o modo vale so ate fechar a aba.
  }
}
