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
update public.partidas set rodada = 2 where seed = 8 and liga_id = teste.liga('VIVO23');
create temporary table jv as
select p.id, p.seed from public.partidas p join public.ligas l on l.id = p.liga_id where l.codigo = 'VIVO23';
grant select on jv to authenticated;
create temporary table jc as select c.id, c.sigla from public.clubes c join public.ligas l on l.id = c.liga_id where l.codigo = 'VIVO23';
grant select on jc to authenticated;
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
update public.rodadas_sala set comeca_em = clock_timestamp() - interval '1 second' where liga_id = teste.liga('VIVO23');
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

-- 5. "So ver o resultado" (pela Prancheta) nao atropela o classico que esta rolando ao vivo
select teste.esperar_erro($$select public.registrar_partida((select id from jv where seed = 7), '{"golsMandante": 0, "golsVisitante": 0, "gols": [], "automatico": true}'::jsonb)$$, 'rolando ao vivo');
-- Prancheta travada com o classico da rodada rolando (auditoria OT-05)
select teste.esperar_erro($$select public.salvar_prancheta((select id from jc where sigla = 'BIA'), '{"planos": []}'::jsonb)$$, 'prancheta fica travada');
-- Condicao com forma errada e recusada
select teste.esperar_erro($$select public.registrar_partida((select id from jv where seed = 7), '{"golsMandante": 0, "golsVisitante": 0, "gols": [], "automatico": false, "condicao": [{"id": "x", "energia": 140, "amarelos": 0, "vermelho": false, "lesao": 0}]}'::jsonb)$$, 'Resultado inválido');

-- Jogadores para conferir energia, lesoes e suspensoes (Marco 6)
reset role;
insert into public.jogadores (liga_id, clube_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado, energia, lesao_rodadas, suspenso_rodadas, cartoes_amarelos)
select l.id, c.id, x.n, 'MEI', 60, 60, 25, 1000000, 15000, 1000000, x.e, x.les, x.sus, x.ama
from public.ligas l
join (values ('ANA', 'Ana Pendurado', 100, 0, 0, 2), ('ANA', 'Ana Machuca', 100, 0, 0, 0), ('BIA', 'Bia Expulsa', 100, 0, 0, 1),
             ('BIA', 'Bia Cumpre', 100, 0, 1, 0), ('BIA', 'Bia No DM', 50, 2, 0, 0), ('ROB', 'Robo Intruso', 40, 0, 0, 0)) as x(s, n, e, les, sus, ama) on true
join public.clubes c on c.liga_id = l.id and c.sigla = x.s
where l.codigo = 'VIVO23';
update public.clubes set estadio_ct = 3 where sigla = 'BIA' and liga_id = teste.liga('VIVO23');
create temporary table jj as select j.id, j.nome from public.jogadores j join public.ligas l on l.id = j.liga_id where l.codigo = 'VIVO23';
grant select on jj to authenticated;
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000092');

-- Resultado ao vivo entre amigos: vale quando os dois navegadores mandam o mesmo placar (auditoria OT-04)
create temporary table sumula as select jsonb_build_object(
  'golsMandante', 1, 'golsVisitante', 1, 'automatico', false,
  'gols', '[{"minuto": 10, "time": 0, "jogadorId": "a", "nome": "A"}, {"minuto": 70, "time": 1, "jogadorId": "b", "nome": "B"}]'::jsonb,
  'condicao', jsonb_build_array(
    jsonb_build_object('id', (select id from jj where nome = 'Ana Pendurado'), 'energia', 55, 'amarelos', 1, 'vermelho', false, 'lesao', 0),
    jsonb_build_object('id', (select id from jj where nome = 'Ana Machuca'), 'energia', 70, 'amarelos', 0, 'vermelho', false, 'lesao', 3),
    jsonb_build_object('id', (select id from jj where nome = 'Bia Expulsa'), 'energia', 80, 'amarelos', 0, 'vermelho', true, 'lesao', 0),
    jsonb_build_object('id', (select id from jj where nome = 'Robo Intruso'), 'energia', 0, 'amarelos', 2, 'vermelho', false, 'lesao', 9),
    jsonb_build_object('id', 'base-x-MEI-1', 'energia', 10, 'amarelos', 0, 'vermelho', false, 'lesao', 0))) as r;
grant select on sumula to authenticated;
select public.registrar_partida((select id from jv where seed = 7), (select r from sumula));
select teste.afirmar((select status <> 'encerrada' from public.partidas where id = (select id from jv where seed = 7)), 'So a Bia mandou: o jogo espera a Ana');
select public.registrar_partida((select id from jv where seed = 7), (select r from sumula));
select teste.afirmar((select status <> 'encerrada' from public.partidas where id = (select id from jv where seed = 7)), 'Mandar de novo continua esperando');
select teste.como('00000000-0000-0000-0000-000000000091');
-- Placar diferente: os dois navegadores nao bateram, ninguem grava sozinho (o criador decide)
select public.registrar_partida((select id from jv where seed = 7), '{"golsMandante": 2, "golsVisitante": 0, "gols": [{"minuto": 10, "time": 0, "jogadorId": "a", "nome": "A"}, {"minuto": 20, "time": 0, "jogadorId": "a", "nome": "A"}]}'::jsonb);
select teste.afirmar((select status <> 'encerrada' from public.partidas where id = (select id from jv where seed = 7)), 'Placares diferentes: nada gravado');
select teste.esperar_erro($$select public.registrar_partida((select id from jv where seed = 7), (select r from sumula))$$, 'não bateram');
-- (o teste desfaz o conflito para seguir com o placar combinado)
reset role;
update public.partidas_ao_vivo set proposto_lado = 1 where partida_id = (select id from jv where seed = 7);
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000091');
select public.registrar_partida((select id from jv where seed = 7), (select r from sumula));
select teste.afirmar((select status = 'encerrada' and not automatico and gravado_por = '00000000-0000-0000-0000-000000000091' from public.partidas where id = (select id from jv where seed = 7)), 'Os dois mandaram o mesmo placar: jogo gravado');
select teste.afirmar(not exists (select 1 from public.avisos_clube where tipo = 'jogo_por_voce' and liga_id = teste.liga('VIVO23')), 'Os dois jogaram: ninguem recebe aviso de jogo gravado sem ele');
select public.salvar_prancheta((select id from jc where sigla = 'ANA'), '{"planos": []}'::jsonb);
select teste.esperar_erro($$select public.registrar_partida((select id from jv where seed = 7), '{"golsMandante": 1, "golsVisitante": 1, "gols": [{"minuto": 10, "time": 0, "jogadorId": "a", "nome": "A"}, {"minuto": 70, "time": 1, "jogadorId": "b", "nome": "B"}]}'::jsonb)$$, 'já terminou');
select teste.esperar_erro($$select public.ao_vivo_sincronizar((select id from jv where seed = 7), '[{"tipo": "plano", "time": 0, "plano": 1}]'::jsonb, null, 0)$$, 'já terminou');
select teste.esperar_erro($$select public.ao_vivo_entrar((select id from jv where seed = 7), 'v1')$$, 'já terminou');

-- Fecha a rodada: a condicao passa para a rodada seguinte (condicaoDepoisDaRodada em condicao.ts)
select public.concluir_rodada(teste.liga('VIVO23'), 1, '[]'::jsonb);
select teste.afirmar((select energia = 90 and suspenso_rodadas = 1 and cartoes_amarelos = 0 from public.jogadores where id = (select id from jj where nome = 'Ana Pendurado')), '3o amarelo: suspenso 1 jogo, energia 55 + 35 do CT 1');
select teste.afirmar((select lesao_rodadas = 3 and energia = 100 from public.jogadores where id = (select id from jj where nome = 'Ana Machuca')), 'Lesao de 3 rodadas no CT 1');
select teste.afirmar((select suspenso_rodadas = 1 and cartoes_amarelos = 1 and energia = 100 from public.jogadores where id = (select id from jj where nome = 'Bia Expulsa')), 'Vermelho: 1 jogo, amarelos antigos ficam');
select teste.afirmar((select suspenso_rodadas = 0 from public.jogadores where id = (select id from jj where nome = 'Bia Cumpre')), 'Suspensao cumprida no jogo do clube');
select teste.afirmar((select lesao_rodadas = 1 and energia = 92 from public.jogadores where id = (select id from jj where nome = 'Bia No DM')), 'Lesao anda 1 rodada e o CT 3 recupera 42');
select teste.afirmar((select lesao_rodadas = 0 and cartoes_amarelos = 0 and energia = 75 from public.jogadores where id = (select id from jj where nome = 'Robo Intruso')), 'Jogador de fora do jogo nao recebe a condicao; recupera 35');
-- Tracos em 3 jogos: quem entrou em campo soma 1 jogo pelo clube; o intruso (de outro clube) nao soma
select teste.afirmar((select jogos_no_clube = 1 from public.jogadores where id = (select id from jj where nome = 'Ana Pendurado')), 'Entrou em campo: 1 jogo pelo clube');
select teste.afirmar((select jogos_no_clube = 0 from public.jogadores where id = (select id from jj where nome = 'Robo Intruso')), 'Jogador de fora do jogo nao soma jogo');
select teste.afirmar((select jogos_no_clube = 0 from public.jogadores where id = (select id from jj where nome = 'Bia Cumpre')), 'Quem nao entrou nao soma jogo');
select teste.afirmar((select jogos_temporada = 1 from public.jogadores where id = (select id from jj where nome = 'Ana Pendurado')) and (select jogos_temporada = 0 from public.jogadores where id = (select id from jj where nome = 'Bia Cumpre')), 'Jogos da temporada (evolucao dos jovens) somam so para quem entrou');
reset role;
update public.jogadores set clube_id = (select clube_id from public.jogadores where id = (select id from jj where nome = 'Bia Cumpre'))
where id = (select id from jj where nome = 'Ana Pendurado');
select teste.afirmar((select jogos_no_clube = 0 from public.jogadores where id = (select id from jj where nome = 'Ana Pendurado')), 'Trocou de clube: a contagem de jogos recomeca');
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000091');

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
