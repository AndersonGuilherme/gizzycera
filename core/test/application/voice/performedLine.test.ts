import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BuildTimeline } from '../../../src/application/use-cases/BuildTimeline.ts';
import { GenerateVoices } from '../../../src/application/use-cases/GenerateVoices.ts';
import { voiceItems } from '../../../src/application/use-cases/status/stageItems.ts';
import { currentVoice } from '../../../src/application/use-cases/voiceHash.ts';
import { Cast } from '../../../src/domain/cast/Cast.ts';
import { Character } from '../../../src/domain/cast/Character.ts';
import { CostEstimate } from '../../../src/domain/ai/CostEstimate.ts';
import { Project } from '../../../src/domain/project/Project.ts';
import { Chapter } from '../../../src/domain/script/Chapter.ts';
import { Line, type LineData } from '../../../src/domain/script/Line.ts';
import { Lines } from '../../../src/domain/script/Lines.ts';
import { Script } from '../../../src/domain/script/Script.ts';
import { SOUND_RATE, synthesizedSound } from '../../../src/domain/sound/SynthesizedSounds.ts';
import { CharacterId } from '../../../src/domain/values/CharacterId.ts';
import { Language } from '../../../src/domain/values/Language.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { Fps, Seconds } from '../../../src/domain/values/Time.ts';
import { FakeAligner } from '../../doubles/FakeAligner.ts';
import { FakePhonemizer } from '../../doubles/FakePhonemizer.ts';
import { FakeVoice } from '../../doubles/FakeVoice.ts';
import { InMemoryVoiceStore } from '../../doubles/InMemoryVoiceStore.ts';

const fofo = CharacterId.of('fofo');
const SNEEZE = { id: '02', text: 'ATCHIIIM!', performedBy: { sfx: 'sneeze-big' } } as const;
type Data = Omit<LineData, 'chapter'>;

function project(lines: readonly Data[] = [{ id: '01', text: 'Ah! Ah!' }, SNEEZE]): Project {
  const character = Character.of(fofo, { name: 'Fofo', rig: 'test', parameters: {}, voice: { id: 'vivian' }, defaultExpression: 'neutral' });
  const list = lines.map((data) => Line.of(fofo, { ...data, chapter: Chapter.of(1) }));
  return Project.of(
    { title: 'T', format: 'story', language: Language.PORTUGUESE, aspect: AspectRatio.VERTICAL, captionStyle: 'words', voice: { provider: 'gemini' }, audience: 'kids' },
    { cast: Cast.of([character]), script: Script.of(['A'], Lines.of(list)), warnings: [] },
  );
}

function tools() {
  const voice = new FakeVoice();
  const store = new InMemoryVoiceStore();
  return { voice, store, voices: new GenerateVoices({ voice, phonemizer: new FakePhonemizer(), store, aligner: new FakeAligner() }) };
}

const lineOf = (made: Project, id: string) => made.script().lines().each().find((line) => line.id() === id)!;

test('a line a sound effect performs gets no voice call: its audio is the effect, as long as it is', async () => {
  const { voice, store, voices } = tools();
  const report = await voices.run(project());
  assert.deepEqual(report.generated, ['01', '02']);
  assert.deepEqual(voice.requests.map((request) => request.lineId), ['01'], 'only the spoken line asks the voice');
  const record = await store.read('02');
  const effect = synthesizedSound('sneeze-big');
  assert.equal(record.durationSeconds, effect.length / SOUND_RATE);
  assert.equal(record.envelope.length, Seconds.of(record.durationSeconds).toFrames(Fps.DEFAULT).value());
  assert.equal(record.visemes.length, record.envelope.length, 'the mouth moves over the effect as over a short line');
  assert.ok(record.envelope.some((opening) => opening > 0));
  assert.equal(record.file, 'voice/02.wav');
});

test('a performed line is current once made, and its hash follows the effect and the text, never the voice settings', async () => {
  const { voice, store, voices } = tools();
  const made = project();
  await voices.run(made);
  const again = await voices.run(made);
  assert.deepEqual(again.skipped, ['01', '02']);
  const hash = async (data: Data) => (await currentVoice(project([data]), lineOf(project([data]), data.id), voice)).hash;
  assert.notEqual(await hash(SNEEZE), await hash({ ...SNEEZE, performedBy: { sfx: 'sneeze-small' } }));
  assert.notEqual(await hash(SNEEZE), await hash({ ...SNEEZE, text: 'ATCHIM!' }));
  assert.equal(await hash(SNEEZE), await hash({ ...SNEEZE, direction: 'gritando' }), 'a direction does not touch an effect');
  assert.equal(store.savedHash('02'), await hash(SNEEZE));
});

test('the voice stage prices a performed line at zero', async () => {
  const { voice, store } = tools();
  const priced = Object.assign(voice, { estimate: () => CostEstimate.ofDollars(1) });
  const { items, costs } = await voiceItems(project(), { voice: priced, voices: store } as never);
  assert.deepEqual(items.missing(), ['01', '02']);
  assert.deepEqual(costs.map((cost) => cost.dollars()), [1, 0]);
});

test('on the timeline the effect is the segment audio: its length plus the normal pause, the caption shows the text', async () => {
  const { store, voices } = tools();
  const made = project([{ ...SNEEZE, scene: { type: 'talk' } }, { id: '03', text: 'Oi.' }, { id: '04', text: 'ATCHIIIM!' }, { id: '05', text: 'Oi.' }]);
  await voices.run(made);
  const props = await new BuildTimeline({ store }).run(made);
  const [sneeze, , spoken] = props.segments;
  const frames = Seconds.of(synthesizedSound('sneeze-big').length / SOUND_RATE).toFrames(Fps.DEFAULT).value();
  assert.equal(sneeze!.lineDuration, frames);
  assert.equal(sneeze!.totalDuration - sneeze!.lineDuration, spoken!.totalDuration - spoken!.lineDuration, 'the same pause as a spoken line');
  assert.deepEqual(sneeze!.words.map((word) => word.text), ['ATCHIIIM!']);
  assert.equal(sneeze!.audio, 'voice/02.wav');
});
