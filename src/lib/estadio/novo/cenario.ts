// Motor novo: cenário dos estádios especiais (arredores da Maquete, fundos das cidades, primeiro plano
// do Cartão-postal) e as 3 vistas montadas a partir da receita de cada estádio.
import type { Tela } from '../tela'
import { H, PELES, W, arvore, ceu, clarear, corCamisa, escurecer, ipe, misturar, nuvem, ru, serraDoCurral, skyline } from './arte'
import { Cena, type V3 } from './mineiraoEstrutura'
import { alcanceExterno, alturaDoEstadio, camera, corDoCampo, desenharEstadio, extensao, naFoto, orbita, pintarChao, type Camera, type Estrutura } from './motor'

const mod = (a: number, m: number) => ((a % m) + m) % m
const RAD = Math.PI / 180

// ---------- Receita dos arredores ----------
export interface Via {
  tipo: 'avenida' | 'rua' | 'rodovia' | 'ferrovia' | 'canal'
  /** Um ponto da via e o rumo dela (graus, 0 = norte). */
  p: readonly [number, number]
  rumo: number
  larg: number
}
export interface Arredores {
  malha: { passo: readonly [number, number]; giro: number; origem: readonly [number, number]; rua?: number }
  vias: readonly Via[]
  /** Água do lado esquerdo de quem anda pela linha no rumo. */
  agua?: { p: readonly [number, number]; rumo: number; cor?: string; praia?: number }
  esplanada: number
  piso: readonly [string, string]
  estacionamentos?: ReadonlyArray<readonly [number, number, number, number]>
  parques?: ReadonlyArray<readonly [number, number, number]>
  favelas?: ReadonlyArray<readonly [number, number, number]>
  /** Círculos sem casas (onde ficam os marcos). */
  vazios?: ReadonlyArray<readonly [number, number, number]>
  casas: { telhas: readonly string[]; paredes: readonly string[]; predios: number; andares: readonly [number, number]; piscinas?: number }
  verdes: readonly string[]
  /** Árvores por hectare nos lotes e gramados (os parques são sempre cheios). */
  arvores: number
  lote: string
  marcos?: (c: Cena, cam: Camera) => void
  /** Terreno do clube junto do estádio (CT): retângulo do mundo [x0, z0, x1, z1] que entra na quadra do estádio. */
  anexo?: readonly [number, number, number, number]
  /** Chão pronto dentro da quadra do estádio (campos de treino, estacionamento do CT), sem casas nem árvores. */
  chao?: (X: number, Z: number) => string | null
  /** Uso de um lote fora da quadra do estádio (praça, escola, campinho, terreno baldio, comércio): sem casas; 'parque' e 'grama' ganham árvores. */
  lugar?: (X: number, Z: number) => { tipo: 'clube' | 'parque' | 'grama'; cor: string } | null
  /** Árvore da região (palmeira, araucária, mandacaru...): devolve true quando desenhou; false = copa redonda. */
  arvore?: (c: Cena, X: number, Z: number, r: number) => boolean
}

export type Regiao = 'rio' | 'bh' | 'sp' | 'go' | 'poa'

export interface Especial {
  estrutura: Estrutura
  arredores: Arredores
  regiao: Regiao
  /** Fundo do Panorama e do Cartão-postal (céu já pintado; base = linha do horizonte). */
  fundo: (t: Tela, base: number, vista: 'panorama' | 'postal', escala?: number) => void
  /** Rumo da câmera do Cartão-postal (graus: 180 = olhando para o sul, a partir do norte). */
  postal: {
    rumo: number
    nome: string
    piso: readonly [string, string]
    extras?: (c: Cena, cam: Camera, cores: readonly string[]) => void
    distancia?: number
    /** Sem a placa do nome embaixo (o nome já aparece no estádio). */
    semLetreiro?: boolean
    /** Quantas pessoas soltas na praça (padrão 260). */
    gente?: number
    /** Altura da câmera (padrão pela altura do estádio). */
    altura?: number
    /**
     * Foto aérea baixa (estádios genéricos): a fachada de frente com a praça, as ruas, as casas
     * e as árvores do bairro em volta, e a paisagem da região no horizonte.
     */
    alto?: { altura: number; distancia: number; focal: number; centro: number; alcance: number; rumo?: number }
  }
  maquete?: { rumo?: number; escala?: number }
  /** Câmera do Panorama: distância atrás da beira do campo, altura e linha do horizonte na tela. */
  panorama?: {
    recuo?: number
    altura?: number
    horizonte?: number
    zoom?: number
    /**
     * Câmera alta da TV mirando o centro do campo (o gramado inteiro aparece, com os dois gols).
     * A paisagem da região fica logo em cima da arquibancada do fundo, sem o chão vazio atrás dela.
     */
    alta?: { altura: number; recuo: number; focal: number; centro: number }
  }
  /** Chão do Panorama fora do anel pela distância (null = o padrão). */
  chaoDoPanorama?: (X: number, Z: number, t: number) => string | null
  /** Árvores da região nas bordas do Cartão-postal (sem = pela `regiao`). */
  bordas?: (t: Tela) => void
}

// ---------- Vias ----------
function sobreVia(v: Via, X: number, Z: number): { t: number; l: number } {
  const r = v.rumo * RAD
  const dx = X - v.p[0]
  const dz = Z - v.p[1]
  return { t: dx * Math.cos(r) - dz * Math.sin(r), l: dx * Math.sin(r) + dz * Math.cos(r) }
}
const ASFALTO = ['#585c62', '#5c6066', '#54585e']
const asfalto = (X: number, Z: number) => ASFALTO[Math.floor(ru(Math.floor(X * 0.8), Math.floor(Z * 0.8), 5) * 3)]!
const GRAMA = ['#6fa255', '#7aae5e', '#82b565']
const grama = (X: number, Z: number) => GRAMA[Math.floor(ru(Math.floor(X / 2), Math.floor(Z / 2), 3) * 3)]!

function corDaVia(v: Via, X: number, Z: number, t: number, l: number): string | null {
  const meia = v.larg / 2
  const at = Math.abs(t)
  if (v.tipo === 'ferrovia') {
    if (at > meia + 1) return null
    if (at > meia) return '#8c8674'
    const trilho = mod(t + meia, 4.6)
    if (Math.abs(trilho - 1.6) < 0.18 || Math.abs(trilho - 3.0) < 0.18) return '#9aa0a6'
    if (trilho > 1.1 && trilho < 3.5 && mod(l, 0.9) < 0.3) return '#6a5844'
    return ru(Math.floor(X * 2), Math.floor(Z * 2), 7) < 0.5 ? '#8f8778' : '#a0988a'
  }
  if (v.tipo === 'canal') {
    if (at > meia + 1.5) return null
    if (at > meia) return '#c9c2b0'
    if (at > meia - 1.2) return '#a8a496'
    return ru(Math.floor(X / 3), Math.floor(Z / 2), 7) < 0.05 ? '#7fa8a0' : '#557f78'
  }
  const borda = v.tipo === 'rodovia' ? 5 : 1.5
  if (at > meia + borda) return null
  if (at > meia) return v.tipo === 'rodovia' ? grama(X, Z) : '#c9c2b0'
  if (v.tipo === 'rodovia') {
    if (at < 0.8) return '#b8b4aa'
    if (Math.abs(at - meia / 2) < 0.2 && mod(l, 10) < 5) return '#e8e4d0'
    return asfalto(X, Z)
  }
  if (v.tipo === 'avenida') {
    if (at < 2) return grama(X, Z)
    if (Math.abs(at - (meia + 2) / 2) < 0.2 && mod(l, 9) < 4.5) return '#e8e4d0'
    return asfalto(X, Z)
  }
  if (at < 0.18 && mod(l, 9) < 4.5) return '#e8c84a'
  return asfalto(X, Z)
}

// ---------- Chão dos arredores ----------
type Tipo = 'agua' | 'via' | 'esplanada' | 'clube' | 'estacionamento' | 'parque' | 'favela' | 'rua' | 'calcada' | 'lote' | 'grama'
interface Contexto { e: Estrutura; a: Arredores; externo: number; hMed: number; L: V3; quadra: [number, number, number, number] }

/** Coordenadas da malha de ruas (girada) de um ponto do chão. */
function naMalha(a: Arredores, X: number, Z: number): [number, number] {
  const m = a.malha
  const g = m.giro * RAD
  const dx = X - m.origem[0]
  const dz = Z - m.origem[1]
  return [dx * Math.cos(g) + dz * Math.sin(g), -dx * Math.sin(g) + dz * Math.cos(g)]
}

/** Avenidas, ruas e rodovias seguem a malha (no eixo e em cima de uma rua dela): nada de via torta cortando as quadras em triângulo. Ferrovia e canal seguem o traçado real. */
function naGrade(a: Arredores): Arredores {
  const m = a.malha
  const g = m.giro * RAD
  const rua = m.rua ?? 7
  const vias = a.vias.map((v): Via => {
    if (v.tipo === 'ferrovia' || v.tipo === 'canal') return v
    const dif = (r: number) => Math.abs(mod(v.rumo - r + 90, 180) - 90)
    const [gx, gz] = naMalha(a, v.p[0], v.p[1])
    const linha = (c: number, passo: number) => Math.round((c - rua / 2) / passo) * passo + rua / 2
    if (dif(-m.giro) <= dif(90 - m.giro)) {
      const c = linha(gx, m.passo[0])
      return { ...v, rumo: -m.giro, p: [m.origem[0] + c * Math.cos(g), m.origem[1] + c * Math.sin(g)] }
    }
    const c = linha(gz, m.passo[1])
    return { ...v, rumo: 90 - m.giro, p: [m.origem[0] - c * Math.sin(g), m.origem[1] + c * Math.cos(g)] }
  })
  return { ...a, vias }
}

/** A quadra inteira do estádio na malha: as ruas contornam o terreno e nenhuma passa por baixo dele. */
function quadraDoEstadio(e: Estrutura, a: Arredores, externo: number): [number, number, number, number] {
  const r = externo + a.esplanada + 4
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity]
  const pontos: Array<readonly [number, number]> = []
  for (let i = 0; i < 96; i++) {
    const [X, Z] = e.forma.ponto(i / 96, r)
    pontos.push([X, Z])
  }
  if (a.anexo) {
    const [ax0, az0, ax1, az1] = a.anexo
    pontos.push([ax0, az0], [ax1, az0], [ax0, az1], [ax1, az1])
  }
  for (const [X, Z] of pontos) {
    const [gx, gz] = naMalha(a, X, Z)
    x0 = Math.min(x0, gx); x1 = Math.max(x1, gx); z0 = Math.min(z0, gz); z1 = Math.max(z1, gz)
  }
  const [px, pz] = a.malha.passo
  const rua = a.malha.rua ?? 7
  return [Math.floor((x0 - rua) / px) * px + rua, Math.floor((z0 - rua) / pz) * pz + rua, Math.ceil(x1 / px) * px, Math.ceil(z1 / pz) * pz]
}

function naAgua(a: Arredores, X: number, Z: number) {
  if (!a.agua) return Infinity
  const r = a.agua.rumo * RAD
  const dx = X - a.agua.p[0]
  const dz = Z - a.agua.p[1]
  const l = dx * Math.sin(r) + dz * Math.cos(r)
  return dx * Math.cos(r) - dz * Math.sin(r) + 5 * Math.sin(l * 0.025) + 2 * Math.sin(l * 0.09)
}

function classe(ctx: Contexto, X: number, Z: number): { tipo: Tipo; cor: string } {
  const { a, e } = ctx
  const ag = naAgua(a, X, Z)
  if (ag < 0) return { tipo: 'agua', cor: ru(Math.floor(X / 3), Math.floor(Z / 1.5), 7) < 0.04 ? '#a8d4ea' : ru(Math.floor(X / 5), Math.floor(Z / 5), 8) < 0.3 ? (a.agua?.cor ? clarear(a.agua.cor, 0.05) : '#4f8eb5') : (a.agua?.cor ?? '#4a88b0') }
  const praia = a.agua?.praia ?? 0
  if (ag < praia) return { tipo: 'via', cor: ru(Math.floor(X), Math.floor(Z), 6) < 0.15 ? '#e0cc98' : ag < 2 ? '#d8c896' : '#ead9a8' }
  if (ag < praia + 1.2) return { tipo: 'via', cor: '#b9b29c' }
  if (ag < praia + 8) return { tipo: 'esplanada', cor: mod(Math.floor(X / 2) + Math.floor(Z / 2), 2) ? '#ddd6c0' : '#d5cdb6' }
  const rho = e.forma.rho(X, Z)
  if (rho < ctx.externo + a.esplanada) {
    const borda = rho > ctx.externo + a.esplanada - 1.2
    const piso = borda ? '#b9b2a2' : mod(Math.floor(X / 6) + Math.floor(Z / 6), 2) ? a.piso[0] : a.piso[1]
    return { tipo: 'esplanada', cor: piso }
  }
  const [gx, gz] = naMalha(a, X, Z)
  const [q0, r0, q1, r1] = ctx.quadra
  const naQuadra = gx >= q0 && gx < q1 && gz >= r0 && gz < r1
  for (const v of a.vias) {
    // avenida não atravessa a quadra do estádio: encontra a rua que contorna o terreno
    if (naQuadra && v.tipo !== 'ferrovia' && v.tipo !== 'canal') continue
    const { t, l } = sobreVia(v, X, Z)
    const cor = corDaVia(v, X, Z, t, l)
    if (cor) return { tipo: 'via', cor }
  }
  for (const [x0, z0, x1, z1] of a.estacionamentos ?? []) {
    if (X >= x0 && X < x1 && Z >= z0 && Z < z1) {
      const col = mod(X - x0, 15)
      if (col > 6 && col < 9) return { tipo: 'estacionamento', cor: asfalto(X, Z) }
      if (mod(Z - z0, 2.6) < 0.25) return { tipo: 'estacionamento', cor: '#e8e4d8' }
      return { tipo: 'estacionamento', cor: mod(Math.floor(X) + Math.floor(Z), 2) ? '#6f7377' : '#73777b' }
    }
  }
  for (const [x, z, r] of a.parques ?? []) if (Math.hypot(X - x, Z - z) < r) return { tipo: 'parque', cor: grama(X, Z) }
  for (const [x, z, r] of a.favelas ?? []) if (Math.hypot(X - x, Z - z) < r) return { tipo: 'favela', cor: ru(Math.floor(X / 2), Math.floor(Z / 2), 4) < 0.5 ? '#a08a72' : '#8d8070' }
  for (const [x, z, r] of a.vazios ?? []) if (Math.hypot(X - x, Z - z) < r) return { tipo: 'grama', cor: grama(X, Z) }
  const m = a.malha
  if (naQuadra) {
    const borda = Math.min(gx - q0, q1 - gx, gz - r0, r1 - gz)
    if (borda < 1.4) return { tipo: 'calcada', cor: '#cdc6b4' }
    const pronto = a.chao?.(X, Z)
    if (pronto) return { tipo: 'clube', cor: pronto }
    return { tipo: 'grama', cor: grama(X, Z) }
  }
  const rua = m.rua ?? 7
  const pa = mod(gx, m.passo[0])
  const pb = mod(gz, m.passo[1])
  if (pa < rua || pb < rua) return { tipo: 'rua', cor: asfalto(X, Z) }
  if (pa < rua + 1.4 || pa > m.passo[0] - 1.4 || pb < rua + 1.4 || pb > m.passo[1] - 1.4) return { tipo: 'calcada', cor: '#cdc6b4' }
  const uso = a.lugar?.(X, Z)
  if (uso) return uso
  return { tipo: 'lote', cor: ru(Math.floor(X / 3), Math.floor(Z / 3), 13) < 0.5 ? a.lote : misturar(a.lote, '#8db46a', 0.5) }
}

function corDoChao(ctx: Contexto, X: number, Z: number): string {
  const cor = corDoCampo(ctx.e, X, Z)
  if (cor) return cor
  const k = classe(ctx, X, Z)
  // sombra do estádio no chão
  if (k.tipo !== 'agua') {
    const L = ctx.L
    const sx = X + (L[0] / L[1]) * ctx.hMed
    const sz = Z + (L[2] / L[1]) * ctx.hMed
    if (ctx.e.forma.rho(sx, sz) < ctx.externo - 2) return misturar(k.cor, '#2f3a2e', 0.4)
  }
  return k.cor
}

// ---------- Casas, favelas, árvores e carros ----------
function livre(ctx: Contexto, X: number, Z: number) {
  const t = classe(ctx, X, Z).tipo
  return t === 'lote'
}

function bairros(c: Cena, cam: Camera, ctx: Contexto) {
  const { a } = ctx
  const m = a.malha
  const g = m.giro * RAD
  const cg = Math.cos(g)
  const sg = Math.sin(g)
  const mundo = (gx: number, gz: number): [number, number] => [m.origem[0] + gx * cg - gz * sg, m.origem[1] + gx * sg + gz * cg]
  const rua = m.rua ?? 7
  const [PX, PZ] = m.passo
  const lotes: Array<[number, number, number, number, number, string, string, boolean, number]> = []
  for (let i = -30; i < 30; i++) {
    for (let j = -30; j < 30; j++) {
      const qx0 = i * PX + rua + 2
      const qx1 = (i + 1) * PX - 2
      const qz0 = j * PZ + rua + 2
      const qz1 = (j + 1) * PZ - 2
      const centro = mundo((qx0 + qx1) / 2, (qz0 + qz1) / 2)
      if (!naFoto(cam, centro[0], centro[1], 60)) continue
      const cantos = [mundo(qx0, qz0), mundo(qx1, qz0), mundo(qx0, qz1), mundo(qx1, qz1), centro]
      if (!cantos.some(([x, z]) => livre(ctx, x, z))) continue
      // cada casa confere o próprio terreno: a avenida que encosta num canto não esvazia a quadra inteira
      const cabe = (x0: number, z0: number, w: number, d: number) => [mundo(x0, z0), mundo(x0 + w, z0), mundo(x0, z0 + d), mundo(x0 + w, z0 + d)].every(([x, z]) => livre(ctx, x, z))
      const fundo = (qz1 - qz0) / 2 - 1
      for (const frenteNorte of [true, false]) {
        for (let x0 = qx0; x0 + 6 <= qx1; ) {
          const r = ru(i * 131 + Math.floor(x0), j, frenteNorte ? 1 : 2)
          if (r < a.casas.predios) {
            const w = Math.min(16, qx1 - x0)
            const [n0, n1] = a.casas.andares
            const h = (n0 + Math.floor(ru(Math.floor(x0), 3, j * 7 + i) * (n1 - n0 + 1))) * 3
            const dd = Math.min(fundo, 14)
            const [wx, wz] = mundo(x0, frenteNorte ? qz1 - dd : qz0)
            if (cabe(x0, frenteNorte ? qz1 - dd : qz0, w, dd)) lotes.push([wx, wz, w, dd, h, a.casas.paredes[Math.floor(r * 80) % a.casas.paredes.length]!, '#9a9c9a', false, g])
            x0 += w + 1.5
          } else if (r < a.casas.predios + 0.06) {
            x0 += 8 // quintal (árvore ou piscina)
          } else {
            const w = 6.4 + Math.floor(ru(3, Math.floor(x0), j * 5 + i) * 3)
            const d = Math.min(fundo, 9 + (Math.floor(r * 30) % 4))
            const [wx, wz] = mundo(x0, frenteNorte ? qz1 - 1 - d : qz0 + 1)
            const sobrado = r > 0.86
            if (cabe(x0, frenteNorte ? qz1 - 1 - d : qz0 + 1, w, d)) lotes.push([wx, wz, w, d, sobrado ? 6 : 3.4, a.casas.paredes[Math.floor(r * 97) % a.casas.paredes.length]!, a.casas.telhas[Math.floor(r * 53) % a.casas.telhas.length]!, !sobrado, g])
            x0 += w + 1.2
          }
        }
      }
      // piscinas nos quintais dos bairros de casarão
      if (a.casas.piscinas && ru(i, j, 41) < a.casas.piscinas) {
        const [px, pz] = mundo(qx0 + (qx1 - qx0) * 0.4, (qz0 + qz1) / 2 - 2)
        c.superficie((u, v) => [px + (u * 8 * cg - v * 4 * sg), 0.15, pz + (u * 8 * sg + v * 4 * cg)], (u, v) => (u < 0.06 || u > 0.94 || v < 0.1 || v > 0.9 ? '#e8e4d8' : '#5fb8d8'), 20, 10)
      }
    }
  }
  for (const l of lotes) c.caixa(...l)
}

function favelas(c: Cena, cam: Camera, ctx: Contexto) {
  const cores = ['#b5643c', '#c47a4a', '#a9583a', '#e8d8c0', '#d88a9a', '#8ab0d0', '#e0c060', '#b8b0a0', '#c9a27a']
  for (const [fx, fz, r] of ctx.a.favelas ?? []) {
    const casas: Array<[number, number, number, number, number, string]> = []
    for (let x = fx - r; x < fx + r; x += 5.2) {
      for (let z = fz - r; z < fz + r; z += 5.2) {
        const k = Math.floor(x * 3 + z * 7)
        const X = x + ru(k, 1, 60) * 1.4
        const Z = z + ru(k, 2, 60) * 1.4
        if (Math.hypot(X - fx, Z - fz) > r - 2 || !naFoto(cam, X, Z, 40) || ru(k, 3, 60) < 0.08) continue
        if (classe(ctx, X, Z).tipo !== 'favela') continue
        const w = 3.2 + ru(k, 4, 60) * 1.6
        const d = 3.2 + ru(k, 5, 60) * 1.6
        casas.push([X, Z, w, d, 3 + Math.floor(ru(k, 6, 60) * 3) * 2.8, cores[Math.floor(ru(k, 7, 60) * cores.length)]!])
      }
    }
    casas.sort((p, q) => cam.tela([q[0], 0, q[1]])[2] - cam.tela([p[0], 0, p[1]])[2])
    for (const [X, Z, w, d, h, cor] of casas) c.caixa(X, Z, w, d, h, cor, ru(Math.floor(X), Math.floor(Z), 8) < 0.7 ? '#8d8d88' : '#a8563a')
  }
}

function arborizar(c: Cena, cam: Camera, ctx: Contexto) {
  const { a } = ctx
  const lugares: Array<[number, number, number]> = []
  const alcance = 1400
  const n = Math.round(9000 * Math.max(0.3, a.arvores / 20))
  for (let i = 0; i < n; i++) {
    const X = cam.pos[0] + (ru(i, 1, 21) - 0.5) * alcance * 2
    const Z = cam.pos[2] + ru(i, 2, 21) * alcance * 1.6
    if (!naFoto(cam, X, Z)) continue
    const k = classe(ctx, X, Z)
    const chance = k.tipo === 'parque' ? 1 : k.tipo === 'grama' ? a.arvores / 20 : k.tipo === 'lote' ? a.arvores / 60 : k.tipo === 'esplanada' && ctx.e.forma.rho(X, Z) > ctx.externo + a.esplanada * 0.75 ? 0.5 : 0
    if (ru(i, 7, 21) > chance) continue
    lugares.push([X, Z, 2.4 + ru(i, 9) * 2.6])
  }
  // canteiro das avenidas
  for (const v of a.vias) {
    if (v.tipo !== 'avenida') continue
    const r = v.rumo * RAD
    // canteiro com falhas, espaçamento e tamanho variados (fila reta e igual parece desenho de criança)
    for (let i = 0, l = -1200; l < 1200; i++, l += 7 + ru(i, 3, 29) * 14) {
      if (ru(i, 5, 29) < 0.4) continue
      const lado = (ru(i, 6, 29) - 0.5) * 2.4
      const X = v.p[0] + Math.sin(r) * l + Math.cos(r) * lado
      const Z = v.p[1] + Math.cos(r) * l - Math.sin(r) * lado
      if (naFoto(cam, X, Z) && classe(ctx, X, Z).tipo === 'via') lugares.push([X, Z, 2 + ru(i, 8, 29) * 1.8])
    }
  }
  lugares.sort((p, q) => cam.tela([q[0], 0, q[1]])[2] - cam.tela([p[0], 0, p[1]])[2])
  for (const [X, Z, r] of lugares) {
    if (a.arvore?.(c, X, Z, r)) continue
    const flor = ru(Math.floor(X), Math.floor(Z), 8) < 0.05
    const verde = a.verdes[Math.floor(ru(Math.floor(X), 5, Math.floor(Z)) * a.verdes.length)]!
    c.arvore(X, Z, r, flor ? (ctx.a.verdes.includes('#8a5fb0') ? '#a070c8' : '#e9b822') : verde)
  }
}

const CORES_CARRO = ['#e8e8e8', '#c0282c', '#2a2a2a', '#3a5a9a', '#b0b4b8', '#e8c020', '#f4f4f4']
function carros(c: Cena, cam: Camera, ctx: Contexto) {
  for (const v of ctx.a.vias) {
    if (v.tipo === 'ferrovia' || v.tipo === 'canal') continue
    const r = v.rumo * RAD
    const faixas = v.tipo === 'rua' ? [-1.8, 1.8] : v.tipo === 'avenida' ? [-(v.larg / 2) + 2, -3.6, 3.6, v.larg / 2 - 2] : [-(v.larg / 2) + 2.2, -3, 3, v.larg / 2 - 2.2]
    const n = v.tipo === 'rua' ? 20 : 60
    for (let i = 0; i < n; i++) {
      const l = (ru(i, 31, Math.floor(v.p[0])) - 0.5) * 1600
      const t = faixas[Math.floor(ru(i, 32, Math.floor(v.p[1])) * faixas.length)]!
      const X = v.p[0] + Math.sin(r) * l + Math.cos(r) * t
      const Z = v.p[1] + Math.cos(r) * l - Math.sin(r) * t
      if (!naFoto(cam, X, Z) || ctx.e.forma.rho(X, Z) < ctx.externo + ctx.a.esplanada + 2) continue
      const onibus = ru(i, 33) < 0.08
      const comp = onibus ? 12 : 4.4
      const cor = onibus ? (ru(i, 35) < 0.5 ? '#e0a020' : '#2f7fbf') : CORES_CARRO[Math.floor(ru(i, 34) * 7)]!
      // caixa girada: comprimento ao longo da via, centrada no ponto
      const cx = 0.9 * Math.cos(r) + (comp / 2) * Math.sin(r)
      const cz = -0.9 * Math.sin(r) + (comp / 2) * Math.cos(r)
      c.caixa(X - cx, Z - cz, 1.8, comp, onibus ? 3.2 : 1.5, cor, escurecer(cor, 0.15), false, -r)
    }
  }
  for (const [x0, z0, x1, z1] of ctx.a.estacionamentos ?? []) {
    for (let col = x0; col < x1; col += 15) {
      for (let z = z0 + 0.3; z < z1 - 2.6; z += 2.6) {
        for (const lado of [0, 9.5]) {
          const k = Math.floor(col * 7 + z * 3 + lado)
          if (ru(k, 71) < 0.15 || col + lado + 5 > x1 || !naFoto(cam, col, z, 20)) continue
          const cor = CORES_CARRO[Math.floor(ru(k, 72) * 7)]!
          c.caixa(col + lado + 0.5, z + 0.35, 4.4, 1.8, 1.4, cor, escurecer(cor, 0.15))
        }
      }
    }
  }
}

function contexto(esp: Especial, L: V3): Contexto {
  const e = esp.estrutura
  const externo = alcanceExterno(e)
  const a = naGrade(esp.arredores)
  return { e, a, externo, hMed: alturaDoEstadio(e), L, quadra: quadraDoEstadio(e, a, externo) }
}

// ---------- Vista B: Maquete ----------
export function desenharMaqueteNova(esp: Especial, cores: readonly string[]): Uint8ClampedArray<ArrayBuffer> {
  const e = esp.estrutura
  const [ax, az] = extensao(e)
  const escala = esp.maquete?.escala ?? Math.max(ax, az * 1.18) / 128
  const cam = orbita([10 * escala, 0, -6 * escala], esp.maquete?.rumo ?? 25, 40, 740 * escala, 620, 135)
  const c = new Cena(cam)
  const ctx = contexto(esp, cam.luz)
  pintarChao(c, cam, (X, Z) => corDoChao(ctx, X, Z))
  desenharEstadio(c, e, cores)
  esp.arredores.marcos?.(c, cam)
  bairros(c, cam, ctx)
  favelas(c, cam, ctx)
  arborizar(c, cam, ctx)
  carros(c, cam, ctx)
  return c.t.dados
}

// ---------- Vista A: Panorama ----------
const CEU_PANORAMA = ['#3b74c4', '#4a82cb', '#5b90d2', '#6d9fd8', '#82afde', '#98bfe4', '#b0d0ea']
export function desenharPanoramaNovo(esp: Especial, cores: readonly string[]): Uint8ClampedArray<ArrayBuffer> {
  const e = esp.estrutura
  const b0 = e.forma.ponto(0.25, 0)[1]
  const D = b0 + (esp.panorama?.recuo ?? 31)
  const camH = esp.panorama?.altura ?? Math.max(9, Math.min(20, alturaDoEstadio(e) * 0.55 + 4))
  const alta = esp.panorama?.alta
  if (alta) return panoramaAlto(esp, cores, alta)
  const yh = esp.panorama?.horizonte ?? 100
  const cam = camera([0, camH, -D], 0, 0, ((esp.panorama?.zoom ?? 394) * D) / 75.5, yh, 'camera')
  const c = new Cena(cam)
  ceu(c.t, yh, CEU_PANORAMA)
  nuvem(c.t, 92, 18, 46)
  nuvem(c.t, 400, 12, 34)
  nuvem(c.t, 300, 28, 22)
  esp.fundo(c.t, yh, 'panorama')
  pintarChao(c, cam, (X, Z, t) => corDoCampo(e, X, Z) ?? esp.chaoDoPanorama?.(X, Z, t) ?? (t < 150 ? escurecer(e.entorno, 0.12) : t > 400 ? misturar('#8a9a80', '#b0c0d0', Math.min(1, (t - 400) / 800)) : '#7f8a78'))
  const torres = e.torres?.filter(([X, Z, h]) => cam.tela([X, h, Z])[2] > 30)
  desenharEstadio(c, { ...e, torres }, cores, { de: -0.04, ate: 0.54, fachada: false })
  bancos(c, cores)
  return c.t.dados
}

/** Panorama da câmera alta (estádios genéricos): campo inteiro embaixo, arquibancada no meio, região em cima. */
function panoramaAlto(esp: Especial, cores: readonly string[], a: { altura: number; recuo: number; focal: number; centro: number }) {
  const e = esp.estrutura
  const b0 = e.forma.ponto(0.25, 0)[1]
  const D = 34 + a.recuo
  const incl = (Math.atan2(a.altura, D) * 180) / Math.PI
  const cam = camera([0, a.altura, -D], 0, incl, a.focal, a.centro, 'camera')
  // atrás do estádio vem o bairro de verdade (casas, ruas e árvores em 3D) e só depois a paisagem da região
  const [ax] = extensao(e)
  const fim = b0 + 300
  const base = Math.round(cam.tela([0, 0, fim])[1])
  const c = new Cena(cam)
  ceu(c.t, base, CEU_PANORAMA)
  nuvem(c.t, 92, Math.max(6, base * 0.3), 46)
  nuvem(c.t, 400, Math.max(4, base * 0.2), 34)
  esp.fundo(c.t, base, 'panorama', 1)
  const ctx = contexto(esp, cam.luz)
  const doClube = (X: number, Z: number) => Math.abs(X) < ax + 12 && Z < b0 + 12
  pintarChao(c, cam, (X, Z) => {
    const campo = corDoCampo(e, X, Z)
    if (campo) return campo
    if (Z > fim) return null
    if (doClube(X, Z)) return escurecer(e.entorno, 0.06)
    return corDoChao(ctx, X, Z)
  })
  // nada na frente do campo nem depois do horizonte do bairro
  const bairro: Camera = { ...cam, tela: (P) => (P[2] < 0 || P[2] > fim || doClube(P[0], P[2]) ? [0, 0, -1] : cam.tela(P)) }
  bairros(c, bairro, ctx)
  favelas(c, bairro, ctx)
  arborizar(c, bairro, ctx)
  carros(c, bairro, ctx)
  // torres de luz só do lado do fundo (as de perto ficariam na frente do campo)
  desenharEstadio(c, { ...e, torres: e.torres?.filter(([, Z]) => Z > 0) }, cores, { de: -0.13, ate: 0.63, enfeitesDeFora: false })
  bancos(c, cores)
  return c.t.dados
}

/** Cartão-postal aéreo baixo: o estádio no bairro, com a região no horizonte. */
function postalAlto(esp: Especial, cores: readonly string[], a: NonNullable<Especial['postal']['alto']>) {
  const e = esp.estrutura
  const mira = alturaDoEstadio(e) * 0.35
  const incl = (Math.atan2(a.altura - mira, a.distancia) * 180) / Math.PI
  // foto tirada da esquina: a câmera gira em volta do estádio pelo rumo
  const rumo = a.rumo ?? 0
  const rr = rumo * RAD
  const cam = camera([-Math.sin(rr) * a.distancia, a.altura, -Math.cos(rr) * a.distancia], rumo, incl, a.focal, a.centro, 'camera')
  // distância de um ponto à frente da câmera, no chão
  const frente = (X: number, Z: number) => (X - cam.pos[0]) * Math.sin(rr) + (Z - cam.pos[2]) * Math.cos(rr)
  // até onde o bairro aparece; dali para trás fica a paisagem da região (sem casas soltas no céu)
  const base = Math.round(cam.tela([Math.sin(rr) * (a.alcance - a.distancia), 0, Math.cos(rr) * (a.alcance - a.distancia)])[1])
  // nada colado na lente (um prédio de perto tapava o canto da foto)
  // e nada entre a câmera e o estádio (um prédio na frente tapava a fachada)
  const [ex, ez] = extensao(e)
  const lado = (X: number, Z: number) => Math.abs((X - cam.pos[0]) * Math.cos(rr) - (Z - cam.pos[2]) * Math.sin(rr))
  const tapa = (X: number, Z: number) => frente(X, Z) < a.distancia - Math.min(ex, ez) && lado(X, Z) < Math.max(ex, ez) + 25
  const perto: Camera = { ...cam, tela: (P) => (frente(P[0], P[2]) > a.alcance || frente(P[0], P[2]) < 75 || tapa(P[0], P[2]) ? [0, 0, -1] : cam.tela(P)) }
  const c = new Cena(cam)
  ceu(c.t, base, CEU_POSTAL)
  nuvem(c.t, 70, Math.max(8, base * 0.3), 50)
  nuvem(c.t, 360, Math.max(6, base * 0.2), 40)
  esp.fundo(c.t, base, 'postal', 1.2)
  const ctx = contexto(esp, cam.luz)
  pintarChao(c, cam, (X, Z) => (frente(X, Z) > a.alcance ? null : corDoChao(ctx, X, Z)))
  desenharEstadio(c, e, cores)
  esp.arredores.marcos?.(c, perto)
  bairros(c, perto, ctx)
  favelas(c, perto, ctx)
  arborizar(c, perto, ctx)
  carros(c, perto, ctx)
  torcidaNaPraca(c, cam, esp, cores, ctx.a.esplanada)
  esp.postal.extras?.(c, cam, cores)
  return c.t.dados
}

/** Torcida chegando pela praça em frente à fachada (dia de jogo). */
function torcidaNaPraca(c: Cena, cam: Camera, esp: Especial, cores: readonly string[], esplanada: number) {
  const e = esp.estrutura
  const [ax, az] = extensao(e)
  const externo = az - e.forma.ponto(0.25, 0)[1]
  const gente: Array<[number, number, number]> = []
  const total = esp.postal.gente ?? 160
  for (let i = 0; i < total * 6 && gente.length < total; i++) {
    const X = (ru(i, 41) * 2 - 1) * ax * 1.05
    // mais gente perto da entrada do meio
    const Z = -az - esplanada * ru(i, 42) ** 1.4 + 3
    const rf = e.forma.rho(X, Z) - externo
    if (rf < 1.5 || rf > esplanada - 1 || ru(i, 43) > 1.15 - Math.abs(X) / (ax * 1.3)) continue
    gente.push([X, Z, i])
  }
  gente.sort((a, b) => cam.tela([b[0], 0, b[1]])[2] - cam.tela([a[0], 0, a[1]])[2])
  for (const [X, Z, i] of gente) pessoa(c, cam, X, Z, cores, i)
}

function bancos(c: Cena, cores: readonly string[]) {
  for (const [x0, cor] of [[-20, cores[0]!], [8, '#c0282c']] as const) {
    c.caixa(x0, 36.6, 12, 1.6, 2.1, '#2a2e36', '#e8eef2')
    for (let i = 0; i < 6; i++) c.caixa(x0 + 0.8 + i * 1.8, 36.9, 0.8, 0.5, 1.1, cor, cor)
  }
}

// ---------- Vista C: Cartão-postal ----------
const CEU_POSTAL = ['#3a72c2', '#4780c9', '#578ecf', '#689cd5', '#7caad9', '#90b9df', '#a6c8e6', '#bcd6ec']
const YH = 166

export function desenharPostalNovo(esp: Especial, cores: readonly string[]): Uint8ClampedArray<ArrayBuffer> {
  if (esp.postal.alto) return postalAlto(esp, cores, esp.postal.alto)
  const e = esp.estrutura
  const [ax, az] = extensao(e)
  const r = esp.postal.rumo * RAD
  const olhaZ = Math.abs(Math.cos(r)) > 0.5
  const larg = olhaZ ? ax : az
  const prof = olhaZ ? az : ax
  const alt = alturaDoEstadio(e)
  const camH = esp.postal.altura ?? (alt > 20 ? 7 : 3.5)
  // longe o bastante para a fachada inteira caber na foto (~440 px de largura)
  const perto = esp.postal.distancia ?? Math.max((440 * (alt - camH)) / 74, larg * 2)
  const D = prof + perto
  const cam = camera([-Math.sin(r) * D, camH, -Math.cos(r) * D], esp.postal.rumo, 0, 440, YH, 'camera')
  const c = new Cena(cam)
  const t = c.t
  ceu(t, YH, CEU_POSTAL)
  nuvem(t, 70, 30, 50)
  nuvem(t, 350, 20, 40)
  nuvem(t, 430, 52, 24)
  esp.fundo(t, YH, 'postal')
  const externo = prof - (olhaZ ? e.forma.ponto(0.25, 0)[1] : e.forma.ponto(0, 0)[0])
  const praca = perto * 0.6
  const [p0, p1] = esp.postal.piso
  pintarChao(c, cam, (X, Z) => {
    const campo = corDoCampo(e, X, Z)
    if (campo) return campo
    const rf = e.forma.rho(X, Z) - externo
    if (rf < praca) {
      if (Math.abs(mod(X * Math.cos(r) - Z * Math.sin(r) + 1000, 40) - 20) < 1.2) return '#b3ac9c'
      return mod(Math.floor(X / 6) + Math.floor(Z / 6), 2) ? p0 : p1
    }
    const q = rf - praca
    if (q < 0.5) return '#9a9486'
    if (q < 3.5) return '#c9c2b0'
    if (q < 14.5) {
      const l = X * Math.cos(r) - Z * Math.sin(r)
      if (q > 3.5 && q < 14.5 && Math.abs(l) < 6 && mod(q, 1.4) < 0.7) return '#f0eee4' // faixa de pedestres
      if (Math.abs(q - 9) < 0.18 && mod(l, 9) < 4.5) return '#e8c84a'
      return asfalto(X, Z)
    }
    return mod(Math.floor(X / 3) + Math.floor(Z / 3), 2) ? '#cfc8b6' : '#c8c1ae'
  })
  desenharEstadio(c, e, cores)
  primeiroPlano(c, cam, esp, cores, externo, praca)
  esp.postal.extras?.(c, cam, cores)
  if (!esp.postal.semLetreiro) letreiro(t, esp.postal.nome, cores)
  return t.dados
}

export function pessoa(c: Cena, cam: Camera, X: number, Z: number, cores: readonly string[], i: number) {
  const [x, y, D] = cam.tela([X, 0, Z])
  if (D < 3) return
  const alt = Math.max(2, Math.round((cam.F * 1.7) / D))
  if (alt > 30) return
  const camisa = corCamisa(cores, ru(i, 7))
  const pele = PELES[Math.floor(ru(i, 8) * 5)]!
  const calca = ru(i, 9) < 0.5 ? '#2c3444' : '#4a5a78'
  // corpo com largura de gente: cabeça, tronco com braços e duas pernas
  const larg = Math.max(1, Math.round(alt * 0.3))
  const x0 = Math.round(x - larg / 2)
  const cabeca = Math.max(1, Math.round(alt * 0.16))
  const pernas = Math.max(1, Math.round(alt * 0.45))
  for (let k = 0; k < alt; k++) {
    const yy = y - k - 1
    if (k >= alt - cabeca) {
      // cabeça mais estreita que o tronco
      const m = larg >= 4 ? 1 : 0
      for (let dx = m; dx < larg - m; dx++) c.pintar(x0 + dx, yy, D - 0.2, k === alt - 1 && larg >= 3 ? escurecer(pele, 0.35) : pele)
    } else if (k >= pernas) {
      for (let dx = 0; dx < larg; dx++) c.pintar(x0 + dx, yy, D - 0.2, dx === larg - 1 && larg > 2 ? escurecer(camisa, 0.18) : camisa)
    } else {
      for (let dx = 0; dx < larg; dx++) {
        if (larg >= 3 && dx === Math.floor(larg / 2) && k < pernas - 1) continue
        c.pintar(x0 + dx, yy, D - 0.2, calca)
      }
    }
  }
  for (let dx = -1; dx <= larg; dx++) c.pintar(x0 + dx, y, D - 0.1, '#a9a290')
}

export function poste(c: Cena, cam: Camera, X: number, Z: number) {
  const [x, y, D] = cam.tela([X, 0, Z])
  if (D < 5) return
  const h = Math.round((cam.F * 9) / D)
  for (let k = 0; k < h; k++) c.pintar(x, y - k, D - 0.3, k % 7 === 0 ? '#5a5e64' : '#3e4248')
  for (let dx = -2; dx <= 2; dx++) c.pintar(x + dx, y - h, D - 0.3, '#3e4248')
  c.pintar(x - 2, y - h + 1, D - 0.3, '#fff2b0')
  c.pintar(x + 2, y - h + 1, D - 0.3, '#fff2b0')
}

/** Palmeira imperial (Rio): tronco cinza liso e o tufo de folhas em leque. */
export function palmeira(t: Tela, x: number, y: number, h: number) {
  for (let k = 0; k < h; k++) t.ret(x - (k < h * 0.15 ? 1 : 0.5), y - k, k < h * 0.15 ? 3 : 2, 1, k % 5 === 0 ? '#9c9890' : '#b8b4aa')
  const topo = y - h
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.05 + (i / 8) * 0.9)
    const comp = h * 0.32
    for (let s = 0; s < comp; s++) {
      const f = s / comp
      const px = x + Math.cos(a) * s
      const py = topo - Math.sin(a) * s + f * f * comp * 0.6
      t.px(px, py, i % 2 ? '#3f7d3a' : '#4f9142')
      t.px(px, py + 1, '#2f5f2c')
    }
  }
  t.elipse(x, topo, 2, 1.5, '#5f8a3a')
}

function primeiroPlano(c: Cena, cam: Camera, esp: Especial, cores: readonly string[], externo: number, praca: number) {
  const e = esp.estrutura
  const t = c.t
  const gente: Array<[number, number, number]> = []
  for (let i = 0; i < (esp.postal.gente ?? 260); i++) {
    const x = ru(i, 2) * W
    const y = YH + 2 + ru(i, 1) ** 1.5 * (H - YH - 4)
    // volta a posição da tela para o chão
    const px = (x + 0.5 - W / 2) / cam.F
    const py = (y + 0.5 - cam.cy) / cam.F
    const dy = cam.fr[1] + px * cam.dir[1] - py * cam.cima[1]
    const k = -cam.pos[1] / dy
    const X = cam.pos[0] + k * (cam.fr[0] + px * cam.dir[0] - py * cam.cima[0])
    const Z = cam.pos[2] + k * (cam.fr[2] + px * cam.dir[2] - py * cam.cima[2])
    const rf = e.forma.rho(X, Z) - externo
    if (rf < 2 || (rf > praca && rf < praca + 14.5)) continue
    gente.push([X, Z, i])
  }
  gente.sort((a, b) => cam.tela([b[0], 0, b[1]])[2] - cam.tela([a[0], 0, a[1]])[2])
  for (const [X, Z, i] of gente) pessoa(c, cam, X, Z, cores, i)
  // postes e bandeiras na praça
  const r = esp.postal.rumo * RAD
  const emPraca = (lado: number, frac: number): [number, number] => {
    const dist = externo + praca * frac
    const b0 = Math.abs(Math.cos(r)) > 0.5 ? e.forma.ponto(0.25, 0)[1] : e.forma.ponto(0, 0)[0]
    const d = b0 + dist
    return [-Math.sin(r) * d + Math.cos(r) * lado, -Math.cos(r) * d - Math.sin(r) * lado]
  }
  for (const [lado, frac] of [[-110, 0.55], [-40, 0.8], [35, 0.7], [105, 0.5], [-160, 0.4]] as const) poste(c, cam, ...emPraca(lado, frac))
  for (const [lado, frac] of [[-70, 0.65], [80, 0.62]] as const) {
    const [X, Z] = emPraca(lado, frac)
    const [x, y, D] = cam.tela([X, 0, Z])
    const h = Math.round((cam.F * 12) / D)
    for (let k = 0; k < h; k++) c.pintar(x, y - k, D - 0.4, '#d8d8d8')
    for (let yy = 0; yy < 6; yy++) for (let xx = 1; xx < 10; xx++) t.px(x + xx, y - h + yy + Math.round(Math.sin(xx * 0.8) * 0.8), yy < 3 ? cores[0]! : cores[1]!)
  }
  // árvores da região nas bordas
  if (esp.bordas) esp.bordas(t)
  else if (esp.regiao === 'rio') {
    palmeira(t, 14, 268, 70)
    palmeira(t, 44, 250, 50)
    palmeira(t, 462, 266, 66)
  } else if (esp.regiao === 'bh' || esp.regiao === 'go') {
    ipe(t, 18, 262, 26)
    arvore(t, 456, 266, 24, '#3f7d3a')
    ipe(t, 470, 214, 12)
  } else if (esp.regiao === 'poa') {
    arvore(t, 16, 266, 26, '#3f6f34')
    arvore(t, 462, 262, 22, '#4b8a3f')
    t.elipse(470, 206, 9, 6, '#8a5fb0')
  } else {
    arvore(t, 18, 266, 26, '#3f7d3a')
    arvore(t, 458, 264, 20, '#4b8a3f')
  }
}

function letreiro(t: Tela, nome: string, cores: readonly string[]) {
  // nome comprido (o técnico batiza o estádio) encolhe para caber na placa
  const esc = t.letreiro(nome, -1000, -1000, '#000000', 3) > 430 ? 2 : 3
  const largura = t.letreiro(nome, -1000, -1000, '#000000', esc) + 2
  const x0 = Math.round(240 - largura / 2)
  const y0 = 238
  t.ret(x0 - 10, y0 - 8, largura + 20, 30, '#4f4c45')
  t.ret(x0 - 10, y0 - 8, largura + 20, 2, '#77736a')
  t.ret(x0 - 10, y0 + 20, largura + 20, 2, '#34322d')
  t.letreiro(nome, x0 + 2, y0 + 1, escurecer(cores[0]!, 0.45), esc)
  t.letreiro(nome, x0, y0 - 1, '#ffffff', esc)
}

// ---------- Fundos das cidades ----------
/** Morros do Rio: serra azulada ao longe, morros verdes com paredões de pedra e o Cristo no Corcovado. */
export function morrosDoRio(t: Tela, base: number, topo: number, cristoX: number | null, semente: number) {
  const longe = (x: number) => topo + 10 + 6 * Math.sin(x * 0.013 + semente) + 3 * Math.sin(x * 0.041 + 1)
  for (let x = 0; x < W; x++) for (let y = Math.round(longe(x)); y < base; y++) t.px(x, y, (x + y) % 7 === 0 ? '#93a7bb' : '#a3b5c8')
  const picos: Array<[number, number, number]> = [[cristoX ?? 120, topo - 6, 26], [cristoX === null ? 330 : cristoX + 190, topo + 4, 40], [40, topo + 12, 60], [430, topo + 8, 50]]
  const perto = (x: number) => {
    let y = base - 4
    for (const [px, py, l] of picos) y = Math.min(y, py + ((x - px) / l) ** 2 * 14 + Math.abs(x - px) * 0.25)
    return y + 1.5 * Math.sin(x * 0.2 + semente)
  }
  for (let x = 0; x < W; x++) {
    const yc = Math.round(perto(x))
    for (let y = yc; y < base; y++) {
      let c = y - yc < 2 ? '#6f9a68' : (x * 3 + y * 5) % 11 === 0 ? '#4f7a4a' : '#5a8655'
      // paredão de granito na encosta íngreme
      const inclina = Math.abs(perto(x + 1) - perto(x - 1))
      if (inclina > 1.6 && y - yc < 10 + inclina * 2) c = (x + y) % 3 ? '#8d8f8a' : '#a3a49e'
      t.px(x, y, c)
    }
  }
  if (cristoX !== null) {
    const y = Math.round(perto(cristoX)) - 1
    t.ret(cristoX - 1, y - 3, 3, 3, '#d8dcd8')
    t.ret(cristoX, y - 9, 1, 7, '#f4f6f2')
    t.ret(cristoX - 4, y - 7, 9, 1, '#f4f6f2')
    t.px(cristoX, y - 10, '#f4f6f2')
  }
}

/** Prédios altos ao fundo (São Paulo, Goiânia, Porto Alegre), com face clara e janelas. */
export function torresAoFundo(t: Tela, base: number, x0: number, x1: number, altMin: number, altMax: number, semente: number, tons: readonly string[]) {
  let x = x0
  let i = 0
  while (x < x1) {
    const w = 4 + Math.floor(ru(semente, i) * 7)
    const h = Math.round(altMin + (altMax - altMin) * ru(semente, i, 1) ** 1.6)
    const cor = tons[Math.floor(ru(semente, i, 2) * tons.length)]!
    t.ret(x, base - h, w, h, cor)
    t.ret(x + w - 1, base - h, 1, h, escurecer(cor, 0.16))
    t.ret(x, base - h, w, 1, clarear(cor, 0.1))
    for (let yy = base - h + 2; yy < base - 1; yy += 2) for (let xx = x + 1; xx < x + w - 1; xx += 2) t.px(xx, yy, escurecer(cor, 0.2))
    if (h > altMax * 0.75 && ru(semente, i, 4) < 0.5) t.ret(x + Math.floor(w / 2), base - h - 3, 1, 3, '#8a8f96')
    x += w + (ru(semente, i, 3) < 0.4 ? 1 + Math.floor(ru(semente, i, 5) * 4) : 0)
    i++
  }
}

/** Morro com casinhas coloridas (Rio). */
export function morroComCasas(t: Tela, base: number, cx: number, larg: number, alt: number, semente: number) {
  const cores = ['#c47a4a', '#e8d8c0', '#d88a9a', '#8ab0d0', '#e0c060', '#b5643c', '#f2efe8']
  for (let x = cx - larg; x < cx + larg; x++) {
    const f = (x - cx) / larg
    const yc = Math.round(base - alt * Math.cos((f * Math.PI) / 2) ** 1.5 + Math.sin(x * 0.3) * 0.8)
    for (let y = yc; y < base; y++) t.px(x, y, (x + y) % 4 ? '#6a8a58' : '#5f7f50')
    for (let y = yc + 2; y < base; y += 2) {
      if (ru(x, y, semente) < 0.55 && Math.abs(f) < 0.9) {
        t.px(x, y, cores[Math.floor(ru(y, x, semente) * cores.length)]!)
        t.px(x, y + 1, '#7a6a5a')
      }
    }
  }
}

export const fundoBH = (t: Tela, base: number, vista: 'panorama' | 'postal', semente: number) => {
  serraDoCurral(t, base, vista === 'panorama' ? 30 : 104, 0, W, vista === 'postal')
  skyline(t, base, 0, W, vista === 'panorama' ? 16 : 22, semente)
}

