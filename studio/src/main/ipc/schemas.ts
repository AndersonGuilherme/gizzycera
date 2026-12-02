import { z } from 'zod';
import { onInterfaceLanguage, translate } from '../text.ts';
import { KEY_PROVIDERS, type ChannelName, type RequestOf } from '../../shared/contract.ts';
import { DEVICES, IMAGE_PROVIDERS, INTERFACE_LANGUAGES, MAX_SETUP_STEP, REMOTION_LICENSES, TEXT_PROVIDERS, TOURS, VOICE_MODELS, VOICE_PROVIDERS } from '../../shared/settings.ts';
import { SETUP_TASKS } from '../../shared/setup.ts';
import { MEDIA_SCHEMAS } from './mediaSchemas.ts';
import { VIDEO_SCHEMAS } from './videoSchemas.ts';
import { EPISODE_SCHEMAS } from './episodeSchemas.ts';
import { SERIES_SCHEMAS } from './seriesHandlers.ts';
import { APP_SCHEMAS } from './appHandlers.ts';
import { IDEA_REQUEST, REVISION_REQUEST, SCENE_REQUEST, SCRIPT_REQUEST } from './scriptSchemas.ts';

// zod's own messages (wrong type, unknown key, invalid option) in the interface language, following its changes.
const ZOD_LOCALES = { 'pt-BR': z.locales.ptBR, en: z.locales.en } as const;
onInterfaceLanguage((language) => z.config(ZOD_LOCALES[language]()));

const nothing = z.object({}).strict();
const folder = z.string().trim().min(1, { error: () => translate('errors.emptyFolder') });
const provider = z.enum(KEY_PROVIDERS);
const source = z.object({ source: z.enum(['default', 'pick']) }).strict();
const task = z.object({ task: z.enum(SETUP_TASKS) }).strict();
const providers = z.object({ text: z.enum(TEXT_PROVIDERS), image: z.enum(IMAGE_PROVIDERS), voice: z.enum(VOICE_PROVIDERS) }).partial().strict();
const aiUse = z.object({ text: z.boolean(), image: z.boolean(), voice: z.boolean() }).partial().strict();
const patch = z.object({
  language: z.enum(INTERFACE_LANGUAGES),
  providers,
  aiUse,
  device: z.enum(DEVICES),
  model: z.enum(VOICE_MODELS),
  remotionLicense: z.enum(REMOTION_LICENSES),
}).partial().strict();

/** The zod schema of each channel's payload: the main process trusts nothing the window sends before this. */
export const REQUEST_SCHEMAS: { readonly [Name in ChannelName]: z.ZodType<RequestOf<Name>> } = {
  ...MEDIA_SCHEMAS,
  ...VIDEO_SCHEMAS,
  ...EPISODE_SCHEMAS,
  ...SERIES_SCHEMAS,
  ...APP_SCHEMAS,
  'projects.pick': nothing,
  'projects.launched': nothing,
  'keys.set': z.object({ provider, key: z.string().trim().min(1, { error: () => translate('errors.emptyKey') }).max(4096) }).strict(),
  'keys.remove': z.object({ provider }).strict(),
  'keys.status': nothing,
  'keys.test': z.object({ provider }).strict(),
  'settings.get': nothing,
  'settings.update': patch,
  'settings.projectsFolder': source,
  'settings.modelsFolder': source,
  'settings.finish': nothing,
  'settings.tourSeen': z.object({ tour: z.enum(TOURS) }).strict(),
  'settings.resetTours': nothing,
  'settings.setupStep': z.object({ step: z.number().int().min(0).max(MAX_SETUP_STEP) }).strict(),
  'gpu.status': nothing,
  'models.status': nothing,
  'setup.run': task,
  'setup.stop': task,
  'projects.list': nothing,
  'projects.create': IDEA_REQUEST,
  'projects.duplicate': z.object({ folder }).strict(),
  'projects.trash': z.object({ folder }).strict(),
  'projects.forget': z.object({ folder }).strict(),
  'ideas.presets': nothing,
  'ideas.portraits': nothing,
  'script.estimate': IDEA_REQUEST,
  'script.generate': IDEA_REQUEST,
  'script.cancel': nothing,
  'script.read': z.object({ folder }).strict(),
  'script.save': z.object({ folder, script: SCRIPT_REQUEST }).strict(),
  'script.check': z.object({ folder }).strict(),
  'script.vocabulary': nothing,
  'script.checkScene': SCENE_REQUEST,
  'scriptAi.estimate': REVISION_REQUEST,
  'scriptAi.run': REVISION_REQUEST,
  'scriptAi.cancel': nothing,
  'drafts.list': nothing,
  'drafts.open': z.object({ folder }).strict(),
  'drafts.trash': z.object({ folder }).strict(),
};
