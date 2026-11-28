import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FRAME_COLORS, LESSON_BACKGROUND_STOPS } from '../../../src/presentation/scenes/lesson/theme.ts';

const channel = (value: number) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
const luminance = (hex: string) => {
  const [red, green, blue] = [1, 3, 5].map((at) => channel(Number.parseInt(hex.slice(at, at + 2), 16) / 255));
  return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
};
const contrast = (first: string, second: string) => {
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (light! + 0.05) / (dark! + 0.05);
};

test('the name tags and the chapter names read on the lesson background (WCAG contrast at least 4.5:1)', () => {
  const pairs = Object.values(FRAME_COLORS).flatMap((color) => LESSON_BACKGROUND_STOPS.map((stop) => [color, stop] as const));
  for (const [color, stop] of pairs) assert.ok(contrast(color, stop) >= 4.5, `${color} on ${stop}: ${contrast(color, stop).toFixed(2)}`);
});
