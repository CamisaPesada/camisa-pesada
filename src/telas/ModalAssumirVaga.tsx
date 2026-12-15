// Modal para o tecnico assumir uma vaga [Clube IA] do lobby, com visual provisorio ao vivo.
import { Dices, Flag } from 'lucide-react'
import { useMemo, useState } from 'react'
import { CamisaPixel } from '../componentes/CamisaPixel'
import { EscudoPixel } from '../componentes/EscudoPixel'
import { Modal } from '../componentes/Modal'
import { useJogo } from '../contexto/useJogo'
import { gerarIdentidadeProvisoria, gerarSigla } from '../lib/clubesIA'
import { semAcentos } from '../lib/formatacao'
import { UF_POR_SIGLA, UFS, cidadesDaUf } from '../lib/geografia'
import { criarRng, hashSeed } from '../lib/prng'
import { som } from '../lib/som'
import type { Clube, LigaResumo } from '../tipos/dominio'

interface Props {
  vaga: Clube | null
  liga: LigaResumo
  clubes: Clube[]
  aoFechar: () => void
  aoAssumir: () => void
}

function siglaSugerida(nome: string, usadas: Set<string>): string {
  const limpo = semAcentos(nome).toUpperCase().replace(/[^A-Z ]/g, '').trim()
  if (limpo.length < 3) return ''
  return gerarSigla(limpo, usadas, criarRng(hashSeed('sigla', limpo)))
}

export function ModalAssumirVaga({ vaga, liga, clubes, aoFechar, aoAssumir }: Props) {
  const { repo, perfil, avisar } = useJogo()
  const siglasUsadas = useMemo(
    () => new Set(clubes.filter((c) => c.id !== vaga?.id).map((c) => c.sigla)),
    [clubes, vaga],
  )
  const [nome, setNome] = useState(() => `${perfil?.apelido ?? 'Meu'} F.C.`.slice(0, 28))
  const [siglaManual, setSiglaManual] = useState<string | null>(null)
  const [uf, setUf] = useState(vaga?.estado ?? 'SP')
  const [cidadeNome, setCidadeNome] = useState(vaga?.cidade ?? UF_POR_SIGLA.SP.capital.nome)
  const [variacao, setVariacao] = useState(0)
  const [enviando, setEnviando] = useState(false)

  const sigla = siglaManual ?? siglaSugerida(nome, siglasUsadas)
  const cidades = cidadesDaUf(uf)
  const cidade = cidades.find((c) => c.nome === cidadeNome) ?? UF_POR_SIGLA[uf].capital
  const identidade = useMemo(
    () => gerarIdentidadeProvisoria(hashSeed(liga.seed, perfil?.id ?? '', variacao), sigla.length === 3 ? sigla : 'XXX'),
    [liga.seed, perfil?.id, variacao, sigla],
  )

  if (!vaga) return null

  const assumir = async () => {
    if (nome.trim().length < 3) return avisar('O nome do clube precisa ter pelo menos 3 letras.', 'erro')
    if (!/^[A-Z]{3}$/.test(sigla)) return avisar('A sigla precisa ter exatamente 3 letras.', 'erro')
    if (siglasUsadas.has(sigla)) return avisar(`A sigla ${sigla} já existe nesta liga.`, 'erro')
    setEnviando(true)
    try {
      await repo.assumirVaga(vaga.id, {
        nome: nome.trim(),
        sigla,
        estado: uf,
        cidade: cidade.nome,
        lat: cidade.lat,
        lng: cidade.lng,
        ...identidade,
      })
      som.fanfarra()
      avisar(`Você assumiu o comando do ${nome.trim()}!`, 'sucesso')
      aoAssumir()
    } catch (erro) {
      avisar(erro instanceof Error ? erro.message : 'Não foi possível assumir a vaga.', 'erro')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Modal
      aberto
      titulo={vaga.realId !== null ? `Entrar no lugar do ${vaga.nome}` : `Assumir Vaga ${vaga.vaga} da Série ${vaga.divisao}`}
      aoFechar={aoFechar}
      largura="lg"
    >
      <div className="grid gap-6 md:grid-cols-[1fr_220px]">
        <div>
          <label className="rotulo-pixel" htmlFor="nome-clube">
            Nome do clube
          </label>
          <input id="nome-clube" className="campo-pixel mb-4" maxLength={28} value={nome} onChange={(e) => setNome(e.target.value)} />

          <label className="rotulo-pixel" htmlFor="sigla-clube">
            Sigla (3 letras)
          </label>
          <input
            id="sigla-clube"
            className="campo-pixel mb-4 uppercase tracking-[0.4em]"
            maxLength={3}
            value={sigla}
            onChange={(e) => setSiglaManual(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3))}
          />

          <div className="mb-4 grid grid-cols-[110px_1fr] gap-3">
            <div>
              <label className="rotulo-pixel" htmlFor="uf-clube">
                Estado
              </label>
              <select
                id="uf-clube"
                className="campo-pixel"
                value={uf}
                onChange={(e) => {
                  setUf(e.target.value)
                  setCidadeNome(UF_POR_SIGLA[e.target.value].capital.nome)
                }}
              >
                {UFS.map((u) => (
                  <option key={u.sigla} value={u.sigla}>
                    {u.sigla}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="rotulo-pixel" htmlFor="cidade-clube">
                Cidade-sede
              </label>
              <select id="cidade-clube" className="campo-pixel" value={cidade.nome} onChange={(e) => setCidadeNome(e.target.value)}>
                {cidades.map((c) => (
                  <option key={c.nome} value={c.nome}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p className="font-texto text-[14px] text-apagado">
            Visual provisório sorteado para o seu clube. Na Forja do Clube você vai redesenhar o escudo pixel a pixel,
            criar os uniformes e escolher seu arquétipo de técnico.
          </p>
        </div>

        <div className="caixa-rpg-escura flex flex-col items-center gap-3">
          <EscudoPixel escudo={identidade.escudo} escala={4} titulo="Escudo provisório" />
          <p className="titulo-pixel text-center text-[20px] text-ouro">{sigla || '???'}</p>
          <div className="flex gap-4">
            <div className="text-center">
              <CamisaPixel uniforme={identidade.uniformeTitular} escala={2} titulo="Uniforme titular" />
              <p className="font-texto text-[12px] text-apagado">Titular</p>
            </div>
            <div className="text-center">
              <CamisaPixel uniforme={identidade.uniformeReserva} escala={2} titulo="Uniforme reserva" />
              <p className="font-texto text-[12px] text-apagado">Reserva</p>
            </div>
          </div>
          <button type="button" className="botao-pixel fantasma" onClick={() => setVariacao((v) => v + 1)}>
            <Dices size={14} strokeWidth={3} /> Sortear outro
          </button>
        </div>
      </div>
      <button type="button" className="botao-pixel grande verde mt-6 w-full" onClick={assumir} disabled={enviando}>
        <Flag size={18} strokeWidth={3} /> {enviando ? 'Assinando contrato...' : 'Assumir o Comando'}
      </button>
    </Modal>
  )
}
