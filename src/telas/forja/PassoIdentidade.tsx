// Passo 1 da Forja: nome, sigla, cidade, fundacao, lema e nome do estadio.
// A sigla ja aparece na faixa do escudo da previa enquanto o usuario digita.
import { cidadesDoEstado } from '../../lib/cidades'
import { siglaSugerida, type RascunhoForja } from '../../lib/forja'
import { UFS } from '../../lib/geografia'
import { LIMITES_IDENTIDADE } from '../../lib/identidadeClube'
import type { Clube } from '../../tipos/dominio'

interface Props {
  r: RascunhoForja
  atualizar: (parcial: Partial<RascunhoForja>) => void
  siglasUsadas: Set<string>
  /** Campeonato rolando: a cidade fica fixa (mapa, viagens e cenario do estadio). */
  cidadeFixa: boolean
  /** Clube real que sai da liga quando o tecnico assina (null se ja e o clube dele). */
  clubeQueSai: Clube | null
  anoAtual: number
}

const L = LIMITES_IDENTIDADE

export function PassoIdentidade({ r, atualizar, siglasUsadas, cidadeFixa, clubeQueSai, anoAtual }: Props) {
  const cidades = cidadesDoEstado(r.estado)

  const mudarNome = (nome: string) => {
    // Enquanto a sigla for a sugerida (ou vazia), ela acompanha o nome
    const seguia = r.sigla === '' || r.sigla === siglaSugerida(r.nome, siglasUsadas)
    atualizar(seguia ? { nome, sigla: siglaSugerida(nome, siglasUsadas) } : { nome })
  }

  return (
    <div className="space-y-4">
      {clubeQueSai && (
        <p className="border-4 border-sombra bg-ouro-vivo p-3 font-texto text-[14px] font-bold text-sombra">
          Seu clube entra no lugar do {clubeQueSai.nome}, que sai da {clubeQueSai.divisao === 'C' ? 'Série C' : 'copa'}. Os jogadores dele vão para o Leilão.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
        <div>
          <label className="rotulo-pixel" htmlFor="forja-nome">
            Nome do clube
          </label>
          <input id="forja-nome" className="campo-pixel" maxLength={L.nomeMax} value={r.nome} onChange={(e) => mudarNome(e.target.value)} />
        </div>
        <div>
          <label className="rotulo-pixel" htmlFor="forja-sigla">
            Sigla (3 letras)
          </label>
          <input
            id="forja-sigla"
            className="campo-pixel uppercase tracking-[0.4em]"
            maxLength={3}
            value={r.sigla}
            onChange={(e) => atualizar({ sigla: e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3) })}
          />
        </div>
      </div>

      <div className="grid grid-cols-[110px_1fr] gap-3">
        <div>
          <label className="rotulo-pixel" htmlFor="forja-uf">
            Estado
          </label>
          <select
            id="forja-uf"
            className="campo-pixel"
            value={r.estado}
            disabled={cidadeFixa}
            onChange={(e) => atualizar({ estado: e.target.value, cidade: cidadesDoEstado(e.target.value)[0]?.nome ?? '' })}
          >
            {UFS.map((u) => (
              <option key={u.sigla} value={u.sigla}>
                {u.sigla}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="rotulo-pixel" htmlFor="forja-cidade">
            Cidade-sede
          </label>
          <select id="forja-cidade" className="campo-pixel" value={r.cidade} disabled={cidadeFixa} onChange={(e) => atualizar({ cidade: e.target.value })}>
            {cidades.map((c) => (
              <option key={c.nome} value={c.nome}>
                {c.nome}
                {c.capital ? ' (capital)' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>
      <p className="-mt-2 font-texto text-[13px] text-apagado">
        {cidadeFixa
          ? 'Com o campeonato rolando a cidade fica fixa.'
          : 'A cidade define a região do seu estádio, o lugar no Mapa do Brasil e as viagens.'}
      </p>

      <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
        <div>
          <label className="rotulo-pixel" htmlFor="forja-fundacao">
            Fundação
          </label>
          <input
            id="forja-fundacao"
            className="campo-pixel"
            type="number"
            inputMode="numeric"
            min={L.fundacaoMin}
            max={anoAtual}
            value={r.fundacao || ''}
            onChange={(e) => atualizar({ fundacao: Number.parseInt(e.target.value, 10) || 0 })}
          />
        </div>
        <div>
          <label className="rotulo-pixel" htmlFor="forja-lema">
            Lema (opcional)
          </label>
          <input
            id="forja-lema"
            className="campo-pixel"
            maxLength={L.lemaMax}
            placeholder="Ex.: Raça até o apito final"
            value={r.lema}
            onChange={(e) => atualizar({ lema: e.target.value })}
          />
        </div>
      </div>

      <div>
        <label className="rotulo-pixel" htmlFor="forja-estadio">
          Nome do estádio
        </label>
        <input
          id="forja-estadio"
          className="campo-pixel"
          maxLength={L.estadioMax}
          placeholder="Ex.: Estádio do Povo"
          value={r.nomeEstadio}
          onChange={(e) => atualizar({ nomeEstadio: e.target.value })}
        />
        <p className="mt-1 font-texto text-[13px] text-apagado">Todo estádio começa como um alçapão de 4.000 lugares. O nome é seu para sempre.</p>
      </div>
    </div>
  )
}
