import type { MotionMode } from '../../../../domain/camera/MotionMode.ts';
import type { CharacterState } from '../../../../domain/character/CharacterState.ts';
import type { Spot } from '../../../../domain/scenario/Placement.ts';
import type { ElementLookup } from '../../../../domain/stage/ElementFacts.ts';
import { StageFrames } from '../../../../domain/stage/StageFrames.ts';
import type { StageTrack } from '../../../../domain/stage/StageTrack.ts';
import type { Pointing, StageView } from '../../../../domain/stage/StageView.ts';
import type { AspectRatio } from '../../../../domain/values/AspectRatio.ts';
import type { CastMember } from '../../SceneRegistry.ts';
import { anchorsFor, pointed } from './stageAnchors.ts';

/** What every plan of a run shares: its track (base scene and events) and what it is drawn with. */
export type StageSetting = Readonly<{
  track: Omit<StageTrack, 'frame'>; aspect: AspectRatio; motion: MotionMode; facts: ElementLookup; cast: readonly CastMember[];
}>;
/** The characters on their base spots and their state in this frame. */
export type Figures = Readonly<{ spots: readonly Spot[]; stateOf: (id: string) => CharacterState }>;

function pointedFigures(figures: Figures, pointing: readonly Pointing[]): Figures {
  const posed = new Map(figures.spots.map((spot) => [spot.character, pointed(spot, figures.stateOf(spot.character), pointing)]));
  return { spots: [...posed.values()].map(({ spot }) => spot), stateOf: (id) => posed.get(id)?.state ?? figures.stateOf(id) };
}

/**
 * The stage of one scene run, planned once for each set of hands. A hand depends on its pose and side, so the run is
 * planned again (and kept) when one changes: a line with another pose, a character pointing. Each frame's view
 * depends only on that frame, whichever frame was drawn first (Remotion renders frames out of order).
 */
export class StagePlans {
  readonly #setting: StageSetting;
  readonly #plans = new Map<string, StageFrames>();

  private constructor(setting: StageSetting) {
    this.#setting = setting;
  }

  static of(setting: StageSetting): StagePlans {
    return new StagePlans(setting);
  }

  /** The view at a run frame; a character pointing in it holds its props in its pointing hand. */
  viewAt(frame: number, figures: Figures): StageView {
    const view = this.#plansFor(figures).at(frame);
    if (view.pointing.length === 0) return view;
    return this.#plansFor(pointedFigures(figures, view.pointing)).at(frame);
  }

  #plansFor(figures: Figures): StageFrames {
    const key = figures.spots.map(({ character, side }) => `${character}:${side}:${figures.stateOf(character).pose()}`).join('|');
    const known = this.#plans.get(key);
    if (known !== undefined) return known;
    const { track, cast, ...context } = this.#setting;
    const plans = StageFrames.of(track, { ...context, anchorOf: anchorsFor(figures.spots, cast, figures.stateOf) });
    this.#plans.set(key, plans);
    return plans;
  }
}
