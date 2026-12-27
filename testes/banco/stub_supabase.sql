-- =====================================================================
-- Imitacao minima do ambiente do Supabase para testar o schema num
-- PostgreSQL comum (no computador ou no GitHub Actions).
-- NAO rode isto no Supabase de verdade: la essas pecas ja existem.
-- =====================================================================
create schema if not exists auth;
create schema if not exists extensions;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;

-- Usuarios do Supabase Auth (o login anonimo cria uma linha aqui)
create table if not exists auth.users (id uuid primary key);

-- auth.uid() le o "sub" do token, como no Supabase
create or replace function auth.uid() returns uuid
language sql stable
as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;

grant usage on schema auth, extensions, public to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;

-- Funcoes novas do schema public ganham EXECUTE para todos (padrao do Supabase)
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;

-- Opcao "Grant API access to new tables automatically" do painel do Supabase.
-- O rodar.sh testa as duas posicoes: o schema precisa funcionar e ser seguro em ambas.
\if :conceder_tabelas
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
\else
alter default privileges in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges in schema public revoke all on sequences from anon, authenticated, service_role;
\endif
