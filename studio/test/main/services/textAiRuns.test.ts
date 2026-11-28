import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FolderGrants } from '../../../src/main/services/FolderGrants.ts';
import { IdeaService } from '../../../src/main/services/IdeaService.ts';
import { RevisionService } from '../../../src/main/services/RevisionService.ts';
import { OneRun } from '../../../src/main/services/textAiRuns.ts';
import { GenerationFailure } from '../../../src/main/ports/ScriptCore.ts';
import { FakeScriptCore, IDEA } from '../../doubles/scriptFakes.ts';

const SCRIPT = { chapters: ['A'], lines: [{ id: '01', chapter: 1, speaker: 'bia', text: 'Oi.' }] };

function shared() {
  const core = new FakeScriptCore();
  const grants = new FolderGrants();
  grants.grant('/projetos');
  const kept: string[] = [];
  const runs = new OneRun((path) => kept.push(path));
  const common = { core, provider: async () => 'anthropic' as const, keyOf: async () => 'sk', needsKey: true, progress: () => undefined };
  const ideas = new IdeaService({ ...common, newFolder: async () => '/projetos/x', release: async () => undefined, portraitsFolder: '/p' }, runs);
  const scriptAi = new RevisionService({ ...common, grants, projectsFolder: async () => '/projetos' }, runs);
  return { core, ideas, scriptAi, kept };
}

test('the wizard and the Script tab share one lock: one text AI run at a time, and either cancel stops it', async () => {
  const { core, ideas, scriptAi } = shared();
  let settle: () => void = () => undefined;
  let seen: AbortSignal | undefined;
  core.generator = (_idea, job) => ((seen = job.signal), new Promise((_done, fail) => (settle = () => fail(new Error('aborted')))));
  const wizard = ideas.generate(IDEA);
  await new Promise((done) => setTimeout(done, 5));
  await assert.rejects(scriptAi.run({ folder: '/projetos/x', script: SCRIPT, revision: { kind: 'whole' } }), { code: 'busy' });
  assert.equal(scriptAi.cancel(), true, "the Script tab's cancel reaches the run in flight");
  await assert.rejects(wizard, { code: 'cancelled' });
  assert.equal(seen!.aborted, true);
  settle();
  await new Promise((done) => setTimeout(done, 5));
  assert.equal((await scriptAi.run({ folder: '/projetos/x', script: SCRIPT, revision: { kind: 'whole' } })).calls, 1, 'free again once core settled');
});

test('a failed run tells where its draft was kept (the drafts service may open that exact folder)', async () => {
  const { core, scriptAi, kept } = shared();
  core.reviser = async () => {
    throw new GenerationFailure(['p'], '/longe/projeto.draft');
  };
  await assert.rejects(scriptAi.run({ folder: '/projetos/x', script: SCRIPT, revision: { kind: 'whole' } }), { code: 'failed' });
  assert.deepEqual(kept, ['/longe/projeto.draft']);
});
