import { test } from 'node:test';
import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GizzyScriptCore } from '../../../src/main/adapters/GizzyScriptCore.ts';
import { REHEARSAL_FAILURE } from '../../../src/main/adapters/rehearsal/RehearsalTextProvider.ts';
import { GenerationFailure } from '../../../src/main/ports/ScriptCore.ts';
import type { IdeaFields } from '../../../src/shared/projects.ts';
import type { ScriptJson } from '../../../src/shared/script.ts';
import type { RevisionFields } from '../../../src/shared/scriptAi.ts';

// The real core's ReviseScript with rehearsal mode's pretend text AI (no network, no key), on a generated project.
const core = new GizzyScriptCore({ rehearsal: true });
const IDEA: IdeaFields = { format: 'story', aspect: '9:16', targetSeconds: 30, theme: 'E se os gatos falassem?', audience: 'jovens', tone: 'leve', language: 'pt-BR', cast: ['bia', 'caio'] };

async function withProject(use: (folder: string, script: ScriptJson) => Promise<void>): Promise<void> {
  const parent = await mkdtemp(join(tmpdir(), 'gizzy-revision-core-'));
  try {
    const folder = join(parent, 'projeto');
    await core.generate(IDEA, { folder, provider: 'anthropic', signal: new AbortController().signal, onCall: () => undefined });
    await use(folder, JSON.parse(await readFile(join(folder, 'script.json'), 'utf8')) as ScriptJson);
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
}

const job = (calls: Array<[number, number]> = [], draftNear?: string) =>
  ({ provider: 'anthropic' as const, signal: new AbortController().signal, onCall: (call: number, most: number) => calls.push([call, most]), ...(draftNear ? { draftNear } : {}) });

// The revised script, written as the editor would save it, passes core's check.
async function validAfterSaving(folder: string, script: ScriptJson): Promise<void> {
  await writeFile(join(folder, 'script.json'), JSON.stringify(script));
  assert.deepEqual((await core.validate(folder)).errors, []);
}

test('the estimate of a revision: 4 calls at most, the worst case above the first call', async () => {
  await withProject(async (folder, script) => {
    const estimate = await core.reviseEstimate({ folder, script, revision: { kind: 'continue', count: 2 } }, 'gemini');
    assert.equal(estimate.provider, 'gemini');
    assert.equal(estimate.calls, 4);
    assert.ok((estimate.maximum ?? 0) > (estimate.firstCall ?? 0));
  });
});

for (const revision of [{ kind: 'continue', count: 2 }, { kind: 'rewrite', lineIds: ['03'], instruction: 'mais curto' }, { kind: 'stage', lineIds: ['02', '03'] }, { kind: 'whole' }] as const) {
  test(`${revision.kind}: the rehearsal AI is repaired on its 2nd call; nothing is saved, and the result passes the check`, async () => {
    await withProject(async (folder, script) => {
      const calls: Array<[number, number]> = [];
      const revised = await core.revise({ folder, script, revision: revision as RevisionFields }, job(calls));
      assert.deepEqual([revised.repairs, revised.calls], [1, 2]);
      assert.deepEqual(calls, [[1, 4], [2, 4]]);
      assert.notDeepEqual(revised.script, script);
      assert.deepEqual(JSON.parse(await readFile(join(folder, 'script.json'), 'utf8')), script);
      if (revision.kind === 'continue') assert.equal(revised.script.lines.length, script.lines.length + 2);
      await validAfterSaving(folder, revised.script);
    });
  });
}

test('a revision that never becomes valid is a GenerationFailure with its draft where the Studio asked', async () => {
  await withProject(async (folder, script) => {
    const draftNear = join(folder, '..', 'projetos', 'projeto');
    const revision: RevisionFields = { kind: 'rewrite', lineIds: ['02'], instruction: REHEARSAL_FAILURE };
    await assert.rejects(core.revise({ folder, script, revision }, job([], draftNear)), (error: unknown) => {
      assert.ok(error instanceof GenerationFailure);
      assert.match(error.problems.join('\n'), /"dance" inválido/);
      assert.equal(error.draft, `${draftNear}.draft`);
      return true;
    });
    await access(join(`${draftNear}.draft`, 'problems.txt'));
  });
});

test('a revision core refuses (a line the script does not have) is a readable error before any call', async () => {
  await withProject(async (folder, script) => {
    await assert.rejects(core.reviseEstimate({ folder, script, revision: { kind: 'stage', lineIds: ['99'] } }, 'anthropic'), /a fala "99" não existe/);
  });
});

test('stage: the rehearsal AI puts a ball in the scene of a staged line that opens a scenario, and it passes the check without warnings', async () => {
  await withProject(async (folder, script) => {
    const revised = await core.revise({ folder, script, revision: { kind: 'stage', lineIds: ['01', '02'] } }, job());
    const opening = revised.script.lines[0] as { scene?: { props?: unknown[] } };
    assert.deepEqual(opening.scene?.props, [{ prop: 'ball', id: 'rehearsal-ball', position: 'far-right' }]);
    assert.equal((revised.script.lines[1] as { scene?: unknown }).scene, undefined, 'a line without a scene gets no ball');
    await writeFile(join(folder, 'script.json'), JSON.stringify(revised.script));
    const report = await core.validate(folder);
    assert.deepEqual([report.errors, report.warnings], [[], []]);
  });
});
