-- =====================================================================
-- Vaga automatica do Lobby (pedido do dono em 2027-01-02). Roda depois de teste_regras.sql (usa as
-- funcoes do schema "teste"). Mesma ordem de src/lib/vagaAutomatica.test.ts: o clube mais fraco da
-- Serie C ainda da IA sai primeiro; empate pela vaga menor; ficticio (sem forca) conta como 0.
-- =====================================================================
\set ON_ERROR_STOP 1
set client_min_messages = warning;

reset role;
insert into auth.users values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000a2'),
  ('00000000-0000-0000-0000-0000000000a3'),
  ('00000000-0000-0000-0000-0000000000a4');
set role authenticated;
select teste.como('00000000-0000-0000-0000-0000000000a1');
select public.entrar_com_apelido('Ana Vaga', '1111');
select teste.como('00000000-0000-0000-0000-0000000000a2');
select public.entrar_com_apelido('Bia Vaga', '2222');
select teste.como('00000000-0000-0000-0000-0000000000a3');
select public.entrar_com_apelido('Caio Vaga', '3333');
select teste.como('00000000-0000-0000-0000-0000000000a4');
select public.entrar_com_apelido('Davi Vaga', '4444');

-- Serie C com 3 clubes da IA (forcas 60, 52 e 52) e 1 da Serie B (forca 40, nunca entra)
reset role;
insert into public.ligas (codigo, nome, criador_id, seed) values ('VGA234', 'Liga da Vaga', '00000000-0000-0000-0000-0000000000a1', 9);
insert into public.clubes (liga_id, divisao, vaga, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva, forca_real)
select l.id, d, v, 'Clube ' || s, s, 'SP', 'Campinas', -22.9, -47.06, teste.escudo(), teste.uniforme(), teste.uniforme(), f
from public.ligas l, (values ('C', 1, 'VGA', 60), ('C', 2, 'VGB', 52), ('C', 3, 'VGC', 52), ('B', 1, 'VGD', 40)) as x(d, v, s, f)
where l.codigo = 'VGA234';
set role authenticated;

select teste.como('00000000-0000-0000-0000-0000000000a1');
select teste.afirmar(
  (select vaga from public.assumir_vaga_automatica(teste.liga('VGA234'), 'Ana FC', 'ANA', 'SP', 'Campinas', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme())) = 2,
  'Ana entra no lugar do mais fraco (forca 52, vaga 2: desempate pela vaga menor)');
select teste.esperar_erro(
  $$select public.assumir_vaga_automatica(teste.liga('VGA234'), 'Ana Dois', 'ANB', 'SP', 'Campinas', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme())$$,
  'já comanda');

select teste.como('00000000-0000-0000-0000-0000000000a2');
select teste.afirmar(
  (select vaga from public.assumir_vaga_automatica(teste.liga('VGA234'), 'Bia FC', 'BIA', 'SP', 'Campinas', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme())) = 3,
  'Bia pega o proximo (forca 52, vaga 3), nunca o clube da Ana');

select teste.como('00000000-0000-0000-0000-0000000000a3');
select teste.afirmar(
  (select vaga from public.assumir_vaga_automatica(teste.liga('VGA234'), 'Caio FC', 'CAI', 'SP', 'Campinas', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme())) = 1,
  'Caio fica com o ultimo da Serie C (forca 60)');

select teste.como('00000000-0000-0000-0000-0000000000a4');
select teste.esperar_erro(
  $$select public.assumir_vaga_automatica(teste.liga('VGA234'), 'Davi FC', 'DAV', 'SP', 'Campinas', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme())$$,
  'Não sobrou vaga');

reset role;
select teste.afirmar((select dono_id from public.clubes where sigla = 'VGD') is null, 'O clube da Serie B continua da IA');
select teste.afirmar((select count(*) from public.clubes c where c.liga_id = teste.liga('VGA234') and c.dono_id is not null) = 3, '3 tecnicos, 3 clubes');
set role authenticated;

\echo 'teste_vaga_automatica.sql: OK'
