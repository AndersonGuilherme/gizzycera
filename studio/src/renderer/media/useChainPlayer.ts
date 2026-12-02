import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import type { PreviewStep } from '../editor/linePreview.ts';

type Slot = MutableRefObject<HTMLAudioElement | null>;

// Plays one audio to its end (an error or a stop ends it too).
function playOnce(url: string, slot: Slot): Promise<void> {
  return new Promise((done) => {
    const audio = new Audio(url);
    slot.current = audio;
    ['ended', 'error', 'pause'].forEach((name) => audio.addEventListener(name, () => done(), { once: true }));
    void audio.play().catch(() => done());
  });
}

const waited = (seconds: number) => new Promise<void>((done) => setTimeout(done, seconds * 1000));

async function runSteps(steps: readonly PreviewStep[], alive: () => boolean, slot: Slot): Promise<void> {
  const [step, ...rest] = steps;
  if (!step || !alive()) return;
  await ('wait' in step ? waited(step.wait) : playOnce(step.play, slot));
  return runSteps(rest, alive, slot);
}

/** Plays "fala → pausa → próxima" one step after the other; a new play or a stop ends the one before. */
export function useChainPlayer() {
  const [playing, setPlaying] = useState(false);
  const [run, slot] = [useRef(0), useRef<HTMLAudioElement | null>(null)];
  const stop = useCallback(() => (run.current++, slot.current?.pause(), setPlaying(false)), []);
  useEffect(() => stop, [stop]);
  const play = useCallback((steps: readonly PreviewStep[]) => {
    stop();
    const mine = ++run.current;
    setPlaying(true);
    void runSteps(steps, () => run.current === mine, slot).then(() => run.current === mine && setPlaying(false));
  }, [stop]);
  return { play, stop, playing };
}
