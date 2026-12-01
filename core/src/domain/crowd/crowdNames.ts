import type { CrowdMood, CrowdPreset } from './CrowdPresets.ts';

/** A crowd preset's or mood's name in each language the projects use. */
export type CrowdNames = Readonly<{ 'pt-BR': string; en: string }>;

export const CROWD_PRESET_NAMES: Readonly<Record<CrowdPreset, CrowdNames>> = {
  classroom: { 'pt-BR': 'sala de aula', en: 'classroom' },
  audience: { 'pt-BR': 'plateia', en: 'audience' },
  bus: { 'pt-BR': 'ônibus', en: 'bus' },
  street: { 'pt-BR': 'rua', en: 'street' },
  festival: { 'pt-BR': 'festa ao ar livre', en: 'outdoor festival' },
};

export const CROWD_MOOD_NAMES: Readonly<Record<CrowdMood, CrowdNames>> = {
  calm: { 'pt-BR': 'calma', en: 'calm' },
  sad: { 'pt-BR': 'triste', en: 'sad' },
  cheering: { 'pt-BR': 'festejando', en: 'cheering' },
};
