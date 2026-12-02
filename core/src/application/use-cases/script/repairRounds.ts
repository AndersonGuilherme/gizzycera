import { CHARACTERS_PER_TOKEN } from '../../../domain/ai/ModelPrice.ts';
import { grownOutputTokens } from '../../../domain/idea/speechPace.ts';
import type { TextAnswer, TextRequest } from '../../ports/TextProvider.ts';
import { repairRequest } from './scriptPrompt.ts';
import { selfReviewRequest } from './selfReview.ts';

/** After the first answer, at most this many rounds send the problems back for a corrected version. */
export const MAX_REPAIRS = 3;

// The worst repairs: each previous answer as long as its whole limit and cut there, so each limit grows.
function worstRepairs(request: TextRequest): TextRequest[] {
  const repairs: TextRequest[] = [];
  let limit = request.maxTokens ?? 0;
  for (let round = 0; round < MAX_REPAIRS; round++) {
    const grown = grownOutputTokens(limit);
    repairs.push(repairRequest(request, { answer: ' '.repeat(limit * CHARACTERS_PER_TOKEN), maxTokens: grown }, []));
    limit = grown;
  }
  return repairs;
}

// The self-review resends the first prompt with a whole answer as long as its limit.
function worstReview(request: TextRequest): TextRequest {
  const limit = request.maxTokens ?? 0;
  return selfReviewRequest(request, { answer: ' '.repeat(limit * CHARACTERS_PER_TOKEN), maxTokens: limit }, []);
}

/** The first request, the worst repair rounds after it and, with `review`, the self-review: what the estimate adds up. */
export function worstCalls(request: TextRequest, options: Readonly<{ review?: boolean }> = {}): readonly TextRequest[] {
  return [request, ...worstRepairs(request), ...(options.review ? [worstReview(request)] : [])];
}

/** A cut answer is a problem of its own, and the repair gets more room to answer whole. */
export function afterCut(answer: TextAnswer, limit: number, problems: readonly string[]): Readonly<{ problems: readonly string[]; maxTokens: number }> {
  if (!answer.truncated) return { problems, maxTokens: limit };
  const cut = `a resposta foi cortada no limite de ${limit} tokens de saída: responda com o JSON inteiro, mais enxuto`;
  return { problems: [cut, ...problems], maxTokens: grownOutputTokens(limit) };
}
