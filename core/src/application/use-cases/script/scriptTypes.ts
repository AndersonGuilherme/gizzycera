import type { CostEstimate } from '../../../domain/ai/CostEstimate.ts';
import type { Audience } from '../../../domain/project/Audience.ts';
import type { ProjectVoice } from '../../../domain/project/Project.ts';
import type { KeptSettings, ProjectFiles } from '../../ports/ProjectFolder.ts';
import type { SelfReview } from './selfReview.ts';

// The shapes GenerateScript takes and gives (re-exported from there).

/**
 * `onCall(call, most)` is told before each call to the AI (1 of 4, then 2 of 4 for a repair...); an aborted `signal`
 * stops before the next call and before anything is saved (the answer of a call already made is then thrown away).
 * `audience`: who watches, when the person chose it (written to project.json); `series`: its series file's path (in the
 * saved project.json only); `kept`: the settings a regenerated project keeps from its project.json; `review`: after a
 * valid script, one more call checks it against the knowledge base's checklist and lessons (see `selfReviewed`).
 */
export type ScriptTarget = Readonly<{ folder: string; voice?: ProjectVoice; audience?: Audience; series?: string; kept?: KeptSettings; review?: boolean; onCall?: (call: number, most: number) => void; signal?: AbortSignal }>;
export type ScriptUsage = Readonly<{ calls: number; inputTokens: number; outputTokens: number }>;
/** `review`: the self-review, when it ran. */
export type ScriptResult = Readonly<{ files: ProjectFiles; repairs: number; usage: ScriptUsage; review?: SelfReview }>;
/** What the estimate needs of the target: who watches, the series and whether the self-review runs. */
export type EstimateTarget = Pick<ScriptTarget, 'folder' | 'audience' | 'series' | 'review' | 'kept'>;
/** Before calling: the first call, and the most it can cost with every repair round (each resends the answer). */
export type ScriptEstimate = Readonly<{ firstCall: CostEstimate; maximum: CostEstimate }>;
