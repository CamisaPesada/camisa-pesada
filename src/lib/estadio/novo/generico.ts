// Motor novo: o estádio genérico (clubes dos técnicos e clubes reais sem desenho próprio) em 480x270.
// Cada nível é um tipo de estádio brasileiro: 1 campo municipal (alambrado, arquibancadinha de madeira
// com telhado de zinco, barranco de grama, placar manual), 2 estádio do interior (social com marquise e
// geral em degraus), 3 ferradura (um fundo aberto com o placar, a sigla nas cadeiras, cabines de imprensa),
// 4 estádio grande (anel de 2 lances, coberturas treliçadas, telões, rampas) e 5 arena. A região muda
// árvores, casas, chão, água e o fundo; obra em andamento aparece com andaime, tapume e grua.
import type { Regiao as RegiaoBR } from '../cenario'
import { nivelSeguro, type ParametrosEstadio, type SetorEstadio, type VistaEstadio } from '../comum'
import { FONTE_3X5, textoParaLetreiro, type Tela } from '../tela'
import { PELES, W, arvore, corCamisa, escurecer, ipe, misturar, ru } from './arte'
import { desenharMaqueteNova, desenharPanoramaNovo, desenharPostalNovo, morrosDoRio, palmeira, torresAoFundo, type Arredores, type Especial } from './cenario'
import type { Cena, V3 } from './mineiraoEstrutura'
import { extensao, linha3d, retangulo, sombrear, type Camera, type Estrutura, type Fachada, type Lados, type Perfil } from './motor'

type Nivel = 1 | 2 | 3 | 4 | 5
const mod = (a: number, m: number) => ((a % m) + m) % m

// ---------- Arquibancada pelo nível ----------
// Perfis [metros depois da beira do campo, altura]: todos com 6 pontos (o motor mistura os lados nos cantos).
const BARRANCO: Perfil = [[0, 0.4], [2, 0.9], [4, 1.4], [6, 1.9], [8, 2.4], [9, 2.6]]
const SOCIAL: Perfil = [[0, 1.2], [2, 2.2], [4, 3.2], [6, 4.2], [8, 5.2], [8.6, 5.4]]
const DEGRAUS: Perfil = [[0, 0.8], [1.5, 1.4], [3, 2], [4.5, 2.6], [6, 3.2], [6.6, 3.4]]
const DEGRAUS_FUNDO: Perfil = [[0, 0.8], [1, 1.2], [2, 1.6], [3, 2], [4, 2.4], [4.4, 2.5]]
const MEDIA: Perfil = [[0, 1.2], [3.5, 3], [7, 4.8], [10.5, 6.6], [14, 8.4], [14.8, 8.7]]
const MEDIA_FUNDO: Perfil = [[0, 1.2], [2, 2.2], [4, 3.2], [6, 4.2], [8, 5.2], [8.6, 5.4]]
const ABERTO: Perfil = [[0, 0.3], [1, 0.32], [2, 0.34], [3, 0.36], [4, 0.38], [4.4, 0.4]]
// 2 lances com a faixa de camarotes no meio (degrau alto = vidro)
const ANEL2: Perfil = [[0, 1.2], [8, 5], [9, 5.4], [9.6, 8.4], [19, 13.4], [20, 13.8]]
const ANEL2_FUNDO: Perfil = [[0, 1.2], [7, 4.6], [8, 5], [8.5, 7.6], [16, 11.6], [16.8, 12]]
const ARENA: Perfil = [[0, 1.2], [9, 5.5], [10, 6], [10.5, 9], [24, 17], [25, 17.5]]
const ARENA_FUNDO: Perfil = [[0, 1.2], [8, 5], [9, 5.5], [9.5, 8.5], [20, 14.5], [21, 15]]

const PERFIS: Record<Nivel, Lados<Perfil>> = {
  1: { norte: BARRANCO, sul: BARRANCO, leste: BARRANCO, oeste: BARRANCO },
  2: { norte: SOCIAL, sul: DEGRAUS, leste: DEGRAUS_FUNDO, oeste: DEGRAUS_FUNDO },
  3: { norte: MEDIA, sul: MEDIA, leste: MEDIA_FUNDO, oeste: ABERTO },
  4: { norte: ANEL2, sul: ANEL2, leste: ANEL2_FUNDO, oeste: ANEL2_FUNDO },
  5: { norte: ARENA, sul: ARENA, leste: ARENA_FUNDO, oeste: ARENA_FUNDO },
}
const FORMA: Record<Nivel, readonly [number, number, number]> = { 1: [57, 38, 3], 2: [57, 38, 4], 3: [58, 39, 8], 4: [58, 40, 12], 5: [60, 44, 20] }
const RECUO: Record<Nivel, number> = { 1: 0.4, 2: 0.6, 3: 1, 4: 1.5, 5: 2.5 }
const OCUPACAO: Record<Nivel, number> = { 1: 0.35, 2: 0.55, 3: 0.62, 4: 0.75, 5: 0.88 }
const ESPLANADA: Record<Nivel, number> = { 1: 5, 2: 7, 3: 10, 4: 14, 5: 20 }

/** Lado do retângulo do anel em que cai um ponto (os cantos ficam com o lado mais perto). */
function ladoDe(X: number, Z: number, a0: number, b0: number): 'norte' | 'sul' | 'leste' | 'oeste' {
  if (Math.abs(Z) - b0 > Math.abs(X) - a0) return Z > 0 ? 'norte' : 'sul'
  return X > 0 ? 'leste' : 'oeste'
}

/** Altura da arquibancada de um perfil a `rho` metros da beira do campo. */
function alturaNoPerfil(pf: Perfil, rho: number): number {
  for (let i = 1; i < pf.length; i++) {
    const a = pf[i - 1]!
    const b = pf[i]!
    if (rho <= b[0]) return a[1] + ((b[1] - a[1]) * (rho - a[0])) / Math.max(0.01, b[0] - a[0])
  }
  return pf[pf.length - 1]![1]
}

/** Ponto de um texto em letras 3x5: `px` metros por ponto, a partir do canto de cima (x0, topo). */
function letraEm(texto: string, x: number, y: number, x0: number, topo: number, px: number): boolean {
  const col = Math.floor((x - x0) / px)
  const lin = Math.floor((topo - y) / px)
  if (col < 0 || lin < 0 || lin > 4 || col >= texto.length * 4 - 1) return false
  const g = FONTE_3X5[texto[Math.floor(col / 4)]!]
  return !!g && col % 4 < 3 && g[lin]![col % 4] === '#'
}

// ---------- Fachadas ----------
function fachadaDoNivel(A: Nivel, cores: readonly string[], a0: number, b0: number) {
  const clube = cores[0]!
  const seg = cores[1]!
  const claro = misturar(clube, '#e8e2d2', 0.55)
  // muro chapiscado: no 1 com a faixa do clube; no 2 pintado em painéis nas duas cores
  const muro = (f: Fachada, pintado: boolean) => {
    let cor = ru(Math.floor(f.m * 2), Math.floor(f.y * 3), 12) < 0.12 ? '#d8d0bc' : '#e6dfcc'
    if (f.y < 0.35) cor = '#b4a684'
    else if (pintado && f.y < f.alt - 0.3) cor = Math.floor(f.m / 4.5) % 2 ? clube : seg
    else if (!pintado && Math.abs(f.y - f.alt * 0.6) < 0.22) cor = clube
    if (pintado ? f.m % 4.5 < 0.3 : f.m % 3.2 < 0.25) cor = '#cfc7b2'
    // mancha de umidade e pichação discreta no muro velho
    if (!pintado && f.y < 0.9 && ru(Math.floor(f.m / 2), 3, 14) < 0.2) cor = misturar(cor, '#8a8266', 0.35)
    return sombrear(cor, f.luz)
  }
  return (f: Fachada) => {
    const lado = ladoDe(f.x, f.nz > 0.6 ? b0 + 1 : f.nz < -0.6 ? -b0 - 1 : 0, a0, b0)
    if (A === 1) return muro(f, false)
    if (A === 2) {
      if (lado !== 'norte') return muro(f, true)
      // costas da social: concreto aparente com os pilares
      let cor = f.m % 7.5 < 0.6 ? '#b2ac9f' : ru(Math.floor(f.m), Math.floor(f.y * 2), 15) < 0.1 ? '#bcb6a8' : '#c8c2b4'
      if (Math.abs(f.y - f.alt * 0.45) < 0.3) cor = clube
      return sombrear(cor, f.luz)
    }
    let cor: string
    if (A === 5) {
      // arena: painéis na cor do clube com aletas, faixa de vidro e coroa branca
      cor = f.m % 2 < 0.45 ? escurecer(clube, 0.25) : (Math.floor(f.y / 2.4) + Math.floor(f.m / 2)) % 2 ? clube : escurecer(clube, 0.1)
      if (Math.abs(f.y - f.alt * 0.55) < 1.2) cor = f.m % 3 < 2.4 ? '#2f4a66' : '#7fa4c0'
      if (f.y < 3.4) cor = f.m % 4 < 2.8 ? '#2a3a4a' : '#6f8fa8'
      if (f.y > f.alt - 1) cor = '#f2f2ee'
    } else {
      cor = Math.floor(f.y / 3.2) % 2 === 0 ? '#d4cec2' : claro
      if (f.y < 3.2) cor = f.m % 4 < 2.6 ? '#3a5a7a' : '#5d87a8'
      else if (f.y % 3.2 > 1.2 && f.y % 3.2 < 2.2 && f.m % 5 < 2) cor = '#8a857a'
      if (f.y > f.alt - 0.8) cor = A === 4 ? clube : '#e2ddd2'
      if (f.m % 8 < 0.7) cor = '#e6e1d6' // pilastras
    }
    if (f.nz < -0.6) {
      // portões com o batente na cor do clube
      const vao = mod(f.x + 12, 24)
      if (f.y < 2.9 && Math.abs(vao - 12) < 2.4) cor = Math.abs(vao - 12) > 1.9 || f.y > 2.5 ? clube : Math.floor(f.y * 3) % 2 ? '#34363a' : '#44474c'
    }
    return sombrear(cor, f.luz)
  }
}

// ---------- Receita ----------
interface Receita {
  A: Nivel
  G: Nivel
  C: Nivel
  I: Nivel
  obra: SetorEstadio | null
  regiao: RegiaoBR
  cores: readonly string[]
  sigla: string
  nome: string
}

function receita(p: ParametrosEstadio): Receita {
  const n = p.niveis
  const sigla = textoParaLetreiro(p.sigla ?? '').replace(/[^A-Z0-9]/g, '').slice(0, 3) || textoParaLetreiro(p.nome).split(/\s+/).filter((w) => w.length > 2).map((w) => w[0]).join('').slice(0, 3) || 'FC'
  return {
    A: nivelSeguro(n.arquibancada),
    G: nivelSeguro(n.gramado),
    C: nivelSeguro(n.ct),
    I: nivelSeguro(n.iluminacao),
    obra: p.obra ?? null,
    regiao: p.regiao,
    cores: p.cores.length >= 3 ? p.cores : [...p.cores, '#f4f4f4', '#1a1a1a'],
    sigla,
    nome: p.nome,
  }
}

/** Sigla do clube pintada nas cadeiras de um lado (s de 0 = beira do campo a 1 = alto). */
function siglaNasCadeiras(sigla: string, x: number, s: number, larg: number, s0: number, s1: number): boolean {
  const cols = sigla.length * 4 - 1
  const px = larg / cols
  const alt = (s1 - s0) / 5
  const col = Math.floor((x + larg / 2) / px)
  const lin = Math.floor((s1 - s) / alt)
  if (col < 0 || lin < 0 || lin > 4 || col >= cols) return false
  const g = FONTE_3X5[sigla[Math.floor(col / 4)]!]
  return !!g && col % 4 < 3 && g[lin]![col % 4] === '#'
}

function estrutura(r: Receita): Estrutura {
  const { A, cores } = r
  const [a0, b0, r0] = FORMA[A]
  const clube = cores[0]!
  const perfis = PERFIS[A]
  const contraste = misturar(cores[1]!, '#ffffff', 0.1)
  const base: Estrutura = {
    forma: retangulo(a0, b0, r0),
    perfis,
    recuo: RECUO[A],
    teto:
      A === 3
        ? { dentro: 2, folga: 3.5, cor: '#b9bfc4', borda: '#7a8086', vigas: 4, sobe: 1, espessura: 1.6, cobre: (_nx, nz) => nz > 0.6 }
        : A === 4
          ? { dentro: 5, folga: 4, cor: '#e2e5e8', borda: escurecer(clube, 0.1), vigas: 3, sobe: 2, espessura: 2.2, cobre: (_nx, nz) => Math.abs(nz) > 0.6 }
          : A === 5
            ? { dentro: 6, folga: 4, cor: '#eef1f2', borda: clube, vigas: 6, translucido: true, sobe: 2.5, espessura: 3 }
            : null,
    fachada: fachadaDoNivel(A, cores, a0 - r0, b0 - r0),
    entorno: A <= 2 ? '#6a9a40' : '#3a8c36',
    ocupacao: OCUPACAO[A],
    cadeira: A === 2 ? '#a8a49a' : clube,
    gramado: r.G,
    placas: A <= 2 ? ['#e6dfcc', clube, '#c0282c', '#e6dfcc', '#1a7a3a', '#e8a020'] : undefined,
    pilares: A === 5 ? { n: 40, sai: 1.6, largura: 1.2, cor: '#f2f2ee' } : undefined,
    pintura: (X, Z, s) => {
      const lado = ladoDe(X, Z, a0 - r0, b0 - r0)
      // a sigla do clube nas cadeiras da arquibancada principal (do 3 em diante)
      if (A >= 3 && lado === 'norte' && Math.abs(X) < 40) {
        const [s0, s1] = A === 3 ? [0.18, 0.86] : A === 4 ? [0.55, 0.95] : [0.52, 0.93]
        if (siglaNasCadeiras(r.sigla, X, s, A === 3 ? 48 : 56, s0, s1)) return contraste
      }
      // anel de baixo na segunda cor do clube
      if (A >= 4 && s < (A === 4 ? 0.4 : 0.36)) return cores[1]!
      return null
    },
  }
  // barranco de grama (geral de pé), fundo aberto e o trecho da arquibancada norte em obra: piso pronto
  base.piso = (X, Z, s) => {
    const lado = ladoDe(X, Z, a0 - r0, b0 - r0)
    if (r.obra === 'arquibancada' && lado === 'norte' && Math.abs(X) < 22) return Math.floor(s * 12) % 2 ? '#9a968c' : '#8a867c'
    if (A === 1) {
      // torcida de pé no barranco, mais junta perto do alambrado e atrás do gol
      const k = ru(Math.floor(X * 1.6), Math.floor(Z * 1.6), 41)
      const junta = (lado === 'norte' || lado === 'sul' ? 0.16 : 0.1) * (1 - s * 0.6)
      if (k < junta) return k < junta * 0.5 ? clube : k < junta * 0.75 ? cores[1]! : PELES[Math.floor(k * 97) % 5]!
      const trilha = Math.abs(mod(X + Z * 0.3, 23) - 11.5) < 0.7
      if (trilha) return '#a4865a'
      return ru(Math.floor(X / 2), Math.floor(Z / 2), 42) < 0.5 ? '#6f9e3e' : '#7aa646'
    }
    if (A === 3 && lado === 'oeste') return ru(Math.floor(X), Math.floor(Z), 43) < 0.5 ? '#c8c2b4' : '#bcb6a8'
    return null
  }
  const [ax, az] = extensao(base)
  const h = [0, 15, 24, 32, 40][r.I - 1]!
  if (h > 0) {
    base.torres =
      r.I === 2
        ? [[-34, -(az + 3), h], [34, -(az + 3), h], [-34, az + 3, h], [34, az + 3, h]]
        : [[-(ax + 3), -(az + 3), h], [ax + 3, -(az + 3), h], [-(ax + 3), az + 3, h], [ax + 3, az + 3, h]]
    base.postes = r.I === 2
  }
  base.extras = (c, _cores, comFachada) => {
    pecasDoNivel(c, r, base, comFachada)
    obrasNoEstadio(c, r, base, comFachada)
  }
  return base
}

// ---------- Peças de cada nível ----------
const CONCRETO = '#c8c2b4'

/** Arquibancadinha de madeira em cima do barranco, com o telhado de zinco e a torcida sentada. */
function arquibancadaDeMadeira(c: Cena, cores: readonly string[], b0: number) {
  const x0 = -18
  const larg = 36
  const n = 6
  for (let k = 0; k < n; k++) {
    const z = b0 + 0.5 + k * 0.8
    const y = 0.9 + k * 0.45
    c.caixa(x0, z, larg, 0.8, y, k % 2 ? '#7a5436' : '#84603e', '#a57c52')
    for (let i = 0; i < 42; i++) {
      const q = ru(i, k, 51)
      if (q > 0.5) continue
      const camisa = corCamisa(cores, q * 2)
      c.caixa(x0 + 0.4 + i * 0.84, z + 0.2, 0.44, 0.36, 0.75, camisa, PELES[Math.floor(q * 97) % 5]!, false, 0, y)
    }
  }
  const zB = b0 + 0.5 + n * 0.8
  c.caixa(x0, zB, larg, 0.3, 3.6, '#6e4c31', '#5a3e28')
  // postes e a chapa de zinco caindo para trás
  const yF = 5
  const yB = 4.2
  for (let i = 0; i <= 4; i++) {
    const X = x0 + (i * larg) / 4
    linha3d(c, [X, 0.9, b0 + 0.3], [X, yF, b0 + 0.3], '#5a4030')
    linha3d(c, [X, 3.6, zB + 0.2], [X, yB, zB + 0.2], '#5a4030')
  }
  c.superficie(
    (u, v) => [x0 - 0.8 + u * (larg + 1.6), yF + (yB - yF) * v, b0 - 0.4 + v * (zB - b0 + 1)],
    (u, v, luz) => {
      const X = u * (larg + 1.6)
      let cor = Math.floor(X / 0.5) % 2 ? '#b4bcc0' : '#a2aaae'
      if (ru(Math.floor(X / 3), Math.floor(v * 3), 52) < 0.14) cor = '#a47a5a' // ferrugem
      if (v < 0.06) cor = '#8a9094'
      return sombrear(cor, luz)
    },
    300,
    40,
  )
  // vestiário de tijolo atrás, com a porta e o basculante
  c.caixa(-9, zB + 1.2, 18, 5, 3, '#a8553a', '#9a9c9a')
  c.caixa(-1, zB + 1.15, 2, 0.1, 2.1, '#5a4030', '#5a4030')
  for (const X of [-6, 4]) c.caixa(X, zB + 1.15, 2.4, 0.1, 0.8, '#3a4a5a', '#3a4a5a', false, 0, 1.9)
}

/** Alambrado em volta do campo (no Panorama sem o lado da câmera). */
function alambrado(c: Cena, comFachada: boolean) {
  const ax = 54.8
  const az = 36.2
  const h = 2.3
  const lados: Array<[V3, V3]> = [
    [[-ax, 0, az], [ax, 0, az]],
    [[ax, 0, -az], [ax, 0, az]],
    [[-ax, 0, -az], [-ax, 0, az]],
  ]
  if (comFachada) lados.push([[-ax, 0, -az], [ax, 0, -az]])
  for (const [A, B] of lados) {
    const len = Math.hypot(B[0] - A[0], B[2] - A[2])
    const em = (u: number, y: number): V3 => [A[0] + (B[0] - A[0]) * u, y, A[2] + (B[2] - A[2]) * u]
    for (let t = 0; t <= len; t += 3) linha3d(c, em(t / len, 0), em(t / len, h), '#6a7078')
    linha3d(c, em(0, h), em(1, h), '#6a7078')
    c.superficie(
      (u, v) => em(u, v * h),
      (u, v) => {
        const l = u * len
        const y = v * h
        return mod(l + y, 0.9) < 0.14 || mod(l - y, 0.9) < 0.14 ? '#a2a8ae' : null
      },
      Math.ceil(len * 5),
      14,
    )
  }
}

/** Placar manual de madeira com as plaquinhas dos gols, atrás do gol oeste. */
function placarManual(c: Cena, cores: readonly string[], a0: number) {
  const X = -(a0 + 4)
  for (const Z of [-17, -11]) linha3d(c, [X, 0, Z], [X, 4.9, Z], '#4a3426')
  c.caixa(X - 0.25, -17.6, 0.5, 7.2, 2.3, '#2f4a36', '#2f4a36', false, 0, 2.6)
  c.superficie(
    (u, v) => [X + 0.27, 2.6 + v * 2.3, -17.6 + u * 7.2],
    (u, v) => {
      if (v > 0.84) return cores[0]!
      if (v > 0.2 && v < 0.66 && ((u > 0.12 && u < 0.36) || (u > 0.64 && u < 0.88))) return '#f2f2ee'
      if (v > 0.38 && v < 0.48 && u > 0.46 && u < 0.54) return '#f2f2ee'
      return null
    },
    40,
    16,
  )
}

/** Marquise de concreto da social do estádio do interior, com a cabine de rádio em cima. */
function marquise(c: Cena, cores: readonly string[], b0: number) {
  const x0 = -30
  const x1 = 30
  const fundo = SOCIAL[SOCIAL.length - 1]!
  const zB = b0 + fundo[0] + 0.3
  const zF = b0 + 0.6
  const yB = fundo[1] + 3
  const yF = fundo[1] + 2.6
  for (let X = x0; X <= x1 + 0.1; X += 7.5) c.caixa(X - 0.3, zB - 0.3, 0.6, 0.6, yB, CONCRETO, CONCRETO)
  c.superficie(
    (u, v) => [x0 - 1 + u * (x1 - x0 + 2), yB + (yF - yB) * v, zB + (zF - zB) * v],
    (u, v, luz) => sombrear(v > 0.92 ? cores[0]! : mod(u * (x1 - x0 + 2), 7.5) < 0.35 ? '#a8a294' : '#d2ccbe', luz),
    300,
    30,
  )
  c.caixa(-6, zB - 3.4, 12, 3.2, 2.4, '#e6dfcc', '#b4553a', false, 0, yB)
  c.caixa(-5.4, zB - 3.45, 10.8, 0.1, 1, '#3a5a7a', '#3a5a7a', false, 0, yB + 1)
}

/** Placar eletrônico no fundo aberto da ferradura. */
function placarEletronico(c: Cena, cores: readonly string[], a0: number) {
  const X = -(a0 + 3)
  for (const Z of [-5, 5]) c.caixa(X - 0.4, Z - 0.4, 0.8, 0.8, 4.4, CONCRETO, CONCRETO)
  c.caixa(X - 0.5, -8, 1, 16, 6.5, '#2a2c30', '#3a3c40', false, 0, 4.4)
  c.superficie(
    (u, v) => [X + 0.52, 4.4 + v * 6.5, -8 + u * 16],
    (u, v) => {
      if (u < 0.03 || u > 0.97 || v < 0.05 || v > 0.93) return cores[0]!
      if (v > 0.55 && v < 0.82 && u > 0.08 && u < 0.92) return ru(Math.floor(u * 60), Math.floor(v * 30), 53) < 0.3 ? '#e8c040' : '#181a1e'
      if (v > 0.15 && v < 0.45 && u > 0.2 && u < 0.8) return Math.floor(u * 24) % 3 === 0 ? '#f2f2ee' : '#1f2a3a'
      return '#181a1e'
    },
    80,
    40,
  )
}

/** Cabines de imprensa em cima da arquibancada principal. */
function cabines(c: Cena, b0: number, pf: Perfil) {
  const [rho, y] = pf[pf.length - 1]!
  c.caixa(-16, b0 + rho - 2.4, 32, 2.2, 2.4, '#e6e1d6', '#8a8f94', false, 0, y)
  for (let i = 0; i < 8; i++) c.caixa(-15.4 + i * 4, b0 + rho - 2.45, 3.2, 0.1, 1.1, '#2f4a66', '#2f4a66', false, 0, y + 0.9)
}

/** Telões nas pontas, no alto da arquibancada de fundo. */
function telao(c: Cena, X: number, y: number, cores: readonly string[]) {
  const s = Math.sign(X)
  c.caixa(X - 0.5, -8, 1, 16, 7, '#2a2c30', '#3a3c40', false, 0, y)
  c.superficie(
    (u, v) => [X - s * 0.52, y + v * 7, -8 + u * 16],
    (u, v) => (u < 0.03 || u > 0.97 || v < 0.05 || v > 0.94 ? '#3a3c40' : v > 0.6 ? misturar(cores[0]!, '#1a2a3a', 0.3) : (Math.floor(u * 20) + Math.floor(v * 8)) % 5 === 0 ? '#e8e8e0' : '#2a4a6a'),
    60,
    30,
  )
}

/** Rampa helicoidal encostada na fachada (cilindro com a laje da rampa em espiral). */
function rampa(c: Cena, cx: number, cz: number, R: number, H: number) {
  c.superficie(
    (u, v) => [cx + R * Math.cos(u * Math.PI * 2), v * H, cz + R * Math.sin(u * Math.PI * 2)],
    (u, v, luz) => {
      const y = v * H + u * 3.2
      const cor = mod(y, 3.2) < 0.55 ? '#e8e2d6' : mod(y, 3.2) < 0.75 ? '#8a857a' : mod(u * 24, 1) < 0.18 ? '#b8b2a6' : '#4a4a4c'
      return sombrear(cor, luz)
    },
    120,
    80,
  )
}

/** Portão de ferro e a placa com o nome do estádio em cima: o nome aparece uma vez só. */
function placaDoNome(c: Cena, r: Receita, az: number) {
  const { A, cores } = r
  const texto = textoParaLetreiro(r.nome).slice(0, 28)
  const px = A <= 2 ? 0.3 : A === 5 ? 0.55 : 0.42
  const larg = (texto.length * 4 - 1 + 6) * px
  const alt = 9 * px
  const z = -(az + (A <= 2 ? 0.5 : 0.15))
  const y0 = A <= 2 ? 3 : A === 5 ? 3.7 : 3.3
  if (A <= 2) {
    // portão de grade com o batente na cor do clube e os postes da placa
    c.superficie(
      (u, v) => [-3 + u * 6, v * 2.8, z + 0.2],
      (u, v, luz) => sombrear(u < 0.03 || u > 0.97 || v > 0.95 ? cores[0]! : mod(u * 6, 0.35) < 0.1 || v < 0.05 || Math.abs(v - 0.5) < 0.03 ? '#34363a' : u > 0.495 && u < 0.505 ? '#34363a' : '#2a2c2e', luz),
      60,
      30,
    )
    for (const s of [-1, 1]) linha3d(c, [(s * larg) / 2, 0, z], [(s * larg) / 2, y0 + alt, z], '#5a5e64')
  }
  const x0 = -larg / 2
  c.superficie(
    (u, v) => [x0 + u * larg, y0 + v * alt, z],
    (u, v) => {
      const x = x0 + u * larg
      const y = y0 + v * alt
      if (u * larg < px * 0.8 || (1 - u) * larg < px * 0.8 || v * alt < px * 0.8 || (1 - v) * alt < px * 0.8) return cores[0]!
      if (letraEm(texto, x, y, x0 + 3 * px, y0 + alt - 2 * px, px)) return '#24262a'
      return '#f4f1e8'
    },
    Math.ceil(larg / px) * 3,
    27,
  )
}

function pecasDoNivel(c: Cena, r: Receita, e: Estrutura, comFachada: boolean) {
  const { A, cores } = r
  const [a0, b0] = FORMA[A]
  const [, az] = extensao(e)
  if (A === 1) {
    arquibancadaDeMadeira(c, cores, b0)
    placarManual(c, cores, a0)
  }
  if (A <= 2) alambrado(c, comFachada)
  if (A === 2) marquise(c, cores, b0)
  if (A === 3) {
    placarEletronico(c, cores, a0)
    cabines(c, b0, MEDIA)
  }
  if (A === 4) {
    const y = ANEL2_FUNDO[ANEL2_FUNDO.length - 1]![1]
    for (const s of [-1, 1]) telao(c, s * (a0 + 14), y, cores)
    const H = ANEL2[ANEL2.length - 1]![1] - 1
    for (const s of [-1, 1]) {
      if (comFachada) rampa(c, s * 34, -(az + 3.2), 3.6, H)
      rampa(c, s * 34, az + 3.2, 3.6, H)
    }
  }
  if (A === 5) cabines(c, b0, ARENA)
  if (comFachada) placaDoNome(c, r, az)
}
// ---------- Obras: andaime, grua e tapume ----------
const ANDAIME = '#c8ccd0'
const TABUA = '#b08a58'
const GRUA = '#e8b020'

/** Grade de andaime: postes e travessas a cada 2 m, com tábuas nos pisos. `em(t, y, p)` leva do andaime para o mundo. */
function andaime(c: Cena, larg: number, alt: number, prof: number, em: (t: number, y: number, p: number) => V3) {
  const nt = Math.max(1, Math.round(larg / 2))
  const ny = Math.max(1, Math.round(alt / 2))
  for (let i = 0; i <= nt; i++) {
    const t = (i / nt) * larg
    for (const p of [0, prof]) linha3d(c, em(t, 0, p), em(t, alt, p), ANDAIME)
  }
  for (let j = 1; j <= ny; j++) {
    const y = (j / ny) * alt
    for (const p of [0, prof]) linha3d(c, em(0, y, p), em(larg, y, p), ANDAIME)
    for (let k = 0; k < 4; k++) linha3d(c, em(0, y - 0.05, prof * (k / 3)), em(larg, y - 0.05, prof * (k / 3)), TABUA)
    // diagonal de travamento
    for (let i = 0; i < nt; i += 2) linha3d(c, em((i / nt) * larg, y - 2, 0), em(((i + 1) / nt) * larg, y, 0), ANDAIME)
  }
}

/** Grua de torre amarela: mastro treliçado, lança, contralança com o contrapeso e o cabo. */
function grua(c: Cena, X: number, Z: number, h: number, rumo: number) {
  const r = (rumo * Math.PI) / 180
  const [dx, dz] = [Math.sin(r), Math.cos(r)]
  const m = 0.8
  for (const [sx, sz] of [[-m, -m], [m, -m], [m, m], [-m, m]] as const) linha3d(c, [X + sx, 0, Z + sz], [X + sx, h, Z + sz], GRUA)
  for (let y = 0; y < h; y += 1.6) {
    linha3d(c, [X - m, y, Z - m], [X + m, y + 1.6, Z - m], GRUA)
    linha3d(c, [X - m, y, Z + m], [X + m, y + 1.6, Z + m], GRUA)
  }
  for (const lado of [-0.6, 0.6]) {
    linha3d(c, [X + dz * lado, h, Z - dx * lado], [X + dx * 30 + dz * lado, h, Z + dz * 30 - dx * lado], GRUA)
    linha3d(c, [X + dz * lado, h, Z - dx * lado], [X - dx * 10 + dz * lado, h, Z - dz * 10 - dx * lado], GRUA)
  }
  linha3d(c, [X, h + 5, Z], [X + dx * 30, h, Z + dz * 30], '#8a7a40')
  linha3d(c, [X, h + 5, Z], [X - dx * 10, h, Z - dz * 10], '#8a7a40')
  linha3d(c, [X, h, Z], [X, h + 5, Z], GRUA)
  c.caixa(X - dx * 9 - 1.2, Z - dz * 9 - 1.2, 2.4, 2.4, 1.8, '#8a8f96', '#6a6f76', false, 0, h - 1.8)
  c.caixa(X - 1, Z - 1, 2, 2, 2, '#f2f2ee', '#c9a020', false, 0, h - 2.4)
  linha3d(c, [X + dx * 22, h, Z + dz * 22], [X + dx * 22, h * 0.45, Z + dz * 22], '#3a3a38')
  c.caixa(X + dx * 22 - 0.8, Z + dz * 22 - 0.8, 1.6, 1.6, 1.2, '#b8bcc0', '#8a8f96', false, 0, h * 0.45 - 1.2)
}

/** Onde fica o prédio principal do CT (a grua da obra do CT fica do lado). */
function predioDoCT(r: Receita, e: Estrutura): { X: number; Z: number; w: number; d: number; h: number } {
  const [ax, az] = extensao(e)
  const z0 = az + ESPLANADA[r.A] + 10
  if (r.C === 1) return { X: ax + 1, Z: -8, w: 7, d: 14, h: 3.2 }
  if (r.C === 2) return { X: 50, Z: z0 + 6, w: 12, d: 9, h: 3.4 }
  if (r.C === 3) return { X: 56, Z: z0 + 6, w: 22, d: 12, h: 6.4 }
  return { X: -20, Z: z0 + 2, w: 40, d: 12, h: r.C === 5 ? 9.6 : 6.4 }
}

function obrasNoEstadio(c: Cena, r: Receita, e: Estrutura, comFachada: boolean) {
  const b0 = FORMA[r.A][1]
  const [ax, az] = extensao(e)
  if (r.obra === 'arquibancada') {
    // andaime em cima do trecho norte que está sendo refeito
    const pf = e.perfis.norte
    const fundo = pf[pf.length - 1]![0]
    andaime(c, 40, 4, Math.max(2, fundo - 1), (t, y, p) => [-20 + t, alturaNoPerfil(pf, p) + y, b0 + p])
    grua(c, 26, b0 + fundo + 8, Math.max(22, alturaNoPerfil(pf, fundo) + 16), 200)
    if (comFachada) {
      const zs = -(b0 + e.perfis.sul[e.perfis.sul.length - 1]![0] + e.recuo + 0.8)
      andaime(c, 24, Math.max(4, e.perfis.sul[5]![1] + 1), 1.2, (t, y, p) => [-12 + t, y, zs - p])
    }
  } else if (r.obra === 'gramado') {
    // metade do campo sem grama, com as leivas novas em fileira, e o trator
    c.superficie((u, v) => [-52 + u * 50, 0.05, -33.5 + v * 67], (u, v) => (Math.floor(u * 25) % 5 === 0 ? '#4fa044' : Math.floor(v * 30 + u * 3) % 2 ? '#8a6a44' : '#7d5f3c'), 260, 200)
    c.caixa(-14, 6, 4, 2.4, 1.8, '#e8b020', '#c99a10')
    c.caixa(-9.5, 6.3, 1.2, 1.8, 1.2, '#3a3a38', '#3a3a38')
    for (let i = 0; i < 4; i++) c.caixa(-30 + i * 2.2, -20, 2, 1.2, 1 + (i % 2) * 0.8, '#4a9a40', '#3f8a38')
  } else if (r.obra === 'ct') {
    const p = predioDoCT(r, e)
    andaime(c, p.w + 2, p.h + 2, 1.2, (t, y, q) => [p.X - 1 + t, y, p.Z - 1 - q])
    grua(c, p.X + p.w + 6, p.Z + p.d / 2, Math.max(24, p.h + 18), 250)
  } else if (r.obra === 'iluminacao') {
    const X = r.I === 2 ? 34 : ax + 3
    const Z = az + 3
    const h = r.I === 1 ? 14 : [0, 15, 24, 32, 40][r.I - 1]! * 0.6
    if (r.I === 1) c.caixa(X - 0.6, Z - 0.6, 1.2, 1.2, h, '#8a8f96', '#6a6f76')
    andaime(c, 3, h, 3, (t, y, q) => [X - 1.5 + t, y, Z - 1.5 + q])
    grua(c, X + 8, Z + 8, Math.max(30, h + 20), 225)
  }
}

/** Cartão-postal da obra: tapume listrado na praça, cones e a placa do setor. */
function tapume(c: Cena, cam: Camera, r: Receita, e: Estrutura) {
  if (!r.obra) return
  const [, az] = extensao(e)
  const z = -(az + 5)
  c.superficie((u, v) => [-14 + u * 28, v * 2.4, z], (u, v) => (v > 0.9 ? '#f2f2ee' : Math.floor(u * 28 + v * 2.4) % 2 ? '#e8b020' : '#2a2a2a'), 200, 20)
  for (const x of [-18, -16, 16, 18]) c.caixa(x - 0.3, z - 0.3, 0.6, 0.6, 0.8, '#e8701a', '#f2f2ee')
  const [x, y, d] = cam.tela([0, 3.4, z])
  if (d <= 0) return
  const texto = { arquibancada: 'OBRA: ARQUIBANCADA', gramado: 'OBRA: GRAMADO', ct: 'OBRA: CT E DM', iluminacao: 'OBRA: ILUMINACAO' }[r.obra]
  const larg = c.t.letreiro(texto, -1000, -1000, '#000000', 1)
  c.t.ret(Math.round(x - larg / 2) - 3, Math.round(y) - 3, larg + 6, 11, '#f2f2ee')
  c.t.ret(Math.round(x - larg / 2) - 3, Math.round(y) + 7, larg + 6, 1, '#8a8f96')
  c.t.letreiro(texto, Math.round(x - larg / 2), Math.round(y), '#2a2a2a', 1)
}

// ---------- CT & DM ----------
/** Campo de treino: listras, linhas e as duas áreas. */
function campoDeTreino(X: number, Z: number, cx: number, cz: number, comp: number, larg: number): string | null {
  const x = X - cx
  const z = Z - cz
  if (Math.abs(x) > comp / 2 + 3 || Math.abs(z) > larg / 2 + 3) return null
  if (Math.abs(x) > comp / 2 || Math.abs(z) > larg / 2) return '#4f9a40'
  const l = (a: number, b: number) => Math.abs(a - b) < 0.35
  const ax = Math.abs(x)
  if (l(ax, comp / 2 - 0.2) || l(Math.abs(z), larg / 2 - 0.2) || l(x, 0) || l(Math.hypot(x, z), 7)) return '#eef2ea'
  const area = Math.min(16, comp * 0.16)
  if ((l(ax, comp / 2 - area) && Math.abs(z) < 16) || (ax > comp / 2 - area && l(Math.abs(z), 16))) return '#eef2ea'
  return Math.floor((x + comp) / 6) % 2 ? '#45a040' : '#4fa947'
}

interface CT {
  anexo?: readonly [number, number, number, number]
  campos: Array<readonly [number, number, number, number]>
  chao?: (X: number, Z: number) => string | null
  marcos: (c: Cena) => void
}

function centroDeTreinamento(r: Receita, e: Estrutura): CT {
  const [, az] = extensao(e)
  const z0 = az + ESPLANADA[r.A] + 10
  const clube = r.cores[0]!
  const p = predioDoCT(r, e)
  const campos: Array<readonly [number, number, number, number]> =
    r.C === 1 ? [] : r.C === 2 ? [[0, z0 + 28, 70, 44]] : r.C === 3 ? [[-5, z0 + 40, 100, 64]] : [[-56, z0 + 50, 100, 64], [56, z0 + 50, 100, 64]]
  const anexo: CT['anexo'] = r.C === 1 ? undefined : r.C === 2 ? [-42, z0, 66, z0 + 54] : r.C === 3 ? [-60, z0, 82, z0 + 76] : [-110, z0, r.C === 5 ? 150 : 110, z0 + 86]
  const piscina = r.C === 5 ? ([114, z0 + 16, 24, 12] as const) : null
  const vagas = r.C === 5 ? ([112, z0 + 40, 36, 40] as const) : null
  return {
    anexo,
    campos,
    chao: (X, Z) => {
      for (const [cx, cz, cp, lg] of campos) {
        const cor = campoDeTreino(X, Z, cx, cz, cp, lg)
        if (cor) return cor
      }
      if (piscina) {
        const [x0, zz, w, d] = piscina
        if (X >= x0 - 2 && X < x0 + w + 2 && Z >= zz - 2 && Z < zz + d + 2) return X < x0 || X >= x0 + w || Z < zz || Z >= zz + d ? '#e8e4d8' : mod(Math.floor(X - x0), 2.5) < 0.2 ? '#8fd0e8' : '#4fb0d8'
      }
      if (vagas) {
        const [x0, zz, w, d] = vagas
        if (X >= x0 && X < x0 + w && Z >= zz && Z < zz + d) return mod(X - x0, 2.6) < 0.2 ? '#e8e4d8' : '#6f7377'
      }
      return null
    },
    marcos: (c) => {
      // traves pequenas dos campos de treino
      for (const [cx, cz, cp] of campos) {
        for (const s of [-1, 1]) {
          const g = cx + (s * cp) / 2
          linha3d(c, [g, 0, cz - 3.66], [g, 2.44, cz - 3.66], '#ffffff')
          linha3d(c, [g, 0, cz + 3.66], [g, 2.44, cz + 3.66], '#ffffff')
          linha3d(c, [g, 2.44, cz - 3.66], [g, 2.44, cz + 3.66], '#ffffff')
        }
      }
      if (r.C === 1) {
        c.caixa(p.X, p.Z, p.w, p.d, p.h, '#e6dfcc', '#9a9c9a')
        return
      }
      const parede = r.C === 5 ? '#eef0f0' : '#e8e2d4'
      c.caixa(p.X, p.Z, p.w, p.d, p.h, parede, r.C >= 4 ? '#b8bcc0' : '#b4553a', r.C <= 3)
      if (r.C >= 4) {
        // faixa de vidro e a marca do clube no prédio principal
        c.caixa(p.X - 0.1, p.Z - 0.1, p.w + 0.2, 0.2, 1.4, '#3a5a7a', '#3a5a7a', false, 0, p.h * 0.45)
        c.caixa(p.X + p.w / 2 - 3, p.Z - 0.2, 6, 0.2, 1.6, clube, clube, false, 0, p.h - 2)
        // DM e academia
        c.caixa(28, p.Z, 16, 9, 3.4, '#e8e2d4', '#b8bcc0')
        c.caixa(28 + 6, p.Z - 0.15, 4, 0.2, 1.2, '#c0282c', '#c0282c', false, 0, 1.8)
        c.caixa(-48, p.Z, 18, 9, 3.6, '#dfe3e6', '#9a9c9a')
      }
      if (r.C === 5) {
        c.caixa(112, z0 + 2, 24, 10, 3.4, '#eef0f0', '#b8bcc0')
        for (let i = 0; i < 18; i++) {
          if (ru(i, 91) < 0.3) continue
          const cor = ['#e8e8e8', '#2a2a2a', '#b0b4b8', '#3a5a9a', '#c0282c'][Math.floor(ru(i, 92) * 5)]!
          c.caixa(112.6 + (i % 6) * 5.2 + (i >= 12 ? 0 : 0), z0 + 41 + Math.floor(i / 6) * 13, 1.8, 4.4, 1.4, cor, escurecer(cor, 0.15))
        }
      }
    },
  }
}

// ---------- Árvores da região (3D) ----------
function escalaNoPonto(c: Cena, X: number, Y: number, Z: number): [number, number, number, number] {
  const [x, y, d] = c.proj.tela([X, Y, Z])
  const [x1, y1] = c.proj.tela([X + 1, Y, Z])
  const [x2, y2] = c.proj.tela([X, Y, Z + 1])
  return [x, y, d, Math.max(Math.hypot(x1 - x, y1 - y), Math.hypot(x2 - x, y2 - y))]
}

function tronco(c: Cena, X: number, Z: number, h: number, cor: string, larg = 1) {
  const [x0, y0, d] = c.proj.tela([X, 0, Z])
  const [x1, y1] = c.proj.tela([X, h, Z])
  const n = Math.max(1, Math.ceil(Math.abs(y1 - y0)))
  for (let k = 0; k <= n; k++) for (let w = 0; w < larg; w++) c.pintar(x0 + ((x1 - x0) * k) / n + w, y0 + ((y1 - y0) * k) / n, d - 0.1, cor)
}

function sombraNoChao(c: Cena, X: number, Z: number, h: number, raio: number) {
  const L = c.proj.luz
  const [sx, sy, ds, esc] = escalaNoPonto(c, X - (L[0] / L[1]) * h * 0.8, 0, Z - (L[2] / L[1]) * h * 0.8)
  const rp = Math.max(1, Math.round(raio * esc))
  for (let dy = -rp; dy <= rp; dy++) for (let dx = -rp; dx <= rp; dx++) if (dx * dx + dy * dy * 2 <= rp * rp) c.pintar(sx + dx, sy + dy * 0.6, ds - 0.2, '#4a6a3a')
}

/** Coqueiro ou açaizeiro: tronco fino e o leque de folhas caídas. */
function palmeira3d(c: Cena, X: number, Z: number, h: number, folha: string, troncoCor: string) {
  sombraNoChao(c, X, Z, h, h * 0.3)
  tronco(c, X, Z, h, troncoCor)
  const [cx, cy, d, esc] = escalaNoPonto(c, X, h, Z)
  const comp = Math.max(2, h * 0.32 * esc)
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + ru(Math.floor(X), Math.floor(Z), i) * 0.5
    for (let s = 0; s <= comp; s++) {
      const f = s / comp
      c.pintar(cx + Math.cos(a) * s, cy + Math.sin(a) * s * 0.45 + f * f * comp * 0.55, d - 0.3, i % 2 ? folha : escurecer(folha, 0.18))
    }
  }
  c.pintar(cx, cy, d - 0.4, escurecer(folha, 0.3))
}

/** Araucária: tronco reto e a copa em taça, com os galhos em andares achatados. */
function araucaria3d(c: Cena, X: number, Z: number, h: number) {
  sombraNoChao(c, X, Z, h, h * 0.25)
  tronco(c, X, Z, h * 0.92, '#5a4030')
  const [, , d, esc] = escalaNoPonto(c, X, h, Z)
  for (let k = 0; k < 5; k++) {
    const y = h * (0.66 + k * 0.08)
    const [x, yy] = c.proj.tela([X, y, Z])
    const meia = Math.max(1, Math.round(h * (0.12 + k * 0.05) * esc))
    for (let dx = -meia; dx <= meia; dx++) {
      c.pintar(x + dx, yy, d - 0.3, k === 4 || ru(Math.floor(X) + dx, k, 7) < 0.2 ? '#3f6a3a' : '#2a4a2c')
      if (Math.abs(dx) >= meia - 1) c.pintar(x + dx, yy - 1, d - 0.3, '#2a4a2c')
    }
  }
}

/** Mandacaru: coluna verde com dois braços. */
function mandacaru3d(c: Cena, X: number, Z: number, h: number) {
  tronco(c, X, Z, h, '#4a7a3a', 2)
  const [x, y0, d, esc] = escalaNoPonto(c, X, h * 0.45, Z)
  const braco = Math.max(2, Math.round(h * 0.25 * esc))
  const sobe = Math.max(2, Math.round(h * 0.35 * esc))
  for (const s of [-1, 1]) {
    for (let k = 0; k < braco; k++) c.pintar(x + s * k, y0 - (s > 0 ? braco * 0.3 : 0), d - 0.2, '#3f6f34')
    for (let k = 0; k < sobe; k++) c.pintar(x + s * braco, y0 - k - (s > 0 ? braco * 0.3 : 0), d - 0.2, '#4a7a3a')
  }
}

function arvoresDaRegiao(regiao: RegiaoBR): Arredores['arvore'] {
  return (c, X, Z, r) => {
    const k = ru(Math.floor(X * 1.3), Math.floor(Z * 1.3), 77)
    if (regiao === 'Norte' && k < 0.3) {
      palmeira3d(c, X, Z, r * 4.2, '#3f7a34', '#7a6a50')
      return true
    }
    if (regiao === 'Nordeste') {
      if (k < 0.68) {
        palmeira3d(c, X, Z, r * 3.6, '#5a9a3c', '#9a8a6a')
        return true
      }
      if (k < 0.74) {
        mandacaru3d(c, X, Z, r * 1.6)
        return true
      }
    }
    if (regiao === 'Centro-Oeste' && k < 0.16) {
      c.arvore(X, Z, r * 0.9, k < 0.09 ? '#f2c42a' : '#e07ab8')
      return true
    }
    if (regiao === 'Sul' && k < 0.45) {
      araucaria3d(c, X, Z, r * 5)
      return true
    }
    if (regiao === 'Sudeste' && k < 0.05) {
      palmeira3d(c, X, Z, r * 4.5, '#3f7d3a', '#b8b4aa')
      return true
    }
    return false
  }
}

// ---------- Arredores da região ----------
interface CasasDaRegiao { paredes: readonly string[]; telhas: readonly string[]; predios: (A: Nivel) => number; andares: (A: Nivel) => readonly [number, number] }
const CASAS: Record<RegiaoBR, CasasDaRegiao> = {
  Norte: { paredes: ['#d8c8a0', '#c8a878', '#a8c8b8', '#e8d8b8', '#d0b088', '#b8d0c8', '#f2efe8'], telhas: ['#9a9c9a', '#8d8d88', '#b4553a', '#a8a8a0'], predios: (A) => 0.01 * A, andares: (A) => [2, 3 + A] },
  Nordeste: { paredes: ['#f2d06a', '#e89a8a', '#8ac0d8', '#a8d8a0', '#f2efe8', '#e8b8d8', '#f0a860'], telhas: ['#c2643f', '#b4553a', '#d8d2c2'], predios: (A) => 0.02 * A, andares: (A) => [3, 4 + A * 2] },
  'Centro-Oeste': { paredes: ['#f2efe8', '#eee6d6', '#e6ddd0', '#dfe3e6', '#e8d8c0'], telhas: ['#b4553a', '#c2643f', '#a94b33'], predios: (A) => 0.025 * A, andares: (A) => [3, 5 + A * 2] },
  Sudeste: { paredes: ['#eee6d6', '#e6d9bf', '#f2efe8', '#d9cdb2', '#e8d8c8', '#dfe3e6'], telhas: ['#b4553a', '#c2643f', '#a94b33', '#c8734a', '#9e5a40'], predios: (A) => 0.03 * A, andares: (A) => [3, 5 + A * 2] },
  Sul: { paredes: ['#a8553a', '#b86a48', '#9a4a32', '#eee6d6', '#c87a58', '#e8d8c0'], telhas: ['#5a5e64', '#4a4e54', '#8d4a3a', '#6a6e74'], predios: (A) => 0.02 * A, andares: (A) => [3, 4 + A * 2] },
}
const VERDES: Record<RegiaoBR, readonly string[]> = {
  Norte: ['#2f6a2e', '#27602a', '#3a7a34', '#2a5a2a'],
  Nordeste: ['#5a9a46', '#6aa84e', '#4b8a3f'],
  'Centro-Oeste': ['#5a7a3a', '#6a8a42', '#4f6f34', '#7a8a4a'],
  Sudeste: ['#3f7d3a', '#4b8a3f', '#356f34', '#5a9a46'],
  Sul: ['#2f5a34', '#3a6a3a', '#27502e', '#4b7a40'],
}
const LOTE: Record<RegiaoBR, string> = { Norte: '#6a9a48', Nordeste: '#d8c490', 'Centro-Oeste': '#b87a4e', Sudeste: '#8db46a', Sul: '#7aa85a' }
const ARVORES: Record<RegiaoBR, number> = { Norte: 45, Nordeste: 9, 'Centro-Oeste': 13, Sudeste: 10, Sul: 15 }
const PISO: Record<RegiaoBR, readonly [string, string]> = {
  Norte: ['#d2cbb9', '#c8c0ac'],
  Nordeste: ['#e6dfcc', '#d6ceb8'],
  'Centro-Oeste': ['#c98a62', '#bd7e58'],
  Sudeste: ['#d8d2c2', '#cec8b6'],
  Sul: ['#c9b8a8', '#bfae9c'],
}

/** Igreja matriz da praça (cidade pequena): nave, torre com o sino e a cruz. */
function igreja(c: Cena, X: number, Z: number) {
  c.caixa(X - 5, Z - 9, 10, 18, 7, '#f2efe8', '#b4553a', true)
  c.caixa(X - 2.5, Z - 12, 5, 5, 14, '#f2efe8', '#b4553a', true)
  c.caixa(X - 1, Z - 12.1, 2, 0.2, 2.4, '#5a4030', '#5a4030')
  linha3d(c, [X, 16.5, Z - 9.5], [X, 18.5, Z - 9.5], '#3a3a38')
  linha3d(c, [X - 0.6, 17.8, Z - 9.5], [X + 0.6, 17.8, Z - 9.5], '#3a3a38')
}

function arredores(r: Receita, e: Estrutura, ct: CT): Arredores {
  const { A, regiao } = r
  const [ax, az] = extensao(e)
  const E = ESPLANADA[A]
  const casas = CASAS[regiao]
  const praca: readonly [number, number, number] = regiao === 'Norte' ? [ax + 70, -(az + 60), 22] : [-(ax + 60), -(az + 62), 22]
  const agua: Arredores['agua'] =
    regiao === 'Norte' ? { p: [-(ax + 100), 0], rumo: 0, cor: '#8a7c52', praia: 6 } : regiao === 'Nordeste' ? { p: [ax + 175, 0], rumo: 180, cor: '#3f8fba', praia: 24 } : undefined
  const parques: Array<readonly [number, number, number]> = [[ax + 110, -(az + 150), 45]]
  if (regiao === 'Norte') parques.push([-(ax + 40), -(az + 150), 60], [ax + 150, az + 200, 90], [40, az + 300, 110])
  if (regiao === 'Sul' || regiao === 'Centro-Oeste') parques.push([ax + 160, az + 160, 60])
  return {
    malha: { giro: 0, passo: [58, 42], origem: [0, 0], rua: 7 },
    vias: [
      { tipo: A >= 3 ? 'avenida' : 'rua', p: [0, -(az + E + 26)], rumo: 90, larg: A >= 3 ? 22 : 10 },
      { tipo: 'rua', p: [ax + E + 30, 0], rumo: 0, larg: 10 },
      ...(A >= 4 ? [{ tipo: 'avenida' as const, p: [-(ax + E + 80), 0] as const, rumo: 0, larg: 22 }] : []),
    ],
    agua,
    esplanada: E,
    piso: PISO[regiao],
    estacionamentos: A >= 4 ? [[-(ax + E + 62), -34, -(ax + E + 6), 34]] : undefined,
    parques,
    favelas: regiao === 'Sudeste' && A >= 3 ? [[-(ax + 170), -(az + 120), 50]] : undefined,
    vazios: A <= 3 ? [praca] : undefined,
    casas: { paredes: casas.paredes, telhas: casas.telhas, predios: casas.predios(A), andares: casas.andares(A), piscinas: regiao === 'Sudeste' || regiao === 'Centro-Oeste' ? 0.15 : regiao === 'Nordeste' ? 0.1 : undefined },
    verdes: VERDES[regiao],
    arvores: ARVORES[regiao],
    lote: LOTE[regiao],
    anexo: ct.anexo,
    chao: ct.chao,
    arvore: arvoresDaRegiao(regiao),
    marcos: (c) => {
      ct.marcos(c)
      if (A <= 3) igreja(c, praca[0], praca[1])
    },
  }
}

// ---------- Fundos (Panorama e Cartão-postal) ----------
/** Mata amazônica: a copa fechada em dois planos, com as árvores que passam do dossel. */
function floresta(t: Tela, base: number, alt: number, semente: number) {
  for (let x = 0; x < W; x++) {
    const y0 = Math.round(base - alt * 0.9 - 2 * Math.sin(x * 0.05 + semente) - 2 * ru(Math.floor(x / 6), semente, 1))
    for (let y = y0; y < base; y++) t.px(x, y, (x + y) % 5 ? '#6f9a80' : '#7aa48a')
  }
  for (let x = 0; x < W; x++) {
    const copa = ru(Math.floor(x / 9), semente, 2)
    const y0 = Math.round(base - alt * 0.55 - copa * alt * 0.35 - 1.5 * Math.sin(((x % 9) / 9) * Math.PI))
    for (let y = y0; y < base; y++) t.px(x, y, y - y0 < 1 ? '#4f8a44' : (x * 3 + y * 7) % 9 === 0 ? '#27502a' : '#336434')
  }
  for (let i = 0; i < 9; i++) {
    const x = Math.round(ru(i, semente, 3) * W)
    const y = base - alt * 0.9
    t.ret(x, y, 1, alt * 0.5, '#5a4a38')
    t.elipse(x, y, 5, 3, '#3f7a3a')
    t.elipse(x - 1, y - 1, 3, 1.6, '#5a9a4a')
  }
}

/** Chapada do cerrado: o planalto de topo reto com o paredão avermelhado. */
function chapada(t: Tela, base: number, alt: number, x0: number, x1: number) {
  for (let x = x0; x < x1; x++) {
    const borda = Math.min(x - x0, x1 - x)
    const y0 = Math.round(base - Math.min(alt, borda * 0.7) - ru(Math.floor(x / 4), 5) * 1.5)
    for (let y = y0; y < base; y++) {
      const fundo = y - y0
      t.px(x, y, fundo < 2 ? '#8a9a78' : fundo < alt * 0.55 ? ((x + y * 3) % 7 === 0 ? '#b08a78' : '#c09a86') : '#a8ae98')
    }
  }
}

/** Coxilhas do pampa: morros redondos e baixos, com as araucárias recortadas no alto. */
function coxilhas(t: Tela, base: number, alt: number, semente: number) {
  const longe = (x: number) => base - alt - alt * 0.4 * Math.sin(x * 0.011 + semente) - alt * 0.2 * Math.sin(x * 0.031)
  const perto = (x: number) => base - alt * 0.5 - alt * 0.35 * Math.sin(x * 0.017 + semente * 2) - alt * 0.15 * Math.sin(x * 0.05 + 1)
  for (let x = 0; x < W; x++) for (let y = Math.round(longe(x)); y < base; y++) t.px(x, y, (x + y) % 6 ? '#9ab4a0' : '#a4bcaa')
  for (let x = 0; x < W; x++) for (let y = Math.round(perto(x)); y < base; y++) t.px(x, y, y - perto(x) < 1.5 ? '#8ab86a' : (x * 5 + y) % 11 === 0 ? '#6f9a52' : '#7aa85c')
  for (let i = 0; i < 16; i++) {
    const x = Math.round(ru(i, semente, 7) * W)
    araucaria2d(t, x, Math.round(perto(x)) + 1, 8 + Math.round(ru(i, semente, 8) * 8))
  }
}

/** Araucária em 2D (fundo e bordas do Cartão-postal). */
function araucaria2d(t: Tela, x: number, y: number, h: number) {
  t.ret(x, y - h, h > 30 ? 2 : 1, h, '#4a3426')
  for (let k = 0; k < 5; k++) {
    const yy = y - h + k * Math.max(1, Math.round(h * 0.06))
    const meia = Math.round(h * (0.34 - k * 0.055))
    t.ret(x - meia, yy, meia * 2 + 1, Math.max(1, Math.round(h * 0.035)), k === 0 ? '#3f6a3a' : '#2a4a2c')
    t.px(x - meia - 1, yy - 1, '#2a4a2c')
    t.px(x + meia + 1, yy - 1, '#2a4a2c')
  }
}

/** Casario baixo na linha do horizonte: casinhas com telhado e copas entre elas. */
function casario(t: Tela, base: number, k: number, r: Receita, semente: number) {
  const casas = CASAS[r.regiao]
  const verdes = VERDES[r.regiao]
  let x = 0
  let i = 0
  while (x < W) {
    const q = ru(semente, i, 1)
    if (q < 0.22) {
      const raio = Math.round((2 + ru(semente, i, 2) * 2) * k)
      t.elipse(x + raio, base - raio, raio, raio * 0.8, verdes[i % verdes.length]!)
      x += raio * 2
    } else {
      const w = Math.round((4 + ru(semente, i, 3) * 5) * k)
      const h = Math.round((3 + ru(semente, i, 4) * 3) * k)
      const parede = casas.paredes[Math.floor(q * 97) % casas.paredes.length]!
      t.ret(x, base - h, w, h, parede)
      t.ret(x + w - 1, base - h, 1, h, escurecer(parede, 0.15))
      t.ret(x - 1, base - h - Math.max(1, Math.round(k)), w + 2, Math.max(1, Math.round(k)), casas.telhas[Math.floor(q * 53) % casas.telhas.length]!)
      if (h > 3) t.px(x + 1, base - h + 2, escurecer(parede, 0.35))
      x += w + (q > 0.8 ? 1 : 0)
    }
    i++
  }
}

function fundoDaRegiao(r: Receita): Especial['fundo'] {
  const { A, regiao } = r
  const tons = ['#eeeae2', '#dfe3e6', '#f2efe8', '#d8dcd2', '#e6ddd0']
  return (t, base, vista, escala = 1) => {
    const p = vista === 'panorama'
    const k0 = p ? 1 : 1.5
    const k = k0 * escala
    // no Panorama a arquibancada tampa a base do fundo: o relevo precisa subir mais para aparecer
    const sobe = p ? 1.6 : 1
    // a cidade não cresce com a paisagem (prédios gigantes atrás de um estádio pequeno)
    const cidade = (alt: number, semente: number, x0 = 0, x1 = W) => {
      if (A >= 2) torresAoFundo(t, base, x0, x1, 3 * k0, (alt + A * 4) * k0 * sobe, semente, tons)
    }
    if (regiao === 'Norte') {
      floresta(t, base, 14 * k * sobe, 3)
      cidade(8, 11, p ? 300 : 320, W)
    } else if (regiao === 'Nordeste') {
      for (let x = 0; x < W; x++) for (let y = Math.round(base - 6 * k * sobe - 3 * Math.sin(x * 0.01 + 2)); y < base; y++) t.px(x, y, '#aebccb')
      cidade(12, 17, 0, p ? 210 : 190)
      for (let i = 0; i < 11; i++) {
        const x = Math.round(200 + ru(i, 4) * 280)
        palmeira(t, x, base, Math.round((10 + ru(i, 5) * 10) * k * sobe))
      }
    } else if (regiao === 'Centro-Oeste') {
      chapada(t, base, 16 * k * sobe, p ? 240 : 280, W)
      cidade(14, 23, 0, p ? 230 : 250)
      for (let i = 0; i < 7; i++) ipe(t, Math.round(ru(i, 9) * W), base, Math.round((4 + ru(i, 8) * 4) * k))
    } else if (regiao === 'Sudeste') {
      morrosDoRio(t, base, base - Math.round(26 * k * sobe), null, 5)
      cidade(14, 29, p ? 180 : 160, W)
    } else {
      coxilhas(t, base, 10 * k * sobe, 2)
      cidade(8, 31, 0, p ? 160 : 150)
    }
    casario(t, base, k, r, 7)
  }
}

function bordasDaRegiao(regiao: RegiaoBR): (t: Tela) => void {
  return (t) => {
    if (regiao === 'Norte') {
      arvore(t, 18, 266, 28, '#2f6a2e')
      palmeira(t, 46, 262, 54)
      arvore(t, 460, 264, 26, '#27602a')
    } else if (regiao === 'Nordeste') {
      palmeira(t, 14, 268, 70)
      palmeira(t, 40, 254, 48)
      palmeira(t, 462, 266, 64)
    } else if (regiao === 'Centro-Oeste') {
      ipe(t, 18, 262, 26)
      arvore(t, 458, 266, 22, '#6a8a42')
      ipe(t, 472, 216, 10)
    } else if (regiao === 'Sul') {
      araucaria2d(t, 20, 268, 84)
      araucaria2d(t, 462, 266, 66)
    } else {
      arvore(t, 18, 266, 26, '#3f7d3a')
      arvore(t, 458, 264, 20, '#4b8a3f')
    }
  }
}

/** Chão do Panorama por trás da arquibancada: o bairro ao longe (telhados, muros e copas) sumindo na névoa. */
function chaoDoPanorama(r: Receita): Especial['chaoDoPanorama'] {
  const verde = VERDES[r.regiao][0]!
  const lote = LOTE[r.regiao]
  return (X, Z, t) => {
    if (t < 110) return null
    // manchas grandes (quadras e matas ao longe), sem chuvisco de pixel
    const k = ru(Math.floor(X / 90), Math.floor(Z / 60), 61)
    const cor = k < 0.45 ? verde : misturar(lote, '#b8a890', 0.4)
    return misturar(cor, '#9fb4a6', Math.min(0.55, 0.12 + (t - 110) / 1200))
  }
}

/** Cartão-postal aéreo baixo, da esquina: altura e distância da câmera pelo tamanho da arquibancada. */
const POSTAL_ALTO: Record<Nivel, readonly [number, number]> = { 1: [22, 125], 2: [26, 150], 3: [30, 175], 4: [36, 205], 5: [40, 230] }

/** Receita completa do estádio genérico pelos níveis e pela região. */
export function especialGenerico(p: ParametrosEstadio): Especial {
  const r = receita(p)
  const e = estrutura(r)
  const ct = centroDeTreinamento(r, e)
  return {
    regiao: 'sp',
    estrutura: e,
    arredores: arredores(r, e, ct),
    fundo: fundoDaRegiao(r),
    postal: {
      rumo: 0,
      nome: p.nome,
      semLetreiro: true,
      piso: PISO[r.regiao],
      gente: 60 + r.A * 40,
      alto: { altura: POSTAL_ALTO[r.A][0], distancia: POSTAL_ALTO[r.A][1], focal: 440, centro: 175, alcance: POSTAL_ALTO[r.A][1] + 420, rumo: -18 },
      extras: (c, cam) => tapume(c, cam, r, e),
    },
    maquete: { escala: 0.7 },
    // câmera alta da TV: o gramado (que evolui) inteiro embaixo e a arquibancada no meio
    panorama: { alta: { altura: 60, recuo: 130, focal: 560, centro: 200 } },
    chaoDoPanorama: chaoDoPanorama(r),
    bordas: bordasDaRegiao(r.regiao),
  }
}

/** Uma vista do estádio genérico no motor novo (480x270). */
export function desenharGenerico(vista: VistaEstadio, p: ParametrosEstadio): Uint8ClampedArray<ArrayBuffer> {
  const esp = especialGenerico(p)
  if (vista === 'maquete') return desenharMaqueteNova(esp, p.cores)
  if (vista === 'panorama') return desenharPanoramaNovo(esp, p.cores)
  return desenharPostalNovo(esp, p.cores)
}

