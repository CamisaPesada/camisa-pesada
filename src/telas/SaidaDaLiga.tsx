// Fim da pagina do Lobby: o amigo sai da liga (no lobby) e o criador apaga a liga (digitando o
// codigo). Regras em lib/saidaLiga.ts, iguais as do banco (sair_da_liga e apagar_liga).
import { DoorOpen, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Modal } from '../componentes/Modal'
import { useJogo } from '../contexto/useJogo'
import { navegar } from '../lib/rota'
import { codigoConfere, saidaDaLiga } from '../lib/saidaLiga'
import { som } from '../lib/som'
import type { Clube, LigaResumo } from '../tipos/dominio'

export function SaidaDaLiga({ liga, clubes }: { liga: LigaResumo; clubes: readonly Clube[] }) {
  const { repo, perfil, avisar } = useJogo()
  const [aberto, setAberto] = useState(false)
  const [codigo, setCodigo] = useState('')
  const [enviando, setEnviando] = useState(false)
  const saida = perfil ? saidaDaLiga(liga, clubes, perfil.id) : null
  if (!saida) return null

  const apagar = saida.acao === 'apagar'
  const meuClube = clubes.find((c) => c.donoId === perfil?.id) ?? null
  const fechar = () => {
    setAberto(false)
    setCodigo('')
  }
  const confirmar = async () => {
    setEnviando(true)
    try {
      if (apagar) await repo.apagarLiga(liga.id, codigo)
      else await repo.sairDaLiga(liga.id)
      som.confirmar()
      avisar(apagar ? `A liga ${liga.nome} foi apagada.` : `Você saiu da liga ${liga.nome}.`, 'sucesso')
      navegar({ tela: 'entrada' })
    } catch (e) {
      som.erro()
      avisar(e instanceof Error ? e.message : 'Não foi possível concluir.', 'erro')
      setEnviando(false)
    }
  }

  return (
    <section className="mt-6 flex flex-wrap items-center justify-between gap-3 border-4 border-dashed border-borda p-3" aria-label="Sair da liga">
      <p className="font-texto text-[14px] text-apagado">
        {saida.bloqueio ??
          (apagar
            ? 'Liga de teste ou que não vai mais rolar? Você criou esta liga e pode apagá-la.'
            : 'Mudou de ideia? Enquanto a liga não começa, você pode sair e liberar a vaga.')}
      </p>
      <button
        type="button"
        className="botao-pixel fantasma"
        disabled={saida.bloqueio !== null}
        onClick={() => {
          som.clique()
          setAberto(true)
        }}
      >
        {apagar ? <Trash2 size={14} strokeWidth={3} /> : <DoorOpen size={14} strokeWidth={3} />}
        {apagar ? 'Apagar liga' : 'Sair da liga'}
      </button>

      <Modal aberto={aberto} titulo={apagar ? 'Apagar a liga?' : 'Sair da liga?'} aoFechar={fechar}>
        {apagar ? (
          <>
            <p className="mb-3 font-texto text-[15px]">
              A liga <strong>{liga.nome}</strong> some para todo mundo: clubes, escudos, jogadores e tudo o que foi feito nela.{' '}
              <strong className="text-perigo">Não tem volta.</strong>
            </p>
            <label className="rotulo-pixel" htmlFor="apagar-codigo">
              Para confirmar, digite o código da liga: {liga.codigo}
            </label>
            <input
              id="apagar-codigo"
              className="campo-pixel mb-4 w-full uppercase"
              autoComplete="off"
              maxLength={6}
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
            />
          </>
        ) : (
          <p className="mb-4 font-texto text-[15px]">
            {meuClube ? (
              <>
                O <strong>{meuClube.nome}</strong> volta a ser um clube da IA e a vaga fica livre para outro amigo. O escudo e os uniformes
                que você criou ficam com o clube.
              </>
            ) : null}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="botao-pixel fantasma" onClick={fechar}>
            Cancelar
          </button>
          <button
            type="button"
            className="botao-pixel vermelho"
            disabled={enviando || (apagar && !codigoConfere(liga, codigo))}
            onClick={() => void confirmar()}
          >
            {apagar ? <Trash2 size={14} strokeWidth={3} /> : <DoorOpen size={14} strokeWidth={3} />}
            {apagar ? 'Apagar para sempre' : 'Sair da liga'}
          </button>
        </div>
      </Modal>
    </section>
  )
}
