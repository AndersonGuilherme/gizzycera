import type { PlacedExtra, PlacedProp } from './StageView.ts';
import { extraIdOf, propIdOf } from './elementList.ts';
import type { Moment } from './stageLayout.ts';
import { placedExtra, placedProp } from './stagePlaced.ts';

/**
 * What a running move draws although the state no longer has it: an exiting element and the props it carries off (only
 * while it is itself leaving: a prop that left on its own is not drawn again in the hand of a holder walking on).
 */
export function leaving(moment: Moment): Readonly<{ props: PlacedProp[]; extras: PlacedExtra[] }> {
  const scene = moment.where.stage.scene;
  const present = new Set([...(scene.props ?? []).map(propIdOf), ...(scene.extras ?? []).map(extraIdOf), ...scene.characters.map(({ character }) => character)]);
  const flights = [...moment.active.values()];
  const props = flights.flatMap((flight) => {
    const where = { ...moment.where, stage: flight.from };
    const gone = (flight.from.scene.props ?? []).filter((prop) => !present.has(propIdOf(prop)) && (propIdOf(prop) === flight.move.who || (prop.at?.of === flight.move.who && !present.has(flight.move.who))));
    return gone.flatMap((prop) => placedProp(moment, where, prop));
  });
  const extras = flights.flatMap((flight) => (flight.from.scene.extras ?? []).filter((extra) => extraIdOf(extra) === flight.move.who && !present.has(flight.move.who)));
  return { props, extras: extras.flatMap((extra) => placedExtra(moment, moment.where, extra)) };
}
