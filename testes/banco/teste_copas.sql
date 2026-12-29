-- =====================================================================
-- Testes das Copas da Carreira (Fases 3-5 do plano do mundo, 2026-12-27): rodadas de copa no
-- calendario, Recopa, Copa do Brasil, Libertadores e Sul-Americana com os estrangeiros da tabela
-- mundial, Mundial, trofeus, premios, financas da rodada de copa e a temporada 2. Mesma conta de
-- src/lib/competicoes.ts. Roda depois de teste_regras.sql (schema "teste"), de teste_fim_temporada.sql
-- (teste.liberar_rodada) e do supabase_mundo.sql (a tabela mundial).
-- =====================================================================
\set ON_ERROR_STOP 1
set client_min_messages = warning;

reset role;
-- 0. Regras puras (as mesmas contas de competicoes.test.ts)
select teste.afirmar(public.copas_rodada_da_liga(1, 'turno_returno') = 1 and public.copas_rodada_da_liga(3, 'turno_returno') = 4
  and public.copas_rodada_da_liga(42, 'turno_returno') = 59, 'Rodada das Series no calendario com as copas (rodadaDaLiga)');
select teste.afirmar(public.copas_rodada_da_copa('REC', 1, 'turno_returno') = 3 and public.copas_rodada_da_copa('CB', 1, 'turno_returno') = 9
  and public.copas_rodada_da_copa('CONT', 10, 'turno_returno') = 52 and public.copas_rodada_da_copa('MUN', 3, 'turno_returno') = 62,
  'Rodada de cada copa (rodadaDaCopa): Recopa na 3, Copa do Brasil na 9, final continental na 52, final do Mundial na 62');
select teste.afirmar(public.copas_rodada_da_liga(19, 'turno_unico') = 36 and public.copas_rodada_da_copa('MUN', 3, 'turno_unico') = 51,
  'Turno unico: 51 rodadas no ano');
select teste.afirmar(public.copas_cotas('LIB', 25) = array[5, 3, 3, 3, 3, 2, 2, 2, 2] and public.copas_cotas('LIB', 24) = array[5, 3, 3, 3, 3, 2, 2, 2, 1]
  and public.copas_cotas('SUL', 27) = array[6, 3, 3, 3, 2, 2, 3, 3, 2], 'Cotas por pais ajustadas (cotasAjustadas)');
select teste.afirmar(public.copas_ranking(800, 7, 123, 1) = 800 + (public.temporada_chave_sorteio(7, 123 + 7919) % 61)::integer - 30,
  'Ranking por tras (rankingPorTras)');
select teste.afirmar((select count(*) from public.mundo_clubes) >= 190 and (select count(*) from public.mundo_jogadores) >= 5000,
  'Tabela mundial carregada');
select teste.afirmar(not exists (select 1 from public.mundo_clubes m where (select count(*) from public.mundo_jogadores j where j.clube_real = m.real_id) < 16),
  'Todo clube da tabela mundial tem 16 jogadores ou mais');

-- A config das copas e booleana
select teste.esperar_erro($$insert into public.ligas (codigo, nome, criador_id, seed, config)
  values ('CPS239', 'Copas Tortas', '00000000-0000-0000-0000-000000000081', 1, '{"modo": "carreira", "copas": "sim"}')$$,
  'ligas_config_valida');
select teste.esperar_erro($$insert into public.clubes (liga_id, divisao, vaga, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva)
  values (teste.liga('FIM234'), 'C', 5, 'Gringo', 'GRI', 'PER', 'Lima', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme())$$,
  'clubes_estado_valido');

insert into auth.users values ('00000000-0000-0000-0000-0000000000d1'), ('00000000-0000-0000-0000-0000000000d9');
set role authenticated;
select teste.como('00000000-0000-0000-0000-0000000000d1');
select public.entrar_com_apelido('Duda das Copas', '1111');
select teste.como('00000000-0000-0000-0000-0000000000d9');
select public.entrar_com_apelido('Zeca Gringo', '9999');

-- Liga completa (20 + 20 + 24) com as copas; 14 clubes da Serie A sao os reais da Libertadores e da
-- Sul-Americana da temporada real (as vagas da 1a temporada)
reset role;
insert into public.ligas (codigo, nome, criador_id, seed, status, config)
values ('CPS234', 'Liga das Copas', '00000000-0000-0000-0000-0000000000d1', 987654321, 'lobby', '{"modo": "carreira", "copas": true}');
insert into public.clubes (liga_id, divisao, vaga, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva, real_id)
select l.id, d.divisao, v, 'Clube ' || d.divisao || v,
       chr(80 + (case d.divisao when 'A' then 0 when 'B' then 1 else 2 end)) || chr(65 + (v - 1) / 26) || chr(65 + (v - 1) % 26),
       'SP', 'Campinas', -22.9, -47.06, teste.escudo(), teste.uniforme(), teste.uniforme(),
       case when d.divisao = 'A' then (array['flamengo', 'palmeiras', 'cruzeiro', 'fluminense', 'bahia', 'gremio', 'santos', 'athletico-pr',
         'sao-paulo', 'corinthians', 'atletico-mg', 'vasco-da-gama', 'red-bull-bragantino', 'coritiba'])[v] end
from public.ligas l, (values ('A', 20), ('B', 20), ('C', 24)) as d(divisao, n), generate_series(1, d.n) v
where l.codigo = 'CPS234';
set role authenticated;
select teste.como('00000000-0000-0000-0000-0000000000d1');
select public.assumir_vaga((select c.id from public.clubes c join public.ligas l on l.id = c.liga_id where l.codigo = 'CPS234' and c.divisao = 'C' and c.vaga = 1),
  'Duda FC', 'DUD', 'SP', 'Campinas', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme());
select teste.esperar_erro($$select public.mundo_trazer_clube(teste.liga('CPS234'), 'esp-real-madrid')$$, 'temporada em andamento');
select teste.como('00000000-0000-0000-0000-0000000000d9');
select teste.esperar_erro($$select public.mundo_trazer_clube(teste.liga('CPS234'), 'esp-real-madrid')$$, 'Só quem joga');

reset role;
insert into public.jogadores (liga_id, clube_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado)
select c.liga_id, c.id, c.sigla || '-' || i,
       (array['GOL', 'GOL', 'ZAG', 'ZAG', 'ZAG', 'LAT', 'LAT', 'VOL', 'VOL', 'MEI', 'MEI', 'ATA', 'ATA', 'MEI', 'ATA', 'ZAG', 'VOL', 'LAT'])[i + 1],
       case c.divisao when 'A' then 72 when 'B' then 66 else 60 end, 75, 25, 1000000, 15000, 1000000
from public.clubes c join public.ligas l on l.id = c.liga_id, generate_series(0, 17) i
where l.codigo = 'CPS234';
update public.ligas set status = 'mercado' where codigo = 'CPS234';
select public.mercado_fechar(teste.liga('CPS234'));
update public.clubes set caixa = 30000000 where sigla = 'DUD' and liga_id = teste.liga('CPS234');

-- 1. O calendario do ano: as Series nas rodadas da liga, as copas nas rodadas de copa
create temporary table cs as
select p.*, m.sigla as casa, v.sigla as fora, m.real_id as casa_real, v.real_id as fora_real, m.divisao as div_casa, v.divisao as div_fora
from public.partidas p join public.clubes m on m.id = p.mandante_id join public.clubes v on v.id = p.visitante_id
where p.liga_id = teste.liga('CPS234');
select teste.afirmar((select count(*) from cs where divisao in ('A', 'B', 'C')) = 1036, 'Series: os 1036 jogos de sempre');
select teste.afirmar(not exists (select 1 from cs where divisao in ('A', 'B', 'C') and public.copas_eh_rodada_de_copa(
  (select l from public.ligas l where l.codigo = 'CPS234'), rodada)), 'Nenhum jogo das Series cai em rodada de copa');
select teste.afirmar((select max(rodada) from cs where divisao = 'A') = 55, 'Serie A: a 38a rodada cai na 55 do calendario');
select teste.afirmar((select count(*) = 1 and bool_and(rodada = 3 and fase = 'final_unica' and casa_real = 'flamengo' and fora_real = 'arg-lanus' and div_fora = 'X')
  from cs where divisao = 'REC'), 'Recopa na rodada 3: Flamengo (em casa) x Lanus');
select teste.afirmar((select count(*) = 32 and bool_and(rodada = 9 and fase = 'trinta_e_dois_avos') from cs where divisao = 'CB'),
  'Copa do Brasil: 32 jogos da 1a fase na rodada 9');
select teste.afirmar((select count(distinct c) = 64 from (select mandante_id c from cs where divisao = 'CB' union all select visitante_id from cs where divisao = 'CB') x),
  'Os 64 clubes da liga na Copa do Brasil');
select teste.afirmar(not exists (select 1 from cs where divisao = 'CB' and div_casa < div_fora),
  'Copa do Brasil: o clube da divisao de baixo joga em casa');
select teste.afirmar((select count(*) from cs where divisao = 'LIB') = 96 and (select count(*) from cs where divisao = 'SUL') = 96,
  'Libertadores e Sul-Americana: 8 grupos de 4 em ida e volta (96 jogos cada)');
select teste.afirmar(not exists (select 1 from cs where divisao in ('LIB', 'SUL') group by divisao, grupo
  having count(distinct mandante_id) <> 4 or count(*) <> 12), 'Cada grupo com 4 clubes e 12 jogos');
select teste.afirmar((select array_agg(distinct rodada order by rodada) from cs where divisao in ('LIB', 'SUL')) = array[6, 12, 15, 21, 24, 31],
  'Grupos nas rodadas de copa continentais 1 a 6');
select teste.afirmar((select count(distinct c) from (select mandante_id c from cs where divisao = 'LIB' and div_casa <> 'X' union select visitante_id from cs where divisao = 'LIB' and div_fora <> 'X') x) = 8
  and (select count(distinct c) from (select mandante_id c from cs where divisao = 'SUL' and div_casa <> 'X' union select visitante_id from cs where divisao = 'SUL' and div_fora <> 'X') x) = 6,
  'Brasileiros da temporada real: 8 na Libertadores e 6 na Sul-Americana');
select teste.afirmar(not exists (select 1 from (select p.rodada, x.clube from cs p, lateral (values (p.mandante_id), (p.visitante_id)) as x(clube)) t
  group by rodada, clube having count(*) > 1), 'Ninguem joga duas vezes na mesma rodada');
-- Sorteio: cada clube vai para o 1o grupo livre sem clube do mesmo pais (o ultimo do pote pode nao ter escolha)
select teste.afirmar((select count(*) from (select distinct a.divisao, a.grupo from cs a join cs b on a.divisao = b.divisao and a.grupo = b.grupo
  and a.fase = 'grupos' and b.fase = 'grupos' and a.mandante_id <> b.mandante_id and public.copas_pais(a.mandante_id) = public.copas_pais(b.mandante_id)
  and public.copas_pais(a.mandante_id) <> 'BRA') x) <= 2, 'Grupos quase sem dois estrangeiros do mesmo pais');

-- Os estrangeiros na liga: clube 'X' com o elenco da tabela mundial na idade da temporada, preco pela vitrine da Serie A
select teste.afirmar((select count(*) from public.clubes where liga_id = teste.liga('CPS234') and divisao = 'X')
  = 50 + (case when exists (select 1 from cs where divisao in ('LIB', 'SUL') and 'arg-lanus' in (casa_real, fora_real)) then 0 else 1 end),
  'Os 50 estrangeiros das copas (e o Lanus da Recopa) viraram clubes da liga');
select teste.afirmar(not exists (select 1 from public.clubes c where c.liga_id = teste.liga('CPS234') and c.divisao = 'X'
  and ((select count(*) from public.jogadores j where j.clube_id = c.id) < 16 or c.dono_id is not null or c.estado !~ '^[A-Z]{3}$')),
  'Estrangeiros com 16 ou mais jogadores, da IA, com o pais no estado');
select teste.afirmar(not exists (select 1 from public.jogadores j join public.clubes c on c.id = j.clube_id
  where c.liga_id = teste.liga('CPS234') and c.divisao = 'X' and (j.origem <> 'real' or j.vitrine <> 110 or j.preco_base <> public.preco_do_jogador(j.overall, j.idade, j.reputacao, 110, j.momento))),
  'Jogadores estrangeiros reais com o preco da vitrine da Serie A');
select teste.afirmar(public.copas_materializar((select l from public.ligas l where l.codigo = 'CPS234'), 'arg-lanus')
  = (select id from public.clubes where liga_id = teste.liga('CPS234') and real_id = 'arg-lanus'), 'Materializar de novo devolve o mesmo clube');

-- Mercado mundial: com a temporada andando, o tecnico traz um clube de fora para negociar
set role authenticated;
select teste.como('00000000-0000-0000-0000-0000000000d1');
select teste.afirmar(public.mundo_trazer_clube(teste.liga('CPS234'), 'esp-real-madrid') is not null, 'Mercado mundial: o Real Madrid entra na liga');
select teste.esperar_erro($$select public.mundo_trazer_clube(teste.liga('CPS234'), 'nao-existe')$$, 'não encontrado');
select teste.afirmar((select count(*) from public.jogadores j join public.clubes c on c.id = j.clube_id where c.real_id = 'esp-real-madrid' and c.liga_id = teste.liga('CPS234')) >= 16,
  'O elenco do Real Madrid veio junto');
select teste.esperar_erro($$insert into public.clubes (liga_id, divisao, vaga, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva)
  values (teste.liga('CPS234'), 'X', 900, 'Gringo', 'GRI', 'PER', 'Lima', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme())$$, 'row-level security');

-- Placar do teste: pelo nome dos clubes, pela fase e pela rodada (fixos); empate no mata-mata da copa
-- e no somado da volta das Series vai aos penaltis
reset role;
create or replace function teste.placar_copas(p public.partidas) returns jsonb language plpgsql as $$
declare
  v_h bigint := abs(hashtext((select m.nome || v.nome from public.clubes m, public.clubes v where m.id = p.mandante_id and v.id = p.visitante_id)
    || p.fase || p.rodada)::bigint);
  v_gm integer := v_h % 3;
  v_gv integer := (v_h / 3) % 3;
  v_ida public.partidas;
  v_pen jsonb := 'null'::jsonb;
begin
  if p.divisao in ('CB', 'LIB', 'SUL', 'REC', 'MUN') and p.fase <> 'grupos' and v_gm = v_gv then
    v_pen := case when v_h % 2 = 1 then '[5, 4]'::jsonb else '[3, 4]'::jsonb end;
  end if;
  select * into v_ida from public.partidas x where x.liga_id = p.liga_id and x.temporada = p.temporada and x.divisao = p.divisao
    and x.fase = p.fase and p.fase in ('semifinal', 'final') and x.rodada < p.rodada and x.mandante_id = p.visitante_id and x.visitante_id = p.mandante_id;
  if v_ida.id is not null and v_gm + v_ida.gols_visitante = v_gv + v_ida.gols_mandante then
    v_pen := case when v_h % 2 = 1 then '[5, 4]'::jsonb else '[3, 4]'::jsonb end;
  end if;
  return jsonb_build_object('golsMandante', v_gm, 'golsVisitante', v_gv, 'penaltis', v_pen, 'automatico', true, 'noturno', false,
    'gols', coalesce((select jsonb_agg(jsonb_build_object('minuto', g, 'time', case when g <= v_gm then 0 else 1 end,
      'jogadorId', 'art-' || case when g <= v_gm then p.mandante_id else p.visitante_id end, 'nome', 'Artilheiro', 'assistenciaId', null))
      from generate_series(1, v_gm + v_gv) g), '[]'::jsonb));
end;
$$;
grant execute on function teste.placar_copas(public.partidas) to authenticated;
create temporary table rodadas_vistas (rodada integer, caixa bigint);
grant all on rodadas_vistas to authenticated;

-- 2. A temporada inteira, rodada a rodada, como os navegadores fazem
set role authenticated;
do $$
declare
  v_liga uuid := teste.liga('CPS234');
  v_r integer;
  v_p public.partidas;
  v_ia jsonb;
  v_volta integer := 0;
begin
  perform teste.como('00000000-0000-0000-0000-0000000000d1');
  while (select status from public.ligas where id = v_liga) = 'temporada' and v_volta < 80 loop
    v_r := (select rodada_atual from public.ligas where id = v_liga);
    insert into rodadas_vistas values (v_r, (select caixa from public.clubes where liga_id = v_liga and sigla = 'DUD'));
    if exists (select 1 from public.partidas p join public.clubes c on c.id in (p.mandante_id, p.visitante_id) and c.dono_id is not null
               where p.liga_id = v_liga and p.temporada = 1 and p.rodada = v_r and p.status <> 'encerrada') then
      perform public.marcar_pronto_rodada(v_liga, true);
      perform teste.liberar_rodada(v_liga);
    end if;
    for v_p in
      select p.* from public.partidas p where p.liga_id = v_liga and p.temporada = 1 and p.rodada = v_r and p.status <> 'encerrada'
        and exists (select 1 from public.clubes c where c.id in (p.mandante_id, p.visitante_id) and c.dono_id is not null)
    loop
      perform public.registrar_partida(v_p.id, teste.placar_copas(v_p));
    end loop;
    select coalesce(jsonb_agg(jsonb_build_object('partidaId', p.id, 'resultado', teste.placar_copas(p))), '[]'::jsonb) into v_ia
    from public.partidas p where p.liga_id = v_liga and p.temporada = 1 and p.rodada = v_r
      and not exists (select 1 from public.clubes c where c.id in (p.mandante_id, p.visitante_id) and c.dono_id is not null);
    perform teste.fechar_rodada(v_liga, v_r, v_ia);
    v_volta := v_volta + 1;
  end loop;
end;
$$;

reset role;
create temporary table cf as
select p.*, m.sigla as casa, v.sigla as fora from public.partidas p
join public.clubes m on m.id = p.mandante_id join public.clubes v on v.id = p.visitante_id
where p.liga_id = teste.liga('CPS234') and p.temporada = 1;
select teste.afirmar((select status from public.ligas where codigo = 'CPS234') = 'entre_temporadas', 'A temporada terminou');
select teste.afirmar(not exists (select 1 from cf where status <> 'encerrada'), 'Todos os jogos encerrados');
select teste.afirmar((select array_agg(fase order by n) from (select fase, min(rodada) n from cf where divisao = 'CB' group by fase) x)
  = array['trinta_e_dois_avos', 'dezesseis_avos', 'oitavas', 'quartas', 'semifinal_unica', 'final_unica'], 'Copa do Brasil: as 6 fases em ordem');
select teste.afirmar((select count(*) from cf where divisao = 'CB') = 63 and (select count(*) from cf where divisao = 'LIB') = 96 + 15
  and (select count(*) from cf where divisao = 'SUL') = 96 + 15 and (select count(*) from cf where divisao = 'MUN') = 7,
  'Jogos de cada copa: CB 63, Libertadores e Sul-Americana 111, Mundial 7');
select teste.afirmar((select bool_and(rodada = public.copas_rodada_da_copa('CONT', 7, 'turno_returno')) from cf where divisao in ('LIB', 'SUL') and fase = 'oitavas'),
  'Oitavas continentais na 7a rodada de copa continental');
select teste.afirmar((select array_agg(rodada order by rodada) from cf where divisao = 'MUN') = array[60, 60, 60, 60, 61, 61, 62],
  'Mundial nas 3 ultimas rodadas do ano');
select teste.afirmar(not exists (select 1 from cf where divisao in ('CB', 'LIB', 'SUL', 'REC', 'MUN') and fase <> 'grupos'
  and gols_mandante = gols_visitante and (penaltis_mandante is null or penaltis_mandante = penaltis_visitante)), 'Empate no mata-mata das copas foi aos penaltis');
-- Mundial: campeao e vice da Libertadores, 3 europeus, Mexico, Asia e Africa
select teste.afirmar((select count(distinct c) from (select mandante_id c from cf where divisao = 'MUN' and fase = 'quartas'
  union select visitante_id from cf where divisao = 'MUN' and fase = 'quartas') x) = 8, 'Mundial com 8 clubes');
select teste.afirmar((select count(*) from cf p join public.clubes c on c.id in (p.mandante_id, p.visitante_id) join public.mundo_clubes m on m.real_id = c.real_id
  where p.divisao = 'MUN' and p.fase = 'quartas' and m.pais in ('ENG', 'ESP', 'ITA', 'GER', 'POR')) = 3, 'Mundial com 3 europeus');
select teste.afirmar((select public.copa_vencedor(p) from public.partidas p where p.id in (select id from cf) and divisao = 'LIB' and fase = 'final_unica')
  = (select mandante_id from cf where divisao = 'MUN' and fase = 'quartas' and grupo = 1), 'O campeao da Libertadores abre o Mundial');
-- Trofeus e premios
select teste.afirmar((select count(*) from public.trofeus where liga_id = teste.liga('CPS234') and divisao in ('CB', 'LIB', 'SUL', 'REC', 'MUN')) = 10,
  'Campeao e vice das 5 copas na Sala de Trofeus');
select teste.afirmar((select descricao from public.trofeus where liga_id = teste.liga('CPS234') and divisao = 'MUN' and tipo = 'campeao') = 'Campeão do Mundial de Clubes',
  'Trofeu do Mundial');
select teste.afirmar(not exists (select 1 from public.extrato_financeiro e join public.clubes c on c.id = e.clube_id
  where e.liga_id = teste.liga('CPS234') and c.dono_id is null), 'Extrato so dos tecnicos');
-- Financas da rodada de copa: o tecnico so recebe e paga nas rodadas de copa em que jogou
select teste.afirmar((select count(distinct e.rodada) from public.extrato_financeiro e join public.clubes c on c.id = e.clube_id
  where c.sigla = 'DUD' and e.liga_id = teste.liga('CPS234') and e.descricao = 'Cota da Copa do Brasil')
  = (select count(*) from cf where divisao = 'CB' and 'DUD' in (casa, fora)), 'Cota da Copa do Brasil em cada jogo da copa do tecnico');
select teste.afirmar(not exists (select 1 from public.extrato_financeiro e join public.clubes c on c.id = e.clube_id
  where c.sigla = 'DUD' and e.liga_id = teste.liga('CPS234') and public.copas_eh_rodada_de_copa((select l from public.ligas l where l.codigo = 'CPS234'), e.rodada)
    and not exists (select 1 from cf where rodada = e.rodada and 'DUD' in (casa, fora))), 'Rodada de copa sem jogo: sem receita nem despesa');
select teste.afirmar(not exists (select 1 from public.extrato_financeiro e join public.clubes c on c.id = e.clube_id
  where c.sigla = 'DUD' and e.liga_id = teste.liga('CPS234') and e.tipo = 'bilheteria'
    and exists (select 1 from cf where rodada = e.rodada and casa <> 'DUD' and 'DUD' in (casa, fora))), 'Bilheteria so em casa');
-- A rodada sem jogo nenhum foi pulada
select teste.afirmar(not exists (select 1 from rodadas_vistas v where not exists (select 1 from cf where cf.rodada = v.rodada)), 'Rodada vazia e pulada');

-- 3. A virada: a temporada 2 com as vagas pela Serie A e pela Copa do Brasil
create temporary table classif as
select t.clube_id, t.posicao from public.temporada_tabela(teste.liga('CPS234'), 1, 'A', 'pontos_corridos', null) t;
create temporary table campeoes as
select (select public.copa_vencedor(p) from public.partidas p where p.id in (select id from cf) and divisao = 'CB' and fase = 'final_unica') as cb,
       (select public.copa_vencedor(p) from public.partidas p where p.id in (select id from cf) and divisao = 'LIB' and fase = 'final_unica') as lib,
       (select public.copa_vencedor(p) from public.partidas p where p.id in (select id from cf) and divisao = 'SUL' and fase = 'final_unica') as sul;
set role authenticated;
select teste.como('00000000-0000-0000-0000-0000000000d1');
select teste.afirmar(public.virar_temporada(teste.liga('CPS234')) = 2, 'Temporada 2 comecou');
reset role;
create temporary table c2 as
select p.*, m.divisao as div_casa, v.divisao as div_fora from public.partidas p
join public.clubes m on m.id = p.mandante_id join public.clubes v on v.id = p.visitante_id
where p.liga_id = teste.liga('CPS234') and p.temporada = 2;
select teste.afirmar((select count(*) from c2 where divisao in ('A', 'B', 'C')) = 1036 and (select count(*) from c2 where divisao = 'CB') = 32
  and (select count(*) from c2 where divisao = 'LIB') = 96 and (select count(*) from c2 where divisao = 'SUL') = 96, 'Temporada 2 com as Series e as copas');
select teste.afirmar(not exists (select 1 from c2 where divisao = 'CB' and 'X' in (div_casa, div_fora)), 'Estrangeiro nao joga a Copa do Brasil');
select teste.afirmar((select count(*) = 1 and bool_and(mandante_id = (select lib from campeoes) and visitante_id = (select sul from campeoes)) from c2 where divisao = 'REC')
  or (select lib = sul from campeoes), 'Recopa 2: campeao da Libertadores em casa contra o da Sul-Americana');
select teste.afirmar((select count(*) from classif k where k.posicao <= 6
  and k.clube_id in (select mandante_id from c2 where divisao = 'LIB')) = 6, 'Os 6 primeiros da Serie A na Libertadores');
select teste.afirmar((select cb from campeoes) in (select mandante_id from c2 where divisao = 'LIB')
  or (select divisao from public.clubes where id = (select cb from campeoes)) not in ('A', 'B', 'C'), 'O campeao da Copa do Brasil na Libertadores');
select teste.afirmar((select count(*) from classif k where k.clube_id in (select mandante_id from c2 where divisao = 'SUL')) = 6,
  'Seis da Serie A na Sul-Americana');
select teste.afirmar(not exists (select 1 from (select p.rodada, x.clube from c2 p, lateral (values (p.mandante_id), (p.visitante_id)) as x(clube)) t
  group by rodada, clube having count(*) > 1), 'Temporada 2: ninguem joga duas vezes na mesma rodada');
select teste.afirmar(not exists (select 1 from public.jogadores j join public.clubes c on c.id = j.clube_id
  where c.liga_id = teste.liga('CPS234') and c.divisao = 'X' and j.origem = 'base'), 'A base da IA nao sobe garotos nos estrangeiros');

-- A liga antiga (sem "copas") continua sem copas: o calendario da FIM234 nao mudou
select teste.afirmar(not exists (select 1 from public.partidas p where p.liga_id = teste.liga('FIM234') and p.divisao not in ('A', 'B', 'C')),
  'Liga sem copas: nenhum jogo de copa');

-- 4. Cartoes por competicao (item 41, 2026-12-29): o amarelo da Copa do Brasil fica na conta da copa
-- e nao suspende na Serie; a suspensao da Serie so anda nos jogos da Serie
create temp table cartao41 as
select p.id as jogo_cb, p.rodada as rodada_cb, p.mandante_id as clube,
  (select j.id from public.jogadores j where j.clube_id = p.mandante_id order by j.id limit 1) as jogador,
  (select s.rodada from public.partidas s where s.liga_id = p.liga_id and s.temporada = 2 and s.divisao in ('A', 'B', 'C')
     and p.mandante_id in (s.mandante_id, s.visitante_id) order by s.rodada limit 1) as rodada_serie
from public.partidas p
where p.liga_id = teste.liga('CPS234') and p.temporada = 2 and p.divisao = 'CB'
order by p.rodada, p.id limit 1;
update public.jogadores set cartoes_amarelos = 2, suspenso_rodadas = 0, cartoes_copas = '{"CB": {"amarelos": 2, "suspenso": 0}}'
where id = (select jogador from cartao41);
update public.partidas set condicao = jsonb_build_array(jsonb_build_object('id', (select jogador from cartao41)::text, 'energia', 60, 'amarelos', 1, 'vermelho', false, 'lesao', 0))
where id = (select jogo_cb from cartao41);
select public.condicao_depois_da_rodada(teste.liga('CPS234'), (select rodada_cb from cartao41));
select teste.afirmar((select cartoes_copas -> 'CB' = '{"amarelos": 0, "suspenso": 1}'::jsonb and cartoes_amarelos = 2 and suspenso_rodadas = 0
  from public.jogadores where id = (select jogador from cartao41)), 'Terceiro amarelo da Copa do Brasil: suspenso na copa, a Serie nao muda');
update public.jogadores set suspenso_rodadas = 1 where id = (select jogador from cartao41);
update public.partidas set condicao = '[]'::jsonb
where liga_id = teste.liga('CPS234') and temporada = 2 and rodada = (select rodada_serie from cartao41);
select public.condicao_depois_da_rodada(teste.liga('CPS234'), (select rodada_serie from cartao41));
select teste.afirmar((select suspenso_rodadas = 0 and cartoes_copas -> 'CB' ->> 'suspenso' = '1'
  from public.jogadores where id = (select jogador from cartao41)), 'Jogo da Serie: cumpre a suspensao da Serie e a da copa continua');
select teste.afirmar((select count(*) from cartao41) = 1 and (select rodada_serie from cartao41) is not null, 'Achou o jogo de copa e o da Serie do teste');
