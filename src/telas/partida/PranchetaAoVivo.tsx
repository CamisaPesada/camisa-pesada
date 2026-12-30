import { emOrdemDeCampo } from '../../lib/prancheta'
// Prancheta ao vivo: uma prancheta temporaria, valida so neste jogo (a da Sede nao muda). Abre com o
// jogo pausado: no Campinho o tecnico arrasta jogadores e confirma as mudancas; na Lista clica em dois
// para trocar ou substituir; na Marcacao escolhe a marcacao individual. Formacao, as 5 instrucoes com o
// efeito escrito, a leitura do plano e capitao/batedores valem na hora.
import { ClipboardList, Crosshair, LayoutGrid, List, Play } from 'lucide-react'
import { LinhaDoGasto } from './LinhaDoGasto'
import { useState } from 'react'
import { Modal } from '../../componentes/Modal'
import { perfilDoElenco } from '../../lib/motor/amistoso'
import type { Motor } from '../../lib/motor/partida'
import { lerPlano, type Tatica } from '../../lib/motor/tatica'
import type { Batedores, Comando, JogadorPartida, Lado } from '../../lib/motor/tipos'
import { LISTA_FORMACOES, type Formacao } from '../../lib/prancheta'
import { som } from '../../lib/som'
import { CampinhoAoVivo } from './CampinhoAoVivo'
import { ListaDoElenco, PainelDoJogador, type LinhaElenco } from './ElencoTatico'
import { MarcacaoAoVivo } from './MarcacaoAoVivo'
import { InstrucoesTaticas } from './OpcoesTaticas'
import { DueloComNeblina, PainelPlanoDeJogo } from './PainelPlanoDeJogo'

interface Props {
  motor: Motor
  lado: Lado
  /** Todos os jogadores do jogo (fichas). */
  fichas: ReadonlyMap<string, JogadorPartida>
  comandar: (c: Comando) => string | null
  avisar: (texto: string) => void
  aberta: boolean
  aoFechar: () => void
  /** O tecnico e o Olheiro: ve os tracos na hora. */
  olheiro?: boolean
  /** Copa Relampago: sem virada (a ficha nao fala da evolucao dos jovens). */
  semVirada?: boolean
}

const PAPEIS: ReadonlyArray<[keyof Batedores, string, (j: JogadorPartida) => number, string]> = [
  ['capitao', 'Capitão', (j) => j.ficha.lideranca, 'Liderança'],
  ['penalti', 'Pênaltis', (j) => j.ficha.cobrancaDePenalti, 'Pênalti'],
  ['falta', 'Faltas', (j) => j.ficha.cobrancaDeFalta, 'Falta'],
  ['escanteio', 'Escanteios', (j) => j.ficha.escanteio, 'Escanteio'],
]

type Aba = 'campinho' | 'lista' | 'marcacao'
const ABAS: ReadonlyArray<[Aba, string, typeof List]> = [
  ['campinho', 'Campinho', LayoutGrid],
  ['lista', 'Lista', List],
  ['marcacao', 'Marcação', Crosshair],
]

export function PranchetaAoVivo({ motor, lado, fichas, comandar, avisar, aberta, aoFechar, olheiro = false, semVirada = false }: Props) {
  const [aba, setAba] = useState<Aba>('campinho')
  const [selecionado, setSelecionado] = useState<string | null>(null)
  const [retorno, setRetorno] = useState<{ texto: string; erro: boolean } | null>(null)
  const tatica = motor.tatica(lado)
  const emCampo = emOrdemDeCampo(motor.emCampo(lado).filter((p) => !p.expulso))
  const banco = motor.banco(lado)
  const batedores = motor.batedores(lado)
  const linhasCampo: LinhaElenco[] = emCampo.flatMap((p) => {
    const j = fichas.get(p.id)
    return j ? [{ jogador: j, vaga: p.vaga.posicao, energia: p.energia }] : []
  })
  const linhasBanco: LinhaElenco[] = banco.map((j) => ({ jogador: j, vaga: null, energia: j.energia }))
  const escolhido = [...linhasCampo, ...linhasBanco].find((l) => l.jogador.id === selecionado) ?? null
  const leitura = lerPlano(tatica, perfilDoElenco(linhasCampo.map((l) => l.jogador)))
  // Duelo tatico com neblina: o auxiliar le o plano do rival aos poucos (motor.leituraDoRival)
  const rival = motor.tatica(lado === 0 ? 1 : 0)
  const leituraRival = motor.leituraDoRival(lado)
  const ajuste = motor.ajuste(lado)

  const executar = (c: Comando, ok: string) => {
    const motivo = comandar(c)
    if (motivo) {
      som.erro()
      avisar(motivo)
      setRetorno({ texto: motivo, erro: true })
      return false
    }
    som.confirmar()
    avisar(ok)
    setRetorno({ texto: ok, erro: false })
    return true
  }
  const mudarTatica = (parcial: Partial<Tatica>) => {
    som.clique()
    const antes = motor.ajuste(lado)
    comandar({ tipo: 'tatica', time: lado, tatica: parcial })
    const depois = motor.ajuste(lado)
    // Avisa na hora quando a troca custou ajuste (postura e de graca)
    if (depois && (!antes || depois.pontos !== antes.pontos || depois.ate !== antes.ate)) {
      setRetorno({ texto: `Plano novo: o time se ajusta até os ${depois.ate}' (−${String(depois.pontos).replace('.', ',')} em tudo).`, erro: false })
    }
  }
  const clicar = (id: string) => {
    if (!selecionado || selecionado === id) {
      setSelecionado(selecionado === id ? null : id)
      return
    }
    const aCampo = emCampo.some((p) => p.id === selecionado)
    const bCampo = emCampo.some((p) => p.id === id)
    const nome = (x: string) => fichas.get(x)?.nome ?? ''
    if (aCampo && bCampo) {
      if (executar({ tipo: 'trocar_posicao', time: lado, a: selecionado, b: id }, `${nome(selecionado)} e ${nome(id)} trocaram de posição.`)) setSelecionado(null)
    } else if (aCampo || bCampo) {
      const sai = aCampo ? selecionado : id
      const entra = aCampo ? id : selecionado
      if (executar({ tipo: 'substituir', time: lado, sai, entra }, `Entra ${nome(entra)}, sai ${nome(sai)}.`)) setSelecionado(null)
    } else setSelecionado(id)
  }

  return (
    <Modal aberto={aberta} titulo="Prancheta ao vivo" aoFechar={aoFechar} largura="xl">
      <div className="space-y-3">
        <p className="flex items-start gap-1 font-texto text-[13px] text-apagado">
          <ClipboardList size={14} className="mt-0.5 shrink-0" /> O jogo fica parado enquanto a prancheta está aberta. Tudo vale na hora e só neste jogo: a Prancheta da Sede não muda.
        </p>
        <div className="grid gap-3 lg:grid-cols-[minmax(300px,440px)_1fr]">
          <section className="space-y-2" aria-label="Elenco ao vivo">
            <p className="font-texto text-[13px]">
              Trocas restantes: <b>{motor.substituicoesRestantes(lado)}</b> • paradas: <b>{motor.paradasRestantes(lado)}</b>
            </p>
            <nav className="flex flex-wrap gap-1" role="tablist" aria-label="Visão da prancheta ao vivo">
              {ABAS.map(([id, rotulo, Icone]) => (
                <button key={id} type="button" role="tab" aria-selected={aba === id} className="aba-pixel" onClick={() => setAba(id)}>
                  <Icone size={14} className="mr-1 inline" />
                  {rotulo}
                </button>
              ))}
            </nav>
            {retorno && (
              <p role="status" className={`border-4 px-2 py-1 font-texto text-[13px] font-bold ${retorno.erro ? 'border-perigo-vivo' : 'border-gramado-vivo'}`}>
                {retorno.texto}
              </p>
            )}
            {escolhido && aba !== 'marcacao' && <PainelDoJogador linha={escolhido} olheiro={olheiro} semVirada={semVirada} aoFechar={() => setSelecionado(null)} />}
            {aba === 'campinho' && (
              <CampinhoAoVivo
                motor={motor}
                lado={lado}
                fichas={fichas}
                comandar={comandar}
                aoEscolher={setSelecionado}
                aoConfirmar={(texto, erro) => {
                  avisar(texto)
                  setRetorno({ texto, erro })
                }}
              />
            )}
            {aba === 'lista' && (
              <>
                <p className="font-texto text-[12px] text-apagado">Clique num jogador para ver a ficha. Depois clique em outro: em campo + em campo = trocam de posição; em campo + banco = substituição.</p>
                <ListaDoElenco titulo="Em campo" linhas={linhasCampo} selecionado={selecionado} aoClicar={clicar} comEnergia olheiro={olheiro} />
                <ListaDoElenco titulo="Banco" linhas={linhasBanco} selecionado={selecionado} aoClicar={clicar} comEnergia olheiro={olheiro} />
              </>
            )}
            {aba === 'marcacao' && <MarcacaoAoVivo motor={motor} lado={lado} fichas={fichas} executar={executar} />}
          </section>
          <div className="space-y-3">
            <section className="space-y-3 border-4 border-sombra p-2" aria-label="Instruções ao vivo">
              <label className="flex items-center gap-2 font-texto text-[14px] font-extrabold">
                Formação
                <select className="campo-pixel !w-auto !py-1" value={tatica.formacao} onChange={(e) => mudarTatica({ formacao: e.target.value as Formacao })} aria-label="Formação ao vivo">
                  {LISTA_FORMACOES.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </label>
              <InstrucoesTaticas tatica={tatica} aoMudar={mudarTatica} treino={motor.treino(lado)} />
            </section>
            <PainelPlanoDeJogo tatica={tatica} treino={motor.treino(lado)} ajuste={ajuste} aoVivo />
            <DueloComNeblina tatica={tatica} rival={rival} leitura={leituraRival} />
            <section className="caixa-papel p-3" aria-label="Leitura do plano ao vivo">
              <h3 className="titulo-pixel !text-[20px] !text-tinta">Leitura do plano</h3>
              <ul className="mt-1 space-y-0.5 font-texto text-[13px]">
                <LinhaDoGasto gasto={leitura.energia} />
                {leitura.fortes.map((f) => (
                  <li key={f}>✔ {f}</li>
                ))}
                {leitura.riscos.map((r) => (
                  <li key={r} className="font-bold text-perigo-escuro">
                    ⚠ {r}
                  </li>
                ))}
              </ul>
            </section>
            <section className="grid gap-2 sm:grid-cols-2" aria-label="Capitão e batedores ao vivo">
              {PAPEIS.map(([papel, nome, valor, atributo]) => (
                <label key={papel} className="flex flex-col gap-1 font-texto text-[13px] font-extrabold">
                  {nome}
                  <select
                    className="campo-pixel !py-1"
                    value={batedores[papel] ?? ''}
                    onChange={(e) => executar({ tipo: 'batedores', time: lado, batedores: { [papel]: e.target.value || null } }, `${nome}: ${e.target.value ? (fichas.get(e.target.value)?.nome ?? '') : 'automático'}.`)}
                  >
                    <option value="">Automático (o melhor em campo)</option>
                    {[...linhasCampo]
                      .map((l) => l.jogador)
                      .sort((a, b) => valor(b) - valor(a))
                      .map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.nome} ({atributo} {valor(j)})
                        </option>
                      ))}
                  </select>
                </label>
              ))}
            </section>
          </div>
        </div>
        <div className="flex justify-end">
          <button type="button" className="botao-pixel verde" onClick={aoFechar}>
            <Play size={14} strokeWidth={3} /> Voltar ao jogo
          </button>
        </div>
      </div>
    </Modal>
  )
}
