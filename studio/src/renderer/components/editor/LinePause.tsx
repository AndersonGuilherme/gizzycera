import { useState } from 'react';
import { linePauseOf, pauseAfter } from 'gizzycera-core/src/presentation/studio/index.ts';
import { useTranslate } from '../../i18n.ts';
import { PAUSE_CHOICES } from '../../editor/linePreview.ts';
import { isScene } from '../../editor/sceneTemplates.ts';
import { useLine } from './lineAccess.ts';
import { useLineVoices } from './LineVoices.tsx';

type Json = Readonly<Record<string, unknown>>;
const objectOf = (value: unknown): Json => (typeof value === 'object' && value !== null ? (value as Json) : {});
const numberOf = (value: unknown) => (typeof value === 'number' ? value : undefined);
const seconds = (value: number) => value.toLocaleString(undefined, { maximumFractionDigits: 2 });

/** The silence after a line, as the video makes it: the project pause (longer after ? or !, more before a new scene) plus the line's own hold. */
export function usePauseAfter(index: number): Readonly<{ pause: number; project: number }> {
  const { line, script, document } = useLine(index);
  const voices = useLineVoices();
  const project = linePauseOf(voices?.voice?.linePause ?? document.linePause, document.audience);
  const silence = numberOf(objectOf(line.performedBy).silence);
  const base = pauseAfter({ text: () => line.text ?? '', silence: () => silence }, { linePause: project, nextOpensScene: isScene(script.lines[index + 1]?.scene) });
  return { pause: base + (numberOf(objectOf(line.holdAfter).seconds) ?? 0), project };
}

/** The pause after this line (how long, and why), and the project's pause between lines to change for every line. */
export function LinePause({ index }: Readonly<{ index: number }>) {
  const translate = useTranslate();
  const voices = useLineVoices();
  const { pause, project } = usePauseAfter(index);
  const [failure, setFailure] = useState<string | null>(null);
  const choose = (linePause: number) => voices?.voice && void voices.api.cast.voice(voices.folder, { ...voices.voice, linePause }).then((answer) => (setFailure(answer.ok ? null : answer.failure.message), answer.ok && voices.reload()));
  const choices = [...new Set([...PAUSE_CHOICES, project])].sort((left, right) => left - right);
  return (
    <div className="line-pause" data-testid={`line-pause-${index}`}>
      <p className="small"><b>{translate('ux.audio.pauseAfter', { seconds: seconds(pause) })}</b> <span className="muted">{translate('ux.audio.pauseWhy')}</span></p>
      <label className="field inline"><span className="field-label">{translate('ux.audio.projectPause')}</span>
        <select className="chalk-input" value={project} disabled={!voices?.voice} data-testid={`project-pause-${index}`} onChange={(event) => choose(Number(event.target.value))}>{choices.map((choice) => <option key={choice} value={choice}>{translate('ux.audio.seconds', { seconds: seconds(choice) })}</option>)}</select>
      </label>
      <p className="muted small">{translate('ux.audio.pauseNote')}</p>
      {failure && <p className="warning-text" role="alert">{failure}</p>}
    </div>
  );
}
