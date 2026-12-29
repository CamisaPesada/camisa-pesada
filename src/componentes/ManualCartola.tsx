// Manual do Cartola: regras do jogo com numeros exatos (botao "?" no topo).
import { precoDoJogador, salarioDoJogador } from '../lib/precoJogador'
import { REGRAS_MERCADO_IA } from '../lib/mercadoIA'
import { MORAL_NORMAL, MORAL_RESULTADO, MORAL_VOLTA_AO_NORMAL } from '../lib/temporada/rodada'
import { ENTROSAMENTO } from '../lib/temporada/entrosamento'
import { LISTA_RITUAIS, RITUAIS, custoBicho } from '../lib/temporada/preJogo'
import { useState, type ReactNode } from 'react'
import { MINIMO_POSICAO, RODADA_PARA_COMPLETAR, SALA_MERCADO, TEMPO_MERCADO } from '../lib/mercado'
import { INFO_ARQUETIPO, LISTA_ARQUETIPOS } from '../lib/arquetipos'
import { NOME_TUTOR } from '../contexto/dicas'
import { CLUBES_POR_DIVISAO, SERIE_C, TOTAL_CLUBES, regraAcessoRebaixamento, rodadasPrimeiraFase } from '../lib/divisoes'
import { useJogo } from '../contexto/useJogo'
import { RetratoTutor } from './Tutor'
import {
  CAPACIDADE_ARQUIBANCADA,
  ELENCO_MINIMO,
  INCREMENTO_LANCE,
  MULTIPLICADOR_MULTA,
  ORCAMENTO_PADRAO,
} from '../lib/economia'
import { formatarDinheiro, formatarNumero } from '../lib/formatacao'
import { SETORES_ESTADIO } from '../lib/estadio/comum'
import { DURACAO_OBRA_RODADAS, NOME_SETOR } from '../lib/estadio/obras'
import {
  COTA_TV_RODADA,
  COTA_TV_RODADA_V2,
  INGRESSO,
  MORAL_FASE_RUIM,
  CUSTO_OBRA,
  FATOR_VENDA_FORCADA,
  JUROS_ATRASO,
  OCUPACAO_ESTADIO,
  PLANO,
  PLANOS_EMPRESTIMO,
  PRECO_INGRESSO,
  PREMIACAO,
  PREMIACAO_V2,
  RODADAS_ATE_VENDA_FORCADA,
  custoAteOMaximo,
  limiteEmprestimo,
} from '../lib/financas'
import { INFO_TRACOS, JOGOS_PARA_REVELAR_TRACOS } from '../lib/tracos'
import type { TracoRPG } from '../tipos/dominio'
import { Modal } from './Modal'
import { EFEITO_ESTILO, EFEITO_LINHA, EFEITO_MARCACAO, EFEITO_POSTURA, ESTILOS, LINHAS, MARCACOES, NOME_ESTILO, NOME_LINHA, NOME_MARCACAO, NOME_POSTURA, POSTURAS } from '../lib/motor/tatica'
import { BALANCEAMENTO_MOTOR, EFEITO_CARTA, EFEITO_PRELECAO, NOME_CARTA, NOME_PRELECAO } from '../lib/motor/partida'
import { TREINO } from '../lib/motor/planoDeJogo'
import { COBRANCAS_REGULARES, EFEITO_EXECUCAO, EFEITO_MIND_GAME, EFEITO_POSTURA_GOLEIRO, EXECUCOES, NOME_EXECUCAO, NOME_MIND_GAME, NOME_POSTURA_GOLEIRO, POSTURAS_GOLEIRO } from '../lib/motor/penaltis'
import { FATOR_FAMILIARIDADE, NOME_FAMILIARIDADE } from '../lib/motor/jogador'
import type { CartaTatica, Prelecao } from '../lib/motor/tipos'
import type { MindGame } from '../lib/motor/penaltis'

type Secao = 'basico' | 'economia' | 'mercado' | 'partida' | 'rpg' | 'estadio' | 'liga' | 'tutor'

const SECOES: Array<[Secao, string]> = [
  ['basico', 'Começo'],
  ['economia', 'Economia'],
  ['mercado', 'Mercado'],
  ['partida', 'Partida'],
  ['rpg', 'RPG'],
  ['estadio', 'Estádio'],
  ['liga', 'Liga'],
  ['tutor', 'Eurico'],
]

// Mesmos textos dos contratos da Forja (fonte unica: lib/arquetipos.ts)
const ARQUETIPOS: Array<[string, string]> = LISTA_ARQUETIPOS.map((a) => [
  INFO_ARQUETIPO[a].nome,
  `${INFO_ARQUETIPO[a].clausulas.join(' ')} (${INFO_ARQUETIPO[a].vale}.)`,
])

/** Lista "Nome: efeito" a partir das tabelas do motor (fonte unica dos textos). */
function ListaEfeitos<T extends string>({ itens, nome, efeito }: { itens: readonly T[]; nome: Readonly<Record<T, string>>; efeito: Readonly<Record<T, string>> }) {
  return (
    <ul className="space-y-1">
      {itens.map((i) => (
        <li key={i}>
          <span className="text-celeste">{nome[i]}:</span> {efeito[i]}
        </li>
      ))}
    </ul>
  )
}

function Topico({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="mb-4">
      <h3 className="titulo-pixel mb-2 text-[20px] text-ouro">{titulo}</h3>
      <div className="font-texto text-[15px] leading-snug text-texto">{children}</div>
    </section>
  )
}

export function ManualCartola() {
  const { manualAberto, fecharManual, dicasAtivas, reativarDicas } = useJogo()
  const [secao, setSecao] = useState<Secao>('basico')
  const tabelaOvr = [50, 55, 60, 65, 70, 75, 80, 85, 88, 90, 92, 95]

  return (
    <Modal aberto={manualAberto} titulo="Manual do Cartola" aoFechar={fecharManual} largura="lg">
      <div className="abas-coladas flex flex-wrap gap-1" role="tablist">
        {SECOES.map(([id, nome]) => (
          <button key={id} type="button" role="tab" aria-selected={secao === id} className="aba-pixel" onClick={() => setSecao(id)}>
            {nome}
          </button>
        ))}
      </div>
      <div className="caixa-rpg-escura max-h-[60vh] overflow-y-auto">
        {secao === 'basico' && (
          <>
            <Topico titulo="O que é">
              Gestão de futebol entre amigos com alma de RPG de mesa. Cada amigo comanda um clube que começa na Série C e
              sonha com a Série A. São {TOTAL_CLUBES} clubes ({CLUBES_POR_DIVISAO.A} na Série A, {CLUBES_POR_DIVISAO.B} na B e{' '}
              {CLUBES_POR_DIVISAO.C} na C); as vagas sem amigos ficam com a IA.
            </Topico>
            <Topico titulo="Modos de jogo">
              Ao criar a liga o criador escolhe 1 de 3 modos. Carreira do Herói (clássico): começa na Série C e sobe até a A, temporada
              após temporada, com obras, Banco e finanças. Copa Relâmpago: 8, 16 ou 32 clubes, grupos de 4 em turno único (os 2
              primeiros passam) e mata-mata em jogo único, com pênaltis no empate e final em campo neutro; sem obras, sem Banco e sem
              finanças por rodada (o dinheiro é só do leilão), e a copa termina com o campeão. Clube Real (em breve): dirigir um time
              real de qualquer série.
            </Topico>
            <Topico titulo="Passo a passo">
              1. Entre com apelido + PIN. 2. Crie uma liga ou entre com o código. 3. Assuma uma vaga da Série C no lobby. 4. Forje
              seu clube (escudo, uniforme, arquétipo). 5. Monte o elenco no Mercado Inicial. 6. Jogue as rodadas!
            </Topico>
            <Topico titulo="Botão guia">
              O botão amarelo pulsando no canto inferior direito sempre mostra a próxima ação obrigatória.
            </Topico>
            <Topico titulo="Créditos">
              Boneco dos jogadores: &quot;Football sprite (based on LPC set)&quot; de asalinasci (vedoque.com), sobre os
              personagens LPC de Stephen Challener (Redshrike), MadMarcel e Matthew Krohn, licença CC-BY-SA 3.0 (OpenGameArt).
              Cabeça, cabelos e cores refeitos pelo Camisa Pesada na mesma licença. Escudos reais em pixel art a partir da
              Wikipédia (CC BY-SA) e cidades do IBGE.
            </Topico>
          </>
        )}
        {secao === 'economia' && (
          <>
            <Topico titulo="Orçamento igualitário">
              Todo clube humano começa com o mesmo orçamento (padrão {formatarDinheiro(ORCAMENTO_PADRAO)}).
            </Topico>
            <Topico titulo="Preço base: o OVR e muito mais">
              O ponto de partida é o OVR (tabela abaixo, para um jogador de 24 a 28 anos, de 2 estrelas, de um clube da
              Série B). Em cima dele pesam a reputação (de 1 a 5 estrelas: 1 estrela −13%, 3 estrelas +22%, 5 estrelas quase o
              dobro), a idade (até 21 anos +15%; 35 ou mais −22%), a vitrine do clube (Série A +10%, Série C −5%, sem clube −10%)
              e o momento da temporada (de −10% a +12%, sorteado a cada temporada). A reputação anda com o desempenho: na
              virada, quem jogou 10 jogos ou mais e cresceu de OVR ganha 1 estrela; a fama acima do futebol cai 1 estrela por
              temporada com a idade (31+) ou sem jogar. Potencial, traços e os atributos ocultos não entram: o mercado não sabe,
              o Olheiro sabe.
              <table className="tabela-pixel mt-2">
                <thead>
                  <tr>
                    <th>OVR</th>
                    <th>Preço Base</th>
                    <th>Salário / rodada</th>
                  </tr>
                </thead>
                <tbody>
                  {tabelaOvr.map((ovr) => (
                    <tr key={ovr}>
                      <td>{ovr}</td>
                      <td>{formatarDinheiro(precoDoJogador({ overall: ovr, idade: 26, reputacao: 2, vitrine: 100, momento: 100 }))}</td>
                      <td>{formatarDinheiro(salarioDoJogador(ovr, 26, 2))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Topico>
            <Topico titulo="Salários">
              Saem do OVR, da idade e da reputação, por rodada disputada, descontados após cada jogo: o garoto de até 23 anos
              ganha 30% menos e o veterano até 35% mais (barato para comprar, caro para manter); o craque de 3 estrelas ganha
              25% a mais e o de 5 estrelas o dobro. Bilheteria + cota da liga compensam (a
              Série A recebe o dobro da cota da B, que recebe o dobro da C).
            </Topico>
            <Topico titulo="Receitas por rodada">
              <table className="tabela-pixel mt-2">
                <thead>
                  <tr>
                    <th>Série</th>
                    <th>Cota de TV</th>
                    <th>Ingresso</th>
                    <th>Ocupação</th>
                    <th>Premiação (1º ao 4º)</th>
                  </tr>
                </thead>
                <tbody>
                  {(['C', 'B', 'A'] as const).map((d) => (
                    <tr key={d}>
                      <td>{d}</td>
                      <td>{formatarDinheiro(COTA_TV_RODADA_V2[d])}</td>
                      <td>$ {PRECO_INGRESSO[d]}</td>
                      <td>{Math.round(OCUPACAO_ESTADIO[d] * 100)}%</td>
                      <td>{PREMIACAO_V2[d].map(formatarDinheiro).join(' / ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2">
                Tudo é por rodada: a cota entra em todo jogo e a bilheteria só nos jogos em casa (capacidade × ocupação × ingresso). Em
                turno único a temporada tem menos rodadas, então o estádio máximo leva mais temporadas.
              </p>
              <p className="mt-2">
                Preço do ingresso (aba Estádio & Caixa): Popular ({INGRESSO.popular.precoPct}% do preço, {INGRESSO.popular.ocupacaoPct}% do público,
                +{INGRESSO.popular.moralEmCasa} de moral a cada jogo em casa), Normal ou Caro ({INGRESSO.caro.precoPct}% do preço,{' '}
                {INGRESSO.caro.ocupacaoPct}% do público; com a moral abaixo de {MORAL_FASE_RUIM}, só {INGRESSO.caro.ocupacaoNaFaseRuimPct}%). O público
                nunca passa da capacidade.
              </p>
              <p className="mt-2">
                Copas (ligas novas): prêmio por chegar a uma fase (Copa do Brasil: 2ª fase {formatarDinheiro(500_000)}, oitavas{' '}
                {formatarDinheiro(1_000_000)}, quartas {formatarDinheiro(2_000_000)}; Libertadores: oitavas {formatarDinheiro(2_000_000)}, quartas{' '}
                {formatarDinheiro(4_000_000)}; Sul-Americana: oitavas {formatarDinheiro(1_000_000)}, quartas {formatarDinheiro(2_000_000)}). Na Copa do
                Brasil a renda do jogo é dividida (70% para o mandante, 30% para o visitante) e a organização paga o voo comercial do visitante.
              </p>
              <p className="mt-2 text-apagado">
                Ligas criadas antes de 29/12/2026 continuam com os valores antigos: cota {(['C', 'B', 'A'] as const).map((d) => formatarDinheiro(COTA_TV_RODADA[d])).join(' / ')}{' '}
                e premiação {(['C', 'B', 'A'] as const).map((d) => `${d} ${PREMIACAO[d].map(formatarDinheiro).join('/')}`).join('; ')}, sem prêmio por fase nem socorro.
              </p>
            </Topico>
            <Topico titulo="Banco">
              Com a temporada em andamento (nunca antes nem durante o Mercado Inicial), um empréstimo por vez de até 20 rodadas de
              cota ({(['C', 'B', 'A'] as const).map((d) => `Série ${d}: ${formatarDinheiro(limiteEmprestimo(d, 2))}`).join(', ')}; nas ligas antigas, 10). Planos:{' '}
              {PLANOS_EMPRESTIMO.map((p) => `${PLANO[p].nome} (${PLANO[p].parcelas} rodadas, +${Math.round(PLANO[p].juros * 100)}%)`).join(', ')}.
              As parcelas saem a cada rodada; quitar antes paga só o que falta. No vermelho o Banco só oferece o Socorro ({PLANO.socorro.parcelas}{' '}
              rodadas, +{Math.round(PLANO.socorro.juros * 100)}%), até o que falta para sair do vermelho + {formatarDinheiro(2_000_000)} (ligas novas).
            </Topico>
            <Topico titulo="Caixa no vermelho">
              Sem compras, obras ou empréstimo; juros de atraso de {Math.round(JUROS_ATRASO * 100)}% por rodada sobre o valor negativo.
              Depois de {RODADAS_ATE_VENDA_FORCADA} rodadas seguidas no vermelho, o banco tira o jogador mais caro que não quebra os
              mínimos do elenco (e de novo a cada {RODADAS_ATE_VENDA_FORCADA}), paga na hora {Math.round(FATOR_VENDA_FORCADA * 100)}% do
              Preço Base e leva o jogador ao Leilão da Dívida entre os amigos, aberto até a rodada seguinte (lance mínimo: esses{' '}
              {Math.round(FATOR_VENDA_FORCADA * 100)}%). O maior lance leva, e o que passar dos {Math.round(FATOR_VENDA_FORCADA * 100)}% vai
              para o clube endividado. Sem lances, o jogador fica livre no mercado. Se só restarem os 18, a moral do time cai a cada
              rodada até o caixa voltar ao azul. Os lances ficam na aba Leilão da Dívida do Mercado (a Sede avisa quando abre um);
              vale lance também entre as temporadas, e o que ainda estiver aberto fecha na virada.
            </Topico>
          </>
        )}
        {secao === 'mercado' && (
          <>
            <Topico titulo="Elenco mínimo">
              {ELENCO_MINIMO} jogadores, sem máximo, com os mínimos por posição:{' '}
              {Object.entries(MINIMO_POSICAO)
                .map(([pos, n]) => `${n} ${pos}`)
                .join(', ')}
              . As outras vagas são livres. Ninguém começa o campeonato sem isso.
            </Topico>
            <Topico titulo="Quem está à venda">
              Todos os jogadores das Séries A, B e C (livres e dos clubes da IA). No Mercado Inicial a IA não disputa:
              comprar de um clube da IA custa o Preço Base e o clube recebe o dinheiro.
            </Topico>
            <Topico titulo="Sala do Mercado">
              Ao abrir o Mercado ninguém compra ainda: todos entram na Sala, veem quem está online (bolinha verde) e clicam em
              &quot;Estou pronto&quot;. O relógio da 1ª rodada só começa com todos prontos, depois de uma contagem de{' '}
              {SALA_MERCADO.contagem} segundos igual para todos. Se alguém sumir, o criador pode &quot;Começar sem quem
              falta&quot; depois de {SALA_MERCADO.esperaParaComecarSemTodos / 60} minuto. Se um técnico cair no meio do
              Mercado, todos veem o aviso e o criador pode pausar e retomar (o tempo que faltava volta igual para todos).
            </Topico>
            <Topico titulo="Trava anti-falência (cadeado)">
              O jogo reserva dinheiro para completar as {ELENCO_MINIMO} vagas e os mínimos por posição com os jogadores
              mais baratos do Mercado e bloqueia qualquer marcação ou lance que impediria isso (por exemplo: sem goleiro,
              o dinheiro de 2 goleiros fica guardado).
            </Topico>
            <Topico titulo="Rodadas de mercado">
              Seleção oculta ({TEMPO_MERCADO.selecaoPrimeira / 60} minutos na 1ª rodada e {TEMPO_MERCADO.selecao / 60} nas
              outras, ou menos se todos confirmarem) → apuração (0
              interessados: segue livre; 1: compra pelo Preço Base; 2+: leilão) → leilão ao vivo (abre pelo Preço Base,{' '}
              {TEMPO_MERCADO.leilaoAbertura}s, volta para {TEMPO_MERCADO.leilaoReset}s a cada lance, mínimo +
              {formatarDinheiro(INCREMENTO_LANCE)}; sem lance, o jogador volta na rodada seguinte) → repete até todos
              terem {ELENCO_MINIMO} com os mínimos. Da {RODADA_PARA_COMPLETAR}ª rodada em diante, o criador pode completar
              e encerrar. Esses são os tempos do ritmo Normal: na criação da liga dá para escolher o Rápido (8 e 3 minutos, leilão de 10 s
              que volta a 6 s) ou o Calmo (20 e 8 minutos, leilão de 20 s que volta a 12 s).
            </Topico>
            <Topico titulo="Filtros da vitrine">
              Junte várias posições (ex.: ZAG + LAT), escolha a faixa de OVR e a faixa de preço, filtre pela origem ou pelo
              nome e ligue &quot;Só quem cabe no caixa&quot; para esconder quem a trava bloqueia. Ordene por OVR, pelo mais
              caro ou pelo mais barato. &quot;Limpar filtros&quot; volta tudo ao normal.
            </Topico>
            <Topico titulo="Prancheta do Mercado">
              Ao lado da vitrine (no celular, botão &quot;Meu time&quot;): o campinho com a formação escolhida e o melhor
              jogador de cada posição. Alvos marcados aparecem pontilhados. Clique numa vaga vazia para ver só aquela
              posição. Cada card compara o jogador com o seu titular (&quot;+5 OVR sobre o seu titular&quot;).
            </Topico>
            <Topico titulo="Observados e lance automático">
              A estrela guarda jogadores na sua lista de observação (só no seu navegador); quem não foi comprado volta na
              rodada seguinte e &quot;Remarcar observados&quot; marca todos de novo. No leilão, o lance automático cobre
              sozinho pelo lance mínimo até o teto que você escolher (ninguém vê o seu teto), sempre respeitando a trava.
            </Topico>
            <Topico titulo="Mercado contínuo">
              Multa rescisória ({MULTIPLICADOR_MULTA}x o valor de mercado), trocas diretas (jogador + dinheiro) e
              Peneira da Base (1x por temporada, 3 cartas de jovens de 17 a 19 anos). Renovar o contrato protege da multa
              na temporada, mas custa luvas de 20% do valor de mercado na hora e o jogador pede de -12% a +15% no salário,
              pela fase dele. A IA junta 25% da cota de TV por rodada (até 30 cotas) para comprar quem você vende (80% do Preço Base,
              menos se ele estiver no DM). Quem chegou pelo Mercado Aberto só pode ir para a IA depois de 5 rodadas.
            </Topico>
            <Topico titulo="Negociar com a IA">
              O clube da IA pede pela necessidade: o último da posição sai por 200% a 250% do Preço Base, o melhor da
              posição por 150% a 200%, o veterano ou reserva que sobra por 80% a 98% e o resto por 120% a 150% (a fase do
              jogador decide onde na faixa). Em &quot;Negociar&quot;, faça até 3 propostas por rodada: um pouco abaixo do
              pedido ela aceita; perto do pedido ela faz contraproposta; longe, recusa. Pechinchar rola o d100 uma vez por
              rodada: 1-15 o clube se ofende (+10%), 16-60 nada, 61-90 -5%, 91-100 -12%. Craque de clube da Série A olha a
              sua divisão: muito acima dela recusa, um pouco acima pede salário dobrado. Livre no DM ou encalhado há 3
              rodadas ou mais sai mais barato.
            </Topico>
            <Topico titulo="Vai e vem da IA">
              Quando a rodada fecha, os clubes da IA negociam entre si (até {REGRAS_MERCADO_IA.negociosPorRodada} negócios por rodada):
              quem tem caixa reforça a posição mais fraca com um jogador pelo menos {REGRAS_MERCADO_IA.ganhoMinimoOvr} de OVR melhor, de
              até {REGRAS_MERCADO_IA.idadeMaxima} anos, de outro clube da IA da mesma divisão ou de baixo, pelo Preço Base. A aba Vai e vem
              da IA do Mercado mostra quem foi para onde: o rival da IA pode chegar mais forte.
            </Topico>
            <Topico titulo="Lado de campo (E, D, E/D)">
              Ao lado da posição aparece o lado em que o jogador real joga: E (esquerda), D (direita) ou E/D (os dois). O selo cheio é o
              lado que a fonte diz (ficha e texto do artigo da Wikipédia, elencos com lateral-direito e lateral-esquerdo). O selo
              tracejado com ~ é um palpite pelo pé preferido, só para laterais e pontas que nenhuma fonte diz o lado. Goleiro e
              quem joga pelo meio sem fonte ficam sem selo.
            </Topico>
          </>
        )}
        {secao === 'partida' && (
          <>
            <Topico titulo="Prancheta Tática">
              Até 3 planos (A, B e C), cada um com formação, titulares e instruções. O Plano A começa o jogo; os outros
              entram com um clique durante a partida ou pelas regras do Auxiliar (ex.: "aos 60', se estiver perdendo,
              Plano B"). O Auxiliar também troca quem cansou e poupa amarelados. Em Batedores você escolhe capitão,
              pênaltis, faltas e escanteios. Até o Mercado, os Garotos da Base (OVR 50) completam o time.
            </Topico>
            <Topico titulo="Atributos na Prancheta">
              Ao lado de cada nome aparecem os 3 atributos que mais pesam na função dele (ex.: FIN, DRI, VEL para um
              atacante) e a força na vaga em que está escalado. Clique no jogador para ver a ficha: OVR, os 6 atributos
              principais, a força em cada posição e a bola parada.
            </Topico>
            <Topico titulo="Prancheta ao vivo">
              Durante o jogo, o botão &quot;Prancheta ao vivo&quot; pausa a partida e abre uma prancheta que vale só para
              aquele jogo. No Campinho, arraste um reserva até uma vaga (substituição) ou um titular até outra vaga (troca
              de posição): as mudanças ficam pontilhadas e só valem quando você clica em &quot;Confirmar mudanças&quot;. Na
              Lista, clique em um jogador e depois em outro. Mude também a formação, as instruções e os batedores. Tudo
              vale no próximo lance; a sua Prancheta Tática salva não muda.
            </Topico>
            <Topico titulo="Marcação individual">
              Na aba Marcação da Prancheta ao vivo, escolha um jogador do rival para ser marcado de perto. Ele perde até 4
              pontos em tudo e recebe 25% menos a bola, mas o seu marcador sai da zona e cansa mais. Dobrar a marcação põe
              um segundo marcador (o marcado some do jogo, mas sobra espaço para os outros). Chegar junto cansa e pode
              machucar o marcado, só que o seu marcador faz muito mais faltas nele: cartão e até pênalti. Use contra o craque.
            </Topico>
            <Topico titulo="Postura">
              <ListaEfeitos itens={POSTURAS} nome={NOME_POSTURA} efeito={EFEITO_POSTURA} />
            </Topico>
            <Topico titulo="Estilo de jogo">
              <ListaEfeitos itens={ESTILOS} nome={NOME_ESTILO} efeito={EFEITO_ESTILO} />
            </Topico>
            <Topico titulo="Marcação e linha defensiva">
              <ListaEfeitos itens={MARCACOES} nome={NOME_MARCACAO} efeito={EFEITO_MARCACAO} />
              <div className="mt-2">
                <ListaEfeitos itens={LINHAS} nome={NOME_LINHA} efeito={EFEITO_LINHA} />
              </div>
            </Topico>
            <Topico titulo="Instruções por setor">
              <p>
                Na Prancheta, embaixo do Foco de ataque: laterais (apoiam, normal, fixos), volantes (saem para o jogo, normal,
                protegem a zaga) e atacantes (recuam para buscar, normal, ficam na área). Cada botão mostra o efeito em números e o
                quanto cansa. Valem para quem está na vaga do setor e trocar é de graça, até com a bola rolando. Nenhuma é a certa
                sempre: o lateral que apoia cruza mais, mas abre espaço para o contra-ataque do rival.
              </p>
            </Topico>
            <Topico titulo="Duelo tático (quem vence quem)">
              Ninguém é forte contra tudo: cada escolha tem um counter, e acertar o counter vale tanto quanto um bom reforço.
              Contra-ataque e Jogo Direto castigam a Linha Alta; Linha Baixa e Retranca anulam o Contra-ataque e fecham o
              meio, mas cobram o preço: o rival fica com a bola e chuta de fora, o seu ataque sai lá de trás e a Retranca
              perde concentração a partir dos 70'. Pelas Pontas abre a Linha Baixa e a Retranca (até o 3-5-2 recuado), mas
              sofre contra o 5-4-1; a Posse roda a bola contra o bloco baixo; Pressão Alta rouba a saída da Posse e o Jogo
              Direto passa por cima dela. Na Prancheta ao vivo o quadro Duelo tático mostra o plano do
              rival que o seu auxiliar já leu, o saldo e o porquê. Os atributos decidem dentro disso: um time de velocistas
              no Contra-ataque, de passadores na Posse ou de cabeceadores nas Pontas rende ainda mais. A IA também lê o jogo:
              no intervalo e aos 70', se estiver levando a pior no duelo, ela troca uma peça do plano, e aí é a sua vez.
            </Topico>
            <Topico titulo="Por que não dá para só copiar o counter">
              Três coisas seguram a troca fácil. 1) Neblina: no apito você vê só a formação e a postura do rival; o estilo,
              a linha, a marcação e o foco o seu auxiliar descobre olhando o jogo (palpite por volta dos 8', certeza por
              volta dos 18'; o Olheiro lê na metade do tempo, um time com boa Decisão Tática lê mais rápido e o Treino
              Secreto do rival atrasa 50%). Quando o rival muda uma peça, a leitura dela recomeça; a narração só conta
              "novas instruções". 2) Custo de troca: mudar estilo, linha, marcação, foco ou formação com a bola rolando deixa
              o time −{BALANCEAMENTO_MOTOR.trocaDePlano.pontos} em tudo por {BALANCEAMENTO_MOTOR.trocaDePlano.minutos} minutos
              (trocas seguidas somam até −{BALANCEAMENTO_MOTOR.trocaDePlano.teto}; no intervalo custa a metade). Postura e cartas
              são de graça. 3) Estilo da casa: a cada rodada o time treina o estilo e a formação do Plano A (sobem{' '}
              {TREINO.ganho} pontos; o Estrategista {TREINO.ganho * 2}) e esquece um pouco o resto (caem {TREINO.perda}). Um
              estilo bem treinado vale até +{(((TREINO.teto - 50) / 10) * TREINO.pontosPorDez).toFixed(1).replace('.', ',')}{' '}
              em tudo; um esquecido, até {(((TREINO.piso - 50) / 10) * TREINO.pontosPorDez).toFixed(1).replace('.', ',')}. Assim o
              counter perfeito que o time nunca treinou pode render menos que o seu plano de sempre.
            </Topico>
            <Topico titulo="Encaixe: formação e estilo">
              Cada formação tem escolhas que combinam (✓ verde nos botões) e que não combinam (✗ vermelho): 4-4-2 gosta de
              Jogo Direto e Linha Baixa e sofre insistindo pelo centro; 4-3-3 gosta de Pelas Pontas e Pressão Alta e não de
              Retranca; 4-2-3-1 gosta de Posse e Foco no Centro e não de Jogo Direto; 3-5-2 gosta de Posse e Contra-ataque e
              não de Pelas Pontas; 5-4-1 gosta de Retranca, Linha Baixa e Contra-ataque e não de Pressão Alta nem de Tudo ou
              Nada. Cada escolha que combina vale +1 em tudo e cada uma que não combina −1 (de −2 a +2). O quadro Plano de jogo
              da Prancheta mostra o selo (Ótimo, Bom, Neutro ou Ruim), o porquê e o treino do time. As formações também se
              enfrentam: o 3-5-2 sobra no meio contra 4-4-2 e 5-4-1, mas deixa as costas dos alas para o Contra-ataque; três
              zagueiros sofrem para sair contra o 4-3-3 na Pressão Alta.
            </Topico>
            <Topico titulo="Fora de posição">
              Cada jogador rende conforme os atributos que a vaga pede, vezes a familiaridade:{' '}
              {(Object.keys(FATOR_FAMILIARIDADE) as Array<keyof typeof FATOR_FAMILIARIDADE>)
                .map((f) => `${NOME_FAMILIARIDADE[f]} ${Math.round(FATOR_FAMILIARIDADE[f] * 100)}%`)
                .join(', ')}
              . Goleiro na linha (ou o contrário) rende muito menos.
            </Topico>
            <Topico titulo="Ao vivo">
              O jogo é decidido lance a lance pelos atributos de quem está com a bola e de quem marca, pela tática e o duelo
              tático, pela energia (cai mais com pressão e no clima forte), pela moral, pelo mando e pelos eventos, tudo
              somado no mesmo lance. São 5 substituições em 3 paradas (+1 na
              prorrogação); no intervalo trocar não gasta parada. Cartas de grito (3 por tempo):
              <div className="mt-1">
                <ListaEfeitos itens={Object.keys(NOME_CARTA) as CartaTatica[]} nome={NOME_CARTA} efeito={EFEITO_CARTA} />
              </div>
              <p className="mt-1">Preleção no intervalo:</p>
              <ListaEfeitos itens={Object.keys(NOME_PRELECAO) as Prelecao[]} nome={NOME_PRELECAO} efeito={EFEITO_PRELECAO} />
            </Topico>
            <Topico titulo="Transmissão ao vivo">
              Sai um lance a cada 2 minutos de jogo (no minuto do meio o relógio corre, o time cansa e pode sair uma falta no
              meio-campo): cada lance tem tempo de tela para ser acompanhado e vale mais, então os gols, as faltas e os cartões
              por jogo são os de sempre (há menos chutes e escanteios, mas cada chute pesa mais). O campo mostra o jogo que o
              motor está jogando, lance por lance: quem toca, quem dribla, quem desarma e quem
              chuta são os jogadores de verdade do lance, e a bola termina onde o motor decidiu (no gol, na trave, nas mãos
              do goleiro ou na arquibancada). O placar e a narração só mudam quando o lance chega na tela. Câmeras:
              Transmissão TV, Visão Tática (o campo inteiro, para ver a linha e a pressão da sua tática) e Foco na Bola.
              No amistoso há as velocidades 1x, 2x, 4x, 6x e Turbo (para quem só quer o resultado); o gol ganha replay (o botão
              Replays liga e desliga). Na liga com ritmo livre contra a IA, o jogo contra a IA também tem essas velocidades. No jogo
              oficial vale a duração escolhida na criação da liga (contra a IA de 2 a 5 minutos, amigo contra amigo de 4 a 7):
              o relógio da TV mostra os dois tempos de 45' com acréscimos, como no futebol de verdade, e a transmissão anda no
              ritmo certo para o jogo durar isso. Contra a IA só dá para pausar; entre técnicos ninguém pausa e o jogo corre
              no mesmo ritmo para os dois. O vestiário, os pênaltis e as pausas não contam no tempo. O estádio, o gramado,
              a luz e o clima são os do mandante. No 2º tempo os times trocam de lado, como no futebol de verdade, e um letreiro
              avisa para que lado o seu time ataca. Abrir Substituir/Formação pausa o jogo.
            </Topico>
            <Topico titulo="Suas ordens em campo">
              Mudou a postura, a formação ou usou uma carta? O seu técnico grita a ordem na beira do campo e o time já
              começa a se reposicionar na hora. Na troca, o 4º árbitro levanta a placa (quem entra em verde, quem sai em
              vermelho) e o jogador sai e entra pelo lado do banco. O botão Radar mostra o campo inteiro visto de cima no
              canto da transmissão, e o Stats ao Vivo traz a posição média de cada jogador desde o apito: dá para ver se a
              linha alta ou as pontas abertas estão aparecendo de verdade. Na Visão Tática, a faixa na cor do seu time mostra
              a linha defensiva (a quantos metros do seu gol) e o tamanho do bloco. Estrela dourada sobre a cabeça = jogador em
              grande fase (nota 8 ou mais); cruz vermelha = machucado. Tocou no nome de um jogador no painel Em campo?
              Ele ganha um anel e uma seta na transmissão (e no radar) por alguns segundos. Cartões, notas e estatísticas só mudam quando o
              lance chega na tela.
            </Topico>
            <Topico titulo="Eventos especiais da partida">
              No máximo 1 por jogo, num único sorteio. Festa da Torcida (33% dos jogos oficiais em casa): antes do jogo a
              diretoria pergunta se patrocina a festa (Série C $ 0,1M, B $ 0,2M, A $ 0,4M); sim dá +1% de força em casa e,
              às vezes, sinalizadores (+1% e fumaça escondendo as estatísticas até os 18&apos;). Cuidado com o Efeito Flávio
              Bubassauro: ele some na neblina e leva os bônus de mandante junto. Churrasco (20% dos clássicos e mata-matas):
              liberar dá +3 de moral e de entrosamento, mas a maionese pode estar fora da geladeira (2 titulares enjoados
              perdem 30 de energia aos 15&apos;; às vezes o seu 9 vira o Romário de 94: lento, mas mortal na área). Apagão (só à
              noite com iluminação nível 1 ou 2, no 2º tempo, quando o técnico não está ganhando): esfriar trava o jogo por 10 minutos
              (metade dos lances some e o ataque do rival cai 6 pontos: bom para segurar o empate, ruim para buscar o gol); pressionar no escuro dobra marcação e desarme por 5 minutos, mas cada falta pode virar
              vermelho direto. Cachorro Caramelo (arquibancada nível 1 ou 2): invade o campo na primeira bola que o rival rouba e
              anula o lance. Ninguém mais toca na bola e todo mundo corre atrás dele, mas o relógio segue: são 5 minutos sem a
              bola rolar e depois bola ao chão; às vezes ele faz xixi na sua trave e as 2 próximas bolas do rival que iam entrar batem nela.
              Cada evento aparece com um título na transmissão e o efeito em números, e a narração conta o que aconteceu.
            </Topico>
            <Topico titulo="Dado na mesa (d100)">
              Os sorteios do jogo aparecem como um dado de RPG de 1 a 100 rolando na tela. Dado do jogo (card da rodada):
              um d100 só, rolado pelo mestre: a tabela fica escondida, como numa mesa de RPG. Pode sair Festa da Torcida
              (em casa), Churrasco (clássico ou mata-mata) e, se você viaja 100 km ou mais, uma carta de estrada. Toque no
              dado: aparece o número e o que ele trouxe, com a pergunta Sim/Não ou a carta (ou jogo normal). As chances são
              as mesmas de antes e o apito fica livre na hora. Os sub-eventos (sinalizadores, Bubassauro, intoxicação, Romário 94, Bênção), o Apagão e o
              Caramelo mostram o dado deles no título da transmissão. O número já está decidido (os dois técnicos veem o
              mesmo); o toque só revela. Borda dourada = saiu.
            </Topico>
            <Topico titulo="Pênaltis: duelo secreto">
              Batedor e goleiro escolhem ao mesmo tempo, sem ver o outro, em 10 segundos (acabou o tempo, a IA escolhe por
              você). O canto é visto de trás do batedor (5 zonas). Os atributos definem a precisão, a força, o alcance e o
              quanto a pressão pesa; o dossiê mostra os cantos preferidos de cada batedor. Na disputa são{' '}
              {COBRANCAS_REGULARES} cobranças para cada lado e depois alternadas. Os comandos ficam por cima da
              transmissão e a câmera vai para trás do batedor: a bola vai no canto escolhido e o goleiro pula para o lado
              que você marcou.
              <div className="mt-1">
                <ListaEfeitos itens={EXECUCOES} nome={NOME_EXECUCAO} efeito={EFEITO_EXECUCAO} />
              </div>
              <div className="mt-1">
                <ListaEfeitos itens={POSTURAS_GOLEIRO} nome={NOME_POSTURA_GOLEIRO} efeito={EFEITO_POSTURA_GOLEIRO} />
              </div>
              <div className="mt-1">
                <ListaEfeitos itens={Object.keys(NOME_MIND_GAME) as MindGame[]} nome={NOME_MIND_GAME} efeito={EFEITO_MIND_GAME} />
              </div>
            </Topico>
            <Topico titulo="Sala da Rodada (hora marcada)">
              Com mais de um técnico com jogo na rodada, os jogos só começam quando todos clicam em &quot;Estou
              pronto&quot; na Sala da Rodada (card da rodada, na Sede). Aí vem a contagem 3, 2, 1 igual para todos e a bola
              rola ao mesmo tempo em todos os estádios. Se alguém sumir, o criador da liga começa sem quem falta depois de
              1 minuto de sala aberta. Sozinho na rodada, o clique em &quot;Jogar ao vivo&quot; já basta.
            </Topico>
            <Topico titulo="Resenha e Plantão">
              Com outro técnico na liga aparece o botão Resenha (canto inferior direito, no Lobby, na Sede e no jogo): 8
              figurinhas em pixel art (Kkkkk, Joia, Pegando fogo, Amor à camisa, Chorando, Secador ligado, Pipocou, Zica) e 10
              frases prontas. Os amigos veem o balão na hora, com o seu escudo. Não há texto livre (só o que está na lista), cada
              técnico manda 1 a cada 2,5 s e o botão Silenciar esconde os balões dos outros (fica salvo no navegador). Plantão da
              rodada: os gols dos jogos ao vivo dos amigos aparecem numa faixa de rádio no alto da Sede (no jogo, no rodapé) e o
              placar final quando o jogo termina. O seu próprio jogo e os da IA ficam de fora.
            </Topico>
            <Topico titulo="Chamar a galera">
              No Lobby, o botão Convidar abre o WhatsApp com o convite pronto (o link leva o amigo direto para a liga depois de
              entrar). Na Sala do Mercado e na Sala da Rodada, &quot;Chamar quem falta&quot; monta o recado com o nome de quem
              ainda não clicou em &quot;Estou pronto&quot;. Você escolhe a conversa; também dá para só copiar o recado.
            </Topico>
            <Topico titulo="Campeonato: rodadas e tabela">
              O calendário é sorteado quando o Mercado Inicial fecha (cada clube enfrenta todos da sua série; o mando
              alterna). Na Sede, o card da rodada mostra o seu jogo: contra a IA você joga ao vivo (vale 3 pontos) ou deixa
              o Auxiliar jogar com a sua Prancheta. Contra um amigo, os dois entram em campo e jogam o clássico ao vivo,
              sincronizado: cada um comanda o seu time (trocas, postura, cartas, pênaltis em segredo) e cada ordem vale no
              próximo lance para os dois. Quem chega primeiro espera o outro; se o rival sumir por 45 s, o Auxiliar Técnico
              dele assume (e ele volta ao comando quando entrar de novo). Sem pausa nem aceleração. Quando o último técnico termina, a rodada fecha
              sozinha: a IA joga os outros jogos, a moral muda (vitória +{MORAL_RESULTADO.vitoria}, empate {MORAL_RESULTADO.empate},
              derrota {MORAL_RESULTADO.derrota}; o Paizão perde só a metade; antes do resultado a moral anda {MORAL_VOLTA_AO_NORMAL}% do
              caminho de volta para {MORAL_NORMAL}, e na temporada nova todos voltam a {MORAL_NORMAL}) e entram cota, bilheteria e salários.
              Entrosamento: o seu time começa em {ENTROSAMENTO.inicioTecnico} quando o Mercado fecha, ganha +{ENTROSAMENTO.porJogo} a cada rodada
              jogada (até {ENTROSAMENTO.teto}) e perde {ENTROSAMENTO.porChegada} por reforço que chega com a temporada andando (a IA joga com{' '}
              {ENTROSAMENTO.ia}). Cansaço: um jogo inteiro gasta uns 44 de energia e o CT &amp; DM devolve +35 a +50 por rodada; abaixo de 70 o
              titular rende menos, e a Prancheta avisa e oferece &quot;Poupar cansados&quot; (a IA e o Auxiliar poupam sozinhos). O criador da
              liga pode jogar pela Prancheta os jogos de quem sumiu. Desempate na tabela: vitórias, saldo, gols pró,
              confronto direto e ordem alfabética.
            </Topico>
            <Topico titulo="Fases finais e fim de temporada">
              Séries A e B: os 4 primeiros dos pontos corridos jogam o Mata-Mata (1º x 4º e 2º x 3º, depois a final), em
              ida e volta. A melhor campanha decide em casa; empate no placar somado vai direto para os pênaltis no jogo de
              volta. Série C: os 8 melhores formam 2 grupos de 4 (ida e volta); os 2 primeiros de cada grupo sobem e os
              líderes fazem a final. Campeão, vice, 3º e 4º ganham taça e premiação. Os 2 últimos da 1ª fase da C caem
              para a zona da Série D: o clube continua na C, mas perde 30% do caixa e a moral vai para 30. No fim da
              temporada, cada técnico escolhe quais veteranos (34 anos ou mais) se aposentam e clica em Estou pronto; o
              criador começa a temporada nova. Na virada todos fazem mais 1 ano: os jovens crescem até o Potencial, de 25
              a 34 anos o jogador fica estável (ou sobe 1) e a partir dos 35 perde força.
            </Topico>
            <Topico titulo="Amistoso e Treino de pênaltis">
              Na Sede (card Prancheta e amistoso), teste seus planos contra qualquer clube da liga, em casa ou fora, sem
              valer pontos nem dinheiro. O Treino de pênaltis vai direto para a marca da cal.
            </Topico>
          </>
        )}
        {secao === 'rpg' && (
          <>
            <Topico titulo="Arquétipos do técnico">
              <ul className="space-y-1">
                {ARQUETIPOS.map(([nome, efeito]) => (
                  <li key={nome}>
                    <span className="text-celeste">{nome}:</span> {efeito}
                  </li>
                ))}
              </ul>
            </Topico>
            <Topico titulo="Traços RPG dos atletas">
              <p className="mb-1">
                Os traços ficam escondidos. Você descobre os dos seus jogadores depois de {JOGOS_PARA_REVELAR_TRACOS} jogos
                oficiais deles pelo clube (entrando em campo; na Prancheta, o "?" com bolinhas mostra quanto falta). Trocou de
                clube, a contagem recomeça. O Olheiro vê os de todo mundo na hora.
              </p>
              <ul className="space-y-1">
                {(Object.keys(INFO_TRACOS) as TracoRPG[]).map((t) => (
                  <li key={t}>
                    <span className={`font-bold ${INFO_TRACOS[t].classeCor}`}>{INFO_TRACOS[t].nome}:</span> {INFO_TRACOS[t].efeito}
                  </li>
                ))}
              </ul>
            </Topico>
            <Topico titulo="Pré-jogo: viagem">
              Fora de casa, a 100 km ou mais, o card da rodada mostra a rota no Mapa do Brasil. Ônibus: barato, -3 de
              energia (-8 acima de 800 km). Voo comercial (padrão): -2. Voo fretado: caro, sem desgaste e +5 de moral.
              O custo sai do caixa quando a rodada fecha. Em 35% das viagens sai uma carta de estrada (foguetório,
              resenha, festa na saída, atraso, feijoada do roupeiro), no dado do jogo do card da rodada. Ao trocar o transporte, o ônibus (pela estrada), o
              avião ou o jatinho (pelo ar) fazem a viagem no mapa; "Ver a viagem" repete.
            </Topico>
            <Topico titulo="Rituais (1 vez cada por temporada)">
              <ul className="space-y-1">
                {LISTA_RITUAIS.map((r) => (
                  <li key={r}>
                    <span className="text-celeste">{RITUAIS[r].nome}:</span> {RITUAIS[r].efeito}
                    {r === 'bicho_dobrado' && ` Série C ${formatarDinheiro(custoBicho('C'))}, B ${formatarDinheiro(custoBicho('B'))}, A ${formatarDinheiro(custoBicho('A'))}.`}
                  </li>
                ))}
              </ul>
            </Topico>
            <Topico titulo="Coletiva contra amigo">
              Pedra-papel-tesoura psicológico: Provocador vence Respeitoso, Respeitoso vence Mind Games e Mind Games vence
              Provocador. Quem ganha leva +3 de moral no jogo; quem perde, -3. As escolhas ficam secretas até a bola rolar.
            </Topico>
            <Topico titulo="Clássicos e Legado">
              Mata-mata com técnico e disputa de leilão (os dois deram 3 lances ou mais pelo mesmo jogador) criam
              rivalidades para sempre: bilheteria em dobro para o mandante, mais cartões e o banner CLÁSSICO. No fim da
              temporada, o ídolo que se aposenta com 4 temporadas ou mais no clube pode ter a camisa aposentada (Sala de
              Troféus) ou virar Auxiliar Técnico (+2 nos jogadores da posição dele, para sempre).
            </Topico>
          </>
        )}
        {secao === 'estadio' && (
          <>
            <Topico titulo="Igualdade inicial">
              Todos começam no Nível 1: Campo Municipal (Alçapão) com {formatarNumero(CAPACIDADE_ARQUIBANCADA[1])}{' '}
              lugares.
            </Topico>
            <Topico titulo="4 setores (níveis 1 a 5)">
              <ul className="space-y-1">
                <li>
                  <span className="text-celeste">Arquibancadas:</span> capacidade{' '}
                  {[1, 2, 3, 4, 5].map((n) => formatarNumero(CAPACIDADE_ARQUIBANCADA[n])).join(' / ')}. Cada nível acima
                  do 1 empurra o time da casa com +0,5% de força (nível 5 = +2%, dentro do teto de +5% do mando).
                </li>
                <li>
                  <span className="text-celeste">Gramado:</span> níveis 1-2 esburacados (jogo físico, risco de lesão
                  dobrado), igual para os dois times; níveis 4-5 tapete (bônus em passe e controle) só para o dono da casa,
                  que conhece o próprio campo. Em campo neutro vale igual.
                </li>
                <li>
                  <span className="text-celeste">CT & DM:</span> recupera energia mais rápido e encurta lesões.
                </li>
                <li>
                  <span className="text-celeste">Iluminação:</span> libera jogos noturnos, bônus de cota de TV e
                  intimidação (Caldeirão).
                </li>
              </ul>
            </Topico>
            <Topico titulo="Obras">
              Só com o campeonato rolando, uma por vez, pagas na hora e prontas em {DURACAO_OBRA_RODADAS} rodadas (na obra da arquibancada o
              público cai 25%). Custo para chegar ao nível 2 / 3 / 4 / 5:
              <ul className="mt-1 space-y-1">
                {SETORES_ESTADIO.map((setor) => (
                  <li key={setor}>
                    <span className="text-celeste">{NOME_SETOR[setor]}:</span> {CUSTO_OBRA[setor].slice(2).map(formatarDinheiro).join(' / ')}
                  </li>
                ))}
              </ul>
              Tudo no máximo custa {formatarDinheiro(custoAteOMaximo({ arquibancada: 1, gramado: 1, ct: 1, iluminacao: 1 }))}: a meta é
              chegar lá depois de 2 a 3 temporadas na Série A.
            </Topico>
          </>
        )}
        {secao === 'liga' && (
          <>
            <Topico titulo="Formato">
              Séries A e B: pontos corridos (turno único: {rodadasPrimeiraFase('A', 'turno_unico')} rodadas; turno e returno:{' '}
              {rodadasPrimeiraFase('A', 'turno_returno')} rodadas). Série C (formato real): 1ª fase em turno único com{' '}
              {rodadasPrimeiraFase('C', 'turno_unico')} rodadas, depois os {SERIE_C.classificadosSegundaFase} melhores formam 2 grupos de 4
              (ida e volta) e os líderes dos grupos fazem a final.
            </Topico>
            <Topico titulo="Mata-mata do G4 (Séries A e B)">
              Os 4 primeiros jogam semifinais (1º x 4º e 2º x 3º) e a Final, com premiação para campeão, vice, 3º e 4º. Ao criar a
              liga dá para escolher pontos corridos puros: aí o 1º da tabela é campeão e os 4 primeiros fazem o pódio.
            </Topico>
            <Topico titulo="Acesso e rebaixamento">
              {regraAcessoRebaixamento()}
            </Topico>
            <Topico titulo="Temporadas infinitas">
              Ao fim da Final: troféus, +1 ano de idade para todos, evolução dos jovens, aposentadoria aos 34+ e uma nova
              temporada começa. Ídolos com 4+ temporadas no clube podem ter a camisa aposentada ou virar Auxiliar
              Técnico.
            </Topico>
            <Topico titulo="Jovens crescem jogando">
              Até 24 anos, no seu clube, os jogos da temporada contam na virada: com 10 jogos ou mais o jovem cresce +1 a
              mais; com menos de 3, cresce 1 a menos (nunca passa do Potencial). A ficha da Prancheta mostra a contagem.
            </Topico>
            <Topico titulo="Manto Sagrado e Pressão da Arquibancada">
              4 vitórias seguidas fora de casa: o time veste o Manto Sagrado e joga fora com +2 de moral até perder longe de
              casa. 3 derrotas seguidas em casa: a torcida liga a Pressão da Arquibancada e o time joga em casa com -3 de
              moral até vencer em casa. Os dois aparecem no aviso antes do apito e na Gazeta.
            </Topico>
          </>
        )}
        {secao === 'tutor' && (
          <div className="flex flex-col items-start gap-4 sm:flex-row">
            <div className="shrink-0 border-4 border-sombra bg-celeste-vivo p-1 shadow-[4px_4px_0_var(--sombra)]">
              <RetratoTutor escala={2} />
            </div>
            <div className="space-y-3">
              <Topico titulo={NOME_TUTOR}>
                O cartola das antigas que dá as dicas no canto da tela, uma vez em cada tela nova. No balão dele, marque &quot;Não
                mostrar mais o Eurico&quot; para ele parar de aparecer (a escolha fica guardada neste navegador).
              </Topico>
              <p className="font-texto text-[14px] font-bold">
                {dicasAtivas ? `O ${NOME_TUTOR} está ligado: ele aparece nas telas que você ainda não viu.` : `O ${NOME_TUTOR} está descansando: ele não aparece mais.`}
              </p>
              <button type="button" className="botao-pixel azul" onClick={reativarDicas}>
                {dicasAtivas ? 'Rever todas as dicas do começo' : `Reativar o ${NOME_TUTOR}`}
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
