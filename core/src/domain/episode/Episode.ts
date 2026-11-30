import { DomainError } from '../DomainError.ts';
import { rejectBadStructure } from './episodeRules.ts';
import { BLOCKS, type Block, type EpisodeJson, type EpisodeMode, type LineRange, type PartJson, type Published } from './episodeTypes.ts';

export * from './episodeTypes.ts';

const inside = (range: LineRange, lineId: string, ids: readonly string[]) =>
  ids.indexOf(lineId) >= ids.indexOf(range.from) && ids.indexOf(lineId) <= ids.indexOf(range.to);

/** How a long video is split: the parts (cut ranges of the script) and the blocks around them (hook, title, closing). */
export class Episode {
  readonly #json: EpisodeJson;
  readonly #lineIds: readonly string[];

  private constructor(json: EpisodeJson, lineIds: readonly string[]) {
    this.#json = json;
    this.#lineIds = lineIds;
  }

  static of(json: EpisodeJson, lineIds: readonly string[]): Episode {
    rejectBadStructure(json, lineIds);
    return new Episode(json, [...lineIds]);
  }

  parts(): readonly PartJson[] {
    return this.#json.parts;
  }

  /** Numbered from 1. */
  part(number: number): PartJson {
    const found = this.#json.parts[number - 1];
    if (found) return found;
    throw new DomainError(`a parte ${number} não existe (há ${this.#json.parts.length})`);
  }

  lineIdsOf(range: LineRange): readonly string[] {
    return this.#lineIds.slice(this.#lineIds.indexOf(range.from), this.#lineIds.indexOf(range.to) + 1);
  }

  partOf(lineId: string): PartJson | undefined {
    return this.#json.parts.find((part) => inside(part, lineId, this.#lineIds));
  }

  blockOf(lineId: string): Block | undefined {
    return BLOCKS.find((block) => {
      const range = this.#json.blocks?.[block];
      return range !== undefined && inside(range, lineId, this.#lineIds);
    });
  }

  missingBlocks(): readonly Block[] {
    return BLOCKS.filter((block) => this.#json.blocks?.[block] === undefined);
  }

  /** Lines that are in no part and in no block. */
  outsideLines(): readonly string[] {
    return this.#lineIds.filter((id) => !this.partOf(id) && !this.blockOf(id));
  }

  mode(): EpisodeMode {
    return this.#json.mode ?? 'whole';
  }

  withPart(range: LineRange): Episode {
    const part: PartJson = { id: `part-${this.#json.parts.length + 1}`, ...range, status: 'draft' };
    return this.#with({ parts: [...this.#json.parts, part] });
  }

  withBlocks(blocks: EpisodeJson['blocks']): Episode {
    return this.#with({ blocks });
  }

  withPublished(partId: string, published: Published): Episode {
    const parts = this.#json.parts.map((part) => (part.id === partId ? { ...part, status: 'published' as const, published } : part));
    return this.#with({ parts });
  }

  withSummary(summary: EpisodeJson['summary']): Episode {
    return this.#with({ summary });
  }

  toJson(): EpisodeJson {
    return this.#json;
  }

  #with(change: Partial<EpisodeJson>): Episode {
    return Episode.of({ ...this.#json, ...change }, this.#lineIds);
  }
}
