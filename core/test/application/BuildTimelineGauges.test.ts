import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { RecordedVoice } from '../../src/application/ports/VoiceStore.ts';
import { BuildTimeline } from '../../src/application/use-cases/BuildTimeline.ts';
import type { Project } from '../../src/domain/project/Project.ts';
import type { ScenarioScene } from '../../src/domain/script/Scene.ts';
import { Series } from '../../src/domain/series/Series.ts';
import { InMemoryVoiceStore } from '../doubles/InMemoryVoiceStore.ts';
import { stageProject, type StageTestLine } from '../doubles/stageProject.ts';

const FRAMES = 60;
const voice = (lineId: string): RecordedVoice =>
  ({ file: `voice/${lineId}.wav`, hash: 'h', durationSeconds: FRAMES / 30 + 0.01, envelope: Array(FRAMES).fill(0.5), visemes: 'A'.repeat(FRAMES) });

async function build(project: Project) {
  const store = new InMemoryVoiceStore();
  project.script().lines().each().forEach((line) => store.records.set(line.id(), voice(line.id())));
  return new BuildTimeline({ store }).run(project);
}

const SERIES = Series.of({ version: 1, name: 'Turma', gauges: [{ id: 'vento', kind: 'meter', label: 'Vento' }] });
const SCENE: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'center' }] };
const lines = (third: StageTestLine): StageTestLine[] => [{ scene: SCENE }, {}, third, {}];

test('a project without a series has no gauges key and builds what it built before', async () => {
  const props = await build(stageProject(lines({})));
  assert.equal('gauges' in props, false);
  assert.deepEqual(props, await build(stageProject(lines({}), { series: Series.of({ version: 1, name: 'Turma' }) })));
});

test('a series whose lines set no gauge has no gauges key either', async () => {
  assert.equal('gauges' in (await build(stageProject(lines({}), { series: SERIES }))), false);
});

test('a gauge set on line 3 changes at the start of segment 3, with the series definitions (max filled in)', async () => {
  const props = await build(stageProject(lines({ gauges: { vento: 30 } }), { series: SERIES }));
  assert.deepEqual(props.gauges?.changes, [{ frame: props.segments[2]!.start, values: { vento: 30 } }]);
  assert.deepEqual(props.gauges?.definitions, [{ id: 'vento', kind: 'meter', label: 'Vento', max: 100 }]);
});

test('only a crayon series puts the drawing in the props', async () => {
  const look = { background: '#112233', accent: '#ffb703', text: '#ffffff' };
  const chalk = Series.of({ version: 1, name: 'Turma', look: { ...look, drawing: 'chalk' } });
  const crayon = Series.of({ version: 1, name: 'Turma', look: { ...look, drawing: 'crayon' } });
  assert.equal('drawing' in (await build(stageProject(lines({})))), false);
  assert.equal('drawing' in (await build(stageProject(lines({}), { series: chalk }))), false);
  assert.equal((await build(stageProject(lines({}), { series: crayon }))).drawing, 'crayon');
});

test('a line that plays a series clip carries it in its segment, silent; the other segments have no clip key', async () => {
  const clipLine = { performedBy: { clip: 'opening', silence: 2, video: '../abertura/a.mp4' } } as unknown as StageTestLine;
  const props = await build(stageProject([{ scene: SCENE }, clipLine, {}]));
  assert.deepEqual(props.segments[1]!.clip, { file: 'clips/opening.mp4', source: '../abertura/a.mp4' });
  assert.equal(props.segments[1]!.silent, true);
  assert.equal('clip' in props.segments[0]!, false);
});
