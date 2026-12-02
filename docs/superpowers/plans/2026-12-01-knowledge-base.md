# Base de conhecimento — plano

Desenho: `docs/superpowers/specs/2026-12-01-knowledge-base-design.md`. Registro de andamento:
`.superpowers/sdd/2026-12-01-knowledge-base/progress.md`.

Regras: TDD; arquivos de até 150 linhas, funções de até 20, profundidade 1, sem `else`, até 3 parâmetros;
`npm run verify` verde; commits por caminho; não mexer em `core/examples/bolo-torto/`, `core/examples/copy-1250/`
nem no código de biblioteca e rigs que outro agente está mudando.

## Tarefas

1. **Conteúdo da base** (`core/knowledge/`): os documentos de ofício, infantil, adulto e aulas; o checklist único; o
   livro global com as lições já aprendidas; o livro e o resumo da série Gizzycera. Docs da série que faltavam
   (`comedy-guide.md`, `emotional-guide.md`, `storytelling-guide.md`, `episode-template.md`) em
   `docs/series/gizzycera/`.
2. **Domínio** (`src/domain/knowledge/`): tipos de projeto, lição e livro (só cresce), seleção com limite de
   caracteres, texto da seção do prompt, leitura da retrospectiva. Testes primeiro.
3. **Medições** (`src/application/use-cases/craft/`): as medições automáticas sobre um `Project`; `gizzy qa craft`.
4. **Porta e adaptador:** `KnowledgeBase` (application/ports) e `DiskKnowledgeBase` (infrastructure), com as camadas
   global, série embarcada e pasta da série; schemas zod do índice, do checklist e do livro.
5. **Prompts:** a seção `# Knowledge base` em `scriptRequest` e `revisionRequest`; `GenerateScript`, `ReviseScript` e a
   estimativa recebem o lugar do projeto (formato, público, série). Teste novo do prompt com a base; o hash antigo
   continua (sem base, o prompt não muda).
6. **Autorrevisão:** uma chamada depois do roteiro válido; relatório; recua para o roteiro anterior se a revisão
   quebrar o check; entra na estimativa.
7. **Registrar lições:** `gizzy learn add | retro | template | list`.
8. **Embarcar:** `knowledge` na lista `DATA` do `stageCore.ts`; a composição passa a base ao gerador e ao revisor (o
   Studio usa a mesma composição).
9. **Verificação final:** `npm run verify` no core e no studio; renders e exemplos intocados.
