import type { PartPose } from './PartPose.ts';

type Join = (first: number, second: number) => number;

const add: Join = (first, second) => first + second;
const multiply: Join = (first, second) => first * second;

function joined(first: number | undefined, second: number | undefined, join: Join): number | undefined {
  if (first === undefined) return second;
  if (second === undefined) return first;
  return join(first, second);
}

/** Two poses on one part: turns and lifts add, squeezes and fades multiply; a field neither sets stays unset. */
export function combined(first: PartPose, second: PartPose): PartPose {
  const pose = {
    rotate: joined(first.rotate, second.rotate, add),
    dy: joined(first.dy, second.dy, add),
    scaleX: joined(first.scaleX, second.scaleX, multiply),
    opacity: joined(first.opacity, second.opacity, multiply),
  };
  return Object.fromEntries(Object.entries(pose).filter(([, value]) => value !== undefined)) as PartPose;
}
