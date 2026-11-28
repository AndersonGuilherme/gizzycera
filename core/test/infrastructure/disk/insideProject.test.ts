import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { realPathInside } from '../../../src/infrastructure/disk/insideProject.ts';
import { readValidated } from '../../../src/infrastructure/disk/fileReading.ts';
import { imageWarnings } from '../../../src/infrastructure/disk/imageWarnings.ts';
import { projectFiles } from '../../../src/infrastructure/render/projectFiles.ts';
import { withPublicDir } from '../../../src/infrastructure/render/stagedBundle.ts';
import { ProblemCollector } from '../../../src/infrastructure/schema/errorMessages.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import type { VideoProps } from '../../../src/domain/timeline/VideoProps.ts';
import type { ScriptJson } from '../../../src/infrastructure/schema/scriptSchema.ts';
import { z } from 'zod';

const roots: string[] = [];
after(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })));

// A project with a secret beside it, and links inside the project: one out to the secret, one to a file of its own.
function setup() {
  const root = mkdtempSync(join(tmpdir(), 'gizzy-inside-'));
  roots.push(root);
  const project = join(root, 'project');
  mkdirSync(join(project, 'real'), { recursive: true });
  writeFileSync(join(root, 'secret.json'), '{"key":"s3cr3t"}');
  writeFileSync(join(project, 'real', 'own.json'), '{"key":"own"}');
  symlinkSync(join(root, 'secret.json'), join(project, 'escape.json'));
  symlinkSync(join(root, 'secret.json'), join(project, 'escape.png'));
  symlinkSync(join(project, 'real'), join(project, 'linked'));
  return { root, project };
}

test('a path whose real place is inside the project is accepted, even through a link to a folder of its own', () => {
  const { project } = setup();
  assert.match(realPathInside(project, 'linked/own.json'), /real[/\\]own\.json$/);
  assert.match(realPathInside(project, 'not-yet.json'), /not-yet\.json$/);
});
test('a link that leads out of the project is refused, naming the file', () => {
  const { project } = setup();
  assert.throws(() => realPathInside(project, 'escape.json'), /escape\.json leva para fora da pasta do projeto/);
});
test('a project JSON that is a link out is not read: a readable problem, not the secret', async () => {
  const { project } = setup();
  const collector = new ProblemCollector();
  const read = await readValidated({ folder: project, file: 'escape.json', collector }, z.object({ key: z.string() }));
  assert.equal(read, undefined);
  assert.match(collector.problems().map((problem) => `${problem.file}: ${problem.message}`).join('\n'), /escape\.json.*leva para fora da pasta do projeto/);
});
test('a scenario image that is a link out is a warning, not a size read', async () => {
  const { project } = setup();
  const script = { chapters: ['A'], lines: [{ id: '1', chapter: 1, speaker: 'ana', text: 'oi', scene: { type: 'scenario', background: { image: 'escape.png' }, characters: [] } }] };
  const warnings = await imageWarnings(project, script as unknown as ScriptJson, AspectRatio.VERTICAL);
  assert.match(warnings.join('\n'), /escape\.png leva para fora da pasta do projeto/);
});
test('the render refuses to stage an image or a voice that is a link out of the project', async () => {
  const { root, project } = setup();
  const segment = { lineId: '1', speaker: 'ana', chapter: 1, start: 0, lineDuration: 30, totalDuration: 30, sceneKey: 0, words: [], beats: [], states: {} };
  const props = (extra: object) => ({ segments: [{ ...segment, ...extra }] }) as unknown as VideoProps;
  const image = props({ scene: { type: 'scenario', background: { image: 'escape.png' }, characters: [] } });
  assert.throws(() => projectFiles(image, project), /escape\.png leva para fora da pasta do projeto/);
  const sources = { entryPoint: join(root, 'index.ts'), publicFolder: join(project, 'real'), scratch: root };
  const voice = [{ from: join(project, 'escape.json'), at: 'voice/1.wav', project }];
  await assert.rejects(withPublicDir(sources, voice, async () => undefined), /leva para fora da pasta do projeto/);
});
test('a voice record that is a link out of the project is not read', async () => {
  const { DiskVoiceStore } = await import('../../../src/infrastructure/disk/DiskVoiceStore.ts');
  const { root, project } = setup();
  mkdirSync(join(project, 'voice'));
  symlinkSync(join(root, 'secret.json'), join(project, 'voice', '1.json'));
  await assert.rejects(new DiskVoiceStore(project).read('1'), /voice\/1\.json leva para fora da pasta do projeto/);
});
