import { similarity } from '../speech/Similarity.ts';

const MOST = 3;
const LEAST_SIMILARITY = 0.5;

/** The known ids that look like a mistyped one, best first: at most three, each at least half alike. */
export function closeMatches(id: string, known: readonly string[]): string[] {
  return known
    .map((candidate) => ({ candidate, score: similarity(id, candidate) }))
    .filter(({ score }) => score >= LEAST_SIMILARITY)
    .sort((one, other) => other.score - one.score)
    .slice(0, MOST)
    .map(({ candidate }) => candidate);
}
