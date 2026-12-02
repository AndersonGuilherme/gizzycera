import { useMemo, useState, type ReactNode } from 'react';
import type { GizzyApi } from '../../shared/GizzyApi.ts';
import { translator } from '../../shared/i18n/translate.ts';
import type { Settings } from '../../shared/settings.ts';
import type { Failure } from '../../shared/contract.ts';
import { I18nContext, useTranslate } from '../i18n.ts';
import { SetupContext } from '../state/SetupContext.ts';
import { useAccounts } from '../state/useAccounts.ts';
import { RenderJobContext, useRenderJob } from '../state/useRenderJob.ts';
import { useSettings } from '../state/useSettings.ts';
import { useMachineSetup } from '../state/gpuAuto.ts';
import { FailurePanel } from './FailurePanel.tsx';
import { SettingsScreen } from './settings/SettingsScreen.tsx';
import { Studio, type View } from './Studio.tsx';
import { FirstRunWizard } from './wizard/FirstRunWizard.tsx';
import { UpdateBanner } from './UpdateBanner.tsx';
import { useAppInfo, VersionContext } from '../state/useAppInfo.ts';

// The Studio's own screen survives a visit to Settings: closing it goes back where the person was.
function Screen({ api, settings }: Readonly<{ api: GizzyApi; settings: Settings }>) {
  const [inSettings, setInSettings] = useState(false);
  const [view, setView] = useState<View>({ name: 'home' });
  if (settings.firstRun) return <FirstRunWizard />;
  if (inSettings) return <SettingsScreen onClose={() => setInSettings(false)} />;
  return <Studio api={api} view={view} go={setView} onSettings={() => setInSettings(true)} />;
}

function Loading({ failure }: Readonly<{ failure: Failure | null }>) {
  const translate = useTranslate();
  if (failure) return <main className="board"><FailurePanel failure={failure} /></main>;
  return <p className="hint">{translate('app.loading')}</p>;
}

type ContextsProps = Readonly<{ language: Settings['language'] | undefined; info: ReturnType<typeof useAppInfo>; children: ReactNode }>;

// The texts in the chosen language and the running version, for every screen.
function Contexts({ language, info, children }: ContextsProps) {
  const translate = useMemo(() => translator(language), [language]);
  return (
    <I18nContext.Provider value={translate}>
      <VersionContext.Provider value={info.version}>{children}</VersionContext.Provider>
    </I18nContext.Provider>
  );
}

/** The whole window: the first-run wizard until it is finished, then the Studio, with Settings any time; a render outlives them all. */
export function Root({ api }: Readonly<{ api: GizzyApi }>) {
  const { settings, failure, ...actions } = useSettings(api);
  const jobs = useMachineSetup(api, settings, actions); // the graphics card is found, prepared and used by itself
  const accounts = useAccounts(api);
  const [render, info] = [useRenderJob(api), useAppInfo(api)];
  const language = settings?.language;
  return (
    <Contexts language={language} info={info}>
      <div className="studio" lang={language}>
        <UpdateBanner notice={info.notice} download={info.download} dismiss={info.dismiss} />
        {settings && failure && <main className="board"><FailurePanel failure={failure} /></main>}
        {settings ? (
          <SetupContext.Provider value={{ settings, actions, jobs, accounts }}>
            <RenderJobContext.Provider value={render}><Screen api={api} settings={settings} /></RenderJobContext.Provider>
          </SetupContext.Provider>
        ) : <Loading failure={failure} />}
      </div>
    </Contexts>
  );
}
