// Teste leve de WebGL (sem importar o three): sem ele, a transmissao usa o campo 2D de reserva.
export function webglDisponivel(): boolean {
  try {
    const c = document.createElement('canvas')
    return Boolean(c.getContext('webgl2') ?? c.getContext('webgl'))
  } catch {
    return false
  }
}
