# Gizzycera em giz de cera — plano

Design: `docs/superpowers/specs/2026-12-01-gizzycera-crayon-design.md`. Trabalho direto na `main` em
`~/dev/tchr/aulas`, commit por caminho (`git add <caminhos>` e `git commit -m "..." -- <caminhos>`), sem push.
Ledger: `.superpowers/sdd/2026-12-01-gizzycera-crayon/progress.md`.

**Regras de todo passo:** TDD (teste falhando antes do código); `cd core && node --test <arquivo>` no foco e
`npm run verify` antes de cada commit; os baselines `test/presentation/scenes/*RenderBaseline.test.ts` e
`test/examples.test.ts` sem mudança; arquivos ≤ 150 linhas, funções ≤ 20 linhas, sem `else`, profundidade 1,
≤ 3 parâmetros. Nunca tocar `core/examples/copy-1250/` nem a branch `aulas-wip-2026-11-29`.

## Tarefas

1. **Configuração.** `SeriesLook.drawing` (tipo, schema, `Series.drawing()`); `VideoProps.drawing` escrito por
   `BuildTimeline` só com `crayon`. Testes: schema aceita e recusa; props sem a chave em `chalk`; com a chave em `crayon`.
2. **Primitivas de giz.** `domain/drawing/CrayonPalette.ts` (esquentar uma cor e uma paleta; testes puros);
   `presentation/drawing/crayon/` com `CrayonFilter`, `CrayonLayer`, `Paper` e o contexto `DrawingStyle`. Teste de
   marcação: filtro com semente fixa, mesma saída duas vezes.
3. **Cena em giz.** `BackgroundView` (filtro por camada, paleta quente), `ChalkLine` (INK), papel no `ScenarioView`,
   personagens e objetos no filtro. Teste: em `crayon` a cena tem papel, filtros e INK; em `chalk`, a marcação do
   baseline.
4. **Medida.** Render de um trecho, s/quadro; se o Chrome não reaproveitar o fundo, assar o fundo antes do render.
5. **Expressões novas.** `sad`, `proud`, `embarrassed` no domínio, no `gizzy`, no `lia-style`, na entrega da voz e no
   i18n do estúdio. Teste: geometria de cada uma; nenhum rig sem ela.
6. **Rigs.** `andy`, `stella`, `nini` no registro e no catálogo, sobre o esqueleto do `gizzy`. Testes: registro,
   corpo e âncoras (Nini 12 % maior), rosto por expressão e olhar, boca por visema, cabelo da Stella fora do rosto.
7. **Clipes.** `clips.opening|titleCard|closing` na série; relógio, Remotion e arquivos do render. Testes: relógio com
   os clipes; só no episódio 16:9; caminho validado.
8. **Padaria.** Fundo `bakery` na lista, na paleta e no registro; catálogo.
9. **Demo.** `core/examples/gizzycera-demo/pt-BR/`; vozes Qwen; render 16:9 e 9:16; `check`; `qa flashes`; olhar os
   quadros.
10. **Documentação.** README do core (série, rigs, expressões, clipes) e o fechamento no ledger.
