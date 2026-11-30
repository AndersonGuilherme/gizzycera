import { test } from 'node:test';
import assert from 'node:assert/strict';
import { partCut } from '../../../src/domain/episode/PartCut.ts';
import type { CutJson } from '../../../src/domain/episode/cutCards.ts';
import { duckedKeyframes } from '../../../src/domain/music/Ducking.ts';
import { DEFAULT_LOOK } from '../../../src/domain/series/Series.ts';
import { GaugeTrack, type GaugeJson } from '../../../src/domain/series/GaugeTrack.ts';
import type { SegmentJson, VideoProps } from '../../../src/domain/timeline/VideoProps.ts';
import { DomainError } from '../../../src/domain/DomainError.ts';
import { props, segment } from '../video/videoFixtures.ts';

const IDS = ['01', '02', '03', '04', '05', '06'];
// 6 lines of 90 frames; a new scene opens at lines 01, 03 and 05 (scene keys 0, 1, 2).
const SEGMENTS: SegmentJson[] = IDS.map((lineId, index) => segment({
  lineId, start: index * 90, lineDuration: 70, totalDuration: 90, sceneKey: Math.floor(index / 2), audio: `voice/${lineId}.wav`,
  words: [{ text: `fala${lineId}`, start: 4, end: 60 }],
}));
const shot = (from: number, sceneKey: number) => ({ from, sceneKey, type: 'medium' as const, who: ['ana'], framing: { zoom: 1 + from / 1000, x: 0, y: 0 } });
const GAUGES: GaugeJson = {
  definitions: [{ id: 'day', kind: 'day', label: 'Dia' }, { id: 'coins', kind: 'counter', label: 'Moedas' }],
  changes: [{ frame: 0, values: { day: 1, coins: 3 } }, { frame: 300, values: { coins: 5 } }],
};
const BED = 540 + 30;
const MUSIC = [{ file: 'music-pack/bed.ogg', from: 0, duration: BED, keyframes: duckedKeyframes({ frames: BED, base: 0.16 }, [], 30) }];
// The shot at 120 belongs to the run that opens at 180 (key 1): it stands for a shot already on screen at the cut's first frame.
const FULL: VideoProps = props(SEGMENTS, {
  width: 1080, height: 1920, shots: [shot(0, 0), shot(120, 1), shot(200, 1), shot(400, 2)], gauges: GAUGES, music: MUSIC,
  soundEffects: [{ frame: 100, sound: 'pop' }, { frame: 180, sound: 'ding' }, { frame: 250, sound: 'coin' }, { frame: 360, sound: 'gong' }],
});
const CUT: CutJson = { intro: { kind: 'part', text: 'Parte 2', seconds: 1.2 }, outro: { kind: 'call', text: 'O que acontece agora? Comenta!', seconds: 3 }, look: DEFAULT_LOOK };

test('the cut keeps the part segments as they are, rebased to its first line', () => {
  const cut = partCut(FULL, ['03', '04'], CUT);
  assert.deepEqual(cut.segments, FULL.segments.slice(2, 4).map((each) => ({ ...each, start: each.start - 180 })));
  assert.equal(cut.totalFrames, 180);
  assert.deepEqual(cut.cut, CUT);
  assert.equal(cut.width, 1080);
});

test('the cut opens on the shot already on screen and keeps the later cuts, rebased', () => {
  const shots = partCut(FULL, ['03', '04'], CUT).shots!;
  assert.deepEqual(shots[0], { ...shot(120, 1), from: 0 });
  assert.deepEqual(shots[1], { ...shot(200, 1), from: 20 });
  assert.equal(shots.length, 2);
});

test('a shot of an earlier run is not carried into the cut', () => {
  const earlier = { ...FULL, shots: [shot(0, 0), shot(120, 0), shot(200, 1)] };
  assert.deepEqual(partCut(earlier, ['03', '04'], CUT).shots, [{ ...shot(200, 1), from: 20 }]);
});

test('the sound effects of the part, rebased', () => {
  assert.deepEqual(partCut(FULL, ['03', '04'], CUT).soundEffects, [{ frame: 0, sound: 'ding' }, { frame: 70, sound: 'coin' }]);
});

test('the gauges start with the values in force at the first line, then the changes inside the part', () => {
  const gauges = partCut(FULL, ['03', '04'], CUT).gauges!;
  const values = (states: ReturnType<GaugeTrack['at']>) => states.map(({ definition, value }) => [definition.id, value]);
  assert.deepEqual(values(GaugeTrack.of(gauges).at(0)), values(GaugeTrack.of(FULL.gauges).at(180)));
  assert.deepEqual(gauges.changes, [{ frame: 0, values: { day: 1, coins: 3 } }, { frame: 120, values: { coins: 5 } }]);
  assert.deepEqual(gauges.definitions, GAUGES.definitions);
});

test('the music restarts with the part: one cue from 0, faded in and faded out at the end of the outro card', () => {
  const [cue, ...rest] = partCut(FULL, ['03', '04'], CUT).music!;
  assert.deepEqual(rest, []);
  assert.equal(cue!.from, 0);
  assert.equal(cue!.file, 'music-pack/bed.ogg');
  assert.equal(cue!.duration, 180 + 90);
  assert.deepEqual(cue!.keyframes[0], [0, 0]);
  assert.deepEqual(cue!.keyframes.at(-1), [270, 0]);
});

test('props without shots, gauges or music give a cut without them', () => {
  const bare = props(SEGMENTS);
  const cut = partCut(bare, ['03', '04'], CUT);
  assert.equal('shots' in cut, false);
  assert.equal('gauges' in cut, false);
  assert.equal('music' in cut, false);
});

test('a part must start on a line that opens a scene', () => {
  assert.throws(() => partCut(FULL, ['04'], CUT), (error: Error) =>
    error instanceof DomainError && error.message === 'a parte precisa começar numa fala que abre cena (a fala 04 continua a cena anterior)');
});

test('the part lines must follow each other in the video, and exist', () => {
  assert.throws(() => partCut(FULL, ['03', '05'], CUT), (error: Error) => error instanceof DomainError && /05/.test(error.message) && /seguidas/.test(error.message));
  assert.throws(() => partCut(FULL, ['03', '99'], CUT), (error: Error) => error instanceof DomainError && /99/.test(error.message));
  assert.throws(() => partCut(FULL, [], CUT), DomainError);
});

test('the parts join back into the full timeline exactly', () => {
  const parts = [['01', '02'], ['03', '04'], ['05', '06']];
  const joined = parts.flatMap((ids) => {
    const s0 = FULL.segments.find(({ lineId }) => lineId === ids[0])!.start;
    return partCut(FULL, ids, CUT).segments.map((each) => ({ ...each, start: each.start + s0 }));
  });
  assert.deepEqual(joined, FULL.segments);
});
