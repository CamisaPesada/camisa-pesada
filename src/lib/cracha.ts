// Credencial do tecnico na tela de login (prototipo da pagina inicial): numero e iniciais do cracha.

/** Numero de inscricao de 4 digitos, fixo para cada apelido (mesmo apelido, mesmo numero). */
export function numeroDaCredencial(apelido: string): string {
  let h = 2166136261
  for (const c of apelido.trim().toLowerCase()) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0
  return String(h % 10000).padStart(4, '0')
}

/** Iniciais para o retrato (ate 2 letras; "?" sem apelido). */
export function iniciais(apelido: string): string {
  const partes = apelido.trim().split(/\s+/).filter(Boolean)
  if (partes.length === 0) return '?'
  const letras = partes.length === 1 ? partes[0].slice(0, 2) : partes[0][0] + partes[partes.length - 1][0]
  return letras.toUpperCase()
}
