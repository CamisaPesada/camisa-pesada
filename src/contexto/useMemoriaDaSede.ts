// Memoria da Sede no navegador: a foto do clube (para o "Fim da rodada" e o "Subiu de nivel"), as
// conquistas do tecnico e as explicacoes que encolhem para o veterano. So enfeite: nada vai ao banco.
import { useEffect, useMemo, useState } from 'react'
import { gravarNoNavegador, lerDoNavegador, lerLista, registrarVisita, VEZES_PARA_VETERANO } from '../lib/memoriaDaTela'
import { evolucaoDaVirada, fotografar, juntarConquistas, lerFoto, resumoDaRodada, type FotoDoClube } from '../lib/rpg'
import type { Clube, Jogador, LigaResumo, Partida } from '../tipos/dominio'

const chaveFoto = (ligaId: string, clubeId: string) => `camisapesada_foto_${ligaId}_${clubeId}`

/**
 * Compara o clube de agora com a ultima foto guardada. Primeira visita: guarda a foto e nao mostra nada.
 * A foto nova so e guardada quando o tecnico fecha o resumo (assim um F5 nao some com ele).
 */
export function useFotoDaSede(liga: LigaResumo, clube: Clube, elenco: readonly Jogador[], partidas: readonly Partida[], posicao: number | null) {
  const chave = chaveFoto(liga.id, clube.id)
  const [lida, setLida] = useState<{ chave: string; foto: FotoDoClube | null }>(() => ({ chave, foto: lerFoto(lerDoNavegador(chave)) }))
  // Sem foto em memoria, le de novo do navegador: a 1a visita grava no efeito abaixo e a proxima
  // mudanca (rodada que fechou com a tela aberta) ja compara com ela
  const foto = (lida.chave === chave ? lida.foto : null) ?? lerFoto(lerDoNavegador(chave))
  // Sem os jogos carregados a foto sairia sem os jogos ja vistos e o proximo resumo repetiria a temporada
  const pronto = (liga.status === 'temporada' || liga.status === 'entre_temporadas') && partidas.some((p) => p.temporada === liga.temporadaAtual)
  const agora = useMemo(() => (pronto ? fotografar(liga, clube, elenco, partidas, posicao) : null), [pronto, liga, clube, elenco, partidas, posicao])

  useEffect(() => {
    if (agora && !foto) gravarNoNavegador(chave, JSON.stringify(agora))
  }, [agora, foto, chave])

  const resumo = useMemo(() => (agora ? resumoDaRodada(foto, agora, clube.id, partidas) : null), [agora, foto, clube.id, partidas])
  const evolucao = useMemo(() => (agora ? evolucaoDaVirada(foto, liga.temporadaAtual, elenco) : null), [agora, foto, liga.temporadaAtual, elenco])
  const guardar = () => {
    if (!agora) return
    gravarNoNavegador(chave, JSON.stringify(agora))
    setLida({ chave, foto: agora })
  }
  return { resumo, evolucao, guardar }
}

/** Conquistas: as calculadas agora somadas as guardadas (uma vez ganha, fica). */
export function useConquistas(ligaId: string, clubeId: string, calculadas: readonly string[]): string[] {
  const chave = `camisapesada_conquistas_${ligaId}_${clubeId}`
  const todas = useMemo(() => juntarConquistas(lerLista(lerDoNavegador(chave)), calculadas), [chave, calculadas])
  useEffect(() => {
    if (todas.length) gravarNoNavegador(chave, JSON.stringify(todas))
  }, [chave, todas])
  return todas
}

/**
 * Veterano: ja viu esta explicacao em VEZES_PARA_VETERANO visitas diferentes (id = o jogo ou a liga).
 * Decidido uma vez ao montar a tela, para o texto nao sumir na frente do tecnico.
 */
export function useVeterano(chave: string, id: string): boolean {
  const [veterano] = useState(() => {
    const { antes, lista } = registrarVisita(lerDoNavegador(`camisapesada_veterano_${chave}`), id)
    gravarNoNavegador(`camisapesada_veterano_${chave}`, lista)
    return antes >= VEZES_PARA_VETERANO
  })
  return veterano
}
