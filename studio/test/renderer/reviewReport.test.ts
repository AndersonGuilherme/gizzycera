import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reviewOf } from '../../src/renderer/editor/reviewReport.ts';

// As core's reviewMarkdown writes it (core/src/presentation/cli/commands/reviewReport.ts).
const REPORT = [
  '# Revisão do roteiro', '', 'Depois de passar no check, a IA conferiu o roteiro contra o checklist e as lições da base de conhecimento.', '',
  'Versão revisada aplicada: sim: o roteiro salvo é o revisado.', '', '## Medições do app (gizzy qa craft)',
  '- [ok] frase-mediana: mediana de 4 palavras', '- [falha] falas-seguidas: três falas seguidas da Bia (falas 4, 5, 6)', '', '## O que a IA conferiu',
  '', '### Em aberto', '- narrativa-climax: o clímax não resolve o conflito', '',
  '### Corrigido pela IA', '- seguranca-imitar: tirou a faca da cena', '- humor-regra-de-tres: a terceira tentativa agora quebra o padrão', '',
  '### Conferido sem problema', '- narrativa-gancho: o gancho cria uma pergunta', '',
].join('\n');

test("the self-review report: what is still open (the AI's open items and the failed measures), what was fixed, what was fine", () => {
  assert.deepEqual(reviewOf(REPORT), {
    applied: true,
    open: ['narrativa-climax: o clímax não resolve o conflito'],
    failed: ['falas-seguidas: três falas seguidas da Bia (falas 4, 5, 6)'],
    fixed: ['seguranca-imitar: tirou a faca da cena', 'humor-regra-de-tres: a terceira tentativa agora quebra o padrão'],
    ok: ['narrativa-gancho: o gancho cria uma pergunta'],
    problems: [],
  });
});

test('a revision that was not kept says why; an empty or unknown text has nothing', () => {
  const kept = REPORT.replace('Versão revisada aplicada: sim: o roteiro salvo é o revisado.', 'Versão revisada aplicada: não: o roteiro salvo é o primeiro que passou no check.');
  const report = reviewOf(`${kept}\n## Por que a versão revisada não foi usada\n- fala 3: speaker desconhecido\n`);
  assert.equal(report.applied, false);
  assert.deepEqual(report.problems, ['fala 3: speaker desconhecido']);
  assert.deepEqual(reviewOf(''), { applied: undefined, open: [], failed: [], fixed: [], ok: [], problems: [] });
});
