// Motor novo: as receitas dos estádios especiais (menos o Mineirão, que tem desenho próprio).
// Formas, anéis, tetos e fachadas inspirados nos estádios de verdade; arredores com o entorno real
// de cada um (vias, água, trilhos, morros, vizinhos famosos).
import type { EstadioEspecial } from '../../../tipos/dominio'
import type { VistaEstadio } from '../comum'
import { FONTE_3X5 } from '../tela'
import { skyline } from './arte'
import { fundoBH, morroComCasas, morrosDoRio, torresAoFundo, desenharMaqueteNova, desenharPanoramaNovo, desenharPostalNovo, type Arredores, type Especial } from './cenario'
import { mineirinho, type Cena } from './mineiraoEstrutura'
import { fachadaConcreto, linha3d, oval, retangulo, sombrear, type Fachada, type Perfil } from './motor'

const todos = (p: Perfil) => ({ norte: p, sul: p, leste: p, oeste: p })
const TELHAS = ['#b4553a', '#c2643f', '#a94b33', '#c8734a', '#9e5a40']
const PAREDES = ['#eee6d6', '#e6d9bf', '#f2efe8', '#d9cdb2', '#e8d8c8', '#dfe3e6']
const VERDES = ['#3f7d3a', '#4b8a3f', '#356f34', '#5a9a46']
const TONS_SP = ['#c9ced4', '#b8bec6', '#d8d4cc', '#aab2ba', '#e0dcd4']
const TONS_GO = ['#eeeae2', '#dfe3e6', '#f2efe8', '#d8dcd2', '#e6ddd0']

const malha = (giro: number, passo: readonly [number, number], origem: readonly [number, number] = [0, 0]) => ({ giro, passo, origem })
const casas = (predios: number, andares: readonly [number, number], extra: Partial<Arredores['casas']> = {}): Arredores['casas'] => ({ telhas: TELHAS, paredes: PAREDES, predios, andares, ...extra })

// ---------- Fachadas ----------
/** Maracanã: concreto claro com as lajes das rampas e vãos escuros entre os 60 pilares. */
const fachadaMaracana = (f: Fachada) => {
  const andar = f.y % 5.2
  let cor = andar < 1.1 ? '#d8d2c4' : f.m % 9 < 4.5 ? '#6f6a60' : '#8a847a'
  if (f.y < 3) cor = f.m % 3 < 2 ? '#2f4f6e' : '#5d87a8'
  if (f.y > f.alt - 1) cor = '#e4ded2'
  return sombrear(cor, f.luz)
}

/** Arena MRV: placas de metal grafite com frisos verticais, faixa branca e vidro no térreo. */
const fachadaMRV = (f: Fachada) => {
  let cor = f.m % 2.4 < 0.5 ? '#5a6068' : (Math.floor(f.y / 2.2) + Math.floor(f.m / 2.4)) % 2 ? '#3c4148' : '#43484f'
  if (Math.abs(f.y - f.alt * 0.58) < 1.1) cor = '#eeeeec'
  if (f.y < 3.4) cor = f.m % 4 < 3 ? '#2a3a4a' : '#6f8fa8'
  if (f.y > f.alt - 0.9) cor = '#20242a'
  return sombrear(cor, f.luz)
}

/** São Januário: o casarão neocolonial de 1927 (portão em arco no meio, janelas em arco em cima, portas embaixo); concreto no resto. */
const fachadaSaoJanuario = (f: Fachada) => {
  if (f.nz < -0.6) {
    const X = f.x
    const andar = f.alt * 0.48
    let cor = '#f1ebdd'
    const vao = ((X % 5.2) + 5.2) % 5.2
    const dx = Math.abs(vao - 2.6)
    if (Math.abs(X) < 3.2 && f.y < 6.4 && (f.y < 4.6 || Math.hypot(X, f.y - 4.6) < 3.2)) cor = Math.abs(X) > 2.7 || f.y > 6 ? '#d6ccb6' : '#3a3630' // portão em arco
    else if (f.y < 0.6) cor = '#cfc6b2'
    else if (f.y < andar) {
      if (dx < 0.7 && f.y > 0.8 && f.y < andar - 1.2) cor = Math.floor(X / 5.2) % 2 ? '#4a3a2e' : '#3a4650' // portas e janelas
      if (Math.abs(f.y - andar + 0.6) < 0.3) cor = '#ddd3bf'
    } else if (f.y < f.alt - 1.4) {
      const topo = f.alt - 2.6
      if (dx < 0.95 && f.y > andar + 0.8 && (f.y < topo - 0.9 || Math.hypot(dx, f.y - (topo - 0.9)) < 0.95)) cor = '#34404a' // janela em arco
      if (Math.abs(X) % 26 < 1.2) cor = '#e3dac8' // pilastra
    } else cor = f.y > f.alt - 0.5 ? '#d8cfbb' : '#ebe4d4' // cornija e platibanda
    return sombrear(cor, f.luz)
  }
  let cor = f.y < 1.2 ? '#2a2a2a' : Math.floor(f.y / 2.5) % 2 ? '#f2f2ee' : '#e6e6e0'
  if (f.y > 1.2 && f.y < 2.4 && f.m % 6 < 1.4) cor = '#4a4a48'
  return sombrear(cor, f.luz)
}

/** Letra grande pintada nas cadeiras: h de h0 a h1 (metros ao longo da arquibancada), s de s0 (embaixo) a s1 (em cima). */
function naLetra(texto: string, h: number, s: number, h0: number, h1: number, s0: number, s1: number): boolean {
  if (h < h0 || h > h1 || s < s0 || s > s1) return false
  const cols = texto.length * 4 - 1
  const col = Math.min(cols - 1, Math.floor(((h - h0) / (h1 - h0)) * cols))
  const lin = Math.min(4, Math.floor(((s1 - s) / (s1 - s0)) * 5))
  const g = FONTE_3X5[texto[Math.floor(col / 4)]!]
  const cx = col % 4
  return !!g && cx < 3 && g[lin]![cx] === '#'
}

/** Cruz de Malta do Vasco (a e b de -1 a 1): vermelha com a cruz branca no meio, no quadrado branco. */
function cruzDoVasco(a: number, b: number): string {
  const A = Math.abs(a)
  const B = Math.abs(b)
  if (A > 0.88 || B > 0.88) return '#ecebe6'
  const braco = (B < 0.12 + 0.55 * A && A > 0.1) || (A < 0.12 + 0.55 * B && B > 0.1) || (A < 0.2 && B < 0.2)
  if (!braco) return '#ecebe6'
  if ((A < 0.05 && B < 0.62) || (B < 0.05 && A < 0.62)) return '#ecebe6'
  return '#c8202a'
}

/** São Januário: cadeiras pretas, "VASCO" na arquibancada do outro lado, a cruz no fundo e painéis com a cruz na social. */
function pinturaSaoJanuario(X: number, Z: number, s: number): string | null {
  const preto = '#262626'
  if (Z < -30) {
    // social: painéis brancos com a cruz na parte de baixo
    if (s > 0.6 || s < 0.08) return preto
    const p = (((X + 60) % 11) + 11) % 11 - 5.5
    if (Math.abs(p) > 4.4) return preto
    return cruzDoVasco(p / 4.4, (s - 0.34) / 0.26)
  }
  if (X > 44 && Math.abs(Z) < 11) return s > 0.1 && s < 0.95 ? cruzDoVasco(Z / 11, (s - 0.52) / 0.43) : preto
  if (Z > 30 && naLetra('VASCO', X, s, -34, 34, 0.2, 0.86)) return '#efefea'
  return preto
}

/** Neo Química: prédio de vidro no oeste (aqui ao norte) e o grande telão na face leste (aqui ao sul). */
const fachadaNeoQuimica = (f: Fachada) => {
  if (f.nz > 0.6) {
    const mont = f.m % 3 < 0.35 || f.y % 3.6 < 0.4
    const cor = mont ? '#3d4a58' : (Math.floor(f.m / 3) + Math.floor(f.y / 3.6)) % 5 === 0 ? '#a8c8e0' : '#6f93b3'
    return sombrear(cor, f.luz)
  }
  if (f.nz < -0.6) {
    if (f.y < 4) return sombrear(f.m % 5 < 3.6 ? '#2a3038' : '#c9ced4', f.luz)
    const pixel = (Math.floor(f.m / 1.2) + Math.floor(f.y / 1.2)) % 2 === 0
    const faixa = Math.floor((f.m + f.y * 1.5) / 14) % 2 === 0
    return faixa ? (pixel ? '#f4f4f4' : '#d8d8d8') : pixel ? '#1a1c20' : '#26282e'
  }
  const cor = f.m % 4 < 0.3 ? '#b8b6b0' : '#e8e6e0'
  return sombrear(f.y < 3 ? '#4a5866' : cor, f.luz)
}

/** Morumbis: concreto aparente com as lajes curvas e os vãos das rampas. */
const fachadaMorumbis = (f: Fachada) => {
  const laje = f.y % 6.4 < 1.4
  let cor = laje ? '#c4bfb2' : f.m % 7 < 3.2 ? '#4d4942' : '#8f897d'
  if (f.y < 2.6) cor = f.m % 7 < 4 ? '#3a3a38' : '#8f897d'
  if (f.y > f.alt - 1.2) cor = '#cfcabe'
  return sombrear(cor, f.luz)
}

/** OBA: cadeiras vermelhas e "VILA NOVA F.C." em letras brancas na arquibancada comprida (como na foto do estádio). */
function pinturaOBA(X: number, Z: number, s: number): string | null {
  if (Z > 30 && naLetra('VILA NOVA F.C.', X, s, -46, 46, 0.18, 0.9)) return '#f4f2ee'
  return null
}

/** OBA: muro branco com as faixas vermelhas do Tigre e pilares vermelhos. */
const fachadaOBA = (f: Fachada) => {
  let cor = f.y < 1.4 ? '#c0282c' : Math.abs(f.y - f.alt * 0.55) < 0.6 ? '#c0282c' : '#f2efe8'
  if (f.m % 6 < 0.9) cor = '#a82024'
  if (f.y < 2.6 && f.m % 18 > 14) cor = '#3a3a38' // portões
  return sombrear(cor, f.luz)
}

/** Serrinha: branco com faixas verdes do Goiás. */
const fachadaSerrinha = (f: Fachada) => {
  let cor = f.y < 1.2 || Math.abs(f.y - f.alt * 0.6) < 0.5 ? '#1f7a3a' : '#f2f2ee'
  if (f.m % 5 < 0.7) cor = '#d8d8d2'
  if (f.y < 2.6 && f.m % 20 > 16) cor = '#3a3a38'
  return sombrear(cor, f.luz)
}

/** Independência: placas cinza-claro com a faixa verde do América e vidro no térreo. */
const fachadaIndependencia = (f: Fachada) => {
  let cor = f.m % 3.2 < 0.3 ? '#a8aca8' : Math.floor(f.y / 2.6) % 2 ? '#d4d8d4' : '#c8ccc8'
  if (Math.abs(f.y - f.alt * 0.5) < 0.9) cor = '#1f7a3a'
  if (f.y < 3) cor = f.m % 4 < 3 ? '#2a3a4a' : '#6f8fa8'
  return sombrear(cor, f.luz)
}

/** Beira-Rio: as folhas brancas de metal e membrana, com frestas escuras e o térreo vermelho. */
const fachadaBeiraRio = (f: Fachada) => {
  const v = f.y / f.alt
  const p = (f.m % 8.6) / 8.6
  const meia = 0.5 * (0.3 + 0.7 * Math.sin(Math.PI * Math.min(1, v * 1.15)))
  if (f.y < 3.2) return sombrear(f.m % 4 < 2.8 ? '#a82024' : '#d8d2c6', f.luz)
  if (Math.abs(p - 0.5) > meia) return sombrear('#5a5650', f.luz)
  const borda = Math.abs(p - 0.5) > meia - 0.05
  return f.luz > 0.6 ? (borda ? '#dcdcd6' : '#f6f6f2') : f.luz > 0.3 ? (borda ? '#c8c8c2' : '#e4e4de') : borda ? '#aaa9a2' : '#c8c8c2'
}

// ---------- Marcos ----------
/** Arcos do Nilton Santos: um arco branco em cada lado, acima do teto, com os cabos. */
function arcosNiltonSantos(c: Cena) {
  const arcos: Array<[(t: number) => [number, number, number]]> = []
  const pe = 12
  const pico = 68
  for (const s of [-1, 1]) {
    arcos.push([(t) => [-118 + t * 236, pe + (pico - pe) * (1 - (2 * t - 1) ** 2), s * 100]])
    arcos.push([(t) => [s * 140, pe + (pico - 14 - pe) * (1 - (2 * t - 1) ** 2), -70 + t * 140]])
  }
  for (const [p] of arcos) {
    c.superficie((t, w) => {
      const [x, y, z] = p(t)
      const a = w * Math.PI * 2
      return [x + Math.cos(a) * 1.3 * (Math.abs(z) > 90 ? 0 : 1), y + Math.sin(a) * 1.3, z + Math.cos(a) * 1.3 * (Math.abs(z) > 90 ? 1 : 0)]
    }, (_t, _w, luz) => (luz > 0.6 ? '#fbfbf8' : luz > 0.3 ? '#e2e2dc' : '#b8b8b0'), 400, 12)
    for (let i = 1; i < 12; i++) {
      const [x, y, z] = p(i / 12)
      const k = 0.62
      linha3d(c, [x, y, z], [x * k, 36, z * k], '#8a8f96')
    }
  }
}

function oficinasDoEngenho(c: Cena) {
  for (let i = 0; i < 4; i++) c.caixa(-190 + i * 80, 222, 64, 26, 11, '#c9b08a', '#8a5a40', true)
}

function maracanazinho(c: Cena) {
  mineirinho(c, -230, 40)
  c.caixa(-250, -130, 70, 40, 6, '#e8e4d8', '#9aa0a6')
  c.superficie((u, v) => [-244 + u * 50, 6.2, -124 + v * 22], (u, v) => (u < 0.03 || u > 0.97 || v < 0.05 || v > 0.95 ? '#e8e4d8' : Math.floor(u * 10) % 2 ? '#4fa8d0' : '#58b0d8'), 100, 44)
  c.caixa(-250, -330, 120, 46, 42, '#dcdcd4', '#9a9c9a')
}

function clubeDoGoias(c: Cena) {
  c.caixa(-150, -60, 40, 24, 9, '#f2f2ee', '#1f7a3a')
  for (const [x, z, w, d] of [[-160, 20, 40, 18], [-150, 60, 22, 14]] as const) {
    c.superficie((u, v) => [x + u * w, 0.2, z + v * d], (u, v) => (u < 0.05 || u > 0.95 || v < 0.08 || v > 0.92 ? '#e8e4d8' : Math.floor(u * 8) % 2 ? '#4fa8d0' : '#58b0d8'), 90, 40)
  }
}

function itaquera(c: Cena) {
  c.caixa(-20, 192, 140, 28, 12, '#d8d8d2', '#9aa0a6')
  c.caixa(170, 250, 150, 80, 16, '#e8e4dc', '#b8bcc0')
}

function bordaDoMorumbis(c: Cena) {
  for (let i = 0; i < 48; i++) {
    const th = (i / 48) * Math.PI * 2
    const X = (64 + 59) * Math.cos(th)
    const Z = (50 + 59) * Math.sin(th)
    linha3d(c, [X, 36.5, Z], [X, 43, Z], '#7a7e84')
    const [x, y, d] = c.proj.tela([X, 43.4, Z])
    c.pintar(x, y, d - 0.2, '#fff8d0')
    c.pintar(x + 1, y, d - 0.2, '#fff8d0')
  }
}

function estatuaDoBellini(c: Cena) {
  const [x, y] = c.proj.tela([-40, 0, 175])
  const k = c.proj.tela([-39, 0, 175])[0] - x
  const s = Math.max(1, k)
  c.t.ret(x - 3 * s, y - 4 * s, 6 * s, 4 * s, '#9a948a')
  c.t.ret(x - 1 * s, y - 9 * s, 2 * s, 5 * s, '#7a5a30')
  c.t.ret(x - 2.5 * s, y - 11 * s, 5 * s, 1 * s, '#c9a040') // a taça erguida
  c.t.ret(x - 0.5 * s, y - 13 * s, 1.5 * s, 2 * s, '#e0b848')
}

// ---------- Fundos ----------
const fundoGoiania = (semente: number) => (t: Parameters<Especial['fundo']>[0], base: number, vista: 'panorama' | 'postal') => {
  const p = vista === 'panorama'
  torresAoFundo(t, base - 2, 0, 480, p ? 6 : 10, p ? 34 : 52, semente, TONS_GO)
  for (let x = 0; x < 480; x++) for (let y = base - 4 + Math.round(1.5 * Math.sin(x * 0.11)); y < base; y++) t.px(x, y, (x + y) % 3 ? '#6f8f52' : '#5f7f4a')
}
const fundoSP = (semente: number, alto: number) => (t: Parameters<Especial['fundo']>[0], base: number, vista: 'panorama' | 'postal') => {
  const p = vista === 'panorama'
  torresAoFundo(t, base - 1, 0, 480, p ? 5 : 8, (p ? 24 : 40) * alto, semente, TONS_SP)
  for (let x = 0; x < 480; x++) for (let y = base - 10; y < base; y++) if ((x + y) % 3 === 0) t.tingir(x, y, '#c8d0d8', 0.35)
}

// ---------- As receitas ----------
/** São Januário: o telão sobre dois pilares no fundo aberto, o mastro e os frontões do casarão da social. */
function telaoESocial(c: Cena, comFachada: boolean) {
  c.caixa(-66.5, -7, 1, 1, 9, '#5a5e64', '#4a4e54')
  c.caixa(-66.5, 6, 1, 1, 9, '#5a5e64', '#4a4e54')
  c.caixa(-67.2, -9, 1.4, 18, 6.5, '#1c1e22', '#2a2c30', false, 0, 9)
  c.caixa(-62.2, -0.2, 0.4, 0.4, 20, '#e8e8e4', '#e8e8e4')
  c.caixa(-62, 0.2, 0.1, 2.4, 1.6, '#2a8a3a', '#2a8a3a', false, 0, 18.2)
  if (!comFachada) return
  // frontões barrocos: no meio (sobre o portão) e nas pontas
  const zf = -(38 + 16 + 1.5) - 0.2
  for (const [x, w, h] of [[0, 16, 5], [-34, 9, 3.2], [34, 9, 3.2]] as const) {
    c.caixa(x - w / 2, zf - 1.2, w, 1.4, h, '#efe8da', '#d9cfbb', true, 0, 12.3)
    c.caixa(x - 0.3, zf - 1, 0.6, 0.6, 2.4, '#e8e0d0', '#e8e0d0', false, 0, 12.3 + h)
  }
}

/** OBA: as cabines de rádio com o telhado vermelho no alto da arquibancada sul. */
function cabinesDoOBA(c: Cena) {
  c.caixa(-9, -50.2, 18, 3.4, 3.2, '#f2efe8', '#c0282c', true, 0, 5.9)
  c.caixa(-9, -47.4, 18, 0.3, 1.2, '#3a5a7a', '#3a5a7a', false, 0, 6.6)
}

const PLACAS_PRETO_BRANCO = ['#1a1a1a', '#f2f2f2', '#c0282c', '#1a3a9a', '#1a1a1a', '#e8a020']

export const ESPECIAIS_NOVOS: Partial<Record<EstadioEspecial, Especial>> = {
  maracana: {
    regiao: 'rio',
    estrutura: {
      forma: oval(60, 46),
      perfis: todos([[0, 1.2], [24, 11], [25, 11.5], [26.5, 15], [55, 31], [56, 31.5]]),
      recuo: 4,
      teto: { dentro: 12, folga: 5, cor: '#eef1f2', borda: '#8a8f94', vigas: 7, translucido: true, sobe: 3 },
      fachada: fachadaMaracana,
      pilares: { n: 60, sai: 2.4, largura: 1.8, cor: '#e4ded2' },
      entorno: '#3a8c36',
      ocupacao: 0.94,
      cadeira: '#d8b828',
    },
    arredores: {
      malha: malha(12, [60, 46], [8, 4]),
      vias: [
        { tipo: 'avenida', p: [0, -172], rumo: 100, larg: 26 },
        { tipo: 'ferrovia', p: [0, -204], rumo: 100, larg: 20 },
        { tipo: 'canal', p: [182, 0], rumo: 15, larg: 14 },
        { tipo: 'rua', p: [200, 0], rumo: 15, larg: 10 },
        { tipo: 'rua', p: [0, 158], rumo: 95, larg: 11 },
      ],
      esplanada: 40,
      piso: ['#dcd6c6', '#d2cbb9'],
      favelas: [[-360, -300, 130]],
      vazios: [[-230, 40, 62], [-215, -110, 50], [-190, -307, 75]],
      casas: casas(0.2, [4, 12]),
      verdes: VERDES,
      arvores: 7,
      lote: '#a9b07a',
      marcos: maracanazinho,
    },
    fundo: (t, base, vista) => {
      morrosDoRio(t, base, vista === 'panorama' ? 34 : 104, vista === 'panorama' ? 150 : 330, 1)
      skyline(t, base, 0, 480, vista === 'panorama' ? 12 : 18, 3)
    },
    postal: { rumo: 180, nome: 'MARACANA', piso: ['#ddd6c5', '#d2cbb9'], extras: (c) => estatuaDoBellini(c) },
  },

  arenaMrv: {
    regiao: 'bh',
    estrutura: {
      forma: retangulo(58, 40, 18),
      perfis: {
        norte: [[0, 1.2], [17, 11], [18, 11.5], [19.5, 16], [38, 34], [39, 34.5]],
        sul: [[0, 1.2], [17, 11], [18, 11.5], [19.5, 16], [38, 34], [39, 34.5]],
        leste: [[0, 1.2], [16, 10], [17, 10.5], [18.5, 15], [34, 31], [35, 31.5]],
        oeste: [[0, 1.2], [16, 10], [17, 10.5], [18.5, 15], [34, 31], [35, 31.5]],
      },
      recuo: 3,
      teto: { dentro: 8, folga: 5, cor: '#e6e9eb', borda: '#2a2e34', vigas: 9, translucido: true, sobe: 2 },
      fachada: fachadaMRV,
      entorno: '#3a8c36',
      ocupacao: 0.93,
      cadeira: '#2a2a2a',
      placas: PLACAS_PRETO_BRANCO,
    },
    arredores: {
      malha: malha(-18, [46, 34]),
      vias: [
        { tipo: 'rodovia', p: [-178, 0], rumo: 20, larg: 30 },
        { tipo: 'avenida', p: [0, -142], rumo: 92, larg: 22 },
      ],
      esplanada: 26,
      piso: ['#cfc9bc', '#c4beb0'],
      estacionamentos: [[108, -96, 168, 70]],
      favelas: [[-330, 120, 120], [250, -250, 110], [300, 170, 90]],
      parques: [[220, 120, 40]],
      casas: casas(0.04, [3, 5], { paredes: ['#c47a4a', '#b5643c', '#e6d9bf', '#d9cdb2', '#f2efe8'], telhas: ['#8d8d88', '#a8563a', '#b4553a'] }),
      verdes: VERDES,
      arvores: 5,
      lote: '#b0a47a',
    },
    fundo: (t, base, vista) => fundoBH(t, base, vista, 9),
    postal: { rumo: 180, nome: 'ARENA MRV', piso: ['#d2ccbf', '#c8c2b4'] },
  },

  saoJanuario: {
    regiao: 'rio',
    estrutura: {
      // ferradura: a social reta ao sul, a curva das populares do norte ao fundo leste e o fundo oeste aberto (telão)
      forma: retangulo(60, 38, 22),
      perfis: {
        sul: [[0, 1.2], [4, 3], [8, 5], [12, 7], [15, 8.6], [16, 8.9]],
        norte: [[0, 1.4], [5, 4.2], [10, 7.2], [15, 10.2], [20, 13.2], [21, 13.5]],
        leste: [[0, 1.4], [5, 4.2], [10, 7.2], [15, 10.2], [20, 13.2], [21, 13.5]],
        oeste: [[0, 1.2], [0.4, 1.25], [0.8, 1.3], [1.2, 1.35], [1.6, 1.4], [2, 1.45]],
      },
      recuo: 1.5,
      teto: { dentro: 5, folga: 3.6, cor: '#e6e6e2', borda: '#c8202a', vigas: 5, sobe: 1.2, cobre: (_nx, nz) => nz < -0.6 },
      fachada: fachadaSaoJanuario,
      torres: [[-24, 64, 28], [24, 64, 28], [66, 36, 28], [-44, -60, 24], [44, -60, 24]],
      postes: true,
      entorno: '#3a8c36',
      ocupacao: 0.4,
      cadeira: '#262626',
      escada: '#cfcac0',
      pintura: pinturaSaoJanuario,
      placas: PLACAS_PRETO_BRANCO,
      extras: (c, _cores, comFachada) => telaoESocial(c, comFachada),
    },
    arredores: {
      malha: malha(8, [48, 36], [4, 2]),
      vias: [
        { tipo: 'avenida', p: [0, -90], rumo: 90, larg: 20 },
        { tipo: 'rua', p: [-100, 0], rumo: 8, larg: 10 },
      ],
      esplanada: 10,
      piso: ['#d8d2c4', '#cec8b8'],
      favelas: [[30, 210, 150], [320, 120, 90]],
      casas: casas(0.07, [3, 6], { paredes: ['#e8d8c0', '#f2efe8', '#d9c8a8', '#c9d4dc', '#e6d0c0'], telhas: ['#a9583a', '#8d8d88', '#b4553a'] }),
      verdes: VERDES,
      arvores: 4,
      lote: '#a8a078',
    },
    fundo: (t, base, vista) => {
      morrosDoRio(t, base, vista === 'panorama' ? 40 : 110, vista === 'panorama' ? null : 90, 3)
      morroComCasas(t, base, vista === 'panorama' ? 130 : 360, vista === 'panorama' ? 120 : 150, vista === 'panorama' ? 36 : 62, 5)
    },
    postal: { rumo: 0, nome: 'SAO JANUARIO', piso: ['#d8d2c4', '#cec8b8'] },
  },

  neoQuimica: {
    regiao: 'sp',
    estrutura: {
      forma: retangulo(58, 40, 14),
      perfis: {
        norte: [[0, 1.2], [20, 13], [21, 13.5], [22.5, 19], [42, 38], [43, 38.5]],
        sul: [[0, 1.2], [18, 12], [19, 12.5], [20.5, 17], [36, 32], [37, 32.5]],
        leste: [[0, 1.2], [6, 4.5], [12, 8], [18, 11.5], [24, 15], [25, 15.3]],
        oeste: [[0, 1.2], [6, 4.5], [12, 8], [18, 11.5], [24, 15], [25, 15.3]],
      },
      recuo: 4,
      teto: { dentro: 9, folga: 4, cor: '#d9dde0', borda: '#44484e', vigas: 10, sobe: 2 },
      fachada: fachadaNeoQuimica,
      entorno: '#3a8c36',
      ocupacao: 0.94,
      cadeira: '#3a3e44',
      placas: PLACAS_PRETO_BRANCO,
    },
    arredores: {
      malha: malha(0, [50, 40], [0, 2]),
      vias: [
        { tipo: 'avenida', p: [0, 168], rumo: 88, larg: 30 },
        { tipo: 'ferrovia', p: [0, 206], rumo: 88, larg: 28 },
        { tipo: 'rua', p: [128, 0], rumo: 0, larg: 12 },
      ],
      esplanada: 36,
      piso: ['#d4d0c6', '#cac6bc'],
      estacionamentos: [[-215, -150, -110, -50], [90, -170, 200, -80]],
      parques: [[-260, 40, 80]],
      vazios: [[40, 206, 80], [245, 290, 95]],
      casas: casas(0.12, [4, 14], { paredes: ['#e6d9bf', '#d9cdb2', '#c8b89a', '#e8e8e0', '#c47a4a'], telhas: ['#8d8d88', '#b4553a', '#a94b33'] }),
      verdes: VERDES,
      arvores: 4,
      lote: '#b0a880',
      marcos: itaquera,
    },
    fundo: fundoSP(21, 1),
    postal: { rumo: 180, nome: 'NEO QUIMICA ARENA', piso: ['#d4d0c6', '#cac6bc'] },
  },

  morumbis: {
    regiao: 'sp',
    estrutura: {
      forma: oval(64, 50),
      perfis: todos([[0, 1.2], [22, 10], [23, 10.5], [24, 14.5], [58, 36], [59, 36.5]]),
      recuo: 3,
      teto: null,
      fachada: fachadaMorumbis,
      pilares: { n: 72, sai: 2.6, largura: 1.3, cor: '#bdb8ac' },
      entorno: '#3a8c36',
      ocupacao: 0.9,
      cadeira: '#d8d8d8',
      extras: (c) => bordaDoMorumbis(c),
    },
    arredores: {
      malha: malha(30, [82, 60], [10, -6]),
      vias: [
        { tipo: 'avenida', p: [-190, 0], rumo: 160, larg: 24 },
        { tipo: 'rua', p: [0, -190], rumo: 75, larg: 12 },
      ],
      esplanada: 50,
      piso: ['#d8d2c2', '#cec8b6'],
      parques: [[-260, 90, 90], [260, -190, 80]],
      vazios: [[330, 250, 60]],
      casas: casas(0.03, [6, 20], { paredes: ['#f2efe8', '#e8e4d8', '#dcd4c0', '#f4f4f0'], telhas: ['#b4553a', '#9e5a40', '#6a6a6a'], piscinas: 0.6 }),
      verdes: ['#2f6f30', '#3f7d3a', '#356f34', '#4b8a3f'],
      arvores: 34,
      lote: '#8db46a',
      marcos: (c) => c.caixa(300, 230, 90, 40, 14, '#e8e0cc', '#9a9c9a'),
    },
    fundo: fundoSP(44, 1.4),
    postal: { rumo: 0, nome: 'MORUMBIS', piso: ['#d8d2c2', '#cec8b6'] },
  },

  oba: {
    regiao: 'go',
    estrutura: {
      // arquibancadas baixas e descobertas em volta do campo, pintadas de vermelho com as escadas brancas
      forma: retangulo(58, 38, 7),
      perfis: todos([[0, 1.3], [2.5, 2.4], [5, 3.5], [7.5, 4.6], [10, 5.7], [10.6, 5.9]]),
      recuo: 0.8,
      teto: null,
      fachada: fachadaOBA,
      torres: [[-74, -54, 24], [0, -56, 24], [74, -54, 24], [-74, 54, 24], [0, 56, 24], [74, 54, 24]],
      postes: true,
      entorno: '#3a8c36',
      ocupacao: 0.32,
      cadeira: '#b8262c',
      escada: '#f2f0ec',
      pintura: pinturaOBA,
      placas: ['#c0282c', '#f2f2f2', '#1a3a9a', '#c0282c', '#e8a020'],
      extras: (c, _cores, comFachada) => {
        if (comFachada) cabinesDoOBA(c)
      },
    },
    arredores: {
      malha: malha(35, [56, 40], [6, 0]),
      vias: [
        { tipo: 'avenida', p: [-96, 0], rumo: 35, larg: 24 },
        { tipo: 'rua', p: [0, -96], rumo: 125, larg: 11 },
      ],
      esplanada: 12,
      piso: ['#d8cfbe', '#cec4b2'],
      parques: [[150, 110, 40]],
      casas: casas(0.05, [6, 20], { paredes: ['#f2efe8', '#e8d8c0', '#f0e0c8', '#dfe3e6', '#e6d9bf'], telhas: ['#b4553a', '#c2643f', '#8d8d88'] }),
      verdes: VERDES,
      arvores: 9,
      lote: '#b4a070',
    },
    fundo: fundoGoiania(31),
    postal: { rumo: 0, nome: 'ESTADIO OBA', piso: ['#d8cfbe', '#cec4b2'] },
  },

  serrinha: {
    regiao: 'go',
    estrutura: {
      forma: retangulo(58, 40, 10),
      perfis: {
        leste: [[0, 1.2], [6, 4], [11, 7], [16, 10], [21, 13], [22, 13.3]],
        oeste: [[0, 1.2], [4, 3], [8, 5], [12, 7], [15, 8.6], [16, 8.8]],
        norte: [[0, 1.2], [3, 2.2], [6, 3.4], [9, 4.6], [11, 5.4], [12, 5.6]],
        sul: [[0, 1.2], [3, 2.2], [6, 3.4], [9, 4.6], [11, 5.4], [12, 5.6]],
      },
      recuo: 1.2,
      teto: { dentro: 3, folga: 3.5, cor: '#1f7a3a', borda: '#f2f2ee', vigas: 5, sobe: 1.2, cobre: (nx) => nx > 0.6 },
      fachada: fachadaSerrinha,
      torres: [[-80, -58, 30], [80, -58, 30], [-80, 56, 30], [80, 56, 30]],
      entorno: '#3a8c36',
      ocupacao: 0.84,
      cadeira: '#e8e8e4',
      placas: ['#1f7a3a', '#f2f2f2', '#1a3a9a', '#1f7a3a', '#e8a020'],
    },
    arredores: {
      malha: malha(20, [60, 44], [2, 4]),
      vias: [
        { tipo: 'avenida', p: [0, -108], rumo: 110, larg: 22 },
        { tipo: 'rua', p: [108, 0], rumo: 20, larg: 11 },
      ],
      esplanada: 16,
      piso: ['#d8cfbe', '#cec4b2'],
      parques: [[-120, 130, 50]],
      vazios: [[-140, 10, 66]],
      casas: casas(0.08, [8, 26], { paredes: ['#f2efe8', '#e8d8c0', '#dfe3e6', '#eee6d6'], telhas: ['#b4553a', '#c2643f', '#8d8d88'], piscinas: 0.2 }),
      verdes: VERDES,
      arvores: 12,
      lote: '#a9b07a',
      marcos: clubeDoGoias,
    },
    fundo: fundoGoiania(37),
    postal: { rumo: 270, nome: 'SERRINHA', piso: ['#d8cfbe', '#cec4b2'] },
  },

  niltonSantos: {
    regiao: 'rio',
    estrutura: {
      forma: retangulo(90, 50, 44),
      perfis: {
        norte: [[0, 1.2], [20, 11], [21, 11.5], [22.5, 16], [42, 34], [43, 34.5]],
        sul: [[0, 1.2], [20, 11], [21, 11.5], [22.5, 16], [42, 34], [43, 34.5]],
        leste: [[0, 1.2], [18, 10], [19, 10.5], [20.5, 15], [36, 30], [37, 30.5]],
        oeste: [[0, 1.2], [18, 10], [19, 10.5], [20.5, 15], [36, 30], [37, 30.5]],
      },
      recuo: 3,
      teto: { dentro: 12, folga: 5, cor: '#e8ebec', borda: '#50555c', vigas: 9, translucido: true, sobe: 2 },
      fachada: fachadaConcreto('#c4c2bc', '#aeaca6'),
      pista: true,
      entorno: '#3a8c36',
      ocupacao: 0.9,
      cadeira: '#2a2a2a',
      placas: PLACAS_PRETO_BRANCO,
      extras: (c) => arcosNiltonSantos(c),
    },
    arredores: {
      malha: malha(6, [50, 38], [0, 4]),
      vias: [
        { tipo: 'ferrovia', p: [0, 172], rumo: 90, larg: 32 },
        { tipo: 'avenida', p: [0, -150], rumo: 90, larg: 20 },
      ],
      esplanada: 26,
      piso: ['#d4cfc2', '#cac4b6'],
      estacionamentos: [[-215, -120, -160, 60]],
      favelas: [[-330, -270, 100]],
      vazios: [[-30, 235, 140]],
      casas: casas(0.05, [3, 8], { paredes: ['#e6d9bf', '#d9cdb2', '#f2efe8', '#c9d4dc', '#e8d0c0'], telhas: ['#b4553a', '#a94b33', '#8d8d88'] }),
      verdes: VERDES,
      arvores: 4,
      lote: '#a8a078',
      marcos: oficinasDoEngenho,
    },
    fundo: (t, base, vista) => {
      morrosDoRio(t, base, vista === 'panorama' ? 38 : 112, vista === 'panorama' ? 380 : 120, 4)
      skyline(t, base, 0, 480, vista === 'panorama' ? 10 : 16, 11)
    },
    postal: { rumo: 0, nome: 'NILTON SANTOS', piso: ['#d4cfc2', '#cac4b6'] },
  },

  independencia: {
    regiao: 'bh',
    estrutura: {
      forma: retangulo(58, 40, 10),
      perfis: {
        norte: [[0, 1.2], [9, 6], [18, 12], [19, 12.5], [20.5, 16.5], [22, 17]],
        sul: [[0, 1.2], [9, 6], [18, 12], [19, 12.5], [20.5, 16.5], [22, 17]],
        leste: [[0, 1.2], [6, 4], [12, 8], [16, 10.5], [18, 11.5], [19, 11.8]],
        oeste: [[0, 1.2], [6, 4], [12, 8], [16, 10.5], [18, 11.5], [19, 11.8]],
      },
      recuo: 2.5,
      teto: { dentro: 6, folga: 5, cor: '#e4e7e9', borda: '#1f6f3a', vigas: 8, sobe: 2 },
      fachada: fachadaIndependencia,
      entorno: '#3a8c36',
      ocupacao: 0.88,
      cadeira: '#1f7a3a',
      placas: ['#1f7a3a', '#1a1a1a', '#f2f2f2', '#c0282c', '#1a3a9a'],
    },
    arredores: {
      malha: malha(-10, [52, 40], [2, 2]),
      vias: [
        { tipo: 'avenida', p: [0, -100], rumo: 80, larg: 22 },
        { tipo: 'rua', p: [104, 0], rumo: 350, larg: 10 },
      ],
      esplanada: 12,
      piso: ['#d6d0c2', '#ccc6b6'],
      favelas: [[270, 190, 90]],
      casas: casas(0.12, [4, 14]),
      verdes: VERDES,
      arvores: 6,
      lote: '#a9b07a',
    },
    fundo: (t, base, vista) => fundoBH(t, base, vista, 13),
    postal: { rumo: 180, nome: 'INDEPENDENCIA', piso: ['#d6d0c2', '#ccc6b6'] },
  },

  beiraRio: {
    regiao: 'poa',
    estrutura: {
      forma: oval(64, 48),
      perfis: todos([[0, 1.2], [26, 12], [27, 12.5], [28.5, 16.5], [56, 32], [57, 32.5]]),
      recuo: 2,
      bojo: 7,
      teto: { dentro: 12, folga: 6, cor: '#f2f2ee', borda: '#d8d8d2', vigas: 8.6, translucido: true, sobe: 2 },
      fachada: fachadaBeiraRio,
      entorno: '#3a8c36',
      ocupacao: 0.93,
      cadeira: '#c0282c',
      placas: ['#c0282c', '#f2f2f2', '#1a3a9a', '#c0282c', '#e8a020', '#1a1a1a'],
    },
    arredores: {
      malha: malha(10, [58, 44], [0, 0]),
      agua: { p: [-262, 0], rumo: 20, cor: '#5a8aa8' },
      vias: [
        { tipo: 'avenida', p: [-232, 0], rumo: 20, larg: 24 },
        { tipo: 'avenida', p: [196, 0], rumo: 10, larg: 22 },
      ],
      esplanada: 34,
      piso: ['#d6d0c2', '#ccc6b6'],
      estacionamentos: [[-185, -110, -125, 100], [100, -215, 170, -130]],
      parques: [[-200, -230, 70], [-180, 200, 70], [-60, -210, 60], [70, 200, 40]],
      vazios: [[30, 215, 62]],
      casas: casas(0.22, [5, 16], { paredes: ['#e8e4d8', '#d9d2c2', '#c9b89a', '#eee6d6', '#b8a48a'], telhas: ['#a94b33', '#8d8d88'] }),
      verdes: ['#3f7d3a', '#4b8a3f', '#356f34', '#8a5fb0'],
      arvores: 10,
      lote: '#a9b07a',
      marcos: (c) => mineirinho(c, 30, 215),
    },
    fundo: (t, base, vista) => {
      const p = vista === 'panorama'
      for (let x = 0; x < 480; x++) {
        const y0 = Math.round(base - (p ? 6 : 14) - 4 * Math.sin(x * 0.012 + 1) - 2 * Math.sin(x * 0.05))
        for (let y = y0; y < base; y++) t.px(x, y, (x + y) % 6 === 0 ? '#9fb2c4' : '#aebfd0')
      }
      torresAoFundo(t, base, p ? 260 : 0, p ? 480 : 180, p ? 5 : 8, p ? 22 : 34, 53, TONS_SP)
    },
    postal: { rumo: 270, nome: 'BEIRA-RIO', piso: ['#d6d0c2', '#ccc6b6'] },
  },
}

/** As 3 vistas de cada estádio especial do motor novo. */
export function vistasDoEspecial(e: EstadioEspecial): Record<VistaEstadio, (cores: readonly string[]) => Uint8ClampedArray<ArrayBuffer>> | undefined {
  const esp = ESPECIAIS_NOVOS[e]
  if (!esp) return undefined
  return {
    maquete: (cores) => desenharMaqueteNova(esp, cores),
    panorama: (cores) => desenharPanoramaNovo(esp, cores),
    postal: (cores) => desenharPostalNovo(esp, cores),
  }
}

