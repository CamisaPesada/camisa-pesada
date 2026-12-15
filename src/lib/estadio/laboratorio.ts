// Laboratorio do Estadio (so na Previa de teste e no Modo Local): troca regiao, niveis, obra e clima
// para conferir todos os desenhos. Nada aqui e salvo no banco.
import type { NivelEstadio } from '../../tipos/dominio'
import type { Regiao } from './cenario'
import type { Clima } from './clima'
import type { SetorEstadio } from './comum'

export interface ConfigLaboratorio {
  regiao: Regiao
  niveis: NivelEstadio
  obra: SetorEstadio | null
  clima: Clima
}

export function configInicialLaboratorio(regiao: Regiao, niveis: NivelEstadio): ConfigLaboratorio {
  return { regiao, niveis: { ...niveis }, obra: null, clima: { tempo: 'sol', horario: 'dia' } }
}
