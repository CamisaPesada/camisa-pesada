-- =====================================================================
-- Testes do pre-jogo RPG (preparo_salvar, preparo_evento, preparos_do_jogo, custos da viagem e do Bicho Dobrado,
-- classico com bilheteria em dobro e rivalidades_atualizar). Mesma conta de
-- src/lib/temporada/preJogo.ts e src/dados/preJogoLocal.ts.
-- Usuarios desta bateria: ...0111 a ...0113.
-- =====================================================================
\set ON_ERROR_STOP 1
set client_min_messages = warning;

reset role;
insert into auth.users values
  ('00000000-0000-0000-0000-000000000111'),
  ('00000000-0000-0000-0000-000000000112'),
  ('00000000-0000-0000-0000-000000000113');
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000111');
select public.entrar_com_apelido('Rui Recife', '1111');
select teste.como('00000000-0000-0000-0000-000000000112');
select public.entrar_com_apelido('Sol Paulista', '2222');
select teste.como('00000000-0000-0000-0000-000000000113');
select public.entrar_com_apelido('Ze Sem Clube', '3333');

-- Liga em temporada: REC (Recife) recebe SAO (Sao Paulo) na rodada 1; dois clubes da IA jogam entre si
reset role;
insert into public.ligas (codigo, nome, criador_id, seed, status, rodada_atual) values ('PRE245', 'Liga Pre-Jogo', '00000000-0000-0000-0000-000000000111', 55, 'temporada', 1);
insert into public.clubes (liga_id, divisao, vaga, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva, dono_id, eh_ia, caixa)
select l.id, 'C', v, n, s, uf, cid, la, lo, teste.escudo(), teste.uniforme(), teste.uniforme(), d::uuid, d is null, 5000000
from public.ligas l, (values (1, 'Rui FC', 'REC', 'PE', 'Recife', -8.05, -34.88, '00000000-0000-0000-0000-000000000111'),
                             (2, 'Sol FC', 'SAO', 'SP', 'São Paulo', -23.55, -46.63, '00000000-0000-0000-0000-000000000112'),
                             (3, 'Robo Norte', 'RON', 'PE', 'Recife', -8.06, -34.9, null),
                             (4, 'Robo Sul', 'ROS', 'PE', 'Olinda', -8.01, -34.85, null)) as x(v, n, s, uf, cid, la, lo, d)
where l.codigo = 'PRE245';
-- Prancheta e treino de cada tecnico (segredo ate o apito)
update public.clubes set prancheta = jsonb_build_object('planos', '[]'::jsonb, 'dono', sigla), treino = jsonb_build_object('estilos', jsonb_build_object('posse', 60))
where sigla in ('REC', 'SAO') and liga_id = teste.liga('PRE245');
insert into public.partidas (liga_id, temporada, rodada, divisao, mandante_id, visitante_id, seed)
select l.id, 1, r, 'C', (select id from public.clubes where sigla = m and liga_id = l.id), (select id from public.clubes where sigla = v and liga_id = l.id), sd
from public.ligas l, (values (1, 'REC', 'SAO', 11), (1, 'RON', 'ROS', 12), (2, 'SAO', 'REC', 13)) as x(r, m, v, sd)
where l.codigo = 'PRE245';
insert into public.rodadas_sala (liga_id, temporada, rodada) select id, 1, 1 from public.ligas where codigo = 'PRE245';
create temporary table pj as
select p.id, p.seed from public.partidas p join public.ligas l on l.id = p.liga_id where l.codigo = 'PRE245';
grant select on pj to authenticated;
-- O REC ja usou o Caldeirao nesta temporada (num jogo de outra rodada)
insert into public.partida_preparos (partida_id, clube_id, liga_id, temporada, ritual)
select (select id from pj where seed = 13), c.id, c.liga_id, 1, 'caldeirao' from public.clubes c where c.sigla = 'REC' and c.liga_id = teste.liga('PRE245');
set role authenticated;

-- 1. Contas iguais as do TS (custoViagem, custoBicho, distanciaKm)
select teste.afirmar(public.pre_jogo_custo_viagem('onibus', 1000, 'A') = 50000 and public.pre_jogo_custo_viagem('comercial', 1000, 'A') = 300000
  and public.pre_jogo_custo_viagem('fretado', 1000, 'A') = 1000000 and public.pre_jogo_custo_viagem('fretado', 99, 'A') = 0
  and public.pre_jogo_custo_viagem('comercial', 1000, 'C') = 120000 and public.pre_jogo_custo_viagem('comercial', 1000, 'B') = 210000
  and public.pre_jogo_custo_viagem('fretado', 1000, 'C') = 400000, 'Custo da viagem igual ao do TS (com o fator da divisao)');
select teste.afirmar(public.pre_jogo_custo_bicho('C') = 300000 and public.pre_jogo_custo_bicho('B') = 600000 and public.pre_jogo_custo_bicho('A') = 1200000, 'Custo do Bicho Dobrado');
reset role;
select teste.afirmar((select public.pre_jogo_km(m.id, v.id) between 2000 and 2200 from public.clubes m, public.clubes v
  where m.sigla = 'REC' and v.sigla = 'SAO' and m.liga_id = v.liga_id and m.liga_id = teste.liga('PRE245')), 'Recife a Sao Paulo: uns 2.100 km');
set role authenticated;

-- 2. Escolhas antes do apito
select teste.como('00000000-0000-0000-0000-000000000113');
select teste.esperar_erro($$select public.preparo_salvar((select id from pj where seed = 11), null, null, null)$$, 'Só os técnicos');
select teste.como('00000000-0000-0000-0000-000000000112');
select teste.esperar_erro($$select public.preparo_salvar((select id from pj where seed = 11), 'jatinho', null, null)$$, 'Só o visitante');
select teste.esperar_erro($$select public.preparo_salvar((select id from pj where seed = 11), null, 'caldeirao', null)$$, 'só vale em casa');
select public.preparo_salvar((select id from pj where seed = 11), 'fretado', 'treino_secreto', 'provocador');
select teste.esperar_erro($$select public.preparo_evento((select id from pj where seed = 11), 'festa_torcida', true)$$, 'festa da torcida é do mandante');
select public.preparo_evento((select id from pj where seed = 11), 'churrasco', false);
select teste.como('00000000-0000-0000-0000-000000000111');
select teste.esperar_erro($$select public.preparo_salvar((select id from pj where seed = 11), 'onibus', null, null)$$, 'Só o visitante');
select teste.esperar_erro($$select public.preparo_salvar((select id from pj where seed = 11), null, 'caldeirao', null)$$, 'já foi usado');
select teste.esperar_erro($$select public.preparo_salvar((select id from pj where seed = 12), null, null, null)$$, 'Só os técnicos');
select public.preparo_salvar((select id from pj where seed = 11), null, 'bicho_dobrado', 'respeitoso');
-- Evento do pre-jogo: a festa e do mandante, precisa de caixa e convive com o ritual ja salvo
select teste.esperar_erro($$select public.preparo_evento((select id from pj where seed = 11), 'show', true)$$, 'Evento inválido');
select teste.esperar_erro($$select public.preparo_evento((select id from pj where seed = 12), 'festa_torcida', true)$$, 'Só os técnicos');
select public.preparo_evento((select id from pj where seed = 11), 'festa_torcida', true);
select teste.afirmar((select r -> 'mandante' ->> 'ritual' = 'bicho_dobrado' and r -> 'mandante' ->> 'evento' = 'festa_torcida' and (r -> 'mandante' ->> 'evento_aceito')::boolean
  from (select public.preparos_do_jogo((select id from pj where seed = 11)) as r) x), 'Resposta ao evento salva junto do preparo');
select teste.afirmar(public.pre_jogo_custo_festa('C') = 100000 and public.pre_jogo_custo_festa('B') = 200000 and public.pre_jogo_custo_festa('A') = 400000, 'Custo da festa igual ao do TS');
-- Cada um ve so o seu; o Treino Secreto do rival esconde a formacao dele
select teste.afirmar((select r -> 'visitante' = 'null'::jsonb and r -> 'mandante' ->> 'ritual' = 'bicho_dobrado' and not (r ->> 'aberto')::boolean
  and r -> 'rival_formacao' = 'null'::jsonb and r -> 'rituais_usados' = '["caldeirao"]'::jsonb
  from (select public.preparos_do_jogo((select id from pj where seed = 11)) as r) x), 'Mandante nao ve o preparo do visitante antes do apito');
select teste.afirmar((select r -> 'pranchetas' -> 'mandante' -> 'prancheta' ->> 'dono' = 'REC' and (r -> 'pranchetas' -> 'mandante' -> 'treino') is not null
  and not (r -> 'pranchetas' ? 'visitante')
  from (select public.preparos_do_jogo((select id from pj where seed = 11)) as r) x), 'Antes do apito so a propria Prancheta vem');
select teste.como('00000000-0000-0000-0000-000000000112');
select teste.afirmar((select r -> 'mandante' = 'null'::jsonb and r ->> 'rival_formacao' is not null
  from (select public.preparos_do_jogo((select id from pj where seed = 11)) as r) x), 'Visitante tambem so ve o seu; o olheiro ve a formacao do REC');
select teste.afirmar((select r -> 'pranchetas' -> 'visitante' -> 'prancheta' ->> 'dono' = 'SAO' and not (r -> 'pranchetas' ? 'mandante')
  from (select public.preparos_do_jogo((select id from pj where seed = 11)) as r) x), 'O visitante nao ve a Prancheta do mandante antes do apito');
-- Ninguem le a tabela direto (so pelas funcoes)
do $$
declare
  n integer;
begin
  begin
    select count(*) into n from public.partida_preparos;
  exception when insufficient_privilege then
    n := 0;
  end;
  perform teste.afirmar(n = 0, 'partida_preparos e secreta para quem esta logado');
end;
$$;
select teste.esperar_erro($$select public.pre_jogo_custos((select id from pj where seed = 11), gen_random_uuid())$$, 'permission denied');
select teste.esperar_erro($$select public.rivalidades_atualizar(teste.liga('PRE245'))$$, 'permission denied');

-- 3. A bola rola: tudo aparece e nada mais muda
reset role;
update public.rodadas_sala set comeca_em = clock_timestamp() - interval '1 second' where liga_id = teste.liga('PRE245');
-- Um mata-mata antigo entre os dois vira classico (rivalidades_atualizar roda no fechamento da rodada)
insert into public.partidas (liga_id, temporada, rodada, divisao, fase, mandante_id, visitante_id, seed, status)
select l.id, 0, 30, 'C', 'final', (select id from public.clubes where sigla = 'SAO' and liga_id = l.id), (select id from public.clubes where sigla = 'REC' and liga_id = l.id), 99, 'encerrada'
from public.ligas l where l.codigo = 'PRE245';
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000111');
select teste.esperar_erro($$select public.preparo_salvar((select id from pj where seed = 11), null, null, null)$$, 'fecha quando a bola rola');
select teste.afirmar((select (r ->> 'aberto')::boolean and r -> 'visitante' ->> 'transporte' = 'fretado' and r -> 'visitante' ->> 'coletiva' = 'provocador'
  and r ->> 'rival_formacao' is not null
  from (select public.preparos_do_jogo((select id from pj where seed = 11)) as r) x), 'Depois do apito os dois lados aparecem');
select teste.afirmar((select r -> 'pranchetas' -> 'visitante' -> 'prancheta' ->> 'dono' = 'SAO' and (r -> 'pranchetas' -> 'visitante' -> 'treino' -> 'estilos' ->> 'posse')::int = 60
  from (select public.preparos_do_jogo((select id from pj where seed = 11)) as r) x), 'Com a bola rolando a Prancheta e o treino do rival chegam (o jogo nasce igual)');

-- 4. Fechamento: viagem e ritual no extrato E no caixa; a final antiga vira classico
reset role;
create temporary table cx0 as select id, sigla, caixa from public.clubes where liga_id = teste.liga('PRE245') and sigla in ('REC', 'SAO');
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000111');
select public.registrar_partida((select id from pj where seed = 11), '{"golsMandante": 1, "golsVisitante": 0, "gols": [{"minuto": 50, "time": 0, "jogadorId": "a", "nome": "A"}], "automatico": true}'::jsonb);
select public.concluir_rodada(teste.liga('PRE245'), 1,
  jsonb_build_array(jsonb_build_object('partidaId', (select id from pj where seed = 12), 'resultado', '{"golsMandante": 0, "golsVisitante": 0, "gols": []}'::jsonb)));
reset role;
create temporary table ex as
select c.sigla, e.tipo, e.descricao, e.valor from public.extrato_financeiro e join public.clubes c on c.id = e.clube_id
where c.liga_id = teste.liga('PRE245');
select teste.afirmar((select count(*) = 1 from ex where sigla = 'SAO' and tipo = 'viagem' and descricao like 'Viagem: Voo fretado (%km)'
  and valor = -(select public.pre_jogo_custo_viagem('fretado', public.pre_jogo_km(m.id, v.id), (select divisao from public.partidas where id = (select id from pj where seed = 11))) from public.clubes m, public.clubes v
                where m.sigla = 'REC' and v.sigla = 'SAO' and m.liga_id = v.liga_id and m.liga_id = teste.liga('PRE245'))), 'Visitante paga o voo fretado');
select teste.afirmar((select count(*) = 1 from ex where sigla = 'REC' and tipo = 'ritual' and descricao = 'Ritual: Bicho Dobrado' and valor = -300000), 'Mandante paga o Bicho Dobrado');
select teste.afirmar(not exists (select 1 from ex where sigla = 'REC' and tipo = 'viagem'), 'Mandante nao viaja');
select teste.afirmar((select count(*) = 1 from ex where sigla = 'REC' and tipo = 'ritual' and descricao = 'Festa da Torcida' and valor = -100000), 'Mandante paga a festa da torcida');
select teste.afirmar(not exists (select 1 from ex where sigla = 'SAO' and descricao = 'Festa da Torcida'), 'Visitante nao paga festa');
-- O saldo muda exatamente pela soma da rodada no extrato (cota, bilheteria, salarios, viagem, ritual e festa)
select teste.afirmar((select bool_and(c.caixa - x.caixa = (select sum(e.valor) from public.extrato_financeiro e where e.clube_id = c.id and e.rodada = 1))
  from cx0 x join public.clubes c on c.id = x.id), 'Viagem, Bicho Dobrado e festa saem do caixa de verdade');
select teste.afirmar((select c.caixa < x.caixa + (select coalesce(sum(e.valor), 0) from public.extrato_financeiro e where e.clube_id = c.id and e.rodada = 1 and e.tipo not in ('viagem', 'ritual'))
  from cx0 x join public.clubes c on c.id = x.id where x.sigla = 'REC'), 'Sem o ritual e a festa o mandante teria mais caixa');
select teste.afirmar(public.sao_rivais(teste.liga('PRE245'),
  (select id from public.clubes where sigla = 'REC' and liga_id = teste.liga('PRE245')),
  (select id from public.clubes where sigla = 'SAO' and liga_id = teste.liga('PRE245'))), 'Final de mata-mata virou classico');
select teste.afirmar((select count(*) = 1 from public.rivalidades where liga_id = teste.liga('PRE245')), 'Clubes da IA nao viram rivais entre si');

-- 5. Rodada 2 (SAO recebe REC, agora classico): bilheteria em dobro
update public.rodadas_sala set comeca_em = clock_timestamp() - interval '1 second' where liga_id = teste.liga('PRE245') and rodada = 2;
insert into public.rodadas_sala (liga_id, temporada, rodada, comeca_em)
select id, 1, 2, clock_timestamp() - interval '1 second' from public.ligas where codigo = 'PRE245' on conflict (liga_id, temporada, rodada) do update set comeca_em = excluded.comeca_em;
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000112');
select public.registrar_partida((select id from pj where seed = 13), '{"golsMandante": 0, "golsVisitante": 0, "gols": [], "automatico": true}'::jsonb);
select public.concluir_rodada(teste.liga('PRE245'), 2, '[]'::jsonb);
reset role;
select teste.afirmar((select e.valor = 2 * public.financas_bilheteria('C', c.estadio_arquibancada, false) and e.descricao = 'Bilheteria (clássico)'
  from public.extrato_financeiro e join public.clubes c on c.id = e.clube_id
  where c.sigla = 'SAO' and e.tipo = 'bilheteria' and e.rodada = 2 and c.liga_id = teste.liga('PRE245')), 'Classico dobra a bilheteria');
select teste.afirmar((select count(*) = 1 from public.extrato_financeiro e join public.clubes c on c.id = e.clube_id
  where c.sigla = 'REC' and e.tipo = 'viagem' and e.rodada = 2 and e.descricao like 'Viagem: Voo comercial%' and c.liga_id = teste.liga('PRE245')), 'Quem nao escolhe viaja de voo comercial');

-- 6. Visitante sem login nao chama as funcoes do pre-jogo
set role anon;
select teste.esperar_erro($$select public.preparo_salvar(gen_random_uuid(), null, null, null)$$, 'permission denied');
select teste.esperar_erro($$select public.preparos_do_jogo(gen_random_uuid())$$, 'permission denied');
select teste.esperar_erro($$select public.preparo_evento(gen_random_uuid(), 'churrasco', true)$$, 'permission denied');
select teste.esperar_erro($$select public.escolher_legado(gen_random_uuid(), null)$$, 'permission denied');
reset role;
