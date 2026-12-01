import { z } from 'zod';
import { CROWD_LOOKS, CROWD_MOODS, CROWD_PRESETS } from '../../domain/crowd/CrowdPresets.ts';
import { nonEmptyText } from './refinements.ts';

/** A scene's background crowd: a preset, and optionally its density (0–1), a seed, a mood and a look. */
export const crowdSchema = z
  .object({
    preset: z.enum(CROWD_PRESETS),
    density: z.number().min(0).max(1).optional(),
    seed: nonEmptyText.optional(),
    mood: z.enum(CROWD_MOODS).optional(),
    look: z.enum(CROWD_LOOKS).optional(),
  })
  .strict();
