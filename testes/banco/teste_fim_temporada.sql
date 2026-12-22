-- =====================================================================
-- Testes do Fim de Temporada (Marco 5d): 2a fase da Serie C, Mata-Mata do G4 em ida e volta com
-- penaltis, trofeus e premiacao, aposentadoria, castigo da Serie D e a virada para a temporada nova.
-- Roda depois de teste_regras.sql (usa o schema "teste"). Mesma conta de src/lib/temporada/fases.ts
-- e virada.ts (e o mesmo roteiro de src/dados/temporadaLocal.test.ts).
-- =====================================================================
\set ON_ERROR_STOP 1
set client_min_messages = warning;

reset role;
insert into auth.users values
  ('00000000-0000-0000-0000-000000000081'),
  ('00000000-0000-0000-0000-000000000082'),
  ('00000000-0000-0000-0000-000000000083');
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000081');
select public.entrar_com_apelido('Fabi Final', '1111');
select teste.como('00000000-0000-0000-0000-000000000082');
select public.entrar_com_apelido('Lu Lanterna', '2222');
select teste.como('00000000-0000-0000-0000-000000000083');
select public.entrar_com_apelido('Zeca de Fora', '3333');

-- 0. Contas puras (evolucaoDoOvr e precoBasePorOvr: virada.test.ts e economia.ts)
reset role;
select teste.afirmar(public.temporada_evolucao(19, 60, 80, 0) = 2 and public.temporada_evolucao(19, 60, 80, 0.99) = 4
  and public.temporada_evolucao(23, 60, 80, 0) = 1 and public.temporada_evolucao(23, 60, 80, 0.99) = 3
  and public.temporada_evolucao(19, 79, 80, 0.99) = 1 and public.temporada_evolucao(19, 82, 80, 0.99) = 0, 'Jovens crescem ate o Potencial');
select teste.afirmar(public.temporada_evolucao(30, 70, 90, 0) = 0 and public.temporada_evolucao(34, 70, 90, 0.99) = 1, 'De 25 a 34: estavel ou +1');
select teste.afirmar(public.temporada_evolucao(35, 70, 90, 0) = -1 and public.temporada_evolucao(35, 70, 90, 0.99) = -2
  and public.temporada_evolucao(38, 70, 90, 0) = -4 and public.temporada_evolucao(38, 42, 90, 0.99) = -2, 'A partir dos 35 cai');
select teste.afirmar(public.temporada_evolucao(18, 98, 99, 5) = 1 and public.temporada_evolucao(40, 41, 50, -1) = -1, 'Limites do OVR e do sorteio');
select teste.afirmar(public.temporada_evolucao_com_jogos(19, 60, 80, 0, null) = 2 and public.temporada_evolucao_com_jogos(19, 60, 80, 0, 12) = 3
  and public.temporada_evolucao_com_jogos(19, 60, 80, 0, 1) = 1 and public.temporada_evolucao_com_jogos(23, 60, 80, 0, 0) = 0
  and public.temporada_evolucao_com_jogos(19, 79, 80, 0.99, 15) = 1 and public.temporada_evolucao_com_jogos(27, 60, 80, 0, 0) = 0, 'Jovens do tecnico crescem pelos jogos');
select teste.afirmar(public.temporada_preco_base(40) = 900000 and public.temporada_preco_base(55) = 1500000 and public.temporada_preco_base(62) = 2850000
  and public.temporada_preco_base(67) = 4550000 and public.temporada_preco_base(70) = 6000000 and public.temporada_preco_base(75) = 10400000
  and public.temporada_preco_base(83) = 24300000 and public.temporada_preco_base(90) = 46900000 and public.temporada_preco_base(93) = 59600000
  and public.temporada_preco_base(99) = 70000000, 'Preco Base igual ao precoBasePorOvr');

-- Liga completa (20 + 20 + 24) em turno unico, com 2 tecnicos na Serie C
insert into public.ligas (codigo, nome, criador_id, seed, status, formato) values ('FIM234', 'Liga do Fim', '00000000-0000-0000-0000-000000000081', 31, 'lobby', 'turno_unico');
insert into public.clubes (liga_id, divisao, vaga, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva)
select l.id, d.divisao, v, 'Clube ' || d.divisao || v,
       chr(80 + (case d.divisao when 'A' then 0 when 'B' then 1 else 2 end)) || chr(65 + (v - 1) / 26) || chr(65 + (v - 1) % 26),
       'SP', 'Campinas', -22.9, -47.06, teste.escudo(), teste.uniforme(), teste.uniforme()
from public.ligas l, (values ('A', 20), ('B', 20), ('C', 24)) as d(divisao, n), generate_series(1, d.n) v
where l.codigo = 'FIM234';
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000081');
select public.assumir_vaga((select c.id from public.clubes c join public.ligas l on l.id = c.liga_id where l.codigo = 'FIM234' and c.divisao = 'C' and c.vaga = 1),
  'Fabi FC', 'FAB', 'SP', 'Campinas', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme());
select teste.como('00000000-0000-0000-0000-000000000082');
select public.assumir_vaga((select c.id from public.clubes c join public.ligas l on l.id = c.liga_id where l.codigo = 'FIM234' and c.divisao = 'C' and c.vaga = 2),
  'Lu FC', 'LAN', 'SP', 'Campinas', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme());

-- Elencos de 18: o 1o tem 38 anos (a IA aposenta), o 2o tem 35 e e bom (a IA mantem); 120 livres
reset role;
insert into public.jogadores (liga_id, clube_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado)
select c.liga_id, c.id, c.sigla || '-' || i,
       (array['GOL', 'GOL', 'ZAG', 'ZAG', 'ZAG', 'LAT', 'LAT', 'VOL', 'VOL', 'MEI', 'MEI', 'ATA', 'ATA', 'MEI', 'ATA', 'ZAG', 'VOL', 'LAT'])[i + 1],
       case i when 1 then 72 else 65 end, 70, case i when 0 then 38 when 1 then 35 else 20 + i % 11 end, 1000000, 15000, 1000000
from public.clubes c join public.ligas l on l.id = c.liga_id, generate_series(0, 17) i
where l.codigo = 'FIM234';
insert into public.jogadores (liga_id, clube_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado)
select l.id, null, 'Livre ' || i, (array['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'ATA'])[i % 6 + 1], 50 + i % 20, 70, 24, 900000, 13500, 900000
from public.ligas l, generate_series(0, 119) i where l.codigo = 'FIM234';
update public.ligas set status = 'mercado' where codigo = 'FIM234';
select public.mercado_fechar((select id from public.ligas where codigo = 'FIM234'));
update public.clubes set caixa = 20000000 where sigla in ('FAB', 'LAN') and liga_id = (select id from public.ligas where codigo = 'FIM234');

-- Placar do teste: FAB sempre ganha de 3 x 0, LAN sempre perde de 0 x 3, o resto pelo hash do jogo.
-- Volta empatada no placar somado leva penaltis (5 x 4 ou 3 x 4).
create or replace function teste.placar_fim(p public.partidas) returns jsonb language plpgsql as $$
declare
  v_fab uuid := (select id from public.clubes where sigla = 'FAB' and liga_id = p.liga_id);
  v_lan uuid := (select id from public.clubes where sigla = 'LAN' and liga_id = p.liga_id);
  v_h bigint := abs(hashtext(p.id::text)::bigint);
  v_gm integer := v_h % 3;
  v_gv integer := (v_h / 3) % 3;
  v_ida public.partidas;
  v_pen jsonb := 'null'::jsonb;
begin
  if p.mandante_id = v_fab or p.visitante_id = v_lan then v_gm := 3; v_gv := 0; end if;
  if p.visitante_id = v_fab or p.mandante_id = v_lan then v_gm := 0; v_gv := 3; end if;
  select * into v_ida from public.partidas x where x.liga_id = p.liga_id and x.temporada = p.temporada and x.divisao = p.divisao
    and x.fase = p.fase and p.fase in ('semifinal', 'final') and x.rodada = p.rodada - 1 and x.mandante_id = p.visitante_id and x.visitante_id = p.mandante_id;
  -- Metade das voltas repete o placar da ida (empate no somado): o roteiro sempre tem penaltis.
  -- A escolha vem da rodada e da divisao (fixas), nunca do id da partida (sorteado a cada execucao)
  if v_ida.id is not null and (p.rodada + ascii(p.divisao)) % 2 = 0 and v_fab not in (p.mandante_id, p.visitante_id) and v_lan not in (p.mandante_id, p.visitante_id) then
    v_gm := v_ida.gols_mandante;
    v_gv := v_ida.gols_visitante;
  end if;
  if v_ida.id is not null and v_gm + v_ida.gols_visitante = v_gv + v_ida.gols_mandante then
    v_pen := case when v_h % 2 = 1 then '[5, 4]'::jsonb else '[3, 4]'::jsonb end;
  end if;
  return jsonb_build_object('golsMandante', v_gm, 'golsVisitante', v_gv, 'penaltis', v_pen, 'automatico', true, 'noturno', false,
    'gols', coalesce((select jsonb_agg(jsonb_build_object('minuto', g, 'time', case when g <= v_gm then 0 else 1 end,
      'jogadorId', 'art-' || case when g <= v_gm then p.mandante_id else p.visitante_id end, 'nome', 'Artilheiro', 'assistenciaId', null))
      from generate_series(1, v_gm + v_gv) g), '[]'::jsonb));
end;
$$;
grant usage on schema teste to authenticated;
grant execute on function teste.placar_fim(public.partidas) to authenticated;
-- O teste nao espera a contagem 3, 2, 1 da Sala da Rodada: adianta o relogio da sala atual.
create or replace function teste.liberar_rodada(p_liga uuid) returns void language sql security definer as $$
  update public.rodadas_sala s set comeca_em = clock_timestamp() - interval '1 second'
  from public.ligas l where l.id = p_liga and s.liga_id = l.id and s.temporada = l.temporada_atual
    and s.rodada = l.rodada_atual and s.comeca_em > clock_timestamp() - interval '1 second';
$$;
grant execute on function teste.liberar_rodada(uuid) to authenticated;

-- 1. Antes do fim, ninguem aposenta nem vira a temporada
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000081');
select teste.esperar_erro($$select public.marcar_aposentadoria((select id from public.jogadores where nome = 'FAB-1'), true)$$, 'fim da temporada');
select teste.esperar_erro($$select public.virar_temporada((select id from public.ligas where codigo = 'FIM234'))$$, 'ainda não terminou');
select teste.esperar_erro($$select public.confirmar_virada((select id from public.ligas where codigo = 'FIM234'))$$, 'ainda não terminou');

-- 2. A temporada inteira, rodada a rodada, como os navegadores fazem (a Fabi e criadora: grava o
-- jogo da Lu pela Prancheta)
do $$
declare
  v_liga uuid := (select id from public.ligas where codigo = 'FIM234');
  v_r integer;
  v_p public.partidas;
  v_ia jsonb;
  v_dono uuid;
  v_volta integer := 0;
begin
  while (select status from public.ligas where id = v_liga) = 'temporada' and v_volta < 80 loop
    v_r := (select rodada_atual from public.ligas where id = v_liga);
    -- Sala da Rodada: cada tecnico com jogo clica em "Estou pronto"
    for v_dono in
      select distinct c.dono_id from public.partidas p join public.ligas l on l.id = p.liga_id
      join public.clubes c on c.id in (p.mandante_id, p.visitante_id) and c.dono_id is not null
      where p.liga_id = v_liga and p.temporada = l.temporada_atual and p.rodada = v_r and p.status <> 'encerrada'
    loop
      perform teste.como(v_dono::text);
      perform public.marcar_pronto_rodada(v_liga, true);
    end loop;
    perform teste.como('00000000-0000-0000-0000-000000000081');
    perform teste.liberar_rodada(v_liga);
    for v_p in
      select p.* from public.partidas p join public.ligas l on l.id = p.liga_id
      where p.liga_id = v_liga and p.temporada = l.temporada_atual and p.rodada = v_r and p.status <> 'encerrada'
        and exists (select 1 from public.clubes c where c.id in (p.mandante_id, p.visitante_id) and c.dono_id is not null)
    loop
      perform public.registrar_partida(v_p.id, teste.placar_fim(v_p));
    end loop;
    select coalesce(jsonb_agg(jsonb_build_object('partidaId', p.id, 'resultado', teste.placar_fim(p))), '[]'::jsonb) into v_ia
    from public.partidas p join public.ligas l on l.id = p.liga_id
    where p.liga_id = v_liga and p.temporada = l.temporada_atual and p.rodada = v_r
      and not exists (select 1 from public.clubes c where c.id in (p.mandante_id, p.visitante_id) and c.dono_id is not null);
    perform public.concluir_rodada(v_liga, v_r, v_ia);
    v_volta := v_volta + 1;
  end loop;
end;
$$;

reset role;
create temporary table jf as
select p.*, m.sigla as casa, v.sigla as fora from public.partidas p
join public.clubes m on m.id = p.mandante_id join public.clubes v on v.id = p.visitante_id
join public.ligas l on l.id = p.liga_id where l.codigo = 'FIM234' and p.temporada = 1;
select teste.afirmar((select status = 'entre_temporadas' and rodada_atual = 32 from public.ligas where codigo = 'FIM234'), 'Fim da temporada depois da final da C (rodada 31)');
select teste.afirmar(not exists (select 1 from jf where status <> 'encerrada'), 'Todos os jogos encerrados');
select teste.afirmar((select count(*) = 24 and min(rodada) = 24 and max(rodada) = 29 from jf where fase = 'segunda_fase'), '2a fase da C: 24 jogos nas rodadas 24 a 29');
select teste.afirmar((select count(*) = 8 from jf where fase = 'semifinal' and rodada in (20, 21)), 'Semifinais da A e da B nas rodadas 20 e 21');
select teste.afirmar((select count(*) = 4 from jf where fase = 'final' and divisao in ('A', 'B') and rodada in (22, 23))
  and (select count(*) = 2 from jf where fase = 'final' and divisao = 'C' and rodada in (30, 31)), 'Finais: A e B nas 22-23, C nas 30-31');
-- Grupos pela campanha: 1o, 4o, 5o e 8o x 2o, 3o, 6o e 7o; cada um 3 jogos em casa e 3 fora
create temporary table tab_c as
select * from public.temporada_tabela((select id from public.ligas where codigo = 'FIM234'), 1, 'C', 'pontos_corridos', null);
select teste.afirmar((select array_agg(distinct x order by x) from jf, lateral (values (mandante_id), (visitante_id)) v(x) where fase = 'segunda_fase' and grupo = 1)
  = (select array_agg(clube_id order by clube_id) from tab_c where posicao in (1, 4, 5, 8)), 'Grupo 1 = 1o, 4o, 5o e 8o');
select teste.afirmar((select array_agg(distinct x order by x) from jf, lateral (values (mandante_id), (visitante_id)) v(x) where fase = 'segunda_fase' and grupo = 2)
  = (select array_agg(clube_id order by clube_id) from tab_c where posicao in (2, 3, 6, 7)), 'Grupo 2 = 2o, 3o, 6o e 7o');
select teste.afirmar(not exists (select 1 from jf where fase = 'segunda_fase' group by mandante_id having count(*) <> 3), 'Cada um 3 jogos em casa no grupo');
select teste.afirmar((select clube_id from tab_c where posicao = 1) = (select id from public.clubes where sigla = 'FAB' and liga_id = (select id from public.ligas where codigo = 'FIM234')), 'FAB lider da 1a fase');
-- Semifinal: 1o x 4o e 2o x 3o, ida na casa da pior campanha
create temporary table tab_a as
select * from public.temporada_tabela((select id from public.ligas where codigo = 'FIM234'), 1, 'A', 'pontos_corridos', null);
select teste.afirmar(exists (select 1 from jf where divisao = 'A' and fase = 'semifinal' and rodada = 21
  and mandante_id = (select clube_id from tab_a where posicao = 1) and visitante_id = (select clube_id from tab_a where posicao = 4)), 'Semi 1o x 4o: volta na casa do 1o');
select teste.afirmar(exists (select 1 from jf where divisao = 'A' and fase = 'semifinal' and rodada = 20
  and mandante_id = (select clube_id from tab_a where posicao = 3) and visitante_id = (select clube_id from tab_a where posicao = 2)), 'Semi 2o x 3o: ida na casa do 3o');
-- Penaltis so (e sempre) na volta empatada no placar somado
select teste.afirmar(not exists (
  select 1 from jf v left join jf i on i.divisao = v.divisao and i.fase = v.fase and i.rodada = v.rodada - 1 and i.mandante_id = v.visitante_id and i.visitante_id = v.mandante_id
  where (v.penaltis_mandante is not null) <> (i.id is not null and v.gols_mandante + i.gols_visitante = v.gols_visitante + i.gols_mandante)), 'Penaltis so na volta empatada');
select teste.afirmar(exists (select 1 from jf where penaltis_mandante is not null), 'O roteiro do teste tem pelo menos uma disputa de penaltis');
-- O banco recusa a volta empatada sem penaltis e ignora penaltis fora dela
select teste.esperar_erro($$select public.temporada_penaltis((select v from public.partidas v join jf on jf.id = v.id where jf.fase = 'final' and jf.divisao = 'A' and jf.rodada = 23),
  jsonb_build_object('golsMandante', (select i.gols_mandante from jf i where i.fase = 'final' and i.divisao = 'A' and i.rodada = 22), 'golsVisitante', (select i.gols_visitante from jf i where i.fase = 'final' and i.divisao = 'A' and i.rodada = 22)))$$, 'precisa dos pênaltis');
select teste.afirmar(public.temporada_penaltis((select v from public.partidas v join jf on jf.id = v.id where jf.fase = 'final' and jf.divisao = 'A' and jf.rodada = 22),
  '{"golsMandante": 1, "golsVisitante": 1, "penaltis": [5, 4]}'::jsonb) is null, 'Penaltis no jogo de ida nao valem');
select teste.afirmar(not public.temporada_resultado_valido('{"golsMandante": 1, "golsVisitante": 1, "gols": [{}, {}], "penaltis": [4, 4]}'::jsonb)
  and not public.temporada_resultado_valido('{"golsMandante": 0, "golsVisitante": 0, "penaltis": [41, 3]}'::jsonb)
  and public.temporada_resultado_valido('{"golsMandante": 0, "golsVisitante": 0, "penaltis": [5, 3]}'::jsonb), 'Formato dos penaltis');

-- 3. Trofeus e premiacao
create temporary table tf as select t.*, c.sigla from public.trofeus t join public.clubes c on c.id = t.clube_id
where t.liga_id = (select id from public.ligas where codigo = 'FIM234');
select teste.afirmar((select count(*) = 3 from tf where tipo = 'campeao') and (select count(*) = 3 from tf where tipo = 'vice')
  and (select count(*) = 3 from tf where tipo = 'terceiro') and (select count(*) = 3 from tf where tipo = 'quarto'), 'Podio das 3 divisoes');
select teste.afirmar((select count(*) = 8 from tf where tipo = 'acesso') and (select count(*) = 4 from tf where tipo = 'acesso' and divisao = 'C'), 'Acesso: 4 da B e 4 da C');
select teste.afirmar((select descricao = 'Campeão da Série C' from tf where sigla = 'FAB' and tipo = 'campeao'), 'FAB campea da Serie C');
select teste.afirmar((select count(*) = 1 from public.extrato_financeiro e join public.clubes c on c.id = e.clube_id
  where c.sigla = 'FAB' and e.tipo = 'premiacao' and e.valor = 6000000 and c.liga_id = (select id from public.ligas where codigo = 'FIM234')), 'Premiacao de $ 6M para a campea da C');
select teste.afirmar(not exists (select 1 from public.extrato_financeiro e join public.clubes c on c.id = e.clube_id where c.dono_id is null and e.tipo = 'premiacao'), 'IA nao recebe premiacao no extrato');
-- Fechar a ultima rodada de novo nao premia de novo
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000081');
select teste.esperar_erro($$select public.concluir_rodada((select id from public.ligas where codigo = 'FIM234'), 31, '[]'::jsonb)$$, 'não está em andamento');

-- 4. Aposentadoria: so o tecnico do clube, so 34+, so no fim da temporada
select teste.como('00000000-0000-0000-0000-000000000082');
select teste.esperar_erro($$select public.marcar_aposentadoria((select id from public.jogadores where nome = 'FAB-1'), true)$$, 'técnico do clube');
select teste.como('00000000-0000-0000-0000-000000000081');
select teste.esperar_erro($$select public.marcar_aposentadoria((select id from public.jogadores where nome = 'FAB-5'), true)$$, '34 anos');
select public.marcar_aposentadoria((select id from public.jogadores where nome = 'FAB-1'), true);
select public.marcar_aposentadoria((select id from public.jogadores where nome = 'FAB-0'), true);
select public.marcar_aposentadoria((select id from public.jogadores where nome = 'FAB-0'), false);
-- Marco 6: Legado de Idolos (4 temporadas no clube contando a que terminou)
select teste.esperar_erro($$select public.escolher_legado((select id from public.jogadores where nome = 'FAB-1'), 'camisa_aposentada')$$, 'Só ídolos');
reset role;
update public.jogadores set temporadas_no_clube = 3 where nome in ('FAB-1', 'FAB-0');
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000081');
select teste.esperar_erro($$select public.escolher_legado((select id from public.jogadores where nome = 'FAB-0'), 'camisa_aposentada')$$, 'Só ídolos');
select teste.esperar_erro($$select public.escolher_legado((select id from public.jogadores where nome = 'FAB-1'), 'estatua')$$, 'inválida');
select public.escolher_legado((select id from public.jogadores where nome = 'FAB-1'), 'auxiliar_tecnico');
select teste.como('00000000-0000-0000-0000-000000000082');
select teste.esperar_erro($$select public.escolher_legado((select id from public.jogadores where nome = 'FAB-1'), null)$$, 'técnico do clube decide o legado');
select teste.como('00000000-0000-0000-0000-000000000081');
-- Classicos: a final da C e as semifinais com tecnico viraram rivalidade
select teste.afirmar(exists (select 1 from public.rivalidades r join public.clubes c on c.id in (r.clube_a_id, r.clube_b_id)
  where c.sigla = 'FAB' and r.origem = 'mata_mata' and r.liga_id = (select id from public.ligas where codigo = 'FIM234')), 'Mata-mata do tecnico virou classico');
select teste.esperar_erro($$update public.jogadores set vai_aposentar = true where nome = 'FAB-2'$$, 'permission denied');
select public.confirmar_virada((select id from public.ligas where codigo = 'FIM234'));
select teste.afirmar((select pronto_temporada = 2 from public.clubes where sigla = 'FAB' and liga_id = (select id from public.ligas where codigo = 'FIM234')), 'Fabi pronta para a temporada 2');
select teste.como('00000000-0000-0000-0000-000000000083');
select teste.esperar_erro($$select public.confirmar_virada((select id from public.ligas where codigo = 'FIM234'))$$, 'Só quem joga');
select teste.como('00000000-0000-0000-0000-000000000082');
select teste.esperar_erro($$select public.virar_temporada((select id from public.ligas where codigo = 'FIM234'))$$, 'Só o criador');

-- 5. A virada
reset role;
create temporary table antes as
select c.id, c.sigla, c.divisao, c.caixa, (select array_agg(t.clube_id) from public.trofeus t where t.liga_id = c.liga_id and t.tipo = 'acesso' and t.divisao = 'B') as sobem_b
from public.clubes c where c.liga_id = (select id from public.ligas where codigo = 'FIM234');
create temporary table caem_a as
select clube_id from public.temporada_tabela((select id from public.ligas where codigo = 'FIM234'), 1, 'A', 'pontos_corridos', null) where posicao > 16;
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000081');
select teste.afirmar(public.virar_temporada((select id from public.ligas where codigo = 'FIM234')) = 2, 'Temporada 2 comecou');
reset role;
select teste.afirmar((select status = 'temporada' and temporada_atual = 2 and rodada_atual = 1 from public.ligas where codigo = 'FIM234'), 'Liga na rodada 1 da temporada 2');
-- Base da IA: cada clube da IA com menos de 28 subiu garotos de 17-18 anos (2 no maximo), nenhum para os tecnicos
select teste.afirmar((select count(*) > 0 from public.jogadores j join public.ligas l on l.id = j.liga_id where l.codigo = 'FIM234' and j.origem = 'base'), 'IA subiu garotos da base');
select teste.afirmar(not exists (select 1 from public.jogadores j join public.clubes c on c.id = j.clube_id join public.ligas l on l.id = j.liga_id
  where l.codigo = 'FIM234' and j.origem = 'base' and (c.dono_id is not null or j.idade not between 17 and 18 or j.overall not between 48 and 64 or j.potencial > 92)), 'Garotos da base da IA dentro das faixas');
select teste.afirmar(not exists (select 1 from public.jogadores j join public.ligas l on l.id = j.liga_id where l.codigo = 'FIM234' and j.origem = 'base'
  group by j.clube_id having count(*) > 2), 'No maximo 2 garotos por clube da IA na virada');
select teste.afirmar((select count(*) = 656 from public.partidas p join public.ligas l on l.id = p.liga_id where l.codigo = 'FIM234' and p.temporada = 2), 'Calendario novo (190 + 190 + 276)');
select teste.afirmar((select count(*) = 20 from public.clubes c join public.ligas l on l.id = c.liga_id where l.codigo = 'FIM234' and c.divisao = 'A')
  and (select count(*) = 20 from public.clubes c join public.ligas l on l.id = c.liga_id where l.codigo = 'FIM234' and c.divisao = 'B')
  and (select count(*) = 24 from public.clubes c join public.ligas l on l.id = c.liga_id where l.codigo = 'FIM234' and c.divisao = 'C'), 'Divisoes com 20, 20 e 24');
select teste.afirmar((select divisao = 'B' from public.clubes where sigla = 'FAB' and liga_id = (select id from public.ligas where codigo = 'FIM234')), 'FAB subiu para a B');
select teste.afirmar(not exists (select 1 from public.clubes c where c.id in (select clube_id from caem_a) and c.divisao <> 'B'), 'Os 4 ultimos da A cairam');
select teste.afirmar(not exists (select 1 from public.clubes c, antes a where c.id = any (a.sobem_b) and a.id = c.id and c.divisao <> 'A'), 'Os 4 primeiros da B subiram');
-- Serie D: LAN fica na C, perde 30% do caixa e a moral vai para 30
select teste.afirmar((select c.divisao = 'C' and c.moral = 30 and c.caixa = a.caixa - round(a.caixa * 0.3 / 50000) * 50000
  from public.clubes c join antes a on a.id = c.id where c.sigla = 'LAN' and c.liga_id = (select id from public.ligas where codigo = 'FIM234')), 'Castigo da Serie D');
select teste.afirmar(exists (select 1 from public.extrato_financeiro e join public.clubes c on c.id = e.clube_id where c.sigla = 'LAN' and e.tipo = 'castigo'
  and c.liga_id = (select id from public.ligas where codigo = 'FIM234')), 'Castigo no extrato');
-- Aposentadorias, idade e evolucao
select teste.afirmar(not exists (select 1 from public.jogadores where nome = 'FAB-1'), 'Veterano marcado se aposentou');
select teste.afirmar((select tipo = 'auxiliar_tecnico' and temporadas = 4 and bonus_overall = 2 and posicao is not null
  from public.legado_idolos where nome = 'FAB-1'), 'Idolo virou Auxiliar Tecnico no Legado');
select teste.afirmar((select temporadas_no_clube = 4 and legado_escolha is null from public.jogadores where nome = 'FAB-0'), 'Quem fica soma a temporada no clube');
update public.jogadores set clube_id = null where nome = 'FAB-0';
select teste.afirmar((select temporadas_no_clube = 0 from public.jogadores where nome = 'FAB-0'), 'Trocar de clube zera a contagem');
select teste.afirmar((select idade = 39 and overall < 65 from public.jogadores where nome = 'FAB-0'), 'Veterano desmarcado continua (39 anos, OVR caiu)');
select teste.afirmar(not exists (select 1 from public.jogadores where nome like 'PAE-0'), 'IA aposentou o de 38');
select teste.afirmar((select idade = 36 from public.jogadores where nome = 'PAE-1'), 'IA manteve o de 35 bom');
select teste.afirmar(not exists (select 1 from public.jogadores j join public.ligas l on l.id = j.liga_id where l.codigo = 'FIM234' and j.vai_aposentar), 'Marcas zeradas');
select teste.afirmar(not exists (select 1 from public.jogadores j join public.ligas l on l.id = j.liga_id
  where l.codigo = 'FIM234' and (j.preco_base <> public.temporada_preco_base(j.overall) or j.valor_mercado <> j.preco_base or j.potencial < j.overall)), 'Precos e Potencial acompanham o OVR novo');
select teste.afirmar(not exists (select 1 from public.clubes c join public.ligas l on l.id = c.liga_id
  where l.codigo = 'FIM234' and c.dono_id is null and (select count(*) from public.jogadores j where j.clube_id = c.id) < 18), 'IA completou os elencos');
select teste.afirmar(not exists (select 1 from public.clubes c join public.ligas l on l.id = c.liga_id where l.codigo = 'FIM234' and c.pronto_temporada is not null), 'Prontos zerados');
select teste.afirmar((select campeao_a_id is not null and campeao_b_id is not null and (artilheiro ->> 'gols')::integer > 0 and resumo ? 'C'
  from public.temporadas_historico h join public.ligas l on l.id = h.liga_id where l.codigo = 'FIM234' and h.temporada = 1), 'Historico de campeoes');

-- 6. Visitante sem login nao chama as funcoes novas; as internas ficam fechadas
set role anon;
select teste.esperar_erro($$select public.virar_temporada(gen_random_uuid())$$, 'permission denied');
select teste.esperar_erro($$select public.confirmar_virada(gen_random_uuid())$$, 'permission denied');
select teste.esperar_erro($$select public.marcar_aposentadoria(gen_random_uuid(), true)$$, 'permission denied');
set role authenticated;
select teste.esperar_erro($$select public.temporada_avancar_fases(gen_random_uuid())$$, 'permission denied');
select teste.esperar_erro($$select public.temporada_proxima_fase(gen_random_uuid(), 'A')$$, 'permission denied');
reset role;
select 'teste_fim_temporada: ok' as resultado;
