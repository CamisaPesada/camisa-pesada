#!/usr/bin/env bash
# Testa o supabase_schema.sql num PostgreSQL 16 de verdade.
# Usa as variaveis padrao do psql (PGHOST, PGPORT, PGUSER, PGPASSWORD).
set -euo pipefail
cd "$(dirname "$0")/../.."

BANCO="${BANCO_TESTE:-camisa_pesada_teste}"

# Roda tudo nas duas posicoes da opcao "Grant API access to new tables automatically"
# do painel do Supabase: o schema precisa funcionar e ser seguro nas duas.
for CONCEDER in on off; do
  echo "== Opcao 'Grant API access to new tables automatically': ${CONCEDER}"
  psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists ${BANCO}"
  psql -v ON_ERROR_STOP=1 -q -d postgres -c "create database ${BANCO}"
  rodar() { psql -v ON_ERROR_STOP=1 -v conceder_tabelas="${CONCEDER}" -q -d "${BANCO}" -f "$1"; }
  rodar testes/banco/stub_supabase.sql
  rodar supabase_schema.sql
  echo "Schema aplicado. Aplicando de novo para provar que e idempotente..."
  rodar supabase_schema.sql
  # A tabela mundial das copas (clubes e jogadores de fora), depois do schema, como o dono roda
  rodar supabase_mundo.sql
  rodar testes/banco/teste_regras.sql
  rodar testes/banco/teste_mercado.sql
  rodar testes/banco/teste_vaga_automatica.sql
  rodar testes/banco/teste_economia.sql
  rodar testes/banco/teste_economia2.sql
  rodar testes/banco/teste_temporada.sql
  rodar testes/banco/teste_fim_temporada.sql
  rodar testes/banco/teste_ao_vivo.sql
  rodar testes/banco/teste_mercado_aberto.sql
  rodar testes/banco/teste_pre_jogo.sql
  rodar testes/banco/teste_mercado_ia.sql
  rodar testes/banco/teste_copa.sql
  rodar testes/banco/teste_copas.sql
  rodar testes/banco/teste_contratos.sql
  # Banco ja usado (clubes de fora 'X', jogos de copa): o dono roda o schema inteiro de novo a cada PR
  echo "Aplicando o schema de novo num banco com dados de copa..."
  rodar supabase_schema.sql
done

# Atualizacao a partir da main (Regra R3.15) e compatibilidade com o site no ar (Regra R3.17):
# aplica o schema da main, depois o novo por cima, e confere que toda RPC chamada pelo
# site da main continua existindo com os mesmos parametros.
echo "== Atualizacao a partir da main e RPCs do site no ar"
TMP="$(mktemp -d)"
# no GitHub Actions o checkout e raso (so o ultimo commit): busca so a ponta da main;
# num clone completo, busca normal (para nao deixar o historico local raso)
RASO="$(git rev-parse --is-shallow-repository)"
if { [ "${RASO}" = true ] && git fetch -q --depth=1 origin main; } || { [ "${RASO}" != true ] && git fetch -q origin main; }; then
  git show FETCH_HEAD:supabase_schema.sql > "${TMP}/schema_main.sql"
  git show FETCH_HEAD:src/dados/repoSupabase.ts > "${TMP}/repo_main.ts"
  python3 testes/banco/rpcs_da_main.py "${TMP}/repo_main.ts" > "${TMP}/conferencia.sql"
  psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists ${BANCO}"
  psql -v ON_ERROR_STOP=1 -q -d postgres -c "create database ${BANCO}"
  rodar() { psql -v ON_ERROR_STOP=1 -v conceder_tabelas=off -q -d "${BANCO}" -f "$1"; }
  rodar testes/banco/stub_supabase.sql
  rodar "${TMP}/schema_main.sql"
  rodar supabase_schema.sql
  cat testes/banco/compatibilidade.sql "${TMP}/conferencia.sql" > "${TMP}/tudo.sql"
  rodar "${TMP}/tudo.sql"
else
  echo "Sem acesso a origin/main: teste de atualizacao pulado." >&2
  exit 1
fi
rm -rf "${TMP}"
