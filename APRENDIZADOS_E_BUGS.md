# APRENDIZADOS E BUGS — CAMISA PESADA

> Leia este arquivo INTEIRO antes de escrever qualquer codigo novo (Secao 8 do CLAUDE.md).
> Todo erro novo de compilacao, estado React, sincronizacao Supabase ou visual Pixel Art/Three.js
> deve ser registrado aqui no formato abaixo. Nunca repita um erro ja catalogado.
>
> ```
> ### [AAAA-MM-DD] - Titulo do Erro
> * Sintoma: ...
> * Causa Raiz: ...
> * Regra Preventiva: ...
> ```

---

## PARTE 1 — REGRAS OBRIGATORIAS DE FUNDACAO (valem desde o Marco 1)

### R1. Pixel Art sem borrao (nearest-neighbor SEMPRE)

1. O CSS global (`src/index.css`) aplica `image-rendering: pixelated` em `*`, `img` e `canvas`. Nunca remova nem sobrescreva com `auto`/`smooth`.
2. Todo `<canvas>` desenha na RESOLUCAO NATIVA do pixel art (ex.: escudo = 32x32, camisa = 32x32) e e ampliado SOMENTE via CSS (`width`/`height` em multiplos inteiros: 2x, 3x, 4x...). Escala fracionada (ex.: 1,5x) gera pixels de tamanhos desiguais. Unica excecao: ilustracoes largas (estadio 320x180) usam `CanvasPixel fluido`, que so encolhe proporcionalmente quando a tela do celular e mais estreita que a escala inteira.
3. Em qualquer `CanvasRenderingContext2D`, setar `ctx.imageSmoothingEnabled = false` antes de `drawImage`.
4. Three.js: toda textura criada (CanvasTexture, DataTexture, TextureLoader) DEVE passar por `criarTexturaPixel()` (`src/lib/three/texturaPixel.ts`), que aplica `magFilter = THREE.NearestFilter`, `minFilter = THREE.NearestFilter`, `generateMipmaps = false` e `colorSpace = SRGBColorSpace`. Proibido usar LinearFilter ou mipmaps em sprites.
5. Sprites/billboards: posicoes em pixels inteiros da textura; nunca rotacionar o sprite em angulos que nao sejam multiplos de 90 graus (rotacao livre borra).
6. Fontes (desde 2026-12-14, Opcao C "Leitura Maxima"): Jersey 10 para titulos/placares (`titulo-pixel`, utilitario `font-titulo`, tamanhos 20, 30 ou 40px, multiplos de 10 para o pixel ficar nitido) e Nunito para todo o resto (`font-texto`, botoes, abas, selos, rotulos e tabelas em peso 800 nos destaques). Carregadas do Google Fonts gratuito no `index.html`. Proibido voltar a fontes so de MAIUSCULAS ou a textos de 8px: cansam a leitura. As letras da INTERFACE usam suavizacao normal; o `image-rendering: pixelated` vale para os desenhos.
10. Cores por TEMA (Modo Dia padrao + Modo Noite): os valores ficam SO nos blocos `:root` e `:root[data-tema="noite"]` do `src/index.css`. Nas telas, usar as classes do tema: `text-ouro/celeste/gramado/perigo/rosa` para TEXTO (escuras no Dia, claras na Noite) e `bg-ouro-vivo/gramado-vivo/celeste-vivo/perigo-vivo` para PREENCHIMENTO (botoes, selos, faixas) com `text-sombra` (ou branco no perigo) por cima. Proibido cor fixa `#rrggbb` em classe ou `style` de tela (so nos desenhos de canvas). Cor nova de texto ou fundo entra no teste `src/lib/tema.test.ts`, que reprova contraste abaixo de 4,5:1 nos dois modos.
11. O modo escolhido fica em `localStorage` (`camisapesada_tema`) e o `index.html` aplica `data-tema` ANTES do jogo desenhar (sem piscar claro). A chave e a mesma de `CHAVE_TEMA` em `src/lib/tema.ts` (o teste confere).
7. Escudos sao salvos como JSON leve: `{ "versao": 2, "pixels": "<1024 caracteres>" }` (32x32), onde `.` = transparente e `a`..`x` = indice 0..23 da PALETA_RETRO fixa (`src/lib/paleta.ts`). Nunca salvar imagem/PNG/base64 nem usar Supabase Storage. A `versao 1` (24x24, 576 caracteres) continua sendo lida por `decodificarEscudo()`, que amplia por vizinho mais proximo: nunca remova esse suporte.
8. Resolucoes nativas do padrao "16-bit caprichado" (aprovado em 2026-12-14): escudo 32x32, camisa 32x32, retrato do tutor Eurico Melamba 48x48 (`src/lib/retratoTutor.ts`), estadio 320x180. Sombreado sempre por cores da paleta (`sombraDe`/`luzDe`) ou `ajustarCor`, com luz vindo do canto superior esquerdo e contorno escuro de 1px. Novos sprites devem seguir a mesma escala e a mesma direcao de luz. Animacoes de retrato (piscar, fumaca do charuto) trocam QUADROS inteiros pre-desenhados uma unica vez (`useMemo`), nunca redesenham pixel a pixel a cada tique; a fumaca so ocupa pixels vazios (nunca cobre o desenho) e para quando o sistema pede menos movimento (`prefers-reduced-motion`).
9. Logo "Camisa Pesada" (124x130) e gerado por codigo em `src/lib/logo.ts`, nunca por imagem pronta. As letras sao mascaras de pixels ja rasterizadas da fonte gratuita Jersey 10: o logo nao depende de carregar fonte. O arco do titulo desloca colunas inteiras de pixels (nunca gira o desenho). O icone da aba (`public/favicon.svg`) e a camisa do logo exportada por `desenharIconeCamisa()`: ao mudar a camisa do logo, gere o favicon de novo.

### R1b. Estrutura da liga

1. Series A e B com 20 clubes e Serie C com 24 no formato real de 2027 (64 no total); humanos assumem vagas SOMENTE na Serie C (regra no banco, em `assumir_vaga`, e no modo local). Toda regra de divisao (lista, vizinhas, legendas, cores, vagas humanas) vem de `src/lib/divisoes.ts`: nunca escrever 'A' | 'B' ou "40 clubes" direto numa tela.

### R2. Simulacao deterministica por Seed PRNG

1. Proibido `Math.random()` em QUALQUER logica de jogo (geracao de clubes IA, atletas, tracos, clima, eventos de estrada, partidas, gacha, leilao). Usar sempre `criarRng(seed)` de `src/lib/prng.ts` (Mulberry32) com seed derivada por `hashSeed(...partes)` (string -> uint32).
2. Toda liga nasce com `seed` (inteiro 32 bits) gravada no banco. Toda partida tem sua propria `seed` gravada ANTES do apito inicial. Mesma seed + mesmas escalacoes/decisoes = mesmo resultado em qualquer navegador (essencial para todos os amigos verem o mesmo jogo).
3. Derivar sub-seeds por contexto, nunca reaproveitar o mesmo gerador entre sistemas: `hashSeed(liga.seed, 'jogador', indice, nome)`, `hashSeed(partida.seed, 'clima')` etc. Assim adicionar um sorteio novo nao altera os resultados antigos.
4. A ordem das chamadas ao RNG faz parte do contrato: nunca iterar sobre `Object.keys` de objetos sem ordenar, nem sobre `Set`/`Map` montados de forma assincrona, antes de consumir o RNG.
5. Codigos de convite e IDs tecnicos (nao sao logica de jogo) podem usar `crypto.getRandomValues`.
6. Valores monetarios sao INTEIROS (reais/"$" inteiros, `bigint` no Postgres). Nunca acumular dinheiro em ponto flutuante; arredondar com `arredondarDinheiro()` (multiplos de $ 50.000).
7. Sistema de Forca (`src/lib/forca.ts`, decisao do dono em 2026-12-14): a forca (0-100) NUNCA e dado fixo do jogador. E recalculada no inicio de cada novo jogo por `calcularForcaInicial` com `rngDaForca(liga.seed, jogador.id)` (sorteios na ordem: base, destaque, estrela). Acumuladores de evolucao sao INTEIROS em milesimos (`acumuladorMilesimos`, 1000 = 1 ponto): somar 0,1 dez vezes em ponto flutuante da 0,9999999 e o jogador evoluiria uma rodada depois. Todo numero de balanceamento fica em `BALANCEAMENTO_FORCA`; nunca escrever numero solto nas funcoes. Jogadores evoluem ate os 34 anos e declinam a partir dos 35 (fator = idade - 34), decisao do dono em 2026-12-14.
8. Base de clubes e jogadores reais (`src/dados/baseReal.json`, Secao 9 do CLAUDE.md): NUNCA editar o arquivo a mao. Ele e gerado por `node --experimental-strip-types ferramentas/montarBaseReal.ts` a partir de `dados/coleta/`, com as regras puras e testadas de `src/lib/baseReal.ts` (sem sorteio: a mesma coleta gera o mesmo arquivo). Todo dado que nao veio da fonte entra em `estimados` (posicao, nascimento, nacionalidade) e todo numero de estimativa fica em `REGRAS_BASE_REAL`. Creditos da Wikipedia (CC BY-SA 4.0) e da CBF ficam dentro do proprio arquivo.
9. Atributos dos jogadores reais (`src/dados/atributosReais.json`, Secao 9 do CLAUDE.md): sao CONGELADOS. Gerados uma vez por `node --experimental-strip-types ferramentas/gerarAtributos.ts` com as regras puras de `src/lib/geradorAtributos.ts` (sorteio so por `rngDoJogador(id)`, todo numero em `BALANCEAMENTO_ATRIBUTOS`). Rodar de novo so cria fichas para jogadores novos; quem saiu da base GUARDA a ficha (as ligas que ja existem ainda tem o jogador e o motor le a ficha pelo id; sem ela ele viraria ficha sintetica no meio da temporada); as existentes NUNCA mudam (mudar os pesos nao reescreve o que ja foi gerado). Refazer tudo (`--refazer-tudo`) so com decisao do dono. A ordem dos 43 atributos no arquivo e a de `ATRIBUTOS` (`src/lib/atributos.ts`); mudar essa ordem exige migrar o arquivo. OVR e forca sao sempre calculados dos atributos, nunca gravados. Dado errado das fontes (ex.: posicao) se corrige em `dados/coleta/correcoes.json` (o montador aplica por ultimo e reprova id inexistente) e so a ficha de quem foi corrigido e refeita com `gerarAtributos.ts --refazer=<id>,<id>`.

### R3. Estado persistente no Supabase (Free Tier)

1. Fonte da verdade = PostgreSQL do Supabase. Estado do React e apenas cache: toda tela deve conseguir se reconstruir do zero apos F5 lendo o banco (rota fica na URL via hash `#/liga/<id>`).
2. `supabase_schema.sql` e IDEMPOTENTE: `create table if not exists`, `add column if not exists`, `create index if not exists`, `drop policy if exists` + `create policy`, `create or replace function/view`. Pode ser colado e rodado de novo sem erro sempre que houver atualizacao.
3. RLS ligado em TODAS as tabelas. Dados secretos (PIN, interesses ocultos do mercado) ficam em tabelas sem policy de leitura publica e so sao acessados por funcoes `security definer` com `set search_path` fixo.
4. Operacoes que precisam ser atomicas entre amigos (assumir vaga, apuracao do mercado, lances do leilao) sao funcoes RPC no Postgres (gratuitas), com `select ... for update` para evitar corrida. Nunca usar Edge Functions (podem gerar custo) nem Storage.
5. Realtime: so tabelas adicionadas a publicacao `supabase_realtime` emitem eventos. Sempre fazer `removeChannel` no cleanup do `useEffect` e aplicar debounce (importacoes em massa disparam centenas de eventos).
6. Chave usada no frontend = somente a `anon`/`publishable` key. NUNCA colocar a `service_role` key no `.env` do Vite (tudo que comeca com `VITE_` vai para o navegador).
7. Login por apelido usa "Anonymous Sign-Ins" do Supabase Auth (precisa estar LIGADO em Authentication > Sign In / Providers). O PIN de 4 digitos permite recuperar o mesmo clube em outro aparelho.
8. Plano gratuito pausa o projeto apos ~7 dias sem uso: se o jogo parar de conectar, entrar no painel do Supabase e clicar em "Restore project".
9. Limites do free tier: 500 MB de banco, inserts em lote de no maximo 500 linhas por chamada, JSON leve (escudo ~600 bytes, uniforme ~150 bytes).
10. Sem chaves no `.env`, o jogo roda em MODO LOCAL (localStorage + BroadcastChannel entre abas) apenas para teste; o modo oficial para jogar com amigos e o Supabase.
11. Carregamentos assincronos dentro de `useEffect` seguem o padrao "buscar sem mexer no estado + aplicar so se ainda vale": a funcao de busca RETORNA os dados, o efeito guarda `let ativo = true`, aplica o resultado no `.then` somente se `ativo` e o cleanup faz `ativo = false`. Assim uma resposta atrasada (troca de liga, evento realtime antigo) nunca sobrescreve uma mais nova, e o lint `set-state-in-effect` fica satisfeito.
12. Privilegio minimo no banco: tabelas de jogo (`ligas`, `clubes`, `jogadores` e as demais) NAO tem policy de UPDATE para o navegador. Toda mudanca de estado do jogo (caixa, status, estadio, dono, rodada) passa por funcao RPC `security definer` que valida quem pede e o que pede. Policies de INSERT/DELETE existem so para a montagem da liga no lobby e travam os valores iniciais (`caixa = 0`, `status = 'lobby'`, `estadio_* = 1`, `clube_id is null`).
13. Toda funcao nova no Postgres comeca com `revoke all on function ... from public, anon;` seguido de `grant execute ... to authenticated;`. No Supabase, o `anon` ganha EXECUTE por privilegio padrao: so tirar de `public` NAO basta.
14. Permissoes de TABELA sao explicitas no `supabase_schema.sql` (secao 14b): `revoke all` de `anon` e `authenticated`, depois `grant select` para `authenticated` e `insert/delete` so onde existe policy. Nunca depender da opcao "Grant API access to new tables automatically" do painel (deixar DESLIGADA). Toda tabela nova entra na lista de grants e o `testes/banco/rodar.sh` testa com a opcao ligada E desligada.
15. Mudancas em tabelas que JA existem (constraints, colunas novas) vao na secao "7b. ATUALIZACOES DE BANCOS JA CRIADOS" do `supabase_schema.sql` (`drop constraint if exists` + `add constraint`, `add column if not exists`), porque `create table if not exists` nao altera tabela existente. Antes do envio, testar aplicando o schema da `main` num banco, inserindo dados, e depois aplicando o schema novo por cima.
16. Toda mudanca no `supabase_schema.sql` exige rodar o SQL no banco de TESTE antes de abrir o link de Previa, e no banco dos amigos logo depois do Merge (o site novo pode depender da regra nova do banco).
17. Compatibilidade entre o banco e o site no ar: o SQL novo vai para o banco dos amigos ANTES ou DEPOIS do Merge, e nesse intervalo o site antigo continua chamando o banco. Por isso um envio nunca apaga nem muda os parametros de uma funcao RPC que a `main` usa: cria uma funcao NOVA (ou uma versao nova com outro nome) e so remove a antiga num envio seguinte, depois que o site novo estiver no ar. O teste de atualizacao (schema da `main` + schema novo) confere que toda chamada RPC da `main` ainda existe com os mesmos parametros.

### R4. Deploy continuo GitHub -> Vercel (100% gratuito)

1. `.env` e `.env.local` estao no `.gitignore` e NUNCA sobem para o GitHub. Apenas `.env.example` (sem valores reais) e versionado.
2. Na Vercel (plano Hobby), as variaveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` sao cadastradas em Project Settings > Environment Variables; depois de mudar uma variavel e preciso fazer Redeploy.
3. Antes de todo `git push`, rodar `npm run verificar` (lint + tipos + build + testes de unidade): a Vercel executa o mesmo `tsc -b && vite build` e um erro de tipo derruba o deploy.
4. Navegacao por hash (`#/...`) dispensa rewrites. O `vercel.json` fixa o build (`npm ci`, `npm run build`, pasta `dist`) e os cabecalhos de seguranca (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) e de cache longo para `/assets` (arquivos com hash no nome).
5. Nao usar recursos pagos da Vercel (Edge Config, KV, Blob, Analytics pagos). Build padrao: `npm run build`, pasta de saida `dist`.
6. A publicacao na Vercel e feita pelo job `publicar` da Verificacao do GitHub (Vercel CLI com o segredo `VERCEL_TOKEN`), so depois dos 3 testes verdes: `main` = Producao, Pull Request = Previa com o link comentado no proprio PR. A publicacao de Producao e RECUSADA se faltarem as chaves do Supabase de Producao na Vercel. A versao do Vercel CLI fica fixa no workflow. Nunca usar o clone por URL (`vercel.com/new/clone`): ele cria um segundo repositorio.
7. O `VERCEL_TOKEN` vence em 1 ano: quando o job `publicar` falhar por chave invalida, criar outra chave na Vercel (Account Settings > Tokens) e trocar o segredo no GitHub.

### R5. TypeScript / React deste projeto

1. `verbatimModuleSyntax` esta ligado: tipos sao importados com `import type { ... }`.
2. `erasableSyntaxOnly` esta ligado: proibido `enum` e `namespace`; usar uniao de strings (`type Posicao = 'GOL' | 'ZAG' ...`) e objetos `as const`.
3. Banco usa `snake_case`, TypeScript usa `camelCase`: a conversao fica SOMENTE em `src/dados/repoSupabase.ts` (funcoes `clubeDoBanco`, `ligaDoBanco`...).
4. Nunca deixar `// TODO`, placeholders ou telas vazias: funcionalidades de marcos futuros aparecem como estado bloqueado explicado ao jogador (tutorial progressivo), nunca como texto de desenvolvedor.
5. `strict` e `noImplicitOverride` ligados em todos os tsconfig (`app`, `node`, `testes`). O lint roda com `--deny-warnings`: aviso tambem reprova.
6. Arquivo `.tsx` exporta SOMENTE componentes (React Fast Refresh). Hooks, contextos e tipos ficam em `.ts` separados (ex.: `contexto/jogoBase.ts`, `contexto/useJogo.ts`, `contexto/JogoContexto.tsx` so com o Provider).
7. Botoes de filtro/alternancia usam `aria-pressed`; `aria-selected` e exclusivo de `role="tab"` (abas da Sede/Lobby). O CSS `.aba-pixel` estiliza os dois.
8. `src/main.tsx` envolve o jogo em `<TelaDeErro>` (error boundary): se uma tela quebrar, o jogador ve uma caixa com [Recarregar] em vez de pagina branca. Nunca remover.
9. Efeito que anima com `setInterval`/`setTimeout` nunca tem na lista de dependencias um valor derivado do estado que o proprio intervalo muda (ex.: `quadro === 0`): no primeiro tique a dependencia vira, o React limpa o efeito e a animacao para no meio. A decisao de animar e tomada uma vez, ao montar (`useState` fixo ou `useRef`).

### R6. Testes automaticos (obrigatorios antes de todo envio)

1. Testes de unidade (Vitest) ficam ao lado do codigo: `src/**/*.test.ts`. Toda regra pura nova (economia, PRNG, importador, escudo, uniforme, rota, motor de partida, mercado) nasce com teste, incluindo valores redondos e de borda.
2. Testes de tela (Playwright, `testes/e2e/`) sobem o build de producao em Modo Local e jogam como usuario real em computador (1400x900) e celular (iPhone 13). Todo fluxo novo ganha um passo no teste, e todo teste confere: sem erro no console, sem rolagem lateral no celular, canvas desenhado e F5 na mesma tela.
3. Testes de banco (`testes/banco/`) aplicam o `supabase_schema.sql` DUAS vezes num PostgreSQL 16 (prova de idempotencia) com um imitador do Supabase (`stub_supabase.sql`: papeis anon/authenticated, `auth.uid()` e privilegios padrao) e tentam burlar as regras como amigo, como criador e como visitante anonimo. Toda tabela, policy ou RPC nova ganha teste de "pode" E de "nao pode".
4. A Verificacao do GitHub (`.github/workflows/verificacao.yml`) roda os tres tipos a cada envio. X vermelho = nao fazer merge. Para investigar falha de tela, baixar o artefato `relatorio-testes-de-tela` da execucao.
5. Versao do Node fixada em `.nvmrc` (22) e `engines` do `package.json`. `@playwright/test` fica com versao exata (sem `^`) para casar com o navegador instalado.

### R7. Fluxo de Previa (nada chega aos amigos sem teste)

1. `main` = Producao (endereco fixo dos amigos, banco Supabase `camisa-pesada`). Nunca enviar direto para a `main` depois do primeiro deploy.
2. Cada marco/correcao vai para um ramo proprio (`marco-2`, `correcao-leilao`...). A Vercel gera um link de Previa por ramo, ligado ao banco Supabase `camisa-pesada-teste` (variaveis cadastradas so em "Preview").
3. Ordem obrigatoria (revisada pelo dono em 2027-01-02, depois da pasta local no Desktop): Verificacao verde no GitHub -> teste do dono no PC dele (pasta `Desktop\camisa-pesada` no ramo da mudanca, dois cliques em `ABRIR O JOGO.bat`) -> Merge do Pull Request -> Producao. O link de Previa da Vercel continua existindo, mas so e pedido para testar no celular ou com os amigos de verdade.
4. Mudancas no `supabase_schema.sql` sao aplicadas PRIMEIRO no banco de teste; no banco de producao so depois do merge aprovado. So se pede SQL quando a mudanca mexe no banco (mudanca so de tela nao tem SQL). Sem `.env` o jogo do PC roda em Modo Local (nao usa o banco); para conferir uma mudanca de banco no PC, o dono cola as chaves do TESTE no `.env` (nunca enviado ao GitHub).

---

## PARTE 2 — REGISTRO DE ERROS E CORRECOES

(Novos erros entram aqui, do mais recente para o mais antigo.)

### [2026-12-14] - Nomes de jogadores cortados na coleta da Wikipedia ("[[Agustin Rossi")
* Sintoma: 231 jogadores de 20 clubes vieram com nome quebrado (`[[Agustín Rossi`, `{{Nowrap`) e sem o artigo de cada um.
* Causa Raiz: a expressao que lia `|c1_j1_nome = [[Agustín Rossi|Rossi]]` parava no primeiro `|`; como esse caractere tambem separa o link do texto dentro de `[[...]]`, o valor era cortado no meio do link.
* Regra Preventiva: ler campos de predefinicoes da Wikipedia contando a profundidade de `[[...]]` e `{{...}}` (funcao `valor` em `dados/coleta/coletar_artigos.py`), nunca com expressao regular de um nivel so. O montador (`ferramentas/montarBaseReal.ts`) passa todo nome por `limparNome` e o teste da base reprova qualquer nome com `[`, `]`, `{`, `}` ou `|`.

### [2026-12-14] - Teste dos 60 clubes falhava as vezes por tempo (5s)
* Sintoma: `npm run verificar` reprovou uma vez com "Test timed out in 5000ms" em `clubesIA.test.ts` (200 ligas); rodando de novo, passou.
* Causa Raiz: com 60 clubes por liga (antes 40) o teste gera 12.000 clubes com escudo e leva ~4,7s, colado no prazo padrao de 5s do Vitest. Com o computador ocupado (build ou outro teste junto) ele passa do prazo: falha intermitente, nao erro de logica.
* Regra Preventiva: teste pesado de varredura (muitas seeds/ligas) declara prazo proprio (`it(..., () => {...}, 30_000)`) com comentario do motivo. Ao aumentar o tamanho do jogo (mais clubes, mais atletas), olhar o tempo dos testes com `npx vitest run --reporter=verbose`. Falha intermitente nunca se ignora: investigar e registrar.

### [2026-12-14] - Visual cansativo: fundo quase preto, letras so maiusculas e textos de 8px
* Sintoma: o dono relatou que o jogo cansava a vista. Todo texto aparecia em MAIUSCULAS (Silkscreen nao tem minusculas), botoes/abas/cabecalhos tinham 8px (Press Start 2P) e o fundo quase preto com xadrez, bordas brancas de 4px e amarelo forte fazia o contraste "vibrar".
* Causa Raiz: a direcao de arte priorizou o visual retro sobre a leitura; nao havia regra de tamanho minimo de texto nem teste de contraste, e as cores de destaque serviam ao mesmo tempo de texto e de fundo (amarelo claro ilegivel em fundo claro).
* Regra Preventiva: Regras R1.6, R1.10 e R1.11 (Jersey 10 + Nunito, cores por tema separando TEXTO de PREENCHIMENTO, teste automatico de contraste nos dois modos, Modo Noite salvo no navegador). Mudanca visual grande: primeiro mostrar opcoes lado a lado ao dono, so depois implementar.

### [2026-12-14] - Vitest entregava o CSS vazio para o teste de contraste
* Sintoma: `import css from '../index.css?raw'` dentro do teste voltava texto vazio e o teste dizia "Bloco :root nao encontrado no index.css".
* Causa Raiz: por padrao o Vitest nao processa arquivos CSS e devolve conteudo vazio para eles, mesmo com `?raw`.
* Regra Preventiva: o `vitest.config.ts` libera o `index.css` com `css: { include: [/index\.css/] }`. Todo teste que le arquivo do projeto deve primeiro conferir que o conteudo nao esta vazio (o teste de tema falha com mensagem clara se o bloco sumir).

### [2026-12-14] - CanvasTexture generica nao aceita uniao de tipos de canvas
* Sintoma: `npm run build` falhou com TS2322 em `src/lib/three/texturaPixel.ts`: "CanvasTexture<HTMLCanvasElement | OffscreenCanvas> nao e atribuivel a CanvasTexture<HTMLCanvasElement>".
* Causa Raiz: no three 0.187 a `CanvasTexture` e generica (`CanvasTexture<TImage>`) e o tipo de retorno padrao e `CanvasTexture<HTMLCanvasElement>`; passar uma uniao de canvas gera um tipo incompativel com o retorno declarado.
* Regra Preventiva: funcoes que embrulham texturas do Three.js devem ser genericas no tipo da imagem (`<C extends HTMLCanvasElement | OffscreenCanvas>(canvas: C): CanvasTexture<C>`), nunca declarar `CanvasTexture` sem o parametro de tipo.

### [2026-12-14] - Import de tipo sem uso derruba o build
* Sintoma: TS6196 "'Liga' is declared but never used" em `repoSupabase.ts`.
* Causa Raiz: `noUnusedLocals` esta ligado no tsconfig; a Vercel roda o mesmo `tsc -b`, entao um import esquecido bloqueia o deploy.
* Regra Preventiva: ao refatorar, remover imports orfaos e SEMPRE rodar `npm run build` antes do `git push`.

### [2026-12-14] - Formatador de dinheiro mostrava $ 100M como "$ 1M"
* Sintoma: no lobby o orcamento de 100 milhoes aparecia como "$ 1M" (e 50M como "$ 5M").
* Causa Raiz: `formatarDinheiro` aplicava `.replace(/,?0+$/, '')` no texto inteiro; sem casas decimais o regex apagava os zeros do proprio numero inteiro.
* Regra Preventiva: so remover zeros a direita quando o texto TEM separador decimal; testar formatadores com valores redondos (1M, 10M, 100M) e quebrados (1,5M) antes de usar na UI.

### [2026-12-14] - Press Start 2P quebra MAIUSCULAS acentuadas
* Sintoma: rotulos e botoes mostravam "NúMEROS", "FICT¡CIO", "SéRIE" (letra acentuada menor ou glifo estranho no meio da palavra).
* Causa Raiz: a fonte bitmap Press Start 2P desenha as maiusculas acentuadas (É, Í, Ú, Ê, Ç...) fora do grid 8x8; o `text-transform: uppercase` do CSS transformava textos corretos em maiusculas acentuadas.
* Regra Preventiva: com Press Start 2P (`titulo-pixel`, `botao-pixel`, `rotulo-pixel`, `selo-pixel`, `aba-pixel`) NUNCA usar `uppercase` nem escrever maiusculas acentuadas: usar caixa mista ("Série A", "Pré-temporada"). Silkscreen (`font-pixel`) pode usar `uppercase` normalmente. (Historico: desde 2026-12-14 o jogo usa Jersey 10 + Nunito, ver Regra R1.6; a regra vale se alguma fonte bitmap voltar.)

### [2026-12-14] - Balao do tutor cobria o botao de login no celular
* Sintoma: no iPhone (390px) o balao fixo do tutor (na epoca, Velho Cartola) ficava por cima do botao "Entrar em Campo" e o toque nao chegava ao botao.
* Causa Raiz: elemento `position: fixed` no rodape sem reservar espaco no fluxo da pagina; em telas baixas o conteudo final fica embaixo dele e nao tem como rolar.
* Regra Preventiva: todo elemento fixo no rodape (tutor, botao guia, gavetas) deve vir acompanhado de um espacador no fluxo (ou `padding-bottom` da tela) com a altura dele, e cada tela nova deve ser testada em viewport de celular (Playwright `devices['iPhone 13']`).

### [2026-12-14] - Pagina mais larga que a tela no celular (lobby com 563px num aparelho de 390px)
* Sintoma: no celular o lobby ficava "dando zoom out", com rolagem lateral, e o botao [Assumir] ficava fora da area tocavel.
* Causa Raiz: itens de CSS Grid/Flex tem `min-width: auto` por padrao; um texto com `truncate` (white-space: nowrap) dentro deles impede a coluna de encolher e estica a pagina.
* Regra Preventiva: o CSS global define `min-width: 0` para filhos de `.grid` e `.flex`. Em todo teste mobile, conferir `document.documentElement.scrollWidth === window.innerWidth`.

### [2026-12-14] - Qualquer amigo da liga podia mudar o caixa dos outros clubes
* Sintoma: no teste de banco, o amigo B (membro da liga) conseguiu renomear a liga do amigo A, mudar o `caixa` de qualquer clube e editar qualquer jogador direto pelo navegador (bastava abrir o console e chamar o Supabase).
* Causa Raiz: as policies de UPDATE/ALL de `ligas`, `clubes`, `jogadores` e das tabelas genericas usavam `eh_membro_liga(...)`, que so pergunta "voce esta nesta liga?" e nao "este dado e seu e esta mudanca e permitida?".
* Regra Preventiva: privilegio minimo (Regra R3.12). Sem policy de UPDATE para o navegador nas tabelas de jogo; mudancas de estado so por RPC `security definer` que valida tudo; INSERT/DELETE do lobby travam os valores iniciais. Toda policy nova ganha teste de "nao pode" em `testes/banco/teste_regras.sql`.

### [2026-12-14] - Visitante sem login conseguia chamar funcoes do banco
* Sintoma: o teste de banco mostrou que o papel `anon` (navegador sem sessao) tinha permissao de EXECUTE em `assumir_vaga`, `entrar_com_apelido` e nas funcoes auxiliares.
* Causa Raiz: no Supabase, `alter default privileges` concede EXECUTE em toda funcao nova para `anon`, `authenticated` e `service_role`. O `revoke ... from public` usado antes nao remove essa concessao direta.
* Regra Preventiva: toda funcao usa `revoke all on function ... from public, anon;` + `grant execute ... to authenticated;` (Regra R3.13). O `stub_supabase.sql` imita esses privilegios padrao para o teste pegar o erro.

### [2026-12-14] - Botoes de filtro anunciados como abas para leitores de tela
* Sintoma: filtros de posicao (Admin de Jogadores, Mercado, Liga & Mapa) usavam `aria-selected`, atributo que so vale para `role="tab"`; leitores de tela ignoravam o estado "ligado".
* Causa Raiz: o atributo foi reaproveitado so para pegar o estilo de `.aba-pixel[aria-selected="true"]`.
* Regra Preventiva: filtros e alternancias usam `aria-pressed`; o CSS estiliza `aria-selected` e `aria-pressed` juntos (Regra R5.7).

### [2026-12-14] - Lint: contexto misturado com componente e setState direto no efeito
* Sintoma: `oxlint` avisava `only-export-components` em `JogoContexto.tsx` e `set-state-in-effect` em `TelaEntrada.tsx` e `useDadosLiga.ts`. Com `--deny-warnings` a Verificacao reprova.
* Causa Raiz: o hook `useJogo` era exportado no mesmo `.tsx` do Provider (quebra o Fast Refresh) e os efeitos chamavam funcoes que gravavam estado sem conferir se a resposta ainda valia (resposta atrasada podia sobrescrever outra mais nova).
* Regra Preventiva: Regras R5.6 e R3.11 (buscar retorna dados; o efeito aplica so se `ativo`).

### [2026-12-14] - Schema dependia de uma opcao do painel do Supabase para funcionar
* Sintoma: ao criar o projeto, o Supabase mostrou a opcao "Grant API access to new tables automatically" DESMARCADA por padrao. Com ela desligada, o navegador receberia "permission denied for table ligas" e o jogo nao abriria nenhuma liga.
* Causa Raiz: o schema nao concedia permissoes de tabela; contava com o privilegio padrao antigo do Supabase (tudo liberado para `anon` e `authenticated`, protegido so pela RLS). O imitador dos testes (`stub_supabase.sql`) tambem so simulava esse modo antigo, entao os testes nao pegaram.
* Regra Preventiva: Regra R3.14 (grants explicitos e minimos por tabela; `anon` sem acesso a tabela nenhuma; UPDATE direto bloqueado ja na permissao, antes da RLS). O `rodar.sh` roda a bateria inteira nas duas posicoes da opcao. Nunca supor configuracao padrao de painel: o schema deve funcionar sozinho.

### [2026-12-14] - Vercel nao enxergava o repositorio da conta CamisaPesada
* Sintoma: na tela de importacao da Vercel o repositorio `CamisaPesada/camisa-pesada` nunca aparecia, mesmo clicando em Install; colar o endereco abria o fluxo de "clone" (que criaria um segundo repositorio).
* Causa Raiz: a conta Vercel do dono ja existia ligada a outro usuario do GitHub (o telefone so pode estar em uma conta Vercel), e a importacao so lista repositorios desse usuario.
* Regra Preventiva: Regra R4.6. Publicar pelo GitHub Actions com a Vercel CLI e um token, sem depender de qual GitHub esta ligado a conta Vercel. Nunca aceitar o fluxo de clone por URL.

### [2026-12-14] - Textos da tela ainda falavam em "19 rodadas" e "G4/Z4" para a Serie C
* Sintoma: depois da Serie C passar para 24 clubes no formato real, a criacao de liga e o lobby ainda diziam "19 rodadas / 38 rodadas + Mata-Mata G4", e a dica da aba Liga dizia "faixa verde = G4, faixa vermelha = Z4" para todas as series.
* Causa Raiz: os numeros e as regras estavam escritos a mao dentro dos textos da interface, em vez de virem das funcoes de `src/lib/divisoes.ts`.
* Regra Preventiva: nenhum texto da interface escreve quantidade de clubes, rodadas, classificados ou rebaixados de cabeca; tudo sai de `CLUBES_POR_DIVISAO`, `SERIE_C`, `rodadasPrimeiraFase`, `faixaVerde`/`faixaVermelha` e das legendas de `divisoes.ts`. Ao mudar uma regra de divisao, procurar no codigo por numeros e siglas antigos (ex.: `grep -rn "19 rodadas\|G4\|Z4" src`).

### [2026-12-14] - Elencos da Wikipedia encolhidos ou vazios na base real (Paysandu com 3 jogadores)
* Sintoma: na 1a montagem da base, Paysandu saiu com 3 jogadores (a pagina lista 36), Juventude com 9, Chapecoense com 10, Red Bull Bragantino com 17 (de 30) e Internacional com 20 (de 29); ninguem reclamou porque o montador aceitou nomes vazios e "20px" sem erro.
* Causa Raiz: o leitor das paginas de elenco tratava `{{...}}` com um nivel so. Os nomes vinham como `{{Nowrap|{{Tooltip|Vinicinho|Vinicius Mendonca Pereira}}}}` (modelos aninhados), `{{BRAb}} {{Tooltip|Jean Drosny}}` (bandeira + dica) e `Candido [[Imagem:estrela.png|20px]]` (imagem com legenda); a leitura parava no meio, o nome ficava vazio ou virava "20px" e o jogador era descartado ou saia errado.
* Regra Preventiva: os nomes passam por `alvo_e_texto`, que desmonta os modelos de dentro para fora (Tooltip vira nome + nome completo, bandeira vira nacionalidade, Nowrap vira o conteudo, imagens saem). Depois de toda coleta, comparar a quantidade de jogadores de cada clube com a anterior e com a pagina; o teste da base (`src/dados/baseReal.test.ts`) exige elenco minimo por clube e reprova nomes com restos de marcacao (`[`, `{`, `20px`).


### [2026-12-15] - Data de nascimento impossivel na base real ("1992-120-23")
* Sintoma: o teste da base reprovou um jogador da Ponte Preta com nascimento "1992-120-23".
* Causa Raiz: a propria Wikipedia tinha um erro de digitacao (`{{edad|23|120|1992}}`) e o montador confiava nas datas das paginas de elenco e da CBF sem validar; so as datas das fichas passavam por `nascimentoDoTexto`.
* Regra Preventiva: TODA data que entra na base passa por `nascimentoDoTexto` (que valida ano, mes e dia), venha de onde vier; data invalida vira "estimada" em vez de entrar errada.

### [2026-12-15] - Elencos velhos da Wikipedia em espanhol entrando como atuais (Fortaleza de 2025, Londrina de 2024)
* Sintoma: ao cruzar a base com o patch do Brasfoot, 18 clubes brasileiros tinham menos da metade dos jogadores em comum; o Fortaleza ainda trazia Pochettino, Lucero e Yago Pikachu (elenco de 2025) e a pagina do Londrina dizia "Plantilla 2024".
* Causa Raiz: a coleta aceitava qualquer pagina de elenco como atual. Muitas paginas em espanhol de clubes brasileiros nao sao atualizadas ha 1 ou 2 temporadas, e as datas escritas nelas nao sao confiaveis (o Novorizontino cita 2026 e mesmo assim esta velho). Ja o patch esta atual nos clubes grandes e velho em varios pequenos (ABC com 1 jogador em comum com as sumulas de 2026): nenhuma fonte e sempre a mais nova.
* Regra Preventiva: quando duas fontes de elenco discordam, um juiz neutro decide: as sumulas da CBF dos ultimos jogos de 2026 (`dados/coleta/conferir_escalacoes.py` -> `escalacoes_2026.json`). Vale o elenco que tiver mais jogadores que entraram em campo (`rascunhosDoClube` no montador). Nunca escolher a fonte pela data escrita na pagina.

### [2026-12-15] - Mesmo jogador em dois clubes na base real (Hulk no Fluminense e no Atletico-MG)
* Sintoma: ao conferir os atributos, Hulk aparecia no Fluminense e no Atletico-MG; ao todo 30 jogadores estavam em dois ou tres elencos (Tiquinho Soares, Lucas Mugni, Agustin Alvarez...).
* Causa Raiz: cada clube era montado sozinho, com a sua fonte. Paginas da Wikipedia desatualizadas ou que listam emprestados mantinham o jogador no clube antigo enquanto outra fonte (patch, CBF, outra pagina) ja o colocava no clube novo, e nada comparava os elencos entre si.
* Regra Preventiva: depois de montar todos os clubes, o montador aplica `repetidosParaRemover` (`src/lib/baseReal.ts`): mesma pessoa = mesma data EXATA de nascimento e mesmo artigo ou nome com nota 2+; fica no clube com mais certeza (`PRIORIDADE_NO_CLUBE`: sumula da CBF de 2026 > elenco do patch > numero de camisa > ordem do arquivo) e o relatorio lista os removidos. O teste da base (`src/dados/baseReal.test.ts`) reprova a mesma pessoa em dois clubes.

### [2026-12-15] - Craques abaixo de reservas e clubes com o elenco inteiro "titular" na base real
* Sintoma: Neymar (OVR 74) e Arrascaeta (77) ficaram abaixo de titulares comuns (85); Amazonas tinha 37 de 39 jogadores marcados como titular e Brusque 32 de 34, o que inflava esses clubes.
* Causa Raiz: o patch do Brasfoot nao tem nota individual dos jogadores daqui (as "estrelas" dele sao so 13 craques europeus) e o "Status" dele marca o time titular do autor (craque machucado na epoca fica de fora) e, em alguns arquivos, marca quase todo mundo. A regra antiga da CBF (5 titularidades) tambem passava jogadores demais.
* Regra Preventiva: titular ("destaque") dos clubes brasileiros vem das sumulas da CBF de 2026 (`dados/coleta/contar_titulares.py` -> `titulares_2026.json`, `titularesPelasSumulas`: entrou jogando em 45% dos ultimos jogos); nos outros clubes o Status do patch so vale com 9 a 14 marcados (`statusDoPatchConfiavel`). Estrelas vem de `dados/coleta/estrelas.json`, lista revisada pelo dono, e o montador reprova nome que nao exista no elenco. Depois de gerar atributos, conferir o top 15 e alguns craques conhecidos.

### [2026-12-15] - Coleta de escudos parada horas na Wikipedia (HTTP 429) e escudos nao achados
* Sintoma: a coleta baixava 1 escudo a cada 2 a 6 minutos; Palmeiras, Fluminense e Vasco saiam "SEM ESCUDO" e o Sao Paulo "FALHOU".
* Causa Raiz: a API da Wikipedia (`w/api.php`) responde HTTP 429 para robos e cada pedido esperava 4 x 90 s; miniaturas (`thumb.wikimedia.org`) nao estao liberadas na rede; a ficha do Palmeiras usa o campo `img`, a do Fluminense fica numa predefinicao propria (`{{Info/Fluminense Football Club}}`) e a ficha em espanhol do Vasco puxa o escudo do Wikidata, sem nome de arquivo.
* Regra Preventiva: coletas da Wikipedia nunca usam `w/api.php`: so `index.php?action=raw` (texto da pagina) e o arquivo original em `upload.wikimedia.org` pelo caminho do md5 do nome. Procurar o escudo nos campos `imagem|img|escudo|logo|imagen` e seguir a predefinicao `Info/...`; brasileiros primeiro na Wikipedia em portugues. Toda coleta longa grava o progresso a cada item e retoma de onde parou.

### [2026-12-15] - Teste de tela falhava as vezes: "Importar 120 atletas" virava 119
* Sintoma: o teste `fluxo-completo` esperava o botao "Importar 120 atletas para a liga" e, de vez em quando, ficava esperando ate estourar o tempo.
* Causa Raiz: com a liga nascendo com os jogadores reais (passo 5), o importador pula atletas cujo nome e posicao ja existem no banco da liga. O elenco ficticio de teste depende da seed da liga (sorteada a cada liga nova) e as vezes gera um nome igual ao de um jogador real (ex.: "Dudu" ATA): o botao passava a dizer 119.
* Regra Preventiva: teste de tela nunca fixa um numero que depende da seed sorteada da liga; le o numero mostrado na propria tela (texto do botao) e confere a conta a partir dele. Falha intermitente se investiga rodando o teste varias vezes seguidas.

### [2026-12-15] - Sede dizia "calendario de 38 rodadas da Serie C"
* Sintoma: o card Proximo Adversario mostrava 38 rodadas (ou 19) para a Serie C, que tem 1a fase de 23 rodadas no formato real.
* Causa Raiz: a tela calculava `liga.formato === 'turno_unico' ? 19 : 38` direto no componente, do tempo em que toda serie tinha 20 clubes; quando a Serie C virou formato real (24 clubes, turno unico), esse numero ficou para tras.
* Regra Preventiva: Regra R1b vale tambem para rodadas: toda tela usa `rodadasPrimeiraFase` e `formatoDivisao` de `src/lib/divisoes.ts`. O teste de tela confere o texto da Sede de um clube da Serie C.

### [2026-12-15] - Automacao do GitHub refeita porque nao atualizava o ramo antes de enviar
* Sintoma: a automacao dos escudos foi cancelada e reiniciada do zero (coleta longa jogada fora), porque o envio final seria recusado: o ramo tinha andado 3 commits enquanto ela rodava.
* Causa Raiz: o passo de envio usava so `git push`, sem buscar antes o que chegou no ramo durante a execucao; o checkout raso (`fetch-depth: 1`) nem permitiria o `rebase`. O erro so foi visto depois de a automacao ja estar rodando.
* Regra Preventiva: toda automacao que grava no repositorio faz checkout com `fetch-depth: 0` e envia com `git pull --rebase` + `git push` em ate 3 tentativas. Revisar o passo de envio ANTES do primeiro disparo; e, enquanto uma automacao longa roda, nao mexer no mesmo ramo sem necessidade.
* Regra Preventiva (2): trabalho longo que depende de site externo roda em LOTES pequenos, cada lote salvo no ramo antes do proximo, e cada execucao continua de onde a anterior parou; falha temporaria (limite de pedidos) nunca e gravada como resultado definitivo; se uma fonte bloquear, ter uma fonte alternativa oficial (ex.: escudos da CBF para os clubes brasileiros) em vez de esperar.

### [2026-12-15] - Escudos da Wikipedia: originais bloqueados, nomes ambiguos e arquivos redirecionados
* Sintoma: a coleta de escudos levava ~5 minutos por clube (HTTP 429) e trouxe escudos errados (Athletic-MG com o escudo do Athletic Bilbao; Avai "sem arquivo"; Barra-SC, Nacional-AM e Ypiranga-RS sem escudo; logo do grupo dono no Montevideo City Torque; o Maringa virou uma mancha preta).
* Causa Raiz: (1) a Wikimedia limita o download de ORIGINAIS e a geracao de miniaturas novas; so as miniaturas que as paginas ja mostram estao em cache. (2) O nome do artigo do clube levava a outro clube ou a desambiguacao. (3) O nome de arquivo escrito na ficha pode ser um redirecionamento de arquivo (o caminho pelo md5 do nome nao existe). (4) Escudo de traco fino escuro sobre transparencia some em 32x32. (5) A CBF nao responde a maquinas fora do Brasil (GitHub).
* Regra Preventiva: baixar escudos pela miniatura que a propria pagina do artigo mostra (atributo resource da imagem = nome da ficha; endereco em upload.wikimedia.org), uma tentativa por largura, sem esperas longas; manter `ARTIGO_DO_ESCUDO` e `IMAGEM_NAO_E_ESCUDO` em `coletar_escudos.py` e `FUNDO_BRANCO` em `escudos_pixel.py`; sempre conferir a folha (`escudos_pixel.py --folha`) a olho antes de aceitar escudos novos.

### [2026-12-15] - Banco recusou a checagem do escudo: "invalid repetition count"
* Sintoma: `escudo_valido` com a expressao `^[a-x.]{1024}$` derrubava o script do banco com `invalid repetition count(s)`.
* Causa Raiz: no PostgreSQL o numero dentro de `{n}` vai no maximo ate 255.
* Regra Preventiva: tamanho fixo grande se confere com `char_length(x) = N` e o conteudo com uma expressao sem contador (`^[a-x.]+$`). Toda funcao nova do banco roda em `testes/banco/rodar.sh` antes do envio.

### [2026-12-15] - Tipo da lib importado em `tipos/dominio.ts` quebrou a compilacao (TS2835)
* Sintoma: importar `MolduraId`/`PadraoEscudo` de `lib/escudo` dentro de `src/tipos/dominio.ts` deu erro TS2835 (extensao obrigatoria) na compilacao das ferramentas.
* Causa Raiz: `dominio.ts` tambem e compilado pela configuracao das ferramentas (modulos `node16`), que exige a extensao do arquivo em importacoes relativas; o resto de `src` usa o modo do Vite.
* Regra Preventiva: `src/tipos/dominio.ts` nao importa nada de `src/lib`. Dados que vem do banco usam tipos simples (string/number) la e sao conferidos na entrada por uma funcao da lib (ex.: `lerReceita` em `lib/forja.ts`).

### [2026-12-15] - Mudanca de regra combinada com o dono: retoques fora da moldura
* Sintoma: no plano da Forja foi dito ao dono que pixels pintados fora da moldura sumiriam; na hora de programar a Bancada, isso apagaria desenhos ao trocar a forma do escudo.
* Causa Raiz: os retoques ficam numa camada separada por cima do escudo montado; cortar pela moldura faria a troca de forma destruir o trabalho do usuario.
* Regra Preventiva: os retoques valem na grade 32x32 inteira e sobrevivem a troca de forma, fundo e simbolo ("Apagar meus retoques" volta ao escudo montado). Toda mudanca em relacao ao que foi combinado e avisada ao dono no relatorio do envio.

### [2026-12-15] - Aviso de "reserva parecido" brigava com o botao "Inverter as cores do titular"
* Sintoma: no Estudio de Uniformes, o botao "Inverter as cores do titular" (vermelho e branco -> branco e vermelho) sempre disparava o aviso de que o reserva estava parecido com o titular, mesmo em camisa lisa, onde as duas ficam bem diferentes em campo.
* Causa Raiz: `uniformesParecidos` tratava cores trocadas como confusao em qualquer padrao; isso so e verdade quando as 2 cores ocupam areas parecidas (listras, metade, quadriculado).
* Regra Preventiva: regra de jogo que depende do desenho leva o padrao em conta (`PADROES_MEIO_A_MEIO` em `lib/uniforme.ts`) e cada botao de atalho da Forja ganha um teste mostrando que o resultado dele nao contradiz os avisos da propria tela (`src/lib/uniforme.test.ts`).

### [2026-12-15] - Faixa diagonal subia para o ombro do boneco
* Sintoma: a faixa diagonal, que cruza o peito na camisa grande do Estudio, aparecia quase no ombro do boneco (a faixa no peito, a cruz e o degrade tambem ficavam fora do lugar ou sumiam).
* Causa Raiz: o boneco passava para `corDoPadrao` a caixa inteira do tronco (com a gola e o ombro de tras, escondido pela manga) e numeros diferentes dos da camisa grande; depois, as posicoes fracionarias quebravam a grade de pontilhado do degrade (indice de array com casas decimais).
* Regra Preventiva: camisa e boneco usam a mesma funcao `corNaCamisa` (`lib/uniforme.ts`); nos padroes de posicao fixa o boneco estica o peito VISIVEL (da linha dos ombros a barra) sobre o tronco da camisa e passa posicoes inteiras. A faixa diagonal e a excecao: de lado o peito e curto e largo e a inclinacao da camisa deitaria a faixa, entao no boneco ela vai de canto a canto do peito visivel (ombro da frente ao quadril). Todo padrao novo e conferido numa folha com a camisa e o boneco lado a lado e tem teste de posicao em `boneco.test.ts`.

### [2026-12-15] - Fanfarra da Cerimonia nao era ouvida
* Sintoma: o dono nao ouviu a fanfarra da Cerimonia de Fundacao.
* Causa Raiz: (1) a fanfarra tinha 4 notas curtas (0,4 s) em volume baixo e passava despercebida; (2) ela toca depois de esperar o banco salvar, fora do toque do usuario, e celulares so liberam o audio de um site quando ele e ligado DURANTE um toque.
* Regra Preventiva: `lib/som.ts` liga o audio no primeiro toque/tecla em qualquer lugar (com o som vazio que o iPhone exige), entao todo som disparado depois de uma espera (banco, tempo real, cronometro do leilao) ja encontra o audio liberado. Momentos de festa usam sons com duracao e volume de festa (fanfarra de ~2,5 s). Teste de som: contar osciladores criados no navegador (Playwright) com a politica de autoplay real.

### [2026-12-15] - Botao colorido desativado parecia ativo
* Sintoma: o botao vermelho "Apagar para sempre" continuava vermelho e com cara de clicavel mesmo desativado (codigo da liga ainda nao digitado).
* Causa Raiz: em `src/index.css` a regra `.botao-pixel:disabled` vinha ANTES das cores (`.botao-pixel.verde/.vermelho/.azul/.fantasma`), que tem a mesma especificidade e por isso venciam. Afetava todo botao colorido desativado do jogo.
* Regra Preventiva: estados (`:disabled`) ficam DEPOIS das variacoes de cor no CSS. Toda tela com botao que pode ficar desativado e conferida em foto com ele desativado.

### [2026-12-15] - Forja do site principal quebrou entre o SQL e o Merge
* Sintoma: depois que o dono rodou o SQL do Marco 2b no banco oficial, e antes do Merge, o ultimo passo da Forja no site principal falhava ao salvar a identidade do clube.
* Causa Raiz: o SQL novo apagou a versao de 12 parametros de `salvar_identidade_clube` e criou a de 14 (com os uniformes). O site antigo, ainda no ar, chamava a de 12, que nao existia mais. O teste de atualizacao conferia o banco, mas nao se o site da `main` continuava funcionando com o banco novo.
* Regra Preventiva: Regra R3.17. Nunca apagar ou mudar os parametros de uma RPC usada pela `main` no mesmo envio: criar uma funcao nova e remover a antiga so depois. O teste de banco confere que as funcoes chamadas pela `main` continuam existindo.

### [2026-12-16] - Vao na fachada de Sao Januario mostrava arvores do fundo
* Sintoma: no Cartao-postal de Sao Januario (Banco de Dados), aparecia um corte entre o bloco do portao e a ala direita, com arvores e grama do fundo no meio do predio.
* Causa Raiz: em `especialPostal.ts` as alas foram posicionadas pensando no meio da tela (x = 160), mas o bloco do portao usava `CENTRO` (x = 128, o centro das fachadas genericas, que deixam espaco para o anexo do CT). Duas referencias de centro na mesma fachada abriram um buraco de 32 px do lado direito.
* Regra Preventiva: cada fachada usa UMA referencia de centro (constante local) e calcula todas as pecas (bloco central, torres, alas) a partir dela, encostando uma na outra. Teste automatico: dentro da faixa da fachada, o desenho tem que ser identico em todas as regioes (o cenario do fundo nunca pode aparecer por um vao).

### [2026-12-16] - Aviso de "Vendido!" e martelo nao apareciam no ultimo leilao da rodada
* Sintoma: no teste de ponta a ponta, a Bia ganhou o leilao (caixa e elenco certos, rodada #2 aberta), mas o aviso "Vendido!" e o som do martelo nunca apareceram.
* Causa Raiz: o servidor fecha o ultimo leilao e abre a rodada seguinte na MESMA chamada (`avancar_mercado` roda a maquina de estados ate parar). A foto do Mercado (`estado_mercado`) so trazia os leiloes da rodada atual, entao a tela nunca via o leilao no estado "encerrado": ele simplesmente sumia.
* Regra Preventiva: quando o servidor avanca varios passos de uma vez, a foto que a tela recebe precisa incluir o resultado do passo que acabou (aqui: leiloes da rodada atual E da anterior, no banco e no modo local). Efeitos de "transicao" (som, aviso) comparam o que ja tinham visto com o que chegou, nunca dependem de enxergar um estado intermediario.

### [2026-12-16] - Relogio do Mercado comecava antes de todos estarem online
* Sintoma: o dono reprovou o Mercado v1: o prazo da 1a rodada comecava a correr assim que o criador abria o Mercado, entao quem entrava depois tinha menos tempo que os outros e o leilao perdia o sentido.
* Causa Raiz: `abrir_mercado` criava a rodada 1 ja em "selecao" com `termina_em` fixo. Nao existia o conceito de "todos presentes" (sem Presence) nem de pausa, e o relogio do servidor nao sabia esperar ninguem.
* Regra Preventiva: todo relogio compartilhado entre amigos comeca por um evento que inclui TODOS (Sala do Mercado: todos prontos, com contagem igual para todos), tem saida para quem sumiu (criador comeca sem quem falta depois de 1 minuto) e pode ser pausado pelo criador (ao retomar, todos os prazos andam o tempo que ficou parado). As confirmacoes usadas como "pronto" na Sala sao apagadas quando a rodada comeca, para nao virarem "alvos confirmados".

### [2026-12-16] - Completar elenco com o mais barato dava 3 goleiros e nenhum atacante
* Sintoma: no teste de banco, "Completar e encerrar o Mercado" completou os 18 de um clube com 3 goleiros e sem os minimos de ataque.
* Causa Raiz: a escolha "mais barato que cabe" olhava so o preco, sem posicao; a reserva da trava tambem contava 18 jogadores quaisquer, entao o dinheiro guardado nao bastava para as posicoes que faltavam.
* Regra Preventiva: toda escolha automatica de elenco (completar, IA, reserva da trava) segue a ordem: 1) posicoes abaixo do minimo; 2) composicao de referencia (2-4-3-3-3-3); 3) qualquer posicao. Banco (`mercado_escolher`, `mercado_reserva_clube`) e modo local (`escolherParaCompletar`, `reservaDoElenco`) usam a mesma regra, conferida por teste nos dois.

### [2026-12-16] - Aviso "voltou ao Mercado" para quem nunca tinha saido
* Sintoma: na foto da Sala, o Zeca recebeu "Bia voltou ao Mercado." quando a Bia entrou pela primeira vez.
* Causa Raiz: o aviso comparava so a lista de online anterior com a atual; quem aparecia pela primeira vez parecia alguem que voltou.
* Regra Preventiva: avisos de "voltou" so valem para quem ja tinha sido visto online antes (conjunto de ja vistos); a primeira aparicao nao gera aviso.

### [2026-12-16] - Botao "Meu time" encostava no Botao Guia no celular
* Sintoma: o teste de celular passou na maquina local, mas falhou na Verificacao do GitHub: o botao flutuante "Meu time" (canto inferior esquerdo) ficava por cima do "Ver meu Elenco" (canto inferior direito).
* Causa Raiz: dois botoes fixos na mesma linha do rodape com sobra de poucos pixels; com as fontes um pouco mais largas da maquina do GitHub (e em celulares mais estreitos que o iPhone 13) eles se encostam.
* Regra Preventiva: botoes flutuantes nunca dividem a mesma linha do rodape com o Botao Guia; ficam empilhados acima dele (`bottom-24 right-4`). O teste de celular confere que as caixas dos dois botoes nao se cruzam.

### [2026-12-16] - Texto "até qualquer" cortado nos filtros da vitrine no celular
* Sintoma: na foto do celular, as listas de faixa de OVR e preço mostravam "até qualque" e "de qualque", cortados.
* Causa Raiz: as duas listas de cada faixa dividem a linha com o rótulo numa tela de 390 px; o texto da opção vazia ("de qualquer"/"até qualquer") era maior que a metade da linha.
* Regra Preventiva: opções vazias de listas lado a lado usam textos curtos ("mín."/"máx."), e no celular as listas dividem a linha por igual (`flex-1 min-w-0`) com o rótulo de largura fixa. Toda fileira nova de filtros é conferida em foto no celular antes do envio.

### [2026-12-16] - Teste do banco da Economia falhou com "PIN incorreto para o apelido Edu"
* Sintoma: o novo `testes/banco/teste_economia.sql` parou logo no login, com "PIN incorreto para o apelido \"Edu\"".
* Causa Raiz: os arquivos de teste do banco rodam em sequencia no MESMO banco; o apelido "Edu" ja tinha sido criado por um teste anterior com outro PIN (apelidos sao unicos, sem diferenciar maiusculas).
* Regra Preventiva: cada arquivo de teste do banco usa apelidos proprios e longos, com o nome do assunto (ex.: "Edu Economia"), e siglas/codigos de liga que nao existem nos outros arquivos.

### [2026-12-16] - `git pull --rebase` achatou o commit de juncao de dois ramos
* Sintoma: depois de juntar o ramo do PR #14 no ramo da economia, o envio com `git pull --rebase` trocou o commit de juncao por uma COPIA do commit do PR #14, com outro identificador (o mesmo trabalho aparece duas vezes no historico; os arquivos ficaram identicos).
* Causa Raiz: `git pull --rebase` reaplica os commits locais um a um e descarta commits de juncao (merge).
* Regra Preventiva: depois de um merge local, enviar com `git pull --rebase=merges` (ou so `git push` quando o ramo remoto nao mudou). Nunca reescrever o historico ja enviado: se ja achatou, conferir que a arvore de arquivos e a mesma e seguir em frente (o Git junta mudancas identicas sem conflito).

### [2026-12-19] - Teste da escalacao esperava sempre a posicao natural, mas o motor estava certo
* Sintoma: o teste "escala cada um na sua posicao" falhou no 4-2-3-1: um atacante "competente" de meia rendia 61,8 na vaga de MEI contra 61,0 do meia reserva, e o motor escolheu o atacante.
* Causa Raiz: o teste assumia uma regra que o jogo nao tem (natural sempre ganha). A regra real e "quem rende mais na vaga", com a familiaridade ja descontada no rendimento.
* Regra Preventiva: testes de escolha automatica usam elencos parelhos quando querem conferir a posicao natural, e um teste separado confere o caso do improvisado que rende mais. Antes de "corrigir" o motor por causa de um teste, conferir os numeros do caso.

### [2026-12-19] - Funcoes auxiliares exportadas de arquivo .tsx da partida
* Sintoma: o oxlint (react-refresh) reclamou de `corEnergia` e `corNota` exportadas junto com componentes.
* Causa Raiz: helpers de estilo nasceram dentro de `PainelTime.tsx` e passaram a ser usados por outras telas.
* Regra Preventiva (R5.6): arquivo .tsx exporta so componentes; helpers compartilhados vao para um .ts vizinho (`src/telas/partida/estilos.ts`).

### [2026-12-19] - setState dentro de efeito na tela da partida
* Sintoma: o oxlint (`react/set-state-in-effect`) barrou dois efeitos da partida: um que marcava "precisa entregar a ordem dos batedores" e outro que montava os times quando os dados chegavam.
* Causa Raiz: estado que pode ser DERIVADO do motor (disputa sem cobrancas e ordem ainda nao entregue) e estado que so precisa ser criado UMA vez estavam sendo copiados para o React via efeito, o que tambem causa um desenho extra com o valor velho.
* Regra Preventiva: o que da para calcular do estado atual e calculado no render; o que precisa nascer uma vez com dados assincronos nasce num componente filho com `useState(() => ...)` preguicoso, montado so quando os dados existem.

### [2026-12-19] - Goleiro com a mesma cor do time visitante e selects esticados no Auxiliar
* Sintoma: nas fotos da partida, o goleiro do mandante vestia amarelo igual ao uniforme do visitante; na Prancheta, as listas do Auxiliar ocupavam a linha inteira e empurravam os textos.
* Causa Raiz: a cor do goleiro era fixa; a classe `campo-pixel` tem `width: 100%`, feita para formularios em coluna.
* Regra Preventiva: cores de goleiro (e de qualquer coisa que precise se destacar dos dois times) sao escolhidas pela maior distancia de cor para os uniformes do jogo (`coresDosGoleiros`). Listas dentro de uma frase usam `campo-pixel !w-auto`.

### [2026-12-19] - Teste de calibracao do motor estourou o tempo so na Verificacao do GitHub
* Sintoma: localmente todos os testes passaram, mas na Verificacao do PR #16 o teste "Retranca sofre menos gols e Tudo ou Nada faz e sofre mais" parou com "Test timed out in 5000ms".
* Causa Raiz: os testes de calibracao simulam centenas de partidas completas; a maquina do GitHub e mais lenta e passou do limite padrao de 5 s do vitest.
* Regra Preventiva: testes que simulam muitos jogos declaram o proprio tempo limite (`{ timeout: 60_000 }` no describe ou no it). Teste de velocidade com limite apertado so com folga para a maquina do GitHub.

### [2026-12-19] - Teste da coreografia conferia a bola depois que a proxima acao ja tinha comecado
* Sintoma: o teste "o passe chega no pe do receptor" falhava em alguns lances (bola a mais de 2,5 m do receptor) e o "defesa termina com o goleiro" acusava outro dono da bola.
* Causa Raiz: a transmissao comeca a proxima acao no mesmo quadro em que a anterior termina; quando a proxima era bola parada, dominio do rebote ou corte, a bola ja tinha saido do lugar no momento da conferencia.
* Regra Preventiva: testes de animacao conferem o fim de uma acao so quando a seguinte nao move a bola na hora (ou conferem dentro do proprio tique da acao). Nunca "corrigir" a animacao para agradar um teste que olha o quadro errado.

### [2026-12-19] - Passe chegava longe do receptor que estava correndo
* Sintoma: o passe partia na direcao de onde o receptor estava e chegava a mais de 3 m dele, porque ele continuava correndo durante o voo.
* Causa Raiz: o alvo do passe era calculado uma vez, com a posicao do receptor no inicio.
* Regra Preventiva: alvo de bola em movimento e calculado por aproximacao (onde o receptor estara quando a bola chegar, repetindo o calculo algumas vezes) e a bola corrige o destino para o pe do receptor durante o voo.

### [2026-12-19] - Replay do gol terminava um quadro diferente do lance original
* Sintoma: o teste do replay acusou 539 quadros contra 540 do lance original.
* Causa Raiz: a fotografia do campo antes do lance nao guardava o relogio da animacao (os tempos de "caido", balao e cartao sao contados nele) nem a bola que ainda estava no ar.
* Regra Preventiva: fotografia para repetir animacao guarda TODO o estado que o tique le (relogio, voo da bola, festa, arrumacao), e um teste confere quadro a quadro que a repeticao e igual ao original.

### [2026-12-19] - Noite e clima quase nao escureciam a cena 3D
* Sintoma: o jogo a noite parecia de dia: arquibancadas claras com o tom de 42% aplicado.
* Causa Raiz: `new Color(r, g, b)` do three guarda valores LINEARES; 0,42 linear sai na tela como ~0,68 (sRGB), quase sem efeito.
* Regra Preventiva: tons de luz e filtros de cor pensados "como no desenho" sao criados com `new Color().setRGB(r, g, b, SRGBColorSpace)`.

### [2026-12-19] - Arquibancada do lado da camera tapava o campo
* Sintoma: nos estadios nivel 3 a 5, metade de baixo da Transmissao TV ficava cinza (a parede de tras da arquibancada perto da camera).
* Causa Raiz: a camera de TV fica na lateral, mais baixa que o anel superior das arquibancadas desse lado.
* Regra Preventiva: na cena da transmissao, o lado da camera nao tem arquibancada (como a cabine de TV real). Toda mudanca de camera ou de estadio e conferida com capturas nos 5 niveis e nas 3 cameras (Laboratorio da Transmissao).

### [2026-12-19] - Import estatico de um valor da cena puxava o three para o pacote principal
* Sintoma: o build avisou que `cena.ts` era importado de forma dinamica e estatica ao mesmo tempo, e o three ia junto no arquivo principal.
* Causa Raiz: a tela da partida importava `NOME_CAMERA` (um valor) de `cena.ts`.
* Regra Preventiva: modulos pesados carregados com `import()` so podem ser importados como TIPO (`import type`) no resto do codigo; valores compartilhados moram num arquivo leve vizinho (`cameras.ts`).


### [2026-12-19] - Stats ao Vivo e painel Em campo adiantavam o lance
* Sintoma: no meio de um lance, o Stats ao Vivo ja contava a falta e o cartao, e o painel mostrava o amarelo, antes de a animacao chegar neles.
* Causa Raiz: as telas liam `motor.estatisticas()` e `motor.emCampo()`, que ja trazem o minuto inteiro jogado; so o placar e a narracao respeitavam a sincronia.
* Regra Preventiva: tudo o que mostra numeros do jogo ao vivo le `jogo.numeros` (fotografia de antes do lance enquanto a animacao corre). Numero novo na tela da partida passa pela mesma regra.

### [2026-12-19] - Substituicao saia pelo lado da camera, longe dos bancos
* Sintoma: na troca, o jogador andava ate a lateral de baixo da tela e o reserva surgia ali, mas os bancos ficam do outro lado do campo.
* Causa Raiz: o ponto de saida da coreografia foi escrito antes de os bancos existirem na cena, e ninguem conferiu os dois juntos.
* Regra Preventiva: pontos fixos do campo usados pela coreografia e pela cena (banco, area tecnica, placa) vem de uma funcao unica (`pontoDoBanco`) e tem teste de posicao.

### [2026-12-19] - Replay curto saia um quadro adiantado
* Sintoma: o replay que comeca no meio do minuto (uns segundos antes do chute) andava diferente do lance ao vivo (bola 0,7 m fora do caminho).
* Causa Raiz: a fotografia do marco era tirada no comeco da acao, no meio do quadro: o relogio ja tinha andado e a acao nova ganhava um tique a mais no replay.
* Regra Preventiva: o marco do replay e tirado no fim do quadro em que a acao emendada comecou (`marcoPendente`), e o teste compara o replay com o ao vivo quadro a quadro (diferenca zero).

### [2026-12-19] - Formatador de fora reescreveu um arquivo inteiro
* Sintoma: um `npx prettier --write` trocou o estilo de 600 linhas de teste (ponto e virgula, quebras).
* Causa Raiz: o projeto nao usa prettier; o npx baixou a ferramenta e aplicou o padrao dela.
* Regra Preventiva: so rodar as ferramentas que estao no `package.json` (oxlint, tsc, vitest, playwright). Se um arquivo for reformatado por engano, voltar com `git checkout` antes de seguir.

### [2026-12-19] - Times com as mesmas listras trocadas se confundiam na transmissao
* Sintoma: num amistoso, um time de listras branco e azul enfrentou outro de listras azul e branco; em campo nao dava para saber quem era quem.
* Causa Raiz: `uniformesDoJogo` so comparava a cor principal das camisas (branco x azul passava), sem a regra das cores trocadas nos padroes meio a meio que a Forja ja usava.
* Regra Preventiva: o choque de camisas usa a mesma regra da Forja (`uniformesParecidos`) alem da cor principal, com teste. Qualquer regra de "parecido" mora num lugar so e e reaproveitada.

### [2026-12-19] - Sorteio do calendario nao mudava a ordem com a seed
* Sintoma: ligas com seeds diferentes recebiam a mesma tabela de jogos.
* Causa Raiz: a chave de embaralhamento somava a seed (ou multiplicava por um numero pequeno), o que mantem a ordem das vagas igual (funcao crescente).
* Regra Preventiva: embaralhamento por chave usa multiplicacao modular com um espalhador grande (`(vaga * (1 + (seed % P) * 48271 % P) + 7919) % P`, P primo), igual no TS e no SQL, com teste de que seeds diferentes mudam a ordem e valores conferidos nas duas linguagens.

### [2026-12-19] - Fechar o Mercado quebrava em liga com divisao incompleta
* Sintoma: o teste do Mercado (liga montada so com a Serie C) falhou com "A Serie A precisa de um numero par de clubes" ao fechar o Mercado.
* Causa Raiz: o calendario novo era gerado para todas as divisoes e a funcao exigia numero par de clubes em cada uma.
* Regra Preventiva: rotina chamada por uma funcao que ja existe (o fechamento do Mercado) nao pode criar um erro novo para dados que antes eram validos: divisao incompleta ou impar fica sem jogos (no TS e no SQL) e ha teste para isso.

### [2026-12-19] - Teste de banco reaproveitou ids de usuarios de outro teste
* Sintoma: `teste_temporada.sql` falhou com chave duplicada em `auth.users` ao rodar depois de `teste_mercado.sql`.
* Causa Raiz: os dois testes criavam usuarios com os mesmos ids fixos.
* Regra Preventiva: cada arquivo de teste do banco usa uma faixa propria de ids (`...0071` em diante na temporada); antes de criar um id fixo, procurar com grep se ele ja existe em `testes/banco`.

### [2026-12-19] - Teste de banco lia tabela sem policy como usuario logado
* Sintoma: "permission denied for table financas_rodadas" no meio do teste da temporada.
* Causa Raiz: o teste conferia tabelas internas (sem policy de leitura, de proposito) com `set role authenticated` ainda ativo.
* Regra Preventiva: conferencias de tabelas internas ficam entre `reset role` e `set role authenticated`; o que o navegador le de verdade continua testado como `authenticated`.

### [2026-12-19] - Botao Guia mandava para o Mercado no dia do jogo
* Sintoma: com o campeonato rolando e o elenco abaixo de 18, o Botao Guia dizia "Ir para o Mercado" em vez de "Jogar Rodada".
* Causa Raiz: a regra do elenco minimo vinha antes da regra da rodada na lista de prioridades.
* Regra Preventiva: no Botao Guia, a acao com prazo (jogo da rodada atual) vem antes das pendencias sem prazo; teste de tela confere o texto do botao no dia do jogo.


### [2026-12-19] - Placar do teste negativo com deslocamento de bits no hash
* Sintoma: o teste da temporada local falhou com "Resultado inválido" logo na primeira rodada.
* Causa Raiz: o placar inventado usava `(h >> 3) % 3` sobre um hash de 32 bits sem sinal; `>>` trata o numero como inteiro com sinal e devolveu gols negativos.
* Regra Preventiva: com hash `uint32` (hashSeed), deslocar sempre com `>>>` (sem sinal) e conferir o intervalo do valor antes de usar.

### [2026-12-19] - Tabela temporaria do teste nao vira linha de outra tabela
* Sintoma: "cannot cast type jf to partidas" no teste de banco do fim de temporada.
* Causa Raiz: a tabela temporaria `jf` tinha as colunas de `partidas` e mais duas (siglas); o PostgreSQL nao converte uma linha de tipo diferente.
* Regra Preventiva: para chamar uma funcao que recebe `public.partidas`, buscar a linha na propria tabela (`select v from public.partidas v join jf ...`), nunca converter linha de tabela auxiliar.

### [2026-12-19] - Chaveamento espremido na coluna lateral
* Sintoma: na aba Liga & Mapa o selo "PASSOU" cobria a sigla do clube e "Rodadas 39 e 40" quebrava em 3 linhas.
* Causa Raiz: o chaveamento usava 3 colunas lado a lado (semis, seta, final) dentro da coluna lateral de 380 px.
* Regra Preventiva: componente da coluna lateral e desenhado em pilha (uma coluna) e conferido em captura de tela de computador e celular antes do PR; marca de vencedor e um icone pequeno, nunca um selo de texto dentro da linha.

### [2026-12-19] - Penalti da disputa chutado para o meio de campo e com o lado espelhado
* Sintoma: no treino de penaltis o batedor chutava "para tras", rumo ao meio de campo, e a bola ia para o lado contrario ao escolhido; o goleiro pulava para qualquer lado.
* Causa Raiz: a coreografia do chute usava o gol atacado pelo time (`golAtacado(l)` e `sentido(l)`), mas na disputa todas as cobrancas vao no mesmo gol (x = 105); o lado do mergulho do goleiro nao estava no roteiro do motor.
* Regra Preventiva: em lance de bola parada com gol fixo (disputa de penaltis), a coreografia le o gol do estado da disputa, nunca do lado do time; tudo o que o tecnico escolhe (zona do batedor e do goleiro) vai no roteiro (`mergulhoX`) e um teste confere lado da bola e do goleiro contra a escolha.

### [2026-12-19] - Camera da cobranca voltava para a lateral antes da revelacao
* Sintoma: logo depois do chute a camera saltava para a transmissao lateral e o resultado do penalti aparecia sem a bola na rede.
* Causa Raiz: a vista "atras do batedor" dependia da arrumacao 'penalti', que acaba no instante do chute; a primeira versao guardava a vista dentro de `quadro()`, que nem sempre e chamado a cada passo.
* Regra Preventiva: estado que precisa durar alem do evento que o criou (vista do penalti por 2,8 s) e guardado em `atualizar()`, que roda todo passo; `quadro()` so le.

### [2026-12-19] - Rodada com dois tecnicos comecava em horarios diferentes
* Sintoma: com varios amigos, cada um jogava a rodada quando abria o jogo; quem chegava depois via a rodada fechar sem ter jogado.
* Causa Raiz: `registrar_partida` so conferia se o jogo era da rodada atual; nao havia hora de inicio comum.
* Regra Preventiva: Sala da Rodada (`rodadas_sala`, `rodada_prontos`): o banco so aceita o jogo depois da hora marcada (todos prontos, ou o criador sem quem falta apos 1 minuto); estado novo de liga vai em tabela nova (a view `ligas_resumo` usa `l.*` e quebraria com coluna nova em `ligas`).

### [2026-12-19] - Aviso novo em tela cheia trava os testes de tela antigos
* Sintoma: as boas-vindas da liga (modal) ficariam na frente dos cliques da Forja em todos os testes de tela.
* Causa Raiz: modal que aparece uma vez por liga aparece em todo teste novo (navegador limpo).
* Regra Preventiva: aviso de primeira vez ganha um `addLocatorHandler` no ajudante `entrar` (fecha sozinho quando bloqueia um clique) e um teste proprio que confere o texto e o botao de fechar.

### [2026-12-19] - Texto da Gazeta com ponto dobrado
* Sintoma: "Visual F.C.. Gols de ..." na materia do jogo.
* Causa Raiz: o placar termina com o nome do clube, que pode acabar em ponto ("F.C."), e o texto colocava outro ponto depois.
* Regra Preventiva: frase montada a partir de nomes fecha com `ponto()` (so poe o ponto final se a frase ainda nao acabou em pontuacao).

### [2026-12-19] - Selo da marca roubou o seletor do codigo da liga nos testes
* Sintoma: os testes de ponta a ponta leram "CAMISA PESADA" no lugar do codigo da liga e os amigos nao conseguiram entrar (fluxo-completo, mercado e sair-da-liga).
* Causa Raiz: os testes achavam o codigo pelo primeiro `header button span.titulo-pixel`; o selo novo da marca (`MarcaJogo`) tambem e um botao no cabecalho com um `span.titulo-pixel`, e veio antes. Alem disso, o fechador automatico do aviso de boas-vindas (`addLocatorHandler`) fechava o aviso antes do teste que confere o texto dele.
* Regra Preventiva: elemento novo de cabecalho nao repete a estrutura que um teste usa para achar outro (o selo usa `strong`); prefira seletores por papel e nome acessivel. Teste que confere um aviso desliga o fechador automatico (`entrar(..., { fecharBoasVindas: false })`).

### [2026-12-19] - Commit gravado com erro de tipos no teste novo
* Sintoma: `npx tsc -b` reprovou o teste novo da sincronia (zona de penalti inventada e `private` no construtor, proibido pelo `erasableSyntaxOnly`), mas o commit saiu mesmo assim.
* Causa Raiz: a conferencia e o `git commit` estavam no mesmo comando separados por `;` (o commit roda mesmo com a conferencia falhando); o teste usava um valor de zona escrito de cabeca e "propriedades de parametro" no construtor da classe.
* Regra Preventiva: conferencia e commit sempre ligados por `&&` (o commit so roda com tudo verde); valores de tipos uniao (zonas, posturas) vem do tipo do motor, nunca de cabeca; classes declaram os campos e atribuem no construtor (sem `private x` nos parametros, Regra R5.2).

### [2026-12-19] - Falta sem adversario por perto e bote atravessando o campo
* Sintoma: na transmissao o jogador caia "sofrendo falta" com o rival mais perto a ate 21 m, e no bote o marcador percorria 20 a 39 m num piscar (saltos de mais de 1 m por quadro em 877 quadros de 3 jogos); a bola de reposicao rolava sozinha ate 20 m.
* Causa Raiz: o motor escolhe quem comete a falta/da o bote pela forca, sem saber onde o boneco esta; a coreografia derrubava a vitima depois de 0,6 s mesmo sem contato e acelerava o marcador o quanto fosse preciso para chegar em ate 1,1 s.
* Regra Preventiva: lance de contato (bote, falta, corte) so acontece com o contato: quem o motor escolheu ja comeca a encostar no adversario nas acoes anteriores (`encostarParaOProximoLance`), corre na velocidade de gente (`BOTE`) e o lance espera a chegada. Um teste mede em jogos inteiros a distancia na queda e os saltos no bote. Nunca resolver distancia com velocidade multiplicada sem limite.

### [2026-12-19] - Goleiro batedor chutava do outro lado do campo
* Sintoma: na disputa de penaltis, quando o goleiro era o batedor, ele vinha do proprio gol (do outro lado do campo) e a cobranca saia com ele longe da bola; o batedor tambem nao corria para a bola e o goleiro errado entrava no gol logo depois do chute.
* Causa Raiz: a disputa comecava com cada um onde estava no jogo (o goleiro no proprio gol); a bola parada do penalti usava o ponto aproximado do motor (nao a marca da cal); depois do chute a coreografia ja trocava os goleiros.
* Regra Preventiva: ao comecar a disputa todos vao para o meio-campo de uma vez (corte de TV); a cobranca usa a marca da cal da coreografia, o batedor espera a uns passos e corre ate a bola (`CORRIDA_PENALTI`), e quem defendeu fica no gol ate o proximo duelo. Teste com o goleiro como 1o batedor.

### [2026-12-19] - Teste de tela contava trocas sem a nova troca do Campinho
* Sintoma: o teste da partida esperava "Trocas restantes: 4" no vestiario e encontrou 3.
* Causa Raiz: o passo novo da Prancheta ao vivo (arrastar um reserva no Campinho e confirmar) ja gasta uma substituicao antes do intervalo.
* Regra Preventiva: ao acrescentar um passo num teste de tela longo, procurar adiante no mesmo teste os contadores que ele muda (trocas, cargas, paradas) e ajustar com um comentario dizendo de onde veio a diferenca.

### [2026-12-19] - Pre-jogo secreto e o relogio do navegador adiantado
* Sintoma: (prevenido antes de acontecer) no classico ao vivo, cada navegador monta os times com os preparos (viagem, ritual, coletiva) dos dois lados; se um deles perguntasse ao banco um instante antes da hora marcada, receberia o preparo do rival escondido e montaria um jogo diferente do outro (placares diferentes nas duas telas).
* Causa Raiz: a Sala da Rodada libera a tela pelo relogio do navegador, mas `preparos_do_jogo` so revela o lado do rival pela hora do banco (`rodada_comecou`). Relogios diferentes por alguns segundos bastam para os dois lados verem coisas diferentes.
* Regra Preventiva: tudo que entra no motor do jogo sincronizado precisa ser IGUAL nos dois navegadores. Dado secreto ate o apito so e usado quando o banco diz `aberto: true`; antes disso a tela espera e pergunta de novo (`useExtrasDoPreJogo`, 10 tentativas de 1,5 s) e, se nao abrir, mostra erro com "Tentar de novo" em vez de montar o jogo pela metade.

### [2026-12-19] - Leilao da Divida aberto na virada: a IA podia pegar o jogador do leilao
* Sintoma: (achado na revisao, antes de chegar ao jogo) um jogador que foi ao Leilao da Divida na ultima rodada ficava sem clube ate a 1a rodada da temporada seguinte; na virada a IA completa os elencos com os livres e podia leva-lo, e depois o leilao ainda entregava o mesmo jogador ao lider. Alem disso, entre as temporadas ninguem conseguia dar lance (so valia com a temporada em andamento).
* Causa Raiz: o leilao so fechava dentro de `processar_financas_rodada` (rodada seguinte), e a virada nao olhava os leiloes abertos; o lance exigia status 'temporada' ou 'mata_mata'.
* Regra Preventiva: todo estado "pendente" que prende um jogador livre (leilao, proposta, reserva) precisa fechar ANTES de qualquer rotina que distribui livres (fim do Mercado, virada). O fechamento do leilao virou uma funcao so (`leiloes_divida_fechar`, `fecharLeiloesDividaLocal`) chamada nos dois pontos; o lance vale tambem entre as temporadas, quando o Mercado Aberto esta aberto.

### [2026-12-19] - Lado de campo confundido com o pe preferido
* Sintoma: (corrigido pelo dono antes de subir) o pedido era mostrar o lado em que o jogador joga (E, D ou E/D) e a primeira versao usava o pe preferido; um destro que joga de ponta-esquerda apareceria como D.
* Causa Raiz: o dado mais facil de achar (o pe, ja na base) foi tratado como se fosse o dado pedido (o lado de campo); os dois andam juntos com frequencia, mas nao sao a mesma coisa.
* Regra Preventiva: dado de jogador real so vem de fonte que diz exatamente aquilo ("lateral-esquerdo", "extremo derecho", codigo LE). Quando nao ha fonte e for preciso um palpite, ele aparece marcado como estimado na tela (selo tracejado e dica), nunca igual ao dado real. Ao ler texto da fonte, palavras do pe (canhoto, zurdo, pie izquierdo, perna direita) nao contam como lado (`src/lib/ladoNatural.ts`, testes em `ladoNatural.test.ts`).

### [2026-12-20] - Exportacao da Wikipedia em ingles devolvia pagina vazia
* Sintoma: a coleta do lado de campo em ingles lia 0 artigos; a pagina pedida voltava sem o XML do artigo.
* Causa Raiz: o script usava o nome portugues da pagina especial ("Especial:Exportar"), que so existe na Wikipedia em portugues; a em ingles responde por "Special:Export".
* Regra Preventiva: pagina especial da Wikipedia sempre pelo nome canonico em ingles ("Special:Export"), que funciona em todos os idiomas. Coleta nova roda primeiro num lote pequeno (`--so-ingles` com poucos titulos) e confere a contagem antes da coleta inteira.

### [2026-12-20] - Decisoes de arquitetura dos Eventos Especiais da Partida
* Sintoma: (decisao de projeto, pedida pelo dono) quatro eventos raros (Festa da Torcida, Churrasco, Apagao, Cachorro Caramelo) com sub-eventos, efeitos no motor, decisoes do tecnico e visual proprio, sem quebrar o determinismo nem a sincronia do jogo amigo x amigo.
* Causa Raiz: cada evento solto com o proprio sorteio deixaria cair 2 eventos no mesmo jogo, mudaria os resultados de jogos sem evento (o sorteio consumiria numeros do RNG do motor) e espalharia o visual por varios arquivos.
* Regra Preventiva:
  * Sorteio unico ponderado (`sortearEventoEspecial` em `src/lib/motor/eventosEspeciais.ts`): no maximo 1 evento por jogo; os sub-eventos (sinalizadores, Bubassauro, intoxicacao, Romario, bencao) so existem dentro do pai, num RNG separado.
  * RNGs com rotulo proprio (`hashSeed(seed, 'evento_especial')`, `'sub'`, `'motor'`): jogo sem evento fica IDENTICO ao de antes (teste em `eventosEspeciais.test.ts`).
  * Decisao de pre-jogo (festa, churrasco) e mais um preparo secreto (`preparo_evento`, colunas `evento`/`evento_aceito` em `partida_preparos`): entra nos dois navegadores por `aplicarPreJogo`, igual aos rituais; o custo da festa sai em `pre_jogo_custos`.
  * Decisao ao vivo (apagao) e um comando do motor (`{tipo: 'apagao'}`) com pendencia, como o duelo de penalti: entra em `COMANDOS_AO_VIVO` e na lista do `ao_vivo_sincronizar`; sem resposta em 10 s vale "esfriar".
  * Paradas sem bola (cachorro, apagao, festa) sao uma acao de roteiro propria (`{a: 'pausa'}`), para a transmissao esperar sem inventar lance.
  * Todo o visual fica numa camada unica por cima da cena (`src/lib/transmissao/camadaEspecial.ts`, a MatchOverlayLayer): fumaca, escuro, cachorro e Bubassauro, ligada pelo estado `especial` do motor e revelada so quando o lance chega na tela; a mesma camada desenha no campo 2D de reserva. O Stats ao Vivo fica escondido durante a fumaca ("Visibilidade prejudicada pela fumaca") e o radar some na fumaca e no apagao.
  * "Humano" para os eventos e clube com dono (`donoId`), nunca o modo de controle da tela: o jogo assistido pela Prancheta sorteia igual ao jogo ao vivo.

### [2026-12-20] - Funcao nova do banco sem o revoke para visitante sem login
* Sintoma: o teste de banco "visitante sem login nao chama preparo_evento" falhou: a chamada como `anon` entrou na funcao (respondeu "Partida nao encontrada" em vez de "permission denied").
* Causa Raiz: no Postgres toda funcao nova nasce executavel por `public`; o `grant ... to authenticated` sozinho nao tira esse acesso. Faltou a linha `revoke all ... from public, anon` que as outras funcoes do pre-jogo tem.
* Regra Preventiva: toda funcao nova do schema ganha SEMPRE o par `revoke all on function ... from public, anon;` + `grant execute ... to authenticated;`, e o teste de banco da bateria confere `permission denied` para `anon`.

### [2026-12-20] - Fumaca e apagao nao apareciam com o jogo parado
* Sintoma: no Laboratorio da Transmissao, com o jogo pausado, o radar sumia (o efeito estava valendo) mas a fumaca, o escuro e o Bubassauro nao apareciam na cena.
* Causa Raiz: a camada dos eventos acende os efeitos aos poucos pelo `dt` que a transmissao manda; com o jogo pausado ou um aviso aberto (`congelado`), o `dt` e 0 e o efeito nunca passava de opacidade 0. O mesmo aconteceria enquanto o tecnico decide o apagao, justo quando o campo precisa estar escuro.
* Regra Preventiva: efeito visual que nao faz parte do lance (fumaca, escuro, fade de personagem) anda no relogio real (`performance.now()`, `relogio` em `CamadaEspecial`); so o que se mexe junto com os jogadores (o cachorro) anda no tempo do jogo. Teste em `camadaEspecial.test.ts` com `dt = 0`.

### [2026-12-20] - Caramelo correndo com o jogo rolando
* Sintoma: (achado pelo dono na Previa) o cachorro caramelo ficava correndo pelo campo junto com os jogadores enquanto a bola era tocada sem ninguem perto; o certo e o jogo parar, o cachorro aparecer, sair e o jogo voltar.
* Causa Raiz: o cachorro era desenhado por um estado de "caramelo em campo" valendo por 5 minutos de jogo, enquanto o motor so gravava paradas curtas a cada minuto; a camada puxava os jogadores para perto do cachorro em qualquer quadro, inclusive nos lances. No Laboratorio o visual era forcado com o jogo rodando. Alem disso a narracao vinha gravada depois da parada (aparecia so quando o show acabava) e o passeio do cachorro chegava a 45 m/s (a camera nao acompanhava).
* Regra Preventiva: visual de evento que PARA o jogo e amarrado a propria acao de parada do roteiro (`QuadroTransmissao.especial` com o progresso da `pausa`), nunca a um estado que dura minutos: fora da parada ele nao existe. Narracao de evento e gravada ANTES da acao que ela anuncia. Movimento desenhado tem velocidade de gente/bicho conferida em teste (`camadaEspecial.test.ts`, no maximo 14 m/s). O Laboratorio pausa o jogo para mostrar o caramelo, igual ao jogo de verdade.

### [2026-12-20] - Poca do xixi na trave antes do cachorro chegar
* Sintoma: (achado pelo dono na Previa) com a Bencao do Caramelo, a poca amarela ja estava ao lado da trave quando o cachorro ainda entrava pela lateral; tambem nao havia titulo na tela avisando da Bencao e a narracao dos eventos era curta, sem dizer o efeito no jogo.
* Causa Raiz: a poca era desenhada sempre que a Bencao valia (`bencaoValendo`), sem olhar o momento do show; e a Bencao era narrada (e revelada) no comeco da parada, junto com a entrada do cachorro, porque o motor gravava a narracao antes de uma parada unica de 12 s.
* Regra Preventiva: marca deixada por um personagem (poca, pegada, objeto) nasce do momento do show em que ele a deixa (`tamanhoPoca` cresce entre `chegaNaTrave` e `fimDoXixi`) e so depois vira estado permanente. Momento que acontece NO MEIO de uma parada divide a parada em trechos (`pausa` com `de`/`ate`) e a narracao dele e gravada entre os trechos, para aparecer na hora certa. Todo momento especial tem narracao com a cena e o efeito em numeros e um titulo na tela (`tituloDoEvento`, teste cobre todos os `MomentoEspecial`).

### [2026-12-20] - Atributos e escolhas que o motor nao lia (ou quase nao pesavam)
* Sintoma: a auditoria por simulacao (milhares de jogos por cenario) mostrou que Raca, Decisao Tatica, Jogo com os Pes e Reposicao com as Maos entravam no OVR e no preco, mas +20 neles nao mudava nada em campo; o "esfriar" do apagao tirava so bonus que quase nunca existiam; os counters escritos na Prancheta (Contra-ataque x Linha Alta, Jogo Direto x Pressao Alta) mexiam menos de 0,05 ponto por jogo; a Retranca era a melhor escolha em quase todo jogo.
* Causa Raiz: o motor foi escrito por composicoes de atributos (construir, pressionar, bloquear...) e ninguem conferia se cada atributo e cada escolha aparecia em alguma composicao; os counters eram bonus espalhados em um passo so de uma jogada longa, que se diluiam; a defesa da postura valia inteira no ultimo terco e o ataque so pela metade.
* Regra Preventiva:
  * Todo atributo novo ou escolha nova precisa de um cenario na simulacao que prove o efeito na direcao certa (ex.: `confronto.test.ts` para o duelo tatico).
  * Counters ficam numa tabela unica (`REGRAS_CONFRONTO`) somada em TODOS os duelos do ataque, e a tela le a mesma tabela (`lerConfronto`): numero e texto nunca se separam.
  * Medir com elencos variados (siglas diferentes): com um par fixo de elencos o resultado mede o elenco, nao a tatica.
  * Bonus de ataque e de defesa da mesma escolha entram com o mesmo peso no mesmo duelo (simetria), senao uma postura domina.
  * A IA so reage ao duelo tatico quando esta perdendo o confronto: com os dois planos iguais ela "inventava" um counter e mudava jogos de IA x IA e a calibracao.

### [2026-12-20] - Bonus prometido no contrato que nunca existiu (Estrategista) e selos "Em breve" vencidos
* Sintoma: o contrato do Estrategista prometia "entrosamento da tatica 2x mais rapido", mas o entrosamento do clube era um numero fixo no banco (30) que nenhuma rodada mudava; os contratos do Negociador e do Paizao seguiam com "Em breve" mesmo com o bonus ja valendo.
* Causa Raiz: o texto do bonus (`INFO_ARQUETIPO`) foi escrito antes do sistema que ele descrevia e ninguem conferiu quando o sistema chegou (ou deixou de chegar); `jaVale` era trocado a mao.
* Regra Preventiva: todo bonus escrito na tela le o numero da mesma constante que o motor usa (o treino do Estrategista usa `BONUS_ARQUETIPO.ritmoEntrosamento` em `treinarNaRodada`) e tem teste que mede o efeito; ao terminar um marco, conferir os textos "Em breve" e as promessas dos contratos.


### [2026-12-20] - Testes de simulacao estourando 5 s so no GitHub
* Sintoma: a Verificacao do GitHub falhou com "Test timed out in 5000ms" em testes de 300 jogos que passavam na maquina local.
* Causa Raiz: o prazo padrao do Vitest e 5 s; a maquina do GitHub e mais lenta e o motor ficou ~10% mais pesado com a leitura do rival (neblina) calculada a cada minuto.
* Regra Preventiva: `testTimeout` de 60 s no `vitest.config.ts` para os testes de simulacao; calculo feito a cada minuto do motor sai cedo quando nao ha nada a mudar (a leitura do rival para quando todas as pecas ja foram lidas); medir a velocidade do motor (ms por jogo) antes e depois de mexer no laco do minuto.

### [2026-12-20] - Cachorro Caramelo pausava o jogo de verdade
* Sintoma: no Laboratorio da Transmissao, escolher "Caramelo" ou "Caramelo + Bencao" apertava o botao Pausar; no jogo, o relogio ficava congelado 12 s no minuto da invasao e depois pulava 5 minutos vazios. O dono pediu que parasse so a troca de bola, nunca o jogo (no usuario x usuario ninguem pode pausar).
* Causa Raiz: o show do cachorro foi gravado como uma unica parada no minuto da invasao, e o Laboratorio (so visual) pausava o motor para esconder que os jogadores continuavam tocando a bola por baixo do cachorro.
* Regra Preventiva: evento que "para a bola" nunca para o relogio: a animacao e dividida em trechos, 1 por minuto de jogo (`trechoDoCaramelo` em `partida.ts`). O Laboratorio nunca muda a velocidade do jogo; evento que mexe na jogada e conferido num jogo novo com o evento de verdade, e nao por cima de um jogo que segue normal.

### [2026-12-20] - Caramelo sorteado que nunca entrava em campo
* Sintoma: o teste de tela do Caramelo falhava de vez em quando; medindo, em ~1 de cada 4 jogos com o evento sorteado o cachorro nunca aparecia.
* Causa Raiz: o gatilho ficava depois do sorteio do contra-ataque (`rng.chance` de 4% a 60%); contra time que quase nao contra-ataca, a condicao nunca era satisfeita.
* Regra Preventiva: evento sorteado precisa de gatilho que acontece em todo jogo (aqui, a bola roubada pelo rival, antes do sorteio do contra-ataque) e de teste que confere, em elencos fortes e fracos, que ele sempre entra.

### [2026-12-20] - Caramelo entrava pelo meio do campo e "pulava" para a trave da Bencao
* Sintoma: com a Bencao, o cachorro aparecia no meio do campo e se teletransportava para o gol.
* Causa Raiz: ao espalhar o show pelos minutos, a Bencao passou a valer so quando ele chegava na trave; ate la a transmissao desenhava o caminho sem Bencao (entrada pelo meio) e trocava de caminho no meio do show.
* Regra Preventiva: o que muda o caminho de uma animacao precisa ser conhecido no primeiro quadro dela. Teste que roda motor + transmissao juntos e mede a distancia entre quadros seguidos (`camadaEspecial.test.ts`).

### [2026-12-20] - Escanteio sem a bola sair pela linha de fundo
* Sintoma: o goleiro segurava a bola (ou o zagueiro afastava para o meio) e logo depois era marcado escanteio, com a bola surgindo no canto.
* Causa Raiz: o motor marcava certo (defesa, bloqueio ou corte que desviam para fora), mas a transmissao desenhava a defesa, o bloqueio e o corte sem saber que o lance virava escanteio.
* Regra Preventiva: a acao que antecede uma bola parada olha a proxima acao do roteiro (`saidaParaEscanteio`) e leva a bola para fora antes da reposicao; teste confere que antes de todo escanteio a bola cruza a linha de fundo. Tempo de espera que depende da posicao dos jogadores e medido no 1o quadro da acao (igual no replay e ao vivo).

### [2026-12-21] - Janelas abriam translucidas, mostrando a pagina de fundo
* Sintoma: as vezes a Ficha do jogador e a janela Criar Nova Liga apareciam meio transparentes, com os cards e textos da pagina vistos atraves delas.
* Causa Raiz: a animacao `entrar-pixel` das janelas (Modal) ia de opacity 0 a 1 em 4 degraus; qualquer atraso na animacao (pagina pesada, captura de tela, aba sem foco) deixava a janela parada num degrau transparente.
* Regra Preventiva: janela e painel de leitura nunca animam a transparencia; entram so com movimento (`entrar-pixel` sobe 16 px ja solida). Fade fica para avisos que precisam ficar escondidos ate a hora (`aparecer-pixel`, usada pelo `aparecer-devagar`).

### [2026-12-21] - Teste de tela quebrou com as formas "sem faixa"
* Sintoma: a Verificacao falhou no fluxo completo: o botao "Português" virou 2 botoes ("Português" e "Português sem faixa").
* Causa Raiz: `getByRole('button', { name })` casa por pedaco do nome; a forma nova "X sem faixa" contem o nome da forma antiga.
* Regra Preventiva: em listas onde um nome pode conter outro, o teste usa `exact: true`; mudou rotulo de lista, roda os testes de tela antes do push.


### [2026-12-21] - Auditoria de equilibrio simulou clubes sem tecnico
* Sintoma: a auditoria concluiu que subir para a Serie A era quase impossivel; o dono questionou ("as habilidades dos usuarios nao influenciam?") e a conta refeita mostrou o contrario.
* Causa Raiz: a simulacao da carreira usou o clube do usuario como um clube da IA (plano padrao, sem counter, sem treino, moral media), ignorando o que o tecnico faz; um tecnico bom vale ~+6 de forca.
* Regra Preventiva: medir equilibrio sempre com faixas de tecnico (passivo, medio, bom) e travar as faixas em teste (`src/lib/equilibrio.test.ts`); conclusao sobre dificuldade so depois de medir o peso das escolhas.

### [2026-12-21] - Teste do mercado no banco quebrou com o orcamento novo
* Sintoma: `teste_mercado.sql` falhou na trava anti-falencia depois que o orcamento padrao foi para $ 63M.
* Causa Raiz: o teste montava compras contando com o caixa de $ 70M do padrao antigo, sem declarar esse valor.
* Regra Preventiva: teste que depende de um valor de caixa cria a liga com `orcamento_inicial` explicito; mudou um padrao de economia, procurar o valor antigo em `testes/banco` e `testes/e2e`.

### [2026-12-21] - CASE dentro de IF no plpgsql deu erro de sintaxe
* Sintoma: o `supabase_schema.sql` nao aplicava: "syntax error at or near" numa linha `if x <> case when ... end then`.
* Causa Raiz: no plpgsql o `then` do CASE confunde o parser do IF quando a expressao CASE nao esta entre parenteses.
* Regra Preventiva: dentro de `if ... then`, todo CASE vai entre parenteses: `if x <> (case when ... end) then`.

### [2026-12-21] - Vaga 21 da Serie A barrada pela constraint em vez da regra da copa
* Sintoma: a copa de 32 clubes nao conseguia criar as vagas 21 a 32 da "divisao" A; o teste de regras esperava `clubes_vaga_valida`.
* Causa Raiz: o limite de 20 vagas na Serie A era uma constraint fixa da tabela, que nao sabe o modo da liga.
* Regra Preventiva: limite que depende da configuracao da liga fica na politica RLS (com uma funcao security definer como `liga_eh_copa`), e a constraint guarda so o limite maximo possivel.

### [2026-12-21] - "Resultado invalido" ao registrar placar em teste de banco
* Sintoma: `registrar_partida` recusava o placar montado no teste da copa.
* Causa Raiz: o array `gols` precisa ter exatamente um item por gol do placar; o teste mandava o placar sem os gols.
* Regra Preventiva: placar de teste sempre montado pelo mesmo construtor de gols do `placar_fim` (um gol por item, do clube certo).

### [2026-12-21] - Testes e2e quebrariam com o "Criar Nova Liga" em passos
* Sintoma: todos os testes que criavam liga clicavam em "Criar Liga" direto, que deixou de existir no passo 1 (escolha do modo).
* Causa Raiz: o fluxo de criacao ganhou um passo novo e cada teste repetia os cliques na mao.
* Regra Preventiva: fluxo repetido nos testes vira ajudante (`abrirCriarLiga` em `testes/e2e/ajudantes.ts`); mudou a tela, muda so o ajudante.

### [2026-12-22] - Teste do fim de temporada falhou sozinho na Verificacao
* Sintoma: `teste_fim_temporada.sql` (e `teste_copa.sql`, "Empate no mata-mata tem penaltis" sem nenhum empate) deu "FALHOU: O roteiro do teste tem pelo menos uma disputa de penaltis" num PR que nao mexia no banco; no PR anterior tinha passado.
* Causa Raiz: o placar de teste decidia se a volta empatava pelo hash do id da partida, que e um uuid sorteado a cada execucao; as vezes nenhuma volta (ou nenhum jogo do mata-mata da copa) empatava, e `bool_and` de zero linhas da NULL.
* Regra Preventiva: roteiro de teste nunca depende de id sorteado (uuid, random, now); o que precisa acontecer no teste e escolhido por dados fixos (rodada, divisao, sigla).

### [2026-12-22] - Regra escrita na constituicao, mas nunca construida (tracos em 3 jogos)
* Sintoma: o dono perguntou por que todo jogador aparecia com "Traços: ???"; a constituicao prometia que cada tecnico descobre os tracos dos proprios jogadores em 3 jogos, mas so o Olheiro via traco (e so na vitrine do Mercado); nenhum jogo era contado (`jogos_temporada` existia e nunca era somado).
* Causa Raiz: a regra entrou no texto do arquetipo Olheiro e a construcao cobriu so o lado do Olheiro; nenhum teste conferia o lado de quem nao e Olheiro.
* Regra Preventiva: toda regra da constituicao com "os outros..." ou "depois de N..." ganha teste dos dois lados (quem tem e quem nao tem o bonus); ao construir um bonus, procurar no CLAUDE.md a frase inteira e construir tudo o que ela promete.


### [2026-12-22] - Regras da constituicao sem efeito no jogo (revisao geral)
* Sintoma: Manto Sagrado, Pressao da Arquibancada, o -2 do Copeiro contra a zona, a evolucao dos jovens pelos minutos, a manchete da contratacao cara, o Mapa do Brasil da aba Liga & Mapa, as contas do Pos-jogo e o publico no placar estavam escritos no CLAUDE.md, mas o jogo nunca fazia nada disso (colunas no banco sem ninguem escrevendo, `naZonaDeRebaixamento` sempre falso, `jogos_temporada` sempre 0).
* Causa Raiz: o campo ou o tipo foi criado junto com a regra, mas a ligacao (quem calcula, quem le, quem mostra) ficou para depois e nenhum teste conferia o efeito.
* Regra Preventiva: toda regra nova da constituicao nasce com um teste que mede o efeito de ponta a ponta (do dado ate o numero que muda em campo ou na tela); coluna nova no banco so com um teste de banco que prova que alguem escreve nela.

### [2026-12-22] - Final em campo neutro tratada como jogo em casa
* Sintoma: na final da Copa Relampago o visitante viajava (perdia energia e tirava carta de estrada), o mandante podia usar o Caldeirao Lotado e patrocinar a Festa da Torcida (+1% de mando num jogo sem mando), e o jogo pela Prancheta usava o estadio do mandante em vez do estadio da final.
* Causa Raiz: so o `bonusMandante` e a transmissao ao vivo conheciam o campo neutro (`mandanteNaFinal`); o pre-jogo (`dadosPreJogoDe`, `aplicarPreJogo`, `planoDoEvento`, `PainelPreJogo`) e o `jogarPelaPrancheta` continuavam olhando mandante x visitante como num jogo comum.
* Regra Preventiva: toda regra que fala de "casa", "visitante", "viagem" ou "estadio do mandante" precisa receber o `campoNeutro` da final (`partida.fase === 'final_unica'`) e usar `mandanteNaFinal` em TODOS os caminhos do jogo (ao vivo, Prancheta e card do pre-jogo). Teste em `preJogo.test.ts`.


### [2026-12-22] - Leitura aberta demais no banco (auditoria de seguranca)
* Sintoma: qualquer pessoa logada lia, direto na API do Supabase, as ligas, os clubes, os jogadores e os jogos de TODAS as ligas, e a Prancheta (`clubes.prancheta`) e o treino (`clubes.treino`) do rival antes do apito, o que estragava a Neblina e o Treino Secreto.
* Causa Raiz: as policies de leitura usavam `using (true)` ("qualquer logado le") e a tabela clubes tinha `grant select` em todas as colunas, inclusive no plano de jogo.
* Regra Preventiva: leitura de tabela de liga so com `liga_visivel` (lobby ou membro) ou `eh_membro_liga`; segredo de jogo nunca fica em coluna legivel: a coluna sai do `grant select` (lista montada pelo proprio banco, menos as secretas) e o dado chega por funcao que decide quando revelar (`minhas_pranchetas`, `preparos_do_jogo` com a bola rolando). O navegador le clubes pela lista `COLUNAS_CLUBE_LEGIVEIS` (teste confere com o schema). Tirar permissao de coluna quebra o `select('*')` do site antigo: o SQL vai em 2 partes, a permissao so depois do merge (Regra R3.17). Limite honesto: o que fica no proprio site (atributos e ocultos dos jogadores reais em `atributosReais.json`) e o que os dois navegadores precisam durante o jogo nao da para esconder sem servidor de jogo.

### [2026-12-22] - Criar liga negado pela regra de leitura nova
* Sintoma: "Permissão negada pelo banco (RLS)" ao clicar em Criar a liga, logo depois da parte 1 do SQL de leitura por liga.
* Causa Raiz: o site cria a liga com `insert(...).select('*')`, e o Postgres confere a regra de LEITURA na linha devolvida. A regra chamava `liga_visivel(id)`, que procura a liga com uma consulta propria; essa consulta ainda nao enxerga a linha que nasce no mesmo comando, entao a liga nova parecia invisivel.
* Regra Preventiva: regra de leitura de tabela em que o site faz `insert ... select` olha as colunas da PROPRIA linha (`status`, `criador_id`) direto na policy, sem depender so de funcao que consulta a mesma tabela. Teste de banco faz o insert com `returning` como usuario comum (teste_regras.sql).

### [2026-12-23] - Funcao nova "nao encontrada" pelo site depois do SQL
* Sintoma: logo depois do merge da leitura por liga, abrir a liga no site principal mostrava "Tabelas não encontradas. Rode o arquivo supabase_schema.sql", mesmo com o esquema completo rodado.
* Causa Raiz: o site passou a chamar a funcao nova `minhas_pranchetas`; o PostgREST do Supabase guarda a lista de funcoes em memoria e o schema nao pedia para ele ler de novo. A mensagem amigavel tambem escondia o nome do que faltava.
* Regra Preventiva: o `supabase_schema.sql` termina com `notify pgrst, 'reload schema';` e todo SQL avulso entregue ao dono que cria funcao ou tabela termina com a mesma linha. A mensagem de "nao encontrada" mostra o texto original do banco.

### [2026-12-23] - Arrastar do banco ate o campinho nao alcancava o alvo
* Sintoma: no teste automatico, arrastar um reserva da lista do Banco ate uma vaga do campinho nao fazia nada: o campinho ficava fora da tela (a lista e longa) e, depois de rolar, o alvo ficava embaixo do cabecalho grudado no topo.
* Causa Raiz: o arrasto so solta no elemento que esta debaixo do ponteiro (`elementFromPoint`); sem rolagem durante o arrasto, o alvo longe nunca aparece, e o que fica embaixo do cabecalho fixo nao e alcancavel.
* Regra Preventiva: todo arrastar e soltar em pagina comprida rola a pagina sozinho perto da borda (`useArrastar`, faixa de 60 px); teste e2e de arrasto leva o alvo para longe das bordas (cabecalho) antes de soltar.

### [2026-12-25] - Dado da mesa parava no 2o quadro da rolagem
* Sintoma: na foto de conferencia, o dado do letreiro do evento mostrava 13 parado, mas o resultado era 7 (o dado nunca chegava ao numero de verdade nem ganhava a borda dourada).
* Causa Raiz: o efeito da rolagem dependia de `vaiRolar = quadro === 0`; o primeiro tique do intervalo mudava `quadro` para 1, `vaiRolar` virava `false`, o React limpava o efeito e o `clearInterval` matava a animacao.
* Regra Preventiva: Regra R5.9 (decidir "vai animar" uma vez ao montar, nunca pelo estado que a animacao muda). Componente animado novo ganha foto de conferencia no fim da animacao, nao so no comeco.

### [2026-12-25] - Plantao: "Fim de jogo" em enxurrada ao abrir a Sede (achado na revisao, antes de publicar)
* Sintoma: quem abrisse a Sede no meio da rodada, com jogos dos amigos ja encerrados, ganharia um "Fim de jogo" para cada um, como se tivessem acabado naquela hora.
* Causa Raiz: a lista de jogos (`usePartidas`) comeca vazia enquanto carrega; o Plantao guardava essa lista vazia como "ja vistos" e, quando os jogos chegavam, todo encerrado parecia novo.
* Regra Preventiva: comparacao "o que mudou desde a ultima olhada" so marca o ponto de partida quando os dados chegaram de verdade (lista vazia nao conta) e recomeca quando o assunto muda (rodada nova). A regra fica em funcao pura com teste (`jogosQueTerminaram` em `src/lib/resenha.ts`).

### [2026-12-25] - Dois ouvintes no mesmo canal do Supabase Realtime (armadilha achada lendo a biblioteca, antes de virar bug)
* Sintoma: (evitado) a Resenha e o Plantao abertos na mesma tela, cada um com seu `sb.channel('mesa-<liga>')`: quando uma tela fechasse o seu canal, a outra pararia de receber, e reabrir logo depois pegaria o canal ainda fechando.
* Causa Raiz: no realtime-js 2.x, `channel(topico)` devolve o canal JA EXISTENTE quando o topico ja esta na lista, e `removeChannel` e assincrono (o canal so sai da lista quando fecha). Dois ouvintes do mesmo topico dividem o mesmo canal.
* Regra Preventiva: canal de broadcast compartilhado nasce uma vez por liga dentro do repositorio (`mesas` em `repoSupabase.ts`, nunca removido durante a vida da pagina) e cada tela so entra e sai da lista de ouvintes. Nunca chamar `removeChannel` num topico que outra tela pode estar usando.


### [2026-12-25] - Teste da viagem assumia que o meu clube sempre viaja
* Sintoma: o teste de tela do mapa da viagem passava numa execucao e travava na outra esperando o botao "Ônibus interestadual".
* Causa Raiz: o clube do teste e sorteado; quando ele joga em casa o pre-jogo mostra a viagem do RIVAL, sem os botoes de transporte. O teste tambem procurava a secao com `locator('section', { has })` a partir do card, e o `has` relativo ao card nunca casava.
* Regra Preventiva: teste de tela que depende de sorteio (mando, clima, evento) cobre os dois lados ou fixa a semente; para subir do elemento ate o pai use `locator('xpath=ancestor::section[1]')`.

### [2026-12-25] - Mapa da liga incompreensivel: marcadores que nao batiam com a legenda
* Sintoma: o dono abriu o mapa na previa e "nao entendeu nada": pontos de varias cores que nao estavam na legenda e linhas azuis sem explicacao.
* Causa Raiz: cada marcador usava a cor da camisa do clube (24 cores diferentes) enquanto a legenda mostrava uma cor so por tipo; os rios eram enfeite sem legenda e pareciam rotas; e nao havia como saber qual clube era cada ponto.
* Regra Preventiva: num mapa ou grafico, todo simbolo desenhado aparece na legenda com o MESMO desenho e a mesma cor (constante compartilhada, como `COR_MARCADOR`); enfeite que pode ser confundido com informacao (linhas, pontos) fica de fora; ponto que representa algo tem toque/hover que diz o que e.

### [2026-12-25] - Titulo do evento vencia escondido atras do banner de gol
* Sintoma: na Verificacao do PR do dado d100, o teste da partida nao achou o titulo "Apagao!" do Laboratorio (falhou 2 vezes no GitHub e passou na maquina local). No jogo de verdade, um titulo que chegava junto com um gol (ex.: "Salvo pela Bencao") podia sumir sem ninguem ver.
* Causa Raiz: `TelaAmistoso` esconde o titulo enquanto o banner de GOL (ou o duelo de penalti) esta na tela, mas o relogio de `useTitulosDeEvento` continuava correndo; com o jogo a 1x, banner + replay passam dos 4,5 s do titulo, e ele saia da fila escondido. A seed do teste e fixa e a velocidade da maquina decide em que lance o Laboratorio e clicado, por isso so falhava no GitHub.
* Regra Preventiva: tudo que tem tempo na tela (titulo, aviso, letreiro) so conta o tempo enquanto esta VISIVEL; se outra camada pode cobri-lo, o temporizador recebe esse "escondido" e pausa (`useTitulosDeEvento(revelados, pausado, escondido)` soma so o tempo visivel). Falha de e2e que so acontece no GitHub e quase sempre tempo/ordem: procurar o que pode cobrir ou atrasar o elemento, nunca so aumentar o timeout.

### [2026-12-25] - Teste travava ao marcar a caixinha que fecha o proprio balao
* Sintoma: no teste de ponta a ponta, `check()` na caixinha "Nao mostrar mais o Eurico" esperou 60 s e falhou, mesmo com o clique feito; e `getByText('EURICO MELAMBA')` achava 2 elementos (o titulo do balao e o texto da caixinha, que tinha o nome inteiro).
* Causa Raiz: marcar a caixinha desliga as dicas e o balao some no mesmo clique; o `check()` do Playwright confere depois que a caixa ficou marcada e fica esperando um elemento que nao existe mais. O `getByText` compara sem diferenciar maiusculas e por trecho, entao "Nao mostrar mais o Eurico Melamba" tambem casava com "EURICO MELAMBA".
* Regra Preventiva: controle que se desmonta ao ser usado e testado com `click()` e a conferencia do efeito (o balao sumiu), nunca com `check()`. Texto novo perto de um texto que os testes procuram nao pode repetir o mesmo trecho (aqui a caixinha diz so "Eurico").

### [2026-12-25] - Abas com vao antes da caixa ficavam soltas
* Sintoma: as abas Panorama / Maquete / Cartao-postal (e as do Manual do Cartola) tinham um espaco vazio antes da caixa de baixo e pareciam flutuar (print do dono).
* Causa Raiz: `.aba-pixel` era desenhada sempre como aba de pasta (sem a borda de baixo), mas varias telas a usavam com margem (`mb-3`, `mb-4`) antes da caixa ou como botao de escolha sem caixa nenhuma embaixo.
* Regra Preventiva: `.aba-pixel` sozinha tem a borda inteira; aba de pasta so dentro de `.abas-coladas`, colada (sem margem) na caixa logo abaixo. Grupo de abas que quebra em 2 linhas fica feio: rotulos curtos para caber numa linha.

### [2026-12-25] - Moral, entrosamento e energia sem volta deixavam a liga desequilibrada
* Sintoma: na auditoria, depois de 1 temporada metade da liga estava com moral 0-14 e a outra metade com 90-100; o entrosamento de todos ficava em 30 para sempre; o titular do tecnico caia de 100 para 57 de energia em 12 rodadas enquanto a IA entrava sempre descansada.
* Causa Raiz: a moral somava +4/-6 sem nenhuma volta ao normal (passeio aleatorio com tendencia para baixo); nada no jogo atualizava `clubes.entrosamento` depois do default do banco; o motor gasta ~44 de energia por jogo e o CT 1 so devolvia 30, e o IA x IA (formula rapida) nao gravava condicao nenhuma (nem energia, nem os cartoes e lesoes que ela ja sorteava).
* Regra Preventiva: todo numero que acumula rodada a rodada (moral, entrosamento, energia, treino) precisa de um ponto de equilibrio conferido por teste (sequencia longa de jogos fica numa faixa) e de uma regra de volta ao normal (por rodada ou na virada). Toda regra que vale para o tecnico vale para a IA pela formula rapida tambem (mesma condicao), senao a assimetria vira vantagem escondida. Conta que o banco repete e com porcentagem: inteiro com truncamento (`Math.trunc` = divisao inteira do Postgres), nunca `Math.round`.

### [2026-12-25] - Retranca com Linha Baixa e Jogo Direto vencia quase todos os planos
* Sintoma: na rodada de 24 planos (30 jogos por confronto) o ferrolho (Retranca + Linha Baixa + Jogo Direto) vencia 19 e perdia so 1; os 3 primeiros eram bloco baixo e Pelas Pontas, o counter dele, ainda perdia.
* Causa Raiz: a bola longa ignorava a postura (a Retranca lancava sem o -14 de ataque e o rival defendia sem a defesa da postura), a Linha Baixa so tinha bonus (o custo de posse era pequeno e os chutes de fora que ela entregava valiam pouco) e a Retranca nao tinha nenhum custo no fim do jogo.
* Regra Preventiva: toda escolha tatica precisa de um custo que apareca no motor (nao so no texto). Toda mudanca nos numeros do motor roda o teste de todos contra todos de `confronto.test.ts`; para calibrar, rodar 24 planos x 100 jogos ou mais (com 30 jogos o ruido engana).

### [2026-12-25] - Escolhas e atributos que quase nao mexiam no jogo (problemas medios da auditoria)
* Sintoma: na auditoria, a prelecao certa rendia menos que "Corrigir posicionamento"; lideranca e capitao nao valiam nada (e a IA nem tinha capitao); Trabalho em Equipe, Cruzamento, Chute de Longe, Cobranca de Falta, Jogo com os Pes e Reposicao davam ~0 ponto com +20; Agressividade so atrapalhava; renovar contrato (so +30% no salario) era barato demais contra a multa de 2,5x; o gramado ruim prejudicava os dois times igual; a arquibancada na Serie C nao pagava a obra; vender para a IA quase sempre falhava porque a IA so tinha o dinheiro que ganhava vendendo aos tecnicos.
* Causa Raiz: numeros ligados ao motor ou a economia, mas sem caminho ate o resultado (atributo com peso zero, efeito somado dos dois lados, bonus menor que o ruido) ou fonte de dinheiro que nunca existia (caixa da IA sem receita por rodada).
* Regra Preventiva: toda escolha e todo atributo visivel precisa ter efeito MEDIDO em simulacao pareada (mesmas seeds, +20 no atributo ou a escolha ligada e desligada, 1.500 a 3.000 jogos); um efeito que vale igual para os dois lados nao e escolha; um botao que depende de dinheiro de outro clube precisa avisar antes de clicar quando ninguem pode pagar (`maiorCaixaIA` no Mercado Aberto).

### [2026-12-25] - Replay do gol saia 14 cm diferente do ao vivo em alguns lances
* Sintoma: o teste "repete exatamente o que passou ao vivo" falhou depois de mudancas no motor (outro lance virou o primeiro gol da seed 1); a bola do replay ficava ate 0,14 m fora do lugar do ao vivo.
* Causa Raiz: quando uma acao termina, a proxima comeca no MESMO quadro, antes dos jogadores andarem; o marco do replay era tirado no fim do quadro (depois de andarem) e o replay recriava a acao a partir dessas posicoes ja movidas. Acoes que calculam a duracao pela distancia (passe, conducao) saiam diferentes. Os lances antigos dos testes escondiam isso.
* Regra Preventiva: o marco guarda tambem o estado de ANTES do comeco da acao (`retomada`: fotografia, ordens, ordem do arbitro, vista do penalti e o passo do quadro) e `restaurar` refaz aquele quadro inteiro; nunca atrasar o comeco da acao para o quadro seguinte (quebra a bola parada da disputa de penaltis, que segue o dono no quadro vazio).

### [2026-12-25] - Gramado ruim dava mais vantagem em casa que o tapete
* Sintoma: na auditoria final, o mandante entre times iguais fazia 1,66 ponto por jogo no gramado 1 e so 1,61 no gramado 5; melhorar o gramado diminuia a vantagem de jogar em casa e a obra perdia o sentido.
* Causa Raiz: a correcao do problema medio 10 (dono conhece o campo) aplicou "dono sofre metade do que e ruim e visitante ganha metade do que e bom" a todos os efeitos do gramado. No gramado 1 o passe (-3) pesava metade so para o dono e o bonus fisico (+2) pesava metade so para o visitante: os dois lados da regra favoreciam a casa justamente no campo ruim.
* Regra Preventiva: toda vantagem de mando ligada a uma obra precisa crescer com o nivel da obra; conferir por simulacao o nivel 1, o do meio e o maximo antes de entregar (teste "gramado e mando" em `partida.test.ts`), nao so a direcao da regra.

### [2026-12-27] - Base nova apagaria as fichas de 748 jogadores ainda em campo nas ligas antigas
* Sintoma: com o mega patch mandando nos elencos, 748 jogadores sairam da base; `gerarAtributos.ts` apagava as fichas deles e os testes exigiam "so jogadores da base" no arquivo de atributos e no de lados. Nas ligas que ja existem esses jogadores continuam nos elencos (o banco guarda o `real_id`), entao o motor passaria a usar uma ficha sintetica para eles no meio da temporada: o jogo mudaria sem ninguem ter mexido.
* Causa Raiz: a regra "quem saiu da base perde a ficha" foi escrita antes de existir liga usando a base. Os arquivos congelados sao lidos pelo id em tempo de jogo por TODAS as ligas, nao so pelas novas.
* Regra Preventiva: ficha (`atributosReais.json`) e lado (`ladosReais.json`) de um id real nunca saem do arquivo; quem sai da base continua guardado depois dos jogadores da base. Toda mudanca de base so vale para ligas novas; antes de regerar, conferir quantos ids sairam e que continuam no arquivo.

### [2026-12-27] - Casamento de nomes recusava o par certo e ficava com o errado
* Sintoma: com o patch mandando, jogadores que estavam nas duas fontes viravam "novos" (id e ficha diferentes): "Bruno" (goleiro) casava com "Bruno Silva" (lateral), era recusado pela posicao e o "Bruno Baldini" goleiro ficava sem par; "Felipe Jonatan" x "Felipe Jonathan" e "Ruan" x "Ruan Tressoldi" nem chegavam a ser candidatos.
* Causa Raiz: `casarElencos` escolhia os pares um para um e so DEPOIS o montador descartava os que nao conferiam pela posicao; o recusado ja tinha tomado o lugar do par certo. E a nota de nomes nao conhecia grafias trocadas nem apelido curto que e o primeiro nome.
* Regra Preventiva: o filtro do par entra antes da escolha (`aceitar` em `casarElencos`); casar contra o patch usa `semelhancaComPatch` (grafia comparavel e primeiro nome); goleiro nunca casa com jogador de linha. Depois de regerar, listar os "novos" que tem nome parecido com quem saiu no mesmo clube e conferir os casos.


### [2026-12-27] - Regua nova dos jogadores encurtou a escada C -> B -> A
* Sintoma: com a Forca v2 (regua pelo nivel do clube no patch), o teste de carreira em `equilibrio.test.ts` acusou o tecnico passivo passando 4,3 temporadas na Serie A (antes 1,4; a trava e menos de 3). Os precos estavam certos: o time mais barato de OVR 67 custava o mesmo que antes.
* Causa Raiz: no mega patch os niveis dos clubes da Serie B e da Serie C quase nao se separam (os dois entre 10 e 14) e os que acabaram de subir para a A tem nivel 12; a regua so olhava o nivel, entao a B ficou com media 66, quase a C (59), e o orcamento de \$ 63M ja montava um time de B. A simulacao tambem comprava pela curva antiga (so OVR), que nao e mais o preco do mercado.
* Regra Preventiva: toda mudanca na forca dos clubes reais roda `equilibrio.test.ts` e compara a escada (media por divisao e temporadas na A do passivo, do medio e do bom) com a de antes, nos dados antigos e nos novos; a simulacao compra pelo mercado de uma liga de verdade (`ligaRealParaCriar`). A divisao brasileira entra na regua (`porDivisao`, cheio nos niveis baixos e zero nos grandes), porque o nivel do patch sozinho nao separa as series.

### [2026-12-27] - Testes de navegador quebraram com os numeros novos dos jogadores
* Sintoma: com a Forca v2 e o Preco v2, 3 testes de navegador falharam sem nenhum bug no jogo: o Leilao da Divida achava "Craque Penhorado" na vitrine do Mercado Inicial (que aparece embaixo do Mercado Aberto), a Prancheta nao mostrava o Varela (virou o 4o lateral do Flamengo e saiu da lista) e o filtro "OVR 85+" com "So quem cabe no caixa" ficou vazio (nenhum craque de 85+ cabe mais nos \$ 63M, que e justamente o objetivo do preco novo).
* Causa Raiz: os testes contavam com fatos dos dados (quem e o melhor, quem e reserva, quem cabe no caixa) sem montar esses fatos: qualquer troca de forca ou de preco os derrubava.
* Regra Preventiva: teste de navegador que depende de um jogador ou de um preco monta o cenario que precisa (move o jogador, procura dentro da regiao certa da tela, liga e desliga os filtros que usa) em vez de contar com os numeros da base; toda mudanca de forca ou de preco roda a bateria inteira de navegador antes do PR.

### [2026-12-27] - Permissao de leitura para o Postgres marcou 53 arquivos como executaveis no Git
* Sintoma: o commit do banco das copas trouxe 53 arquivos com "mode change 100644 => 100755" (README, index.html, .ts, .sql) sem nenhuma mudanca de conteudo.
* Causa Raiz: para o usuario postgres ler os testes rodei `chmod -R a+rX` na pasta do projeto; o "X" maiusculo poe o bit de execucao em todo arquivo que ja tinha execucao para alguem, e o Git guarda esse bit. O `git add -A` levou a troca junto.
* Regra Preventiva: nunca mudar permissao dentro do repositorio; para o Postgres ler, copiar os arquivos para uma pasta temporaria fora dele (ou usar `chmod o+r` so nos arquivos, sem X); antes de todo commit, conferir `git status --short` e desconfiar de arquivo modificado que nao foi editado.

### [2026-12-27] - Tabela da temporada passada mudava depois do acesso e do rebaixamento
* Sintoma: na temporada 2 das copas, as vagas da Libertadores pela Serie A da temporada 1 sairiam erradas: quem caiu sumia da tabela de 2026 e quem subiu aparecia nela com zero pontos.
* Causa Raiz: `temporada_tabela` em pontos corridos escolhia os clubes pela divisao ATUAL (`clubes.divisao`), certo so durante a propria temporada; depois da virada a tabela de uma temporada passada era montada com o elenco de clubes da nova.
* Regra Preventiva: tabela de pontos corridos lista quem tem jogo daquela divisao naquela temporada (a divisao atual so quando ainda nao ha calendario); toda regra que olha uma temporada passada e testada depois da virada (`teste_copas.sql`, parte 3).

### [2026-12-27] - Telas da liga contavam as rodadas como se nao houvesse copa
* Sintoma: com as copas no calendario, "Resultados da rodada" da Serie A mostrava rodadas vazias (a 3, a 6, a 9... sao de copa) e "de 55", e o card da rodada dizia "Rodada 9 de 55 da Serie A" numa rodada de Copa do Brasil.
* Causa Raiz: as telas usavam o numero da rodada do ano como se fosse a rodada da Serie (`ultimaRodada` e setas de +1/-1), um calculo que so valia enquanto cada rodada do ano tinha jogo de todas as Series.
* Regra Preventiva: rodada do ano (calendario, com as copas) e rodada do torneio sao coisas diferentes. Para listar/navegar jogos de um torneio, use as rodadas que TEM jogo dele (`new Set(partidas.filter(divisao).map(rodada))`) e numere pelo indice; para "Rodada X de N" com as copas use `rodadasDoAno` e `copaDaRodada` de `lib/competicoes.ts`.
### [2026-12-26] - Teste de "todos contra todos" media o elenco, nao o plano
* Sintoma: ao recalibrar o motor para a Forma A (1 lance a cada 2 minutos), o teste "nenhum plano vence todos" passou a falhar com o toque 4-2-3-1 sem perder para ninguem, e o teste da Retranca ("sofre menos de 0,9 dos gols") falhou com 300 jogos.
* Causa Raiz: em `confronto.test.ts` o plano A jogava sempre com o elenco AAA e o B com o BBB: a diferenca entre os dois elencos de teste entrava no saldo do plano (toque x direto deu -0,19 com o toque no AAA e +0,01 com ele no BBB). Com elencos variados, o toque ja nao perdia para nenhum dos 6 planos no ritmo antigo (pior saldo +0,06); o teste antigo passava pela sorte do par de elencos. Na Retranca o efeito verdadeiro (~0,90, medido em 16 mil jogos nos dois ritmos) ficava em cima do limite do teste. Tambem: um reforco do duelo tatico em todos os duelos (x1,8) apagou a Retranca (0,90 -> 0,97), porque o plano padrao tem vantagem tatica contra o bloco baixo.
* Regra Preventiva: teste de tatica em campo usa elencos variados que trocam de lado (alem de casa e fora) e jogos suficientes para o erro ficar bem menor que o limite (1.000 por confronto; 2.000 para efeitos de ~10%); nunca colocar o limite em cima do efeito medido. Reforco de counter vai so no duelo que precisa (aqui: transicao, `confrontoNaTransicao`) e roda a Retranca e o todos contra todos de novo. Mudanca de numero que nao pode alterar jogos em andamento fica atras do ritmo (`pesoFormaA`, `formaA` no motor).


### [2026-12-28] - Marcar "cancelada" antes do raise nao fica gravado
* Sintoma: a proposta da IA sem caixa para pagar continuava "aberta" depois do erro, apesar do `update ... set status = 'cancelada'` logo antes do `raise exception`.
* Causa Raiz: no Postgres o `raise exception` desfaz tudo o que a funcao gravou (a chamada RPC e uma transacao so); no modo local, `mudarMercadoAberto` tambem nao grava quando a acao lanca erro.
* Regra Preventiva: nunca gravar um estado e depois lancar erro na mesma funcao esperando que o estado fique; ou grava e retorna sem erro, ou so lanca o erro. Para limpar coisas que perderam o sentido, usar um gatilho separado (ex.: `jogadores_propostas_ia` cancela a proposta quando o jogador troca de clube).

### [2026-12-28] - Teste de banco dependente de id aleatorio
* Sintoma: `teste_contratos.sql` passava 3 vezes e falhava na 4a ("elenco ficaria abaixo de 18", "more than one row").
* Causa Raiz: o sorteio das propostas ordena os candidatos pelo id (uuid aleatorio a cada execucao), entao o jogador vendido mudava; o teste usava nomes fixos que as vezes eram o vendido ou tinham 2 propostas.
* Regra Preventiva: em teste de banco com sorteio pela seed + uuid, escolher os jogadores do passo seguinte pelo que sobrou (consulta) e marcar as linhas inseridas pelo teste com um valor unico; rodar o arquivo 10 vezes seguidas antes de dar por pronto.


### [2026-12-28] - Schema inteiro falha no TESTE: "clubes_divisao_valida is violated by some row"
* Sintoma: rodar o `supabase_schema.sql` inteiro no banco TESTE (que ja tinha ligas com copas) parou na linha 462 com o erro 23514.
* Causa Raiz: a secao 7b recria a regra antiga `divisao in ('A','B','C')`; so la embaixo (secao 11r) ela volta a aceitar 'X'. No banco vazio dos testes nao ha clube 'X' quando a linha antiga roda, entao o teste passava; no banco de verdade a regra antiga e conferida contra os clubes de fora e falha.
* Regra Preventiva: constraint recriada mais de uma vez no arquivo leva `not valid` em todas as versoes antigas (so a ultima confere as linhas existentes). O `rodar.sh` aplica o schema de novo DEPOIS dos testes das copas, num banco com dados, para pegar isso.

### [2026-12-28] - Teto de gols da auditoria menor que o que o motor faz
* Sintoma: no teste da Copa Relampago a rodada 2 mostrou "Resultado invalido" e o Auxiliar nao gravava o jogo (na rodada 1 tinha saido 0 x 11).
* Causa Raiz: a correcao OT-01 baixou o teto do placar de 30 para 12 gols por time supondo que o motor "nunca passa de ~9"; com um elenco muito fraco contra um forte ele passa (0 x 13). O banco recusava um placar honesto e a rodada travava.
* Regra Preventiva: limite de validacao no banco nunca abaixo do que o proprio jogo consegue produzir no pior caso (elenco minimo e fraco contra o mais forte); medir antes de apertar. A protecao contra placar inventado e a concordancia entre navegadores, nao o teto.

### [2026-12-28] - Canal do Realtime fechado por outra tela
* Sintoma: no jogo ao vivo entre amigos, sair de uma tela derrubava o canal que outra tela ainda usava e a sincronia parava ate o F5.
* Causa Raiz: o supabase-js devolve o MESMO canal para o mesmo nome; duas telas que abriam `partidas-<liga>` dividiam um canal so, e o `removeChannel` de uma fechava o da outra.
* Regra Preventiva: canal de `postgres_changes` tem nome proprio por tela (`topicoProprio`); canal dividido de proposito (presenca, mesa) passa por `abrirCanalCompartilhado`/contagem de ouvintes e so fecha quando o ultimo sai.

### [2026-12-28] - Duas abas do mesmo tecnico gravando ao mesmo tempo
* Sintoma: com o jogo aberto em 2 abas, as duas tentavam fechar a rodada e gravar o jogo juntas no modo local e uma sobrescrevia a outra.
* Causa Raiz: o BancoLocal le, muda e grava o localStorage inteiro; duas abas no meio da mesma operacao perdem a gravacao uma da outra.
* Regra Preventiva: toda operacao do modo local que le e grava o banco passa por `comTravaEntreAbas` (navigator.locks); no Supabase a trava e o `for update` da linha da liga.

### [2026-12-28] - Teste da pechincha dependente do dado
* Sintoma: `teste_mercado_aberto.sql` passava e falhava alternado em "Pechincha: o fator do dado entra no pedido".
* Causa Raiz: o d100 sai da seed + id do jogador (uuid novo a cada execucao); quando saia 91-100 o pedido batia no piso novo da IA (E1) e o teste so esperava a conta sem piso. Medir o piso depois tambem falhava: o elenco mudou no meio do teste.
* Regra Preventiva: com sorteio pela seed + uuid, o teste confere a regra para qualquer resultado do dado (inclusive o piso) e mede os valores de referencia no mesmo momento da chamada.

### [2026-12-28] - Titulo do Vestiario quase invisivel no Modo Dia
* Sintoma: o letreiro "Vestiario • LEC x TEC" aparecia claro sobre claro no Modo Dia.
* Causa Raiz: `bg-noite-2` nao e escuro sempre: no Modo Dia o token vale bege claro (#faf4e4), e o texto era `text-papel` (bege).
* Regra Preventiva: faixa que precisa ser escura nos dois modos usa `bg-sombra` (escura nos dois) com texto `text-ouro-vivo` ou `text-papel` conferido nos dois modos; nunca contar com `noite`/`noite-2` como cor escura.

### [2026-12-28] - Coluna nova na tabela quebrou o teste da classificacao
* Sintoma: `temporada.spec.ts` esperava os pontos na 4a celula e achou outro numero.
* Causa Raiz: as setas de quem subiu/caiu entraram como coluna propria e empurraram todas as outras celulas.
* Regra Preventiva: enfeite de uma celula (seta, selo) vai dentro da celula que ele enfeita; coluna nova so quando e um dado novo, conferindo os testes que leem a tabela por posicao.

### [2026-12-28] - Chips da barra de efeitos com buraco no meio
* Sintoma: na foto da Sede, a barra "Efeitos ativos" mostrava espaco vazio antes do primeiro chip visivel.
* Causa Raiz: os chips usavam `aparecer-devagar` (espera 900 ms invisivel, mas ocupa o lugar).
* Regra Preventiva: lista que entra na tela usa `entrar-devagar` com atraso curto por item (60 ms), nunca um atraso longo igual para todos.

### [2026-12-28] - Caramelo correndo rapido no jogo da liga
* Sintoma: no jogo oficial (duracao da liga) o show do Cachorro Caramelo passava acelerado, no ritmo do lance quente (~2,5x numa liga de 3 min), e o dono nao conseguia ver a animacao.
* Causa Raiz: o show especial so forcava o 1x no amistoso; na liga ele entrava como passo "quente" e seguia o ritmo calculado para fechar a duracao.
* Regra Preventiva: momento que o dono pediu para ver "no ritmo de gente" (show do Caramelo, apagao, festa) passa a 1x em TODOS os modos; o tempo dele conta no relogio da liga e o resto compensa, mas fica fora da media do lance quente (como o replay).

### [2026-12-28] - Lista de jogadores lenta com 6 tecnicos (teste de carga)
* Sintoma: no teste de carga com 6 tecnicos no banco de TESTE, a lista de jogadores da liga (2.028 linhas, 3 paginas) levava 3,5 s com um tecnico e 20 a 22 s com os 6 abrindo a Sede juntos, perto do corte de 8 s por consulta do Supabase gratuito; "carregar a liga" (ligas_resumo conta os jogadores) chegava a 5 s.
* Causa Raiz: a regra de leitura de clubes e jogadores chamava `liga_visivel(liga_id)` (funcao security definer, que o Postgres nao desdobra) UMA VEZ POR LINHA, e cada pagina ordenada passava por todas as linhas da liga; as paginas vinham uma depois da outra; e cada mudanca na liga (compra, martelo, financas) fazia todas as telas pedirem a lista inteira de novo, uma busca em cima da outra.
* Regra Preventiva: regra de leitura que depende do usuario usa `coluna in (select funcao_que_devolve_o_conjunto())` (roda uma vez por consulta), nunca uma funcao por linha; listas grandes pedem as paginas juntas e tem indice na ordem da tela; recarga disparada por tempo real roda uma por vez (o aviso que chega no meio vira uma busca so no fim). Medir com `testes/carga` (automacao "Teste de carga (6 tecnicos)") antes de mexer em regra de leitura ou em lista grande. O mesmo vale para as tabelas so de quem joga (partidas, mercado, extrato...): `liga_id in (select ligas_em_que_jogo())` no lugar de `eh_membro_liga(liga_id)` por linha (calendario de 1.036 jogos chegava a 3,7 s).

### [2026-12-28] - Deadlock ao confirmar os alvos do Mercado ao mesmo tempo
* Sintoma: no teste de carga com 6 tecnicos, "Confirmar alvos" respondeu "deadlock detected" para um deles quando varios confirmaram no mesmo instante.
* Causa Raiz: `confirmar_alvos` travava a liga com `for share` e depois chamava `avancar_mercado`, que trava a mesma liga com `for update`; dois tecnicos com a trava de leitura esperavam um ao outro para subir para a de escrita.
* Regra Preventiva: funcao que vai chamar outra que trava a linha `for update` ja trava `for update` no comeco; `for share` so quando a funcao nunca escreve nem chama quem escreve na mesma linha. Rodar `testes/carga` depois de mexer em travas.

### [2026-12-28] - Botao "Jogar Rodada" pulsando para sempre
* Sintoma: o Botao Guia "Jogar Rodada" continuava aumentando e diminuindo em todas as rodadas, nao so na primeira (o dono: "depois da primeira vez nao precisa").
* Causa Raiz: o pulso so era marcado como usado quando o tecnico clicava no PROPRIO Botao Guia; quem entrava no jogo pelo card da rodada ("Jogar ao vivo", "Deixar o Auxiliar jogar") nunca marcava. O "Estou pronto" da Sala da Rodada tinha `pulso-pixel` fixo, sem `usePulso`.
* Regra Preventiva: pulso de "proximo passo" tem que parar pelo FATO (o passo ja foi feito: o clube ja tem jogo encerrado), nao so pelo clique num botao especifico; nenhum botao usa `pulso-pixel` fixo, sempre por `usePulso`.

### [2026-12-28] - Jogo oficial ao vivo voltava do zero depois de fechar a aba
* Sintoma: o tecnico fechava o jogo ao vivo e, ao entrar de novo, a partida comecava do 0' (dava para "jogar de novo" um jogo que estava perdendo).
* Causa Raiz: a gravacao do jogo (passo + ordens) ficava no sessionStorage, que so sobrevive ao F5 da mesma aba; fechar a aba apagava. Alem disso o jogo refeito usava a Prancheta atual da Sede, entao mudar a escalacao com o jogo fechado refaria o jogo com outros jogadores.
* Regra Preventiva: estado que decide resultado oficial fica no localStorage (ou no banco), nunca so na aba; o que monta o jogo (Prancheta) fica congelado junto com a gravacao (`lib/gravacaoDoJogo.ts`), e toda gravacao duravel tem hora e limpeza.

### [2026-12-28] - Vestiario do jogo com um banco no meio que o prototipo aprovado nao tinha
* Sintoma: o dono viu na Producao um banco com toalha flutuando no meio do corredor do vestiario, tampando a vista do tunel; o desenho aprovado tinha o corredor livre.
* Causa Raiz: ao passar o prototipo (script de desenho) para o jogo, entrou um "banco do meio com a toalha do clube" para mostrar a cor do time, sem mostrar a imagem de novo ao dono.
* Regra Preventiva: o que vai para o jogo e o prototipo aprovado; qualquer objeto novo num desenho aprovado e mudanca visual e precisa de imagem de antes/depois para o dono aprovar antes do envio.

### [2026-12-28] - Fechar a rodada estourava o limite do banco com 6 tecnicos (teste de carga da temporada)
* Sintoma: no teste da temporada inteira no banco de TESTE, o fechamento da 1a rodada passou de 8 s ("canceling statement due to statement timeout") e a lista de jogadores da Sede chegou a 12 s, mas no banco de copia o fechamento inteiro leva 0,2 s.
* Causa Raiz: a tela da liga ouvia pelo Realtime cada mudanca na tabela `jogadores`. O fechamento da rodada (energia, livres, trava de revenda) e o fim do Mercado mexem em ~1.600 a 2.000 jogadores, e o Supabase confere a permissao de leitura de CADA linha mudada para CADA tela aberta (6 telas = ~10 mil conferencias) dentro do banco gratuito, que ficava sem folego bem na hora em que todos fecham a rodada e recarregam a Sede.
* Regra Preventiva: nao ouvir pelo Realtime tabela que muda em massa (jogadores); ouvir a linha que resume a mudanca (liga, clube) e recarregar. Toda acao que muda jogador de outro tecnico tambem muda o clube (caixa, chegadas) ou a liga. Medir com `testes/carga` antes de ligar um ouvinte novo.

### [2026-12-29] - Jogo ao vivo entre amigos travava toda hora em "Sincronizando com o tecnico do ..."
* Sintoma: no jogo amigo x amigo na Producao (dono jogando com 3 amigos), a tela parava varias vezes por jogo com "Sincronizando com o tecnico do TRO...", mesmo com os dois no jogo.
* Causa Raiz: cada navegador so fechava o lance seguinte no banco quando a animacao do lance atual acabava, e so entao perguntava se o outro tambem tinha fechado (2 conversas com o banco + o aviso rapido, a cada um dos ~45 lances). Qualquer atraso de um dos dois (rede do celular, banco gratuito lento, aparelho mais fraco) aparecia como espera na tela do outro. De quebra: com o Auxiliar no comando ("Voltar ao comando" pendente), o laco da animacao chamava o banco de novo a cada lance recusado, sem parar.
* Regra Preventiva: conversa com o banco que da para adiantar acontece durante a animacao, nunca depois dela (`selarEEsperar` "um lance a frente" em `usePartidaAoVivo.ts`; a regra das fronteiras continua a mesma e o teste `sincronia.test.ts` roda os dois jeitos e um de cada); decisao do tecnico (vestiario, penalti, apagao) continua fechando so depois da escolha. Estado de "fora do comando" fica numa ref que corta qualquer nova conversa ate o tecnico voltar. Teste com as duas telas jogando o classico inteiro em `testes/e2e/classico-ao-vivo.spec.ts`.

### [2026-12-29] - e2e quebrava so quando o Caramelo entrava (getByLabel achava dois "Relogio")
* Sintoma: `temporada.spec.ts` falhava as vezes com "strict mode violation: getByLabel('Relógio') resolved to 2 elements"; noutra rodada do mesmo teste passava.
* Causa Raiz: `getByLabel` do Playwright casa por pedaco do texto e sem diferenciar maiusculas; o letreiro do Cachorro Caramelo tem aria-label "... 5 min sem a bola rolar (o relógio segue)". A seed da liga muda a cada teste, entao so quando o evento saia havia dois elementos.
* Regra Preventiva: em teste, rotulo curto e generico (Relogio, Placar, Fechar) se busca com `{ exact: true }`. Ao escrever aria-label de letreiros e avisos, lembrar que ele tambem entra nas buscas dos testes.

### [2026-12-29] - Tres e2e quebrados ao trocar o botao Lobby da Sede pelo Menu do clube
* Sintoma: fluxo-completo, mercado e sair-da-liga ficavam 60 s esperando o botao "Menu do clube" logo depois de "Assinar e continuar" na Forja; e o copa.spec nao achava "Vale 3 pontos no grupo" no card da rodada.
* Causa Raiz: no item 42 o Lobby da Sede foi para o Menu do clube e os testes que clicavam em "Lobby" foram trocados pelo nome, sem olhar a tela: esses tres cliques eram no botao "Lobby" da propria Forja, que nao mudou. No copa.spec, o texto do jogo passou para o ultimo passo do passo a passo (item 34) e o teste nao foi atualizado porque a bateria inteira de e2e so rodou no fechamento.
* Regra Preventiva: ao trocar um botao por outro, procurar os testes pelo nome E conferir em que tela cada clique acontece (a linha de cima do teste diz). Mudou um card que outros testes leem: rodar todos os e2e que tocam nele antes de seguir, nao so no fim do pacote.


### [2026-12-29] - Desenho de proposta mudou o dado que o dono so pediu para trocar de lugar
* Sintoma: na proposta "Depois do apito final" (versao desktop), o dado do pre-jogo apareceu como um quadrado vermelho com numero. O dono reclamou: "quem pediu pra mudar o design do dado? pedi pra trocar de lugar".
* Causa Raiz: o desenho da proposta foi feito a mao em HTML, imitando o componente de longe, em vez de copiar o desenho real (os poligonos do d20 rubi de `DadoD100.tsx`). O que nao fazia parte do pedido mudou sem ninguem pedir.
* Regra Preventiva: em desenho de proposta, o que ja existe e nao esta no pedido aparece EXATAMENTE como no jogo (copiar o SVG ou as cores do componente real, ou tirar foto da tela). So muda o que o dono pediu e o desenho diz o que mudou.

### [2026-12-29] - Teste do Plantao falhava as vezes depois do F5
* Sintoma: "Sala da Rodada" no temporada.spec as vezes nao via o "Plantao • 23'" quando o amigo jogava contra o proprio tecnico.
* Causa Raiz: nesse caso o teste recarrega a pagina e manda o gol pelo BroadcastChannel logo depois do `reload`; a Sede so comeca a ouvir a mesa no `useEffect`, depois de carregar os dados, e a mensagem chegava antes de alguem ouvir.
* Regra Preventiva: mensagem de canal (Realtime ou BroadcastChannel) mandada pelo teste depois de um F5 vai dentro de `expect(...).toPass()`, reenviando ate a tela mostrar (o aviso repetido nao vira outra noticia).

### [2027-01-02] - Publico do cartao-postal so na metade esquerda da foto
* Sintoma: no cartao-postal do motor novo as pessoas da praca apareciam so do lado esquerdo e como palitos de 1 pixel.
* Causa Raiz: o sorteio da posicao na tela usava x de -240 a 240 (centro em 0) e a conta de volta para o chao subtraia mais 240, como se x fosse de 0 a 480; e o boneco era uma coluna de 1 ou 2 pixels de qualquer altura.
* Regra Preventiva: ponto sorteado na tela vai de 0 a W e o centro da camera e W / 2 em um lugar so; gente em primeiro plano tem largura proporcional a altura (cabeca, tronco e pernas) e quem ficaria grande demais (perto da camera) nao e desenhado. Conferir sempre a foto inteira renderizada, nao so o centro.

### [2027-01-02] - Estadios da maquete em cima das ruas
* Sintoma: na Maquete dos especiais, a malha de ruas e as avenidas passavam por baixo do terreno do estadio (o dono: "os estadios estao em cima de ruas").
* Causa Raiz: o chao classificava primeiro a esplanada (um oval em volta do estadio) e depois a malha de ruas sem saber do estadio; as ruas da malha morriam na borda do oval, como se continuassem por baixo.
* Regra Preventiva: avenidas, ruas e rodovias seguem o eixo da malha e ficam em cima de uma rua dela (`naGrade`; so ferrovia e canal tem tracado proprio), cada casa confere o proprio terreno (a quadra nao esvazia porque uma avenida encostou num canto) e as arvores do canteiro tem falhas, espacamento e tamanho variados (fila reta e igual foi chamada de ridicula pelo dono). Todo predio grande no cenario ocupa uma quadra inteira da malha (`quadraDoEstadio` em `novo/cenario.ts`): as ruas contornam a quadra e as avenidas param na rua da quadra (so ferrovia e canal atravessam). Conferir a maquete de todos os estadios numa folha so antes de entregar.

### [2027-01-02] - Estadio generico "de papel" e flutuando no verde
* Sintoma: no Panorama do estadio generico o dono viu a arquibancada flutuando no gramado, teto e arquibancada finos como papel e partes cinza que pareciam pedacos de arquibancada (eram os paredoes das montanhas ampliadas).
* Causa Raiz: o Panorama desenhava so a arquibancada (sem a fachada de tras), o teto era uma chapa sem espessura, e o vazio atras do estadio era preenchido esticando a paisagem 2D da regiao (ate 2,6x), em vez do bairro em volta.
* Regra Preventiva: estadio visto de cima sempre com a fachada (corpo) e teto com `espessura`; o espaco atras do estadio e o bairro de verdade em 3D (o mesmo da Maquete) ate um horizonte fixo, e so depois a paisagem em escala 1; olhar cada nivel (1 a 5) e cada mistura de setores em tamanho grande antes de mostrar ao dono.
