# Índice de episódios

A memória da série: um registro por episódio. **Antes de escrever um episódio novo, consulte este índice** para que o
conflito central, a solução e as piadas recorrentes não repitam os de episódios recentes, e para que o motor, o
protagonista e o tema variem (veja `story-guide.md`). Quando um episódio é aprovado, o registro dele entra aqui e os
fatos novos entram em `continuity.md`.

## Campos

| Campo | O que é |
|---|---|
| `id` | EP001, EP002… |
| `title` | O título do episódio |
| `status` | `draft`, `approved` ou `published` |
| `protagonist` | Quem mais precisa aprender, decidir ou mudar |
| `narrativeEngine` | `descoberta`, `invencao`, `comedia-de-erros`, `emocional`, `inversao-de-papeis` ou `aventura-fantastica` |
| `primaryTheme` | O tema principal (`educational-guide.md`) |
| `secondaryTheme` | O tema secundário, ou `null` |
| `centralConflict` | O problema, em uma frase |
| `resolution` | Como a turma resolve, em uma frase |
| `locations` | Os lugares de `world.md` |
| `recurringGags` | As piadas que voltam |
| `canonIntroduced` | Os fatos novos que o episódio cria (também em `continuity.md`) |
| `newAssets` | Os objetos, fundos, sons ou poses novos que o episódio pediu à biblioteca |

## Episódios

### EP001 — O Atchim do Fofo

```json
{
  "id": "EP001",
  "title": "O Atchim do Fofo",
  "status": "published",
  "protagonist": "fofo",
  "narrativeEngine": "emocional",
  "primaryTheme": "autoaceitação",
  "secondaryTheme": "contagem e quantidades",
  "centralConflict": "Sem vento, a Festa das Pipas vai acabar, e o Fofo tem medo de que o espirro dele estrague tudo de novo.",
  "resolution": "O Fofo mira o espirro que a borboleta traz, aprende a dosar a força esperando o espirro certo e desfaz o nó das pipas com a ajuda dos amigos.",
  "locations": ["feira", "casa do Fofo", "rua da vila", "campo do festival", "céu da noite"],
  "recurringGags": ["Ops, desculpa", "planos A, B e C da Nina", "Bip! e os recordes do Pino", "o livro-escudo do Pino", "regra número 27"],
  "canonIntroduced": [
    "a escala de força do espirro, de formiguinha a elefante",
    "a corrente de ar suave que fica depois do espirro",
    "a borboleta como gatilho natural do espirro",
    "o livro de regras do Pino como escudo anti-espirro",
    "o recorde mundial da vila: 12 pipas"
  ],
  "newAssets": [
    "efeitos sonoros de espirro (bem pequeno, pequeno, grande)",
    "notas das pipas (1 a 12) e rajada de vento",
    "pose de espirro no cotovelo",
    "o povo do festival (triste e comemorando)"
  ]
}
```
