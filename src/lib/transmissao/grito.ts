// O tecnico na beira do campo grita a ordem que o usuario acabou de dar: e o retorno visual de que
// a mudanca tatica chegou ao time (alem do time se reposicionar na hora).
import type { CartaTatica, Comando } from '../motor/tipos'
import type { Postura } from '../motor/tatica'

const POSTURA: Readonly<Record<Postura, string>> = {
  retranca: 'Fecha tudo lá atrás!',
  defensivo: 'Segura o resultado!',
  equilibrado: 'Calma, organiza!',
  ofensivo: 'Vamos pra cima!',
  tudo_ou_nada: 'Tudo ou nada, todo mundo!',
}

const CARTA: Readonly<Record<CartaTatica, string>> = {
  blitz: 'Aperta a saída deles!',
  cera: 'Esfria, esfria!',
  chuveirinho: 'Bola na área!',
  anular_craque: 'Gruda no craque!',
}

/** Frase curta que o tecnico grita para cada ordem (null = ordem sem grito, como a troca, que tem placa). */
export function gritoDoComando(c: Comando): string | null {
  switch (c.tipo) {
    case 'tatica': {
      const t = c.tatica
      if (t.formacao) return `Muda pro ${t.formacao}!`
      if (t.postura) return POSTURA[t.postura]
      if (t.marcacao === 'pressao_alta') return 'Pressiona lá em cima!'
      if (t.marcacao === 'leve') return 'Sem falta boba!'
      if (t.linha === 'alta') return 'Sobe a linha!'
      if (t.linha === 'baixa') return 'Recua a linha!'
      if (t.foco === 'pontas') return 'Abre o jogo nas pontas!'
      if (t.foco === 'centro') return 'Joga por dentro!'
      if (t.estilo === 'contra_ataque') return 'Espera e sai rápido!'
      if (t.estilo === 'posse') return 'Toca a bola!'
      if (t.estilo === 'jogo_direto') return 'Lança direto!'
      if (t.estilo === 'pelas_pontas') return 'Explora os lados!'
      return 'Atenção na marcação!'
    }
    case 'plano':
      return `Plano ${'ABC'[c.plano] ?? ''}!`
    case 'carta':
      return CARTA[c.carta]
    case 'marcacao_individual':
      if (c.alvoId === null) return 'Volta pra zona!'
      if (c.chegarJunto) return 'Chega junto nele!'
      return c.dobrar ? 'Dobra a marcação!' : 'Cola nele!'
    default:
      return null
  }
}
