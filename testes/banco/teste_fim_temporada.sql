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
-- Preco dos jogadores (2026-12-26): os mesmos valores de precoDoJogador e salarioDoJogador (precoJogador.ts)
select teste.afirmar(not exists (
  select 1 from (values
  (40, 17, 97, 100, 95, 110, 1300000, 10000),
  (40, 21, 100, 108, 100, 85, 1150000, 10000),
  (40, 22, 110, 116, 107, 115, 1600000, 10000),
  (40, 23, 92, 120, 112, 100, 1350000, 10000),
  (40, 24, 97, 128, 90, 80, 900000, 14000),
  (40, 28, 100, 98, 95, 110, 1050000, 14000),
  (40, 29, 110, 100, 100, 85, 900000, 15000),
  (40, 30, 92, 108, 107, 115, 1200000, 15000),
  (40, 31, 97, 116, 112, 100, 1150000, 16000),
  (40, 32, 100, 120, 90, 80, 800000, 16000),
  (40, 33, 110, 128, 95, 110, 1250000, 18000),
  (40, 34, 92, 98, 100, 85, 700000, 18000),
  (40, 35, 97, 100, 107, 115, 950000, 18000),
  (40, 40, 100, 108, 112, 100, 950000, 18000),
  (50, 17, 110, 116, 90, 80, 1150000, 10000),
  (50, 21, 92, 120, 95, 110, 1450000, 10000),
  (50, 22, 97, 128, 100, 85, 1150000, 10000),
  (50, 23, 100, 98, 107, 115, 1350000, 10000),
  (50, 24, 110, 100, 112, 100, 1250000, 14000),
  (50, 28, 92, 108, 90, 80, 700000, 14000),
  (50, 29, 97, 116, 95, 110, 1150000, 15000),
  (50, 30, 100, 120, 100, 85, 1000000, 15000),
  (50, 31, 110, 128, 107, 115, 1600000, 16000),
  (50, 32, 92, 98, 112, 100, 900000, 16000),
  (50, 33, 97, 100, 90, 80, 700000, 18000),
  (50, 34, 100, 108, 95, 110, 950000, 18000),
  (50, 35, 110, 116, 100, 85, 850000, 18000),
  (50, 40, 92, 120, 107, 115, 1050000, 18000),
  (55, 17, 97, 128, 112, 100, 2700000, 16000),
  (55, 21, 100, 98, 90, 80, 1500000, 16000),
  (55, 22, 110, 100, 95, 110, 2150000, 16000),
  (55, 23, 92, 108, 100, 85, 1550000, 16000),
  (55, 24, 97, 116, 107, 115, 2350000, 23000),
  (55, 28, 100, 120, 112, 100, 2250000, 23000),
  (55, 29, 110, 128, 90, 80, 1650000, 25000),
  (55, 30, 92, 98, 95, 110, 1500000, 25000),
  (55, 31, 97, 100, 100, 85, 1250000, 27000),
  (55, 32, 100, 108, 107, 115, 2000000, 27000),
  (55, 33, 110, 116, 112, 100, 2000000, 30000),
  (55, 34, 92, 120, 90, 80, 1150000, 30000),
  (55, 35, 97, 128, 95, 110, 1700000, 30000),
  (55, 40, 100, 98, 100, 85, 1150000, 30000),
  (58, 17, 110, 100, 107, 115, 3600000, 21000),
  (58, 21, 92, 108, 112, 100, 3100000, 21000),
  (58, 22, 97, 116, 90, 80, 2000000, 21000),
  (58, 23, 100, 120, 95, 110, 3100000, 21000),
  (58, 24, 110, 128, 100, 85, 2700000, 30000),
  (58, 28, 92, 98, 107, 115, 2500000, 30000),
  (58, 29, 97, 100, 112, 100, 2350000, 33000),
  (58, 30, 100, 108, 90, 80, 1700000, 33000),
  (58, 31, 110, 116, 95, 110, 2700000, 36000),
  (58, 32, 92, 120, 100, 85, 1900000, 36000),
  (58, 33, 97, 128, 107, 115, 2900000, 41000),
  (58, 34, 100, 98, 112, 100, 2050000, 41000),
  (58, 35, 110, 100, 90, 80, 1500000, 41000),
  (58, 40, 92, 108, 95, 110, 1800000, 41000),
  (62, 17, 97, 116, 100, 85, 3800000, 30000),
  (62, 21, 100, 120, 107, 115, 5150000, 30000),
  (62, 22, 110, 128, 112, 100, 5150000, 30000),
  (62, 23, 92, 98, 90, 80, 2300000, 30000),
  (62, 24, 97, 100, 95, 110, 3250000, 43000),
  (62, 28, 100, 108, 100, 85, 2950000, 43000),
  (62, 29, 110, 116, 107, 115, 4800000, 47000),
  (62, 30, 92, 120, 112, 100, 3800000, 47000),
  (62, 31, 97, 128, 90, 80, 2550000, 51000),
  (62, 32, 100, 98, 95, 110, 2950000, 51000),
  (62, 33, 110, 100, 100, 85, 2500000, 58000),
  (62, 34, 92, 108, 107, 115, 3300000, 58000),
  (62, 35, 97, 116, 112, 100, 3150000, 58000),
  (62, 40, 100, 120, 90, 80, 2150000, 58000),
  (66, 17, 110, 128, 95, 110, 7450000, 44000),
  (66, 21, 92, 98, 100, 85, 4450000, 44000),
  (66, 22, 97, 100, 107, 115, 6100000, 44000),
  (66, 23, 100, 108, 112, 100, 6200000, 44000),
  (66, 24, 110, 116, 90, 80, 4250000, 62000),
  (66, 28, 92, 120, 95, 110, 5350000, 62000),
  (66, 29, 97, 128, 100, 85, 4700000, 68000),
  (66, 30, 100, 98, 107, 115, 5400000, 68000),
  (66, 31, 110, 100, 112, 100, 5150000, 75000),
  (66, 32, 92, 108, 90, 80, 3100000, 75000),
  (66, 33, 97, 116, 95, 110, 4600000, 84000),
  (66, 34, 100, 120, 100, 85, 4000000, 84000),
  (66, 35, 110, 128, 107, 115, 6250000, 84000),
  (66, 40, 92, 98, 112, 100, 3650000, 84000),
  (70, 17, 97, 100, 90, 80, 5900000, 63000),
  (70, 21, 100, 108, 95, 110, 9500000, 63000),
  (70, 22, 110, 116, 100, 85, 8050000, 63000),
  (70, 23, 92, 120, 107, 115, 10000000, 63000),
  (70, 24, 97, 128, 112, 100, 9350000, 90000),
  (70, 28, 100, 98, 90, 80, 4750000, 90000),
  (70, 29, 110, 100, 95, 110, 7450000, 99000),
  (70, 30, 92, 108, 100, 85, 5450000, 99000),
  (70, 31, 97, 116, 107, 115, 8400000, 108000),
  (70, 32, 100, 120, 112, 100, 8100000, 108000),
  (70, 33, 110, 128, 90, 80, 5700000, 122000),
  (70, 34, 92, 98, 95, 110, 5350000, 122000),
  (70, 35, 97, 100, 100, 85, 4500000, 122000),
  (70, 40, 100, 108, 107, 115, 6950000, 122000),
  (74, 17, 110, 116, 112, 100, 16750000, 98000),
  (74, 21, 92, 120, 90, 80, 10300000, 98000),
  (74, 22, 97, 128, 95, 110, 14900000, 98000),
  (74, 23, 100, 98, 100, 85, 9600000, 98000),
  (74, 24, 110, 100, 107, 115, 14150000, 140000),
  (74, 28, 92, 108, 112, 100, 11650000, 140000),
  (74, 29, 97, 116, 90, 80, 8100000, 153000),
  (74, 30, 100, 120, 95, 110, 12550000, 153000),
  (74, 31, 110, 128, 100, 85, 11250000, 167000),
  (74, 32, 92, 98, 107, 115, 10400000, 167000),
  (74, 33, 97, 100, 112, 100, 9500000, 188000),
  (74, 34, 100, 108, 90, 80, 7000000, 188000),
  (74, 35, 110, 116, 95, 110, 10800000, 188000),
  (74, 40, 92, 120, 100, 85, 7650000, 188000),
  (79, 17, 97, 128, 107, 115, 29050000, 170000),
  (79, 21, 100, 98, 112, 100, 24850000, 170000),
  (79, 22, 110, 100, 90, 80, 15850000, 170000),
  (79, 23, 92, 108, 95, 110, 20650000, 170000),
  (79, 24, 97, 116, 100, 85, 17300000, 242000),
  (79, 28, 100, 120, 107, 115, 26650000, 242000),
  (79, 29, 110, 128, 112, 100, 27450000, 266000),
  (79, 30, 92, 98, 90, 80, 12100000, 266000),
  (79, 31, 97, 100, 95, 110, 16450000, 291000),
  (79, 32, 100, 108, 100, 85, 15000000, 291000),
  (79, 33, 110, 116, 107, 115, 23900000, 327000),
  (79, 34, 92, 120, 112, 100, 18750000, 327000),
  (79, 35, 97, 128, 90, 80, 12600000, 327000),
  (79, 40, 100, 98, 95, 110, 14350000, 327000),
  (83, 17, 110, 100, 100, 85, 31850000, 255000),
  (83, 21, 92, 108, 107, 115, 41550000, 255000),
  (83, 22, 97, 116, 112, 100, 37650000, 255000),
  (83, 23, 100, 120, 90, 80, 25750000, 255000),
  (83, 24, 110, 128, 95, 110, 40100000, 365000),
  (83, 28, 92, 98, 100, 85, 20900000, 365000),
  (83, 29, 97, 100, 107, 115, 31100000, 401000),
  (83, 30, 100, 108, 112, 100, 31600000, 401000),
  (83, 31, 110, 116, 90, 80, 22600000, 437000),
  (83, 32, 92, 120, 95, 110, 28200000, 437000),
  (83, 33, 97, 128, 100, 85, 24050000, 492000),
  (83, 34, 100, 98, 107, 115, 27450000, 492000),
  (83, 35, 110, 100, 112, 100, 26250000, 492000),
  (83, 40, 92, 108, 90, 80, 18250000, 492000),
  (88, 17, 97, 116, 95, 110, 66000000, 420000),
  (88, 21, 100, 120, 100, 85, 57200000, 420000),
  (88, 22, 110, 128, 107, 115, 72000000, 420000),
  (88, 23, 92, 98, 112, 100, 49600000, 420000),
  (88, 24, 97, 100, 90, 80, 31200000, 600000),
  (88, 28, 100, 108, 95, 110, 50400000, 600000),
  (88, 29, 110, 116, 100, 85, 46800000, 660000),
  (88, 30, 92, 120, 107, 115, 58400000, 660000),
  (88, 31, 97, 128, 112, 100, 56000000, 720000),
  (88, 32, 100, 98, 90, 80, 30000000, 720000),
  (88, 33, 110, 100, 95, 110, 43200000, 810000),
  (88, 34, 92, 108, 100, 85, 31600000, 810000),
  (88, 35, 97, 116, 107, 115, 48400000, 810000),
  (88, 40, 100, 120, 112, 100, 46800000, 810000),
  (93, 17, 110, 128, 90, 80, 84650000, 626000),
  (93, 21, 92, 98, 95, 110, 78650000, 626000),
  (93, 22, 97, 100, 100, 85, 60800000, 626000),
  (93, 23, 100, 108, 107, 115, 97750000, 626000),
  (93, 24, 110, 116, 112, 100, 95350000, 894000),
  (93, 28, 92, 120, 90, 80, 53050000, 894000),
  (93, 29, 97, 128, 95, 110, 83450000, 983000),
  (93, 30, 100, 98, 100, 85, 53650000, 983000),
  (93, 31, 110, 100, 107, 115, 81050000, 1073000),
  (93, 32, 92, 108, 112, 100, 66750000, 1073000),
  (93, 33, 97, 116, 90, 80, 45300000, 1207000),
  (93, 34, 100, 120, 95, 110, 70350000, 1207000),
  (93, 35, 110, 128, 100, 85, 62600000, 1207000),
  (93, 40, 92, 98, 107, 115, 57800000, 1207000),
  (99, 17, 97, 100, 112, 100, 106400000, 735000),
  (99, 21, 100, 108, 90, 80, 76300000, 735000),
  (99, 22, 110, 116, 95, 110, 114800000, 735000),
  (99, 23, 92, 120, 100, 85, 81200000, 735000),
  (99, 24, 97, 128, 107, 115, 119700000, 1050000),
  (99, 28, 100, 98, 112, 100, 86100000, 1050000),
  (99, 29, 110, 100, 90, 80, 59500000, 1155000),
  (99, 30, 92, 108, 95, 110, 78400000, 1155000),
  (99, 31, 97, 116, 100, 85, 67200000, 1260000),
  (99, 32, 100, 120, 107, 115, 104300000, 1260000),
  (99, 33, 110, 128, 112, 100, 103600000, 1418000),
  (99, 34, 92, 98, 90, 80, 52500000, 1418000),
  (99, 35, 97, 100, 95, 110, 62300000, 1418000),
  (99, 40, 100, 108, 100, 85, 56000000, 1418000)
  ) as c(ovr, idade, vitrine, fama, cotacao, noticia, preco, salario)
  where public.preco_do_jogador(c.ovr, c.idade, c.vitrine, c.fama, c.cotacao, c.noticia) <> c.preco
     or public.salario_do_jogador(c.ovr, c.idade) <> c.salario), 'Preco e salario iguais ao precoJogador.ts');
select teste.afirmar(public.noticia_fator('{"tipo":"febre_ata"}', 'ATA', 60, 25, null) = 115
  and public.noticia_fator('{"tipo":"febre_ata"}', 'MEI', 60, 25, null) = 100
  and public.noticia_fator('{"tipo":"crise_clube","clubeRealId":"x"}', 'GOL', 60, 25, 'x') = 80
  and public.noticia_fator('{"tipo":"crise_clube","clubeRealId":"x"}', 'GOL', 60, 25, null) = 100
  and public.noticia_fator('{"tipo":"exterior"}', 'GOL', 80, 25, null) = 110
  and public.noticia_fator('{"tipo":"exterior"}', 'GOL', 79, 25, null) = 100
  and public.noticia_fator('{"tipo":"feirao"}', 'GOL', 60, 31, null) = 85
  and public.noticia_fator('{"tipo":"calmo"}', 'ATA', 90, 35, 'x') = 100
  and public.noticia_fator(null, 'ATA', 90, 35, 'x') = 100, 'Noticia igual ao fatorNoticia');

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
select public.mercado_fechar(teste.liga('FIM234'));
update public.clubes set caixa = 20000000 where sigla in ('FAB', 'LAN') and liga_id = teste.liga('FIM234');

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
select teste.esperar_erro($$select public.marcar_aposentadoria(teste.jogador('FAB-1'), true)$$, 'fim da temporada');
select teste.esperar_erro($$select public.virar_temporada(teste.liga('FIM234'))$$, 'ainda não terminou');
select teste.esperar_erro($$select public.confirmar_virada(teste.liga('FIM234'))$$, 'ainda não terminou');

-- 2. A temporada inteira, rodada a rodada, como os navegadores fazem (a Fabi e criadora: grava o
-- jogo da Lu pela Prancheta)
do $$
declare
  v_liga uuid := teste.liga('FIM234');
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
select * from public.temporada_tabela(teste.liga('FIM234'), 1, 'C', 'pontos_corridos', null);
select teste.afirmar((select array_agg(distinct x order by x) from jf, lateral (values (mandante_id), (visitante_id)) v(x) where fase = 'segunda_fase' and grupo = 1)
  = (select array_agg(clube_id order by clube_id) from tab_c where posicao in (1, 4, 5, 8)), 'Grupo 1 = 1o, 4o, 5o e 8o');
select teste.afirmar((select array_agg(distinct x order by x) from jf, lateral (values (mandante_id), (visitante_id)) v(x) where fase = 'segunda_fase' and grupo = 2)
  = (select array_agg(clube_id order by clube_id) from tab_c where posicao in (2, 3, 6, 7)), 'Grupo 2 = 2o, 3o, 6o e 7o');
select teste.afirmar(not exists (select 1 from jf where fase = 'segunda_fase' group by mandante_id having count(*) <> 3), 'Cada um 3 jogos em casa no grupo');
select teste.afirmar((select clube_id from tab_c where posicao = 1) = (select id from public.clubes where sigla = 'FAB' and liga_id = teste.liga('FIM234')), 'FAB lider da 1a fase');
-- Semifinal: 1o x 4o e 2o x 3o, ida na casa da pior campanha
create temporary table tab_a as
select * from public.temporada_tabela(teste.liga('FIM234'), 1, 'A', 'pontos_corridos', null);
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
where t.liga_id = teste.liga('FIM234');
select teste.afirmar((select count(*) = 3 from tf where tipo = 'campeao') and (select count(*) = 3 from tf where tipo = 'vice')
  and (select count(*) = 3 from tf where tipo = 'terceiro') and (select count(*) = 3 from tf where tipo = 'quarto'), 'Podio das 3 divisoes');
select teste.afirmar((select count(*) = 8 from tf where tipo = 'acesso') and (select count(*) = 4 from tf where tipo = 'acesso' and divisao = 'C'), 'Acesso: 4 da B e 4 da C');
select teste.afirmar((select descricao = 'Campeão da Série C' from tf where sigla = 'FAB' and tipo = 'campeao'), 'FAB campea da Serie C');
select teste.afirmar((select count(*) = 1 from public.extrato_financeiro e join public.clubes c on c.id = e.clube_id
  where c.sigla = 'FAB' and e.tipo = 'premiacao' and e.valor = 6000000 and c.liga_id = teste.liga('FIM234')), 'Premiacao de $ 6M para a campea da C');
select teste.afirmar(not exists (select 1 from public.extrato_financeiro e join public.clubes c on c.id = e.clube_id where c.dono_id is null and e.tipo = 'premiacao'), 'IA nao recebe premiacao no extrato');
-- Fechar a ultima rodada de novo nao premia de novo
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000081');
select teste.esperar_erro($$select public.concluir_rodada(teste.liga('FIM234'), 31, '[]'::jsonb)$$, 'não está em andamento');

-- 4. Aposentadoria: so o tecnico do clube, so 34+, so no fim da temporada
select teste.como('00000000-0000-0000-0000-000000000082');
select teste.esperar_erro($$select public.marcar_aposentadoria(teste.jogador('FAB-1'), true)$$, 'técnico do clube');
select teste.como('00000000-0000-0000-0000-000000000081');
select teste.esperar_erro($$select public.marcar_aposentadoria(teste.jogador('FAB-5'), true)$$, '34 anos');
select public.marcar_aposentadoria(teste.jogador('FAB-1'), true);
select public.marcar_aposentadoria(teste.jogador('FAB-0'), true);
select public.marcar_aposentadoria(teste.jogador('FAB-0'), false);
-- Marco 6: Legado de Idolos (4 temporadas no clube contando a que terminou)
select teste.esperar_erro($$select public.escolher_legado(teste.jogador('FAB-1'), 'camisa_aposentada')$$, 'Só ídolos');
reset role;
update public.jogadores set temporadas_no_clube = 3 where nome in ('FAB-1', 'FAB-0');
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000081');
select teste.esperar_erro($$select public.escolher_legado(teste.jogador('FAB-0'), 'camisa_aposentada')$$, 'Só ídolos');
select teste.esperar_erro($$select public.escolher_legado(teste.jogador('FAB-1'), 'estatua')$$, 'inválida');
select public.escolher_legado(teste.jogador('FAB-1'), 'auxiliar_tecnico');
select teste.como('00000000-0000-0000-0000-000000000082');
select teste.esperar_erro($$select public.escolher_legado(teste.jogador('FAB-1'), null)$$, 'técnico do clube decide o legado');
select teste.como('00000000-0000-0000-0000-000000000081');
-- Classicos: a final da C e as semifinais com tecnico viraram rivalidade
select teste.afirmar(exists (select 1 from public.rivalidades r join public.clubes c on c.id in (r.clube_a_id, r.clube_b_id)
  where c.sigla = 'FAB' and r.origem = 'mata_mata' and r.liga_id = teste.liga('FIM234')), 'Mata-mata do tecnico virou classico');
select teste.esperar_erro($$update public.jogadores set vai_aposentar = true where nome = 'FAB-2'$$, 'permission denied');
select public.confirmar_virada(teste.liga('FIM234'));
select teste.afirmar((select pronto_temporada = 2 from public.clubes where sigla = 'FAB' and liga_id = teste.liga('FIM234')), 'Fabi pronta para a temporada 2');
select teste.como('00000000-0000-0000-0000-000000000083');
select teste.esperar_erro($$select public.confirmar_virada(teste.liga('FIM234'))$$, 'Só quem joga');
select teste.como('00000000-0000-0000-0000-000000000082');
select teste.esperar_erro($$select public.virar_temporada(teste.liga('FIM234'))$$, 'Só o criador');

-- 5. A virada
reset role;
create temporary table antes as
select c.id, c.sigla, c.divisao, c.caixa, (select array_agg(t.clube_id) from public.trofeus t where t.liga_id = c.liga_id and t.tipo = 'acesso' and t.divisao = 'B') as sobem_b
from public.clubes c where c.liga_id = teste.liga('FIM234');
create temporary table caem_a as
select clube_id from public.temporada_tabela(teste.liga('FIM234'), 1, 'A', 'pontos_corridos', null) where posicao > 16;
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000081');
select teste.afirmar(public.virar_temporada(teste.liga('FIM234')) = 2, 'Temporada 2 comecou');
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
select teste.afirmar((select divisao = 'B' from public.clubes where sigla = 'FAB' and liga_id = teste.liga('FIM234')), 'FAB subiu para a B');
select teste.afirmar(not exists (select 1 from public.clubes c where c.id in (select clube_id from caem_a) and c.divisao <> 'B'), 'Os 4 ultimos da A cairam');
select teste.afirmar(not exists (select 1 from public.clubes c, antes a where c.id = any (a.sobem_b) and a.id = c.id and c.divisao <> 'A'), 'Os 4 primeiros da B subiram');
-- Serie D: LAN fica na C, perde 30% do caixa e a moral vai para 30
select teste.afirmar((select c.divisao = 'C' and c.moral = 30 and c.caixa = a.caixa - round(a.caixa * 0.3 / 50000) * 50000
  from public.clubes c join antes a on a.id = c.id where c.sigla = 'LAN' and c.liga_id = teste.liga('FIM234')), 'Castigo da Serie D');
select teste.afirmar(not exists (select 1 from public.clubes c where c.liga_id = teste.liga('FIM234') and c.sigla <> 'LAN' and c.moral <> 70),
  'Temporada nova: a moral de todos volta para 70 (fora o castigo da Serie D)');
select teste.afirmar(exists (select 1 from public.extrato_financeiro e join public.clubes c on c.id = e.clube_id where c.sigla = 'LAN' and e.tipo = 'castigo'
  and c.liga_id = teste.liga('FIM234')), 'Castigo no extrato');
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
  where l.codigo = 'FIM234' and (j.preco_base <> public.preco_do_jogador(j.overall, j.idade, j.vitrine, j.fama, j.cotacao, j.noticia)
    or j.salario <> public.salario_do_jogador(j.overall, j.idade) or j.valor_mercado <> j.preco_base or j.potencial < j.overall)), 'Precos e Potencial acompanham o OVR novo');
-- Preco da temporada nova: vitrine do clube atual, cotacao sorteada (variada), noticia gravada na liga
select teste.afirmar(not exists (select 1 from public.jogadores j left join public.clubes c on c.id = j.clube_id join public.ligas l on l.id = j.liga_id
  where l.codigo = 'FIM234' and j.nome <> 'FAB-0' -- (saiu do clube depois da virada, acima)
    and (j.vitrine is distinct from public.preco_fator_vitrine(c.divisao) or j.cotacao not between 90 and 112)), 'Vitrine e cotacao da temporada nova');
select teste.afirmar((select count(distinct j.cotacao) > 15 from public.jogadores j join public.ligas l on l.id = j.liga_id where l.codigo = 'FIM234'), 'Cotacao varia entre os jogadores');
select teste.afirmar((select config -> 'noticia' ->> 'temporada' = '2' and (config -> 'noticia' ->> 'dado')::integer between 1 and 100
  and (config -> 'noticia' ->> 'tipo' <> 'crise_clube' or exists (select 1 from public.clubes c where c.liga_id = l.id and c.dono_id is null and c.real_id = config -> 'noticia' ->> 'clubeRealId'))
  from public.ligas l where l.codigo = 'FIM234'), 'Noticia da temporada 2 gravada na liga');
select teste.afirmar(public.noticia_sortear(teste.liga('FIM234'), 7, 3) = public.noticia_sortear(teste.liga('FIM234'), 7, 3)
  and (select count(distinct public.noticia_sortear(teste.liga('FIM234'), 7, t) ->> 'tipo') >= 4 from generate_series(1, 60) t), 'Noticia: mesma seed, mesma noticia; tipos variados');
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
select teste.esperar_erro($$select public.noticia_sortear(gen_random_uuid(), 1, 1)$$, 'permission denied');
select teste.esperar_erro($$select public.preco_do_jogador(70, 25, 100, 100, 100, 100)$$, 'permission denied');
reset role;
select 'teste_fim_temporada: ok' as resultado;
