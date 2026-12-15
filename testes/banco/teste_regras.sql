-- =====================================================================
-- Testes das regras de seguranca e das funcoes do banco (RLS + RPCs).
-- Cada verificacao que falhar interrompe com "FALHOU: ...".
-- =====================================================================
\set ON_ERROR_STOP 1
set client_min_messages = warning;

create schema if not exists teste;
grant usage on schema teste to anon, authenticated;

create or replace function teste.como(usuario text) returns void
language sql as $$ select set_config('request.jwt.claim.sub', coalesce(usuario, ''), false) $$;

create or replace function teste.afirmar(condicao boolean, mensagem text) returns void
language plpgsql as $$
begin
  if condicao is not true then
    raise exception 'FALHOU: %', mensagem;
  end if;
end $$;

-- Executa um comando que DEVE falhar com um trecho de mensagem esperado
create or replace function teste.esperar_erro(comando text, trecho text) returns void
language plpgsql as $$
begin
  begin
    execute comando;
  exception when others then
    if position(lower(trecho) in lower(sqlerrm)) > 0 then
      return;
    end if;
    raise exception 'FALHOU: erro diferente do esperado em [%]: %', comando, sqlerrm;
  end;
  raise exception 'FALHOU: deveria ter sido bloqueado: %', comando;
end $$;

grant execute on all functions in schema teste to anon, authenticated;

-- 0. Toda tabela do schema public precisa ter RLS ligada
select teste.afirmar(
  not exists (
    select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
  ),
  'Existe tabela em public sem Row Level Security');

-- Tres aparelhos (logins anonimos)
insert into auth.users values
  ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b'),
  ('00000000-0000-0000-0000-00000000000c');

set role authenticated;

-- 1. Amigo A cria o perfil
select teste.como('00000000-0000-0000-0000-00000000000a');
select teste.afirmar((select apelido from public.entrar_com_apelido('Zeca', '1234')) = 'Zeca', 'A deveria entrar como Zeca');
select teste.esperar_erro($$select public.entrar_com_apelido('Z', '1234')$$, 'entre 2 e 20');
select teste.esperar_erro($$select public.entrar_com_apelido('Outro', '12a4')$$, '4 números');

-- 2. A cria a liga e os clubes IA
insert into public.ligas (codigo, nome, criador_id, seed)
values ('ABC234', 'Liga Teste', '00000000-0000-0000-0000-00000000000a', 42);
insert into public.clubes (liga_id, divisao, vaga, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva)
select l.id, 'C', v, 'Clube ' || v, case v when 1 then 'AAA' when 2 then 'BBB' else 'CCC' end, 'SP', 'Campinas', -22.9, -47.06, '{}', '{}', '{}'
from public.ligas l, generate_series(1, 3) v;
-- um clube da Serie A (so da IA: humanos comecam na Serie C)
insert into public.clubes (liga_id, divisao, vaga, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva)
select l.id, 'A', 20, 'Gigante da Serie A', 'DDD', 'RJ', 'Rio de Janeiro', -22.9, -43.2, '{}', '{}', '{}' from public.ligas l;
select teste.esperar_erro(
  $$insert into public.clubes (liga_id, divisao, vaga, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva)
    select id, 'D', 1, 'Serie D', 'EEE', 'SP', 'x', 0, 0, '{}', '{}', '{}' from public.ligas$$,
  'clubes_divisao_valida');
select teste.afirmar((select count(*) from public.clubes) = 4, 'A deveria ver os 4 clubes da propria liga');
-- Serie C no formato real: vagas 1 a 24; Series A e B continuam com 20
select teste.esperar_erro(
  $$insert into public.clubes (liga_id, divisao, vaga, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva)
    select id, 'A', 21, 'Vaga 21 da A', 'FFF', 'SP', 'x', 0, 0, '{}', '{}', '{}' from public.ligas$$,
  'clubes_vaga_valida');
select teste.esperar_erro(
  $$insert into public.clubes (liga_id, divisao, vaga, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva)
    select id, 'C', 25, 'Vaga 25 da C', 'GGG', 'SP', 'x', 0, 0, '{}', '{}', '{}' from public.ligas$$,
  'clubes_vaga_valida');
insert into public.clubes (liga_id, divisao, vaga, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva)
select l.id, 'C', 24, 'Clube 24', 'HHH', 'SP', 'Campinas', -22.9, -47.06, '{}', '{}', '{}' from public.ligas l;
select teste.afirmar((select count(*) from public.clubes where divisao = 'C' and vaga = 24) = 1, 'A vaga 24 da Serie C deve existir');
select teste.esperar_erro(
  $$insert into public.ligas (codigo, nome, criador_id, seed) values ('XYZ234', 'Falsa', '00000000-0000-0000-0000-00000000000b', 1)$$,
  'row-level security');

-- 3. Amigo B entra e assume a vaga 2
select teste.como('00000000-0000-0000-0000-00000000000b');
select teste.afirmar((select apelido from public.entrar_com_apelido('Bia', '9999')) = 'Bia', 'B deveria entrar como Bia');
select teste.afirmar(
  (select caixa from public.assumir_vaga((select id from public.clubes where vaga = 2), 'Bia FC', 'bia', 'RJ', 'Rio de Janeiro', -22.9, -43.2, '{}', '{}', '{}')) = 100000000,
  'Ao assumir a vaga o caixa deve ser o orcamento inicial da liga');
select teste.afirmar((select sigla from public.clubes where vaga = 2) = 'BIA', 'Sigla deve ser gravada em maiusculas');
select teste.afirmar((select count(*) from public.extrato_financeiro) = 1, 'Deve existir o lancamento do orcamento inicial no extrato');

-- 4. Regras do assumir_vaga
select teste.esperar_erro(
  $$select public.assumir_vaga((select id from public.clubes where sigla = 'DDD'), 'Pulei a Fila', 'PUL', 'RJ', 'Rio', 0, 0, '{}', '{}', '{}')$$,
  'Série C');
select teste.esperar_erro(
  $$select public.assumir_vaga((select id from public.clubes where vaga = 1), 'Outro Clube', 'OUT', 'RJ', 'Rio', 0, 0, '{}', '{}', '{}')$$,
  'já comanda');

select teste.como('00000000-0000-0000-0000-00000000000a');
select teste.esperar_erro(
  $$select public.assumir_vaga((select id from public.clubes where vaga = 2), 'Zeca FC', 'ZEC', 'SP', 'Campinas', 0, 0, '{}', '{}', '{}')$$,
  'acabou de assumir');
select teste.esperar_erro(
  $$select public.assumir_vaga((select id from public.clubes where vaga = 1), 'Zeca FC', 'BIA', 'SP', 'Campinas', 0, 0, '{}', '{}', '{}')$$,
  'já existe nesta liga');
select teste.esperar_erro(
  $$select public.assumir_vaga((select id from public.clubes where vaga = 1), 'Ze', 'ZEC', 'SP', 'Campinas', 0, 0, '{}', '{}', '{}')$$,
  'entre 3 e 28');

-- 5. Seguranca (RLS): B nao mexe no que e de A
select teste.como('00000000-0000-0000-0000-00000000000b');
select teste.esperar_erro($$select count(*) from public.perfis_segredos$$, 'permission denied');
select teste.esperar_erro(
  $$insert into public.clubes (liga_id, divisao, vaga, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva)
    select id, 'B', 1, 'Hack', 'HCK', 'SP', 'x', 0, 0, '{}', '{}', '{}' from public.ligas$$,
  'row-level security');
select teste.esperar_erro($$update public.ligas set nome = 'Hackeada'$$, 'permission denied');
select teste.esperar_erro($$update public.clubes set caixa = 999999999$$, 'permission denied');
select teste.esperar_erro($$update public.jogadores set overall = 95$$, 'permission denied');
select teste.esperar_erro($$update public.perfis set apelido = 'Hacker'$$, 'permission denied');
select teste.esperar_erro(
  $$insert into public.jogadores (liga_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado, origem)
    select id, 'Craque Falso', 'ATA', 95, 95, 25, 70000000, 1050000, 70000000, 'importado' from public.ligas$$,
  'row-level security');

-- 5b. Nem o criador altera dinheiro/estado direto: so pelas funcoes do servidor
select teste.como('00000000-0000-0000-0000-00000000000a');
select teste.esperar_erro($$update public.ligas set status = 'temporada', orcamento_inicial = 1000000000$$, 'permission denied');
select teste.esperar_erro($$update public.clubes set caixa = 999999999, estadio_arquibancada = 5$$, 'permission denied');
select teste.esperar_erro($$delete from public.extrato_financeiro$$, 'permission denied');
select teste.esperar_erro(
  $$insert into public.clubes (liga_id, divisao, vaga, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva, caixa)
    select id, 'B', 1, 'Rico FC', 'RIC', 'SP', 'x', 0, 0, '{}', '{}', '{}', 999999999 from public.ligas$$,
  'row-level security');
select teste.esperar_erro(
  $$insert into public.ligas (codigo, nome, criador_id, seed, status) values ('QWE234', 'Pulando', '00000000-0000-0000-0000-00000000000a', 1, 'temporada')$$,
  'row-level security');
-- o criador importa e apaga atletas livres no lobby
insert into public.jogadores (liga_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado, origem)
select id, 'Atleta ' || n, 'MEI', 70, 75, 24, 6000000, 90000, 6000000, 'ficticio' from public.ligas, generate_series(1, 3) n;
delete from public.jogadores where nome = 'Atleta 1';

reset role;
select teste.afirmar((select nome from public.ligas) = 'Liga Teste', 'Ninguem renomeia a liga direto');
select teste.afirmar((select status from public.ligas) = 'lobby', 'Ninguem muda o status da liga direto');
select teste.afirmar((select count(*) from public.clubes where caixa <> 0 and vaga <> 2) = 0, 'Ninguem altera caixa de clube direto');
select teste.afirmar((select caixa from public.clubes where vaga = 2) = 100000000, 'Caixa de B intacto');
select teste.afirmar((select max(estadio_arquibancada) from public.clubes) = 1, 'Ninguem sobe o estadio direto');
select teste.afirmar((select count(*) from public.jogadores) = 2, 'Criador importou 3 e apagou 1 atleta livre');
select teste.afirmar((select count(*) from public.jogadores where overall = 95) = 0, 'Ninguem altera OVR direto');
set role authenticated;

-- 6. Visitante sem login (anon) nao entra pelas funcoes
reset role;
set role anon;
select teste.como(null);
select teste.esperar_erro($$select public.entrar_com_apelido('Intruso', '1111')$$, 'permission denied');
select teste.esperar_erro($$select count(*) from public.ligas$$, 'permission denied');
select teste.esperar_erro($$select count(*) from public.ligas_resumo$$, 'permission denied');
select teste.esperar_erro($$select count(*) from public.clubes$$, 'permission denied');
select teste.esperar_erro($$select count(*) from public.jogadores$$, 'permission denied');
reset role;
set role authenticated;

-- 7. Recuperar o perfil em outro aparelho (C) com o PIN
select teste.como('00000000-0000-0000-0000-00000000000c');
select teste.esperar_erro($$select public.entrar_com_apelido('zeca', '0000')$$, 'PIN incorreto');
select teste.afirmar(
  (select id from public.entrar_com_apelido('ZECA', '1234')) = '00000000-0000-0000-0000-00000000000c',
  'PIN certo em outro aparelho deve transferir o perfil (apelido sem diferenciar maiusculas)');
select teste.afirmar(
  (select criador_id from public.ligas) = '00000000-0000-0000-0000-00000000000c',
  'A liga deve acompanhar o perfil transferido');
select teste.afirmar((select vagas_humanas from public.ligas_resumo) = 1, 'Resumo deve contar 1 vaga humana');

-- 8. Liga com clubes REAIS (passo 5): elencos entregues pelo servidor e o amigo entra no lugar
--    do clube real mais fraco da Serie C; o elenco desse clube vai para o Leilao (fica livre)
select teste.como('00000000-0000-0000-0000-00000000000c');
insert into public.ligas (codigo, nome, criador_id, seed) values ('REA234', 'Liga Real', '00000000-0000-0000-0000-00000000000c', 7);
insert into public.clubes (liga_id, divisao, vaga, real_id, forca_real, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva)
select l.id, 'C', v, 'real-' || v, 70 - v, 'Real ' || v, 'R' || chr(64 + v) || 'A', 'SP', 'Campinas', -22.9, -47.06, '{}', '{}', '{}'
from public.ligas l, generate_series(1, 3) v where l.codigo = 'REA234';
insert into public.jogadores (liga_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado, origem, real_id, clube_real)
select l.id, 'Craque ' || v, 'ATA', 80, 85, 27, 18000000, 270000, 18000000, 'real', 'jog-' || v, 'real-' || v
from public.ligas l, generate_series(1, 3) v where l.codigo = 'REA234';
select teste.esperar_erro(
  $$insert into public.jogadores (liga_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado, origem)
    select id, 'Real sem ficha', 'ATA', 80, 85, 27, 18000000, 270000, 18000000, 'real' from public.ligas where codigo = 'REA234'$$,
  'jogadores_real_coerente');
select teste.esperar_erro(
  $$insert into public.jogadores (liga_id, clube_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado, origem, real_id, clube_real)
    select l.id, c.id, 'Ja com clube', 'ATA', 80, 85, 27, 18000000, 270000, 18000000, 'real', 'jog-x', 'real-1'
    from public.ligas l join public.clubes c on c.liga_id = l.id where l.codigo = 'REA234' and c.vaga = 1$$,
  'row-level security');

select teste.como('00000000-0000-0000-0000-00000000000b');
select teste.esperar_erro($$select public.distribuir_elencos_reais((select id from public.ligas where codigo = 'REA234'))$$, 'Só o criador');

select teste.como('00000000-0000-0000-0000-00000000000c');
select teste.afirmar(
  public.distribuir_elencos_reais((select id from public.ligas where codigo = 'REA234')) = 3,
  'O criador deve entregar os 3 jogadores reais aos seus clubes');
select teste.afirmar(
  (select count(*) from public.jogadores j join public.clubes c on c.id = j.clube_id where c.real_id = j.clube_real) = 3,
  'Cada jogador real deve estar no clube real de origem');

select teste.como('00000000-0000-0000-0000-00000000000b');
select teste.esperar_erro(
  $$select public.assumir_vaga((select id from public.clubes where real_id = 'real-1'), 'Bia Real', 'BIR', 'RJ', 'Rio de Janeiro', 0, 0, '{}', '{}', '{}')$$,
  'mais fraco');
select teste.afirmar(
  (select real_id from public.assumir_vaga((select id from public.clubes where real_id = 'real-3'), 'Bia Real', 'BIR', 'RJ', 'Rio de Janeiro', 0, 0, '{}', '{}', '{}')) is null,
  'O clube do amigo deixa de ser o clube real');
select teste.afirmar((select clube_id from public.jogadores where real_id = 'jog-3') is null, 'O elenco do clube real que saiu fica livre para o Leilao');
select teste.afirmar(
  (select count(*) from public.jogadores where real_id in ('jog-1', 'jog-2') and clube_id is not null) = 2,
  'Os elencos dos outros clubes reais continuam com a IA');
select teste.afirmar(
  (select nome_estadio from public.clubes where sigla = 'BIR') = 'Campo Municipal de Rio de Janeiro',
  'O clube do amigo comeca no campo municipal da sua cidade');

select teste.como('00000000-0000-0000-0000-00000000000c');
select teste.esperar_erro($$select public.distribuir_elencos_reais((select id from public.ligas where codigo = 'REA234'))$$, 'antes de qualquer amigo');

reset role;
select 'Todos os testes do banco passaram' as resultado;
