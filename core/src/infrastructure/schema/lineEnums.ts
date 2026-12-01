import { z } from 'zod';
import { EXPRESSIONS, POSES } from '../../domain/cast/PoseAndExpression.ts';
import { SOUND_EFFECTS } from '../../domain/sound/SoundEffectIds.ts';

// The named lists a script repeats: one schema each, so the AI reference writes each list once under `$defs` (a line,
// its reaction, a beat, a contact reaction and a character's default expression all refer to the same one).
export const poseSchema = z.enum(POSES);
export const expressionSchema = z.enum(EXPRESSIONS);
export const sfxSchema = z.enum(SOUND_EFFECTS);
