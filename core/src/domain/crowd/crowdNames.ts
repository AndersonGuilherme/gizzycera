import type { CrowdLook, CrowdMood, CrowdPreset } from './CrowdPresets.ts';

/** A crowd preset's, mood's or look's name in each language the projects use. */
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

export const CROWD_LOOK_NAMES: Readonly<Record<CrowdLook, CrowdNames>> = {
  modern: { 'pt-BR': 'roupa de hoje', en: 'modern clothes' },
  medieval: { 'pt-BR': 'medieval', en: 'medieval' },
  friars: { 'pt-BR': 'frades', en: 'friars' },
};
