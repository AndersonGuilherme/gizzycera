import type { AiTask, Settings } from '../../shared/settings.ts';
import type { MediaCore } from '../ports/MediaCore.ts';
import { translate } from '../text.ts';
import { StudioError } from './StudioError.ts';

type Guarded = Exclude<AiTask, 'voice'>;

/** The refusal of an AI task turned off: it offers Settings, where the task can be turned on again. */
export const aiOff = (task: Guarded): StudioError => new StudioError('needs-setup', translate(`errors.aiOff.${task}`));

/** Resolves when the AI task is on in Settings; refuses before any paid call when it is off. */
export function requireAi(settings: () => Promise<Settings>, task: Guarded): () => Promise<void> {
  return async () => {
    if (!(await settings()).aiUse[task]) throw aiOff(task);
  };
}

const IMAGE_CALLS: ReadonlySet<PropertyKey> = new Set(['imageCost', 'generateImage']);

/**
 * Core's media stages with the image AI behind its switch: its cost and its image are refused while the AI for images
 * is off (the scene keeps a library background or the person's own picture); everything else goes through as it is.
 */
export function imageAiSwitched(core: MediaCore, required: () => Promise<void>): MediaCore {
  return new Proxy(core, {
    get(target, name) {
      const value: unknown = Reflect.get(target, name, target);
      if (typeof value !== 'function') return value;
      const bound = (value as (...parts: unknown[]) => unknown).bind(target);
      if (!IMAGE_CALLS.has(name)) return bound;
      return async (...parts: unknown[]) => required().then(() => bound(...parts));
    },
  });
}
