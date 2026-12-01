import type { CatalogItem, CatalogNames } from '../../application/ports/Catalog.ts';
import type { Mood, MusicTrack } from '../../domain/music/MusicTrack.ts';
import type { SoundEffect } from '../../domain/script/Line.ts';
import { BELL_SOUNDS, FOLEY_SOUNDS, KITE_NOTES, type KiteNote } from '../../domain/sound/SoundEffectIds.ts';
import { nameOr } from './catalogNames.ts';

// The catalog's names of the sounds and the music moods, in both languages. The typed tables do not compile when a
// list grows without a name here.
const names = (portuguese: string, english: string): CatalogNames => ({ 'pt-BR': portuguese, en: english });

const KITE_NOTE_NAMES = Object.fromEntries(KITE_NOTES.map((note, index) =>
  [note, names(`nota da pipa ${index + 1}`, `kite note ${index + 1}`)])) as Record<KiteNote, CatalogNames>;
const SOUND_NAMES: Readonly<Record<SoundEffect, CatalogNames>> = {
  'pop': names('pop', 'pop'), 'whoosh': names('vush', 'whoosh'), 'ding': names('ding', 'ding'), 'dings': names('chuva de dings', 'pile of dings'),
  'error': names('erro', 'error'), 'success': names('sucesso', 'success'), 'tick': names('tique', 'tick'),
  'boing': names('boing de mola', 'spring boing'), 'coin': names('moeda', 'coin'), 'notify': names('notificação', 'notification'),
  'gong': names('gongo', 'gong'), 'rimshot': names('ba-dum-tss', 'ba-dum-tss'), 'drumroll': names('rufar de tambor', 'drum roll'),
  'sneeze-tiny': names('espirro pequenininho', 'tiny sneeze'), 'sneeze-small': names('espirro pequeno', 'small sneeze'),
  'sneeze-big': names('espirro enorme', 'big sneeze'), 'whoosh-gust': names('rajada de vento', 'gust of wind'), ...KITE_NOTE_NAMES,
  'bell-near': names('sino perto', 'near bell'), 'bell-far': names('sino ao longe', 'far bell'),
  'bell-prime': names('sino da prima (amanhecer)', 'prime bell (dawn)'), 'bell-sext': names('sino da sexta (meio-dia)', 'sext bell (noon)'),
  'plastic-crackle': names('plástico amassando', 'plastic crackle'), 'laughter-offscreen': names('risadas ao longe', 'laughter offscreen'),
  'flame-blow': names('sopro na chama', 'blowing on a flame'), 'press-creak': names('ranger da prensa', 'press creak'),
  'air-whistle': names('assobio de ar', 'air whistle'), 'door-knock': names('batidas na porta', 'door knocks'),
};
// The group of each sound that is not a cue.
const GROUPS: Readonly<Partial<Record<SoundEffect, string>>> = {
  ...Object.fromEntries(['boing', 'coin', 'notify', 'gong', 'rimshot', 'drumroll', 'sneeze-tiny', 'sneeze-small', 'sneeze-big'].map((sound) => [sound, 'comedy'])),
  ...Object.fromEntries(KITE_NOTES.map((sound) => [sound, 'notes'])), 'whoosh-gust': 'nature',
  ...Object.fromEntries(BELL_SOUNDS.map((sound) => [sound, 'bells'])), ...Object.fromEntries(FOLEY_SOUNDS.map((sound) => [sound, 'foley'])),
};
const SOUND_GROUP_NAMES = { cues: names('sinais', 'cues'), comedy: names('comédia', 'comedy'), notes: names('notas', 'notes'), nature: names('natureza', 'nature'),
  bells: names('sinos', 'bells'), foley: names('ambiente e objetos', 'foley') };

const MOOD_NAMES: Readonly<Record<Mood, CatalogNames>> = {
  happy: names('alegre', 'happy'), playful: names('brincalhona', 'playful'), curious: names('curiosa', 'curious'),
  adventure: names('aventura', 'adventure'), calm: names('calma', 'calm'), tender: names('terna', 'tender'), tense: names('tensa', 'tense'),
  sad: names('triste', 'sad'), epic: names('épica', 'epic'), funny: names('engraçada', 'funny'),
};
/** How long a track's preview plays, in seconds. */
export const MUSIC_PREVIEW_SECONDS = 20;

/** A script sound effect (synthesized by us), heard from its bundled file. */
export function soundItem(sound: SoundEffect, file: string): CatalogItem {
  const group = GROUPS[sound] ?? 'cues';
  const soundNames = SOUND_NAMES[sound];
  const tags = { 'pt-BR': [soundNames['pt-BR'], 'som', 'efeito sonoro'], en: [soundNames.en, 'sound', 'sound effect'] };
  return { kind: 'sound', id: sound, names: soundNames, group, groupNames: nameOr(SOUND_GROUP_NAMES, group), tags, colors: [], licence: 'own', source: 'Gizzycera', listen: { file } };
}

/** A track of the music pack, grouped by its first mood, with its licence and source; its preview is the first 20 s. */
export function musicItem(track: MusicTrack, file: string): CatalogItem {
  const moods = { 'pt-BR': track.moods.map((mood) => MOOD_NAMES[mood]['pt-BR']), en: track.moods.map((mood) => MOOD_NAMES[mood].en) };
  const tags = { 'pt-BR': [...moods['pt-BR'], 'música', 'trilha'], en: [...moods.en, 'music', 'track'] };
  const { id, names: trackNames, seconds, audiences, licence, source } = track;
  const group = track.moods[0] ?? 'calm';
  return { kind: 'music', id, names: trackNames, group, groupNames: MOOD_NAMES[group], tags, colors: [], seconds, moods, audiences, licence, source, listen: { file, seconds: MUSIC_PREVIEW_SECONDS } };
}
