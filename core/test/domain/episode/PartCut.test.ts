import { test } from 'node:test';
import assert from 'node:assert/strict';
import { partCut } from '../../../src/domain/episode/PartCut.ts';
import type { PartMusic } from '../../../src/domain/music/recutMusic.ts';
import type { CutJson } from '../../../src/domain/episode/cutCards.ts';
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
  // Changes exactly at the part 03-04 start (180) and exactly at its end (360).
  changes: [{ frame: 0, values: { day: 1, coins: 3 } }, { frame: 180, values: { coins: 4 } }, { frame: 300, values: { coins: 5 } }, { frame: 360, values: { day: 2 } }],
};
const MUSIC = [{ file: 'music-pack/bed.ogg', from: 0, duration: 570, keyframes: [[0, 0], [30, 0.16], [525, 0.16], [570, 0]] as [number, number][] }];
// Each run opens with its shot, as the planner places them: 0 (key 0), 180 (key 1), 360 (key 2), with cuts inside.
const FULL: VideoProps = props(SEGMENTS, {
  width: 1080, height: 1920, shots: [shot(0, 0), shot(120, 0), shot(180, 1), shot(200, 1), shot(360, 2), shot(400, 2)], gauges: GAUGES, music: MUSIC,
  soundEffects: [{ frame: 100, sound: 'pop' }, { frame: 180, sound: 'ding' }, { frame: 250, sound: 'coin' }, { frame: 360, sound: 'gong' }],
});
const CUT: CutJson = { intro: { kind: 'part', text: 'Parte 2', seconds: 1.2 }, outro: { kind: 'call', text: 'O que acontece agora? Comenta!', seconds: 3 }, look: DEFAULT_LOOK };
const cutOf = (lineIds: readonly string[], full: VideoProps = FULL) => partCut(full, { lineIds }, CUT);

test('the cut keeps the part segments as they are, rebased to its first line', () => {
  const cut = cutOf(['03', '04']);
  assert.deepEqual(cut.segments, FULL.segments.slice(2, 4).map((each) => ({ ...each, start: each.start - 180 })));
  assert.equal(cut.totalFrames, 180);
  assert.deepEqual(cut.cut, CUT);
  assert.equal(cut.width, 1080);
});

test('the run\'s opening shot (at the part start) stays at 0 and the later cuts are rebased', () => {
  assert.deepEqual(cutOf(['03', '04']).shots, [{ ...shot(180, 1), from: 0 }, { ...shot(200, 1), from: 20 }]);
  assert.deepEqual(cutOf(['05', '06']).shots, [{ ...shot(360, 2), from: 0 }, { ...shot(400, 2), from: 40 }]);
});

test('a shot of the same run set before the part start is the one on screen at 0', () => {
  const early = { ...FULL, shots: [shot(0, 0), shot(150, 1), shot(200, 1)] };
  assert.deepEqual(cutOf(['03', '04'], early).shots, [{ ...shot(150, 1), from: 0 }, { ...shot(200, 1), from: 20 }]);
});

test('a shot of an earlier run is not carried into the cut', () => {
  const earlier = { ...FULL, shots: [shot(0, 0), shot(120, 0), shot(200, 1)] };
  assert.deepEqual(cutOf(['03', '04'], earlier).shots, [{ ...shot(200, 1), from: 20 }]);
});

test('the sound effects of the part, rebased', () => {
  assert.deepEqual(cutOf(['03', '04']).soundEffects, [{ frame: 0, sound: 'ding' }, { frame: 70, sound: 'coin' }]);
});

test('the gauges start with the values in force at the first line, then the changes inside the part', () => {
  const gauges = cutOf(['03', '04']).gauges!;
  const values = (states: ReturnType<GaugeTrack['at']>) => states.map(({ definition, value }) => [definition.id, value]);
  assert.deepEqual(values(GaugeTrack.of(gauges).at(0)), values(GaugeTrack.of(FULL.gauges).at(180)));
  assert.deepEqual(gauges.changes, [{ frame: 0, values: { day: 1, coins: 4 } }, { frame: 120, values: { coins: 5 } }], 'the change at 180 opens the cut, the one at 360 is the next part\'s');
  assert.deepEqual(gauges.definitions, GAUGES.definitions);
  assert.deepEqual(cutOf(['05', '06']).gauges!.changes, [{ frame: 0, values: { day: 2, coins: 5 } }]);
});

test('the music comes from the part\'s music source, asked for the part range (to the end of the call card) and its own speech', () => {
  const asked: Parameters<PartMusic>[] = [];
  const bed = [{ file: 'music-pack/bed.ogg', from: 0, duration: 270, keyframes: [[0, 0], [270, 0]] as [number, number][] }];
  const music: PartMusic = (...args) => (asked.push(args), bed);
  const cut = partCut(FULL, { lineIds: ['03', '04'], music }, CUT);
  assert.deepEqual(cut.music, bed);
  assert.deepEqual(asked, [[{ from: 180, to: 360, cutEnd: 180 + 90 }, [{ from: 0, to: 70 }, { from: 90, to: 160 }]]]);
});

test('without a music source the cut has no music key (the full bed is never copied)', () => {
  assert.equal('music' in cutOf(['03', '04']), false);
});

test('props without shots, gauges or music give a cut without them', () => {
  const bare = props(SEGMENTS);
  const cut = cutOf(['03', '04'], bare);
  assert.equal('shots' in cut, false);
  assert.equal('gauges' in cut, false);
  assert.equal('music' in cut, false);
});

test('a part must start on a line that opens a scene', () => {
  assert.throws(() => cutOf(['04']), (error: Error) =>
    error instanceof DomainError && error.message === 'a parte precisa começar numa fala que abre cena (a fala 04 continua a cena anterior)');
});

test('the part lines must follow each other in the video, and exist', () => {
  assert.throws(() => cutOf(['03', '05']), (error: Error) => error instanceof DomainError && /05/.test(error.message) && /seguidas/.test(error.message));
  assert.throws(() => cutOf(['03', '99']), (error: Error) => error instanceof DomainError && /99/.test(error.message));
  assert.throws(() => cutOf([]), DomainError);
});

test('the parts join back into the full timeline exactly', () => {
  const parts = [['01', '02'], ['03', '04'], ['05', '06']];
  const joined = parts.flatMap((ids) => {
    const s0 = FULL.segments.find(({ lineId }) => lineId === ids[0])!.start;
    return cutOf(ids).segments.map((each) => ({ ...each, start: each.start + s0 }));
  });
  assert.deepEqual(joined, FULL.segments);
});
