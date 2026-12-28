-- =====================================================================
-- Testes da Temporada (Marco 5c): calendario ao fechar o Mercado, Prancheta no banco, jogo do
-- tecnico (registrar_partida) e fechamento da rodada (concluir_rodada). Roda depois de
-- teste_regras.sql (usa as funcoes do schema "teste"). Mesma conta de src/lib/temporada/.
-- =====================================================================
\set ON_ERROR_STOP 1
set client_min_messages = warning;

reset role;
insert into auth.users values
  ('00000000-0000-0000-0000-000000000071'),
  ('00000000-0000-0000-0000-000000000072'),
  ('00000000-0000-0000-0000-000000000073');
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000071');
select public.entrar_com_apelido('Tia Temporada', '1111');
select teste.como('00000000-0000-0000-0000-000000000072');
select public.entrar_com_apelido('Teo Temporada', '2222');
select teste.como('00000000-0000-0000-0000-000000000073');
select public.entrar_com_apelido('Tom de Fora', '3333');

-- 0. Sorteio da tabela: a mesma conta de chaveDoSorteio (calendario.test.ts)
reset role;
select teste.afirmar(public.temporada_chave_sorteio(1, 0) = 7920, 'chave(1, 0)');
select teste.afirmar(public.temporada_chave_sorteio(2, 100002) = 7921, 'chave(2, 100002)');
select teste.afirmar(public.temporada_chave_sorteio(24, 4294967295) = 89050, 'chave(24, 4294967295)');
select teste.afirmar(public.temporada_chave_sorteio(5, 123456789) = 90670, 'chave(5, 123456789)');
select teste.afirmar(public.treino_depois_da_rodada(null, 'contra_ataque', '5-4-1', 'estrategista') -> 'estilos' = '{"posse": 47, "contra_ataque": 66, "jogo_direto": 47, "pelas_pontas": 47}'::jsonb
  and (public.treino_depois_da_rodada('{"estilos": {"posse": 94}, "formacoes": {"4-4-2": 26}}', 'posse', '4-3-3', null) -> 'estilos' ->> 'posse')::int = 95
  and (public.treino_depois_da_rodada('{"estilos": {"posse": 94}, "formacoes": {"4-4-2": 26}}', 'posse', '4-3-3', null) -> 'formacoes' ->> '4-4-2')::int = 25,
  'Treino por rodada (treinarNaRodada): ganho, Estrategista em dobro, teto e piso');
select teste.afirmar(public.temporada_moral_depois(70, 2, 0, null) = 74 and public.temporada_moral_depois(70, 0, 1, null) = 66
  and public.temporada_moral_depois(70, 0, 1, 'paizao') = 68 and public.temporada_moral_depois(100, 1, 0, null) = 100
  and public.temporada_moral_depois(30, 1, 1, null) = 36 and public.temporada_moral_depois(0, 0, 3, null) = 6
  and public.temporada_moral_depois(71, 1, 1, null) = 71, 'Moral depois do jogo (moralDepoisDoJogo: volta 15% para 70)');

-- Liga completa (20 + 20 + 24) com 2 tecnicos na Serie C
insert into public.ligas (codigo, nome, criador_id, seed, status) values ('TMP234', 'Liga da Temporada', '00000000-0000-0000-0000-000000000071', 123456789, 'lobby');
insert into public.clubes (liga_id, divisao, vaga, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva)
select l.id, d.divisao, v, 'Clube ' || d.divisao || v,
       chr(80 + (case d.divisao when 'A' then 0 when 'B' then 1 else 2 end)) || chr(65 + (v - 1) / 26) || chr(65 + (v - 1) % 26),
       'SP', 'Campinas', -22.9, -47.06, teste.escudo(), teste.uniforme(), teste.uniforme()
from public.ligas l, (values ('A', 20), ('B', 20), ('C', 24)) as d(divisao, n), generate_series(1, d.n) v
where l.codigo = 'TMP234';
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000071');
select public.assumir_vaga((select c.id from public.clubes c join public.ligas l on l.id = c.liga_id where l.codigo = 'TMP234' and c.divisao = 'C' and c.vaga = 1),
  'Tia FC', 'TIA', 'SP', 'Campinas', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme());
select teste.como('00000000-0000-0000-0000-000000000072');
select public.assumir_vaga((select c.id from public.clubes c join public.ligas l on l.id = c.liga_id where l.codigo = 'TMP234' and c.divisao = 'C' and c.vaga = 2),
  'Teo FC', 'TEO', 'SP', 'Campinas', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme());

-- 1. Antes do Mercado fechar nao ha calendario nem rodada
reset role;
select teste.afirmar((select count(*) = 0 from public.partidas p join public.ligas l on l.id = p.liga_id where l.codigo = 'TMP234'), 'Sem jogos no lobby');
update public.ligas set status = 'mercado' where codigo = 'TMP234';
select public.mercado_fechar(teste.liga('TMP234'));
select teste.afirmar((select bool_and(entrosamento = 40 and chegadas_janela = 0) from public.clubes c where c.liga_id = teste.liga('TMP234') and c.dono_id is not null), 'Mercado fechado: entrosamento do tecnico comeca em 40');
select teste.afirmar((select status = 'temporada' and rodada_atual = 1 from public.ligas where codigo = 'TMP234'), 'Mercado fechado: temporada na rodada 1');

-- 2. Calendario: 380 + 380 (turno e returno) + 276 (Serie C em turno unico); cada clube uma vez por rodada
select teste.afirmar((select count(*) = 1036 from public.partidas p join public.ligas l on l.id = p.liga_id where l.codigo = 'TMP234'), 'Total de jogos da temporada');
select teste.afirmar((select max(rodada) = 38 from public.partidas p join public.ligas l on l.id = p.liga_id where l.codigo = 'TMP234' and p.divisao = 'A'), 'Serie A: 38 rodadas');
select teste.afirmar((select max(rodada) = 23 from public.partidas p join public.ligas l on l.id = p.liga_id where l.codigo = 'TMP234' and p.divisao = 'C'), 'Serie C: 23 rodadas');
select teste.afirmar(not exists (
  select 1 from (
    select p.rodada, x.clube from public.partidas p join public.ligas l on l.id = p.liga_id,
      lateral (values (p.mandante_id), (p.visitante_id)) as x(clube)
    where l.codigo = 'TMP234') t
  group by rodada, clube having count(*) > 1), 'Ninguem joga duas vezes na mesma rodada');
select teste.afirmar(not exists (
  select 1 from public.partidas p join public.ligas l on l.id = p.liga_id where l.codigo = 'TMP234' and p.divisao = 'C'
  group by least(p.mandante_id, p.visitante_id), greatest(p.mandante_id, p.visitante_id) having count(*) <> 1), 'Serie C: todos contra todos uma vez');
select teste.afirmar(not exists (
  select 1 from public.partidas p join public.ligas l on l.id = p.liga_id where l.codigo = 'TMP234' and p.divisao = 'A'
  group by p.mandante_id, p.visitante_id having count(*) <> 1), 'Serie A: cada confronto uma vez em cada casa');
select teste.afirmar(not exists (
  select 1 from public.partidas p join public.ligas l on l.id = p.liga_id where l.codigo = 'TMP234' and p.divisao = 'C'
  group by p.mandante_id having count(*) not in (11, 12)), 'Serie C: 11 ou 12 jogos em casa');
select teste.afirmar(public.temporada_gerar_calendario(teste.liga('TMP234')) = 0, 'Calendario nasce uma vez so');

-- 3. Prancheta no banco: so o tecnico do clube, so objeto leve
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000071');
select public.salvar_prancheta(teste.clube('TIA'), '{"planos": [], "titulares": null}'::jsonb);
select teste.afirmar((public.minhas_pranchetas(teste.liga('TMP234')) -> teste.clube('TIA')::text -> 'prancheta') ? 'planos', 'Prancheta salva');
select teste.afirmar(not (public.minhas_pranchetas(teste.liga('TMP234')) ? teste.clube('TEO')::text), 'minhas_pranchetas so traz o proprio clube');
-- Prancheta e treino sao segredo: ninguem le a coluna direto (nem o dono; ele usa minhas_pranchetas)
select teste.esperar_erro($$select prancheta from public.clubes where sigla = 'TIA'$$, 'permission denied');
select teste.esperar_erro($$select treino from public.clubes where sigla = 'TIA'$$, 'permission denied');
select teste.esperar_erro($$select * from public.clubes where sigla = 'TIA'$$, 'permission denied');
select teste.afirmar((select count(nome) from public.clubes where sigla = 'TEO') = 1, 'As outras colunas do clube continuam legiveis');
-- Quem nao joga na liga (em andamento) nao ve a liga, os clubes, os jogadores nem os jogos
select teste.como('00000000-0000-0000-0000-000000000079');
select teste.afirmar((select count(*) from public.ligas where codigo = 'TMP234') = 0, 'Liga em andamento invisivel para quem esta fora');
select teste.afirmar((select count(*) from public.clubes where liga_id = teste.liga('TMP234')) = 0, 'Clubes invisiveis para quem esta fora');
select teste.afirmar((select count(*) from public.jogadores where liga_id = teste.liga('TMP234')) = 0, 'Jogadores invisiveis para quem esta fora');
select teste.afirmar((select count(*) from public.partidas where liga_id = teste.liga('TMP234')) = 0, 'Jogos invisiveis para quem esta fora');
select teste.afirmar(public.minhas_pranchetas(teste.liga('TMP234')) = '{}'::jsonb, 'Quem esta fora nao tem prancheta');
select teste.como('00000000-0000-0000-0000-000000000072');
select teste.afirmar((select count(*) from public.partidas where liga_id = teste.liga('TMP234')) > 0, 'Quem joga na liga ve os jogos');
select teste.como('00000000-0000-0000-0000-000000000071');
select teste.esperar_erro($$select public.salvar_prancheta(teste.clube('TEO'), '{}'::jsonb)$$, 'Só o técnico');
select teste.esperar_erro($$select public.salvar_prancheta(teste.clube('TIA'), '[1, 2]'::jsonb)$$, 'Prancheta inválida');
select teste.esperar_erro($$select public.salvar_prancheta(teste.clube('TIA'), jsonb_build_object('x', repeat('a', 9000)))$$, 'Prancheta inválida');
select teste.esperar_erro($$update public.clubes set prancheta = '{}'::jsonb where sigla = 'TIA'$$, 'permission denied');

-- 4. Jogo do tecnico: so os tecnicos do jogo, so a rodada atual, placar coerente, uma vez
create temporary table jogo as
select p.id, p.rodada, m.sigla as casa, v.sigla as fora from public.partidas p
join public.clubes m on m.id = p.mandante_id join public.clubes v on v.id = p.visitante_id
join public.ligas l on l.id = p.liga_id where l.codigo = 'TMP234';
select teste.afirmar((select count(*) = 1 from jogo where rodada = 1 and 'TIA' in (casa, fora)), 'Tia joga na rodada 1');
select teste.afirmar(not exists (select 1 from jogo where rodada = 1 and 'TIA' in (casa, fora) and 'TEO' in (casa, fora)), 'Tia e Teo nao se enfrentam na rodada 1 (seed do teste)');
select teste.esperar_erro($$select public.registrar_partida((select id from jogo where rodada = 1 and casa not in ('TIA', 'TEO') and fora not in ('TIA', 'TEO') limit 1), '{"golsMandante": 0, "golsVisitante": 0}'::jsonb)$$, 'Jogo da IA');
select teste.esperar_erro($$select public.registrar_partida((select id from jogo where rodada = 2 and 'TIA' in (casa, fora)), '{"golsMandante": 0, "golsVisitante": 0}'::jsonb)$$, 'rodada atual');
select teste.esperar_erro($$select public.registrar_partida((select id from jogo where 'TIA' in (casa, fora) and 'TEO' in (casa, fora)), '{"golsMandante": 0, "golsVisitante": 0}'::jsonb)$$, 'Jogo entre amigos');
-- 4a. Sala da Rodada ("Hora marcada para todos"): o jogo so vale depois que todos clicam em pronto
select teste.afirmar((select count(*) = 1 from public.rodadas_sala s join public.ligas l on l.id = s.liga_id where l.codigo = 'TMP234' and s.rodada = 1 and s.comeca_em is null), 'Sala da rodada 1 aberta sozinha');
select teste.esperar_erro($$select public.registrar_partida((select id from jogo where rodada = 1 and 'TIA' in (casa, fora)), '{"golsMandante": 0, "golsVisitante": 0}'::jsonb)$$, 'ainda não começou');
select teste.esperar_erro($$select public.comecar_rodada_sem_quem_falta(teste.liga('TMP234'))$$, 'Estou pronto');
select public.marcar_pronto_rodada(teste.liga('TMP234'), true);
select public.marcar_pronto_rodada(teste.liga('TMP234'), true);
select teste.afirmar((select count(*) = 1 from public.rodada_prontos r join public.ligas l on l.id = r.liga_id where l.codigo = 'TMP234'), 'Pronto conta uma vez');
select teste.afirmar((select jsonb_array_length(public.sala_da_rodada(id) -> 'pendentes') = 2 and jsonb_array_length(public.sala_da_rodada(id) -> 'prontos') = 1
  and not (public.sala_da_rodada(id) ->> 'comecou')::boolean from public.ligas where codigo = 'TMP234'), 'Foto da sala: 2 esperados, 1 pronto');
select teste.esperar_erro($$select public.comecar_rodada_sem_quem_falta(teste.liga('TMP234'))$$, '1 minuto');
select teste.esperar_erro($$insert into public.rodada_prontos (liga_id, temporada, rodada, clube_id) select liga_id, 1, 1, id from public.clubes where sigla = 'TEO'$$, 'permission denied');
select teste.esperar_erro($$update public.rodadas_sala set comeca_em = now()$$, 'permission denied');
select teste.como('00000000-0000-0000-0000-000000000073');
select teste.esperar_erro($$select public.marcar_pronto_rodada(teste.liga('TMP234'), true)$$, 'não comanda');
select teste.como('00000000-0000-0000-0000-000000000072');
select teste.esperar_erro($$select public.comecar_rodada_sem_quem_falta(teste.liga('TMP234'))$$, 'Só o criador');
select public.marcar_pronto_rodada(teste.liga('TMP234'), false);
select teste.afirmar((select comeca_em is null from public.rodadas_sala s join public.ligas l on l.id = s.liga_id where l.codigo = 'TMP234' and s.rodada = 1), 'Desmarcar nao comeca');
-- Teo pronto tambem: todos prontos, contagem de 4 s (2 tecnicos) e o jogo ainda espera
select public.marcar_pronto_rodada(teste.liga('TMP234'), true);
select teste.afirmar((select comeca_em > clock_timestamp() + interval '2 seconds' from public.rodadas_sala s join public.ligas l on l.id = s.liga_id where l.codigo = 'TMP234' and s.rodada = 1), 'Todos prontos: contagem de 4 s');
select teste.esperar_erro($$select public.marcar_pronto_rodada(teste.liga('TMP234'), false)$$, 'já começou');
select teste.como('00000000-0000-0000-0000-000000000071');
select teste.esperar_erro($$select public.registrar_partida((select id from jogo where rodada = 1 and 'TIA' in (casa, fora)), '{"golsMandante": 0, "golsVisitante": 0}'::jsonb)$$, 'ainda não começou');
select teste.esperar_erro($$select public.comecar_rodada_sem_quem_falta(teste.liga('TMP234'))$$, 'já começou');
-- o teste nao espera a contagem: adianta o relogio da sala
reset role;
update public.rodadas_sala set comeca_em = clock_timestamp() - interval '1 second'
where liga_id = teste.liga('TMP234') and rodada = 1;
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000071');
select teste.esperar_erro($$select public.registrar_partida((select id from jogo where rodada = 1 and 'TIA' in (casa, fora)), '{"golsMandante": 2, "golsVisitante": 0, "gols": []}'::jsonb)$$, 'Resultado inválido');
select teste.esperar_erro($$select public.registrar_partida((select id from jogo where rodada = 1 and 'TIA' in (casa, fora)), '{"golsMandante": 31, "golsVisitante": 0}'::jsonb)$$, 'Resultado inválido');
select teste.esperar_erro($$select public.registrar_partida((select id from jogo where rodada = 1 and 'TIA' in (casa, fora)), '{"golsMandante": 31, "golsVisitante": 0}'::jsonb)$$, 'Resultado inválido');
select teste.esperar_erro($$select public.registrar_partida((select id from jogo where rodada = 1 and 'TIA' in (casa, fora)), '{"golsMandante": 0, "golsVisitante": 0, "mvpNota": 11}'::jsonb)$$, 'Resultado inválido');
select teste.como('00000000-0000-0000-0000-000000000073');
select teste.esperar_erro($$select public.registrar_partida((select id from jogo where rodada = 1 and 'TIA' in (casa, fora)), '{"golsMandante": 0, "golsVisitante": 0}'::jsonb)$$, 'Só os técnicos');
select teste.como('00000000-0000-0000-0000-000000000071');
-- Tia ganha de 2 x 1 (com os gols listados e o Craque do Jogo)
select public.registrar_partida((select id from jogo where rodada = 1 and 'TIA' in (casa, fora)),
  jsonb_build_object('golsMandante', case when (select casa from jogo where rodada = 1 and 'TIA' in (casa, fora)) = 'TIA' then 2 else 1 end,
                     'golsVisitante', case when (select casa from jogo where rodada = 1 and 'TIA' in (casa, fora)) = 'TIA' then 1 else 2 end,
                     'gols', '[{"minuto": 10, "time": 0, "jogadorId": "a", "nome": "A"}, {"minuto": 20, "time": 1, "jogadorId": "b", "nome": "B"}, {"minuto": 80, "time": 0, "jogadorId": "c", "nome": "C"}]'::jsonb,
                     'noturno', true, 'automatico', false, 'mvpNome', 'Craque da Tia', 'mvpNota', 8.4,
                     'comandos', '[{"passo": 30, "comando": {"tipo": "postura", "time": 0, "postura": "ofensivo"}}]'::jsonb));
select teste.afirmar((select status = 'encerrada' and mvp_nome = 'Craque da Tia' and mvp_nota = 8.4 and jsonb_array_length(eventos) = 3
  and jsonb_array_length(comandos) = 1 and not automatico and jogada_em is not null
  from public.partidas where id = (select id from jogo where rodada = 1 and 'TIA' in (casa, fora))), 'Jogo da Tia gravado');
select teste.esperar_erro($$select public.registrar_partida((select id from jogo where rodada = 1 and 'TIA' in (casa, fora)), '{"golsMandante": 0, "golsVisitante": 0}'::jsonb)$$, 'já terminou');

-- 5. Fechar a rodada: so quem joga na liga, so com os jogos dos tecnicos terminados
create temporary table ia_rodada1 as
select jsonb_agg(jsonb_build_object('partidaId', id, 'resultado', jsonb_build_object('golsMandante', 1, 'golsVisitante', 0, 'noturno', false,
  'gols', jsonb_build_array(jsonb_build_object('minuto', 50, 'time', 0, 'jogadorId', 'ia', 'nome', 'Artilheiro IA', 'assistenciaId', null))))) as r
from jogo where rodada = 1 and 'TIA' not in (casa, fora) and 'TEO' not in (casa, fora);
-- O IA x IA tambem cansa: o primeiro jogo leva a condicao de um titular do mandante (energia 50 no fim)
reset role;
insert into public.jogadores (liga_id, clube_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado)
values (teste.liga('TMP234'), (select p.mandante_id from public.partidas p where p.id = ((select r from ia_rodada1) -> 0 ->> 'partidaId')::uuid),
  'Titular Cansado IA', 'VOL', 60, 62, 27, 2000000, 30000, 2000000);
create temporary table ia_cansado as
select j.id, c.estadio_ct as ct from public.jogadores j join public.clubes c on c.id = j.clube_id where j.nome = 'Titular Cansado IA';
update ia_rodada1 set r = jsonb_set(r, '{0,resultado,condicao}', jsonb_build_array(jsonb_build_object('id', (select id from ia_cansado)::text,
  'energia', 50, 'amarelos', 0, 'vermelho', false, 'lesao', 0)));
select teste.como('00000000-0000-0000-0000-000000000073');
select teste.esperar_erro($$select public.concluir_rodada(teste.liga('TMP234'), 1, (select r from ia_rodada1))$$, 'Só quem joga');
select teste.como('00000000-0000-0000-0000-000000000072');
select teste.esperar_erro($$select public.concluir_rodada(teste.liga('TMP234'), 1, (select r from ia_rodada1))$$, 'Ainda faltam jogos');
select teste.esperar_erro($$select public.concluir_rodada(teste.liga('TMP234'), 1,
  jsonb_build_array(jsonb_build_object('partidaId', (select id from jogo where rodada = 1 and 'TEO' in (casa, fora)), 'resultado', '{"golsMandante": 0, "golsVisitante": 0}'::jsonb)))$$, 'Jogo de técnico');
select teste.esperar_erro($$select public.concluir_rodada(teste.liga('TMP234'), 3, '[]'::jsonb)$$, 'ainda não começou');
-- O criador (Tia) joga pelo Teo so se ele nao esta na sala (auditoria OT-03): o Teo clicou em pronto
select teste.como('00000000-0000-0000-0000-000000000071');
select teste.esperar_erro($$select public.registrar_partida((select id from jogo where rodada = 1 and 'TEO' in (casa, fora)), '{"golsMandante": 0, "golsVisitante": 0}'::jsonb)$$, 'Só os técnicos');
select teste.esperar_erro($$select public.registrar_partida((select id from jogo where rodada = 1 and 'TEO' in (casa, fora)), '{"golsMandante": 0, "golsVisitante": 0, "automatico": true}'::jsonb)$$, 'está na Sala da Rodada');
-- 15 min depois do comeco o pronto que nao jogou conta como ausente: so pela Prancheta (automatico), com aviso no sininho dele
reset role;
update public.rodadas_sala set comeca_em = clock_timestamp() - interval '16 minutes' where liga_id = teste.liga('TMP234') and rodada = 1;
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000071');
select public.registrar_partida((select id from jogo where rodada = 1 and 'TEO' in (casa, fora)), '{"golsMandante": 0, "golsVisitante": 0, "automatico": true}'::jsonb);
select teste.afirmar((select automatico and gravado_por = '00000000-0000-0000-0000-000000000071' from public.partidas where id = (select id from jogo where rodada = 1 and 'TEO' in (casa, fora))), 'Jogo do Teo pela Prancheta, gravado pela Tia');
reset role;
select teste.afirmar((select count(*) = 1 from public.avisos_clube where clube_id = teste.clube('TEO') and tipo = 'jogo_por_voce' and texto like '%pelo criador da liga%'), 'Teo ve no sininho que jogaram por ele');
select teste.afirmar(not exists (select 1 from public.avisos_clube where clube_id = teste.clube('TIA') and tipo = 'jogo_por_voce'), 'A Tia jogou o proprio jogo: sem aviso');
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000071');
-- Entrosamento: um jogador chega ao clube da Tia com a temporada andando (o gatilho conta)
reset role;
insert into public.jogadores (liga_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado)
values (teste.liga('TMP234'), 'Reforco Tia', 'MEI', 60, 65, 25, 2000000, 30000, 2000000);
update public.jogadores set clube_id = teste.clube('TIA') where nome = 'Reforco Tia';
-- Negociacao: um livre encalhando e um reforco com a trava contra revenda
insert into public.jogadores (liga_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado, rodadas_livre)
values (teste.liga('TMP234'), 'Livre Parado', 'ATA', 55, 60, 30, 1000000, 20000, 1000000, 2);
update public.jogadores set trava_revenda = 5 where nome = 'Reforco Tia';
select teste.afirmar((select chegadas_janela = 1 from public.clubes where sigla = 'TIA'), 'Chegada contada pelo gatilho');
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000072');
-- Navegadores concordam (auditoria OT-02): o 1o tecnico confere, mas a rodada espera o 2o
select teste.afirmar(public.concluir_rodada(teste.liga('TMP234'), 1, (select r from ia_rodada1)) = 1, 'Um navegador so: a rodada espera');
select teste.afirmar(public.concluir_rodada(teste.liga('TMP234'), 1, (select r from ia_rodada1)) = 1, 'O mesmo tecnico de novo nao conta');
select teste.afirmar((select rodada_atual = 1 from public.ligas where codigo = 'TMP234'), 'Liga continua na rodada 1');
reset role;
select teste.afirmar(not exists (select 1 from public.partidas p join ia_rodada1 i on true
  where p.id = ((i.r -> 0) ->> 'partidaId')::uuid and p.status = 'encerrada'), 'Nada do IA x IA foi gravado ainda');
select teste.afirmar((select count(*) = 1 from public.rodada_conferencias where liga_id = teste.liga('TMP234')), 'A conta ficou guardada');
set role authenticated;
select teste.esperar_erro($$select * from public.rodada_conferencias$$, 'permission denied');
-- O outro tecnico manda um placar diferente (trapaca ou dado velho): nao fecha
select teste.como('00000000-0000-0000-0000-000000000071');
select teste.afirmar(public.concluir_rodada(teste.liga('TMP234'), 1,
  (select jsonb_agg(jsonb_set(e, '{resultado,golsMandante}', to_jsonb(((e -> 'resultado' ->> 'golsMandante')::int + 1) % 10))) from jsonb_array_elements((select r from ia_rodada1)) e)) = 1,
  'Contas diferentes: a rodada continua esperando');
-- O mesmo resultado, em outra ordem: fecha
select teste.afirmar(public.concluir_rodada(teste.liga('TMP234'), 1,
  (select jsonb_agg(e order by e ->> 'partidaId' desc) from jsonb_array_elements((select r from ia_rodada1)) e)) = 2, 'O 2o tecnico concorda: rodada 1 fechada, abre a 2');
reset role;
select teste.afirmar(not exists (select 1 from public.rodada_conferencias where liga_id = teste.liga('TMP234')), 'As contas da rodada fechada saem');
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000072');
select teste.afirmar((select entrosamento = 41 and chegadas_janela = 0 from public.clubes where sigla = 'TIA'), 'Tia: entrosamento 40 + 4 - 3 (chegada)');
select teste.afirmar((select entrosamento = 44 from public.clubes where sigla = 'TEO'), 'Teo: entrosamento 40 + 4');
select teste.afirmar((select rodada_atual = 2 from public.ligas where codigo = 'TMP234'), 'Liga na rodada 2');
select teste.afirmar((select rodadas_livre = 3 from public.jogadores where nome = 'Livre Parado'), 'O livre encalha mais uma rodada');
select teste.afirmar((select trava_revenda = 4 from public.jogadores where nome = 'Reforco Tia'), 'A trava contra revenda anda uma rodada');
select teste.afirmar(not exists (select 1 from public.partidas where id in (select id from jogo where rodada = 1) and status <> 'encerrada'), 'Todos os jogos da rodada 1 encerrados');
select teste.afirmar((select moral = 74 from public.clubes where sigla = 'TIA'), 'Tia venceu: moral 74');
select teste.afirmar((select moral = 70 from public.clubes where sigla = 'TEO'), 'Teo empatou: moral 70');
reset role;
select teste.afirmar((select j.energia = 50 + (array[35, 38, 42, 46, 50])[least(5, greatest(1, c.ct))] from public.jogadores j join ia_cansado c on c.id = j.id),
  'IA x IA grava a energia do titular e o CT recupera');
-- Estilo da casa: os clubes de tecnico treinaram o Plano A (sem Prancheta salva = Posse no 4-4-2)
select teste.afirmar((select (treino -> 'estilos' ->> 'posse')::int = 58 and (treino -> 'estilos' ->> 'contra_ataque')::int = 47
  and (treino -> 'formacoes' ->> '4-4-2')::int = 58 from public.clubes where sigla = 'TEO'), 'Treino da rodada 1 (treinarNaRodada)');
select teste.afirmar((select count(*) = 0 from public.clubes c join public.ligas l on l.id = c.liga_id where l.codigo = 'TMP234' and c.dono_id is null and c.treino is not null), 'Clubes da IA nao guardam treino');
select teste.afirmar((select count(*) = 1 from public.financas_rodadas f join public.ligas l on l.id = f.liga_id where l.codigo = 'TMP234' and f.rodada = 1), 'Contas da rodada 1 fechadas');
select teste.afirmar((select count(*) = 2 from public.extrato_financeiro e join public.ligas l on l.id = e.liga_id where l.codigo = 'TMP234' and e.rodada = 1 and e.tipo = 'cota_tv'), 'Cota de TV para os 2 tecnicos');
set role authenticated;
-- Chamar de novo (outro navegador que tambem tentou fechar) nao faz nada
select teste.afirmar(public.concluir_rodada(teste.liga('TMP234'), 1, (select r from ia_rodada1)) = 2, 'Fechar de novo nao muda nada');
select teste.afirmar((select moral = 74 and entrosamento = 41 from public.clubes where sigla = 'TIA'), 'Moral e entrosamento nao mudam de novo');
select teste.afirmar((public.minhas_pranchetas(teste.liga('TMP234')) -> teste.clube('TEO')::text -> 'treino' -> 'estilos' ->> 'posse')::int = 58, 'O tecnico le o proprio treino');
reset role;
select teste.afirmar((select (treino -> 'estilos' ->> 'posse')::int = 58 from public.clubes where sigla = 'TEO'), 'Treino nao sobe de novo');
set role authenticated;
-- Rodada 1 nao aceita mais jogo
select teste.como('00000000-0000-0000-0000-000000000071');
select teste.esperar_erro($$select public.registrar_partida((select id from jogo where rodada = 1 and 'TIA' in (casa, fora)), '{"golsMandante": 0, "golsVisitante": 0}'::jsonb)$$, 'já terminou');
-- O navegador nao muda placar direto na tabela
select teste.esperar_erro($$update public.partidas set gols_mandante = 9 where id = (select id from jogo where rodada = 2 limit 1)$$, 'permission denied');
-- Visitante sem login nao chama as funcoes da temporada
set role anon;
select teste.esperar_erro($$select public.concluir_rodada((select id from public.ligas limit 1), 1, '[]'::jsonb)$$, 'permission denied');
select teste.esperar_erro($$select public.registrar_partida(gen_random_uuid(), '{}'::jsonb)$$, 'permission denied');
select teste.esperar_erro($$select public.salvar_prancheta(gen_random_uuid(), '{}'::jsonb)$$, 'permission denied');
reset role;
select 'teste_temporada: ok' as resultado;
