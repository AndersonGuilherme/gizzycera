// Part of the composition point (see composition.ts): the image AI providers and the scenario images.
import type { ImageProvider } from '../../../application/ports/ImageProvider.ts';
import type { ScenarioImageStore } from '../../../application/ports/ScenarioImageStore.ts';
import { GenerateScenarioImages } from '../../../application/use-cases/images/GenerateScenarioImages.ts';
import { IMAGE_PROVIDERS, type ImageProviderName } from '../../../domain/ai/ImageProviderName.ts';
import type { Project } from '../../../domain/project/Project.ts';
import { FAL_IMAGE_API } from '../../../infrastructure/ai/image/falImageApi.ts';
import { GEMINI_IMAGE_API } from '../../../infrastructure/ai/image/geminiImageApi.ts';
import { HttpImageProvider } from '../../../infrastructure/ai/image/HttpImageProvider.ts';
import type { ImageApi } from '../../../infrastructure/ai/image/imageApi.ts';
import { OPENAI_IMAGE_API } from '../../../infrastructure/ai/image/openAiImageApi.ts';
import { DiskScenarioImageStore } from '../../../infrastructure/disk/DiskScenarioImageStore.ts';
import { keepProjectImageProvider } from '../../../infrastructure/disk/projectImageProvider.ts';
import { realWait as wait } from '../../../infrastructure/http/serviceRequest.ts';
import type { AiOverrides } from './aiOverrides.ts';
import { cliKeyStore } from './text.ts';

const APIS: Readonly<Record<ImageProviderName, ImageApi>> = { openai: OPENAI_IMAGE_API, gemini: GEMINI_IMAGE_API, fal: FAL_IMAGE_API };
// The model of each image provider can be changed without touching the code; empty means the default.
const MODEL_VARIABLES: Readonly<Record<ImageProviderName, string>> = {
  openai: 'GIZZY_OPENAI_IMAGE_MODEL',
  gemini: 'GIZZY_GEMINI_IMAGE_MODEL',
  fal: 'GIZZY_FAL_IMAGE_MODEL',
};

const modelOf = (name: ImageProviderName) => process.env[MODEL_VARIABLES[name]]?.trim() || undefined;

/** The image provider, with the model of GIZZY_<PROVIDER>_IMAGE_MODEL or the default; the key is read only when called. */
export function imageProviderOf(name: ImageProviderName, overrides: AiOverrides = {}): HttpImageProvider {
  return new HttpImageProvider(APIS[name], { fetch, keys: cliKeyStore(), wait, ...overrides }, modelOf(name));
}

/** The scenario images of the project folder, made with that provider, and its model (for the estimate line). */
export function scenarioImages(folder: string, name: ImageProviderName, overrides: AiOverrides = {}): Readonly<{ generate: GenerateScenarioImages; model: string }> {
  const images = imageProviderOf(name, overrides);
  return { generate: new GenerateScenarioImages({ images, store: new DiskScenarioImageStore(folder) }), model: images.identity().model };
}

/** The project's store of scenario images (scenes/<id>.png and .json, and their link in script.json). */
export const scenarioImageStore = (folder: string): ScenarioImageStore => new DiskScenarioImageStore(folder);

/**
 * The scenario images made with any image provider (the Studio's: its keys, or its rehearsal painter): the same rules;
 * `store`: the project's store wrapped (the Studio writes the script link in its folder queue).
 */
export function scenarioImagesWith(folder: string, images: ImageProvider, store: ScenarioImageStore = scenarioImageStore(folder)): GenerateScenarioImages {
  return new GenerateScenarioImages({ images, store });
}

/**
 * The project keeps the image provider its images are made with (the person's latest choice): its status then weighs
 * them against that provider, not a default one that would call them out of date and ask to pay for them again.
 */
export const keepImageProvider = (folder: string, name: ImageProviderName): Promise<void> => keepProjectImageProvider(folder, name);

/** The project's `imageProvider`; without it, the first one with a key (OpenAI when none has, whose error says where to put it). */
export function defaultImageProvider(project: Project, overrides: AiOverrides = {}): ImageProviderName {
  const keys = overrides.keys ?? cliKeyStore();
  return project.imageProvider() ?? IMAGE_PROVIDERS.find((name) => keys.get(name) !== undefined) ?? 'openai';
}
