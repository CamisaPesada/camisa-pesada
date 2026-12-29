// Passos 1 e 2 do passo a passo do jogo (pedido do dono em 2026-12-29): a escalacao (forca do time titular
// contra o rival, cansados com o "Poupar cansados" sempre a mostra, DM e cartoes) e o plano de jogo (o
// Plano A que comeca, o treino dele e o que o Auxiliar faz). Le e salva a mesma Prancheta da tela Prancheta.
import { BatteryLow, ClipboardList, Cross, ShieldAlert, Swords, UserCog } from 'lucide-react'
import type { EscalacaoNaTela } from '../../contexto/useEscalacaoDoJogo'
import { nomeCurto } from '../../lib/campinho'
import { DISPONIVEIS_PARA_JOGAR, perfilDoElenco } from '../../lib/motor/amistoso'
import { ENERGIA_PARA_POUPAR } from '../../lib/motor/escalacao'
import { lerPlano, NOME_ESTILO, NOME_FOCO, NOME_LINHA, NOME_MARCACAO, NOME_POSTURA } from '../../lib/motor/tatica'
import { lerTreino, pontosDoTreino } from '../../lib/motor/planoDeJogo'
import { navegar } from '../../lib/rota'
import { som } from '../../lib/som'
import type { Clube } from '../../tipos/dominio'

function BarraDeForca({ sigla, valor, maximo, minha }: { sigla: string; valor: number; maximo: number; minha: boolean }) {
  return (
    <div className="flex items-center gap-2 font-texto text-[13px]">
      <span className="w-10 shrink-0 font-extrabold">{sigla}</span>
      <span className="relative h-4 flex-1 border-2 border-sombra bg-painel" aria-hidden>
        <span className={`absolute inset-y-0 left-0 ${minha ? 'bg-gramado-vivo' : 'bg-perigo'}`} style={{ width: `${Math.max(4, Math.min(100, (valor / maximo) * 100))}%` }} />
      </span>
      <span className="titulo-pixel w-8 text-right text-[20px]">{valor}</span>
    </div>
  )
}

/** Passo 1: escalacao. */
export function PassoEscalacao({ e, clube, rival, ligaId, travado }: { e: EscalacaoNaTela | null; clube: Clube; rival: Clube; ligaId: string; travado: boolean }) {
  if (!e) return <p className="font-texto text-[13px] text-apagado">Abrindo a escalação...</p>
  const maximo = Math.max(e.minhaForca, e.forcaRival ?? 0, 1)
  const saldo = e.forcaRival === null ? null : e.minhaForca - e.forcaRival
  const podePoupar = !!e.poupar && e.poupar.trocas.length > 0 && !travado && !e.travada
  return (
    <div className="space-y-3">
      <div className="space-y-1" aria-label="Força do time titular">
        <p className="flex items-center gap-1 font-texto text-[13px] font-extrabold">
          <Swords size={14} aria-hidden /> Força do time titular (média dos 11 na vaga)
        </p>
        <BarraDeForca sigla={clube.sigla} valor={e.minhaForca} maximo={maximo} minha />
        {e.forcaRival !== null && <BarraDeForca sigla={rival.sigla} valor={e.forcaRival} maximo={maximo} minha={false} />}
        {saldo !== null && (
          <p className="font-texto text-[12px] text-apagado">
            {saldo > 0 ? `Seu time titular é ${saldo} mais forte.` : saldo < 0 ? `O ${rival.sigla} é ${-saldo} mais forte no papel: o plano e as escolhas pesam.` : 'Times iguais no papel.'} A do {rival.sigla} é uma estimativa (a Prancheta dele é segredo até o apito).
          </p>
        )}
      </div>

      <ul className="grid grid-cols-2 gap-1 sm:grid-cols-3" aria-label="Titulares">
        {e.titulares.map((j) => (
          <li key={j.id} className={`flex items-center gap-1 border-2 px-1 py-0.5 font-texto text-[12px] ${j.energia < ENERGIA_PARA_POUPAR ? 'border-ouro bg-ouro/10' : 'border-sombra/40'}`}>
            <span className="w-8 shrink-0 font-extrabold">{j.posicao}</span>
            <span className="min-w-0 flex-1 truncate">{nomeCurto(j.nome)}</span>
            <span className={`shrink-0 ${j.energia < ENERGIA_PARA_POUPAR ? 'font-extrabold text-ouro' : 'text-apagado'}`}>{Math.round(j.energia)}%</span>
          </li>
        ))}
      </ul>

      <div className={`flex flex-wrap items-center gap-2 border-2 px-2 py-1.5 font-texto text-[13px] ${e.cansados.length > 0 ? 'border-ouro bg-ouro/10' : 'border-sombra/40'}`} role="status">
        <BatteryLow size={16} className={`shrink-0 ${e.cansados.length > 0 ? 'text-ouro' : ''}`} aria-hidden />
        <span className="min-w-0 flex-1">
          {e.cansados.length === 0
            ? `Ninguém cansado agora (abaixo de ${ENERGIA_PARA_POUPAR} de energia).`
            : `${e.cansados.length === 1 ? '1 titular cansado' : `${e.cansados.length} titulares cansados`}${e.poupar && e.poupar.trocas.length === 0 ? ': sem reserva descansado na mesma posição.' : '.'}`}
        </span>
        <button
          type="button"
          className={`botao-pixel !px-2 !py-1 !text-[13px] ${podePoupar ? '' : 'fantasma'}`}
          disabled={!podePoupar}
          title={e.poupar?.trocas.map((t) => `${nomeCurto(t.sai.nome)} sai, ${nomeCurto(t.entra.nome)} entra`).join(' · ')}
          onClick={() => {
            if (!e.poupar) return
            som.clique()
            e.salvar({ ...e.prancheta, titulares: [...(e.poupar.prancheta.titulares ?? [])] })
          }}
        >
          Poupar cansados{e.poupar && e.poupar.trocas.length > 0 ? ` (${e.poupar.trocas.length})` : ''}
        </button>
      </div>

      {e.fora.length > 0 && (
        <ul className="space-y-1 font-texto text-[12px]" aria-label="DM e cartões">
          {e.fora.map((f) => (
            <li key={f.id} className={`flex items-center gap-1.5 border-2 px-1 py-0.5 ${f.fora ? 'border-perigo bg-perigo/10' : 'border-sombra/40'}`}>
              <Cross size={12} className={f.fora ? 'text-perigo' : 'text-apagado'} aria-hidden />
              <span className="min-w-0 flex-1 truncate">{f.nome}</span>
              <span className={f.fora ? 'font-extrabold text-perigo-escuro' : 'text-apagado'}>{f.texto}</span>
            </li>
          ))}
        </ul>
      )}
      {e.titularFora && <p className="font-texto text-[12px] font-bold text-perigo-escuro">Um titular da sua Prancheta está fora: a vaga vai para o melhor disponível. Confira na Prancheta.</p>}
      {e.daBase > 0 && (
        <p className="flex items-start gap-1 font-texto text-[12px] text-ouro">
          <ShieldAlert size={14} className="shrink-0" aria-hidden /> {e.daBase} Garoto{e.daBase === 1 ? '' : 's'} da Base completa{e.daBase === 1 ? '' : 'm'} o elenco (menos de {DISPONIVEIS_PARA_JOGAR} disponíveis ou sem goleiro).
        </p>
      )}
      {e.travada && <p className="font-texto text-[12px] font-bold text-perigo-escuro">{e.travada}</p>}
      <button type="button" className="botao-pixel azul !py-1 !text-[13px]" onClick={() => navegar({ tela: 'prancheta', ligaId })}>
        <ClipboardList size={14} strokeWidth={3} /> Mexer na escalação (Prancheta)
      </button>
    </div>
  )
}

/** Passo 2: plano de jogo. */
export function PassoPlano({ e, clube, ligaId }: { e: EscalacaoNaTela | null; clube: Clube; ligaId: string }) {
  if (!e) return <p className="font-texto text-[13px] text-apagado">Abrindo o plano...</p>
  const t = e.prancheta.planos[0]
  const treino = clube.treino ? lerTreino(clube.treino) : null
  const pontos = pontosDoTreino(treino, t)
  const leitura = lerPlano(t, perfilDoElenco(e.titulares))
  const a = e.prancheta.auxiliar
  const chips: Array<[string, string]> = [
    ['Formação', t.formacao],
    ['Postura', NOME_POSTURA[t.postura]],
    ['Estilo', NOME_ESTILO[t.estilo]],
    ['Marcação', NOME_MARCACAO[t.marcacao]],
    ['Linha', NOME_LINHA[t.linha]],
    ['Ataque', NOME_FOCO[t.foco]],
  ]
  return (
    <div className="space-y-3">
      <p className="font-texto text-[13px]">
        O <strong>Plano A</strong> começa o jogo{e.prancheta.auxiliar.trocas.length > 0 ? ' e o Auxiliar troca para o B ou o C pelas regras que você deixou' : ''}.
      </p>
      <dl className="grid grid-cols-2 gap-1 sm:grid-cols-3">
        {chips.map(([n, v]) => (
          <div key={n} className="border-2 border-sombra/40 px-1.5 py-0.5">
            <dt className="font-texto text-[11px] text-apagado">{n}</dt>
            <dd className="font-texto text-[13px] font-extrabold">{v}</dd>
          </div>
        ))}
      </dl>
      {treino && (
        <p className="font-texto text-[12px]">
          Treino deste plano: <strong className={pontos >= 0 ? 'text-gramado' : 'text-perigo-escuro'}>{pontos >= 0 ? '+' : '−'}{String(Math.abs(Math.round(pontos * 10) / 10)).replace('.', ',')} em tudo</strong> (estilo da casa).
        </p>
      )}
      <ul className="space-y-0.5 font-texto text-[13px]">
        {leitura.fortes.slice(0, 2).map((f) => (
          <li key={f}>✔ {f}</li>
        ))}
        {leitura.riscos.slice(0, 2).map((r) => (
          <li key={r} className="font-bold text-perigo-escuro">
            ⚠ {r}
          </li>
        ))}
      </ul>
      <p className="flex items-start gap-1 font-texto text-[12px] text-apagado">
        <UserCog size={14} className="shrink-0" aria-hidden />
        Auxiliar: {a.substituirCansados ? `troca quem cair abaixo de ${a.limiteEnergia}% (até ${a.maxSubstituicoes})` : 'não troca cansados sozinho'}
        {a.pouparAmarelados ? ', poupa defensores amarelados' : ''}
        {a.trocas.length > 0 ? `, ${a.trocas.length} regra${a.trocas.length === 1 ? '' : 's'} de troca de plano` : ''}.
      </p>
      <button type="button" className="botao-pixel azul !py-1 !text-[13px]" onClick={() => navegar({ tela: 'prancheta', ligaId })}>
        <ClipboardList size={14} strokeWidth={3} /> Mudar o plano (Prancheta)
      </button>
    </div>
  )
}
