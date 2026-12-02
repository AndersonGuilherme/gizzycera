import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Series } from '../../../src/domain/series/Series.ts';
import { performerSchema } from '../../../src/infrastructure/schema/lineVoiceSchemas.ts';
import { ProblemCollector } from '../../../src/infrastructure/schema/errorMessages.ts';
import { seriesSchema } from '../../../src/infrastructure/schema/seriesSchema.ts';
import { withSeriesClips } from '../../../src/infrastructure/schema/seriesClips.ts';
import type { ScriptJson } from '../../../src/infrastructure/schema/scriptSchema.ts';
import { projectFiles } from '../../../src/infrastructure/render/projectFiles.ts';
import type { VideoProps } from '../../../src/domain/timeline/VideoProps.ts';

const base = { version: 1, name: 'Gizzycera' };
const ok = (value: unknown) => seriesSchema.safeParse(value).success;

test('a series may list its opening, title card and closing clips, each a relative video with its seconds', () => {
  assert.ok(ok({ ...base, clips: { opening: { video: 'abertura/abertura.mp4', seconds: 16 }, closing: { video: 'fim.webm', seconds: 10 } } }));
  assert.ok(!ok({ ...base, clips: { opening: { video: '/tmp/a.mp4', seconds: 16 } } }), 'absolute');
  assert.ok(!ok({ ...base, clips: { opening: { video: '../a.mp4', seconds: 16 } } }), 'outside the series folder');
  assert.ok(!ok({ ...base, clips: { opening: { video: 'a.mov', seconds: 16 } } }), 'not mp4 nor webm');
  assert.ok(!ok({ ...base, clips: { credits: { video: 'a.mp4', seconds: 16 } } }), 'unknown clip');
  assert.ok(!ok({ ...base, clips: { opening: { video: 'a.mp4', seconds: 0 } } }), 'no length');
});

test('a line is performed by one of a sound, a silence or a clip', () => {
  assert.ok(performerSchema.safeParse({ clip: 'opening' }).success);
  assert.ok(!performerSchema.safeParse({ clip: 'opening', silence: 2 }).success);
  assert.ok(!performerSchema.safeParse({ clip: 'credits' }).success);
});

const SERIES = Series.of({ version: 1, name: 'G', clips: { opening: { video: 'abertura/abertura-16x9.mp4', seconds: 16 } } });
const script = (performedBy: object): ScriptJson => ({ chapters: ['A'], lines: [{ id: 'a1', chapter: 1, speaker: 'narrator', text: '', performedBy }] } as unknown as ScriptJson);

test('a clip line becomes a silence as long as the clip, with the video found next to the series file', () => {
  const collector = new ProblemCollector();
  const resolved = withSeriesClips(script({ clip: 'opening' }), { series: SERIES, path: '../series.pt-BR.json' }, collector);
  assert.deepEqual(resolved.lines[0]!.performedBy, { clip: 'opening', silence: 16, video: '../abertura/abertura-16x9.mp4' });
  assert.equal(collector.problems().length, 0);
});

test('a clip the series does not have is a problem of the line; a script without clips comes back as it is', () => {
  const collector = new ProblemCollector();
  withSeriesClips(script({ clip: 'closing' }), { series: SERIES, path: 'series.json' }, collector);
  assert.match(collector.problems()[0]!.message, /não tem o clipe "closing"/);
  const plain = script({ silence: 2 });
  assert.equal(withSeriesClips(plain, { series: SERIES, path: 'series.json' }, new ProblemCollector()), plain);
});

test('the render serves each clip once, from the series folder, as clips/<name>', async () => {
  const parent = await mkdtemp(join(tmpdir(), 'gizzy-clips-'));
  await mkdir(join(parent, 'abertura'), { recursive: true });
  await mkdir(join(parent, 'ep'), { recursive: true });
  await writeFile(join(parent, 'abertura', 'a.mp4'), 'x');
  const segment = { lineId: '1', speaker: 'n', chapter: 1, start: 0, lineDuration: 30, totalDuration: 30, scene: { type: 'scenario', background: { vector: 'room' }, characters: [] }, sceneKey: 0, words: [], beats: [], states: {}, clip: { file: 'clips/opening.mp4', source: '../abertura/a.mp4' } };
  const props = { fps: 30, width: 1920, height: 1080, language: 'pt-BR', format: 'story', captionStyle: 'words', title: 'T', chapters: ['A'], totalFrames: 30, segments: [segment, { ...segment, lineId: '2' }], cast: [], soundEffects: [] } as unknown as VideoProps;
  assert.deepEqual(projectFiles(props, join(parent, 'ep')), [{ from: join(parent, 'abertura', 'a.mp4'), at: 'clips/opening.mp4', project: parent }]);
});
