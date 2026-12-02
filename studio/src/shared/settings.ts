// The settings the first-run wizard and the Settings screen edit. Plain types and constants (shared by all three).
import type { InterfaceLanguage } from './i18n/translate.ts';

export const INTERFACE_LANGUAGES = ['pt-BR', 'en'] as const satisfies readonly InterfaceLanguage[];
export const VOICE_MODELS = ['0.6b', '1.7b'] as const;
export type VoiceModel = (typeof VOICE_MODELS)[number];
/** Where the local voice runs: the processor, CUDA (NVIDIA card, Linux) or DirectML (any DirectX 12 card, Windows). */
export const DEVICES = ['cpu', 'cuda', 'dml'] as const;
export type Device = (typeof DEVICES)[number];
export type GpuDevice = Exclude<Device, 'cpu'>;
/** Who uses Gizzycera (core's `remotionLicense`): Remotion is free for individuals and companies of up to 3 people. */
export const REMOTION_LICENSES = ['pessoa-fisica', 'empresa-ate-3', 'empresa-com-licenca', 'nao-informado'] as const;
export type RemotionLicense = (typeof REMOTION_LICENSES)[number];

/** The service the person picked for each task (spec 5.6): text writes scripts, image paints scenarios, voice speaks. */
export const TEXT_PROVIDERS = ['anthropic', 'openai', 'gemini'] as const;
export const IMAGE_PROVIDERS = ['openai', 'gemini', 'fal'] as const;
export const VOICE_PROVIDERS = ['qwen', 'elevenlabs', 'fish', 'gemini'] as const;
/** The guided tours of the screens (the Script tab has one): each is shown by itself only the first time. */
export const TOURS = ['script'] as const;
export type TourId = (typeof TOURS)[number];
/** The highest first-run wizard step a saved config may name (the wizard clamps it to its own panels). */
export const MAX_SETUP_STEP = 20;

/** The AI tasks the person can turn off one by one: off, the free path is used (writing by hand, library backgrounds, the local voice). */
export const AI_TASKS = ['text', 'image', 'voice'] as const;
export type AiTask = (typeof AI_TASKS)[number];
export type AiUse = Readonly<Record<AiTask, boolean>>;
/** Every AI on: how the Studio behaved before the switches existed. */
export const ALL_AI_ON: AiUse = { text: true, image: true, voice: true };

export type ProviderChoices = Readonly<{
  text: (typeof TEXT_PROVIDERS)[number];
  image: (typeof IMAGE_PROVIDERS)[number];
  voice: (typeof VOICE_PROVIDERS)[number];
}>;

/**
 * Everything the screens show. The Studio's own choices live in its userData (`studio.json`); `modelsDir`, `device`,
 * `model` and `remotionLicense` live in the repository's gizzycera.config.json, shared with the `gizzy` CLI.
 */
export type Settings = Readonly<{
  /** True until the person finishes the first-run wizard. */
  firstRun: boolean;
  language: InterfaceLanguage;
  projectsFolder: string | null;
  defaultProjectsFolder: string;
  providers: ProviderChoices;
  /** Which AI tasks are on; a task off never calls a paid service. */
  aiUse: AiUse;
  modelsDir: string;
  device: Device;
  model: VoiceModel;
  remotionLicense: RemotionLicense;
  /** The tours already seen (finished or skipped); Settings can forget them all. */
  toursSeen: readonly TourId[];
  /** The wizard step the person was on when the app last closed (the first run resumes there). */
  setupStep: number;
}>;

/** What `settings.update` may change; folders change only through `settings.projectsFolder` / `settings.modelsFolder`. */
export type SettingsPatch = Readonly<{
  language?: InterfaceLanguage;
  providers?: Partial<ProviderChoices>;
  aiUse?: Partial<AiUse>;
  device?: Device;
  model?: VoiceModel;
  remotionLicense?: RemotionLicense;
}>;

/** `default`: the suggested folder; `pick`: the system dialog (the window never names a folder itself). */
export type FolderSource = 'default' | 'pick';
