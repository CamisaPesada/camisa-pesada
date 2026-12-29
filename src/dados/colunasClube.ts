// Colunas da tabela clubes que o navegador le (Supabase). Fica num arquivo proprio para o teste
// conferir com o supabase_schema.sql sem carregar o cliente do Supabase.
/**
 * Colunas de clubes que o navegador pode ler: todas MENOS prancheta e treino (segredo ate o apito; o
 * banco nega a leitura direta). O proprio plano vem de minhas_pranchetas e o do rival, com a bola
 * rolando, de preparos_do_jogo. Teste em colunasClube.test.ts confere a lista com o supabase_schema.sql.
 */
export const COLUNAS_CLUBE_LEGIVEIS = [
  'id', 'liga_id', 'dono_id', 'eh_ia', 'divisao', 'vaga', 'nome', 'sigla', 'estado', 'cidade', 'lat', 'lng', 'fundacao', 'lema',
  'nome_estadio', 'escudo', 'uniforme_titular', 'uniforme_reserva', 'arquetipo', 'forja_concluida', 'estadio_arquibancada',
  'estadio_gramado', 'estadio_ct', 'estadio_iluminacao', 'caixa', 'moral', 'entrosamento', 'formacao', 'postura', 'encerrou_compras',
  'vitorias_seguidas_reserva', 'manto_sagrado', 'derrotas_seguidas_casa', 'pressao_arquibancada', 'rituais_usados', 'temporada_rituais',
  'peneira_usada_temporada', 'criado_em', 'atualizado_em', 'real_id', 'forca_real', 'identidade_editada_temporada', 'escudo_receita',
  'obra_setor', 'obra_rodadas_restantes', 'rodadas_no_vermelho', 'ingresso', 'emprestimo_plano', 'emprestimo_valor', 'emprestimo_total',
  'emprestimo_parcela', 'emprestimo_parcelas_restantes', 'emprestimo_saldo', 'pronto_temporada', 'chegadas_janela',
] as const
