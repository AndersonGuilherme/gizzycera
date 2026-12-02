import { IMAGE_PROVIDERS, TEXT_PROVIDERS, VOICE_PROVIDERS, type AiTask, type ProviderChoices, type SettingsPatch } from '../../../shared/settings.ts';

type Label = 'accounts.text' | 'accounts.image' | 'accounts.voice';
export type AiChoice = Readonly<{ task: AiTask; label: Label; options: readonly ProviderChoices[AiTask][] }>;

/** The three AI tasks and the services each can use (the voice's are the paid ones: its free path is the local voice). */
export const AI_CHOICES: readonly AiChoice[] = [
  { task: 'text', label: 'accounts.text', options: TEXT_PROVIDERS },
  { task: 'image', label: 'accounts.image', options: IMAGE_PROVIDERS },
  { task: 'voice', label: 'accounts.voice', options: VOICE_PROVIDERS.filter((provider) => provider !== 'qwen') },
];

/**
 * Turning a task's AI on or off. Off is kept as it is (the service chosen stays for later). On, the voice gets a paid
 * service when the one kept is the local voice (Gemini: it has a free tier), so the box never shows "on" with nothing chosen.
 */
export function aiSwitchPatch(task: AiTask, on: boolean, providers: ProviderChoices): SettingsPatch {
  const aiUse = { [task]: on };
  if (on && task === 'voice' && providers.voice === 'qwen') return { aiUse, providers: { voice: 'gemini' } };
  return { aiUse };
}
