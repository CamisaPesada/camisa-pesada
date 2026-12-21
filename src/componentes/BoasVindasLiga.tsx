// Boas-vindas na primeira vez que o tecnico entra numa liga (pedido do dono em 2026-12-19): o clube
// conquistou o direito de comecar na Serie C e a gloria espera quem souber o que fazer. Aparece uma
// vez por liga (guardado no navegador) e pode ser revisto no Manual do Cartola.
import { Flag, Hammer, ShoppingCart, Trophy } from 'lucide-react'
import { useState } from 'react'
import { LogoCamisaPesada } from './LogoCamisaPesada'
import { Modal } from './Modal'
import { RetratoTutor } from './Tutor'

const chave = (ligaId: string, perfilId: string) => `camisapesada_boasvindas_${ligaId}_${perfilId}`

function jaViu(ligaId: string, perfilId: string): boolean {
  try {
    return localStorage.getItem(chave(ligaId, perfilId)) === '1'
  } catch {
    return false
  }
}

const PASSOS = [
  { icone: Hammer, titulo: 'Forje o clube', texto: 'Nome, escudo, uniformes e o seu contrato de técnico.' },
  { icone: ShoppingCart, titulo: 'Monte o elenco', texto: 'No Mercado Inicial, com os amigos: no mínimo 18 jogadores.' },
  { icone: Flag, titulo: 'Jogue as rodadas', texto: 'Ao vivo, com a Prancheta, as trocas e as cartas de grito.' },
  { icone: Trophy, titulo: 'Suba de divisão', texto: 'Da Série C para a B, da B para a A. E levante taças.' },
]

const PASSOS_COPA = [
  PASSOS[0],
  PASSOS[1],
  { icone: Flag, titulo: 'Passe dos grupos', texto: '3 jogos no grupo: os 2 primeiros vão para o mata-mata.' },
  { icone: Trophy, titulo: 'Levante a taça', texto: 'Jogo único, pênaltis no empate e final em campo neutro.' },
]

export function BoasVindasLiga({ ligaId, perfilId, apelido, nomeLiga, copa = false }: { ligaId: string; perfilId: string; apelido: string; nomeLiga: string; copa?: boolean }) {
  const [aberta, setAberta] = useState(() => !jaViu(ligaId, perfilId))
  const fechar = () => {
    try {
      localStorage.setItem(chave(ligaId, perfilId), '1')
    } catch {
      // navegador sem armazenamento: so fecha
    }
    setAberta(false)
  }
  return (
    <Modal aberto={aberta} titulo={`Bem-vindo à ${nomeLiga}`} aoFechar={fechar} largura="lg">
      <div className="space-y-4">
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
          <div className="shrink-0">
            <LogoCamisaPesada escala={2} />
          </div>
          <div className="space-y-3 font-texto text-[16px] leading-relaxed">
            <p className="titulo-pixel text-[30px] leading-none text-ouro">Parabéns, professor {apelido}!</p>
            {copa ? (
              <p>
                O seu clube foi convidado para a <strong>Copa Relâmpago</strong>: poucos jogos, nenhuma segunda chance. Quem perder no
                mata-mata volta para casa.
              </p>
            ) : (
              <p>
                Depois de anos de várzea, o seu clube <strong>conquistou o direito de começar na Série C</strong> do Brasileirão. Pouca grana,
                estádio de madeira e uma torcida que ainda nem sabe o seu nome.
              </p>
            )}
            <p>
              Lá em cima estão os gigantes de verdade, geridos pela IA, e os seus amigos querendo a mesma coisa que você. A{' '}
              <strong>glória</strong> está ao alcance de quem souber o que fazer: contratar bem, cuidar do caixa, acertar a tática e não tremer
              nos pênaltis.
            </p>
          </div>
        </div>
        <ol className="grid gap-2 sm:grid-cols-2">
          {(copa ? PASSOS_COPA : PASSOS).map(({ icone: Icone, titulo, texto }, i) => (
            <li key={titulo} className="flex items-start gap-3 border-4 border-sombra bg-noite-2 p-2">
              <span className="titulo-pixel flex h-9 w-9 shrink-0 items-center justify-center bg-ouro-vivo text-[22px] text-sombra">{i + 1}</span>
              <span>
                <span className="flex items-center gap-1 font-texto text-[15px] font-extrabold">
                  <Icone size={14} strokeWidth={3} aria-hidden /> {titulo}
                </span>
                <span className="block font-texto text-[13px] text-apagado">{texto}</span>
              </span>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 font-texto text-[14px] italic">
            <RetratoTutor escala={1} /> "A camisa pesa, meu filho. Honre ela." — Eurico Melamba
          </p>
          <button type="button" className="botao-pixel verde grande" onClick={fechar}>
            Vamos nessa!
          </button>
        </div>
      </div>
    </Modal>
  )
}
