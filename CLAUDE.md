# CONSTITUICAO COMPLETA DO PROJETO: CAMISA PESADA (100% ONLINE, MULTIPLAYER E GRATUITO)

## 1. IDENTIDADE DO JOGO, DIRECAO DE ARTE E STACK 100% GRATUITA

* Nome do Jogo: Camisa Pesada. Logo em pixel art gerado por codigo (`src/lib/logo.ts`): camisa retro de listras verticais vermelhas e brancas, suja de barro, com "CAMISA" em arco acima e "PESADA" em arco abaixo (fonte provisoria Jersey 10, gratuita). Na tela Minhas Ligas aparece o logo deitado (decisao do dono em 2026-12-16, opcao B): "CAMISA PESADA" reto numa linha, maior, com a camisa com barro a direita.
* Conceito: Jogo web multiplayer online entre amigos de gestao de futebol com estrutura de RPG de mesa, superior ao Brasfoot e ao Football Manager em ritmo social, identidade visual e imersao. Uso nao comercial entre amigos.
* Idioma: 100% Portugues do Brasil (interface, textos, narracao, jornais, eventos e comentarios no codigo).
* Regra de Custo Zero (OBRIGATORIO): Utilizar EXCLUSIVAMENTE plataformas e bibliotecas 100% gratuitas, sem cartao de credito, sem APIs pagas e sem assets pagos:
  * Repositorio e Versionamento: Git + GitHub (conta gratuita).
  * Frontend: React + TypeScript + Vite + Tailwind CSS + Lucide Icons + HTML5 Canvas API + Web Audio API + Google Fonts gratuitas (Jersey 10 e Nunito).
  * Motor Grafico 2.5D: Three.js (@react-three/fiber e @react-three/drei).
  * Banco de Dados, Auth e Tempo Real: Supabase (Plano Gratuito / Free Tier - PostgreSQL + Supabase Auth + Supabase Realtime WebSockets). Nunca depender de Edge Functions pagas ou Storage pago (escudos e uniformes devem ser salvos como JSON leve direto nas tabelas do PostgreSQL).
  * Hospedagem e Deploy Continuo: Vercel (Plano Gratuito / Hobby) conectada diretamente ao repositorio GitHub, publicando automaticamente a cada git push.
* Direcao de Arte Pixel Art / HD-2D (REGRA INVIOLAVEL):
  * Toda a interface segue estetica retro 16-bit/32-bit com molduras pixeladas e caixas de dialogo estilo RPG, priorizando a LEITURA sem cansaco (decisao do dono em 2026-12-14, Opcao C "Leitura Maxima"): titulos/placares em Jersey 10 (pixelada, a mesma do logo) e textos, botoes, tabelas, listas e dialogos em Nunito (arredondada, com minusculas).
  * Cores: Modo Dia claro (fundo verde pastel bem clarinho com quadros de papel bege bem claro, ajuste do dono em 2026-12-14) como padrao e Modo Noite (azul-marinho suave) num botao discreto (lua/sol) na barra da Sede, no Lobby e na Entrada; a escolha fica salva no navegador. Todo texto respeita contraste minimo de leitura (WCAG AA 4,5:1) nos dois modos.
  * Proibido imagens borradas: Aplicar image-rendering: pixelated globalmente no CSS e THREE.NearestFilter em todas as texturas e sprites do Three.js.
  * Simulacao 2.5D: O estadio (arquibancadas, traves, refletores), a iluminacao (dia/noite/clima), as sombras e a fisica 3D da bola (altura em cruzamentos e chutes por cobertura) rodam em Three.js com camera isometrica. Os 22 jogadores e o arbitro sao sprites 2D em Pixel Art (billboards) correndo em campo, vestidos dinamicamente com as cores e padroes exatos do uniforme criado pelo usuario (Palette Swap via Canvas API).
  * Audio 16-bit Procedural: Efeitos sonoros gerados via Web Audio API nativa do navegador sem arquivos externos (apito do arbitro, bola na trave, explosao de gol, batida de martelo nos ultimos 3 segundos do leilao).
* Perfil do Usuario: Nao e programador. Sempre forneca comandos exatos de terminal (incluindo comandos git para salvar no GitHub), explique o que testar no navegador e nunca deixe codigo incompleto ou placeholders (// TODO).

## 2. ESTRUTURA DA LIGA, ACESSO/REBAIXAMENTO E TEMPORADAS INFINITAS

* Divisoes: 20 clubes na Serie A, 20 na Serie B e 24 na Serie C (64 clubes no total). A Serie C segue o formato real de 2027 (decisao do dono em 2026-12-14).
* Trajetoria do Heroi: Os tecnicos humanos SEMPRE comecam na Serie C (so ha vagas humanas na Serie C) e sobem divisao a divisao ate a Serie A.
* Clubes Reais Geridos pela IA (decisao do dono em 2026-12-14, detalhes na Secao 9): APENAS os clubes dos usuarios sao ficticios. Todas as outras vagas sao clubes REAIS do futebol brasileiro, nas divisoes reais da temporada vigente, com jogadores reais e atributos pre-estabelecidos, escalados e geridos pela IA. Escudos dos clubes reais: versoes em pixel art 32x32 dos escudos reais (decisao do dono em 2026-12-15), convertidas automaticamente para a PALETA_RETRO a partir dos escudos da Wikipedia (`dados/coleta/coletar_escudos.py` e `escudos_pixel.py`, em lotes; a automacao `.github/workflows/escudos.yml` tambem tenta os escudos oficiais da CBF, que so respondem a maquinas no Brasil); as imagens originais nunca entram no repositorio. Camisas dos clubes reais sao desenhadas pelo proprio jogo com as cores do clube. Enquanto a base real nao estiver pronta, o jogo usa os clubes ficticios provisorios ja existentes.
* Formato de Disputa: Series A e B em pontos corridos (turno unico ou turno/returno configuravel na criacao da liga). Serie C no formato real: 1a fase em turno unico (23 rodadas); os 8 melhores vao para a 2a fase em 2 grupos de 4 (1o, 4o, 5o e 8o x 2o, 3o, 6o e 7o), com jogos de ida e volta; os 2 primeiros de cada grupo sobem para a Serie B e os lideres dos grupos decidem o titulo na final (ida e volta).
* Mata-Mata do G4 (Series A e B): Ao fim da fase de pontos corridos, os 4 primeiros de cada divisao disputam semifinais (1o x 4o e 2o x 3o), seguidas da Final, com premiacoes financeiras escalonadas para campeao, vice, 3o e 4o. (Mantido por decisao do dono em 2026-12-14.)
* Acesso e Rebaixamento: Os 4 ultimos da Serie A caem para a Serie B e os 4 primeiros da Serie B sobem para a Serie A. Os 4 ultimos da Serie B caem para a Serie C e 4 clubes da Serie C sobem (os 2 primeiros de cada grupo da 2a fase). Os 2 ultimos da 1a fase da Serie C caem para a Serie D (a Serie D nao e disputada dentro do jogo; o destino desses clubes, inclusive os de usuarios, sera decidido pelo dono antes do motor de temporadas).
* Ciclo Infinito de Temporadas: Ao termino da Final, o sistema consolida trofeus na Sala de Trofeus, artilharia, envelhecimento (+1 ano em todos os atletas), evolucao de jovens conforme minutos jogados, aposentadoria de veteranos (34+; decidida pelo usuario no seu clube e pela IA nos clubes reais) e inicia a proxima temporada infinitamente, mantendo estadios, financas, rivalidades e elencos.
* Legado de Idolos: Quando um jogador que atuou 4 ou mais temporadas no clube se aposenta, o tecnico pode aposentar a camisa dele (exibida na Sala de Trofeus) ou converte-lo em Auxiliar Tecnico (concedendo bonus permanente aos jogadores daquela posicao).

## 3. FORJA DO CLUBE (CRIACAO DE PERSONAGEM RPG)

1. Editor Complexo de Escudo Pixel Art: Matriz 32x32 pixels (padrao "16-bit caprichado") com modo espelho automatico, ferramentas de desenho (pincel, balde de tinta, borracha, conta-gotas, desfazer/refazer), molduras de brasao prontas (cerca de 16, inclusive uma no estilo Vasco/Vila Nova), cerca de 30 simbolos pixelados genericos de heraldica (animais, objetos, cruzes, plantas; nenhum copiado de escudo real), campo para ano de fundacao, faixa com lema do clube e paleta retro. Abre com o escudo provisorio sorteado (botao Sortear de novo) para quem nao quer desenhar do zero. Deve gerar forte conexao emocional, fechada por uma Cerimonia de Fundacao (escudo revelado com fanfarra 16-bit e comentario do Eurico). Detalhes do Marco 2 decididos pelo dono em 2026-12-15:
   * Identidade: nome, sigla (3 letras, unica na liga), cidade escolhida livremente numa lista de cidades brasileiras (a cidade define o estado, a regiao e a posicao no Mapa do Brasil), ano de fundacao, lema e nome do estadio (o usuario batiza o proprio estadio; decisao do dono em 2026-12-15).
   * Edicao depois de criado: escudo e uniformes livres ate a 1a rodada do campeonato; depois, 1 alteracao por temporada. O arquetipo e definitivo.
   * Todas as decisoes da Forja e do Estadio precisam colaborar para a jogabilidade (efeito claro, numerico e equilibrado).
   * Ordem da Forja (opcao B "Passo a passo", decisao do dono em 2026-12-15): 1. Nome e cidade (a sigla ja aparece no escudo; nesta tela o tecnico assina o contrato da vaga) -> 2. Forma (16 molduras) -> 3. Fundo e cores (liso, faixa diagonal, faixa vertical, faixa horizontal, listras, metade, xadrez; cores do fundo, da faixa, da sigla/simbolo e da moldura, que pode ser de qualquer cor) -> 4. Simbolo (30 ou nenhum) -> 5. Retoques na Bancada do Artista (opcional; pinta em toda a grade 32x32 e os retoques sobrevivem a troca de forma) -> 6. Uniforme titular -> 7. Uniforme reserva (Estudio de Uniformes, Secao 3 item 2) -> 8. Arquetipo (Secao 3 item 3) -> Cerimonia de Fundacao (escudo, as 2 camisas, o jogador vestido e a carta do arquetipo). O rascunho fica no navegador (sobrevive ao F5) e a receita do escudo (`escudo_receita`) fica no banco para reabrir o editor. Lema e fundacao aparecem na ficha e na Cerimonia, fora do desenho 32x32.
   * Cidades: as 27 capitais e algumas cidades medias de cada estado (198 cidades em `src/dados/cidades.json`, gerado por `ferramentas/montarCidades.ts` a partir de dados abertos do IBGE e da Wikipedia).
2. Estudio de Uniformes (Titular e Reserva): Seletor de golas, mangas, cerca de 16 padroes (liso, listras verticais, faixa diagonal, listras horizontais, dividido, tricolor, faixa no peito, V no peito, listras finas, quadriculado, degrade, mangas e ombros contrastantes, listras diagonais, bolinhas, faixa vertical, metade diagonal, cruz no peito), 3 cores personalizaveis e patrocinio ficticio, com pre-visualizacao ao vivo do bonequinho pixelado recolorido em animacao de corrida.
   * Boneco (decisao do dono em 2026-12-15): sprite gratuito "Futebol LPC" (asalinasci, CC-BY-SA 3.0, creditos no README, no Manual do Cartola e em `ferramentas/boneco/LEIAME.md`), com cabeca careca e cabelos redesenhados a mao. `ferramentas/montarBoneco.ts` separa cada pixel por material e `src/lib/boneco.ts` pinta na hora: camisa com o padrao do uniforme (gola e punhos na cor de detalhes, manga longa cobre o braco), calcao e meiao numa das 3 cores do uniforme, 6 tons de pele, 10 estilos e 7 cores de cabelo, 3 cores de olhos.
   * Tela do Estudio (decisao do dono em 2026-12-15): o uniforme completo aparece "de album" (camisa grande + calcao + meiao desenhados retos) e e editado por escolhas (17 padroes, 3 cores da paleta, gola, manga, cor do calcao, cor do meiao, patrocinio de ate 24 letras com sugestoes); o boneco correndo ao lado e so o "provador" (botao Outro jogador sorteia pele e cabelo). Botoes "Usar as cores do escudo" e, no reserva, "Inverter as cores do titular". A Forja avisa quando o reserva ficou parecido com o titular (cor principal quase igual, ou cores trocadas em padroes meio a meio como listras e metade), porque em campo o visitante joga de reserva quando as camisas se confundem. O banco valida o formato leve com `uniforme_valido` (mesmas regras de `lerUniforme`).
3. Arquetipos do Tecnico/Presidente (Bonus Passivos Reais). Decisoes do dono em 2026-12-15: os 4 podem ser escolhidos desde ja (a escolha e definitiva), no passo 8 da Forja, em cartas RPG com retrato pixel art e o bonus em numeros; cada carta mostra quando o bonus comeca a valer. Equilibrio: cada arquetipo vale mais ou menos um bom reforco por temporada, conferido por simulacao quando a economia completa existir (Marco 5).
   * Visual (opcao C "Contratos", decisao do dono em 2026-12-15): cada arquetipo e um contrato em papel amarelado pautado, com a foto 3x4 presa no clipe, o lema e o bonus em clausulas; o escolhido ganha a assinatura do tecnico e o carimbo ASSINADO. Ao assinar, uma animacao em tela inteira mostra duas maos (manga do uniforme do clube x manga do tecnico) se encontrando e se apertando, com som proprio (`src/lib/apertoDeMaos.ts`); depois vem a Cerimonia, que mostra o contrato assinado.
   * O Estrategista: o entrosamento da tatica sobe 2x mais rapido por rodada (vale a partir do Marco 4, Prancheta).
   * O Negociador: salarios 10% menores, compra direta (so ele interessado) por 95% do Preco Base e, no leilao, pode cobrir com +\$ 0,25M em vez de +\$ 0,5M (vale a partir do Marco 3, Leilao).
   * O Paizao: depois de uma derrota a moral cai so a metade e lesoes leves recuperam 1 rodada antes (vale a partir do Marco 5, Partida).
   * O Olheiro: revela na hora os Tracos RPG e os 4 atributos ocultos (Potencial, Regularidade, Jogos Grandes, Propensao a Lesao) de todo o mercado e dos elencos rivais (vale ja). Os outros tecnicos descobrem os tracos dos PROPRIOS jogadores depois de 3 jogos.
4. Estadio Evolutivo Visual (Igualdade Inicial): Todos comecam no Nivel 1 (com o nome que o usuario deu ao estadio na Forja; Campo Municipal / Alcapao, capacidade 4.000, arquibancada simples de madeira/cimento). Com bilheterias e premiacoes, evoluem 4 setores visiveis em pixel art (Niveis 1 a 5). Decisoes do dono em 2026-12-15:
   * Obras so com o campeonato em andamento (o caixa inicial e do Leilao), custo crescente por nivel e duracao de 2 rodadas (andaimes no desenho durante a obra).
   * Equilibrio: a meta e o usuario conseguir o estadio maximo depois de 2 a 3 temporadas na Serie A em turno e returno (conferido por teste automatico que simula a trajetoria C -> B -> A em `src/lib/financas.test.ts`). Custo para chegar ao nivel 2 / 3 / 4 / 5 (decisao do dono em 2026-12-16): Arquibancadas \$ 3M / 8M / 18M / 35M; Gramado, CT & DM e Iluminacao \$ 2M / 5M / 10M / 20M cada (\$ 175M para tudo no maximo). A obra e paga na hora, uma por vez por clube, so fora do vermelho; durante a obra da arquibancada o publico cai 25%.
   * Desenho na aba Estadio (decisao do dono em 2026-12-15): tres vistas do mesmo estadio, A "Panorama" (de lado, paisagem da regiao ao fundo), B "Maquete" (o complexo visto de cima em 3/4, com CT e torres de luz) e C "Cartao-postal" (a fachada vista de fora, com a cidade da regiao).
   * Visual por regiao: a regiao do estado da cidade do clube (Norte, Nordeste, Centro-Oeste, Sudeste, Sul) define o cenario fixo de cada nivel (vegetacao, relevo, arquitetura: floresta, rio e acaizeiros; coqueiros, mandacaru e terra batida; cerrado, ipes e terra vermelha; morros, predios e concreto; araucarias, pampa e tijolinho). O CLIMA NAO e fixo: e sorteado a cada partida (sol, nublado, chuva, chuva pesada, neblina; dia, entardecer ou noite, noite so com iluminacao suficiente) com chances por regiao. Chances (sol / nublado / chuva / chuva pesada / neblina): Norte 25/20/30/20/5, Nordeste 55/20/15/5/5, Centro-Oeste 45/25/18/7/5, Sudeste 35/30/20/8/7, Sul 25/30/20/8/17; jogo a noite so com iluminacao nivel 2 ou mais.
   * Clubes reais: niveis inspirados na realidade, mas equilibrados (arquibancada pela capacidade real em faixas: menos de 8 mil = 1, 8 mil = 2, 15 mil = 3, 30 mil = 4, 45 mil ou mais = 5; gramado, CT e iluminacao pelo porte do clube, a posicao pela forca na divisao; limites por divisao: Serie A de 3 a 5, Serie B de 2 a 4, Serie C de 1 a 2, perto do nivel dos usuarios). Regra em `src/lib/estadio/clubesReais.ts`. Quem assume a vaga de um clube real comeca no estadio nivel 1 (igualdade inicial). Maracana, Mineirao, Arena MRV, Sao Januario, Onesio Brasileiro Alvarenga, Neo Quimica Arena e Morumbis tem desenho proprio nas 3 vistas (nao generico) e niveis fixos (o Maracana e 5 em tudo). O estadio de cada clube real aparece no Banco de Dados.
   * Fator Casa: bonus discreto de +2% na forca do mandante em todos os jogos (formula rapida IA x IA e partida ao vivo), mais a adaptacao ao clima local (em clima forte o visitante se desgasta mais); somado aos efeitos de estadio (Caldeirao, iluminacao, Pressao da Arquibancada), o total nunca passa de +5%. Nao existe meta fixa de vitorias do mandante (decisao do dono em 2026-12-15): o resultado depende dos elencos, das escolhas e dos bonus e prejuizos de cada clube; o teste automatico so confere que, entre times IGUAIS, o mandante leva uma vantagem pequena e que o total nunca passa de +5%.
   * Arquibancadas: Aumenta capacidade de publico e receita de bilheteria.
   * Qualidade do Gramado: Nivel 1-2 (esburacado) favorece jogo fisico e dobra risco de lesao; Nivel 5 (tapete) da bonus em passes rapidos e controle de bola.
   * Centro de Treinamento & DM: Acelera recuperacao de energia entre rodadas e reduz tempo de lesao.
   * Iluminacao e Atmosfera: Libera jogos noturnos sob refletores com bonus de cota de TV e intimidacao ao visitante ("Caldeirao").

## 4. BANCO DE JOGADORES (OVR PRE-DEFINIDO) E ECONOMIA BALANCEADA

* Base de Jogadores Reais (Secao 9): jogadores reais nos seus clubes atuais, com posicao (GOL, ZAG, LAT, VOL, MEI, ATA), pe preferido e ficha de 43 atributos pre-estabelecidos. Tela administrativa para conferir e editar jogadores e atributos e para importar CSV/JSON. O botao "Gerar Elenco Ficticio de Teste (120 Atletas)" continua existindo apenas para testes.
* Precificacao Automatica pelo OVR (OVR = forca do jogador na sua funcao natural, calculada pelos atributos): Orcamento inicial igualitario para cada clube humano, CALCULADO a partir da lista real de jogadores do dono para caber um elenco competitivo de Serie C sem permitir super-times. Decisao do dono em 2026-12-16: \$ 70.000.000 (o elenco medio da Serie C custa ~\$ 42M e o melhor ~\$ 57M; com \$ 70M cabe um elenco forte de Serie C, ou um craque de ~\$ 45M e o resto barato). A partir desse valor, Claude equilibra toda a economia do jogo (salarios, bilheteria, cotas, premiacoes e obras). Preco base calculado automaticamente por curva exponencial a partir do OVR (ex.: OVR 55 = \$ 1,5M; OVR 70 = \$ 6M; OVR 80 = \$ 18M; OVR 88 = \$ 40M; OVR 92 = \$ 55M), impedindo super-times desequilibrados.
* Emprestimo no Banco (decisao do dono em 2026-12-16): o clube pode pegar emprestimo com juros num banco, SO no decorrer do jogo (com a temporada em andamento). Nunca antes nem durante o Mercado Inicial/Leilao (o caixa inicial e igual para todos). Um emprestimo por vez, de \$ 1M ate 10 rodadas de cota de TV da divisao (Serie C \$ 10M, B \$ 20M, A \$ 40M), em 3 planos: Curto (5 rodadas, +5%), Medio (10 rodadas, +12%) e Longo (20 rodadas, +30%). As parcelas saem do caixa a cada rodada; quitar antes paga so o saldo que falta.
* Caixa no vermelho (decisao do dono em 2026-12-16, "Venda forcada"): com o caixa negativo o clube nao compra jogadores, nao comeca obras e nao pega emprestimo; paga juros de atraso de 3% do valor negativo por rodada e ve um aviso na Sede. Depois de 3 rodadas seguidas no vermelho, o banco tira o jogador mais caro que nao quebra os minimos por posicao nem deixa o elenco abaixo de 18 e paga na hora 75% do Preco Base ao clube endividado; repete a cada 3 rodadas ate o caixa sair do vermelho. Leilao da Divida (decisao do dono em 2026-12-16): o jogador vai a leilao entre os amigos (o endividado nao da lance), aberto ate a rodada seguinte, com lance minimo de 75% do Preco Base e incremento do leilao (+\$ 0,5M; Negociador +\$ 0,25M); o maior lance leva e o que passar dos 75% tambem vai para o endividado. Se ninguem der lance, ou se o vencedor nao tiver mais o dinheiro quando o leilao fecha, o jogador fica livre no mercado, sem clube, disponivel para compra no Mercado Durante. Regras em `problemaNoLanceDivida` e `resolverLeilaoDivida` (`src/lib/financas.ts`) e no banco em `lance_leilao_divida` e `processar_financas_rodada`; o card de lances na Sede entra com o motor de rodadas (Marco 5), que e quando os leiloes passam a existir. Se ninguem puder sair (so os 18), a moral do time cai 5 por rodada ate o caixa voltar ao positivo.
* Receitas e despesas POR RODADA (decisao do dono em 2026-12-16; em turno unico a temporada tem menos rodadas, entao o estadio maximo leva mais temporadas): cota de TV em todo jogo (Serie C \$ 1M, B \$ 2M, A \$ 4M; jogo noturno +5% por nivel de iluminacao acima do 1); bilheteria so nos jogos em casa = capacidade x ocupacao (C 60%, B 70%, A 80%) x ingresso (C \$ 30, B \$ 50, A \$ 80); premiacao no fim da temporada do 1o ao 4o (C \$ 6M / 4M / 2M / 2M; B \$ 12M / 8M / 5M / 3M; A \$ 40M / 25M / 15M / 10M). Regras em `src/lib/financas.ts`; o banco repete as contas em `processar_financas_rodada` e `financas_premiar`, chamadas so pelo motor de rodadas (Marco 5).
* Salarios por Partida: Calculado em 1,5% do valor base do jogador por rodada disputada, descontado automaticamente apos cada jogo e compensado pela bilheteria + cota da liga (Serie A recebe o dobro da cota da Serie B, que recebe o dobro da cota da Serie C).
* Tracos RPG Sorteados Automaticamente na Importacao:
  * Copero / Decisivo: +3 OVR em Mata-Mata e Classicos; -2 OVR contra times da zona de rebaixamento (Z4 nas Series A e B; 2 ultimos na Serie C).
  * Lider de Vestiario: Protege o moral coletivo apos derrotas.
  * Irregular / Boemio: Alta oscilacao de forma entre rodadas.
  * Canela de Vidro: Risco dobrado de lesao em gramados Nivel 1 ou 2.

## 5. MERCADO INICIAL POR RODADAS, LEILAO AO VIVO E MERCADO CONTINUO

* Elenco Minimo Obrigatorio: 18 jogadores, sem maximo. Minimo por posicao (decisao do dono em 2026-12-16, inspirado no futebol real): 2 GOL, 3 ZAG, 2 LAT, 2 VOL, 2 MEI e 2 ATA (13 obrigatorios; as outras 5 vagas sao livres). A trava anti-falencia guarda dinheiro tambem para as posicoes que faltam, e "Encerrar Minhas Compras" so libera com os 18 e os minimos cumpridos.
* Quem esta no Mercado Inicial (decisao do dono em 2026-12-16): TODOS os jogadores das Series A, B e C, os livres (elencos dos clubes reais que sairam para dar lugar aos amigos) e os dos clubes da IA. Os usuarios tem prioridade: a IA nao disputa o Mercado Inicial. Comprar de um clube da IA custa o Preco Base (o clube da IA recebe o dinheiro) e nao ha limite de vendas por clube. Ao fim do Mercado Inicial, cada clube da IA com menos de 18 completa o elenco com os livres que sobraram (melhor OVR na posicao que mais falta). Depois do Mercado Inicial, os clubes da IA tambem compram, vendem e trocam jogadores entre si e com os usuarios, como no Brasfoot (Mercado Durante e Entre Temporadas). Regras em `src/lib/mercado.ts`.
* Trava Anti-Falencia: O sistema calcula continuamente a reserva obrigatoria para preencher as vagas restantes ate 18 com o menor preco da liga e bloqueia qualquer marcacao ou lance que inviabilize completar o elenco.
* Ciclo Repetitivo de 4 Etapas (Persistido no Supabase para resistir a F5/quedas):
  0. Sala do Mercado (decisao do dono em 2026-12-16): ao abrir o Mercado ninguem compra ainda; todos entram na Sala, veem quem esta online (bolinha verde, Supabase Realtime Presence) e clicam em "Estou pronto". O relogio da 1a rodada so comeca quando TODOS estao prontos, com contagem 3, 2, 1 igual para todos. Se alguem sumir, o criador pode "Comecar sem quem falta" depois de 1 minuto de espera. Se um tecnico cair no meio do Mercado, todos veem "Fulano desconectou" e o criador pode pausar e retomar o relogio (o tempo que faltava volta igual para todos).
  1. Selecao Oculta (Rodada N): Todos os amigos marcam interesse secreto nos jogadores disponiveis (ninguem ve a escolha do outro). A 1a rodada dura 15 minutos e as demais 5 minutos (decisao do dono em 2026-12-16): acabou o tempo, passa para a apuracao; ou passa antes, assim que todos confirmarem. Vitrine com filtros para montar o time (decisao do dono em 2026-12-16): varias posicoes juntas, faixa de OVR, faixa de preco, origem, nome e "So quem cabe no caixa", ordenando por OVR, mais caro ou mais barato. A trava anti-falencia vale ja na marcacao (o Preco Base dos marcados + a reserva das vagas restantes cabem no caixa). O criador da liga abre o Mercado no Lobby (as vagas fecham) quando todos os amigos terminaram a Forja.
  2. Apuracao Instantanea: 0 interessados = segue livre para a proxima rodada; 1 interessado = compra automatica pelo Preco Base; 2 ou mais interessados = entra na Fila do Leilao desta rodada.
  3. Leilao ao Vivo (Supabase Realtime): Um jogador disputado por vez. Apenas os interessados dao lances (os demais assistem ao vivo). Timer de 15s (reseta para 8s a cada novo lance; incremento minimo de +\$ 0,5M; som de martelo via Web Audio API nos ultimos 3s). O primeiro lance abre pelo Preco Base; se ninguem abrir em 15s, o jogador volta a ficar disponivel na rodada seguinte. Visual (opcao A "Palco de TV", decisao do dono em 2026-12-16): o jogador sob holofote vestido com o uniforme do clube de origem, cronometro e barra de tempo, lance atual gigante com o escudo de quem esta ganhando, escudos dos interessados, botao de lance com o valor e feed de lances ao vivo ao lado. Quem perde recebe o valor reservado de volta ao Caixa Livre imediatamente.
  * Prancheta do Mercado (opcao A, decisao do dono em 2026-12-16): ao lado da vitrine (no celular, botao flutuante "Meu time X/18"), um campinho com a formacao escolhida (4-4-2, 4-3-3, 3-5-2, 4-2-3-1, 5-4-1) e os titulares escalados pelo melhor OVR de cada posicao; os alvos marcados aparecem pontilhados, o resto vai para o banco, e a lista dos minimos por posicao mostra o que falta. Clicar numa vaga vazia filtra a vitrine pela posicao. Cada card compara o jogador com o titular da posicao ("+5 OVR sobre o seu titular"). Lista de observacao (estrela, guardada no navegador): quem nao foi comprado volta na rodada seguinte e o botao "Remarcar observados" marca de novo. Lance automatico: o interessado define "cobrir ate \$ X" e o banco cobre sozinho pelo incremento minimo, sempre respeitando a trava (o teto e secreto).
  4. Verificacao de Loop: Enquanto algum clube humano tiver menos de 18 jogadores ou nao cumprir os minimos por posicao, abre automaticamente a Rodada N+1 com os atletas restantes (quem ja atingiu 18 pode continuar comprando se tiver caixa ou clicar em "Encerrar Minhas Compras"). O Mercado fecha quando todos tem >= 18 e todos clicaram em "Encerrar Minhas Compras", ou quando todos tem >= 18 e uma rodada termina sem nenhum interesse. A partir da 3a rodada, o criador pode "Completar e encerrar o Mercado" (quem ainda tem menos de 18 ou nao cumpre os minimos recebe os mais baratos que faltam, primeiro nas posicoes obrigatorias, sempre cabendo na reserva da trava). Ao fechar, a IA completa seus elencos com os jogadores restantes e a 1a rodada do campeonato comeca. O relogio do leilao e o prazo da rodada sao do servidor (hora do banco): qualquer tela aberta pede para o banco avancar quando o tempo acaba, e o banco so avanca se o tempo acabou mesmo.
* Mercado Durante e Entre Temporadas:
  * Jogadores livres: quem ficou sem clube (inclusive quem saiu do Leilao da Divida sem lances) pode ser comprado pelo Preco Base. Enquanto o Leilao da Divida de um jogador esta aberto, ele so pode ser comprado por esse leilao.
  * Multa Rescisoria (2,5x valor de mercado): Um amigo pode pagar a multa a vista e tirar o craque de outro amigo, a menos que o dono renove o contrato antes aumentando o salario.
  * Trocas Diretas: Propostas de Jogador + Dinheiro entre clubes humanos.
  * Peneira da Base (Gacha Pixel Art): 1 vez por temporada, o tecnico investe dinheiro na base para abrir 3 cartas pixeladas misteriosas de jovens (17-19 anos) e escolhe 1 para subir ao elenco.

## 6. MECANICAS DE RPG, MAPA DO BRASIL, MISTICA E TUTORIAL INTUITIVO

* Mapa Vivo do Brasil (Pixel Art): Exibe as sedes de todos os clubes. Jogos fora de casa animam o deslocamento do onibus/aviao entre estados e exigem escolha logistica:
  * Onibus Interestadual: Custo quase zero, mas aplica -8% de energia em viagens longas.
  * Voo Comercial: Custo medio, -2% de energia.
  * Voo Fretado: Caro, 0% de desgaste e +5% de moral.
  * Dispara Eventos Aleatorios de Estrada (cartas narrativas como foguetorio na porta do hotel ou resenha no voo aumentando entrosamento).
* Mistica, Imprensa e Coletivas:
  * Manto Sagrado & Tabus: 4 vitorias seguidas com o uniforme reserva concedem o status Manto Sagrado (+2 Moral fora de casa) ate perder. 3 derrotas seguidas em casa ativam Pressao da Arquibancada.
  * Rituais Pre-Jogo (Uso unico na temporada): Bicho Dobrado (gasta caixa para +4% velocidade/finalizacao no 1o tempo), Treino Secreto / Portoes Fechados (oculta escalacao e formacao do rival ate o apito inicial), Caldeirao Lotado (ingresso barato, estadio cheio, -3 concentracao no visitante).
  * Rivalidades Organicas ("Classicos"): Criadas automaticamente por confrontos de mata-mata ou disputas acirradas de leilao; dobram bilheteria, aumentam tensao/cartoes e geram banner especial pre-jogo.
  * A Gazeta da Rodada: Capa de jornal pixel art gerada automaticamente apos cada rodada com manchetes sobre goleadas, zebras e contratacoes caras que ainda nao renderam.
  * Coletiva Pre-Jogo (Humano x Humano): Pedra-papel-tesoura psicologico (Provocador, Respeitoso, Mind Games).
* Tutorial Progressivo e UX Limpa (Anti-Poluicao Visual):
  * Botoes de proximo passo que pulsam (Ir para a Sede, Ir para o Mercado, Continuar a Forja, Confirmar Alvos e o Botao Guia) so pulsam na primeira vez do tecnico na liga; depois de usados uma vez ficam parados, para diminuir o cansaco visual (decisao do dono em 2026-12-16, `src/lib/pulso.ts`).
  * Recursos avancados ficam ocultos ate o segundo exato em que o jogador precisa deles pela primeira vez.
  * NPC Tutor ("Eurico Melamba", decisao do dono em 2026-12-14): cartola das antigas em pixel art, gordo, de rosto liso (sem barba nem bigode), oculos, suspensorio e charuto aceso soltando fumaca, no canto inferior da tela com baloes curtos de no maximo 2 linhas na primeira abertura de cada tela e botao \[Dispensar Dicas\].
  * Tooltips numericos diretos ao passar o mouse sobre qualquer atributo/item RPG e botao ? (Manual do Cartola) no topo.

## 7. ESPECIFICACAO VISUAL COMPLETA DE TODAS AS TELAS DO JOGO (UI / LAYOUT)

### 7.1. Tela 1: Entrada, Lobby da Liga & Importador de Jogadores

* Entrada: Caixa RPG centralizada com campo para Apelido/Login, botao \[Criar Nova Liga\] (configurando turno unico ou turno/returno e orcamento inicial) e lista de ligas abertas para entrar via codigo.
* Sair e apagar (decisao de 2026-12-15): no fim do Lobby, o amigo que entrou clica em [Sair da liga] enquanto a liga esta no lobby (o clube volta para a IA e a vaga fica livre); o criador clica em [Apagar liga] e confirma digitando o codigo (no lobby sempre; depois, so se for o unico tecnico humano, para nunca apagar o jogo dos amigos). Funcoes `sair_da_liga` e `apagar_liga` no banco e `src/lib/saidaLiga.ts`.
* Lobby da Liga: Painel pixel art da SERIE C - 24 Vagas em destaque (onde os amigos assumem as vagas, com seus escudos pixelados) e, abaixo, SERIE A e SERIE B lado a lado (20 vagas cada) marcadas como \[Clube IA\].
* Aba/Modal Admin de Jogadores: Caixa para colar texto CSV ou fazer upload de .csv/.json (nome, posicao, atributos), tabela de pre-visualizacao mostrando o Preco Base e Salario calculados automaticamente pelo OVR, e botao em destaque \[Gerar Elenco Ficticio de Teste (120 Atletas)\].

### 7.2. Tela 2: Forja do Clube (Criacao de Personagem)

* Marco 2a (escudo e identidade) em passos com pre-visualizacao ao vivo ao lado (Secao 3, item 1). O Estudio de Uniformes e os Arquetipos entram nos proximos passos do Marco 2. Paineis previstos:
  * Esquerda (Editor de Escudo 32x32): Grade ampliada de pixels clicaveis, botoes \[Espelhar X\], \[Pincel\], \[Balde\], \[Borracha\], seletor de molduras prontas, carimbos de mascotes pixelados, paleta de 24 cores retro, campo de Nome, Sigla (3 letras), Estado (UF) e Lema.
  * Centro (Estudio de Uniformes): Abas \[Titular\] e \[Reserva\], botoes de padrao de camisa, 3 seletores de cor (primaria, secundaria, detalhes), nome do patrocinador e preview animado do sprite 2D do jogador correndo com o uniforme vestido.
  * Direita (Arquetipo do Manager): 4 cartas RPG clicaveis (Estrategista, Negociador, Paizao, Olheiro) exibindo o retrato pixel art e o bonus numerico exato.

### 7.3. Tela 3: Sede Principal do Clube (HUD Global)

* Barra Superior Fixa: Escudo do clube, Nome, Divisao (Serie A/B/C), Posicao na tabela, Saldo em Caixa (\$), Moral do Elenco (barra colorida), icone ? (Manual do Cartola) e icone de som (Mute/Unmute).
* Menu de 4 Abas Limpas: \[1. Sede & Time\], \[2. Mercado\], \[3. Liga & Mapa\], \[4. Estadio & Caixa\].
* Conteudo da Aba 1 (Sede & Time): Card do proximo adversario, acesso rapido a A Gazeta da Rodada (jornal pixel art), botao da Sala de Trofeus (estante visual em pixel art com tacas e camisas aposentadas) e resumo do elenco.
* Botao Guia Pulsante (Canto Inferior Direito): Um unico botao grande que muda dinamicamente indicando a proxima acao obrigatoria ("Ir para o Mercado", "Escalar Time", "Escolher Viagem", "Jogar Rodada").
* NPC Tutor ("Eurico Melamba"): Aparece no canto inferior esquerdo nas primeiras interacoes com balao de ate 2 linhas e botao \[Dispensar Dicas\].

### 7.4. Tela 4: Mercado por Rodadas & Sala de Leilao ao Vivo

* Modo Selecao Oculta:
  * Barra superior exibindo: Rodada de Mercado #N, Elenco Atual: X/18, Caixa Livre: \$ XXM e Reserva Obrigatoria (18 vagas): \$ XXM (com icone de cadeado).
  * Filtros por posicao (TODOS, GOL, ZAG, LAT, VOL, MEI, ATA; varias juntas), faixa de OVR, faixa de preco, "So quem cabe no caixa" e ordenacao por OVR/Preco (mais caro ou mais barato).
  * Cards dos jogadores livres com borda Verde (marcado por voce), Cinza com cadeado (bloqueado pela trava anti-falencia) e botao \[Confirmar Alvos da Rodada\].
* Modo Apuracao & Sala de Leilao ao Vivo:
  * Pergaminho de resumo mostrando contratacoes diretas (1 interessado) vs. fila de disputa (2+ interessados).
  * Palco do Leilao: Sprite pixel art do jogador no centro, escudos dos tecnicos disputando, valor do lance atual em destaque, cronometro gigante (15s / reset 8s), botao \[Dar Lance +\$0,5M\] (habilitado apenas para os interessados) e feed lateral de lances em tempo real.
* Modo Mercado Aberto (Durante/Entre Temporadas): Abas para \[Pagar Multa Rescisoria (2,5x)\], \[Propor Troca Direta\] e \[Peneira da Base (3 Cartas Gacha)\].

### 7.5. Tela 5: Prancheta Tatica, Mapa do Brasil & Pre-Jogo RPG

* Prancheta Tatica: Campinho 2D pixel art a esquerda com seletor de formacao (4-4-2, 4-3-3, 3-5-2, 4-2-3-1, 5-4-1), indicadores de entrosamento, barras de energia/condicionamento e lista de reservas a direita para troca por clique ou arraste.
* Tela de Viagem (Quando o jogo e fora de casa): Mapa do Brasil em pixel art tracando a rota pontilhada do estado de origem ate o estado do adversario, com 3 botoes de transporte (Onibus, Voo Comercial, Voo Fretado) mostrando custo vs. perda de energia e exibindo o pop-up da carta de Evento Aleatorio de Estrada.
* Lobby Pre-Jogo (Quando enfrentar outro amigo humano): Painel frente a frente com os escudos, banner de Classico (se houver rivalidade), seletor de Ritual Unico da Temporada (Bicho Dobrado, Treino Secreto, Caldeirao Lotado) e 3 botoes de Coletiva Pre-Jogo (Provocador, Respeitoso, Mind Games).

### 7.6. Tela 6: Partida 2.5D ao Vivo (5 Zonas), Intervalo (45') e Pos-Jogo

Quando o usuario entra na partida, a interface NUNCA deve ser apenas o campo vazio. Implementar obrigatoriamente as 3 fases abaixo:

#### Fase A: Partida ao Vivo (5 Zonas Simultaneas)

* Ideia do dono em 2026-12-15 (decidir no Marco 5, antes de comecar a partida): usar o "Sports Pack" da Kenney (opengameart.org, CC0, jogadores vistos de cima, traco liso, nao pixel art) na simulacao do jogo. Pontos a resolver nessa decisao: convivencia com a camera 2.5D e com os sprites pixel art desta secao, e o fato de os jogadores da Kenney mostrarem so a cor do ombro (sem os padroes de camisa do Estudio).

1. Barra Superior (Placar TV Retro):
   * Escudos 32x32 pixel art + siglas de 3 letras + cores primarias dos clubes + placar.
   * Cronometro digital (00:00 a 90:00 + acrescimos) e indicador (1o TEMPO / 2o TEMPO).
   * Icone do clima ativo (Sol forte, Chuva pesada, Noite sob refletores, com tooltip do impacto fisico/tecnico), publico e renda da bilheteria.
   * Controles de velocidade (Pausar, 1x, 2x, 4x Turbo) e seletor de camera 2.5D (Transmissao TV, Visao Tatica, Foco na Bola).
2. Area Central (Campo 2.5D Three.js + Pixel Art):
   * Gramado e arquibancadas refletindo visualmente o nivel real do estadio do mandante (Niveis 1 a 5).
   * 22 jogadores + arbitro em sprites pixel art vestidos com o uniforme customizado (Palette Swap), exibindo nome flutuante no portador da bola, barra de folego sob os pes quando cansados e icones de status (cartao amarelo, lesao, grande fase).
   * Baloes pixelados de lance (Na trave!, Defesaca!, Falta!, Impedido!), screen shake leve na trave e banner animado de GOOOOL! com autor e assistencia.
3. Faixa Inferior Central (Narracao RPG + Stats):
   * Caixa de dialogo pixel art com narracao dinamica lance a lance em tempo real (colorida por tipo de evento).
   * Botao \[Stats ao Vivo\] abrindo overlay translucido com Posse de Bola (%), Finalizacoes (no alvo/fora), Faltas, Escanteios, Cartoes e Radar 2D de posicionamento.
4. Painel Lateral Direito (Monitor dos 11 Titulares & Banco):
   * Lista dos 11 jogadores em campo com Posicao, Nome, Nota da partida (ex.: 7.6), barra de energia (verde/amarela/vermelha) e cartoes.
   * Seletor rapido de postura tatica (Retranca, Defensivo, Equilibrado, Ofensivo, Tudo ou Nada).
   * Botao \[Substituir / Formacao\] que pausa o jogo e abre a gaveta do Banco de Reservas (max. 5 substituicoes em 3 paradas) e troca de esquema tatico em tempo real.
5. Canto Inferior Esquerdo (Cartas de Grito Tatico):
   * Cartas clicaveis de RPG (Blitz / Pressao Alta, Cera / Esfriar, Chuveirinho, Anular Craque) com contador de 3 cargas por tempo e cronometro regressivo enquanto o efeito esta ativo.

#### Fase B: Tela do Intervalo (Vestiario Pixel Art aos 45')

* Pausa automatica no fim do 1o tempo exibindo o cenario do Vestiario em Pixel Art, alertas de jogadores exaustos ou amarelados, substituicao livre sem gastar parada e 3 botoes de Prelecao no Intervalo (Cobrar raca, Elogiar e manter calma, Corrigir posicionamento) que alteram a moral para o 2o tempo.

#### Fase C: Tela Pos-Jogo (Sumula e Extrato Financeiro)

* Placar final, destaque visual do Craque do Jogo (MVP) com sprite e nota, extrato financeiro detalhado (+ Bilheteria, - Salarios da Rodada, - Custo da Viagem, = Saldo Liquido) e botoes diretos para ler A Gazeta da Rodada e voltar a Tabela.

### 7.7. Tela 7: Liga, Mata-Mata G4 & Estadio Evolutivo

* Aba Liga & Mapa: Seletor \[Serie A\] / \[Serie B\] / \[Serie C\] com tabela completa (faixa verde e faixa vermelha destacadas: G4/Z4 nas Series A e B; 8 primeiros e 2 ultimos na Serie C), chaveamento visual do Mata-Mata (1o x 4o e 2o x 3o -> Final) nas Series A e B e dos 2 grupos da 2a fase + final na Serie C, historico de campeoes e o Mapa do Brasil com rivalidades marcadas.
* Aba Estadio & Caixa: Ilustracao interativa em pixel art do estadio do clube que muda visualmente conforme o usuario clica em evoluir cada um dos 4 setores (Arquibancadas, Gramado, CT & DM, Iluminacao - Niveis 1 a 5; cada setor mostra o custo da obra, "Ver como fica" e "Construir" com confirmacao; a obra em andamento aparece com andaimes), acompanhada do aviso de caixa no vermelho, da Previsao por rodada (cota, bilheteria, salarios, parcela e saldo em casa/fora), do extrato financeiro da temporada agrupado e do Banco (valor, 3 planos, parcela, quitar agora).

## 8. PROTOCOLO OBRIGATORIO DE APRENDIZADO E PREVENCAO DE ERROS

* Antes de escrever qualquer codigo novo, LEIA o arquivo APRENDIZADOS_E_BUGS.md.
* Sempre que ocorrer um erro de compilacao, bug de estado no React, falha de sincronizacao no Supabase ou problema visual no Three.js/Pixel Art:
  1. Identifique a causa raiz exata (nao faca gambiarras).
  2. Corrija o codigo completamente.
  3. Registre imediatamente no arquivo APRENDIZADOS_E_BUGS.md usando o formato:

     ### \[DATA\] - Titulo do Erro
     * Sintoma: ...
     * Causa Raiz: ...
     * Regra Preventiva: ...
* Nunca repita um erro ja catalogado em APRENDIZADOS_E_BUGS.md.
* Antes de todo envio ao GitHub, rodar `npm run verificar` e os testes automaticos (Regra R6 do APRENDIZADOS_E_BUGS.md) e seguir o Fluxo de Previa (Regra R7): nada chega a Producao sem Verificacao verde e teste do dono no link de Previa.

## 9. RUMO DO PROJETO: FUTEBOL REAL (decisoes do dono em 2026-12-14)

* Objetivo final: ligas prontas com times reais e jogadores reais para o usuario visualizar e interagir. So os clubes dos usuarios sao ficticios (criados na Forja do Clube).
* Clubes das divisoes reais da temporada vigente (na realidade de 2027: Serie A com 20 clubes, Serie B com 20 e Serie C com 24). A Serie C ja segue o formato real; as Series A e B mantem o formato da Secao 2 (pontos corridos + Mata-Mata do G4). Os usuarios SEMPRE comecam na Serie C, sobem para a B e para a A; na Serie A disputam vagas como na realidade (Libertadores e Sul-Americana, em fase posterior, com clubes estrangeiros).
* Entrada dos usuarios: cada usuario escolhe QUALQUER clube real da Serie C ainda gerido pela IA e o seu clube entra no lugar dele (decisao do dono em 2026-12-16; antes saiam os de menor nivel). Os jogadores reais desses clubes vao para o Leilao inicial (Secao 5 continua valendo integralmente: selecao oculta, leilao ao vivo, trava anti-falencia, minimo de 18). Depois, o mercado tambem permite comprar jogadores dos clubes da IA.
* Ficha do jogador (0 a 100): 43 atributos.
  * Goleiro (8): Reflexos, Colocacao, Saida do Gol, Defesa de Penalti, Jogo Aereo, Encaixe, Reposicao com as Maos, Jogo com os Pes.
  * Tecnicos (14): Passe Curto, Passe Longo, Cruzamento, Finalizacao, Chute de Longe, Cabeceio, Drible, Dominio, Tecnica, Desarme, Marcacao, Cobranca de Falta, Cobranca de Penalti, Escanteio.
  * Fisicos (7): Velocidade, Aceleracao, Resistencia, Forca Fisica, Impulsao, Agilidade, Equilibrio.
  * Mentais (10): Visao de Jogo, Posicionamento, Compostura, Decisao Tatica, Antecipacao, Concentracao, Agressividade, Trabalho em Equipe, Raca, Lideranca.
  * Ocultos (4): Potencial, Regularidade, Jogos Grandes, Propensao a Lesao (ligados aos Tracos RPG; o arquetipo Olheiro revela).
  * Pe preferido (direito, esquerdo ou ambos) e nota do pe ruim (1 a 5). As 14 caracteristicas no estilo Brasfoot viram os pontos fortes do jogador.
  * Visibilidade (decisao do dono em 2026-12-15): os 43 atributos existem e alimentam o motor, mas o usuario ve na interface apenas os principais, para nao burocratizar a jogabilidade: a ficha mostra o OVR, a melhor funcao, os 6 atributos de maior peso nessa funcao (`atributosPrincipais` em `src/lib/atributos.ts`; a mesma lista para todo jogador da funcao, para comparar lado a lado) e as caracteristicas como selos (Opcao A, escolhida pelo dono). A lista completa fica so na tela de administracao.
* Funcoes por posicao, cada uma com pesos proprios de atributos: Goleiro (Tradicional, Goleiro-Libero), Lateral (Defensivo, Ala Ofensivo), Zagueiro (Classico, Construtor), Volante (Marcador, Construtor), Meia (Armador, Meia-Atacante, Meia de Ligacao), Atacante (Centroavante, Ponta, Falso 9).
* Fora da posicao natural: familiaridade em 4 categorias (Natural 100%, Competente 95%, Improvisado 85%, Incompetente 70%), somada ao efeito dos proprios atributos; goleiro na linha ou jogador de linha no gol fica muito abaixo. Caracteristicas podem subir a categoria em posicoes vizinhas.
* Atributos pre-estabelecidos: gerados UMA vez a partir de fatos reais (posicao, idade, nivel do clube, divisao, caracteristicas, estatisticas), congelados em arquivo de dados do projeto, iguais em todas as ligas e editaveis na tela de administracao. A forca e sempre calculada a partir deles (nunca gravada como dado fixo). Evolucao por rodada: evolui ate os 34 anos e declina a partir dos 35.
* Desempenho: jogos IA x IA sao resolvidos por formula rapida (forcas de defesa, meio e ataque pre-calculadas + mando + seed da liga), sem travar o jogo; a partida 2.5D completa roda so quando ha usuario.
* Elencos atualizados a cada janela de transferencias (janeiro e julho) a partir de fontes abertas (Wikipedia, sumulas da CBF) e do patch de dados do Brasfoot feito por fa (uso de todos os dados, inclusive as avaliacoes do autor, autorizado por ele em 2026-12-15), sempre com credito da fonte. Quando as fontes discordam sobre o elenco, as sumulas da CBF decidem qual esta atual.
* Fase futura (clubes dinamicos): os clubes compram e vendem jogadores entre si, sobem jogadores da base e aposentam jogadores muito velhos. No clube do usuario, quem decide e o usuario; nos clubes reais geridos pela IA, quem decide e a IA.
* Uso privado e gratuito entre amigos: sem fotos de jogadores, sem venda. Escudos reais so em versao pixel art reduzida (32x32), com credito da fonte; o link do jogo e compartilhado so entre os amigos.
