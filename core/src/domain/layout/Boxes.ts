import type { Box, Rectangle } from './Box.ts';

function pairsOf(list: readonly Box[]): Array<[Box, Box]> {
  return list.flatMap((first, index) => list.slice(index + 1).map((second): [Box, Box] => [first, second]));
}

/** The boxes a scene takes in a frame. */
export class Boxes {
  readonly #list: readonly Box[];

  private constructor(list: readonly Box[]) {
    this.#list = list;
  }

  static of(list: readonly Box[]): Boxes {
    return new Boxes([...list]);
  }

  static empty(): Boxes {
    return new Boxes([]);
  }

  with(box: Box): Boxes {
    return new Boxes([...this.#list, box]);
  }

  plus(other: Boxes): Boxes {
    return new Boxes([...this.#list, ...other.#list]);
  }

  /** The same boxes but those labelled `label`. */
  except(label: string): Boxes {
    return new Boxes(this.#list.filter((box) => box.label !== label));
  }

  overlappingPairs(): Array<[Box, Box]> {
    return pairsOf(this.#list).filter(([first, second]) => first.overlaps(second));
  }

  /** The boxes of the list that `box` overlaps (pairs inside the list are not looked at). */
  overlapping(box: Box): Box[] {
    return this.#list.filter((other) => other.overlaps(box));
  }

  outsideOf(area: Box): Box[] {
    return this.#list.filter((box) => !box.isInside(area));
  }

  /** The plain rectangles of the boxes (what a drawing keeps clear of). */
  rectangles(): Rectangle[] {
    return this.#list.map(({ x, y, width, height }) => ({ x, y, width, height }));
  }

  overflowingTexts(): Box[] {
    return this.#list.filter((box) => !box.textFits());
  }
}
