import { z } from 'zod';
import { ASPECTS, type ChannelName, type RequestOf } from '../../shared/contract.ts';
import { MUSIC_VOLUME } from '../../shared/music.ts';
import { AUDIENCES, MOTIONS, PACINGS } from '../../shared/video.ts';
import { translate } from '../text.ts';
import { RENDER_CUT } from './episodeSchemas.ts';

const nothing = z.object({}).strict();
const folder = z.string().trim().min(1, { error: () => translate('errors.emptyFolder') });
const aspect = z.enum(ASPECTS);

// A pack track id or an own file of the project (core's check refuses an unknown track or a file outside the project).
const name = z.string().trim().min(1).max(512);
const music = z.union([z.literal(false), z.object({ track: name.optional(), file: name.optional(), volume: z.number().min(MUSIC_VOLUME.min).max(MUSIC_VOLUME.max).optional() }).strict()]);

type VideoChannel = Extract<ChannelName, `video.${string}` | `music.${string}`>;

/** The Video stage's and the music picker's payloads: a folder (granted, checked by the services), an aspect, a music choice. */
export const VIDEO_SCHEMAS: { readonly [Name in VideoChannel]: z.ZodType<RequestOf<Name>> } = {
  'video.render': z.object({ folder, aspect, cut: RENDER_CUT.optional() }).strict(),
  'video.cancel': z.object({ folder }).strict(),
  'video.status': nothing,
  'video.preview': z.object({ folder, aspect: aspect.optional() }).strict(),
  'video.setMotion': z.object({ folder, motion: z.enum(MOTIONS) }).strict(),
  'video.setAudience': z.object({ folder, audience: z.enum(AUDIENCES).optional() }).strict(),
  'video.setPacing': z.object({ folder, pacing: z.enum(PACINGS).optional() }).strict(),
  'video.setMusic': z.object({ folder, music: music.optional() }).strict(),
  'music.catalog': z.object({ folder }).strict(),
  'music.importFile': z.object({ folder }).strict(),
  'video.openFolder': z.object({ folder }).strict(),
  'video.copyCaptions': z.object({ folder, aspect }).strict(),
  'video.exportCaptions': z.object({ folder, aspect }).strict(),
};
