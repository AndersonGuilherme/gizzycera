import { CAST_VOICE_PROVIDERS, QWEN_MODELS, type ProjectVoice } from '../../../shared/cast.ts';
import type { FreeVoiceReason } from '../../../shared/voices.ts';
import { useTranslate } from '../../i18n.ts';
import { Segmented } from '../common/Segmented.tsx';

type Props = Readonly<{ voice: ProjectVoice; freeVoice: FreeVoiceReason | null; onChange: (voice: ProjectVoice) => void }>;

// A paid voice without its key (or with the AI for voices off) is still choosable: the free local voice speaks for it meanwhile.
function FreeVoiceNote({ voice, freeVoice }: Pick<Props, 'voice' | 'freeVoice'>) {
  const translate = useTranslate();
  if (freeVoice === null) return null;
  const provider = translate(`voiceProvider.${voice.provider}`);
  return <p className="notice info small" data-testid="cast-free-voice">{translate(`voices.freeVoice.${freeVoice}`, { provider })}</p>;
}

/** The project's voice service (every character speaks through it, Gemini included) and, for the local voice, its model. */
export function ProjectVoicePanel({ voice, freeVoice, onChange }: Props) {
  const translate = useTranslate();
  return (
    <section className="card project-voice" data-testid="project-voice">
      <Segmented label={translate('cast.projectVoice')} value={voice.provider} options={CAST_VOICE_PROVIDERS} name={(provider) => translate(`voiceProvider.${provider}`)} onChange={(provider) => onChange({ provider, ...(provider === 'qwen' ? { model: voice.model ?? '0.6b' } : {}) })} testId="voice-provider" />
      {voice.provider === 'qwen' && <Segmented label={translate('cast.voiceModel')} value={voice.model ?? '0.6b'} options={QWEN_MODELS} name={(model) => model.toUpperCase()} onChange={(model) => onChange({ provider: 'qwen', model })} testId="voice-model" />}
      <p className="muted small">{translate(`cast.voiceHint.${voice.provider}`)}</p>
      {voice.provider === 'gemini' && <p className="muted small" data-testid="gemini-voices-hint">{translate('cast.geminiVoices')}</p>}
      <FreeVoiceNote voice={voice} freeVoice={freeVoice} />
    </section>
  );
}
