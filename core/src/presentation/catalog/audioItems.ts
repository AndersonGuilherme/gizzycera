import type { CatalogItem, CatalogNames } from '../../application/ports/Catalog.ts';
import type { Mood, MusicTrack } from '../../domain/music/MusicTrack.ts';
import type { SoundEffect } from '../../domain/script/Line.ts';
import { nameOr } from './catalogNames.ts';

// The catalog's names of the sounds and the music moods, in both languages. The typed tables do not compile when a
// list grows without a name here.
const names = (portuguese: string, english: string): CatalogNames => ({ 'pt-BR': portuguese, en: english });

const SOUND_NAMES: Readonly<Record<SoundEffect, CatalogNames>> = {
  pop: names('pop', 'pop'), whoosh: names('vush', 'whoosh'), ding: names('ding', 'ding'), dings: names('chuva de dings', 'pile of dings'),
  error: names('erro', 'error'), success: names('sucesso', 'success'), tick: names('tique', 'tick'),
  boing: names('boing de mola', 'spring boing'), coin: names('moeda', 'coin'), notify: names('notificação', 'notification'),
  gong: names('gongo', 'gong'), rimshot: names('ba-dum-tss', 'ba-dum-tss'), drumroll: names('rufar de tambor', 'drum roll'),
};
const COMEDY: readonly SoundEffect[] = ['boing', 'coin', 'notify', 'gong', 'rimshot', 'drumroll'];
const SOUND_GROUP_NAMES = { cues: names('sinais', 'cues'), comedy: names('comédia', 'comedy') };

const MOOD_NAMES: Readonly<Record<Mood, CatalogNames>> = {
  happy: names('alegre', 'happy'), playful: names('brincalhona', 'playful'), curious: names('curiosa', 'curious'),
  adventure: names('aventura', 'adventure'), calm: names('calma', 'calm'), tender: names('terna', 'tender'), tense: names('tensa', 'tense'),
  sad: names('triste', 'sad'), epic: names('épica', 'epic'), funny: names('engraçada', 'funny'),
};
/** How long a track's preview plays, in seconds. */
export const MUSIC_PREVIEW_SECONDS = 20;

/** A script sound effect (synthesized by us), heard from its bundled file. */
export function soundItem(sound: SoundEffect, file: string): CatalogItem {
  const group = COMEDY.includes(sound) ? 'comedy' : 'cues';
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
