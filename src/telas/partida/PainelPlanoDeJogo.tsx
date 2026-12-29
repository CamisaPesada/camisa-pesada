// Plano de jogo: o que o tecnico precisa ver para escolher bem (Prancheta e Prancheta ao vivo).
//   Encaixe: o plano combina com a formacao? (selo Otimo / Bom / Neutro / Ruim, com o porque)
//   Treino: o quanto o time sabe jogar o estilo e a formacao (estilo da casa)
//   Ajuste: ao vivo, o custo de trocar o plano com a bola rolando
// Duelo tatico com neblina: o plano do rival aparece aos poucos, peca por peca.
import { maestriaDoTreino, type Maestria } from '../../lib/rpg'
import { Crown, Dumbbell, Eye, EyeOff, Hourglass } from 'lucide-react'
import { BONUS_ARQUETIPO } from '../../lib/arquetipos'
import { BALANCEAMENTO_MOTOR } from '../../lib/motor/partida'
import { dominioDoPlano, encaixeDoPlano, NOME_NIVEL_ENCAIXE, PECAS_LIDAS, pontosDoTreino, TREINO, type LeituraDoRival, type PecaLida, type TreinoTatico } from '../../lib/motor/planoDeJogo'
import { LISTA_FORMACOES } from '../../lib/prancheta'
import { ESTILOS, lerConfronto, NOME_ESTILO, NOME_FOCO, NOME_LINHA, NOME_MARCACAO, NOME_POSTURA, type Tatica } from '../../lib/motor/tatica'

const COR_NIVEL = {
  otimo: 'border-gramado-escuro bg-gramado-vivo/20 text-gramado-escuro',
  bom: 'border-gramado-escuro text-gramado-escuro',
  neutro: 'border-sombra text-apagado',
  ruim: 'border-perigo-escuro bg-perigo/10 text-perigo-escuro',
} as const

const sinal = (n: number) => (n > 0 ? `+${n.toFixed(1).replace('.', ',')}` : n.toFixed(1).replace('.', ','))

function Barra({ rotulo, valor }: { rotulo: string; valor: number }) {
  const cor = valor >= 70 ? 'bg-gramado-vivo' : valor >= 45 ? 'bg-ouro-vivo' : 'bg-perigo-vivo'
  return (
    <div className="flex items-center gap-2 font-texto text-[13px]">
      <span className="w-28 shrink-0 truncate">{rotulo}</span>
      <span className="h-2.5 flex-1 border-2 border-sombra bg-painel" role="meter" aria-label={`Treino ${rotulo}`} aria-valuenow={valor} aria-valuemin={0} aria-valuemax={100}>
        <span className={`block h-full ${cor}`} style={{ width: `${valor}%` }} />
      </span>
      <b className="w-7 text-right">{valor}</b>
      <SeloMaestria valor={valor} />
    </div>
  )
}

const COR_MAESTRIA: Readonly<Record<Maestria['nivel'], string>> = {
  destreinado: 'border-perigo-escuro bg-perigo-vivo text-white',
  aprendiz: 'border-sombra bg-painel',
  treinado: 'border-ouro-escuro bg-ouro-vivo text-sombra',
  mestre: 'border-gramado-escuro bg-gramado-vivo text-sombra',
  lenda: 'border-sombra bg-celeste-vivo text-sombra',
}

/** Nivel de maestria do treino, como o rank de uma habilidade de RPG (so o nome da barra). */
function SeloMaestria({ valor }: { valor: number }) {
  const m = maestriaDoTreino(valor)
  return (
    <span
      className={`w-[5.5rem] shrink-0 rounded border-2 px-1 text-center text-[11px] font-extrabold ${COR_MAESTRIA[m.nivel]}`}
      title={m.proximo === null ? 'Nível máximo de treino.' : `Faltam ${m.proximo} pontos para o próximo nível.`}
    >
      {m.nivel === 'lenda' && <Crown size={10} strokeWidth={3} className="mr-0.5 inline" aria-hidden />}
      {m.nome}
    </span>
  )
}

interface Props {
  tatica: Tatica
  /** Treino do clube (null = sem historico: tudo em 50). */
  treino: TreinoTatico | null
  /** Ao vivo: o time ainda se reorganiza depois de uma troca. */
  ajuste?: { pontos: number; ate: number } | null
  aoVivo?: boolean
  /** Prancheta da Sede: o plano mostrado e o A (o que o time treina). */
  ehPlanoA?: boolean
  /** O Estrategista treina o Plano A 2x mais rapido. */
  estrategista?: boolean
}

/** Regra do estilo da casa em numeros (auditoria INV-04), a mesma de treinarNaRodada. */
function textoDoTreino(estrategista: boolean): string {
  const ganho = TREINO.ganho * (estrategista ? BONUS_ARQUETIPO.ritmoEntrosamento : 1)
  const no = (v: number) => sinal(((v - 50) / 10) * TREINO.pontosPorDez)
  return `O Plano A treina a cada rodada: estilo e formação +${ganho}${estrategista ? ' (você é Estrategista)' : ''}; o resto cai ${TREINO.perda}. ${TREINO.teto} = ${no(TREINO.teto)} em tudo; ${TREINO.piso} = ${no(TREINO.piso)}.`
}

/** Selo do Plano A na Prancheta da Sede (pedido do dono em 2026-12-28: "nao encontro onde treinar"): sempre
 *  aberto, diz que este plano e o treinado e como fica depois da proxima rodada. */
function SeloDoTreino({ tatica, treino, estrategista }: { tatica: Tatica; treino: TreinoTatico | null; estrategista: boolean }) {
  const ganho = TREINO.ganho * (estrategista ? BONUS_ARQUETIPO.ritmoEntrosamento : 1)
  const estilo = treino?.estilos[tatica.estilo] ?? 50
  const formacao = treino?.formacoes[tatica.formacao] ?? 50
  const depois = (v: number) => Math.min(TREINO.teto, v + ganho)
  return (
    <div className="space-y-1 border-2 border-ouro-escuro bg-ouro/25 p-2 font-texto text-[13px]" data-teste="selo-treino">
      <p className="flex items-center gap-1.5 font-extrabold">
        <Dumbbell size={16} strokeWidth={2.5} /> Este é o plano que o time treina
      </p>
      <p>
        A cada rodada, {NOME_ESTILO[tatica.estilo]} e o {tatica.formacao} sobem +{ganho}
        {estrategista ? ' (Estrategista)' : ''}; os outros estilos e formações caem {TREINO.perda}. Para treinar outro estilo ou formação, troque aqui no Plano A e salve.
      </p>
      <p className="text-[12px]">
        Depois da próxima rodada: {NOME_ESTILO[tatica.estilo]} {estilo} → <b>{depois(estilo)}</b> • {tatica.formacao} {formacao} → <b>{depois(formacao)}</b>
      </p>
    </div>
  )
}

export function PainelPlanoDeJogo({ tatica, treino, ajuste, aoVivo, ehPlanoA, estrategista = false }: Props) {
  const enc = encaixeDoPlano(tatica)
  const ptsTreino = pontosDoTreino(treino, tatica)
  const total = enc.pontos + ptsTreino - (ajuste?.pontos ?? 0)
  const C = BALANCEAMENTO_MOTOR.trocaDePlano
  return (
    <section className="caixa-papel space-y-2 p-3" aria-label="Plano de jogo">
      <h3 className="titulo-pixel !text-[20px] !text-tinta">
        Plano de jogo{' '}
        <span className={total > 0 ? 'text-gramado-escuro' : total < 0 ? 'text-perigo-escuro' : 'text-apagado'} title="Pontos somados em todos os atributos do time">
          {sinal(total)}
        </span>
      </h3>
      {ehPlanoA === true && <SeloDoTreino tatica={tatica} treino={treino} estrategista={estrategista} />}
      <div className="flex flex-wrap items-center gap-2 font-texto text-[13px]">
        <span className={`border-2 px-1.5 py-0.5 font-extrabold ${COR_NIVEL[enc.nivel]}`}>
          Encaixe {NOME_NIVEL_ENCAIXE[enc.nivel]} {enc.pontos !== 0 && `(${enc.pontos > 0 ? '+' : ''}${enc.pontos})`}
        </span>
        <span className="text-apagado">no {tatica.formacao}</span>
      </div>
      <ul className="space-y-0.5 font-texto text-[13px]">
        {enc.combina.map((c) => (
          <li key={c}>✔ {c} combina com o {tatica.formacao}</li>
        ))}
        {enc.naoCombina.map((c) => (
          <li key={c} className="font-bold text-perigo-escuro">
            ⚠ {c} não combina com o {tatica.formacao}
          </li>
        ))}
      </ul>
      <p className="font-texto text-[12px] text-apagado">{enc.porque}</p>

      <div className="space-y-1 border-t-2 border-sombra pt-2">
        <p className="font-texto text-[13px] font-extrabold">
          Seu time sabe jogar isso? <span className={ptsTreino > 0 ? 'text-gramado-escuro' : ptsTreino < 0 ? 'text-perigo-escuro' : 'text-apagado'}>{sinal(ptsTreino)}</span>
        </p>
        {treino ? (
          <>
            <Barra rotulo={NOME_ESTILO[tatica.estilo]} valor={treino.estilos[tatica.estilo]} />
            <Barra rotulo={`Formação ${tatica.formacao}`} valor={treino.formacoes[tatica.formacao]} />
            <p className="font-texto text-[12px] text-apagado">
              Domínio {dominioDoPlano(treino, tatica)}/100. {textoDoTreino(estrategista)}
            </p>
            <details className="font-texto text-[12px]">
              <summary className="cursor-pointer font-extrabold">Treino de todos os estilos e formações</summary>
              <div className="mt-1 space-y-0.5">
                {ESTILOS.map((e) => (
                  <Barra key={e} rotulo={NOME_ESTILO[e]} valor={treino.estilos[e]} />
                ))}
                {LISTA_FORMACOES.map((f) => (
                  <Barra key={f} rotulo={`Formação ${f}`} valor={treino.formacoes[f]} />
                ))}
              </div>
            </details>
          </>
        ) : (
          <p className="font-texto text-[12px] text-apagado">Sem histórico de treino ainda: tudo em 50. {textoDoTreino(estrategista)}</p>
        )}
        {ehPlanoA === false && <p className="font-texto text-[12px] text-ouro">Só o Plano A é treinado. Os Planos B e C usam o que o time já sabe.</p>}
      </div>

      {aoVivo && (
        <div className="border-t-2 border-sombra pt-2 font-texto text-[13px]">
          {ajuste ? (
            <p className="flex items-start gap-1 font-bold text-perigo-escuro" role="status">
              <Hourglass size={14} className="mt-0.5 shrink-0" /> Time se ajustando ao plano novo: −{String(ajuste.pontos).replace('.', ',')} em tudo até os {ajuste.ate}'.
            </p>
          ) : (
            <p className="flex items-start gap-1 text-apagado">
              <Hourglass size={14} className="mt-0.5 shrink-0" /> Trocar estilo, linha, marcação, foco ou formação com a bola rolando deixa o time −{C.pontos} em tudo por {C.minutos} minutos (no intervalo é de graça). Postura e cartas são de graça.
            </p>
          )}
        </div>
      )}
    </section>
  )
}

const NOME_PECA: Readonly<Record<PecaLida, string>> = { estilo: 'Estilo', linha: 'Linha', marcacao: 'Marcação', foco: 'Foco' }
function nomeDoValor(p: PecaLida, v: string) {
  if (p === 'estilo') return NOME_ESTILO[v as keyof typeof NOME_ESTILO]
  if (p === 'linha') return NOME_LINHA[v as keyof typeof NOME_LINHA]
  if (p === 'marcacao') return NOME_MARCACAO[v as keyof typeof NOME_MARCACAO]
  return NOME_FOCO[v as keyof typeof NOME_FOCO]
}

/** Duelo tatico com o que o auxiliar ja leu do rival (pecas ocultas nao entram no saldo). */
export function DueloComNeblina({ tatica, rival, leitura }: { tatica: Tatica; rival: Tatica; leitura: LeituraDoRival }) {
  const ocultas = PECAS_LIDAS.filter((p) => leitura.pecas[p].nivel === 'oculto')
  const duelo = lerConfronto(tatica, rival, ocultas)
  const tudoLido = PECAS_LIDAS.every((p) => leitura.pecas[p].nivel === 'certeza')
  return (
    <section className="caixa-papel p-3" aria-label="Duelo tático ao vivo">
      <h3 className="titulo-pixel !text-[20px] !text-tinta">
        Duelo tático{' '}
        <span className={duelo.saldo > 0 ? 'text-gramado-escuro' : duelo.saldo < 0 ? 'text-perigo-escuro' : 'text-apagado'}>{duelo.saldo > 0 ? `+${duelo.saldo}` : duelo.saldo}</span>
      </h3>
      <p className="font-texto text-[13px]">
        Rival: <b>{leitura.formacao}</b>, <b>{NOME_POSTURA[leitura.postura]}</b> <span className="text-apagado">(dá para ver em campo)</span>
      </p>
      <ul className="mt-1 grid gap-0.5 font-texto text-[13px] sm:grid-cols-2" aria-label="O que o auxiliar leu do plano rival">
        {PECAS_LIDAS.map((p) => {
          const l = leitura.pecas[p]
          return (
            <li key={p} className="flex items-center gap-1">
              {l.nivel === 'oculto' ? <EyeOff size={13} className="shrink-0 text-apagado" /> : <Eye size={13} className={`shrink-0 ${l.nivel === 'certeza' ? 'text-gramado-escuro' : 'text-ouro'}`} />}
              <span className="text-apagado">{NOME_PECA[p]}:</span>
              {l.nivel === 'oculto' && <span className="text-apagado">? (palpite em ~{l.faltam}')</span>}
              {l.nivel === 'palpite' && (
                <span>
                  parece <b>{nomeDoValor(p, l.valor ?? '')}</b> <span className="text-apagado">(confirma em ~{l.faltam}')</span>
                </span>
              )}
              {l.nivel === 'certeza' && <b>{nomeDoValor(p, l.valor ?? '')}</b>}
            </li>
          )
        })}
      </ul>
      <ul className="mt-1 space-y-0.5 font-texto text-[13px]">
        {duelo.fortes.map((f) => (
          <li key={f}>✔ {f}</li>
        ))}
        {duelo.riscos.map((r) => (
          <li key={r} className="font-bold text-perigo-escuro">
            ⚠ {r}
          </li>
        ))}
        {duelo.fortes.length + duelo.riscos.length === 0 && <li>{tudoLido ? 'Nenhum counter em jogo: vence quem tiver os melhores jogadores.' : 'Nada certo ainda: o auxiliar está lendo o plano deles.'}</li>}
      </ul>
      <p className="mt-1 font-texto text-[12px] text-apagado">O auxiliar lê o plano do rival observando o jogo; quando eles mudam algo, a leitura daquela peça recomeça. O mesmo vale para eles sobre você.</p>
    </section>
  )
}
