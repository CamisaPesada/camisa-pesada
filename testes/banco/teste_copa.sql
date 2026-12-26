-- =====================================================================
-- Testes da Copa Relampago (modo de jogo de 2026-12-21): config da liga, vagas na divisao 'A',
-- sorteio dos grupos em potes (1 tecnico por grupo), turno unico, mata-mata em jogo unico com
-- penaltis, trofeus e a copa encerrada, sem financas por rodada. Mesma conta de src/lib/copa.ts.
-- Roda depois de teste_regras.sql (usa o schema "teste") e de teste_fim_temporada.sql
-- (teste.liberar_rodada).
-- =====================================================================
\set ON_ERROR_STOP 1
set client_min_messages = warning;

reset role;
insert into auth.users values
  ('00000000-0000-0000-0000-0000000000c1'),
  ('00000000-0000-0000-0000-0000000000c2');
set role authenticated;
select teste.como('00000000-0000-0000-0000-0000000000c1');
select public.entrar_com_apelido('Cris Copa', '1111');
select teste.como('00000000-0000-0000-0000-0000000000c2');
select public.entrar_com_apelido('Dedé Copa', '2222');

-- 0. A config precisa ser uma copa valida
reset role;
select teste.esperar_erro($$insert into public.ligas (codigo, nome, criador_id, seed, config)
  values ('CPX234', 'Copa Torta', '00000000-0000-0000-0000-0000000000c1', 1, '{"modo": "copa", "copa": {"tamanho": 12, "vagasIA": "serie_a", "estadioFinal": "maracana"}}')$$,
  'ligas_config_valida');
select teste.esperar_erro($$insert into public.ligas (codigo, nome, criador_id, seed, config)
  values ('CPX235', 'Modo Torto', '00000000-0000-0000-0000-0000000000c1', 1, '{"modo": "solo"}')$$,
  'ligas_config_valida');
-- Duracao real dos jogos (2026-12-25): contra a IA 2 a 5 min, entre amigos 4 a 7, inteiros
select teste.esperar_erro($$insert into public.ligas (codigo, nome, criador_id, seed, config)
  values ('CPX236', 'Rapida Demais', '00000000-0000-0000-0000-0000000000c1', 1, '{"modo": "carreira", "duracao": {"bot": 1, "amigos": 5}}')$$,
  'ligas_config_valida');
select teste.esperar_erro($$insert into public.ligas (codigo, nome, criador_id, seed, config)
  values ('CPX237', 'Lenta Demais', '00000000-0000-0000-0000-0000000000c1', 1, '{"modo": "carreira", "duracao": {"bot": 3, "amigos": 8}}')$$,
  'ligas_config_valida');
select teste.esperar_erro($$insert into public.ligas (codigo, nome, criador_id, seed, config)
  values ('CPX238', 'Meio Minuto', '00000000-0000-0000-0000-0000000000c1', 1, '{"modo": "carreira", "duracao": {"bot": 3.5, "amigos": 5}}')$$,
  'ligas_config_valida');
select teste.esperar_erro($$insert into public.ligas (codigo, nome, criador_id, seed, config)
  values ('CPX239', 'Texto', '00000000-0000-0000-0000-0000000000c1', 1, '{"modo": "carreira", "duracao": {"bot": "3", "amigos": 5}}')$$,
  'ligas_config_valida');
insert into public.ligas (codigo, nome, criador_id, seed, config)
  values ('CPX240', 'Duracao Certa', '00000000-0000-0000-0000-0000000000c1', 1, '{"modo": "carreira", "duracao": {"bot": 2, "amigos": 7}}');
delete from public.ligas where codigo = 'CPX240';

-- Copa de 8 (2 grupos): o criador cria a liga e os 8 clubes da IA pela RLS, como o navegador
set role authenticated;
select teste.como('00000000-0000-0000-0000-0000000000c1');
insert into public.ligas (codigo, nome, criador_id, seed, config, orcamento_inicial)
values ('CPA234', 'Copa dos Amigos', '00000000-0000-0000-0000-0000000000c1', 77,
        '{"modo": "copa", "copa": {"tamanho": 8, "vagasIA": "serie_a", "estadioFinal": "maracana"}, "duracao": {"bot": 5, "amigos": 4}}', 150000000);
insert into public.clubes (liga_id, divisao, vaga, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva, forca_real)
select l.id, 'A', v, 'Gigante ' || v, 'G' || chr(64 + v) || 'X', 'SP', 'Campinas', -22.9, -47.06, teste.escudo(), teste.uniforme(), teste.uniforme(), 80 - v
from public.ligas l, generate_series(1, 8) v where l.codigo = 'CPA234';
select teste.afirmar(public.liga_eh_copa(teste.liga('CPA234')), 'A liga e uma copa');

-- Os tecnicos assumem vagas da divisao 'A' (na Carreira so a Serie C)
select public.assumir_vaga((select c.id from public.clubes c join public.ligas l on l.id = c.liga_id where l.codigo = 'CPA234' and c.vaga = 1),
  'Cris FC', 'CRI', 'SP', 'Campinas', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme());
select teste.como('00000000-0000-0000-0000-0000000000c2');
select public.assumir_vaga((select c.id from public.clubes c join public.ligas l on l.id = c.liga_id where l.codigo = 'CPA234' and c.vaga = 2),
  'Dedé FC', 'DED', 'SP', 'Campinas', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme());

-- Elencos de 18 e o Mercado fechado: calendario dos grupos
reset role;
insert into public.jogadores (liga_id, clube_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado)
select c.liga_id, c.id, c.sigla || '-' || i,
       (array['GOL', 'GOL', 'ZAG', 'ZAG', 'ZAG', 'LAT', 'LAT', 'VOL', 'VOL', 'MEI', 'MEI', 'ATA', 'ATA', 'MEI', 'ATA', 'ZAG', 'VOL', 'LAT'])[i + 1],
       65, 70, 25, 1000000, 15000, 1000000
from public.clubes c join public.ligas l on l.id = c.liga_id, generate_series(0, 17) i
where l.codigo = 'CPA234';
update public.ligas set status = 'mercado' where codigo = 'CPA234';
select public.mercado_fechar(teste.liga('CPA234'));
update public.clubes set caixa = 20000000 where sigla in ('CRI', 'DED') and liga_id = teste.liga('CPA234');

create temporary table cg as
select p.*, m.sigla as casa, v.sigla as fora from public.partidas p
join public.clubes m on m.id = p.mandante_id join public.clubes v on v.id = p.visitante_id
join public.ligas l on l.id = p.liga_id where l.codigo = 'CPA234';
select teste.afirmar((select count(*) from cg) = 12 and (select bool_and(fase = 'grupos' and divisao = 'A') from cg)
  and (select max(rodada) from cg) = 3, 'Fase de grupos: 2 grupos de 4 em turno unico (12 jogos em 3 rodadas)');
select teste.afirmar((select count(*) from (select c, count(*) n from (select casa c from cg union all select fora from cg) x group by c) y where n = 3) = 8,
  'Cada clube joga 3 vezes na fase de grupos');
select teste.afirmar((select count(distinct grupo) from cg where 'CRI' in (casa, fora) or 'DED' in (casa, fora)) = 2
  and (select count(*) from cg where 'CRI' in (casa, fora) and 'DED' in (casa, fora)) = 0, 'Os 2 tecnicos caem em grupos diferentes (pote dos tecnicos)');
-- Pote da IA mais forte (vagas 3 e 4: forca 77 e 76) tambem se separa
select teste.afirmar((select count(distinct grupo) from cg where 'GCX' in (casa, fora) or 'GDX' in (casa, fora)) = 2
  and (select count(*) from cg where 'GCX' in (casa, fora) and 'GDX' in (casa, fora)) = 0, 'Cabecas de chave da IA em grupos diferentes');

-- Mata-mata da copa: empate exige penaltis diferentes
select teste.esperar_erro($$select public.temporada_penaltis(
  jsonb_populate_record(null::public.partidas, '{"fase": "semifinal_unica", "rodada": 4, "divisao": "A"}'),
  '{"golsMandante": 1, "golsVisitante": 1}')$$, 'precisa dos pênaltis');

-- Placar do teste: CRI sempre ganha de 3 x 0, o resto pelo hash; no mata-mata empata e vai aos penaltis
create or replace function teste.placar_copa(p public.partidas) returns jsonb language plpgsql as $$
declare
  v_cri uuid := (select id from public.clubes where sigla = 'CRI' and liga_id = p.liga_id);
  -- Hash das siglas e da fase (fixos), nunca do id da partida (uuid sorteado a cada execucao)
  v_h bigint := abs(hashtext((select m.sigla || v.sigla || p.fase from public.clubes m, public.clubes v
    where m.id = p.mandante_id and v.id = p.visitante_id))::bigint);
  v_gm integer := v_h % 3;
  v_gv integer := (v_h / 3) % 3;
  v_pen jsonb := 'null'::jsonb;
begin
  -- Mata-mata sem o CRI sempre empata: o roteiro sempre passa pelos penaltis
  if p.fase <> 'grupos' then v_gv := v_gm; end if;
  if p.mandante_id = v_cri then v_gm := 3; v_gv := 0; end if;
  if p.visitante_id = v_cri then v_gm := 0; v_gv := 3; end if;
  if p.fase <> 'grupos' and v_gm = v_gv then
    v_pen := case when v_h % 4 = 0 then '[5, 4]'::jsonb else '[3, 4]'::jsonb end;
  end if;
  return jsonb_build_object('golsMandante', v_gm, 'golsVisitante', v_gv, 'penaltis', v_pen, 'automatico', true, 'noturno', false,
    'gols', coalesce((select jsonb_agg(jsonb_build_object('minuto', g, 'time', case when g <= v_gm then 0 else 1 end,
      'jogadorId', 'art-' || case when g <= v_gm then p.mandante_id else p.visitante_id end, 'nome', 'Artilheiro', 'assistenciaId', null))
      from generate_series(1, v_gm + v_gv) g), '[]'::jsonb));
end;
$$;
grant execute on function teste.placar_copa(public.partidas) to authenticated;

-- Na copa nao ha renovacao de contrato nem Peneira da Base (sem salarios nem temporada seguinte)
set role authenticated;
select teste.como('00000000-0000-0000-0000-0000000000c1');
select teste.esperar_erro($$select public.mercado_aberto_renovar((select j.id from public.jogadores j join public.clubes c on c.id = j.clube_id
  join public.ligas l on l.id = c.liga_id where l.codigo = 'CPA234' and c.sigla = 'CRI' limit 1))$$, 'Copa Relâmpago');
select teste.esperar_erro($$select public.peneira_abrir(teste.liga('CPA234'), 'boa')$$, 'Copa Relâmpago');
reset role;
-- A copa inteira, rodada a rodada, como os navegadores fazem (o Cris e criador: grava o jogo do Dedé)
set role authenticated;
do $$
declare
  v_liga uuid := teste.liga('CPA234');
  v_r integer;
  v_p public.partidas;
  v_ia jsonb;
  v_dono uuid;
  v_volta integer := 0;
begin
  while (select status from public.ligas where id = v_liga) = 'temporada' and v_volta < 20 loop
    v_r := (select rodada_atual from public.ligas where id = v_liga);
    for v_dono in
      select distinct c.dono_id from public.partidas p
      join public.clubes c on c.id in (p.mandante_id, p.visitante_id) and c.dono_id is not null
      where p.liga_id = v_liga and p.rodada = v_r and p.status <> 'encerrada'
    loop
      perform teste.como(v_dono::text);
      perform public.marcar_pronto_rodada(v_liga, true);
    end loop;
    perform teste.como('00000000-0000-0000-0000-0000000000c1');
    perform teste.liberar_rodada(v_liga);
    for v_p in
      select p.* from public.partidas p
      where p.liga_id = v_liga and p.rodada = v_r and p.status <> 'encerrada'
        and exists (select 1 from public.clubes c where c.id in (p.mandante_id, p.visitante_id) and c.dono_id is not null)
    loop
      perform public.registrar_partida(v_p.id, teste.placar_copa(v_p));
    end loop;
    select coalesce(jsonb_agg(jsonb_build_object('partidaId', p.id, 'resultado', teste.placar_copa(p))), '[]'::jsonb) into v_ia
    from public.partidas p
    where p.liga_id = v_liga and p.rodada = v_r
      and not exists (select 1 from public.clubes c where c.id in (p.mandante_id, p.visitante_id) and c.dono_id is not null);
    perform public.concluir_rodada(v_liga, v_r, v_ia);
    v_volta := v_volta + 1;
  end loop;
end;
$$;

reset role;
drop table cg;
create temporary table cg as
select p.*, m.sigla as casa, v.sigla as fora from public.partidas p
join public.clubes m on m.id = p.mandante_id join public.clubes v on v.id = p.visitante_id
join public.ligas l on l.id = p.liga_id where l.codigo = 'CPA234';
select teste.afirmar((select status from public.ligas where codigo = 'CPA234') = 'encerrada', 'A copa termina encerrada');
select teste.afirmar((select count(*) from cg where fase = 'semifinal_unica') = 2 and (select count(*) from cg where fase = 'final_unica') = 1
  and (select count(*) from cg where fase in ('quartas', 'oitavas')) = 0, 'Copa de 8: semifinais e final em jogo unico');
select teste.afirmar((select max(rodada) from cg) = 5 and (select count(*) from cg where 'CRI' in (casa, fora)) = 5, 'Campeao joga 5 vezes, em 5 rodadas');
-- Semifinal: o lider de um grupo contra o vice do outro, o lider em casa
select teste.afirmar((select bool_and(grupo is not null) from cg where fase <> 'grupos'), 'Mata-mata guarda a posicao na chave');
select teste.afirmar(exists (select 1 from cg where fase = 'semifinal_unica' and casa = 'CRI'), 'Lider do grupo decide a semifinal em casa');
select teste.afirmar((select bool_and(penaltis_mandante is not null and penaltis_mandante <> penaltis_visitante) from cg
  where fase <> 'grupos' and gols_mandante = gols_visitante), 'Empate no mata-mata tem penaltis');
select teste.afirmar(exists (select 1 from cg where fase <> 'grupos' and gols_mandante = gols_visitante), 'O roteiro passou por penaltis');
select teste.afirmar((select string_agg(t.tipo || ':' || c.sigla, ',' order by t.tipo) from public.trofeus t join public.clubes c on c.id = t.clube_id
  join public.ligas l on l.id = t.liga_id where l.codigo = 'CPA234') like 'campeao:CRI,vice:%', 'Trofeus de campeao (CRI) e vice');
select teste.afirmar((select descricao from public.trofeus t join public.ligas l on l.id = t.liga_id where l.codigo = 'CPA234' and t.tipo = 'campeao') = 'Campeão da Copa dos Amigos',
  'Trofeu com o nome da copa');
-- Sem financas na copa: o caixa dos tecnicos nao mexeu e nao ha extrato de rodada
select teste.afirmar((select bool_and(caixa = 20000000) from public.clubes where sigla in ('CRI', 'DED') and liga_id = teste.liga('CPA234')),
  'Sem salarios, cota nem bilheteria na copa');
select teste.afirmar(not exists (select 1 from public.extrato_financeiro e join public.clubes c on c.id = e.clube_id join public.ligas l on l.id = c.liga_id
  where l.codigo = 'CPA234' and e.rodada is not null), 'Sem extrato de rodada na copa');
-- Copa encerrada: nada mais acontece e o criador pode apagar mesmo com o amigo dentro
set role authenticated;
select teste.como('00000000-0000-0000-0000-0000000000c1');
select teste.esperar_erro($$select public.concluir_rodada(teste.liga('CPA234'), 6, '[]')$$, 'não está em andamento');
select public.apagar_liga(teste.liga('CPA234'), 'CPA234');
reset role;
select teste.afirmar(not exists (select 1 from public.ligas where codigo = 'CPA234'), 'Copa encerrada apagada pelo criador');
