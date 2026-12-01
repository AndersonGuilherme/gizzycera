import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { RecordedVoice } from '../../src/application/ports/VoiceStore.ts';
import { BuildTimeline } from '../../src/application/use-cases/BuildTimeline.ts';
import type { CutJson } from '../../src/domain/episode/cutCards.ts';
import { partCut } from '../../src/domain/episode/PartCut.ts';
import type { Project } from '../../src/domain/project/Project.ts';
import type { ScenarioScene } from '../../src/domain/script/Scene.ts';
import { GaugeTrack } from '../../src/domain/series/GaugeTrack.ts';
import { DEFAULT_LOOK, Series } from '../../src/domain/series/Series.ts';
import { InMemoryVoiceStore } from '../doubles/InMemoryVoiceStore.ts';
import { stageProject, type StageTestLine } from '../doubles/stageProject.ts';

const FRAMES = 90;
const voice = (lineId: string): RecordedVoice =>
  ({ file: `voice/${lineId}.wav`, hash: 'h', durationSeconds: FRAMES / 30 + 0.01, envelope: Array(FRAMES).fill(0.5), visemes: 'A'.repeat(FRAMES) });

async function build(project: Project) {
  const store = new InMemoryVoiceStore();
  project.script().lines().each().forEach((line) => store.records.set(line.id(), voice(line.id())));
  return new BuildTimeline({ store }).run(project);
}

const SERIES = Series.of({ version: 1, name: 'Turma', gauges: [{ id: 'dia', kind: 'day', label: 'Dia' }, { id: 'pipas', kind: 'counter', label: 'Pipas livres' }] });
const SCENE: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'center' }] };
// One line of the count: four notes, each beat frees one kite (the counter goes from `before` + 1 to `before` + 4).
const counting = (before: number, extra: StageTestLine = {}): StageTestLine =>
  ({ text: 'Olha só: [uma] pipa, [outra] pipa, [mais] uma, [e] outra.', beats: [1, 2, 3, 4].map((n) => ({ sfx: 'pop', gauges: { pipas: before + n } })), ...extra });
// Line 3 opens a scene, so a part may start there, mid-count.
const COUNT: StageTestLine[] = [{ scene: SCENE, gauges: { dia: 1 } }, counting(0), counting(4, { scene: SCENE }), counting(8)];
const CUT: CutJson = { intro: { kind: 'part', text: 'Parte 2', seconds: 1.2 }, outro: { kind: 'call', text: 'E agora?', seconds: 3 }, look: DEFAULT_LOOK };

test('a line with four beats, each setting the counter to n, gives four changes at the beat frames', async () => {
  const props = await build(stageProject([{ scene: SCENE }, counting(0)], { series: SERIES }));
  const segment = props.segments[1]!;
  const expected = segment.beats.map(({ frame }, order) => ({ frame: segment.start + frame, values: { pipas: order + 1 } }));
  assert.deepEqual(props.gauges?.changes, expected);
  assert.equal(new Set(expected.map(({ frame }) => frame)).size, 4, 'one frame per note');
});

test('the line and its beats compose in timeline order: the count runs 1 to 12 over three lines', async () => {
  const props = await build(stageProject(COUNT, { series: SERIES }));
  const track = GaugeTrack.of(props.gauges);
  const beatFrames = props.segments.slice(1).flatMap((segment) => segment.beats.map(({ frame }) => segment.start + frame));
  const counted = beatFrames.map((frame) => track.at(frame).find(({ definition }) => definition.id === 'pipas')?.value);
  assert.deepEqual(counted, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.deepEqual(track.at(beatFrames[0]! - 1).map(({ definition }) => definition.id), ['dia'], 'no kite before the first note');
});

test('the day card logic is unaffected: the counter beats leave the day where its line set it', async () => {
  const props = await build(stageProject(COUNT, { series: SERIES }));
  const last = props.segments.at(-1)!;
  const day = GaugeTrack.of(props.gauges).at(last.start + last.beats.at(-1)!.frame).find(({ definition }) => definition.kind === 'day');
  assert.deepEqual([day?.value, day?.changedAt], [1, props.segments[0]!.start]);
});

test('a beat gauge is not a scene field: the scene the next line inherits carries no gauges', async () => {
  const props = await build(stageProject(COUNT, { series: SERIES }));
  props.segments.forEach((segment) => assert.equal('gauges' in segment.scene, false, segment.lineId));
});

test('a part cut that starts mid-count opens with the value in force, then the beats of its lines', async () => {
  const full = await build(stageProject(COUNT, { series: SERIES }));
  const cut = partCut(full, { lineIds: ['3', '4'] }, CUT);
  assert.deepEqual(cut.gauges?.changes[0], { frame: 0, values: { dia: 1, pipas: 4 } });
  assert.deepEqual(cut.gauges?.changes.slice(1).map(({ values }) => values.pipas), [5, 6, 7, 8, 9, 10, 11, 12]);
  const segment = cut.segments[0]!;
  assert.deepEqual(cut.gauges?.changes[1], { frame: segment.start + segment.beats[0]!.frame, values: { pipas: 5 } });
});
