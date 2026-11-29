import type { VoiceProgress } from '../../../shared/voices.ts';
import type { LineDone } from '../../ports/MediaCore.ts';

/** A voice job's progress, as it is told: each line made, then the end (with the last counts). */
export type VoiceProgressTeller = Readonly<{ line: (line: LineDone) => void; ended: () => void }>;

/** Tells a job's progress; each step carries the lines still slow so far (absent while there is none). */
export function voiceProgress(tell: (progress: VoiceProgress) => void, lineId: string): VoiceProgressTeller {
  let last: VoiceProgress = { done: 0, total: 0, lineId };
  const slow: string[] = [];
  return {
    line: ({ done, total, lineId: line, slow: isSlow }) => {
      if (isSlow === true) slow.push(line);
      last = slow.length > 0 ? { done, total, lineId: line, slow: [...slow] } : { done, total, lineId: line };
      tell(last);
    },
    ended: () => tell({ ...last, ended: true }),
  };
}
