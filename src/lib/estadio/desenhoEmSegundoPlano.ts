// Fila dos desenhos pesados do estadio: um trabalhador so para o site, com cache das ultimas vistas.
// Sem Web Worker (testes, navegador antigo) desenha na propria pagina, fora do render.
import type { ParametrosEstadio, VistaEstadio } from './comum'
import { desenharEstadio } from './desenhar'

type Pixels = Uint8ClampedArray<ArrayBuffer>

const LIMITE_CACHE = 12
const cache = new Map<string, Pixels>()
const esperando = new Map<number, { vista: VistaEstadio; p: ParametrosEstadio; pronto: (d: Pixels) => void }>()
const emAndamento = new Map<string, Promise<Pixels>>()
let trabalhador: Worker | null | undefined
let proximoId = 1

export function chaveDoDesenho(vista: VistaEstadio, p: ParametrosEstadio): string {
  return JSON.stringify([vista, p])
}

export function desenhoGuardado(chave: string): Pixels | undefined {
  return cache.get(chave)
}

function guardar(chave: string, dados: Pixels) {
  cache.delete(chave)
  cache.set(chave, dados)
  while (cache.size > LIMITE_CACHE) cache.delete(cache.keys().next().value as string)
}

function desenharAqui(vista: VistaEstadio, p: ParametrosEstadio): Promise<Pixels> {
  return new Promise((resolver) => setTimeout(() => resolver(desenharEstadio(vista, p)), 0))
}

function obterTrabalhador(): Worker | null {
  if (trabalhador !== undefined) return trabalhador
  if (typeof Worker === 'undefined') return (trabalhador = null)
  try {
    const w = new Worker(new URL('./trabalhadorEstadio.ts', import.meta.url), { type: 'module' })
    w.onmessage = (e: MessageEvent<{ id: number; dados: Pixels }>) => {
      const pedido = esperando.get(e.data.id)
      if (!pedido) return
      esperando.delete(e.data.id)
      pedido.pronto(e.data.dados)
    }
    // se o trabalhador quebrar, os pedidos que faltam sao desenhados na pagina
    w.onerror = () => {
      trabalhador = null
      for (const pedido of esperando.values()) void desenharAqui(pedido.vista, pedido.p).then(pedido.pronto)
      esperando.clear()
    }
    trabalhador = w
  } catch {
    trabalhador = null
  }
  return trabalhador
}

/** Desenha (ou devolve do cache) sem travar a pagina. */
export function desenharEmSegundoPlano(vista: VistaEstadio, p: ParametrosEstadio): Promise<Pixels> {
  const chave = chaveDoDesenho(vista, p)
  const pronto = cache.get(chave)
  if (pronto) return Promise.resolve(pronto)
  const andando = emAndamento.get(chave)
  if (andando) return andando
  const w = obterTrabalhador()
  const promessa = (
    w
      ? new Promise<Pixels>((resolver) => {
          const id = proximoId++
          esperando.set(id, { vista, p, pronto: resolver })
          w.postMessage({ id, vista, p })
        })
      : desenharAqui(vista, p)
  ).then((dados) => {
    guardar(chave, dados)
    emAndamento.delete(chave)
    return dados
  })
  emAndamento.set(chave, promessa)
  return promessa
}
