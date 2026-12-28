# Boneco do jogador (Estúdio de Uniformes e, depois, a partida)

## Origem e licença

- `hombre-lpc2.png` (e o `.xcf` no site): **"Football sprite (based on LPC set)"**, de **asalinasci**
  (www.vedoque.com), publicado em https://opengameart.org/content/football-sprite-based-on-lpc-set
  sob a licença **CC-BY-SA 3.0** (https://creativecommons.org/licenses/by-sa/3.0/).
- Ele foi feito sobre os personagens LPC (https://opengameart.org/content/lpc-male-sheets):
  animações de caminhada de **Stephen Challener (Redshrike)**; tons de pele de **MadMarcel**;
  demais créditos a **Matthew Krohn (makrohn)**, conforme as instruções de atribuição da página.
- Escolhido pelo dono em 2026-12-15 (opção B entre os pacotes gratuitos encontrados).

## O que o Camisa Pesada mudou (também CC-BY-SA 3.0)

- `cabeca_careca.txt`: a cabeça sem cabelo, redesenhada à mão sobre o rosto original.
- `cabelos/*.txt`: 9 estilos de cabelo desenhados à mão para encaixar na cabeça careca.
- `ferramentas/montarBoneco.ts`: separa cada pixel da folha original por material (contorno, pele,
  braço, camisa, manga, calção, meião, chuteira) e grava `src/dados/boneco.json`.
- `src/lib/boneco.ts`: pinta cada material na hora (camisa com o padrão do uniforme, calção e
  meião numa das 3 cores, tom de pele, cabelo e olhos).

## Poses de frente (`lpc-base-frente.png`)

Três quadros de 64x64 recortados dos modelos masculinos da "Liberated Pixel Cup (LPC) Base
Assets" (male_walkcycle.png e male_spellcast.png), de Stephen Challener (Redshrike), licença
CC-BY-SA 3.0, via OpenGameArt (opengameart.org/content/liberated-pixel-cup-lpc-base-assets-sprites-map-tiles):
0 de frente parado, 1 braços abertos, 2 braços para cima. O montador separa a pele em camisa,
manga, braço, calção, meião e chuteira, põe um cabelo curto por cima e faz a pose triste
(cabeça baixa, olhos fechados) a partir da pose de frente. Usadas no pós-jogo e no vestiário.

Por causa do "compartilha igual" (SA), estes arquivos de arte e o JSON gerado continuam sob
CC-BY-SA 3.0 com os créditos acima, mesmo modificados.

## Como editar

Arte em texto: cada letra é um pixel (26 colunas). Cabeça: `.` vazio, `k` contorno, `0`..`4`
pele (escuro -> claro), `i`/`j` íris, `w` branco do olho, `v` pupila. Cabelos: `.` não muda,
`-` apaga, `k` contorno, `a`..`d` cabelo (escuro -> claro).

Depois de mudar qualquer arquivo daqui, rodar na pasta do projeto:

    node --experimental-strip-types ferramentas/montarBoneco.ts

e conferir com `npx vitest run src/lib/boneco.test.ts`.
