# Coleta dos elencos reais (dados brutos)

Material bruto para o passo 2 do roteiro da Secao 9 do `CLAUDE.md` (arquivo de dados com clubes e jogadores reais).
Ainda NAO e usado pelo jogo. Coletado em 14/12/2026. O montador `ferramentas/montarBaseReal.ts` junta tudo em `src/dados/baseReal.json`.

## Arquivos

| Arquivo | Conteudo | Fonte |
|---|---|---|
| `elencos_brasileiros.json` | 64 clubes das Series A, B e C de 2027; 43 com elenco completo | Wikipedia em portugues e em espanhol |
| `elencos_cbf.json` | Elencos dos 21 clubes que nao tem elenco na Wikipedia (escalacoes dos ultimos 15 jogos de 2026) | Site oficial da CBF (sumulas e paginas de atletas) |
| `participantes.json` | Clubes classificados para a Libertadores e a Sul-Americana 2027 | Wikipedia em espanhol |
| `elencos_estrangeiros.json` | Elencos dos 73 clubes estrangeiros dessas copas (72 completos) | Wikipedia em espanhol |
| `artigos_pt.json`, `artigos_es.json` | Ficha de cada jogador com artigo na Wikipedia (posicao, nascimento, nacionalidade, altura, pe, nome completo) | Wikipedia em portugues e em espanhol |
| `lados_artigos.json` | Texto cru da posicao da ficha e do paragrafo de abertura do artigo de cada jogador (1.811 de 2.540 artigos encontrados, 1.489 deles tambem em ingles; o artigo em espanhol que nao existe e procurado com o mesmo titulo em portugues e o ingles vem pelo link entre idiomas, lido por Special:Export). O montador `ferramentas/montarLadosReais.ts` tira dai o lado de campo (E, D, E/D) e grava `src/dados/ladosReais.json` | Wikipedia em portugues, espanhol e ingles, CC BY-SA 4.0 (coletado em 19 e 20/12/2026 por `coletar_lados.py`; ingles com `--so-ingles`) |
| `patch_brasfoot.json` | Clubes e jogadores do patch de dados do Brasfoot ligados aos clubes da base (posicao, idade, pe, caracteristicas, estrela; cores, estadio, nivel e reputacao do clube) | Patch feito por fa (yzpeedro.github.io/brassfoot-patch), uso autorizado pelo autor |
| `patch_clubes.json` | Tabela que liga cada clube da base ao clube do patch (conferida a mao: o patch tem clubes repetidos, e o arquivo mantido e o de nivel maior) | - |
| `escudos_pixel.json`, `escudos_fontes.json`, `clubes_cbf.json` | Escudos reais em pixel art 32x32 de 128 clubes (os 64 brasileiros e 64 estrangeiros; so o resultado, as imagens originais nunca entram no projeto), a fonte de cada um e o id de cada clube na CBF. Coletados em lotes (`coletar_escudos.py`, pela miniatura que a pagina do clube mostra) e convertidos por `escudos_pixel.py`; a automacao `.github/workflows/escudos.yml` refaz tudo | Wikipedia/Wikimedia Commons; o site da CBF (conteudo.cbf.com.br) e tentado primeiro para os brasileiros, mas so responde a maquinas no Brasil |
| `escalacoes_2026.json`, `times_cbf_2026.json` | Quem entrou em campo nos ultimos 10 jogos de 2026 nos clubes em que Wikipedia e patch discordam; serve de juiz de qual elenco esta atual | Site oficial da CBF |
| `coletar.py`, `coletar_es.py`, `coletar_cbf.py`, `enriquecer_cbf.py`, `coletar_artigos.py`, `coletar_lados.py`, `conferir_escalacoes.py`, `extrair_patch.py` | Scripts que fizeram a coleta (Python 3; so `extrair_patch.py` usa a biblioteca openpyxl, para ler a planilha DADOS.xlsx, que nao fica no projeto) | - |

## Observacoes

* Posicoes: a Wikipedia em portugues traz a posicao detalhada; a em espanhol so traz 4 grupos (goleiro, defensor, meio-campista, atacante), detalhados pela ficha do jogador quando ela existe; a CBF so informa quem e goleiro. As demais posicoes sao estimadas pelo equilibrio do elenco e marcadas em `estimados`, para correcao na tela de administracao.
* CBF: `no_clube = false` indica atleta que ja trocou de clube; `nascimento = null` indica pagina do atleta com erro no proprio site da CBF.
* Qual elenco vale: o da Wikipedia (ou da CBF). Quando a CBF mostra que o elenco do patch bate mais com quem jogou em 2026, a pagina da Wikipedia esta velha (varias paginas em espanhol ainda mostram 2024 ou 2025) e vale o elenco do patch. Nos dois casos, o jogador encontrado nas duas fontes junta os dados de ambas.
* Atualizacao prevista a cada janela de transferencias (janeiro e julho).

## Creditos e licenca

* Textos da Wikipedia (pt.wikipedia.org e es.wikipedia.org): licenca Creative Commons Atribuicao-CompartilhaIgual (CC BY-SA 4.0). Os dados derivados mantem o credito e a mesma licenca.
* Dados factuais publicados pela Confederacao Brasileira de Futebol (www.cbf.com.br).
* Escudos: arquivos da Wikipedia e do Wikimedia Commons (as marcas pertencem aos clubes), usados so em versao pixel art 32x32 reduzida.
* Patch de dados do Brasfoot (yzpeedro.github.io/brassfoot-patch): usado com autorizacao do autor, inclusive as avaliacoes dele (caracteristicas, estrela, nivel e reputacao).
* Uso privado e gratuito entre amigos, sem fotos de jogadores; escudos so em versao pixel art 32x32 (decisao do dono em 2026-12-15), uniformes desenhados pelo jogo.
