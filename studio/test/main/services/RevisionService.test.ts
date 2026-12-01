import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GenerationFailure, type RevisionJob } from '../../../src/main/ports/ScriptCore.ts';
import { FolderGrants } from '../../../src/main/services/FolderGrants.ts';
import { RevisionService } from '../../../src/main/services/RevisionService.ts';
import type { ScriptProgress } from '../../../src/shared/projects.ts';
import type { RevisionRequest } from '../../../src/shared/scriptAi.ts';
import { FakeScriptCore } from '../../doubles/scriptFakes.ts';

const SCRIPT = { chapters: ['A'], lines: [{ id: '01', chapter: 1, speaker: 'bia', text: 'Oi.' }] };
const REQUEST: RevisionRequest = { folder: '/projetos/gatos', script: SCRIPT, revision: { kind: 'continue', count: 2 } };

function setup(options: Readonly<{ key?: string; needsKey?: boolean; root?: string | null }> = { key: 'sk-1' }) {
  const core = new FakeScriptCore();
  const grants = new FolderGrants();
  grants.grant('/projetos');
  grants.grant('/fora/exemplo');
  const progress: ScriptProgress[] = [];
  const root = options.root === undefined ? '/projetos' : options.root;
  const service = new RevisionService({
    core, grants, provider: async () => 'openai', keyOf: async () => options.key, needsKey: options.needsKey ?? true,
    projectsFolder: async () => root, progress: (step) => progress.push(step),
  });
  return { core, service, progress };
}

test('the estimate is of the granted folder, with the text provider chosen in Settings', async () => {
  const { core, service } = setup();
  assert.equal((await service.estimate(REQUEST)).firstCall, 0.02);
  assert.deepEqual(core.revisionEstimates, [{ request: REQUEST, provider: 'openai' }]);
  await assert.rejects(service.estimate({ ...REQUEST, folder: '/etc' }), { code: 'invalid-request' });
  await assert.rejects(service.run({ ...REQUEST, folder: '/etc' }), { code: 'invalid-request' });
});

test('a revision reads the key in main, streams each call and answers the new script; the draft goes to the projects folder', async () => {
  const { core, service, progress } = setup();
  let job: RevisionJob | undefined;
  core.reviser = async (request, given) => {
    job = given;
    given.onCall(1, 4);
    given.onCall(2, 4);
    return { script: { ...request.script, chapters: ['B'] }, repairs: 1, calls: 2 };
  };
  assert.deepEqual(await service.run({ ...REQUEST, folder: '/fora/exemplo' }), { script: { ...SCRIPT, chapters: ['B'] }, repairs: 1, calls: 2 });
  assert.deepEqual(progress, [{ call: 1, most: 4 }, { call: 2, most: 4 }]);
  assert.equal(job!.key, 'sk-1');
  assert.equal(job!.provider, 'openai');
  assert.equal(job!.draftNear, '/projetos/exemplo', 'a project opened from elsewhere leaves its draft in the projects folder, listed there');
});

test('without a projects folder the draft stays next to the project', async () => {
  const { core, service } = setup({ key: 'sk-1', root: null });
  let job: RevisionJob | undefined;
  core.reviser = async (request, given) => ((job = given), { script: request.script, repairs: 0, calls: 1 });
  await service.run(REQUEST);
  assert.equal(job!.draftNear, undefined);
});

test('without a key nothing is called (outside rehearsal mode)', async () => {
  const { core, service } = setup({});
  let called = false;
  core.reviser = async (request) => ((called = true), { script: request.script, repairs: 0, calls: 1 });
  await assert.rejects(service.run(REQUEST), { code: 'invalid-request', message: /openai/ });
  assert.equal(called, false);
  assert.equal((await setup({ needsKey: false }).service.run(REQUEST)).calls, 1);
});

test('one revision at a time, until core settles; cancel answers at once', async () => {
  const { core, service } = setup();
  let seen: AbortSignal | undefined;
  let settle: () => void = () => undefined;
  core.reviser = (_request, job) => {
    seen = job.signal;
    return new Promise((_done, fail) => (settle = () => fail(new Error('aborted'))));
  };
  const running = service.run(REQUEST);
  await new Promise((done) => setTimeout(done, 5));
  await assert.rejects(service.run(REQUEST), { code: 'busy' });
  assert.equal(service.cancel(), true);
  await assert.rejects(running, { code: 'cancelled' });
  assert.equal(seen!.aborted, true);
  await assert.rejects(service.run(REQUEST), { code: 'busy' }, 'core has not settled yet');
  settle();
  await new Promise((done) => setTimeout(done, 5));
  assert.equal(service.cancel(), false);
});

test('a failure after the repairs answers `failed` with the problems and the draft folder', async () => {
  const { core, service } = setup();
  core.reviser = async () => {
    throw new GenerationFailure(['fala 02: pose "dance" inválida'], '/projetos/gatos.draft');
  };
  await assert.rejects(service.run(REQUEST), (error: { code: string; details: readonly string[]; path: string }) => {
    assert.equal(error.code, 'failed');
    assert.deepEqual(error.details, ['fala 02: pose "dance" inválida']);
    assert.equal(error.path, '/projetos/gatos.draft');
    return true;
  });
});

test('a part answers the new episode with the script (the window saves it after the script)', async () => {
  const { core, service } = setup();
  const episode = { version: 1, parts: [{ id: 'part-1', from: '01', to: '01', status: 'draft' }] };
  core.reviser = async (request) => ({ script: request.script, episode, repairs: 0, calls: 1 });
  const request: RevisionRequest = { ...REQUEST, revision: { kind: 'part', suggestions: 'o gato voa' } };
  assert.deepEqual(await service.run(request), { script: SCRIPT, episode, repairs: 0, calls: 1 });
});
