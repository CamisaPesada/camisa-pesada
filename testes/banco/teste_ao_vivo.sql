-- =====================================================================
-- Testes da partida ao vivo entre amigos (ao_vivo_entrar, ao_vivo_sincronizar e
-- ao_vivo_assumir_ausente): fronteiras, ordens no passo certo, escolhas secretas do penalti,
-- quem sumiu e o resultado gravado. Roda depois de teste_regras.sql (usa o schema "teste").
-- Mesma conta de src/lib/motor/sincronia.ts e src/dados/aoVivoLocal.ts.
-- Usuarios desta bateria: ...0091 a ...0093.
-- =====================================================================
\set ON_ERROR_STOP 1
set client_min_messages = warning;

reset role;
insert into auth.users values
  ('00000000-0000-0000-0000-000000000091'),
  ('00000000-0000-0000-0000-000000000092'),
  ('00000000-0000-0000-0000-000000000093');
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000091');
select public.entrar_com_apelido('Ana Ao Vivo', '1111');
select teste.como('00000000-0000-0000-0000-000000000092');
select public.entrar_com_apelido('Bia Ao Vivo', '2222');
select teste.como('00000000-0000-0000-0000-000000000093');
select public.entrar_com_apelido('Caio de Fora', '3333');

-- Liga pequena em temporada: Ana x Bia na rodada 1 e um jogo da Ana contra a IA na rodada 2
reset role;
insert into public.ligas (codigo, nome, criador_id, seed, status, rodada_atual) values ('VIVO23', 'Liga Ao Vivo', '00000000-0000-0000-0000-000000000091', 42, 'temporada', 1);
insert into public.clubes (liga_id, divisao, vaga, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva, dono_id, eh_ia)
select l.id, 'C', v, n, s, 'SP', 'Campinas', -22.9, -47.06, teste.escudo(), teste.uniforme(), teste.uniforme(), d::uuid, d is null
from public.ligas l, (values (1, 'Ana FC', 'ANA', '00000000-0000-0000-0000-000000000091'), (2, 'Bia FC', 'BIA', '00000000-0000-0000-0000-000000000092'), (3, 'Robo FC', 'ROB', null)) as x(v, n, s, d)
where l.codigo = 'VIVO23';
insert into public.partidas (liga_id, temporada, rodada, divisao, mandante_id, visitante_id, seed)
select l.id, 1, 1, 'C', (select id from public.clubes where sigla = 'ANA' and liga_id = l.id), (select id from public.clubes where sigla = 'BIA' and liga_id = l.id), 7
from public.ligas l where l.codigo = 'VIVO23';
insert into public.partidas (liga_id, temporada, rodada, divisao, mandante_id, visitante_id, seed)
select l.id, 1, 1, 'C', (select id from public.clubes where sigla = 'ROB' and liga_id = l.id), (select id from public.clubes where sigla = 'ANA' and liga_id = l.id), 8
from public.ligas l where l.codigo = 'VIVO23';
-- a Ana nao joga duas vezes na rodada de verdade: o jogo contra a IA fica so para testar a recusa
update public.partidas set rodada = 2 where seed = 8 and liga_id = (select id from public.ligas where codigo = 'VIVO23');
create temporary table jv as
select p.id, p.seed from public.partidas p join public.ligas l on l.id = p.liga_id where l.codigo = 'VIVO23';
grant select on jv to authenticated;
set role authenticated;

-- 1. Entrar: so os tecnicos do jogo, so jogo entre dois tecnicos, so com a rodada comecada
select teste.como('00000000-0000-0000-0000-000000000093');
select teste.esperar_erro($$select public.ao_vivo_entrar((select id from jv where seed = 7), 'v1')$$, 'Só os técnicos');
select teste.como('00000000-0000-0000-0000-000000000091');
select teste.esperar_erro($$select public.ao_vivo_entrar((select id from jv where seed = 8), 'v1')$$, 'só entre dois técnicos');
select teste.esperar_erro($$select public.ao_vivo_sincronizar((select id from jv where seed = 7), '[]'::jsonb, 0, 0)$$, 'Entre em campo');
reset role;
insert into public.rodadas_sala (liga_id, temporada, rodada) select id, 1, 1 from public.ligas where codigo = 'VIVO23';
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000091');
select teste.esperar_erro($$select public.ao_vivo_entrar((select id from jv where seed = 7), 'v1')$$, 'ainda não começou');
reset role;
update public.rodadas_sala set comeca_em = clock_timestamp() - interval '1 second' where liga_id = (select id from public.ligas where codigo = 'VIVO23');
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000091');
select teste.afirmar((select (r -> 'lado')::int = 0 and r -> 'fronteiras' = '[-1, -1]'::jsonb and r -> 'versoes' = '["v1", null]'::jsonb
  from (select public.ao_vivo_entrar((select id from jv where seed = 7), 'v1') as r) x), 'Ana entra como mandante');
select teste.como('00000000-0000-0000-0000-000000000092');
select teste.afirmar((select (r -> 'lado')::int = 1 and r -> 'versoes' = '["v1", "v2"]'::jsonb
  from (select public.ao_vivo_entrar((select id from jv where seed = 7), 'v2') as r) x), 'Bia entra como visitante (versao diferente fica registrada)');

-- 2. Ordens: so do proprio lado, tipos conhecidos, valem no passo seguinte a fronteira
select teste.esperar_erro($$select public.ao_vivo_sincronizar((select id from jv where seed = 7), '[{"tipo": "plano", "time": 0, "plano": 1}]'::jsonb, null, 0)$$, 'Ordem inválida');
select teste.esperar_erro($$select public.ao_vivo_sincronizar((select id from jv where seed = 7), '[{"tipo": "hackear", "time": 1}]'::jsonb, null, 0)$$, 'Ordem inválida');
select teste.esperar_erro($$select public.ao_vivo_sincronizar((select id from jv where seed = 7), '{"tipo": "plano"}'::jsonb, null, 0)$$, 'Ordens inválidas');
select teste.esperar_erro($$select public.ao_vivo_sincronizar((select id from jv where seed = 7), '[]'::jsonb, 2, 0)$$, 'fora de ordem');
select teste.afirmar((select (public.ao_vivo_sincronizar((select id from jv where seed = 7), '[{"tipo": "plano", "time": 1, "plano": 1}]'::jsonb, null, 0) ->> 'passoDosComandos')::int = 0), 'Ordem da Bia antes de fechar: passo 0');
-- Bia fecha o passo 0; a proxima ordem dela vale no passo 1
select public.ao_vivo_sincronizar((select id from jv where seed = 7), '[]'::jsonb, 0, 0);
select teste.afirmar((select (public.ao_vivo_sincronizar((select id from jv where seed = 7), '[{"tipo": "tatica", "time": 1, "tatica": {"postura": "ofensivo"}}]'::jsonb, null, 0) ->> 'passoDosComandos')::int = 1), 'Ordem depois de fechar: passo 1');
-- Fechar de novo o mesmo passo nao muda nada
select teste.afirmar((select public.ao_vivo_sincronizar((select id from jv where seed = 7), '[]'::jsonb, 0, 0) -> 'fronteiras' = '[-1, 0]'::jsonb), 'Fronteiras: Ana -1, Bia 0');

-- 3. Escolha secreta do penalti: a Ana so ve a da Bia depois que as duas fecharam o passo
select public.ao_vivo_sincronizar((select id from jv where seed = 7), '[{"tipo": "penalti_goleiro", "time": 1, "escolha": {"zona": "dir_alta", "postura": "esperar"}}]'::jsonb, null, 0);
select public.ao_vivo_sincronizar((select id from jv where seed = 7), '[]'::jsonb, 1, 0);
select teste.como('00000000-0000-0000-0000-000000000091');
select teste.afirmar((select jsonb_array_length(r -> 'comandos') = 2
  and not exists (select 1 from jsonb_array_elements(r -> 'comandos') c where c -> 'comando' ->> 'tipo' = 'penalti_goleiro')
  from (select public.ao_vivo_sincronizar((select id from jv where seed = 7), '[]'::jsonb, null, 0) as r) x), 'Ana nao ve a escolha secreta antes de fechar');
select public.ao_vivo_sincronizar((select id from jv where seed = 7), '[]'::jsonb, 0, 0);
select teste.afirmar((select not exists (select 1 from jsonb_array_elements(r -> 'comandos') c where c -> 'comando' ->> 'tipo' = 'penalti_goleiro')
  from (select public.ao_vivo_sincronizar((select id from jv where seed = 7), '[]'::jsonb, null, 0) as r) x), 'Passo 1 ainda aberto para a Ana: segredo guardado');
select public.ao_vivo_sincronizar((select id from jv where seed = 7), '[]'::jsonb, 1, 0);
select teste.afirmar((select exists (select 1 from jsonb_array_elements(r -> 'comandos') c where c -> 'comando' ->> 'tipo' = 'penalti_goleiro')
  from (select public.ao_vivo_sincronizar((select id from jv where seed = 7), '[]'::jsonb, null, 0) as r) x), 'Os dois fecharam o passo 1: a escolha aparece');
select teste.afirmar((select jsonb_array_length(public.ao_vivo_sincronizar((select id from jv where seed = 7), '[]'::jsonb, null, 1) -> 'comandos') = 2), 'Pedir desde o passo 1 traz so as ordens do passo 1');

-- 4. Quem sumiu: so depois de 45 s sem sinal; as ordens que ainda nao valiam caem
select teste.como('00000000-0000-0000-0000-000000000092');
select public.ao_vivo_sincronizar((select id from jv where seed = 7), '[{"tipo": "plano", "time": 1, "plano": 0}]'::jsonb, null, 0);
select teste.como('00000000-0000-0000-0000-000000000091');
select teste.esperar_erro($$select public.ao_vivo_assumir_ausente((select id from jv where seed = 7))$$, 'ainda está no jogo');
reset role;
update public.partidas_ao_vivo set sinal_visitante = clock_timestamp() - interval '50 seconds' where partida_id = (select id from jv where seed = 7);
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000091');
select teste.afirmar((select r -> 'ausentes' = '[false, true]'::jsonb from (select public.ao_vivo_assumir_ausente((select id from jv where seed = 7)) as r) x), 'Bia ausente: o Auxiliar assume');
select teste.afirmar((select passoLiberado from (select (r -> 'fronteiras' ->> 0)::int >= 1 as passoLiberado from (select public.ao_vivo_sincronizar((select id from jv where seed = 7), '[]'::jsonb, null, 0) as r) y) x), 'Ana segue sem esperar');
reset role;
select teste.afirmar(not exists (select 1 from public.partida_comandos where partida_id = (select id from jv where seed = 7) and lado = 1 and passo > 1), 'Ordem da Bia que ainda nao valia caiu');
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000092');
select teste.esperar_erro($$select public.ao_vivo_sincronizar((select id from jv where seed = 7), '[]'::jsonb, 2, 0)$$, 'Auxiliar assumiu');
-- A Ana jogou ate o passo 5; a Bia volta e retoma dali
select teste.como('00000000-0000-0000-0000-000000000091');
select public.ao_vivo_sincronizar((select id from jv where seed = 7), '[]'::jsonb, s, 0) from generate_series(2, 5) s;
select teste.como('00000000-0000-0000-0000-000000000092');
select teste.afirmar((select r -> 'ausentes' = '[false, false]'::jsonb and r -> 'fronteiras' = '[5, 5]'::jsonb
  from (select public.ao_vivo_entrar((select id from jv where seed = 7), 'v1') as r) x), 'Bia volta ao comando no passo da Ana');
select teste.afirmar((select (public.ao_vivo_sincronizar((select id from jv where seed = 7), '[{"tipo": "plano", "time": 1, "plano": 1}]'::jsonb, null, 0) ->> 'passoDosComandos')::int = 6), 'Ordem nova da Bia vale no passo 6');

-- 5. Resultado ao vivo entre amigos vale (sem ser pela Prancheta), uma vez so
select public.registrar_partida((select id from jv where seed = 7), '{"golsMandante": 1, "golsVisitante": 1, "gols": [{"minuto": 10, "time": 0, "jogadorId": "a", "nome": "A"}, {"minuto": 70, "time": 1, "jogadorId": "b", "nome": "B"}], "automatico": false}'::jsonb);
select teste.afirmar((select status = 'encerrada' and not automatico from public.partidas where id = (select id from jv where seed = 7)), 'Jogo ao vivo entre amigos gravado');
select teste.como('00000000-0000-0000-0000-000000000091');
select teste.esperar_erro($$select public.registrar_partida((select id from jv where seed = 7), '{"golsMandante": 1, "golsVisitante": 1, "gols": [{"minuto": 10, "time": 0, "jogadorId": "a", "nome": "A"}, {"minuto": 70, "time": 1, "jogadorId": "b", "nome": "B"}]}'::jsonb)$$, 'já terminou');
select teste.esperar_erro($$select public.ao_vivo_sincronizar((select id from jv where seed = 7), '[{"tipo": "plano", "time": 0, "plano": 1}]'::jsonb, null, 0)$$, 'já terminou');
select teste.esperar_erro($$select public.ao_vivo_entrar((select id from jv where seed = 7), 'v1')$$, 'já terminou');

-- 6. O navegador nao le nem mexe nas tabelas do jogo ao vivo direto
select teste.esperar_erro($$select * from public.partida_comandos$$, 'permission denied');
select teste.esperar_erro($$select * from public.partidas_ao_vivo$$, 'permission denied');
select teste.esperar_erro($$update public.partidas_ao_vivo set ausente_mandante = true$$, 'permission denied');
select teste.esperar_erro($$insert into public.partida_comandos (partida_id, lado, passo, comando) values (gen_random_uuid(), 0, 0, '{}')$$, 'permission denied');
select teste.esperar_erro($$select public.ao_vivo_foto(null::public.partidas_ao_vivo, 0::smallint, 0)$$, 'permission denied');
set role anon;
select teste.esperar_erro($$select public.ao_vivo_entrar(gen_random_uuid(), 'v1')$$, 'permission denied');
select teste.esperar_erro($$select public.ao_vivo_sincronizar(gen_random_uuid(), '[]'::jsonb, null, 0)$$, 'permission denied');
select teste.esperar_erro($$select public.ao_vivo_assumir_ausente(gen_random_uuid())$$, 'permission denied');
reset role;
select 'teste_ao_vivo: ok' as resultado;
