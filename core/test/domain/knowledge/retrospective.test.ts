import { test } from 'node:test';
import assert from 'node:assert/strict';
import { retrospectiveLessons, retrospectiveTemplate } from '../../../src/domain/knowledge/retrospective.ts';

const RETRO = `# Retrospectiva — O Bolo Torto (EP002)

Data: 2026-12-03
Vale para: infantil

> Uma seção por lição.

## Lição: Cada parte começa nomeando quem fala.
- O que aconteceu: na Parte 3 ninguém sabia quem era o menino do banco.
- Por quê: a parte é vista sozinha.
- Como conferir: gizzy qa craft.
- Gravidade: alta
- Resultado: erro

## Lição:
- O que aconteceu:
- Gravidade: media

## Lição: O quase-espirro como pista falsa funcionou.
- O que aconteceu: rimos todos.
- Gravidade: baixa
- Resultado: acerto
- Vale para: infantil, historia
- Substitui: S006
`;

const DEFAULTS = { date: '2026-12-09', kinds: ['story' as const] };

test('each "## Lição:" with a rule becomes a draft, with the header\'s origin, date and kinds', () => {
  const [first, second, ...rest] = retrospectiveLessons(RETRO, DEFAULTS);
  assert.equal(rest.length, 0, 'the empty template section is skipped');
  assert.deepEqual(first, {
    date: '2026-12-03', origin: 'O Bolo Torto (EP002)', kinds: ['kids'], outcome: 'erro', what: 'na Parte 3 ninguém sabia quem era o menino do banco.',
    rule: 'Cada parte começa nomeando quem fala.', why: 'a parte é vista sozinha.', check: 'gizzy qa craft.', checkMode: 'revisao', severity: 'alta',
  });
  assert.deepEqual([second!.outcome, second!.severity, second!.kinds, second!.replaces], ['acerto', 'baixa', ['kids', 'story'], 'S006']);
  assert.equal(second!.why, '', 'a field left out stays empty');
});

test('without a header, the defaults give the date and the kinds, and the origin is the file\'s title or "retrospectiva"', () => {
  const [lesson] = retrospectiveLessons('## Lição: Uma regra.\n- Gravidade: media\n', DEFAULTS);
  assert.deepEqual([lesson!.date, lesson!.kinds, lesson!.origin], ['2026-12-09', ['story'], 'retrospectiva']);
});

test('an unknown severity, result or kind is refused, naming the lesson', () => {
  assert.throws(() => retrospectiveLessons('## Lição: Regra X.\n- Gravidade: enorme\n', DEFAULTS), /Regra X.*gravidade "enorme"/);
  assert.throws(() => retrospectiveLessons('## Lição: Regra Y.\n- Resultado: talvez\n', DEFAULTS), /Regra Y.*resultado "talvez"/);
  assert.throws(() => retrospectiveLessons('## Lição: Regra Z.\n- Vale para: novela\n', DEFAULTS), /Regra Z.*"novela"/);
});

test('the template names the origin, the date and the kinds, and has no lesson with a rule yet', () => {
  const template = retrospectiveTemplate('# Retrospectiva — {origem}\nData: {data}\nVale para: {tipos}\n## Lição:\n', { origin: 'EP003', date: '2026-12-04', kinds: ['kids'] });
  assert.equal(template, '# Retrospectiva — EP003\nData: 2026-12-04\nVale para: infantil\n## Lição:\n');
  assert.deepEqual(retrospectiveLessons(template, DEFAULTS), []);
});
