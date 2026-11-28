import type { LineJson } from '../../../shared/script.ts';
import { withField } from '../../editor/scriptEdits.ts';
import { useEditorTools } from './EditorContext.ts';

const textOf = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined);

/** One line of the script and how to change one of its fields (typing in a field is one step to undo). */
export function useLine(index: number) {
  const tools = useEditorTools();
  const line = tools.script.lines[index] as LineJson;
  const set = (field: string, value: unknown) => tools.edit((script) => withField(script, { index, field, value }), `${index}.${field}`);
  const text = (field: string) => textOf(line[field]);
  /** The whole line changed at once (from the line as it is when the edit lands): one step to undo. */
  const update = (change: (current: LineJson) => LineJson, key?: string) =>
    tools.edit((script) => ({ ...script, lines: script.lines.map((current, at) => (at === index ? change(current) : current)) }), key);
  return { ...tools, line, set, text, update };
}
