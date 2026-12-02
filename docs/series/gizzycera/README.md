# Gizzycera — índice da bíblia

Em 2026-12-01, a série infantil que se chamava *Fofo e a Turma* passou a se chamar **Gizzycera**, com elenco novo e
visual de giz de cera. Esta pasta guarda só o que mudou. Tudo o que não está aqui continua valendo, e fica em
`../fofo-e-a-turma/`.

A pasta antiga **não foi renomeada nem apagada**: o EP001, "O Atchim do Fofo", foi publicado com aquele elenco e
continua registrado lá (`episodes-index.md`, `continuity.md`).

## O que mudou

| Antes (*Fofo e a Turma*) | Agora (Gizzycera) |
|---|---|
| Nome da série: *Fofo e a Turma* | **Gizzycera** |
| Fofo, monstrinho tímido do espirro | **Andy**, lobinho de uns 5 anos, de moletom azul; o espirro continua com ele |
| Nina, a menina dos planos | **Stella**, uns 6 anos, a do "faz de conta que" e da bolsa de abelhinha |
| Pino, o robô juiz, com "Bip!" e recordes | **Nini**, uns 8 anos, menina artesã de avental roxo; **não é robô**: nada de "Bip!" |
| O papel de "adulto que entra no jogo" cabia ao Pino ou a um adulto ocasional | Cabe à **Nini ou ao Andy**, conforme o episódio. **Não há adulto** na série |
| Desenho vetorial, emblema da pipa | Visual de **giz de cera** (papel creme, contorno marrom, textura de giz), só nesta série; logo de adesivo de nuvem com pata, abelha e novelo |

Os três são **só amigos**. Detalhes em [characters.md](characters.md).

## Arquivos desta pasta

| Arquivo | O que tem |
|---|---|
| [characters.md](characters.md) | O elenco novo: triângulo, cartões, jeito de falar, o que cada um ama e nunca deve fazer, quem segura as regras |
| [season-1.md](season-1.md) | Os 12 episódios da temporada com os nomes novos |
| `episodes/ep002-o-bolo-torto/` | O roteiro do EP002, as notas dos portões e as duas leituras G2.5 |
| [storytelling-guide.md](storytelling-guide.md) | Os pilares e as batidas com o triângulo: desejo e necessidade, teste da troca, curiosidade |
| [comedy-guide.md](comedy-guide.md) | O humor de cada um, os tipos que funcionam, as duas camadas e os limites |
| [emotional-guide.md](emotional-guide.md) | Os sentimentos, mostrar antes de dizer, a progressão emocional e as desculpas |
| [episode-template.md](episode-template.md) | O modelo de roteiro literário e o que conferir antes e depois |

## A base de conhecimento do app

O que a série e os outros projetos já aprenderam está em `core/knowledge/`, que o app lê ao gerar e revisar roteiros:
os 15 pilares, a estrutura em batidas, o checklist único de revisão e o livro de lições. As lições próprias da
Gizzycera ficam em `core/knowledge/series/gizzycera/lessons.json`, e o resumo que o prompt recebe em
`core/knowledge/series/gizzycera/serie.md`. Depois de cada episódio, a retrospectiva vira lição com `gizzy learn`
(veja `core/knowledge/README.md`).

## O que continua valendo da pasta antiga

Leia os guias de `../fofo-e-a-turma/` trocando Fofo por Andy, Nina por Stella e Pino por Nini (sem o robô).

- **Portões de qualidade:** `quality-gates.md`, de G0 a G7, e a primeira leitura G2.5 (`docs/roteiros/primeira-leitura.md`).
- **Segurança infantil:** `safety-guide.md`, inteiro e no topo da hierarquia. O espirro no cotovelo agora é do Andy.
- **O mundo:** `world.md`, com a vila, os lugares e as regras do espirro: causa natural visível, ninguém provoca,
  cotovelo sempre, só coisas leves e nunca a solução de um problema emocional.
- **Como contar:** `story-guide.md` (motores, plantar e colher, humor, sem reticências de efeito),
  `educational-guide.md` (3 a 6 anos, cinco pilares) e a hierarquia de `series-bible.md`.
- **Produção e som:** `production-guide.md` (no máximo dois personagens com corpo por cena, 16:9 e 9:16, partes com
  arco próprio) e `audio-guide.md` (direção com intenção, espirro como efeito, música por clima). As vozes de
  trabalho dos personagens novos estão em `characters.md`.
- **Regras de escrita e duração:** `docs/research/2026-12-01-bluey-e-geracao-de-video.md`. A parte B.4 traz as
  regras de escrita e a B.5 a duração (8:00 a 8:20, com 5 partes de 75 a 90 s). A A.7 cuida da abertura, do cartão de
  título e do fecho.

## O que ainda falta decidir

- **Continuidade:** os fatos de `../fofo-e-a-turma/continuity.md` são do elenco antigo. Um `continuity.md` da
  Gizzycera nasce quando o primeiro episódio novo for aprovado no G7. As propostas do EP002 estão nas notas dele.
- **O piloto:** refazer ou não "O Atchim do Fofo" com o elenco novo (veja `season-1.md`).
- **A abertura fixa da série:** a brincadeira e a música. Cada episódio define só o objeto soprado no fim.
- **A narradora:** a voz sem corpo do piloto ainda pode pular o tempo, no máximo duas vezes por episódio (B.4, regra
  9). O EP002 não usa narradora.
