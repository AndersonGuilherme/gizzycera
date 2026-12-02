import type { ComponentType } from 'react';
import type { MessageKey } from '../../../shared/i18n/translate.ts';
import type { Setup } from '../../state/SetupContext.ts';
import { hasPendingKey } from '../../state/keyDrafts.ts';
import { AccountsPanel } from './AccountsPanel.tsx';
import { LanguagePanel } from './LanguagePanel.tsx';
import { LicensePanel } from './LicensePanel.tsx';
import { ProjectsFolderPanel } from './ProjectsFolderPanel.tsx';
import { VoiceModelsPanel } from './VoiceModelsPanel.tsx';

/**
 * `done`: whether this step's work is done. A required step (the projects folder) blocks the wizard until then; an
 * optional one (models, accounts) offers only "Pular por agora" until its own action is done, then "Continuar". The
 * graphics card has no step: it is found and prepared by itself (see gpuAuto.ts), its state shown with the local voice.
 */
export type Panel = Readonly<{ id: string; title: MessageKey; Component: ComponentType; done: (setup: Setup) => boolean; optional: boolean }>;

const always = () => true;
const modelDone = ({ jobs, settings }: Setup) => jobs.models?.voice[settings.model].ready ?? false;
// A key typed and not saved yet counts: moving on saves it. "No AI" at all is a choice too: nothing to do here then.
const noAi = ({ settings }: Setup) => !Object.values(settings.aiUse).some(Boolean);
const accountsDone = (setup: Setup) => Object.values(setup.accounts.status?.keys ?? {}).some((storage) => storage !== null) || hasPendingKey(setup.accounts.drafts) || noAi(setup);

/** The setup panels, in wizard order; the Settings screen shows the same ones. */
export const PANELS: readonly Panel[] = [
  { id: 'language', title: 'panel.language', Component: LanguagePanel, done: always, optional: false },
  { id: 'projects', title: 'panel.projects', Component: ProjectsFolderPanel, done: ({ settings }) => settings.projectsFolder !== null, optional: false },
  { id: 'models', title: 'panel.models', Component: VoiceModelsPanel, done: modelDone, optional: true },
  { id: 'accounts', title: 'panel.accounts', Component: AccountsPanel, done: accountsDone, optional: true },
  { id: 'license', title: 'panel.license', Component: LicensePanel, done: always, optional: false },
];
