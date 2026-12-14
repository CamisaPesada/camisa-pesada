#!/usr/bin/env bash
# Testa o supabase_schema.sql num PostgreSQL 16 de verdade.
# Usa as variaveis padrao do psql (PGHOST, PGPORT, PGUSER, PGPASSWORD).
set -euo pipefail
cd "$(dirname "$0")/../.."

BANCO="${BANCO_TESTE:-camisa_pesada_teste}"
psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists ${BANCO}"
psql -v ON_ERROR_STOP=1 -q -d postgres -c "create database ${BANCO}"

rodar() { psql -v ON_ERROR_STOP=1 -q -d "${BANCO}" -f "$1"; }
rodar testes/banco/stub_supabase.sql
rodar supabase_schema.sql
echo "Schema aplicado. Aplicando de novo para provar que e idempotente..."
rodar supabase_schema.sql
rodar testes/banco/teste_regras.sql
