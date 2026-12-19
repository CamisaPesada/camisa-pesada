// Camisas dos clubes reais: validas pelo Estudio e iguais no TS e na atualizacao do banco (secao 7b).
import { describe, expect, it } from 'vitest'
import { CAMISAS_REAIS, uniformeDoClubeReal } from './bancoDeDados'
import { lerUniforme } from './uniforme'
import sql from '../../supabase_schema.sql?raw'

describe('camisas dos clubes reais', () => {
  it('os 7 clubes pedidos pelo dono, com camisas validas', () => {
    expect(Object.keys(CAMISAS_REAIS).sort()).toEqual(['atletico-go', 'atletico-mg', 'corinthians', 'flamengo', 'fortaleza', 'juventude', 'vasco-da-gama'])
    for (const id of Object.keys(CAMISAS_REAIS)) expect(lerUniforme(uniformeDoClubeReal({ id, cores: null }))).not.toBeNull()
    expect(uniformeDoClubeReal({ id: 'flamengo', cores: null }).padrao).toBe('listras_horizontais')
    expect(uniformeDoClubeReal({ id: 'outro', cores: { primaria: '#123456', secundaria: '#abcdef' } }).padrao).toBe('liso')
  })

  it('o banco atualiza as ligas ja criadas com as mesmas camisas', () => {
    for (const [id, u] of Object.entries(CAMISAS_REAIS)) {
      const { padrao, cores, gola, manga, calcao, meiao } = u
      const json = JSON.stringify({ padrao, cores, gola, manga, patrocinio: '', calcao, meiao }).replaceAll('":', '": ').replaceAll(',"', ', "').replaceAll('","', '", "')
      expect(sql).toContain(`('${id}', '${json}'::jsonb)`)
    }
  })
})
