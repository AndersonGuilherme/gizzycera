# Base de conhecimento

O que o Gizzycera já aprendeu sobre contar histórias e fazer vídeos, num lugar só. O app lê esta pasta ao gerar e ao
revisar roteiros com IA (`gizzy new`, `gizzy script`, o "Gerar com IA" do Studio) e ao medir um roteiro
(`gizzy qa craft`). Ela vai junto com o app instalado.

Este README é para pessoas; o prompt recebe os outros arquivos.

## O que tem aqui

| Arquivo | O que é | Vale para |
|---|---|---|
| `index.json` | Que documento vale para que tipo de projeto | — |
| `oficio/historia.md` | Os 15 pilares, os 5 mandamentos e o que evitar | Infantil e história |
| `oficio/estrutura.md` | As nove batidas em proporções, as partes curtas, plantar e colher, as duas camadas | Infantil e história |
| `oficio/falas-e-ritmo.md` | Primeira leitura, continuidade, falas, ritmo medido, cortes e voz | Todos |
| `infantil.md` | 3 a 6 anos: brincadeira, autonomia, segurança, metas de ritmo, humor em duas camadas | Infantil |
| `adulto.md` | Começo que situa, fatos e época, continuidade | História para o público geral |
| `aulas.md` | Videoaulas | Aula |
| `checklist.json` | O checklist único de revisão: `auto` (o app mede) ou `revisao` (IA ou pessoa julga) | Por item |
| `lessons.json` | O livro de lições global | Por lição |
| `series/<nome>/serie.md` | O resumo de uma série embarcada | Episódios da série |
| `series/<nome>/lessons.json` | As lições dessa série | Episódios da série |
| `retrospectiva-modelo.md` | O modelo que `gizzy learn template` copia | — |

**Tipos de projeto:** `kids` (história com público infantil, no projeto ou na série), `story` (história para o público
geral) e `course` (aula).

## Camadas

Esta pasta vai com o app e é **só de leitura** para quem usa o app: o app instalado a troca a cada versão. As lições
se somam ao ler, da mais específica para a mais geral:

1. `lessons.json` ao lado do arquivo da série da pessoa (`series.pt-BR.json`), ids P001…;
2. o livro que esta pasta embarca para a série com o mesmo nome (`series/<nome-em-minúsculas-com-hífen>/`), ids S001…;
3. o livro pessoal da pessoa (`GIZZY_KNOWLEDGE_DIR`; no Studio instalado, a pasta `knowledge` dos dados do app, como
   `%APPDATA%\gizzycera\knowledge`; no CLI, `~/.config/gizzycera/knowledge`), ids U001…;
4. o livro global desta pasta, ids L001….

Assim qualquer série, de qualquer pessoa, aprende também, e nada que a pessoa grava se perde numa atualização.

## O livro de lições só cresce

- Uma lição tem `id`, `date`, `origin`, `kinds`, `outcome` (`erro` ou `acerto`), `what` (o que aconteceu), `rule`
  (a regra), `why`, `check` (como se confere), `checkMode` (`auto` ou `revisao`), `severity` (`alta`, `media`,
  `baixa`), `status` (`ativa` ou `substituida`) e, quando o app mede, `craft` (o id da medição).
- **Nunca apague uma lição.** Uma regra que mudou vira `substituida`, com `replacedBy` apontando para a nova.
- Os ids seguem em sequência em cada livro (L, U, S ou P mais três dígitos). O app recusa um livro com id repetido, com
  buraco na sequência (sinal de lição apagada) ou com substituição para uma lição que não existe.

## Como uma lição nova entra

Depois de assistir a um episódio:

1. `gizzy learn template <pasta-do-projeto>` cria `retrospectiva.md` no projeto;
2. escreva uma seção `## Lição:` por coisa que funcionou ou não;
3. `gizzy learn retro <pasta>/retrospectiva.md [--serie <series.json>]` acrescenta as lições ao livro.

Para uma lição só: `gizzy learn add --regra "…" --aconteceu "…" --porque "…" --conferir "…" [--gravidade alta]
[--tipos infantil,historia] [--origem "EP003"] [--substitui L012] [--serie <series.json>]`.
`gizzy learn list [--serie <series.json>] [--tipo infantil]` mostra as lições que valem.

Com `--serie`, a lição vai para o `lessons.json` ao lado do arquivo da série; sem ela, para o livro pessoal. Só a
equipe, trabalhando no repositório, grava nesta pasta, com `--embarcada`: a lição entra no livro global (ou no da série
embarcada) e vai para todo mundo na próxima versão do app.

## Onde está o resto

A bíblia completa das séries fica em `docs/series/`; a pesquisa de ritmo em
`docs/research/2026-12-01-bluey-e-geracao-de-video.md`; a primeira leitura em `docs/roteiros/primeira-leitura.md`.
