# Fofo e a Turma — índice da bíblia

Esta pasta é a **propriedade intelectual da série**: quem são os personagens, como é o mundo, como as histórias são
contadas e o que já aconteceu. A **plataforma de produção** (o motor Gizzycera, os formatos e os validadores) fica em
`core/` e é genérica: os guias do formato história (`core/formats/story/guide.pt-BR.md`, `episode.pt-BR.md`,
`episode-kids.pt-BR.md`) valem para qualquer série e não recebem nada específico do Fofo. Esta bíblia não repete
aqueles guias; aponta para eles e diz onde a série é mais específica.

O piloto é "O Atchim do Fofo" (`core/examples/sneeze-kite/`).

## Módulos

| Arquivo | O que tem | Quando ler |
|---|---|---|
| [series-bible.md](series-bible.md) | Essência, promessa, identidade e a hierarquia de regras | Sempre, primeiro |
| [characters.md](characters.md) | Personalidades, o triângulo, o que cada um nunca deve fazer, relações, falas, cartões de visual e voz | Ao escrever falas |
| [world.md](world.md) | O mapa da vila, os lugares que existem e os planejados, e as regras do poder do Fofo | Ao escolher onde e como |
| [story-guide.md](story-guide.md) | Motores narrativos, rodízio de protagonista, regras contra repetição, plantar e colher, humor, referências | Ao criar e estruturar o episódio |
| [educational-guide.md](educational-guide.md) | A faixa de 3 a 6 anos, os cinco pilares e o tema de cada episódio | Ao definir o que o episódio ensina |
| [visual-guide.md](visual-guide.md) | Paleta, proporções, expressões e cenas | Ao encenar |
| [audio-guide.md](audio-guide.md) | Vozes, direção com intenção, espirros como efeito, música por clima, notas das pipas | Ao dirigir as vozes e o som |
| [production-guide.md](production-guide.md) | Limites atuais do motor, o processo de produção e como funcionam o 16:9 e o 9:16 | Ao produzir |
| [safety-guide.md](safety-guide.md) | As regras de segurança infantil que nunca mudam | Sempre |
| [continuity.md](continuity.md) | Os fatos oficiais estabelecidos até agora | Antes de escrever qualquer episódio |
| [episodes-index.md](episodes-index.md) | Um registro por episódio, para não repetir conflito, solução ou piada | Antes de propor um episódio |
| [quality-gates.md](quality-gates.md) | Os portões de qualidade G0 a G7 | Em cada etapa |
| [season-1.md](season-1.md) | Os 12 episódios da primeira temporada | Ao planejar |

## Como escrever um episódio novo

1. Leia `series-bible.md`, `safety-guide.md` e `continuity.md`.
2. Consulte `episodes-index.md` e `season-1.md`: escolha um motor, um protagonista e um tema que não repitam os
   últimos episódios.
3. Escreva seguindo `story-guide.md` e `characters.md`, e passe pelos portões de `quality-gates.md` em ordem.
4. Quando o episódio for aprovado, acrescente o registro dele em `episodes-index.md` e os fatos novos em
   `continuity.md`.

## Maturidade da bíblia

O checklist da revisão editorial e onde cada item está:

| Item | Situação | Onde |
|---|---|---|
| Personalidades dos personagens principais | Feito | `characters.md` |
| Regras fundamentais do poder | Feito | `world.md` |
| Limites de comportamento infantil | Feito | `safety-guide.md` |
| Identidade visual inicial | Feito | `visual-guide.md` |
| Identidade sonora inicial | Feito | `audio-guide.md` |
| Estrutura básica dos episódios | Feito | `story-guide.md` |
| Essência e promessa da série | Feito | `series-bible.md` |
| Motores narrativos variados | Feito | `story-guide.md` |
| Limites adicionais do poder | Feito | `world.md` |
| Protagonismo alternado | Feito | `story-guide.md`, `season-1.md` |
| Matriz educacional | Feito | `educational-guide.md` |
| Geografia da vila expandida | Feito | `world.md` |
| Comportamentos proibidos por personagem | Feito | `characters.md` |
| Catálogo de continuidade | Feito | `continuity.md`, `episodes-index.md` |
| Regras contra repetição narrativa | Feito | `story-guide.md`, `episodes-index.md` |
| Regras criativas separadas das limitações técnicas | Feito | `production-guide.md`, hierarquia em `series-bible.md` |
| Composição horizontal e vertical | Feito (regras); falta o quadro de referência desenhado | `production-guide.md`, `visual-guide.md` |
| Gates de qualidade | Feito | `quality-gates.md` |
| Fichas visuais e sonoras dos personagens | Feito (fichas em texto); faltam as folhas de modelo desenhadas | `characters.md`, `audio-guide.md` |
| Primeira temporada planejada | Feito (títulos, protagonistas e temas); os episódios ainda não foram escritos | `season-1.md` |

**Em aberto:**

- as folhas de modelo desenhadas de cada personagem (poses, expressões, giro), geradas com `gizzy sheet`;
- quadros de referência de composição 16:9 e 9:16 (um par de imagens por tipo de cena);
- os guias genéricos do formato em `core/formats/story/` ainda citam o piloto; torná-los neutros é uma tarefa
  separada da plataforma.
