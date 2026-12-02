/** One item of the knowledge base's review checklist: its area, its question, and whether the app measures it. */
export type ChecklistItem = Readonly<{ id: string; area: string; question: string; mode: 'auto' | 'revisao' }>;
export type ChecklistArea = Readonly<{ area: string; items: readonly ChecklistItem[] }>;

const isItem = (value: unknown): value is ChecklistItem => {
  const item = value as Partial<ChecklistItem> | null;
  return typeof item?.id === 'string' && typeof item.area === 'string' && typeof item.question === 'string';
};

/** The checklist's items grouped by area, in the order the areas first appear (an unreadable file: no items). */
export function checklistAreas(text: string): readonly ChecklistArea[] {
  const items = ((JSON.parse(text) as { items?: unknown }).items ?? []) as unknown[];
  const valid = Array.isArray(items) ? items.filter(isItem) : [];
  const areas = [...new Set(valid.map(({ area }) => area))];
  return areas.map((area) => ({ area, items: valid.filter((item) => item.area === area) }));
}
