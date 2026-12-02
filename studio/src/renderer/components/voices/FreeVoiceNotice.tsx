import type { VoicesDocument } from '../../../shared/voices.ts';
import { useTranslate } from '../../i18n.ts';

/** The free local voice makes the lines in place of the paid project voice (no key, or the AI for voices off): said plainly. */
export function FreeVoiceNotice({ document }: Readonly<{ document: VoicesDocument }>) {
  const translate = useTranslate();
  if (document.freeVoice === null) return null;
  const provider = translate(`voiceProvider.${document.provider}`);
  return <p className="notice info" data-testid="voices-free-voice">{translate(`voices.freeVoice.${document.freeVoice}`, { provider })}</p>;
}
