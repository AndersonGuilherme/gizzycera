import type { Line } from '../../domain/script/Line.ts';
import type { SegmentJson } from '../../domain/timeline/VideoProps.ts';

/**
 * The segment field of a line's own insert (its beats' inserts ride in their changes): none, and no key, when the line
 * has none, so a project without inserts builds the props it built before.
 */
export function insertOfLine(line: Line): Pick<SegmentJson, 'insert'> {
  const insert = line.insert();
  return insert === undefined ? {} : { insert: structuredClone(insert) };
}
