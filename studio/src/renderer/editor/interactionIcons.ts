/** A small picture for each thing characters do together or with a prop (the "Neste momento" rows show it). */
export const INTERACTION_ICONS: Readonly<Record<string, string>> = {
  hold: '✊', give: '🤲', throw: '🤾', point: '👉', touch: '👆', highFive: '🙌', holdHands: '🤝', hug: '🫂', release: '🖐️',
};

/** The icon of an interaction kind ('' for one without). */
export const iconOf = (kind: string): string => INTERACTION_ICONS[kind] ?? '';
