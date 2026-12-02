import { useState } from 'react';
import { useTranslate } from '../../i18n.ts';
import { previewOf, previewSteps, type LinePreview } from '../../editor/linePreview.ts';
import { useChainPlayer } from '../../media/useChainPlayer.ts';
import { useLine } from './lineAccess.ts';
import { LinePause, usePauseAfter } from './LinePause.tsx';
import { useLineVoices, type LineVoices } from './LineVoices.tsx';

// Without audio: the local voice (the project's own, or standing in for a paid voice without its key) makes a free
// preview of this line here; a paid voice that would charge is made in phase 5, with its cost asked first.
const freeHere = ({ voices }: LineVoices) => voices?.provider === 'qwen' || (voices?.freeVoice ?? null) !== null;

function NoAudio({ index, voices }: Readonly<{ index: number; voices: LineVoices }>) {
  const translate = useTranslate();
  const { line } = useLine(index);
  const [state, setState] = useState<{ busy: boolean; failure?: string }>({ busy: false });
  const make = () => (setState({ busy: true }), void voices.api.voices.generate(voices.folder, line.id).then((answer) => (setState({ busy: false, failure: answer.ok ? undefined : answer.failure.message }), voices.reload())));
  if (!freeHere(voices)) return <p className="muted small">{translate('ux.audio.makeInVoices')}</p>;
  return (
    <>
      <button type="button" className="chalk-button small" data-testid={`line-audio-make-${index}`} disabled={state.busy} onClick={make}>{translate(state.busy ? 'ux.audio.making' : 'ux.audio.makeLocal')}</button>
      {state.failure && <p className="warning-text" role="alert">{state.failure}</p>}
    </>
  );
}

function Players({ index, preview }: Readonly<{ index: number; preview: LinePreview }>) {
  const translate = useTranslate();
  const player = useChainPlayer();
  const { pause } = usePauseAfter(index);
  const steps = previewSteps(preview, pause);
  return (
    <div className="row">
      <button type="button" className="chalk-button small" data-testid={`line-audio-play-${index}`} onClick={() => player.play(steps.slice(0, 1))}>▶ {translate('ux.audio.playLine')}</button>
      <button type="button" className="chalk-button small" data-testid={`line-audio-chain-${index}`} disabled={steps.length < 3} title={steps.length < 3 ? translate('ux.audio.noNext') : undefined} onClick={() => player.play(steps)}>▶ {translate('ux.audio.playChain')}</button>
      {player.playing && <button type="button" className="chalk-button small quiet" onClick={player.stop}>■ {translate('ux.audio.stop')}</button>}
    </div>
  );
}

function StaleNote({ preview }: Readonly<{ preview: LinePreview }>) {
  const translate = useTranslate();
  return preview.state === 'stale' && preview.audio ? <p className="muted small">{translate('ux.audio.staleNote')}</p> : null;
}

/** "Prévia do som": the line's audio (made or recorded), the pause after it, and "fala → pausa → próxima". */
export function LineAudio({ index }: Readonly<{ index: number }>) {
  const translate = useTranslate();
  const voices = useLineVoices();
  const { line } = useLine(index);
  if (!voices) return null;
  const preview = previewOf(voices.voices?.lines ?? [], line.id);
  return (
    <details className="fold line-audio" data-testid={`line-audio-${index}`}>
      <summary>{translate('ux.audio.title')}: <b>{translate(`ux.audio.state.${preview.state}`)}</b></summary>
      {preview.audio ? <Players index={index} preview={preview} /> : <NoAudio index={index} voices={voices} />}
      <StaleNote preview={preview} />
      <LinePause index={index} />
    </details>
  );
}
