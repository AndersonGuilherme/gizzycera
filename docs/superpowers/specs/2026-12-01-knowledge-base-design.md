# Base de conhecimento do Gizzycera — desenho

Data: 2026-12-01. Plano: `docs/superpowers/plans/2026-12-01-knowledge-base.md`.

## O problema

O que aprendemos em cada episódio (ritmo de fala, primeira leitura, continuidade, segurança, cortes) estava espalhado
em `docs/`, nas notas dos portões e na memória de quem escreveu. O gerador de roteiros (`gizzy new`, `gizzy script`,
o "Gerar com IA" do Studio) não lia nada disso: só o guia do formato. Um erro já corrigido podia voltar no próximo
roteiro escrito pela IA.

## A decisão

Uma pasta **`core/knowledge/`**, versionada no repositório e embarcada no app (o Studio copia `core/` para
`resources/core`; a pasta entra na lista `DATA` de `studio/scripts/stageCore.ts`).

```
core/knowledge/
  README.md                  como a base funciona e como ela cresce (para pessoas; não vai ao prompt)
  index.json                 que documento vale para que tipo de projeto
  oficio/historia.md         os 15 pilares, os 5 mandamentos e o que evitar (histórias)
  oficio/estrutura.md        as batidas do episódio em proporções e a narrativa em duas camadas
  oficio/falas-e-ritmo.md    falas, ritmo, primeira leitura, continuidade e cortes (todos os tipos)
  infantil.md                o que muda para 3 a 6 anos (segurança, autonomia, vocabulário, metas de ritmo)
  adulto.md                  histórias e documentários para o público geral
  aulas.md                   videoaulas (o que veio de docs/guides/lessons-learned.md)
  checklist.json             o checklist único de revisão; cada item é "auto" (o app mede) ou "revisao"
  lessons.json               o livro de lições global
  series/<nome>/lessons.json as lições de uma série embarcada (por exemplo, a Gizzycera)
  series/<nome>/serie.md     o resumo da série que o prompt recebe (elenco, mundo, formato)
```

### Tipos de projeto

`kids` (formato história com público `kids`, no projeto ou na série), `story` (história para o público geral) e
`course` (formato aula). Cada documento, item do checklist e lição diz para que tipos vale.

### Camadas de lições

A pasta embarcada é só de leitura no app instalado (ele a troca a cada versão). Ao ler, da mais específica para a mais
geral:

1. `lessons.json` ao lado do `series.*.json` da pessoa (P001…);
2. o livro da série embarcada com o mesmo nome (`core/knowledge/series/<slug>/lessons.json`, S001…);
3. o livro pessoal (`GIZZY_KNOWLEDGE_DIR`: o Studio instalado aponta para `<userData>/knowledge`, como
   `%APPDATA%\gizzycera\knowledge`; o CLI usa `~/.config/gizzycera/knowledge`), U001…;
4. o livro global embarcado (`core/knowledge/lessons.json`, L001…).

Ao gravar: com série, ao lado do arquivo da série; sem série, no livro pessoal. Só `--embarcada` (a equipe, no
repositório) grava na pasta embarcada.

### O livro de lições só cresce

- Cada lição tem `id` (L001… no global, S001… numa série), data, origem, o que aconteceu, a regra, o porquê, como se
  confere (`auto` ou `revisao`), a gravidade (`alta`, `media`, `baixa`) e para que tipos vale.
- Nunca se apaga uma lição: uma regra que mudou vira `substituida` com `replacedBy`, e a nova fica `ativa`.
- O leitor recusa um livro com id repetido, ids fora de sequência (um buraco é uma lição apagada) ou uma substituição
  que aponta para uma lição que não existe. Um teste trava o tamanho mínimo do livro global.

### O app usa a base

- **Gerar e revisar roteiros:** `GenerateScript` e `ReviseScript` recebem uma `KnowledgeBase` (porta). O prompt ganha
  a seção `# Knowledge base`, depois do guia do formato: os documentos do tipo, os itens do checklist e as lições
  ativas, com as da série primeiro e as de gravidade alta antes. O limite é de **18 000 caracteres** (uns 4 500
  tokens); o que não cabe fica de fora em ordem inversa de prioridade, e o prompt diz quantas lições ficaram de fora.
- **Autorrevisão:** depois que o roteiro passa no check, uma chamada a mais pede à IA que confira o roteiro contra o
  checklist e as lições, com as medições automáticas na mão, conserte o que falha e diga o que ficou em aberto. Se a
  resposta revisada não passar no check, fica o roteiro anterior. O relatório vai para
  `output/revisao-do-roteiro.md`. O CLI liga a autorrevisão por padrão (`--sem-revisao` desliga); o Studio passa a
  usá-la pelo mesmo caminho do core.
- **Medições automáticas** (`gizzy qa craft <pasta>`, que também alimentam a autorrevisão): palavras por frase
  (mediana e parcela de até 4 palavras no infantil), falas longas de criança, reticências, duração estimada de cada
  parte (60 a 90 s), quem fala antes de ser apresentado, fala em outra língua sem tradução, pausa entre falas e planos
  parados demais (quando há `output/props.json` do `gizzy build`). Nada disso entra no `gizzy check`: a saída dele e
  as referências de render não mudam.
- **Registrar lições:** `gizzy learn add` (uma lição por vez), `gizzy learn retro <retrospectiva.md>` (todas as
  lições de uma retrospectiva) e `gizzy learn template <pasta>` (cria a `retrospectiva.md` do episódio), além de
  `gizzy learn list`. Sem `--serie`, a lição vai para o livro global.

## O que fica fora

- Nenhum contexto pessoal (parentesco do elenco, marca, dados pessoais) entra na base.
- Os guias longos da série continuam em `docs/series/`; a base aponta para eles e embarca só resumos.
- A checagem de continuidade de fatos (a bateria que subiu de 5% para 7%) é item de revisão, não medição.
