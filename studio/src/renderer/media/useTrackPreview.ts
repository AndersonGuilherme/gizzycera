import { useEffect, useRef, useState } from 'react';

const soundOf = (url: string, ended: () => void): HTMLAudioElement => {
  const sound = new Audio(url);
  sound.addEventListener('ended', ended);
  return sound;
};

/** Hearing one pack track at a time in the picker: `toggle` plays it (stopping another) or stops it; leaving stops it. */
export function useTrackPreview() {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState<string | undefined>();
  const stop = () => {
    audio.current?.pause();
    audio.current = null;
    setPlaying(undefined);
  };
  useEffect(() => () => audio.current?.pause(), []);
  const toggle = (id: string, url: string) => {
    const again = playing === id;
    stop();
    if (again) return;
    const sound = soundOf(url, () => setPlaying((now) => (now === id ? undefined : now)));
    audio.current = sound;
    setPlaying(id);
    void sound.play().catch(() => setPlaying(undefined));
  };
  return { playing, toggle };
}
