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

-- Fecha a rodada como cada tecnico da liga (navegadores concordam, auditoria OT-02) e volta para quem chamou.
create or replace function teste.fechar_rodada(p_liga uuid, p_rodada integer, p_resultados jsonb) returns integer
language plpgsql as $$
declare
  v_antes text := current_setting('request.jwt.claim.sub', true);
  v_dono uuid;
  v_r integer;
begin
  for v_dono in select distinct dono_id from public.clubes where liga_id = p_liga and dono_id is not null order by 1 loop
    perform set_config('request.jwt.claim.sub', v_dono::text, false);
    v_r := public.concluir_rodada(p_liga, p_rodada, p_resultados);
  end loop;
  if v_dono is null then
    v_r := public.concluir_rodada(p_liga, p_rodada, p_resultados);
  end if;
  perform set_config('request.jwt.claim.sub', coalesce(v_antes, ''), false);
  return v_r;
end;
$$;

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

-- Escudo valido no formato leve (Regra R1.7)
create or replace function teste.escudo(letra text default 'a') returns jsonb
language sql as $$ select jsonb_build_object('versao', 2, 'pixels', repeat(letra, 1024)) $$;

-- Uniforme valido no formato leve (Estudio de Uniformes)
create or replace function teste.uniforme(padrao text default 'liso') returns jsonb
language sql as $$ select jsonb_build_object('padrao', padrao, 'cores', jsonb_build_array('#B13E53', '#f4f4f4', '#1a1c2c'),
  'gola', 'redonda', 'manga', 'curta', 'patrocinio', 'Padaria Pão Quente') $$;

-- Ids pelo nome, sem passar pela RLS (o teste precisa apontar para o clube de uma liga em que o
-- usuario do momento nao esta, para provar que a funcao recusa)
create or replace function teste.clube(p_sigla text) returns uuid
language sql security definer set search_path = public as $$ select id from public.clubes where sigla = p_sigla $$;
create or replace function teste.jogador(p_nome text) returns uuid
language sql security definer set search_path = public as $$ select id from public.jogadores where nome = p_nome $$;
create or replace function teste.leilao() returns uuid
language sql security definer set search_path = public as $$ select id from public.leiloes limit 1 $$;
create or replace function teste.liga(p_codigo text) returns uuid
language sql security definer set search_path = public as $$ select id from public.ligas where codigo = p_codigo $$;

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

-- 2. A cria a liga e os clubes IA. O site pede a liga de volta (insert ... select): a leitura
-- precisa aceitar a linha que acabou de nascer (bug de 2026-12-22)
with criada as (
  insert into public.ligas (codigo, nome, criador_id, seed)
  values ('ABC234', 'Liga Teste', '00000000-0000-0000-0000-00000000000a', 42) returning id
)
select teste.afirmar((select count(*) from criada) = 1, 'Quem cria a liga recebe a liga de volta');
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
-- Serie C no formato real: vagas 1 a 24; Series A e B continuam com 20 (a A vai ate 32 so na Copa Relampago)
select teste.esperar_erro(
  $$insert into public.clubes (liga_id, divisao, vaga, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva)
    select id, 'A', 21, 'Vaga 21 da A', 'FFF', 'SP', 'x', 0, 0, '{}', '{}', '{}' from public.ligas$$,
  'row-level security');
select teste.esperar_erro(
  $$insert into public.clubes (liga_id, divisao, vaga, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva)
    select id, 'A', 33, 'Vaga 33 da A', 'FFF', 'SP', 'x', 0, 0, '{}', '{}', '{}' from public.ligas$$,
  'row-level security');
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
  (select caixa from public.assumir_vaga((select id from public.clubes where vaga = 2), 'Bia FC', 'bia', 'RJ', 'Rio de Janeiro', -22.9, -43.2, teste.escudo(), teste.uniforme(), teste.uniforme())) = 63000000,
  'Ao assumir a vaga o caixa deve ser o orcamento inicial da liga');
select teste.afirmar((select sigla from public.clubes where vaga = 2) = 'BIA', 'Sigla deve ser gravada em maiusculas');
select teste.afirmar((select count(*) from public.extrato_financeiro) = 1, 'Deve existir o lancamento do orcamento inicial no extrato');

-- 4. Regras do assumir_vaga
select teste.esperar_erro(
  $$select public.assumir_vaga(teste.clube('DDD'), 'Pulei a Fila', 'PUL', 'RJ', 'Rio', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme())$$,
  'Série C');
select teste.esperar_erro(
  $$select public.assumir_vaga((select id from public.clubes where vaga = 1), 'Outro Clube', 'OUT', 'RJ', 'Rio', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme())$$,
  'já comanda');

select teste.como('00000000-0000-0000-0000-00000000000a');
select teste.esperar_erro(
  $$select public.assumir_vaga((select id from public.clubes where vaga = 2), 'Zeca FC', 'ZEC', 'SP', 'Campinas', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme())$$,
  'acabou de assumir');
select teste.esperar_erro(
  $$select public.assumir_vaga((select id from public.clubes where vaga = 1), 'Zeca FC', 'BIA', 'SP', 'Campinas', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme())$$,
  'já existe nesta liga');
select teste.esperar_erro(
  $$select public.assumir_vaga((select id from public.clubes where vaga = 1), 'Ze', 'ZEC', 'SP', 'Campinas', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme())$$,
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
select teste.afirmar((select caixa from public.clubes where vaga = 2) = 63000000, 'Caixa de B intacto');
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

-- 8. Liga com clubes REAIS (passo 5): elencos entregues pelo servidor e o amigo escolhe qualquer
--    clube real da Serie C para substituir; o elenco desse clube vai para o Leilao (fica livre)
select teste.como('00000000-0000-0000-0000-00000000000c');
insert into public.ligas (codigo, nome, criador_id, seed) values ('REA234', 'Liga Real', '00000000-0000-0000-0000-00000000000c', 7);
insert into public.clubes (liga_id, divisao, vaga, real_id, forca_real, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva,
  estadio_arquibancada, estadio_gramado, estadio_ct, estadio_iluminacao)
select l.id, 'C', v, 'real-' || v, 70 - v, 'Real ' || v, 'R' || chr(64 + v) || 'A', 'SP', 'Campinas', -22.9, -47.06, '{}', '{}', '{}', 2, 2, 1, 2
from public.ligas l, generate_series(1, 3) v where l.codigo = 'REA234';
select teste.afirmar((select count(*) from public.clubes where real_id like 'real-%' and estadio_arquibancada = 2) = 3,
  'O clube real nasce com os niveis do estadio real');
select teste.esperar_erro(
  $$insert into public.clubes (liga_id, divisao, vaga, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva, estadio_arquibancada)
    select id, 'C', 9, 'Ficticio Turbinado', 'FTB', 'SP', 'Campinas', 0, 0, '{}', '{}', '{}', 3 from public.ligas where codigo = 'REA234'$$,
  'row-level security');
select teste.esperar_erro(
  $$insert into public.clubes (liga_id, divisao, vaga, real_id, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva, estadio_arquibancada)
    select id, 'C', 9, 'real-9', 'Real Seis', 'RSE', 'SP', 'Campinas', 0, 0, '{}', '{}', '{}', 6 from public.ligas where codigo = 'REA234'$$,
  'check');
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
select teste.esperar_erro($$select public.distribuir_elencos_reais(teste.liga('REA234'))$$, 'Só o criador');

select teste.como('00000000-0000-0000-0000-00000000000c');
select teste.afirmar(
  public.distribuir_elencos_reais(teste.liga('REA234')) = 3,
  'O criador deve entregar os 3 jogadores reais aos seus clubes');
select teste.afirmar(
  (select count(*) from public.jogadores j join public.clubes c on c.id = j.clube_id where c.real_id = j.clube_real) = 3,
  'Cada jogador real deve estar no clube real de origem');

select teste.como('00000000-0000-0000-0000-00000000000b');
-- pode escolher o clube real mais FORTE (real-1, forca 69), nao so o mais fraco
select teste.afirmar(
  (select real_id from public.assumir_vaga((select id from public.clubes where real_id = 'real-1'), 'Bia Real', 'BIR', 'RJ', 'Rio de Janeiro', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme())) is null,
  'O clube do amigo deixa de ser o clube real');
select teste.afirmar((select clube_id from public.jogadores where real_id = 'jog-1') is null, 'O elenco do clube real que saiu fica livre para o Leilao');
select teste.afirmar(
  (select count(*) from public.jogadores where real_id in ('jog-2', 'jog-3') and clube_id is not null) = 2,
  'Os elencos dos outros clubes reais continuam com a IA');
select teste.afirmar(
  (select nome_estadio from public.clubes where sigla = 'BIR') = 'Campo Municipal de Rio de Janeiro',
  'O clube do amigo comeca no campo municipal da sua cidade');
select teste.afirmar(
  (select estadio_arquibancada + estadio_gramado + estadio_ct + estadio_iluminacao from public.clubes where sigla = 'BIR') = 4,
  'No lugar do clube real, o amigo comeca com o estadio nivel 1 (igualdade inicial)');

select teste.como('00000000-0000-0000-0000-00000000000c');
select teste.esperar_erro($$select public.distribuir_elencos_reais(teste.liga('REA234'))$$, 'antes de qualquer amigo');

-- 9. Forja do Clube: salvar a identidade (nome, sigla, cidade, fundacao, lema, estadio e escudo)
--    Livre ate o campeonato comecar; depois 1 mudanca por temporada e a cidade fica fixa.
select teste.como('00000000-0000-0000-0000-00000000000b');
select teste.afirmar(
  (select forja_concluida from public.salvar_identidade_clube(teste.clube('BIA'),
    'Bia Futebol Clube', 'bfc', 'rj', 'Niterói', -22.88, -43.1, 1923, 'Raça e barro', 'Alçapão da Bia', teste.escudo('b'), null, teste.uniforme(), teste.uniforme())),
  'Salvar a identidade conclui a Forja');
select teste.afirmar(
  (select nome = 'Bia Futebol Clube' and sigla = 'BFC' and estado = 'RJ' and cidade = 'Niterói' and fundacao = 1923
      and lema = 'Raça e barro' and nome_estadio = 'Alçapão da Bia' and escudo->>'pixels' = repeat('b', 1024)
      and identidade_editada_temporada is null
   from public.clubes where sigla = 'BFC'),
  'A identidade inteira deve ser gravada (sigla e UF em maiusculas) e o lobby nao gasta a mudanca da temporada');
select public.salvar_identidade_clube(teste.clube('BFC'),
  'Bia Futebol Clube', 'BFC', 'RJ', 'Rio de Janeiro', -22.91, -43.17, 1923, '', 'Alçapão da Bia', teste.escudo('c'), null, teste.uniforme(), teste.uniforme());
select teste.afirmar((select cidade from public.clubes where sigla = 'BFC') = 'Rio de Janeiro', 'No lobby pode mudar de novo, ate a cidade');
select teste.esperar_erro($$select public.salvar_identidade_clube(teste.clube('BFC'),
  'Bia FC', 'AAA', 'RJ', 'Rio de Janeiro', -22.91, -43.17, 1923, '', 'Alçapão', teste.escudo(), null, teste.uniforme(), teste.uniforme())$$, 'já existe nesta liga');
select teste.esperar_erro($$select public.salvar_identidade_clube(teste.clube('BFC'),
  'Bia FC', 'B1C', 'RJ', 'Rio de Janeiro', -22.91, -43.17, 1923, '', 'Alçapão', teste.escudo(), null, teste.uniforme(), teste.uniforme())$$, '3 letras');
select teste.esperar_erro($$select public.salvar_identidade_clube(teste.clube('BFC'),
  'Bi', 'BFC', 'RJ', 'Rio de Janeiro', -22.91, -43.17, 1923, '', 'Alçapão', teste.escudo(), null, teste.uniforme(), teste.uniforme())$$, 'entre 3 e 28');
select teste.esperar_erro($$select public.salvar_identidade_clube(teste.clube('BFC'),
  'Bia FC', 'BFC', 'RJ', 'Rio de Janeiro', -22.91, -43.17, 1700, '', 'Alçapão', teste.escudo(), null, teste.uniforme(), teste.uniforme())$$, 'entre 1850');
select teste.esperar_erro($$select public.salvar_identidade_clube(teste.clube('BFC'),
  'Bia FC', 'BFC', 'RJ', 'Rio de Janeiro', -22.91, -43.17, 3000, '', 'Alçapão', teste.escudo(), null, teste.uniforme(), teste.uniforme())$$, 'entre 1850');
select teste.esperar_erro($$select public.salvar_identidade_clube(teste.clube('BFC'),
  'Bia FC', 'BFC', 'RJ', 'Rio de Janeiro', -22.91, -43.17, 1923, repeat('x', 41), 'Alçapão', teste.escudo(), null, teste.uniforme(), teste.uniforme())$$, 'no máximo 40');
select teste.esperar_erro($$select public.salvar_identidade_clube(teste.clube('BFC'),
  'Bia FC', 'BFC', 'RJ', 'Rio de Janeiro', -22.91, -43.17, 1923, '', 'Al', teste.escudo(), null, teste.uniforme(), teste.uniforme())$$, 'entre 3 e 32');
select teste.esperar_erro($$select public.salvar_identidade_clube(teste.clube('BFC'),
  'Bia FC', 'BFC', 'RJ', 'Rio de Janeiro', 48.85, 2.35, 1923, '', 'Alçapão', teste.escudo(), null, teste.uniforme(), teste.uniforme())$$, 'cidade da lista');
select teste.esperar_erro($$select public.salvar_identidade_clube(teste.clube('BFC'),
  'Bia FC', 'BFC', 'Rio', 'Rio de Janeiro', -22.91, -43.17, 1923, '', 'Alçapão', teste.escudo(), null, teste.uniforme(), teste.uniforme())$$, 'cidade da lista');
-- escudo fora do formato leve: vazio, letra fora da paleta, tamanho errado, chave extra
select teste.esperar_erro($$select public.salvar_identidade_clube(teste.clube('BFC'),
  'Bia FC', 'BFC', 'RJ', 'Rio de Janeiro', -22.91, -43.17, 1923, '', 'Alçapão', '{}', null, teste.uniforme(), teste.uniforme())$$, 'Escudo inválido');
select teste.esperar_erro($$select public.salvar_identidade_clube(teste.clube('BFC'),
  'Bia FC', 'BFC', 'RJ', 'Rio de Janeiro', -22.91, -43.17, 1923, '', 'Alçapão', teste.escudo('z'), null, teste.uniforme(), teste.uniforme())$$, 'Escudo inválido');
select teste.esperar_erro($$select public.salvar_identidade_clube(teste.clube('BFC'),
  'Bia FC', 'BFC', 'RJ', 'Rio de Janeiro', -22.91, -43.17, 1923, '', 'Alçapão', jsonb_build_object('versao', 2, 'pixels', repeat('a', 1023)), null, teste.uniforme(), teste.uniforme())$$, 'Escudo inválido');
select teste.esperar_erro($$select public.salvar_identidade_clube(teste.clube('BFC'),
  'Bia FC', 'BFC', 'RJ', 'Rio de Janeiro', -22.91, -43.17, 1923, '', 'Alçapão', teste.escudo() || '{"extra": "x"}', null, teste.uniforme(), teste.uniforme())$$, 'Escudo inválido');

-- receita do escudo: objeto pequeno ou nada
select teste.esperar_erro($$select public.salvar_identidade_clube(teste.clube('BFC'),
  'Bia FC', 'BFC', 'RJ', 'Rio de Janeiro', -22.91, -43.17, 1923, '', 'Alçapão', teste.escudo(), jsonb_build_object('lixo', repeat('x', 3000)), teste.uniforme(), teste.uniforme())$$, 'Receita do escudo inválida');
select teste.esperar_erro($$select public.salvar_identidade_clube(teste.clube('BFC'),
  'Bia FC', 'BFC', 'RJ', 'Rio de Janeiro', -22.91, -43.17, 1923, '', 'Alçapão', teste.escudo(), '[1, 2]', teste.uniforme(), teste.uniforme())$$, 'Receita do escudo inválida');
select teste.afirmar(
  (select escudo_receita->>'moldura' from public.salvar_identidade_clube(teste.clube('BFC'),
    'Bia Futebol Clube', 'BFC', 'RJ', 'Rio de Janeiro', -22.91, -43.17, 1923, '', 'Alçapão da Bia', teste.escudo('c'), '{"moldura": "portugues"}', teste.uniforme(), teste.uniforme())) = 'portugues',
  'A receita do escudo e gravada para reabrir a Forja');

-- uniformes (Estudio de Uniformes): formato leve validado e patrocinio sem espacos nas pontas
select teste.afirmar(
  (select uniforme_titular->>'padrao' = 'tricolor' and uniforme_reserva->>'patrocinio' = 'Auto Peças'
      and uniforme_reserva->'calcao' = '2'::jsonb
   from public.salvar_identidade_clube(teste.clube('BFC'),
    'Bia Futebol Clube', 'BFC', 'RJ', 'Rio de Janeiro', -22.91, -43.17, 1923, '', 'Alçapão da Bia', teste.escudo('c'), null,
    teste.uniforme('tricolor'), teste.uniforme() || '{"patrocinio": "  Auto Peças  ", "calcao": 2, "meiao": 0}')),
  'Os 2 uniformes sao gravados (patrocinio aparado, calcao e meiao opcionais)');
select teste.afirmar(public.uniforme_valido(teste.uniforme('mangas_contrastantes')), 'Uniforme da lista e valido');
select teste.afirmar(not public.uniforme_valido('{}'), 'Uniforme vazio e invalido');
select teste.afirmar(not public.uniforme_valido(teste.uniforme('pijama')), 'Padrao fora da lista e invalido');
select teste.afirmar(not public.uniforme_valido(teste.uniforme() || '{"cores": ["#ffffff", "#000000"]}'), 'Precisa de 3 cores');
select teste.afirmar(not public.uniforme_valido(teste.uniforme() || '{"cores": ["#ffffff", "#000000", "red"]}'), 'Cor fora do formato hex');
select teste.afirmar(not public.uniforme_valido(teste.uniforme() || '{"gola": "rolê"}'), 'Gola fora da lista');
select teste.afirmar(not public.uniforme_valido(teste.uniforme() || '{"manga": "regata"}'), 'Manga fora da lista');
select teste.afirmar(not public.uniforme_valido(teste.uniforme() || jsonb_build_object('patrocinio', repeat('x', 25))), 'Patrocinio ate 24 letras');
select teste.afirmar(not public.uniforme_valido(teste.uniforme() || '{"calcao": 3}'), 'Calcao so 0, 1 ou 2');
select teste.afirmar(not public.uniforme_valido(teste.uniforme() || '{"meiao": "1"}'), 'Meiao e numero, nao texto');
select teste.afirmar(not public.uniforme_valido(teste.uniforme() || '{"extra": "x"}'), 'Chave desconhecida e invalida');
select teste.afirmar(not public.uniforme_valido('[1, 2, 3]'), 'Lista nao e uniforme');
select teste.esperar_erro($$select public.salvar_identidade_clube(teste.clube('BFC'),
  'Bia FC', 'BFC', 'RJ', 'Rio de Janeiro', -22.91, -43.17, 1923, '', 'Alçapão', teste.escudo(), null, teste.uniforme(), '{}')$$, 'Uniforme inválido');
select teste.esperar_erro($$select public.salvar_identidade_clube(teste.clube('BFC'),
  'Bia FC', 'BFC', 'RJ', 'Rio de Janeiro', -22.91, -43.17, 1923, '', 'Alçapão', teste.escudo(), null,
  teste.uniforme() || jsonb_build_object('patrocinio', repeat('x', 300)), teste.uniforme())$$, 'Uniforme inválido');

-- quem nao e o tecnico do clube nao mexe (nem o criador da liga)
select teste.como('00000000-0000-0000-0000-00000000000c');
select teste.esperar_erro($$select public.salvar_identidade_clube(teste.clube('BFC'),
  'Roubado FC', 'ROU', 'RJ', 'Rio de Janeiro', -22.91, -43.17, 1923, '', 'Alçapão', teste.escudo(), null, teste.uniforme(), teste.uniforme())$$, 'Só o técnico');
select teste.esperar_erro($$select public.salvar_identidade_clube(teste.clube('AAA'),
  'Da IA FC', 'DIA', 'SP', 'Campinas', -22.9, -47.06, 1923, '', 'Alçapão', teste.escudo(), null, teste.uniforme(), teste.uniforme())$$, 'Só o técnico');
-- assumir vaga tambem exige escudo no formato leve
select teste.esperar_erro($$select public.assumir_vaga(teste.clube('AAA'),
  'Zeca FC', 'ZZZ', 'SP', 'Campinas', 0, 0, '{"versao": 2, "pixels": "gigante"}', teste.uniforme(), teste.uniforme())$$, 'Escudo inválido');
select teste.esperar_erro($$select public.assumir_vaga(teste.clube('AAA'),
  'Zeca FC', 'ZZZ', 'SP', 'Campinas', 0, 0, teste.escudo(), '{}', '{}')$$, 'Uniforme inválido');

-- pre-temporada (Mercado fechado, rodada 0): edicao ainda livre, sem gastar a vez
reset role;
update public.ligas set status = 'temporada', temporada_atual = 1, rodada_atual = 0 where codigo = 'ABC234';
set role authenticated;
select teste.como('00000000-0000-0000-0000-00000000000b');
select teste.afirmar(
  (select identidade_editada_temporada from public.salvar_identidade_clube(teste.clube('BFC'),
    'Bia FC', 'BFC', 'RJ', 'Rio de Janeiro', -22.91, -43.17, 1923, '', 'Alçapão da Bia', teste.escudo(), null, teste.uniforme(), teste.uniforme())) is null,
  'Na pre-temporada (rodada 0) a identidade continua livre');

-- campeonato rolando: cidade fixa e 1 mudanca por temporada
reset role;
update public.ligas set status = 'temporada', temporada_atual = 1, rodada_atual = 1 where codigo = 'ABC234';
set role authenticated;
select teste.como('00000000-0000-0000-0000-00000000000b');
select teste.esperar_erro($$select public.salvar_identidade_clube(teste.clube('BFC'),
  'Bia FC', 'BFC', 'SP', 'Campinas', -22.9, -47.06, 1923, '', 'Alçapão da Bia', teste.escudo(), null, teste.uniforme(), teste.uniforme())$$, 'cidade do clube não muda');
select teste.afirmar(
  (select identidade_editada_temporada from public.salvar_identidade_clube(teste.clube('BFC'),
    'Bia Esporte Clube', 'BEC', 'RJ', 'Rio de Janeiro', -22.91, -43.17, 1923, 'Nova fase', 'Alçapão da Bia', teste.escudo('d'), null, teste.uniforme(), teste.uniforme())) = 1,
  'Com o campeonato rolando, a mudanca gasta a vez da temporada 1');
select teste.esperar_erro($$select public.salvar_identidade_clube(teste.clube('BEC'),
  'Bia de Novo', 'BEC', 'RJ', 'Rio de Janeiro', -22.91, -43.17, 1923, '', 'Alçapão da Bia', teste.escudo(), null, teste.uniforme(), teste.uniforme())$$, 'já mudou a identidade nesta temporada');
reset role;
update public.ligas set temporada_atual = 2 where codigo = 'ABC234';
set role authenticated;
select teste.como('00000000-0000-0000-0000-00000000000b');
select teste.afirmar(
  (select identidade_editada_temporada from public.salvar_identidade_clube(teste.clube('BEC'),
    'Bia de Novo', 'BEC', 'RJ', 'Rio de Janeiro', -22.91, -43.17, 1923, '', 'Alçapão da Bia', teste.escudo(), null, teste.uniforme(), teste.uniforme())) = 2,
  'Na temporada seguinte a mudanca libera de novo');

-- 10. Sair da liga e apagar a liga
reset role;
insert into auth.users values ('00000000-0000-0000-0000-00000000000d'), ('00000000-0000-0000-0000-00000000000e');
set role authenticated;
select teste.como('00000000-0000-0000-0000-00000000000d');
select public.entrar_com_apelido('Dani', '4321');
insert into public.ligas (codigo, nome, criador_id, seed) values ('SAI234', 'Liga de Saida', '00000000-0000-0000-0000-00000000000d', 7);
insert into public.clubes (liga_id, divisao, vaga, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva)
select l.id, 'C', v, 'Saida ' || v, case v when 1 then 'SAA' else 'SAB' end, 'SP', 'Campinas', -22.9, -47.06, '{}', '{}', '{}'
from public.ligas l, generate_series(1, 2) v where l.codigo = 'SAI234';
select public.assumir_vaga(teste.clube('SAA'), 'Dani FC', 'DFC', 'SP', 'Campinas', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme());
select teste.como('00000000-0000-0000-0000-00000000000e');
select public.entrar_com_apelido('Edu', '4321');
select public.assumir_vaga(teste.clube('SAB'), 'Edu FC', 'EFC', 'SP', 'Campinas', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme());

-- quem criou nao "sai": apaga
select teste.como('00000000-0000-0000-0000-00000000000d');
select teste.esperar_erro($$select public.sair_da_liga(teste.liga('SAI234'))$$, 'para sair, apague a liga');
-- so o criador apaga, e digitando o codigo certo
select teste.como('00000000-0000-0000-0000-00000000000e');
select teste.esperar_erro($$select public.apagar_liga(teste.liga('SAI234'), 'SAI234')$$, 'Só quem criou a liga');
select teste.como('00000000-0000-0000-0000-00000000000d');
select teste.esperar_erro($$select public.apagar_liga(teste.liga('SAI234'), 'ERRADO')$$, 'Digite o código');

-- o amigo sai no lobby: a vaga volta para a IA, sem dinheiro e sem extrato
select teste.como('00000000-0000-0000-0000-00000000000e');
select public.sair_da_liga(teste.liga('SAI234'));
select teste.afirmar(
  (select dono_id is null and eh_ia and caixa = 0 and not forja_concluida from public.clubes where sigla = 'EFC'),
  'Quem sai devolve o clube para a IA');
select teste.afirmar(
  not exists (select 1 from public.extrato_financeiro where clube_id = teste.clube('EFC')),
  'O orcamento de quem saiu nao fica no extrato');
select teste.esperar_erro($$select public.sair_da_liga(teste.liga('SAI234'))$$, 'não comanda nenhum clube');
-- a vaga fica livre: entra de novo e recebe o orcamento uma vez so
select teste.afirmar(
  (select caixa from public.assumir_vaga(teste.clube('EFC'), 'Edu de Volta', 'EDV', 'SP', 'Campinas', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme())) = 63000000,
  'A vaga devolvida pode ser assumida de novo');
select teste.afirmar(
  (select count(*) from public.extrato_financeiro where clube_id = teste.clube('EDV')) = 1,
  'O orcamento entra uma vez so no extrato');

-- com a liga rolando: ninguem sai, e o criador nao apaga o jogo dos amigos
reset role;
update public.ligas set status = 'temporada' where codigo = 'SAI234';
set role authenticated;
select teste.esperar_erro($$select public.sair_da_liga(teste.liga('SAI234'))$$, 'não dá mais para sair');
select teste.como('00000000-0000-0000-0000-00000000000d');
select teste.esperar_erro($$select public.apagar_liga(teste.liga('SAI234'), 'sai234')$$, 'Outros técnicos já estão jogando');
-- sozinho na liga, o criador apaga a qualquer momento (codigo vale em minusculas) e tudo sai junto
reset role;
update public.clubes set dono_id = null, eh_ia = true where sigla = 'EDV';
set role authenticated;
select teste.como('00000000-0000-0000-0000-00000000000d');
select public.apagar_liga(teste.liga('SAI234'), ' sai234 ');
reset role;
select teste.afirmar(not exists (select 1 from public.ligas where codigo = 'SAI234'), 'A liga apagada some');
select teste.afirmar(not exists (select 1 from public.clubes where sigla in ('DFC', 'EDV')), 'Os clubes da liga apagada somem junto');
set role authenticated;

-- 11. Arquetipo do tecnico: contrato definitivo
select teste.como('00000000-0000-0000-0000-00000000000b');
select teste.afirmar(
  (select arquetipo from public.definir_arquetipo((select id from public.clubes where dono_id = '00000000-0000-0000-0000-00000000000b' order by id limit 1), 'olheiro')) = 'olheiro',
  'O tecnico assina o contrato do arquetipo');
select teste.afirmar(
  (select arquetipo from public.definir_arquetipo((select id from public.clubes where dono_id = '00000000-0000-0000-0000-00000000000b' order by id limit 1), 'olheiro')) = 'olheiro',
  'Assinar de novo o mesmo arquetipo nao muda nada');
select teste.esperar_erro($$select public.definir_arquetipo((select id from public.clubes where dono_id = '00000000-0000-0000-0000-00000000000b' order by id limit 1), 'negociador')$$, 'O arquétipo é definitivo');
select teste.esperar_erro($$select public.definir_arquetipo((select id from public.clubes where dono_id = '00000000-0000-0000-0000-00000000000b' order by id limit 1), 'presidente')$$, 'Arquétipo inválido');
select teste.esperar_erro($$select public.definir_arquetipo((select id from public.clubes where dono_id = '00000000-0000-0000-0000-00000000000b' order by id limit 1), null)$$, 'Arquétipo inválido');
-- ninguem assina pelo clube dos outros, nem por clube da IA
select teste.como('00000000-0000-0000-0000-00000000000a');
select teste.esperar_erro($$select public.definir_arquetipo((select id from public.clubes where dono_id = '00000000-0000-0000-0000-00000000000b' order by id limit 1), 'paizao')$$, 'Só o técnico do clube');
select teste.esperar_erro($$select public.definir_arquetipo((select id from public.clubes where dono_id is null limit 1), 'paizao')$$, 'Só o técnico do clube');
select teste.esperar_erro($$select public.definir_arquetipo('00000000-0000-0000-0000-000000000099', 'paizao')$$, 'Clube não encontrado');
reset role;
select teste.afirmar(
  (select arquetipo from public.clubes where dono_id = '00000000-0000-0000-0000-00000000000b' order by id limit 1) = 'olheiro',
  'O contrato continua o mesmo depois das tentativas de troca');
set role authenticated;

-- visitante sem login nao chama
reset role;
set role anon;
select teste.como(null);
select teste.esperar_erro($$select public.definir_arquetipo((select id from public.clubes limit 1), 'olheiro')$$, 'permission denied');
select teste.esperar_erro($$select public.salvar_identidade_clube((select id from public.clubes limit 1),
  'Anon FC', 'ANO', 'RJ', 'Rio de Janeiro', -22.91, -43.17, 1923, '', 'Alçapão', teste.escudo(), null, teste.uniforme(), teste.uniforme())$$, 'permission denied');

reset role;
select 'Todos os testes do banco passaram' as resultado;
