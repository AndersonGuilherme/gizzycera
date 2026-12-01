import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BuildTimeline } from '../../../src/application/use-cases/BuildTimeline.ts';
import { CheckProject } from '../../../src/application/use-cases/CheckProject.ts';
import { GenerateVoices } from '../../../src/application/use-cases/GenerateVoices.ts';
import { voiceItems } from '../../../src/application/use-cases/status/stageItems.ts';
import { currentVoice } from '../../../src/application/use-cases/voiceHash.ts';
import { CAPTION_LAYOUTS } from '../../../src/domain/caption/captionLayouts.ts';
import { srtOf } from '../../../src/domain/caption/Srt.ts';
import { Cast } from '../../../src/domain/cast/Cast.ts';
import { Character } from '../../../src/domain/cast/Character.ts';
import { CostEstimate } from '../../../src/domain/ai/CostEstimate.ts';
import { partCut } from '../../../src/domain/episode/PartCut.ts';
import { estimatedPartSeconds } from '../../../src/domain/episode/partSeconds.ts';
import type { CutJson } from '../../../src/domain/episode/cutCards.ts';
import { createLayoutRegistry } from '../../../src/domain/layout/defaultLayoutRegistry.ts';
import { Project } from '../../../src/domain/project/Project.ts';
import { lineSeconds } from '../../../src/domain/script/CameraCues.ts';
import { Chapter } from '../../../src/domain/script/Chapter.ts';
import { Line, type LineData } from '../../../src/domain/script/Line.ts';
import { Lines } from '../../../src/domain/script/Lines.ts';
import type { Scene } from '../../../src/domain/script/Scene.ts';
import { Script } from '../../../src/domain/script/Script.ts';
import { DEFAULT_LOOK } from '../../../src/domain/series/Series.ts';
import { CharacterId } from '../../../src/domain/values/CharacterId.ts';
import { Language } from '../../../src/domain/values/Language.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { recordingWarnings } from '../../../src/infrastructure/disk/voiceChecks.ts';
import { lineIndexOf, shotLinesOf } from '../../../src/application/use-cases/shots/shotLines.ts';
import { mouthInSegment } from '../../../src/domain/timeline/StateInSegment.ts';
import { SceneRuns } from '../../../src/domain/video/SceneRuns.ts';
import { VideoClock } from '../../../src/domain/video/VideoClock.ts';
import { FakeAligner } from '../../doubles/FakeAligner.ts';
import { FakePhonemizer } from '../../doubles/FakePhonemizer.ts';
import { FakeRigCatalog } from '../../doubles/FakeRigCatalog.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';
import { FakeVoice } from '../../doubles/FakeVoice.ts';
import { InMemoryVoiceStore } from '../../doubles/InMemoryVoiceStore.ts';

const fofo = CharacterId.of('fofo');
const QUESTION = { text: 'Qual pipa você escolheria?' };
const END_CARD: Scene = { type: 'scenario', background: { vector: 'village' }, characters: [{ character: 'fofo', position: 'center' }], highlight: QUESTION };
const SPOKEN = { id: '01', text: 'E a pipa voou.', scene: { type: 'talk' } } as const;
const SILENT = { id: '02', text: '', scene: END_CARD, performedBy: { silence: 3 } } as const;
type Data = Omit<LineData, 'chapter'>;

function project(lines: readonly Data[] = [SPOKEN, SILENT], aspect = AspectRatio.HORIZONTAL): Project {
  const character = Character.of(fofo, { name: 'Fofo', rig: 'test', parameters: {}, voice: { id: 'vivian' }, defaultExpression: 'neutral' });
  const list = lines.map((data) => Line.of(fofo, { ...data, chapter: Chapter.of(1) }));
  return Project.of(
    { title: 'T', format: 'story', language: Language.PORTUGUESE, aspect, captionStyle: 'words', voice: { provider: 'gemini' }, audience: 'kids' },
    { cast: Cast.of([character]), script: Script.of(['A'], Lines.of(list)), warnings: [] },
  );
}

function tools() {
  const voice = new FakeVoice();
  const store = new InMemoryVoiceStore();
  return { voice, store, voices: new GenerateVoices({ voice, phonemizer: new FakePhonemizer(), store, aligner: new FakeAligner() }) };
}

async function timeline(made: Project = project()) {
  const { store, voices } = tools();
  await voices.run(made);
  return new BuildTimeline({ store }).run(made);
}

const lineOf = (made: Project, id: string) => made.script().lines().each().find((line) => line.id() === id)!;

test('a silent line asks no voice: the voice stage saves a silent wav as long as its silence, the mouth at rest', async () => {
  const { voice, store, voices } = tools();
  const report = await voices.run(project());
  assert.deepEqual(report.generated, ['01', '02']);
  assert.deepEqual(voice.requests.map((request) => request.lineId), ['01'], 'only the spoken line asks the voice');
  const record = await store.read('02');
  assert.equal(record.durationSeconds, 3);
  assert.equal(record.file, 'voice/02.wav');
  assert.deepEqual(record.envelope, Array(90).fill(0));
  assert.equal(record.visemes, 'X'.repeat(90));
  assert.ok(store.audios.get('02')!.samples().every((sample) => sample === 0));
});

test('a silent line is current once made, and its hash follows only its silence', async () => {
  const { voice, voices } = tools();
  const made = project();
  await voices.run(made);
  assert.deepEqual((await voices.run(made)).skipped, ['01', '02']);
  const hash = async (data: Data) => (await currentVoice(project([data]), lineOf(project([data]), data.id), voice)).hash;
  assert.notEqual(await hash(SILENT), await hash({ ...SILENT, performedBy: { silence: 2 } }));
  assert.equal(await hash(SILENT), await hash({ ...SILENT, text: '[A pipa] cai' }), 'its text is never heard');
});

test('the voice stage prices a silent line at zero', async () => {
  const { voice, store } = tools();
  const priced = Object.assign(voice, { estimate: () => CostEstimate.ofDollars(1) });
  const { costs } = await voiceItems(project(), { voice: priced, voices: store } as never);
  assert.deepEqual(costs.map((cost) => cost.dollars()), [1, 0]);
});

test('a silent 3 s line with a big text is a 3 s segment with the big text and no caption', async () => {
  const props = await timeline();
  const silent = props.segments[1]!;
  assert.equal(silent.lineDuration, 90);
  assert.equal(silent.totalDuration, 90, 'no line pause after a silence');
  assert.deepEqual(silent.words, []);
  assert.equal(silent.holdAfter, undefined, 'no countdown label');
  assert.deepEqual(silent.scene.type === 'scenario' && silent.scene.highlight, QUESTION);
  assert.equal(props.totalFrames, silent.start + 90);
});

test('the beats of a silent line spread over its silence', async () => {
  const beats = [{ expression: 'happy' }, { sfx: 'pop' }] as const;
  const props = await timeline(project([SPOKEN, { ...SILENT, text: '[A pipa arrasta na grama] e [para]', beats }]));
  const frames = props.segments[1]!.beats.map((beat) => beat.frame);
  assert.equal(frames[0], 0);
  assert.ok(frames[1]! > 45 && frames[1]! < 90, `${frames[1]}`);
  assert.deepEqual(props.segments[1]!.words, [], 'the beat text is never a caption');
});

test('the SRT has no entry for a silent line', async () => {
  const props = await timeline(project([SPOKEN, { ...SILENT, text: 'Qual pipa você escolheria?' }]));
  const srt = srtOf(props);
  assert.equal(srt, srtOf({ ...props, segments: props.segments.slice(0, 1) }));
  assert.doesNotMatch(srt, /Qual pipa/);
});

test('a part cut over a silent line keeps it as a normal segment', async () => {
  const props = await timeline();
  const cut: CutJson = { intro: { kind: 'part', text: 'Parte 2', seconds: 1.2 }, outro: { kind: 'call', text: 'Comenta!', seconds: 3 }, look: DEFAULT_LOOK };
  const part = partCut(props, { lineIds: ['02'] }, cut);
  assert.deepEqual(part.segments, [{ ...props.segments[1]!, start: 0 }]);
  assert.equal(part.totalFrames, 90);
});

test('before the voices, the check and the episode estimate time a silent line by its silence, with no pause after', () => {
  const made = project();
  assert.equal(lineSeconds(lineOf(made, '02'), made.language()), 3);
  assert.equal(estimatedPartSeconds(made, [lineOf(made, '02')]), 3);
});

test('the check raises no voice warning and no caption overlap for a silent line', async () => {
  const made = project([SPOKEN, { ...SILENT, text: 'Qual pipa você escolheria? Conta pra gente qual foi a sua preferida de todas!' }]);
  const check = new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs: new FakeRigCatalog(), library: new FakeSceneLibrary() });
  assert.deepEqual(check.run(made), { errors: [], warnings: [] });
  const warnings = await recordingWarnings('/nowhere', Script.of(['A'], Lines.of([lineOf(made, '02')])));
  assert.deepEqual(warnings, [], 'with own recordings, none is asked for it');
});

test('the check measures no caption on a silent line: a word too long or a caption over the legs is nothing there', () => {
  const check = new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs: new FakeRigCatalog(), library: new FakeSceneLibrary() });
  const low: Scene = { type: 'scenario', background: { vector: 'village' }, characters: [{ character: 'fofo', position: { x: 0.5, y: 0.8 } }] };
  const long = { ...SILENT, text: 'Oi pneumoultramicroscopicossilicovulcanoconiótico.', scene: low };
  for (const aspect of [AspectRatio.VERTICAL, AspectRatio.HORIZONTAL]) {
    const spoken = check.run(project([SPOKEN, { ...long, performedBy: undefined }], aspect));
    assert.ok(spoken.errors.length + spoken.warnings.length > 0, 'the same line, spoken, has its caption checked');
    assert.deepEqual(check.run(project([SPOKEN, long], aspect)), { errors: [], warnings: [] }, aspect.text());
  }
});

test('a silent line said by the narrator, with a direction, gets no voice warning', () => {
  const narrator = Character.of(CharacterId.of('narrator'), { name: 'Narrador', parameters: {}, voice: { id: 'vivian' }, defaultExpression: 'neutral' });
  const fofoMember = Character.of(fofo, { name: 'Fofo', rig: 'test', parameters: {}, voice: { id: 'vivian' }, defaultExpression: 'neutral' });
  const lines = [Line.of(fofo, { ...SPOKEN, chapter: Chapter.of(1) }), Line.of(CharacterId.of('narrator'), { ...SILENT, direction: 'calmo', chapter: Chapter.of(1) })];
  const made = Project.of(
    { title: 'T', format: 'story', language: Language.PORTUGUESE, aspect: AspectRatio.HORIZONTAL, captionStyle: 'words', voice: { provider: 'gemini' } },
    { cast: Cast.of([fofoMember, narrator]), script: Script.of(['A'], Lines.of(lines)), warnings: [] },
  );
  const check = new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs: new FakeRigCatalog(), library: new FakeSceneLibrary() });
  assert.deepEqual(check.run(made).warnings, []);
});

test('on a silent line no one speaks: the mouth stays shut, no name tag lights, the shots see no speaker nor question', async () => {
  const made = project([SPOKEN, { ...SILENT, text: 'Qual pipa você escolheria?' }]);
  const props = await timeline(made);
  const [said, quiet] = props.segments;
  assert.equal(quiet!.silent, true);
  assert.equal('silent' in said!, false, 'a spoken segment keeps its shape');
  assert.deepEqual(mouthInSegment({ segment: quiet!, id: 'fofo', relative: 10 }), { speaking: false, viseme: 'X', opening: 0 });
  assert.equal(mouthInSegment({ segment: said!, id: 'fofo', relative: 10 }).speaking, true);
  const clock = VideoClock.of(props.totalFrames);
  const runs = SceneRuns.of(props, clock);
  const run = runs.each().at(-1)!;
  assert.equal(runs.sceneAt(run, 30).speaker, '', 'no presenter is lit as speaking');
  const [shotLine] = shotLinesOf(run, lineIndexOf(made.script().lines().each()));
  assert.deepEqual([shotLine!.speaker, shotLine!.question], ['', false]);
});
