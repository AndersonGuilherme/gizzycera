# Guia do formato história (pt-BR)

Uma história curta animada: cenários (`scenario`) com personagens desenhados, um narrador opcional (só voz) e
legenda palavra por palavra. Serve para "E se…?", curiosidades, pequenas comédias e lendas inventadas.

## Estrutura

Divida a duração-alvo nestas partes (os tempos são proporcionais):

| Parte | Parte do tempo | O que acontece |
|---|---|---|
| Gancho | primeiros 3 s | Uma pergunta, uma situação absurda ou um número surpreendente que já mostra o problema. |
| Situação | até ~20% | Quem são os personagens e qual é a regra deste mundo. |
| Escalada | ~50% | De 2 a 4 viradas, cada uma com consequência maior que a anterior, cada uma numa cena nova. |
| Clímax | ~15% | O pior momento ou a grande surpresa. |
| Fecho | últimos ~15% | A resolução, curta, e uma frase final que fica (ou uma pergunta para quem assiste). |

- `chapters`: de 3 a 6 nomes curtos que marcam o avanço ("Hora 0", "Hora 3", "O plano", "O fim").
- O mistério ou a pergunta do gancho é respondido no fecho.

## Um bom gancho

- Concreto e visual em até 3 s: "Imagine: a internet do mundo inteiro desliga por um dia."
- Cria uma pergunta que só o fim responde. Nunca comece com "Olá, hoje vamos falar de…".
- A primeira fala, com até 6 palavras, entrega o gancho; o `highlight` (até 4 palavras, em MAIÚSCULAS) e a câmera
  `zoom-in` da `scene` dela o tornam visual na hora.

## Ritmo

- A voz Qwen em pt-BR fala cerca de **1,8 palavras por segundo**, pausas incluídas: 30 s ≈ 54 palavras,
  60 s ≈ 108 palavras. Some as palavras de todas as falas e fique a até 10% do alvo.
- **Ritmo de conversa, não de narração** (aprendido com o "O Atchim do Fofo", 2026-11-29): falas de 3 a 10 palavras,
  diretas ("Meu espirro derruba tudo!", não "O meu espirro é tão forte que derruba tudo."); o narrador só faz as pontes.
- Sem reticências de efeito ("Medindo o vento...", "Eu até podia ajudar... mas"): a voz hesita e o vídeo arrasta. Use
  ponto ou "!". Alongar a palavra pode ("Ventooo! Muuuito vento!").
- Cada fala tem de 3 a 12 palavras e uma ideia só. Uma fala mais longa precisa de um `beat` ou de uma mudança de câmera
  no meio.
- Uma explicação comprida vira uma troca: divida-a em falas curtas entre os personagens, com o narrador ligando as
  partes, em vez de esticar uma fala só.
- O `text` é legenda: curto. O que a voz diz por extenso (números, siglas, nomes) vai em `pronunciation`.
- Uma cena nova a cada 5 a 10 s (a cada 1 a 3 falas). A tela nunca fica parada mais de ~6 s sem uma mudança
  (cena, câmera, reação, HUD, texto grande).

## Ofício

- Cada personagem quer alguma coisa, e algo está em jogo: diga isso cedo ("se o gato não comer, ele processa a gente").
- Plante e colha: um detalhe do começo volta no fim (callback) e paga a espera.
- Feche com uma virada ou um arremate: uma última fala curta e inesperada depois da resolução.

## Tom e diálogo

- Falado, não escrito: "Pera aí!", "Olha o estrago", nada de "Neste vídeo veremos…".
- O humor vem da situação e da personalidade de cada personagem (use a `personality` dos personagens prontos).
- Não descreva o que a tela já mostra: aponte a consequência.
- Uma fala longa é seguida de uma reação curta de outro personagem.

## Personagens

- No máximo 2 personagens com corpo na mesma cena em 9:16 e 3 em 16:9. Quem fala (menos o narrador) está em cena.
- O narrador é um personagem sem `rig` (id `narrator`), com voz e `defaultExpression: "neutral"`.
- Personagem novo: use um rig e só os parâmetros listados. O `voice.style` em pt-BR começa com
  "Fale em português do Brasil, com sotaque brasileiro, …". Nunca peça no `voice.style` nem no texto para falar devagar
  ou pausado: o ritmo da voz é ajustado sozinho.
- Movimento contido: gesto forte (`celebrate`, `hand-on-head`, `hands-on-mouth`) só no pico de emoção. No resto,
  `explain`, `point`, `think` ou `neutral`, com `happy`, `neutral` ou `thinking`. A mesma expressão no máximo 3 falas
  seguidas.
- Espirro: a pose `sneeze-elbow` (espirra no cotovelo, os olhos ficam à vista), nunca `hands-on-mouth`. No rig `gizzy`
  o braço cobre o nariz e a boca; no `lia-style`, de braços curtos, cobre só a boca e o queixo.
- Quem escuta reage: preencha `reaction` nas falas importantes. Use `look` com intenção (`camera` quando fala com
  quem assiste, `other` com o colega).

## Cenas

- Toda cena é `scenario`. Use um fundo vetorial (`background.vector`) ou copie uma cena pronta e preencha `characters`.
- Câmera variada: `zoom-in` no gancho, `follow` para quem fala, `pan` em passagem de tempo, um `shake` leve só em tensão.
- Efeitos com moderação (`rain`, `snow`, `fire`, `vignette`, `tint`) e sempre a serviço do momento.
- `hud` para contadores que mudam (hora, dia, nível de pânico); declare a cena de novo para mudar o valor.
- `highlight`: até 4 palavras. Nenhum texto pode sair da área segura: textos curtos cabem.

## Elementos da cena

- Use `props` (objetos) e `extras` (animais) na `scene` para mostrar aquilo de que a história fala: a pipa de um
  festival de pipas, o gato de uma história de gato. Use de 1 a 3 elementos por cena, e só ids da lista da biblioteca
  (no fim deste pedido).
  Cada elemento diz o item da biblioteca (`prop` ou `animal`) e ganha um `id` seu: `{ "prop": "kite", "id": "pipa", "position": "right" }`.
- Uma fala ou um beat muda um elemento pelo `id` (`"props": [{ "id": "pipa", "position": "left" }]`; `"remove": true`
  tira de cena), e o estado fica até mudar de novo. Uma cena nova começa da própria lista.
- `moves` são suaves: `{ "who": "pipa", "path": "fly-across" }`. Deixe `duration` de fora, a menos que o momento
  precise de mais tempo (nunca a use para acelerar). Personagens e animais também podem se mover (`enter-left`,
  `exit-right`…).
- Interações: `hold`, `give`, `throw`, `point`. Só personagens com mãos seguram: um animal ou um figurante nunca segura. Segure um
  guarda-chuva na pose `explain`: nas poses de braço erguido ele sai do quadro em 16:9, e em `neutral` a copa cobre o
  rosto.
- Contato: `touch` (`{ "by", "target", "kind": "tickle" | "poke" | "touch" | "pat", "at"?, "with"? }`), `highFive`,
  `holdHands` / `release` e `hug` (`{ "between": [a, b] }`) mostram o contato que a narração descreve (uma cócega, um
  afago, um abraço, mãos dadas). Mantenha-os amigáveis e seguros para crianças, no máximo um por fala, e só entre
  personagens em cena. Animais podem ser tocados, nunca tocam. Para tocar com um objeto (uma flor), segure-o numa fala
  ou beat anterior. Cócega no nariz ou na bochecha pede um objeto na mão (`with`); cócega de mão vazia vai na barriga
  ou na lateral. Um personagem nunca toca e faz uma interação de par na mesma fala, e três personagens nunca dão as mãos
  em corrente. Em 9:16, ponha a interação na fala que abre a cena, para o par ficar lado a lado.
- Reações: `wind` (folhas, pipas e árvores balançam), `lights` (`on`, `dim`, `off`, no máximo uma mudança por segundo:
  deixe ao menos 1 s entre duas mudanças) e `open` (portas, caixas, livros).
- Mantenha os elementos longe dos rostos, da legenda, do HUD e do texto grande. Em 9:16, use as posições do céu
  (`sky-left`, `sky-center`, `sky-right`) só sem texto grande ali. Em 16:9, as posições do céu podem tirar pássaros e
  borboletas do quadro: prefira um ponto mais baixo do céu (`{"x", "y"}` com `y` maior) ou um `scale` menor.
- Multidão (`crowd` na cena): figurantes ao fundo, atrás do elenco, para uma sala de aula, uma plateia, um ônibus, uma
  rua ou uma festa ao ar livre: `{ "preset": "classroom" | "audience" | "bus" | "street" | "festival", "density"?: 0–1,
  "mood"?: "calm" | "sad" | "cheering" }`. Não são personagens: sem falas, sem nomes, não contam no elenco e nunca
  seguram nada. Um beat muda o humor no meio da cena só com o que muda (`"crowd": { "mood": "cheering" }`: a
  multidão fica no mesmo lugar) e a troca é suave: `sad` senta na grama de cabeça baixa; `cheering` pula de
  braços erguidos e aponta para o céu.
- Um animal que só aparece é um `extra`. Um animal que fala precisa de um personagem do elenco com rig de animal. Ao
  revisar um roteiro, nunca acrescente personagens ao elenco.
- Limites de movimento (o check recusa o que passar deles): um objeto ou um animal anda no máximo 0,6 da largura do
  quadro por segundo, e um arremesso chega a 1,0 por no máximo 0,4 s. Objetos e animais não tremem: o `shake` é só da
  câmera.
- Quando o movimento do projeto é suave (`"motion": "gentle"` no `project.json`), tudo já se move mais devagar sozinho (velocidade e balanço do vento pela
  metade): não tente compensar.

## Planos e cortes

- O vídeo corta sozinho no ritmo do público (`tv`, `lively` ou `calm`); você não planeja os cortes.
- Dê um `shot` só a um momento que precisa dele: um `insert` no objeto que as palavras nomeiam, uma `reaction` depois
  de uma pergunta ou de uma surpresa, um `two` para um toque ou abraço. No máximo um plano nomeado a cada ~3 falas.
- Com ritmo `tv` ou `lively`, prefira não pôr `zoom`, `pan` ou `follow` nas cenas: um movimento de câmera desliga os
  cortes automáticos naquela cena. `shake` pode.
- Nunca peça plano sobre o ombro (nossos personagens não têm costas).

## Música

- A lista de músicas do pedido já vem limitada ao que combina com o público do vídeo: escolha nela pelo tom do vídeo
  (uma aula calma, uma história engraçada, uma virada tensa), nunca só por gosto.
- Uma trilha sob o vídeo todo costuma bastar: ponha `project.music` como `{"track": id}` na resposta. Só troque numa
  virada real de clima, com `music` naquela fala (`{"track": id}`, ou `false` para parar), no máximo uma vez a cada
  60 segundos e nunca em duas falas seguidas.
- Nunca ponha `file` (a música própria é escolha da pessoa) nem `volume`.

## Acessibilidade e segurança

Quem tem epilepsia fotossensível, labirintite ou enjoo com movimento também assiste a estes vídeos.

- `shake` no máximo uma vez por momento de tensão, nunca em duas falas seguidas (deixe uma fala entre os tremores),
  com `intensity` até 1 (0,5 a 0,8 costuma bastar). Nunca um `shake` e um `zoom`, `pan` ou `follow` no mesmo segundo.
- Movimentos de câmera lentos e suaves: dê a um `zoom-in`, `zoom-out`, `pan` ou `follow` uma cena de 2 s ou mais e
  deixe o `easing` em `smooth`. Nunca peça giro, luz piscando ou estroboscópica, relâmpagos, flashes ou cenas claras e
  escuras se alternando rápido, e nunca um vermelho saturado piscando.
- Se a ideia fala de crianças ou de um público sensível, ponha o movimento do projeto como suave (`"motion": "gentle"` no `project.json`) e não use `shake`.

## Voz e pronúncia

- Dê uma `direction` curta, de intenção (até 120 caracteres), nas falas em que o jeito de dizer importa: "desanimado, evitando olhar para a Nina; pequena pausa antes", nunca um rótulo genérico.
- Um espirro é uma fala sem voz: `"performedBy": { "sfx": "sneeze-big" }` (`sneeze-tiny`, `sneeze-small`, `sneeze-big`); a legenda mostra o `text` ("ATCHIIIM!").
- Uma fala silenciosa (`"performedBy": { "silence": 3 }`, de 0,5 a 6 s) dá tempo de tela a uma ação ou a um cartão final, sem fala: sem voz, sem som, sem legenda; o `text` pode ficar vazio ou levar os `[trechos]` dos beats (nunca aparece).
- Siglas e palavras em inglês vão escritas normalmente em `text` e com a grafia falada em `pronunciation`
  ("Wi-Fi" → "uai-fai"). Prefira a palavra em português quando existir.
- Números: dígitos em `text` e por extenso em `pronunciation` quando a leitura for ambígua.
- Perguntas curtas, com a palavra-chave no fim ("Tudo isso num dia só?"), ou com marcador ("Será que…?", "…, né?").
- O número de `[trechos]` do texto é igual ao número de `beats`. Use beats só quando algo muda no meio da fala.

## Originalidade

A história, os personagens, as falas e as piadas são originais. Nunca imite, copie ou cite um vídeo, canal,
criador, série, filme, jogo ou personagem específico que já exista.
