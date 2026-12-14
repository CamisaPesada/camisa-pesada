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
| `coletar.py`, `coletar_es.py`, `coletar_cbf.py`, `enriquecer_cbf.py`, `coletar_artigos.py` | Scripts que fizeram a coleta (Python 3, sem bibliotecas extras). `coletar_artigos.py` rele as paginas de elenco e baixa as fichas | - |

## Observacoes

* Posicoes: a Wikipedia em portugues traz a posicao detalhada; a em espanhol so traz 4 grupos (goleiro, defensor, meio-campista, atacante), detalhados pela ficha do jogador quando ela existe; a CBF so informa quem e goleiro. As demais posicoes sao estimadas pelo equilibrio do elenco e marcadas em `estimados`, para correcao na tela de administracao.
* CBF: `no_clube = false` indica atleta que ja trocou de clube; `nascimento = null` indica pagina do atleta com erro no proprio site da CBF.
* Atualizacao prevista a cada janela de transferencias (janeiro e julho).

## Creditos e licenca

* Textos da Wikipedia (pt.wikipedia.org e es.wikipedia.org): licenca Creative Commons Atribuicao-CompartilhaIgual (CC BY-SA 4.0). Os dados derivados mantem o credito e a mesma licenca.
* Dados factuais publicados pela Confederacao Brasileira de Futebol (www.cbf.com.br).
* Uso privado e gratuito entre amigos, sem fotos de jogadores, sem escudos ou uniformes copiados.
