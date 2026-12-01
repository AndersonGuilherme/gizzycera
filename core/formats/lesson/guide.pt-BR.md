# Guia do formato aula (pt-BR)

Uma aula é um **episódio de investigação**: um mistério aparece no começo e é resolvido aos poucos, pista por pista.
Vale para programação, matemática, história ou culinária: muda o mistério, não o formato. Os apresentadores (no
máximo 2 com corpo, por padrão Lia e Téo, `lia` e `teo`) ficam ao lado do conteúdo, que ocupa as cenas de aula
(`title`, `card`, `code`, `terminal`, `quote`, `chart`, `symptoms`, `graph`, `versus`, `table`, `inbox`, `talk`).
Uma cena `scenario` com os dois pode abrir e fechar a aula.

## Estrutura

Os tempos abaixo valem para ~5 min; numa aula mais curta, use menos pistas (no mínimo uma) e encurte cada parte.

| Capítulo | Parte do tempo | Função | Cena típica |
|---|---|---|---|
| O desastre | primeiros ~8% | Gancho: o problema aparece em até 8 s e vira uma pergunta | `card` (`ticket`), `inbox`, `scenario`, `title` |
| O suspeito | ~15% | O objeto de estudo e por que ele "parece certo" | `code`, `terminal` com testes passando |
| As pistas | ~50% | Cada pista é um conceito, descoberto num caso concreto | `code`, `terminal`, `card`, `graph`, `table` |
| A pausa | dentro de uma pista | Quem assiste tenta achar antes da revelação | `holdAfter` de 2 a 3 s ("Ache o bug") |
| A lição | ~15% | O padrão por trás das pistas e a frase-chave (uma vez) | `symptoms`, `versus`, `quote` |
| Desafio | últimos ~7% | Um exercício para agora e o gancho da próxima aula | `card` (`challenge`, `next`), `talk` |

- `chapters`: os nomes curtos dos capítulos, em ordem; os capítulos de pistas podem ser vários.
- O mistério do começo é fechado explicitamente no fim ("agora o cupom faz sentido").

## Didática

- Um conceito central por aula; as pistas são facetas dele.
- Todo conceito aparece primeiro num caso concreto e só depois ganha nome ("isso tem nome: **rigidez**").
- Uma descoberta a cada 10 a 20 s: troca de cena, revelação, teste falhando ou passando.
- Varie o gancho: um incidente, uma pergunta polêmica, um desafio, um número surpreendente, um "e se…".
- Rigor: toda regra usada no raciocínio é dita. Causas são causas comuns, não únicas. Caso inventado leva o aviso
  "Cenário simulado para fins didáticos" na tela (por exemplo, o `note` do `inbox`).

## Ritmo

- A voz Qwen em pt-BR fala cerca de **1,8 palavras por segundo**, pausas incluídas: 60 s ≈ 108 palavras,
  5 min ≈ 540 palavras. Some as palavras de todas as falas e fique a até 10% do alvo.
- Cada bloco de código novo (a pausa de leitura) e cada `holdAfter` tomam ~6 s: desconte ~11 palavras do alvo para
  cada um.
- **Ritmo de conversa, não de narração** (aprendido com o "O Atchim do Fofo", 2026-11-29): falas de 3 a 10 palavras,
  diretas ("Meu espirro derruba tudo!", não "O meu espirro é tão forte que derruba tudo."); o narrador só faz as pontes.
- Sem reticências de efeito ("Medindo o vento...", "Eu até podia ajudar... mas"): a voz hesita e o vídeo arrasta. Use
  ponto ou "!". Alongar a palavra pode ("Ventooo! Muuuito vento!").
- Cada fala tem de 3 a 12 palavras e uma ideia só. Uma fala mais longa precisa de um `beat` (um destaque, uma revelação)
  no meio, e é seguida de uma reação curta do outro.
- Uma explicação comprida vira uma troca: divida-a em falas curtas entre os apresentadores, com o narrador
  (quando houver) ligando as partes, em vez de esticar uma fala só.
- Nunca peça no `voice.style` nem no texto para falar devagar ou pausado: o ritmo da voz é ajustado sozinho.
- O `text` é legenda: curto, com o nome técnico. O que a voz diz por extenso vai em `pronunciation`.
- Código novo na tela ganha uma pausa de leitura automática (4 a 9 s). Não narre por cima: a fala seguinte traz a
  consequência. Código com até ~20 linhas curtas.

## Ofício

- Algo está em jogo desde o gancho: um cliente perdido, um prazo, uma conta errada. Diga o que se perde se ninguém
  resolver.
- Plante e colha: o detalhe estranho do começo (o número, o e-mail, o teste verde) é a chave da solução.
- Feche com um arremate: depois do desafio, uma última fala curta e bem-humorada de quem perguntou.

## Diálogo

- Dois profissionais, não professora e aluno: quem pergunta tem boas ideias e às vezes escolhe a solução que parece
  certa; quem explica também é desafiado e pode dizer "depende".
- Falado, não escrito: "Percebeu o padrão?", "Pera aí!". Não leia o código linha a linha.
- Quem escuta reage (`reaction`); o olhar tem intenção (`look`: `camera` quando fala com quem assiste, `other` com o
  colega, `content` para a cena). Pergunta para quem assiste é `look: "camera"`.
- Frase-chave uma vez só, no fim. Nada de piada que depende de meme do momento.
- Movimento contido: `explain`, `point`, `think`, `neutral` e as expressões `happy`, `neutral`, `thinking`; `surprised`,
  `worried` e `confused` só quando a fala pede; `celebrate` e `excited` quase nunca. A mesma expressão no máximo 3
  falas seguidas.

## Cenas e beats

- Use os `[trechos]` e os `beats` para revelar itens (`shown`), destacar linhas do código (`highlight`) ou mostrar a
  saída do terminal (`lines`). O número de `[trechos]` é igual ao número de `beats`.
- `terminal`: linhas de até ~52 caracteres, com `tone` `ok`, `fail` ou `dim`.
- `table`: `columns` são só as colunas das células (a coluna do `label` não tem cabeçalho).
- `graph`: nós vizinhos à esquerda, à direita ou na diagonal; nós alinhados na vertical e próximos escondem a seta.

## Elementos da cena

- Os elementos só aparecem nas cenas `scenario` (a abertura e o fecho com os apresentadores). Use `props` (objetos) e
  `extras` (animais) para mostrar aquilo de que a aula fala: o livro de uma aula de história, o bolo de uma aula de
  receita. Use de 1 a 3 elementos por cena, e só ids da lista da biblioteca (no fim deste pedido).
  Cada elemento diz o item da biblioteca (`prop` ou `animal`) e ganha um `id` seu: `{ "prop": "book", "id": "livro", "position": "right" }`.
- Uma fala ou um beat muda um elemento pelo `id` (`"props": [{ "id": "livro", "position": "left" }]`; `"remove": true`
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
  seguram nada. Um beat muda o humor no meio da cena (`"crowd": { "preset": "festival", "mood": "cheering" }`, com o
  mesmo `preset`, `density` e `seed`) e a troca é suave: `sad` senta na grama de cabeça baixa; `cheering` pula de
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
  (calma para explicar, mais leve num exemplo, uma pausa num ponto sério), nunca só por gosto.
- Uma trilha sob o vídeo todo costuma bastar: ponha `project.music` como `{"track": id}` na resposta. Só troque numa
  virada real de clima, com `music` naquela fala (`{"track": id}`, ou `false` para parar), no máximo uma vez a cada
  60 segundos e nunca em duas falas seguidas.
- Nunca ponha `file` (a música própria é escolha da pessoa) nem `volume`.

## Acessibilidade e segurança

- A aula mantém a câmera calma: nada de `shake` nos cenários da aula, a não ser que o momento peça mesmo (`intensity`
  até 1, nunca em duas falas seguidas), e dê a um movimento de câmera uma cena de 2 s ou mais.
- Nunca peça elementos piscando ou estroboscópicos, cenas claras e escuras se alternando rápido ou um vermelho
  saturado piscando. Para crianças ou um público sensível, ponha o movimento do projeto como suave (`"motion": "gentle"` no `project.json`).

## Voz e pronúncia

- Termos em inglês e nomes de código: o nome técnico em `text` e a forma falada em `pronunciation`
  ("checkout" → "chéc-áuti", `dryRun` → "drai ran"). Prefira o termo em português quando existir.
- Números: dígitos em `text`, por extenso em `pronunciation` ("R$ 10" → "dez reais").
- Siglas soltas embolam ("IA" → "inteligência artificial" em `pronunciation`).
- Perguntas curtas, com a palavra-chave no fim, ou com marcador ("Será que…?", "…, né?").

## Originalidade

O mistério, os exemplos, as falas e qualquer personagem novo são originais. Nunca imite, copie ou cite um vídeo,
canal, criador, curso, série ou personagem específico que já exista.
