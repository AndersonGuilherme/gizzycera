import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { projectRepository } from 'gizzycera-core/src/presentation/cli/composition.ts';
import { voiceWorkshop } from 'gizzycera-core/src/presentation/cli/composition/voiceWorkshop.ts';
import { FakeVoice } from 'gizzycera-core/test/doubles/FakeVoice.ts';
import { GizzyScriptCore } from '../../../src/main/adapters/GizzyScriptCore.ts';
import { stageItemsOf } from '../../../src/main/adapters/media/coreJobs.ts';

// A Gemini project without its key: the free local stand-in voices its lines. The home screen's stage briefs must count
// them as the Voices and Video stages do (made, not pending).
const FIXTURE = fileURLToPath(new URL('../../../../core/test/fixtures/minimal-project', import.meta.url));

async function withGeminiProject(use: (folder: string) => Promise<void>): Promise<void> {
  const parent = await mkdtemp(join(tmpdir(), 'gizzy-home-stand-in-'));
  const folder = join(parent, 'project');
  try {
    await cp(FIXTURE, folder, { recursive: true, filter: (path) => !path.includes('/voice') && !path.includes('/output') });
    const project = JSON.parse(await readFile(join(folder, 'project.json'), 'utf8'));
    await writeFile(join(folder, 'project.json'), JSON.stringify({ ...project, voice: { provider: 'gemini' } }));
    await use(folder);
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
}

async function voicedByStandIn(folder: string): Promise<void> {
  const project = await projectRepository().load(folder);
  const workshop = voiceWorkshop({ qwen: () => new FakeVoice(), configured: () => '0.6b', whisperReady: () => false });
  await workshop.lines(folder, project, { whisper: false, localStandIn: true }).run(project);
}

const voicesBrief = (briefs: readonly { stage: string; state: string; problems: number }[]) => briefs.find(({ stage }) => stage === 'voices')!;

test('home screen: lines voiced by the stand-in are made while it stands in, as on the Voices and Video stages', async (context) => {
  context.mock.method(globalThis, 'fetch', async () => assert.fail('no paid call'));
  await withGeminiProject(async (folder) => {
    await voicedByStandIn(folder);
    const freeVoice = async () => (provider: string) => provider === 'gemini';
    const home = voicesBrief(await new GizzyScriptCore({ rehearsal: true, freeVoice }).stages(folder));
    const stage = voicesBrief((await stageItemsOf(folder, freeVoice)).stages);
    assert.deepEqual(home, stage);
    assert.equal(home.problems, 0);
    const withKey = voicesBrief(await new GizzyScriptCore({ rehearsal: true }).stages(folder));
    assert.equal(withKey.problems, 2, 'with the key, the paid voice makes them again');
  });
});
