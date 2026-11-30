import type { PartView } from '../../../application/use-cases/episode/EpisodeStatus.ts';

/** `parte 2 (part-2): falas 23–44, ~78 s (medido), publicada · MUDOU desde a publicação`. */
export function partLine({ number, id, from, to, seconds, measured, status, changed }: PartView): string {
  const line = `parte ${number} (${id}): falas ${from}–${to}, ~${Math.round(seconds)} s (${measured ? 'medido' : 'estimado'}), ${status === 'published' ? 'publicada' : 'rascunho'}`;
  return changed ? `${line} · MUDOU desde a publicação` : line;
}
