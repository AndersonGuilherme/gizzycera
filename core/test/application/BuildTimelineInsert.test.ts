import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { RecordedVoice } from '../../src/application/ports/VoiceStore.ts';
import { BuildTimeline } from '../../src/application/use-cases/BuildTimeline.ts';
import { lineView } from '../../src/application/use-cases/check/elementCoverRules.ts';
import { partCut } from '../../src/domain/episode/PartCut.ts';
import { insertAt } from '../../src/domain/insert/insertTrack.ts';
import type { Project } from '../../src/domain/project/Project.ts';
import type { InsertJson } from '../../src/domain/script/Insert.ts';
import type { ScenarioScene } from '../../src/domain/script/Scene.ts';
import { DEFAULT_LOOK } from '../../src/domain/series/Series.ts';
import type { SegmentJson, VideoProps } from '../../src/domain/timeline/VideoProps.ts';
import { FakeRigCatalog } from '../doubles/FakeRigCatalog.ts';
import { FakeSceneLibrary } from '../doubles/FakeSceneLibrary.ts';
import { InMemoryVoiceStore } from '../doubles/InMemoryVoiceStore.ts';
import { stageProject, type StageTestLine } from '../doubles/stageProject.ts';
import { built, dialogue, shotProject } from './shots/shotFixture.ts';

const FRAMES = 90;
const voice = (lineId: string): RecordedVoice =>
  ({ file: `voice/${lineId}.wav`, hash: 'h', durationSeconds: FRAMES / 30 + 0.01, envelope: Array(FRAMES).fill(0.5), visemes: 'A'.repeat(FRAMES) });

async function build(project: Project): Promise<VideoProps> {
  const store = new InMemoryVoiceStore();
  project.script().lines().each().forEach((line) => store.records.set(line.id(), voice(line.id())));
  return new BuildTimeline({ store }).run(project);
}

const CRACK: InsertJson = { paper: 'parchment', drawings: [{ id: 'door' }], label: { text: 'Depois', corner: 'top-left' } };
const BEFORE: InsertJson = { paper: 'parchment', drawings: [{ id: 'door' }], label: { text: 'Antes' } };
const SCENE: ScenarioScene = {
  type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left' }, { character: 'pino', position: 'right' }],
  props: [{ prop: 'ball', id: 'ball', position: 'center' }, { prop: 'door', id: 'door', position: 'right' }],
};
// Nina takes the ball, the door slides to the left; then an insert line; then the scene goes on.
const RUN = (insert?: InsertJson): StageTestLine[] => [
  { scene: SCENE },
  { hold: { character: 'nina', prop: 'ball' }, moves: [{ who: 'door', path: 'points', points: [{ x: 0.75, y: 0.7 }, { x: 0.4, y: 0.7 }] }] },
  { text: 'A [parede] rachou de novo.', beats: [{}], ...(insert ? { insert } : {}) },
  { speaker: 'pino' },
];
const withoutInsert = (segment: SegmentJson): SegmentJson => {
  const copy = { ...segment };
  delete copy.insert;
  return copy;
};
const facts = { library: new FakeSceneLibrary(), rigs: new FakeRigCatalog() };

test('without an insert the segments carry no insert key: the props are the ones built before', async () => {
  const props = await build(stageProject(RUN()));
  props.segments.forEach((segment) => assert.equal('insert' in segment, false, segment.lineId));
});

test('an insert line keeps the scene run: same scene key, same scene and stage events, same everything but the insert', async () => {
  const [plain, covered] = await Promise.all([build(stageProject(RUN())), build(stageProject(RUN(CRACK)))]);
  assert.deepEqual(covered.segments[2]!.insert, CRACK);
  assert.deepEqual(covered.segments.map(withoutInsert), plain.segments);
  assert.deepEqual(new Set(covered.segments.map(({ sceneKey }) => sceneKey)).size, 1);
  assert.deepEqual({ ...covered, segments: [] }, { ...plain, segments: [] });
});

test('the held prop and the moved prop are still there on the line after the insert', () => {
  const project = stageProject(RUN(CRACK));
  const next = project.script().lines().each()[3]!;
  const view = lineView(project, next, facts)!.view;
  assert.equal(view.props.find(({ id }) => id === 'ball')?.heldBy, 'nina');
  const plain = stageProject(RUN());
  assert.deepEqual(view.props, lineView(plain, plain.script().lines().each()[3]!, facts)!.view.props);
});

test('the insert is not a scene field: a beat insert never reaches the scene the next line inherits', async () => {
  const lines = RUN();
  const props = await build(stageProject([...lines.slice(0, 2), { ...lines[2]!, beats: [{ insert: CRACK }] }, lines[3]!]));
  props.segments.forEach((segment) => assert.equal('insert' in segment.scene, false, segment.lineId));
});

test('the insert covers its line from its start, a beat changes it at its frame and a beat null takes it away', async () => {
  const lines = RUN();
  const swap = { ...lines[2]!, text: 'Era [assim], e [ficou] assim.', insert: BEFORE, beats: [{ insert: CRACK }, { insert: null }] };
  const props = await build(stageProject([...lines.slice(0, 2), swap, lines[3]!]));
  const segment = props.segments[2]!;
  const [first, second] = segment.beats.map(({ frame }) => segment.start + frame);
  assert.equal(insertAt(props.segments, segment.start - 1), undefined);
  assert.deepEqual(insertAt(props.segments, segment.start), { insert: BEFORE, since: segment.start });
  assert.deepEqual(insertAt(props.segments, first!), { insert: CRACK, since: first, before: BEFORE });
  assert.equal(insertAt(props.segments, second!), undefined);
  assert.equal(insertAt(props.segments, props.segments[3]!.start), undefined);
});

test('the shots after an insert go on as planned: no new wide, the same cuts', async () => {
  const plain = await built(shotProject(dialogue(8), { audience: 'general' }));
  const covered = await built(shotProject(dialogue(8, undefined, { 3: { insert: CRACK } }), { audience: 'general' }));
  assert.deepEqual(covered.shots, plain.shots);
});

test('a part cut keeps its lines’ inserts, rebased with their segments', async () => {
  const lines = RUN(CRACK);
  const full = await build(stageProject([...lines, { scene: SCENE, insert: BEFORE }, {}]));
  const cut = partCut(full, { lineIds: ['5', '6'] }, { intro: { kind: 'part', text: 'Parte 2', seconds: 1 }, outro: { kind: 'call', text: 'E agora?', seconds: 2 }, look: DEFAULT_LOOK });
  assert.deepEqual(insertAt(cut.segments, 0), { insert: BEFORE, since: 0 });
  assert.equal(insertAt(cut.segments, cut.segments[1]!.start), undefined);
});
