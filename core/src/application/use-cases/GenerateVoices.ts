import { Audio } from '../../domain/speech/Audio.ts';
import { Envelope } from '../../domain/speech/Envelope.ts';
import { isStillSlow, paced, type Paced } from '../../domain/speech/PaceCorrection.ts';
import { innerPauses, withPunctuationPauses } from '../../domain/speech/PunctuationPauses.ts';
import { shiftedPitch } from '../../domain/speech/PitchShift.ts';
import { linePauseOf } from '../../domain/timeline/LinePause.ts';
import { VisemeMap } from '../../domain/speech/Visemes.ts';
import type { Project } from '../../domain/project/Project.ts';
import type { Line } from '../../domain/script/Line.ts';
import { Fps } from '../../domain/values/Time.ts';
import { voiceFile, type RecordedVoice, type VoiceStore } from '../ports/VoiceStore.ts';
import type { Aligner } from '../ports/Aligner.ts';
import type { Phonemizer } from '../ports/Phonemizer.ts';
import type { VoiceRequest, VoiceProvider } from '../ports/VoiceProvider.ts';
import { currentVoice } from './voiceHash.ts';
import { savedWithoutVoice } from './silentVoice.ts';

/** `slow`: the line was made and, even sped up, is still clearly slower than its target. */
export type Progress = Readonly<{ done: number; total: number; lineId: string; generated: boolean; slow: boolean }>;
/** `slow`: the generated lines still clearly slower than the audience pace (also in `generated`). */
export type VoiceReport = { generated: string[]; skipped: string[]; slow: string[] };
/**
 * `only`: just these lines (in script order; a current one is kept); `force`: make them again even when current;
 * `signal`: checked before each line, so a cancel keeps what was made and calls nothing more.
 */
export type VoiceRun = Readonly<{ only?: readonly string[]; force?: boolean; signal?: AbortSignal }>;
type Dependencies = Readonly<{ voice: VoiceProvider; phonemizer: Phonemizer; store: VoiceStore; aligner: Aligner }>;
type Outcome = 'skipped' | 'generated' | 'slow';
type Tuning = Readonly<{ linePause: number; target?: number }>;
type Processed = Readonly<{ audio: Audio; pace?: Paced }>;

const nothingToDo = () => undefined;

/** Generates the voice, envelope and visemes of each line; lines whose hash is already saved are skipped. */
export class GenerateVoices {
  readonly #dependencies: Dependencies;

  constructor(dependencies: Dependencies) {
    this.#dependencies = dependencies;
  }

  async run(project: Project, onProgress: (progress: Progress) => void = nothingToDo, options: VoiceRun = {}): Promise<VoiceReport> {
    const lines = selectedLines(project, options.only);
    const report: VoiceReport = { generated: [], skipped: [], slow: [] };
    for (const [index, line] of lines.entries()) {
      options.signal?.throwIfAborted();
      const outcome = await this.#process(project, line, options.force === true);
      noted(report, outcome, line.id());
      onProgress({ done: index + 1, total: lines.length, lineId: line.id(), generated: outcome !== 'skipped', slow: outcome === 'slow' });
    }
    return report;
  }

  async #process(project: Project, line: Line, force: boolean): Promise<Outcome> {
    const { store, voice } = this.#dependencies;
    const current = await currentVoice(project, line, voice);
    const { request, hash, target } = current;
    if (!force && store.savedHash(line.id()) === hash) return 'skipped';
    const unvoiced = savedWithoutVoice(this.#dependencies, current);
    if (unvoiced !== undefined) return unvoiced.then(() => 'generated');
    const linePause = linePauseOf(project.voice().linePause, project.audience());
    const { pace } = await this.#save(line, request, { hash, tuning: target === undefined ? { linePause } : { linePause, target } });
    return outcomeOf(pace, target);
  }

  // The words come from the script text (what the caption shows), not from the pronunciation.
  async #save(line: Line, request: VoiceRequest, { hash, tuning }: Readonly<{ hash: string; tuning: Tuning }>): Promise<Processed> {
    const { voice, store, aligner } = this.#dependencies;
    const made = processed(await voice.generate(request), request, tuning);
    const { audio } = made;
    const envelope = Envelope.measure(audio, Fps.DEFAULT);
    const visemes = await this.#visemes(request, envelope);
    const words = await aligner.align(audio, line.text(), request.language);
    const duration = audio.duration();
    const record: RecordedVoice = {
      file: voiceFile(request.lineId), hash, durationSeconds: duration.value(), envelope: envelope.toJson(), visemes, words: words.toJson(), ...paceFields(made.pace),
    };
    await store.save(request.lineId, record, audio);
    return made;
  }

  async #visemes(request: VoiceRequest, envelope: Envelope): Promise<string> {
    const { phonemizer } = this.#dependencies;
    const ipa = await phonemizer.ipa(request.text, request.language);
    const map = VisemeMap.for(request.language);
    const sequence = map.convert(ipa);
    return sequence.spreadOver(envelope.voicedFrames());
  }
}

// A made line is slow when, even sped up as far as allowed, it stays clearly below its target.
function outcomeOf(pace: Paced | undefined, target: number | undefined): Outcome {
  if (pace === undefined || target === undefined) return 'generated';
  return isStillSlow(pace, target) ? 'slow' : 'generated';
}

function noted(report: VoiceReport, outcome: Outcome, lineId: string): void {
  (outcome === 'skipped' ? report.skipped : report.generated).push(lineId);
  if (outcome === 'slow') report.slow.push(lineId);
}

// Only a paced line says how it was sped up, so the record of any other line is as it was.
function paceFields(pace: Paced | undefined): Pick<RecordedVoice, 'paceFactor' | 'wordsPerSecond'> {
  if (pace === undefined) return {};
  return pace.wordsPerSecond === undefined ? { paceFactor: pace.factor } : { paceFactor: pace.factor, wordsPerSecond: pace.wordsPerSecond };
}

// Every line, or only the named ones (each must exist: a wrong id is a readable error before any call).
function selectedLines(project: Project, only: readonly string[] | undefined): readonly Line[] {
  const script = project.script();
  const all = script.lines();
  const lines = all.each();
  if (only === undefined) return lines;
  const unknown = only.find((id) => !lines.some((line) => line.id() === id));
  if (unknown !== undefined) throw new Error(`a fala "${unknown}" não existe no roteiro`);
  return lines.filter((line) => only.includes(line.id()));
}

// Trimmed at the ends, paced (with a target: its long silences capped, sped up when slow), the punctuation pauses made
// long enough, the pitch of the character voice, then normalized.
function processed(raw: Audio, request: VoiceRequest, { linePause, target }: Tuning): Processed {
  const trimmed = raw.trimmed();
  const pace = target === undefined ? undefined : paced(trimmed, request.text, target);
  const paused = withPunctuationPauses(pace?.audio ?? trimmed, request.text, innerPauses(linePause));
  const pitched = shiftedPitch(paused, request.pitch ?? 0);
  const audio = pitched.normalized();
  return pace === undefined ? { audio } : { audio, pace };
}
