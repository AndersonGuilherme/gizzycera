import type { Project } from '../../domain/project/Project.ts';
import type { Line } from '../../domain/script/Line.ts';
import type { CheckReport, LineRule, Problem, ProjectRule } from './check/CheckRule.ts';
import { layoutRule, type LayoutDependencies } from './check/layoutRule.ts';
import type { RigCatalog } from '../ports/RigCatalog.ts';
import type { SceneLibrary } from '../ports/SceneLibrary.ts';
import { presenterFrameRule, scenarioFrameRule } from './check/characterRules.ts';
import { beatRule, firstSceneRule, presenterRule, storyOpeningRule } from './check/scriptRules.ts';
import { crowdBeatRule } from './check/crowdRules.ts';
import { presenterCoverRule, scenarioCoverRule } from './check/coverRules.ts';
import { elementIdRule, stageReferenceRule } from './check/elementRules.ts';
import { handRule } from './check/handRules.ts';
import { moveComfortRule, moveSpeedRule } from './check/elementMotionRules.ts';
import { handlingBeforeEntranceRule, waitingTargetRule } from './check/entranceRules.ts';
import { lightsBlinkRule } from './check/lightRules.ts';
import { pathFrameRule, pathPeakRule } from './check/pathFrameRules.ts';
import { elementCoverRule, elementFrameRule } from './check/elementCoverRules.ts';
import { heldPropRule } from './check/heldPropRules.ts';
import { stageSpeedRule } from './check/stageSpeedRules.ts';
import { musicAudienceRule, musicErrorRule } from './check/musicRules.ts';
import type { MusicLibrary } from '../ports/MusicLibrary.ts';
import { contactRule, contactWarningRule } from './check/contactRules.ts';
import { contactTimingErrors, contactTimingWarnings } from './check/contactTimingRules.ts';
import { contactTextCoverRule } from './check/contactFaceRules.ts';
import { gaugeRule } from './check/gaugeRules.ts';
import { darkScreenRule } from './check/darkScreenRule.ts';
import { insertDrawingRule, insertLayoutRule } from './check/insertRules.ts';
import { documentFitRule } from './check/documentRules.ts';
import { performedLineRule } from './check/performedLineRules.ts';
import { episodeBlocksRule, outsideLinesRule, partChangedRule, partLengthRuleWith, partStartRule } from './check/episodeRules.ts';
import type { VoiceSeconds } from './episode/voiceSeconds.ts';
import { cutsOffWarningRule, shotErrorRule, shotWarningRule } from './check/shotRules.ts';
import { cameraPaceRule, gentleShakeRule, shakeAndMoveRule, shakeRepeatRule, shakeStrengthRule } from './check/motionRules.ts';

export type { CheckReport, Problem } from './check/CheckRule.ts';

/**
 * `rigs`: where each character draws, how high it reaches and whether it has hands; `library`: the props and animals a
 * scene may place; `music`: the music pack (without it, the music settings are not checked).
 */
/** `measured`: the recorded seconds of each voiced line, so the part length is judged by the real voices (absent: estimated). */
type Dependencies = LayoutDependencies & Readonly<{ rigs: RigCatalog; library: SceneLibrary; music?: MusicLibrary; measured?: VoiceSeconds }>;
type Rules = Readonly<Record<'projectErrors' | 'projectWarnings', readonly ProjectRule[]> & Record<'lineErrors' | 'lineWarnings', readonly LineRule[]>>;

function chapterNumber(line: Line): number {
  const chapter = line.chapter();
  return chapter.number();
}

function sameChapter(previous: Line | undefined, line: Line): boolean {
  return previous !== undefined && chapterNumber(previous) === chapterNumber(line);
}

// Every line through every line rule, each message tagged with the line id.
function lineProblems(project: Project, rules: readonly LineRule[]): Problem[] {
  const script = project.script();
  const lines = script.lines().each();
  const sceneTypes = lines.reduce<Array<string | undefined>>((types, line) => [...types, line.scene()?.type ?? types.at(-1)], []);
  return lines.flatMap((line, index) => {
    const placed = { project, line, opensChapter: !sameChapter(lines[index - 1], line), sceneType: sceneTypes[index] };
    return rules.flatMap((rule) => rule(placed)).map((message) => ({ line: line.id(), message }));
  });
}

/** Runs the project and line rules and gathers their problems; the rules themselves live in `check/`. */
export class CheckProject {
  readonly #rules: Rules;

  constructor(dependencies: Dependencies) {
    const { rigs, library, music } = dependencies;
    const stage = { library, rigs };
    const musicRules = music ? { errors: [musicErrorRule(music)], warnings: [musicAudienceRule(music)] } : { errors: [], warnings: [] };
    this.#rules = {
      projectErrors: [firstSceneRule, presenterRule, shakeRepeatRule, stageReferenceRule, handRule(library, rigs), moveSpeedRule(stage), lightsBlinkRule, stageSpeedRule(stage), ...musicRules.errors,
        contactRule(rigs), contactTimingErrors(stage), gaugeRule, partStartRule],
      lineErrors: [layoutRule(dependencies), beatRule, shakeStrengthRule, elementIdRule(library), pathFrameRule, shotErrorRule(stage), insertDrawingRule(library)],
      projectWarnings: [
        presenterFrameRule(rigs), presenterCoverRule(dependencies), storyOpeningRule, shakeAndMoveRule, cameraPaceRule, moveComfortRule(stage), pathPeakRule(stage), waitingTargetRule,
        handlingBeforeEntranceRule, cutsOffWarningRule, ...musicRules.warnings, contactWarningRule, contactTimingWarnings(stage),
        partLengthRuleWith(dependencies.measured), partChangedRule, episodeBlocksRule, outsideLinesRule, crowdBeatRule,
      ],
      lineWarnings: [scenarioFrameRule(rigs), scenarioCoverRule(dependencies), gentleShakeRule, elementCoverRule(dependencies), elementFrameRule(stage), heldPropRule(stage), contactTextCoverRule(dependencies), shotWarningRule(dependencies), performedLineRule,
        insertLayoutRule({ dependencies, library }), documentFitRule(library), darkScreenRule],
    };
  }

  run(project: Project): CheckReport {
    const { projectErrors, lineErrors, projectWarnings, lineWarnings } = this.#rules;
    const errors = [...projectErrors.flatMap((rule) => rule(project)), ...lineProblems(project, lineErrors)];
    const loadWarnings = project.warnings().map((message) => ({ line: '', message }));
    const warnings = [...loadWarnings, ...projectWarnings.flatMap((rule) => rule(project)), ...lineProblems(project, lineWarnings)];
    return { errors, warnings };
  }
}
