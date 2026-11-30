import { CAST_VOICE_PROVIDERS, QWEN_MODELS, type ProjectVoice } from '../../../shared/cast.ts';
import { unavailableVoice } from '../../cast/voiceProviders.ts';
import { useTranslate } from '../../i18n.ts';
import { Segmented } from '../common/Segmented.tsx';

/** The project's voice service (every character speaks through it) and, for the local voice, its model. */
export function ProjectVoicePanel({ voice, geminiKey, onChange }: Readonly<{ voice: ProjectVoice; geminiKey: boolean; onChange: (voice: ProjectVoice) => void }>) {
  const translate = useTranslate();
  return (
    <section className="card project-voice" data-testid="project-voice">
      <Segmented label={translate('cast.projectVoice')} value={voice.provider} options={CAST_VOICE_PROVIDERS} name={(provider) => translate(`voiceProvider.${provider}`)} onChange={(provider) => onChange({ provider, ...(provider === 'qwen' ? { model: voice.model ?? '0.6b' } : {}) })} testId="voice-provider" disabled={(provider) => unavailableVoice(provider, geminiKey)} />
      {voice.provider === 'qwen' && <Segmented label={translate('cast.voiceModel')} value={voice.model ?? '0.6b'} options={QWEN_MODELS} name={(model) => model.toUpperCase()} onChange={(model) => onChange({ provider: 'qwen', model })} testId="voice-model" />}
      {!geminiKey && <p className="muted small" data-testid="gemini-needs-key">{translate('cast.geminiNeedsKey')}</p>}
      <p className="muted small">{translate(`cast.voiceHint.${voice.provider}`)}</p>
    </section>
  );
}
